/** #726: original factual summaries of explicitly located sources.
 * Owner's v1.1.0 draft was an intake guide, not a source of historical facts.
 * No draft wording, source text, images, inferred coordinates or private URLs.
 */
export type Perspective="scripture"|"jewish"|"christian"|"islamic"|"lds"|"historical";
export type SourceLocator={label:string;osis?:string;url?:string};
export type EncyclopediaClaim={perspective:Perspective;text:string;sources:readonly SourceLocator[]};
export type EncyclopediaEntry={
 id:string;name:string;category:"person"|"ruler"|"prophet"|"priest"|"city"|"mountain"|"object"|"event";
 era:string;aliases:readonly string[];claims:readonly EncyclopediaClaim[];
 related?:readonly {id:string;label:string;relationship:string}[];
};
export const perspectives:Record<Perspective,string>={scripture:"Scriptural account",jewish:"Jewish traditions",christian:"Christian interpretations",islamic:"Islamic accounts",lds:"Latter-day Saint accounts",historical:"Historical and archaeological evidence"};
const b=(label:string,osis:string):SourceLocator=>({label,osis});
const x=(label:string,url:string):SourceLocator=>({label,url});
const c=(perspective:Perspective,text:string,...sources:SourceLocator[]):EncyclopediaClaim=>({perspective,text,sources});
const e=(id:string,name:string,category:EncyclopediaEntry["category"],era:string,aliases:readonly string[],claims:readonly EncyclopediaClaim[],related?:EncyclopediaEntry["related"]):EncyclopediaEntry=>({id,name,category,era,aliases,claims,related});
const shem="person:42c0816cb677d54705de1670",melchizedek="person:223e829655fcb5f6594a3f23",asenath="person:6041461d7117ad4cc02f2031",dinah="person:5a8f1a8df5c875a54323a735",joseph="person:e99e8e54d934c0bd866ca8eb",abraham="person:75f2e7b4f85edfc21dadac37",moses="person:9ad8afef0393740103af1347",cyrus="person:d77a75a3a736f0a837748c21";
const ned=x("Nedarim 32b:7, Babylonian Talmud","https://www.sefaria.org/Nedarim.32b.7");
const ramban=x("Ramban, commentary on Genesis 14:18:1","https://www.sefaria.org/Ramban_on_Genesis.14.18.1");
const pre=x("Pirkei DeRabbi Eliezer 38:1–2","https://www.sefaria.org/Pirkei_DeRabbi_Eliezer.38.1-2");
const q12=x("Quran 12 (Yusuf)","https://quran.com/12");
const q37=x("Quran 37:100–113","https://quran.com/37/100-113");
const q248=x("Quran 2:248","https://quran.com/2/248");
const cylinder=x("Smithsonian Institution, Plaster Cast of Cyrus Cylinder (catalog record)","https://www.si.edu/object/plaster-cast-cyrus-cylinder%3Anmnhanthropology_8235109");
const tels=x("UNESCO World Heritage Centre, Biblical Tels (2005), criteria ii–iv","https://whc.unesco.org/en/list/1108/");
const hebron=x("UNESCO World Heritage Centre, Hebron/Al-Khalil Old Town (2017), outstanding universal value","https://whc.unesco.org/en/list/1565/");
const capernaum=x("Custody of the Holy Land, Capernaum archaeological survey","https://www.custodia.org/en/sanctuaries/capernaum/");
export const encyclopediaEntries:readonly EncyclopediaEntry[]=[
 e(shem,"Shem","person","Primeval narratives",[],[
  c("scripture","Genesis presents Shem as a son of Noah and traces a line of descendants through him toward Abram.",b("Genesis 5:32","Gen.5.32"),b("Genesis 11:10–26","Gen.11.10")),
  c("jewish","A rabbinic interpretation connects Shem with the priest-king Melchizedek. Ramban expressly discusses this identification; it is not an explicit identification in Genesis.",ned,ramban)
 ],[{id:melchizedek,label:"Melchizedek",relationship:"Proposed identity in rabbinic tradition; distinct scriptural records."}]),
 e(melchizedek,"Melchizedek","priest","Patriarchal narratives",["Malki-tzedek"],[
  c("scripture","Genesis introduces the king of Salem as a priest who meets and blesses Abram. Psalm 110 invokes this priestly name.",b("Genesis 14:18–20","Gen.14.18"),b("Psalm 110:4","Ps.110.4")),
  c("jewish","Nedarim links the priesthood with Shem and describes its transfer to Abraham; Ramban explicitly identifies Melchizedek with Shem.",ned,ramban),
  c("christian","Hebrews interprets the episode as a pattern for Jesus’ priesthood, emphasizing how Melchizedek is presented in the scriptural record.",b("Hebrews 7:1–17","Heb.7.1"))
 ],[{id:shem,label:"Shem",relationship:"Proposed identity in rabbinic tradition; no canonical merge."}]),
 e(asenath,"Asenath","person","Patriarchal narratives",["Aseneth","Asenat"],[
  c("scripture","Pharaoh gives Joseph Asenath, identified in Genesis as a daughter of Potiphera of On. She becomes the mother of Manasseh and Ephraim.",b("Genesis 41:45","Gen.41.45"),b("Genesis 41:50–52","Gen.41.50")),
  c("jewish","Pirkei DeRabbi Eliezer presents a later account in which Asenath is born to Dinah and raised in Potiphera’s Egyptian household. This is a tradition, not a statement made by Genesis.",pre)
 ],[{id:dinah,label:"Dinah",relationship:"Proposed biological mother in Pirkei DeRabbi Eliezer."},{id:joseph,label:"Joseph (son of Jacob)",relationship:"Husband in Genesis 41:45."}]),
 e(dinah,"Dinah","person","Patriarchal narratives",["Dina"],[
  c("scripture","Dinah is introduced as Leah and Jacob’s daughter. Genesis 34 describes her assault by Shechem and the retaliatory violence of Simeon and Levi.",b("Genesis 30:21","Gen.30.21"),b("Genesis 34:1–31","Gen.34.1")),
  c("jewish","Pirkei DeRabbi Eliezer supplies an additional story about a daughter born to Dinah, identified with Joseph’s wife Asenath.",pre)
 ],[{id:asenath,label:"Asenath",relationship:"Proposed daughter in a later rabbinic account."}]),
 e(joseph,"Joseph","person","Patriarchal narratives",["Yusuf","Son of Jacob"],[
  c("scripture","Joseph, son of Rachel and Jacob, is sold by his brothers and eventually administers food provisions in Egypt during a famine. His family later settles there.",b("Genesis 30:24","Gen.30.24"),b("Genesis 37:28","Gen.37.28"),b("Genesis 41:39–49","Gen.41.39"),b("Genesis 46:1–7","Gen.46.1")),
  c("islamic","Surah Yusuf relates Joseph’s dreams, separation from his family and eventual reunion as a prophetic narrative.",q12)
 ],[{id:asenath,label:"Asenath",relationship:"Wife in Genesis 41:45."}]),
 e(abraham,"Abraham","prophet","Patriarchal narratives",["Abram","Ibrahim"],[
  c("scripture","Abram leaves his homeland in response to a divine call. Genesis portrays him as the recipient of covenant promises and later records his change of name to Abraham.",b("Genesis 12:1–3","Gen.12.1"),b("Genesis 17:1–8","Gen.17.1")),
  c("christian","Paul discusses Abraham’s trust in God when explaining faith and righteousness, making the patriarch a model in his argument.",b("Romans 4:1–5","Rom.4.1")),
  c("islamic","The Quran recounts Ibrahim receiving the promise of a son and being tested through a dream involving that son’s sacrifice.",q37)
 ]),
 e("person:180d1fccc05a9034d97fa0e6","Hagar","person","Patriarchal narratives",["Hajar"],[
  c("scripture","Hagar, an Egyptian woman in Sarah’s household, bears Ishmael to Abram. Genesis recounts her encounters with divine messengers and her life in the wilderness.",b("Genesis 16:1–16","Gen.16.1"),b("Genesis 21:8–21","Gen.21.8")),
  c("christian","Paul expressly treats the two women Hagar and Sarah as figures in an allegorical reading of two covenants.",b("Galatians 4:21–31","Gal.4.21"))
 ]),
 e(moses,"Moses","prophet","Exodus and wilderness narratives",["Moshe","Musa"],[
  c("scripture","Exodus presents Moses as the leader called to bring the Israelites out of Egypt and as the mediator who receives covenant instructions at Sinai.",b("Exodus 3:1–12","Exod.3.1"),b("Exodus 19:1–8","Exod.19.1")),
  c("historical","The monastery of Saint Catherine in the Sinai Peninsula preserves a long history of religious pilgrimage connected with the remembered revelation to Moses. Its sixth-century foundation does not establish the date or location of the original narrative.",x("UNESCO World Heritage Centre, Saint Catherine Area, criterion vi","https://whc.unesco.org/en/list/954/"))
 ]),
 e("person:5c6d5aecd00b1d8225aaf3d0","David","ruler","Monarchy narratives",[],[
  c("scripture","Samuel describes David’s anointing and rise to kingship. Second Samuel portrays Jerusalem as his royal center.",b("1 Samuel 16:1–13","1Sam.16.1"),b("2 Samuel 5:6–10","2Sam.5.6")),
  c("christian","Matthew introduces Jesus with a genealogy that places David in his ancestral line.",b("Matthew 1:1–17","Matt.1.1"))
 ]),
 e(cyrus,"Cyrus","ruler","Exile and Second Temple",["Cyrus the Great"],[
  c("scripture","Ezra attributes permission to rebuild the Jerusalem temple to a decree by Cyrus, and Isaiah presents him as a ruler used by God.",b("Ezra 1:1–4","Ezra.1.1"),b("Isaiah 45:1","Isa.45.1")),
  c("historical","A surviving cuneiform foundation deposit, known as the Cyrus Cylinder, dates to the aftermath of Cyrus’s conquest of Babylon in 539 BCE. It establishes that imperial setting, not the precise wording of Ezra's decree.",cylinder)
 ]),
 e("place:e8580642996e05d0e06de50b","Jerusalem","city","Monarchy and later periods",["Yerushalayim","Al-Quds"],[
  c("scripture","Second Samuel depicts David establishing his royal center at Jerusalem; First Kings describes the dedication of the temple in Solomon’s reign.",b("2 Samuel 5:6–10","2Sam.5.6"),b("1 Kings 8:1–11","1Kgs.8.1")),
  c("historical","Jerusalem retains sites central to Jewish, Christian and Muslim religious heritage, including the Western Wall, the Church of the Holy Sepulchre and the Dome of the Rock. Their later architectural histories are distinct from the biblical narrative chronology.",x("UNESCO World Heritage Centre, Old City of Jerusalem and its Walls","https://whc.unesco.org/en/list/148/"))
 ]),
 e("place:678f5f5ecca612075e8731e2","Bethlehem","city","Monarchy and later periods",["Beit Lechem"],[
  c("scripture","The Book of Ruth places the story of Ruth and Boaz at Bethlehem in Judah. Samuel’s narrative connects the town with Jesse’s family and David’s anointing.",b("Ruth 1:1–2","Ruth.1.1"),b("Ruth 4:13–22","Ruth.4.13"),b("1 Samuel 16:1","1Sam.16.1")),
  c("christian","Matthew and Luke both associate Bethlehem with Jesus’ birth.",b("Matthew 2:1","Matt.2.1"),b("Luke 2:4–7","Luke.2.4")),
  c("historical","The Church of the Nativity is a documented early Christian pilgrimage site on the traditionally identified birthplace. Its monumental church history is evidence of that tradition, not a contemporary birth record.",x("UNESCO World Heritage Centre, Birthplace of Jesus (2012), criterion iv","https://whc.unesco.org/en/list/1433/"))
 ]),
 e("place:7734ef73f2aa1bc1e1475aa8","Capernaum","city","Roman period",["Kfar Nahum","Tell Hum"],[
  c("christian","The Gospels describe Jesus teaching and carrying out healings in Capernaum by the Sea of Galilee.",b("Matthew 4:13","Matt.4.13"),b("Mark 1:21–34","Mark.1.21")),
  c("historical","The excavated site at Tell Hum is associated with ancient Capernaum by the archaeologists who have studied it. Khirbet Minyeh was a historical alternative identification; the two candidate locations are not equally supported by modern archaeological work.",capernaum,x("Schaff-Herzog Encyclopedia, Capernaum (1908), historical identification debate","https://ccel.org/ccel/schaff/encyc02.html?term=capernaum"))
 ]),
 e("place:4736498ecb6dec01da30fb89","Jericho","city","Early settlement and later periods",["Tell es-Sultan"],[
  c("scripture","Joshua presents Jericho as the first city encountered after the Israelites’ crossing of the Jordan.",b("Joshua 6:1–5","Josh.6.1")),
  c("historical","Tell es-Sultan preserves deposits from settlement over many millennia, including evidence of Neolithic occupation and early urban development. The archaeology establishes an ancient settlement; a particular biblical destruction event requires separate dating evidence.",x("UNESCO World Heritage Centre, Ancient Jericho/Tell es-Sultan (2023), criteria iii–iv","https://whc.unesco.org/en/list/1687/"))
 ]),
 e("place:c40bbd527a0385dfa61e81f8","Beersheba","city","Patriarchal and monarchy narratives",["Beer Sheba"],[
  c("scripture","Genesis places Hagar and Ishmael in the wilderness of Beersheba and later describes a well dispute and agreement involving Abraham.",b("Genesis 21:14","Gen.21.14"),b("Genesis 21:22–34","Gen.21.22")),
  c("historical","Tel Beer Sheba is one of UNESCO’s three Biblical Tels, whose archaeological features include organized urban construction and water management. These remains do not identify the particular well mentioned in Genesis.",tels)
 ]),
 e("place:874c1f6958afbffde853ee7d","Hebron","city","Patriarchal and later periods",["Al-Khalil"],[
  c("scripture","Genesis associates Abraham with Mamre near Hebron and records his acquisition of the burial plot at Machpelah.",b("Genesis 13:18","Gen.13.18"),b("Genesis 23:1–20","Gen.23.1")),
  c("historical","A monumental enclosure around the traditional Cave of Machpelah and the later religious buildings are central to the old town’s heritage. Judaism, Christianity and Islam venerate the traditional burial location; the architectural remains do not independently identify the buried patriarchs.",hebron)
 ]),
 e("place:abbb794363cfb0007331c6eb","Nineveh","city","Assyrian period",[],[
  c("scripture","Nineveh appears in the book of Jonah as the focus of a prophet's mission, and in Nahum as the focus of a prophecy of judgment.",b("Jonah 1:1–2","Jonah.1.1"),b("Nahum 1:1","Nah.1.1")),
  c("historical","Assyrian palaces at Nineveh are known from excavations, including Sennacherib’s palace and Ashurbanipal’s library tablets. The material record establishes an imperial city, not every event described in Jonah.",x("The Metropolitan Museum of Art, Nineveh (2017)","https://www.metmuseum.org/essays/nineveh"))
 ]),
 e("place:b4de8e7a62f0cca37ac7d17f","Sodom","city","Patriarchal narratives",[],[
  c("scripture","Genesis locates Sodom in the narrative of Lot and relates the destruction of the cities of the plain.",b("Genesis 13:10–13","Gen.13.10"),b("Genesis 19:24–29","Gen.19.24"))
 ]),
 e("place:01bc36ab4f72a6dbf6c85966","Sinai","mountain","Exodus and wilderness narratives",["Horeb","Jebel Musa"],[
  c("scripture","The Exodus narrative presents Sinai as the mountain where the Israelites receive covenant instructions.",b("Exodus 19:1–8","Exod.19.1"),b("Exodus 20:1–17","Exod.20.1")),
  c("historical","The Saint Catherine Area preserves a sixth-century monastery and an ancient tradition associating the surrounding mountain with Moses. This tradition does not resolve the biblical mountain’s geographic identification.",x("UNESCO World Heritage Centre, Saint Catherine Area (2002), criterion vi","https://whc.unesco.org/en/list/954/"))
 ]),
 e("place:8298be9ccfcea555fbc263f3","Babylon","city","Exile and later periods",["Babel"],[
  c("scripture","Second Kings presents Babylon as the center of the empire that deported people from Judah.",b("2 Kings 24:10–16","2Kgs.24.10")),
  c("historical","Ancient Babylon’s archaeological site preserves features of a major Mesopotamian urban center. UNESCO distinguishes surviving archaeological fabric from later reconstructions. The city entered Persian rule in 539 BCE.",x("UNESCO World Heritage Centre, Babylon (2019)","https://whc.unesco.org/en/list/278/"),cylinder)
 ]),
 e("article:ark-of-the-covenant","Ark of the Covenant","object","Exodus and wilderness narratives",["Ark","Aron ha-berit","Tabut"],[
  c("scripture","Exodus gives instructions for a chest associated with covenant testimony and describes a gold covering and cherubim. The narrative later makes the ark central to worship.",b("Exodus 25:10–22","Exod.25.10"),b("Exodus 40:20–21","Exod.40.20")),
  c("christian","Hebrews refers to the ark in its description of the inner sanctuary and its sacred furnishings.",b("Hebrews 9:3–5","Heb.9.3")),
  c("islamic","Quran 2:248 presents the coming of the ark as a sign associated with a king and with relics from the families of Moses and Aaron.",q248)
 ]),
 e("article:binding-of-isaac","Binding of Isaac","event","Patriarchal narratives",["Akedah","Sacrifice of Abraham"],[
  c("scripture","Genesis 22 relates a test of Abraham involving his son Isaac; the action is interrupted and a ram becomes the offering.",b("Genesis 22:1–14","Gen.22.1")),
  c("christian","Hebrews cites Abraham’s willingness in its discussion of faithful trust.",b("Hebrews 11:17–19","Heb.11.17")),
  c("islamic","Quran 37:100–113 recounts Abraham’s dream and his son’s submission in a similar test, but the son is not named in the sacrifice episode itself.",q37)
 ],[{id:abraham,label:"Abraham",relationship:"Central figure in Genesis 22 and Quran 37."}])
];
