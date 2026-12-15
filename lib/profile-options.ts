export const religionDenominations: Record<string, readonly string[]> = {
  "Judaism": ["Orthodox","Haredi","Hasidic","Modern Orthodox","Conservative / Masorti","Reform","Reconstructionist","Jewish Renewal","Humanistic Judaism","Karaite"],
  "Christianity": ["Catholic","Eastern Orthodox","Oriental Orthodox","Anglican / Episcopal","Baptist","Lutheran","Methodist","Pentecostal","Presbyterian / Reformed","Anabaptist","Quaker","Messianic","Non-denominational","Latter-day Saint","Jehovah’s Witness","Seventh-day Adventist"],
  "Islam": ["Sunni","Shia","Ibadi","Sufi","Ahmadiyya","Non-denominational"],
  "Buddhism": ["Theravada","Mahayana","Vajrayana","Zen","Pure Land","Tibetan Buddhism","Secular Buddhism"],
  "Hinduism": ["Vaishnavism","Shaivism","Shaktism","Smartism"],
  "Sikhism": ["Khalsa","Nirmala","Nihang","Namdhari"],
  "Baháʼí Faith": [],
  "Jainism": ["Digambara","Śvetāmbara"],
  "Zoroastrianism": ["Parsi","Irani"],
  "Druze": [],
  "Samaritanism": [],
  "Taoism": ["Quanzhen","Zhengyi"],
  "Shinto": [],
  "Confucianism": [],
  "Indigenous / traditional religion": [],
  "Paganism / Neopaganism": ["Wicca","Druidry","Heathenry","Hellenism"],
  "Spiritual but not religious": [],
  "Agnostic": [],
  "Atheist": [],
  "No religion": [],
};
export const religionChoices=Object.keys(religionDenominations).sort((a,b)=>a.localeCompare(b,"en"));
export const permitsDenomination=(religion:string)=>Boolean(religion)&&!["No religion","Agnostic","Atheist","Spiritual but not religious"].includes(religion);
export function profileTradition(religionOption:string,religionOther:string,denomOption:string,denomOther:string){
  if(religionOption!=="Other" && religionOption!=="" && !Object.hasOwn(religionDenominations,religionOption))return null;
  const religion=religionOption==="Other"?religionOther.trim():religionOption;
  if(religion.length>80||(religionOption==="Other"&&!religion))return null;
  const can=permitsDenomination(religionOption);
  const options=religionDenominations[religionOption]??[];
  if(can && denomOption!==""&&denomOption!=="Other"&&!options.includes(denomOption))return null;
  const denomination=can?(denomOption==="Other"?denomOther.trim():denomOption):"";
  if(denomination.length>100||(can&&denomOption==="Other"&&!denomination))return null;
  return {religion,denomination};
}

const iso6391 = "aa ab ae af ak am an ar as av ay az ba be bg bh bi bm bn bo br bs ca ce ch co cr cs cu cv cy da de dv dz ee el en eo es et eu fa ff fi fj fo fr fy ga gd gl gn gu gv ha he hi ho hr ht hu hy hz ia id ie ig ii ik io is it iu ja jv ka kg ki kj kk kl km kn ko kr ks ku kv kw ky la lb lg li ln lo lt lu lv mg mh mi mk ml mn mr ms mt my na nb nd ne ng nl nn no nr nv ny oc oj om or os pa pi pl ps pt qu rm rn ro ru rw sa sc sd se sg si sk sl sm sn so sq sr ss st su sv sw ta te tg th ti tk tl tn to tr ts tt tw ty ug uk ur uz ve vi vo wa wo xh yi yo za zh zu".split(" ");
const languageNames = new Intl.DisplayNames(["en"],{type:"language",fallback:"none"});
export const profileLanguages: [string,string][] = [
  ["en","English"],["he","Hebrew"],["ar","Arabic"],
  ...iso6391.filter(code=>!["en","he","ar"].includes(code)).flatMap(code=>{
    const name=languageNames.of(code);
    return name ? [[code,name] as [string,string]] : [];
  }).sort((a,b)=>a[1].localeCompare(b[1],"en")),
];
export const languageLabel = new Map(profileLanguages);
