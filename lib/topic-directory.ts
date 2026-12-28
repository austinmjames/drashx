import {parseSpan,type Topic} from "./related-passages";
import {matchesRelatedCollection,parseRelatedCollection,type RelatedCollection} from "./related-passage-collection";

/** Editorial navigation only: IDs, source passages and topic meaning are unchanged. */
const categories = [
 {id:"faith-and-spiritual-life",label:"Faith & spiritual life",ids:"angels angels-and-messengers faith faith-and-trust trust faithfulness fear-of-god grace grace-and-steadfast-love glory hope holiness love mercy mercy-and-compassion prayer praise praise-and-worship repentance salvation redemption redemption-and-atonement resurrection atonement eternal-life soul spirit-and-breath confession blessing blessing-and-benediction baptism-and-mikveh anointing laying-on-of-hands ordination-and-calling discipleship satan-and-accuser sin-and-transgression temptation temptation-and-testing evil covenant promises"},
 {id:"worship-and-sacred-practice",label:"Worship & sacred practice",ids:"altar ark-of-the-covenant blood circumcision day-of-atonement-yom-kippur dietary-laws-kashrut fasting festival-of-booths-sukkot festival-of-dedication-hanukkah festival-of-trumpets festival-of-weeks-shavuot incense-and-fragrance music music-and-singing nazirite-vow new-moon passover passover-and-communion pilgrimage priesthood priests purim ritual-purity-and-impurity sabbath sabbatical-year-shemitah sacrifice sacrifice-and-offerings synagogue-and-assembly temple temple-and-tabernacle tithing tithes-and-firstfruits"},
 {id:"law-and-justice",label:"Law & justice",ids:"bribery-and-corruption cities-of-refuge courts-and-fair-trials debt debt-and-interest discipline fair-wages freedom freedom-and-bondage free-will-and-choice honest-weights-and-measures inheritance inheritance-laws judgment justice jubilee-and-debt-release law law-and-torah murder-and-manslaughter oaths oaths-and-vows obedience oppression-and-abuse-of-power restitution-and-compensation revenge revenge-and-retaliation righteousness righteousness-and-justice slavery-and-manumission stealing-and-restitution ten-commandments vows witnesses-and-evidence"},
 {id:"people-and-relationships",label:"People & relationships",ids:"adoption-and-sonship aging-and-elders birth children children-and-instruction elders enemies family fathers firstborn-and-birthright friendship honoring-parents hospitality israel jerusalem kings kingship leadership love-of-neighbor loving-enemies loyalty marriage marriage-and-family mothers names-and-renaming nations-and-gentiles neighbors old-age orphans reconciliation refuge-and-shelter remnant shepherds strangers strangers-and-refugees unity unity-and-community widows widows-and-orphans zion"},
 {id:"character-and-wisdom",label:"Character & wisdom",ids:"anger anger-and-patience compassion conscience contentment courage courage-and-fear encouragement fear forgiveness generosity generosity-and-giving gentleness goodness gossip gossip-and-slander gratitude greed greed-and-covetousness heart heart-and-inner-life honesty honor humility integrity jealousy kindness knowledge laziness listening meditation patience perseverance pride pride-and-arrogance self-control speech-and-words strength teaching truth truthfulness-and-honesty wisdom words"},
 {id:"life-and-hardship",label:"Life & hardship",ids:"charity charity-and-generosity comfort death death-and-afterlife grief healing joy joy-and-celebration loneliness mourning-and-tears peace poverty poverty-and-the-poor protection rest silence silence-and-stillness sleep sleep-and-rest suffering suffering-and-lament worry"},
 {id:"creation-and-daily-life",label:"Creation & daily life",ids:"agriculture-and-harvest animals animals-and-creatures bread creation creation-care-and-land drought-and-famine fire flood-and-waters food harvest image-of-god light light-and-darkness money mountains nature new-creation stars time water wealth wealth-and-money wilderness wine work work-and-vocation"},
 {id:"scripture-and-history",label:"Scripture & history",ids:"curse-and-warning dreams dreams-and-visions exile-and-return exodus-and-liberation guidance idolatry kingdom-of-god light-to-the-nations messiah-and-anointed miracles miracles-and-signs parables prophecy prophets scripture-and-word"},
] as const;
const membership = new Map<string,string>();
for(const category of categories) for(const id of category.ids.split(" ")){
 if(membership.has(id))throw new Error("Duplicate topic directory membership: "+id);
 membership.set(id,category.id);
}
export const topicDirectoryIds=[...categories.map(g=>g.id),"other"] as readonly string[];
export function topicDirectory(topics:readonly Topic[]){
 const groups=[...categories.map(({id,label})=>({id,label})),{id:"other",label:"Other topics"}]
 .map(group=>({...group,topics:[] as Topic[]}));
 const byId=new Map(groups.map(group=>[group.id,group]));
 for(const topic of topics)byId.get(membership.get(topic.id)??"other")!.topics.push(topic);
 return groups.filter(group=>group.topics.length).map(group=>({...group,topics:[...group.topics].sort((a,b)=>a.label.localeCompare(b.label,"en")||a.id.localeCompare(b.id,"en"))}));
}
export function filterTopicPassages(topic:Topic,collection:RelatedCollection):Topic {
 return collection==="all"?topic:{...topic,passages:topic.passages.filter(text=>{const at=parseSpan(text);return at&&matchesRelatedCollection(at.osis,collection);})};
}
export function topicDirectoryBack(q:unknown,group:unknown,collection?:unknown){
 const address=typeof q==="string"&&q.trim()?"/research/topics?q="+encodeURIComponent(q.trim().slice(0,100)):
   typeof group==="string"&&topicDirectoryIds.includes(group)?"/research/topics?group="+encodeURIComponent(group):"/research/topics";
 const selected=parseRelatedCollection(collection);
 return selected?address+(address.includes("?")?"&":"?")+"collection="+encodeURIComponent(selected):address;
}
