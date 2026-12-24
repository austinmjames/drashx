/**
 * The topics DrashX shows, chosen from OpenBible.info's much longer list.
 * Kept to subjects a reader of any tradition would look up: no contested questions and no verdicts in a title.
 * A few subjects are left out because the votes give one tradition's answer (Messiah, Torah).
 * [id, name shown, name in the source file, other names people type]
 */
/** Anyone can vote on the source site. These were voted into topics they do not speak to. */
export const TOPIC_EXCLUDED = new Set(["Lev.20.13", "Prov.23.13", "1Cor.6.9-11", "1Cor.14.34-35", "1Tim.2.11-14"]);

const row = (name: string, aliases: string[] = [], key = name.toLowerCase()): [string, string, string, string[]] =>
  [name.toLowerCase().replace(/[^a-z]+/g, "-"), name, key, aliases];

export const TOPIC_CHOICES = [
  row("Angels"), row("Anger", ["wrath"]), row("Animals"), row("Atonement"), row("Birth"), row("Blessing", ["blessings"]), row("Blood"), row("Bread"),
  row("Charity", ["almsgiving", "tzedakah", "צדקה"]), row("Children"), row("Comfort", ["consolation"]), row("Compassion"), row("Confession"), row("Conscience"), row("Contentment"),
  row("Courage", ["bravery", "boldness"]), row("Creation"), row("Death", ["dying"]), row("Debt"), row("Discipline"), row("Dreams"),
  row("Elders"), row("Encouragement"), row("Enemies"), row("Eternal life"), row("Evil"), row("Faith", ["belief", "emunah", "אמונה"]), row("Faithfulness"), row("Family"),
  row("Fasting"), row("Fathers"), row("Fear"), row("Fire"), row("Food", ["eating"]), row("Forgiveness", ["pardon"]), row("Freedom", ["liberty"]), row("Friendship", ["friends"]),
  row("Generosity"), row("Gentleness"), row("Glory"), row("Goodness"), row("Gossip", ["slander"]), row("Grace"), row("Gratitude", ["thankfulness", "thanksgiving"]),
  row("Greed"), row("Grief", ["mourning"]), row("Guidance"), row("Harvest"), row("Healing"), row("Heart"), row("Holiness"), row("Honesty"), row("Honor"), row("Hope"),
  row("Hospitality"), row("Humility", ["humbleness"]), row("Idolatry", ["idols"]), row("Inheritance"), row("Integrity"), row("Israel"), row("Jealousy", ["envy"]), row("Jerusalem", ["zion"]),
  row("Joy", ["gladness"]), row("Justice", ["mishpat", "משפט"]), row("Kindness", ["hesed", "chesed", "חסד"]), row("Kings"), row("Knowledge"), row("Law"), row("Laziness"),
  row("Leadership", ["leaders"]), row("Light"), row("Listening"), row("Loneliness"), row("Love", ["agape", "ἀγάπη", "ahavah", "אהבה"]), row("Loyalty"), row("Marriage"), row("Meditation"),
  row("Mercy"), row("Miracles", ["signs and wonders"]), row("Money"), row("Mothers"), row("Mountains"), row("Music", ["song", "singing"]),
  row("Nature"), row("Neighbors", ["neighbours"]), row("Oaths", ["swearing oaths"]), row("Obedience"), row("Old age", ["aging"]), row("Orphans"), row("Parables"), row("Passover", ["pesach", "פסח"]),
  row("Patience"), row("Peace", ["shalom", "שלום"]), row("Perseverance", ["endurance"]), row("Poverty", ["the poor"]), row("Praise"), row("Prayer", ["praying", "tefillah", "תפלה"]), row("Pride", ["arrogance"]),
  row("Priests", ["priesthood"]), row("Promises"), row("Prophecy"), row("Prophets"), row("Protection"), row("Redemption"), row("Repentance", ["teshuvah", "תשובה"]), row("Rest"),
  row("Resurrection"), row("Revenge", ["vengeance"]), row("Righteousness"), row("Sabbath", ["shabbat", "שבת"]), row("Sacrifice", ["offerings"]), row("Salvation"),
  row("Self-control", ["self control"], "self control"), row("Shepherds"), row("Silence"), row("Sleep"), row("Soul", ["nefesh", "נפש"]), row("Stars"), row("Strangers", ["foreigners", "immigrants"]),
  row("Strength"), row("Suffering"), row("Teaching"), row("Temple"), row("Temptation"), row("Ten Commandments"), row("Time"), row("Tithing", ["tithes"]),
  row("Trust"), row("Truth"), row("Unity"), row("Vows"), row("Water"), row("Wealth", ["riches"]), row("Widows"), row("Wilderness", ["desert"]), row("Wine"),
  row("Wisdom", ["hokhmah", "חכמה"]), row("Words", ["speech", "the tongue"]), row("Work", ["labor"]), row("Worry", ["anxiety"]),
];
