// Original study notes written for DrashX, keyed by public book slug and chapter (#824).
// Keep each to what the chapter itself says, name a tradition when a reading belongs to one, and add chapters
// one at a time by hand. Never generate these in bulk.
export type ChapterStudy = {
  context: readonly string[];
  questions: readonly string[];
  /** Where a claim that is not in the chapter comes from: a page, a verse here, or a printed work. */
  sources?: readonly { label: string; href?: string }[];
  /** Only for books the public cross-reference list does not cover. */
  related?: readonly { book: string; chapter: number; verse: number }[];
};

export const chapterStudies: Readonly<Record<string, ChapterStudy>> = {
  "genesis/1": {
    context: [
      "Genesis 1 is built like a poem with a refrain. God speaks, something comes to be, God sees that it is good, and evening and morning close the day. The first three days make places: light and dark, sky and sea, dry land. The next three fill them: sun, moon and stars, then birds and fish, then animals and people.",
      "The pattern matters most where it breaks. The second day is not called good. The third and sixth days each hold two acts of creation. The last time the word appears, it becomes “very good”, and it describes everything together instead of any one part.",
      "The sun and moon are never named. They are only “the greater light” and “the lesser light”, made on the fourth day, after light itself. Some interpreters read that as a quiet answer to neighbouring peoples who worshipped them. The chapter calls God only Elohim, a general word for God. In chapter 2 it is joined by the four-letter name, shown in this translation as “the LORD”.",
    ],
    questions: ["Why might the second day pass without the words “it was good”?", "What does it mean that people are made “in the image of God” before they have done anything?", "Which part of the pattern would you miss if it were left out?"],
    sources: [{ label: "Nahum M. Sarna, The JPS Torah Commentary: Genesis, on 1:14–18 (publisher preview)", href: "https://biblia.com/reference/Ge1.31?resourceName=jpstorahge" }],
  },
  "genesis/2": {
    context: [
      "Chapter 2 begins by finishing chapter 1. God rests on the seventh day, and it becomes the first thing in the Bible to be called holy: a time, not a place or an object.",
      "Then the camera moves in close. Instead of speaking the world into being, God forms, breathes, plants and builds. The Hebrew plays on two words: the human, adam, is formed from the ground, adamah. The person is given work before anything has gone wrong, to tend the garden and to guard it.",
      "After seven times “good” in chapter 1, this chapter has the first “not good”: “It is not good that the man should be alone.” The animals are brought and named, but none is a match. The Hebrew phrase for the partner who is needed, ezer kenegdo, joins the idea of help with the idea of standing opposite, face to face. The chapter ends with the two of them naked and unashamed, and the next verse picks up that word with a pun.",
    ],
    questions: ["What changes when you read this chapter beside chapter 1 instead of blending them?", "Why does the man name the animals before he meets the woman?", "What might it mean to be a help who also stands opposite someone?"],
  },
  "genesis/3": {
    context: [
      "Genesis 3 is a chapter of conversations. The serpent opens with a question that slightly misquotes God. The woman’s answer adds a detail that was not in the command: “neither shall ye touch it.” Before anyone eats, words have already begun to shift.",
      "It helps to notice what the text does not say. The fruit is not named. The serpent is described as the most subtle of the animals God made. The chapter does not call it Satan; that link is made in later writings, and the New Testament makes it in Revelation 12:9. The word “sin” does not appear until the next chapter, in the story of Cain and Abel.",
      "After they eat, God asks questions too, beginning with “Where art thou?” Each person answers by pointing to someone else. The serpent and the ground are cursed, but the man and woman are not. They are told how hard life will be. Then, before they leave the garden, God makes them clothes. The fig leaves they sewed for themselves give way to garments of skins. Some readers see care there, placed right beside the consequence.",
    ],
    questions: ["Why would God ask where they are?", "How does the woman’s version of the command differ from the one in chapter 2, and does it matter?", "What do the garments of skins add to the ending?"],
    sources: [{ label: "Revelation 12:9" }],
  },
  "psalms/1": {
    context: [
      "The book of Psalms is a book of prayer, but it does not begin with one. Psalm 1 speaks to the reader, not to God. It stands at the door and asks what kind of person is about to come in.",
      "The first verse slows down as it goes: walked, stood, sat. A person passing by bad company can end up settled in it. The one who is happy does something else, and does it “day and night”. The Hebrew verb behind “meditate” is a sound as well as a thought. It can mean to murmur, as someone does when reading quietly aloud.",
      "Two pictures follow, and they are not equal. The tree gets a full verse, with water, fruit, season and leaf. The wicked get one line: chaff, which is dry, light and gone. The tree is also planted, not wild. Someone chose the place. The first word of the psalm, “happy”, returns in the last line of Psalm 2, and one rabbinic tradition counts the two as a single psalm.",
    ],
    questions: ["What has moved you from walking past something to sitting down in it, for better or worse?", "The tree gives fruit “in its season”. What does that say about the times when nothing seems to grow?", "Why open a book of prayers with a choice?"],
    sources: [{ label: "Psalms 2:12", href: "/read/psalms/2#verse-number-12" }, { label: "Babylonian Talmud, Berakhot 10a:1", href: "https://www.sefaria.org/Berakhot.10a.1" }],
  },
  "psalms/91": {
    context: [
      "Psalm 91 opens with four names for God in two verses: Most High, Almighty, the LORD, my God. Each comes with a kind of shelter: a hiding place, a shadow, a refuge, a fortress. The speaker is gathering every word for safety they know.",
      "The voice then changes. Someone begins to speak to “thee”, promising protection from snares, sickness, terror by night and arrows by day. In the last three verses a third voice enters, and it is God’s: “I will answer him; I will be with him in trouble.” That last promise is worth weighing. It does not say there will be no trouble. It says who will be there.",
      "The Talmud calls this a song against harm, and it became part of the Jewish bedtime prayer. The psalm itself has no heading in Hebrew and names no author.",
    ],
    questions: ["Who do you imagine speaking in the middle section?", "How do you read “There shall no evil befall thee” next to “I will be with him in trouble”?", "Which of the four opening names would you reach for first?"],
    sources: [{ label: "Babylonian Talmud, Shevuot 15b:8", href: "https://www.sefaria.org/Shevuot.15b.8" }, { label: "Encyclopaedia Judaica, “Night Prayer”", href: "https://www.jewishvirtuallibrary.org/night-prayer" }],
  },
  "proverbs/3": {
    context: [
      "A parent is talking to a child, and the first twelve verses fall into pairs. An instruction comes first, then what may follow from it: remember, and find peace; trust, and find a straight path; give, and find enough. The last pair is the hardest one. Correction, it says, can be a form of love.",
      "The middle of the chapter turns into a poem in praise of wisdom. It opens and closes with the word “happy”, and between them wisdom is more precious than rubies and holds long life in her hand. Verse 18 calls her “a tree of life to them that lay hold upon her”. In Ashkenazic and other Jewish traditions those words, with the verse before them, are recited or sung as the Torah scroll is returned to the ark.",
      "Then the chapter comes down to the street. In Hebrew, five verses in a row begin with “do not”: do not hold back what you owe, do not say “come back tomorrow” when you have it today, do not plan harm against someone who trusts you, do not pick a fight, do not envy the violent. Read this way, the trust in God of verse 5 ends in fairness to a neighbour.",
    ],
    questions: ["What is the difference between using your understanding and leaning on it?", "Who is waiting for something you could give today?", "Are the promises in the first ten verses guarantees, or a description of how life tends to go?"],
    sources: [{ label: "Siddur Ashkenaz, Shabbat, Shacharit, Returning Sefer to Aron 6", href: "https://www.sefaria.org/Siddur_Ashkenaz,_Shabbat,_Shacharit,_Returning_Sefer_to_Aron.6" }],
  },
  "isaiah/53": {
    context: [
      "The poem really begins three verses earlier, at Isaiah 52:13, where God speaks about “My servant”. In chapter 53 another voice takes over: “Who would have believed our report?” These speakers are a “we” who once looked at someone suffering and decided he deserved it. Now they see that they were wrong.",
      "Follow the pronouns and the shape of the poem appears. “He was despised… we esteemed him not.” “Our diseases he did bear.” “All we like sheep did go astray.” The servant himself says nothing. He is compared to a lamb and to a sheep, silent before those who harm him. God speaks again at the end, and gives him a portion among the great.",
      "Who is the servant? The chapter does not say, and readers have answered differently. Elsewhere in Isaiah the servant is named as Israel (41:8, 49:3), and Rashi reads the whole nation here. One passage in the Talmud applies verse 4 to the Messiah. Christian tradition reads the chapter as speaking of Jesus, as Philip does in Acts 8. It helps to say which answer you are starting from before you read closely.",
    ],
    questions: ["What made the “we” of the poem change their minds?", "Have you ever explained someone’s suffering and later found you were wrong?", "How does reading from 52:13 change the chapter?"],
    sources: [{ label: "Rashi on Isaiah 53:3", href: "https://www.sefaria.org/Rashi_on_Isaiah.53.3" }, { label: "Babylonian Talmud, Sanhedrin 98b:14", href: "https://www.sefaria.org/Sanhedrin.98b.14" }, { label: "Acts 8:30–35" }],
  },
  "matthew/1": {
    context: [
      "Matthew starts with a list of names, and it is tempting to skip it. By naming David and Abraham in the opening line, Matthew situates Jesus in Israel’s history. Verse 17 counts the list as three groups of fourteen: up to David, down to the exile, and on to Jesus.",
      "Four women appear in the list before Mary: Tamar, Rahab, Ruth and “her who had been Uriah’s wife”. Matthew does not say why. Many readers notice that each of their stories has something irregular or risky in it, and think they prepare the way for Mary’s.",
      "The second half belongs to Joseph. He is called righteous, and his first plan shows what Matthew means: he looks for the way that will harm Mary least. After the dream he does what he is told. In the whole Gospel, he never speaks a word. The chapter quotes Isaiah for the name Immanuel, “God with us”. The last line of Matthew returns to it, when Jesus says, “I am with you always.”",
    ],
    questions: ["Which name in the list would you want to look up first?", "What does Joseph’s first plan tell you about how he understood being righteous?", "Why might Matthew begin and end his Gospel with the same promise?"],
  },
  "matthew/16": {
    context: [
      "The chapter begins with people asking for a sign and ends with Jesus describing a cross. In between, everything turns on one question. In the region of Caesarea Philippi, Jesus first asks what others are saying about him, and then, “But who do you say that I am?”",
      "Peter answers, and Jesus calls him blessed. The Greek has a play on words: Peter is Petros, and rock is petra. The word rendered “assembly” in the reference translation is ekklesia, often translated “church”. Among the four Gospels it appears only in Matthew, here and in chapter 18. Christians differ over whether the rock is Peter himself, his confession of faith, or Christ. Augustine gave more than one answer and left the choice to the reader. Catholic teaching connects the verse with Peter’s office, continued in the bishops and the pope.",
      "Only a few lines later the same Peter objects to the idea of suffering, and hears “Get behind me, Satan!” He has the right title for Jesus and the wrong picture of what it means. The invitation that follows, to take up a cross and follow, corrects the picture for everyone who is listening.",
    ],
    questions: ["What is the difference between the first question and the second?", "How can Peter be so right and so wrong within a few verses?", "What do you think it means to lose your life and find it?"],
    sources: [{ label: "Augustine, Retractations 1.21.1 (Latin text)", href: "https://www.augustinus.it/latino/ritrattazioni/ritrattazioni_1_libro.htm" }, { label: "Catechism of the Catholic Church, 881", href: "https://www.vatican.va/archive/ENG0015/__P2A.HTM" }],
  },
  "zephaniah/3": {
    context: [
      "Zephaniah’s last chapter begins in one mood and ends in another. The first verses accuse a city, and it soon becomes clear that the city is Jerusalem. Her princes are lions, her judges are wolves, her prophets cannot be trusted and her priests have done harm. The people whose work was to protect others have been feeding on them.",
      "Watch for the phrase “in the midst”. The corrupt princes are in the midst of the city in verse 3. The LORD is in the midst of her in verse 5. By verses 15 and 17 the phrase has become a comfort: “The LORD thy God is in the midst of thee.” The place is the same. What has changed is who is left there: “an afflicted and poor people”, honest and unafraid.",
      "Verse 9 promises the peoples “a pure language” so that they can call on God together, and some readers hear the story of Babel in Genesis 11 being undone. The city is told to sing in verse 14, and in verse 17 it is God who rejoices over her, “with singing”.",
    ],
    questions: ["Why does the prophet begin with leaders?", "What would “a pure language” sound like where you live?", "Verse 17 also says God will be “silent in His love”. How do silence and singing fit together?"],
    sources: [{ label: "Genesis 11:1–9", href: "/read/genesis/11#verse-number-1" }],
  },
  "alma/32": {
    context: [
      "Alma is teaching among the Zoramites, and the people who come to him are poor. They helped build the synagogues and have been shut out of them because of their clothes. Their question is practical: where can we worship now? Alma turns to face them, because he sees that being humbled has made them ready to listen.",
      "His answer moves from place to faith. Faith, he says, “is not to have a perfect knowledge of things”. It can begin smaller still, with only a desire to believe. Then comes the comparison the chapter is known for. It is worth reading slowly, because the seed is the word, not faith. Faith is the willingness to plant it and see what happens.",
      "The experiment has stages: give it room, don’t throw it out, notice whether it grows, and keep caring for it. The danger Alma describes at the end is neglect. If the tree withers, “this is not because the seed was not good”. The last verses reach the fruit, and some readers connect it with the tree in Lehi’s dream, in 1 Nephi 8.",
    ],
    questions: ["What does a desire to believe look like in ordinary life?", "Which stage of the experiment is hardest for you: planting, waiting or caring for it?", "Why does Alma say the seed is the word?"],
    related: [{ book: "alma", chapter: 31, verse: 23 }, { book: "alma", chapter: 33, verse: 23 }, { book: "1-nephi", chapter: 8, verse: 10 }],
  },
  "alma/37": {
    context: [
      "Alma is handing over his life’s work. He has just told his son Helaman the story of his own conversion in chapter 36. Now he gives him the records: the plates of brass, the plates of Nephi, and the twenty-four plates of a people who were destroyed. This is a father telling a son what to keep and why.",
      "The best-known line is in verse 6: “by small and simple things are great things brought to pass”. In context, the small things are written records. Alma’s point is that people were changed because someone kept writing, and someone else kept the writing safe.",
      "The chapter ends with one more object, the compass their ancestors called the Liahona. It was easy to use, and that was the problem. It worked by faith, and when people grew careless it stopped. Alma turns it into a comparison: following the word of Christ is just as simple, and just as easy to neglect. He asks his son not to be slothful “because of the easiness of the way”. Between the records and the compass comes the advice many families know by heart: “learn wisdom in thy youth”.",
    ],
    questions: ["What small thing has had a large effect in your family?", "What would you want the next person to keep, and what would you tell them about it?", "Why might an easy way be harder to follow than a difficult one?"],
    related: [{ book: "alma", chapter: 36, verse: 3 }, { book: "1-nephi", chapter: 16, verse: 10 }, { book: "mosiah", chapter: 8, verse: 9 }],
  },
  "ali-imran/3": {
    context: [
      "The third surah takes its name from the family of Imran, who appear in verse 33. It opens by placing the Quran beside the Torah and the Gospel, and by describing its own verses. Some are definitive, “the foundation of the Book”, and others are open to more than one meaning. Verse 7 warns against chasing the unclear ones to cause trouble.",
      "The story of the family follows. The wife of Imran vows her unborn child to God, and the child is Mary. Zechariah cares for her, finds that she is provided for, and is moved to pray for a child of his own. The angels then bring Mary news of Jesus. One prayer leads to the next.",
      "The second half speaks to a community after a hard day. Verse 123 names the victory at Badr, and Ibn Kathir, citing the majority view among the commentators he discusses, connects the surrounding verses with the later battle of Uhud, where the believers suffered losses. The surah answers grief with patience, consultation and trust. It closes with people who reflect on the heavens and the earth while “standing, and sitting, and on their sides”, and with a call to be patient together.",
    ],
    questions: ["How do the prayers of Imran’s wife and Zechariah answer each other?", "What does verse 7 suggest about how to read a difficult passage?", "What helps a community after a loss, according to the second half?"],
    sources: [{ label: "Ibn Kathir (abridged), Quran 3:121–123", href: "https://quran.com/3:121/tafsirs/en-tafisr-ibn-kathir" }],
    related: [{ book: "maryam", chapter: 19, verse: 16 }, { book: "al-baqarah", chapter: 2, verse: 285 }, { book: "al-anfal", chapter: 8, verse: 9 }],
  },
};
