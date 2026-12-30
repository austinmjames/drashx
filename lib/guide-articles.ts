import type { Guide } from "./guides";

// Longer guides approved by Austin (AUS-282). Text allows **bold**, *italic* and [links](/path); app/guides/guide-text.tsx shows them.

export const sermonGuide: Guide = {
  slug: "turn-sermon-notes-into-a-book", label: "Christian", published: "2026-12-30",
  title: "How to Turn Your Sermon Notes Into a Book",
  metaTitle: "How to Turn Your Sermon Notes Into a Book | DrashX",
  description: "Learn how to turn a sermon series into a book: choose sermons, rewrite spoken messages for readers, protect privacy, edit chapters, and prepare to print.",
  deck: "A step-by-step plan for pastors and preachers who want to turn one sermon series into chapters people can read",
  opening: [
      "On Monday morning, a pastor opens the folder from last fall's sermon series on Matthew 5–7. There are six outlines, several pages of illustrations, and a recording of each service. The work of interpreting the Sermon on the Mount is largely done. Still, if he sent those outlines to a church member today, much of it would make sense only to someone who was sitting in the pew.",
      "To turn sermon notes into a book, choose one completed series, gather what you actually preached, and rewrite each sermon for a reader who wasn't there. Then combine repeated material, check your sources, and edit the whole thing as a single book. This guide walks through each step.",
    ],
  sections: [
    { title: "1. Choose one finished series", body: [
      "Start with a series that has a clear beginning and end. Expository sermons through a short letter, such as James, or through a section like the Sermon on the Mount, already follow an order. You can also use sermons on a single theme, such as prayer, if they don't overlap too much.",
      "Write one sentence describing the book and its reader: \"A six-chapter book on the Sermon on the Mount for Christians who want to read it on their own.\" This helps you decide what to keep. If you plan to give the book to new members, your congregation, or your own children, say so.",
      "Not every sermon needs a chapter. Set aside holiday messages and special services that don't serve the main theme. You may find that two short sermons belong in one chapter, or that a long one works better as two.",
    ] },
    { title: "2. Gather everything from the series", body: [
      "Collect your outlines, manuscripts, slides, and any recordings your church has kept. Your notes may contain only a few words where you actually spoke for several minutes. Listen to those parts of the recording, or get a transcript, before you discard anything.",
      "Save the original files in a separate folder and work on copies. During this stage, don't worry about polishing sentences.",
      "If a sermon drew on someone else's illustration or interpretation, check that the source is recorded. It's easier to find a missing citation now than when you're proofreading the final pages.",
    ] },
    { title: "3. Reduce each sermon to its main point and passage", body: [
      "For every sermon, write down the main passage and one sentence stating what you preached. Then list the parts of the sermon underneath:",
      { list: ["The opening story or question", "The explanation of the passage", "Illustrations and supporting scriptures", "The application and closing"]},
      "Look at all these outlines together. Did you explain the setting of the Sermon on the Mount in three different weeks? That's useful when people miss a Sunday, but a reader only needs it once. Move the best explanation into an introduction.",
      "Keep the Scripture at the center. A reader should be able to see where a verse ends and where your explanation begins.",
    ] },
    { title: "4. Rewrite spoken words for reading", body: [
      "A transcript makes a poor chapter on its own. Preachers repeat themselves, point to slides, refer to last week's church lunch, and ask people to turn to a passage. Those choices serve the congregation in the room. On the page, they slow the reader down.",
      "Here's an example of the change:",
      { quote: ["**Spoken sermon notes:** \"Turn with me to Matthew 6. Look at verse 25. Who here worried this week? Right, all of us. As I said last Sunday...\"", "**Revised chapter opening:** \"In Matthew 6:25–34, Jesus speaks to people worried about food, clothing, and tomorrow. He doesn't tell them those needs are unimportant. He points them to the birds and the lilies and asks them to trust their Father.\""]},
      "Keep your natural voice, including short sentences and direct questions. Just remove what depends on the service itself. Add headings that tell readers what each section covers.",
      "Check every illustration as you rewrite. If an illustration depends on a recent event or a person in your church, decide whether it still works. Remove names and identifying details from stories about counseling, illness, or family trouble unless the person has clearly agreed to share them.",
    ] },
    { title: "5. Give each chapter a consistent ending", body: [
      "End each chapter with a short summary, two or three questions, and a prayer or a practical step related to the passage. This makes the book useful both for someone reading alone and for a group reading it together.",
      "For Matthew 6:25–34, you might ask: \"What does Jesus' comparison with the birds teach about God's care?\" and \"What concern are you carrying into tomorrow that you could bring to God tonight?\" Questions drawn from the text are usually more helpful than general questions that could follow any sermon.",
    ] },
    { title: "6. Edit the whole manuscript", body: [
      "Set the chapters aside for a few days if you can, then read the book from start to finish. Write a brief introduction that explains who the book is for and how to use it. Add a short conclusion that returns to the main theme.",
      "Ask one or two readers to review it. Give one person the job of checking Bible references and quotations, and ask another to mark anything unclear. If the book will carry your church's name, follow whatever review process your church uses.",
      "Check permissions before printing. Most modern Bible translations limit how much of their text you can reproduce, and they require a credit line. Hymns, poems, and images may also need permission.",
    ] },
    { title: "7. Bring the chapters together for printing", body: [
      "A word processor is enough to prepare the manuscript. If you'd like to keep your explanations beside the verses, [DrashX](/) lets you write commentary and footnotes linked to specific verses and export a print-ready book. Its pre-print check lets you preview the book and find sections that have nothing to print.",
      "Whichever tool you use, print one test copy and read it on paper. Look for headings stranded at the bottom of a page, footnotes that don't match, and type that's too small.",
    ] },
  ],
  sample: "commentary",
  questions: [
    { question: "Should I include the whole sermon or only the main points?", answer: "Include what helps a new reader understand and apply the passage. You can cut repeated explanations, announcements, and long stories that only fit the original service." },
    { question: "Can I make a book from sermons on different topics?", answer: "Yes. Group them under a theme, choose an order that builds from one chapter to the next, and write short transitions. A finished series is usually easier for a first book." },
    { question: "Do I need to publish the book to sell it?", answer: "No. A printed copy for your congregation or family is a complete project. You can decide later whether to offer it more widely." },
  ],
  start: { book: "matthew", chapter: 6, label: "Start with Matthew 6" },
};
export const wordStudyGuide: Guide = {
  slug: "how-to-do-a-bible-word-study", label: "Christian", published: "2026-12-30",
  title: "How to Do a Bible Word Study",
  metaTitle: "How to Do a Bible Word Study: A Step-by-Step Guide | DrashX",
  description: "Learn how to do a Bible word study without knowing Hebrew or Greek. Follow John 3:3 through a concordance, compare verses, and write your findings.",
  deck: "Follow one word through Scripture, even if you don't read Hebrew or Greek",
  opening: [
      "At a weeknight Bible study, someone reads John 3:3 aloud and stops. Jesus tells Nicodemus that no one can see the kingdom of God unless he is born again. The person sitting next to them is using a different translation, one that says \"born from above.\" Both readers are looking at the same verse. What did John write?",
      "A Bible word study helps you answer that kind of question. You choose a word, learn how the original term is used, compare the verses where it appears, and decide what it means in the passage you started with. You don't need to read Hebrew or Greek to begin. A concordance and a Bible dictionary will give you most of what you need.",
    ],
  sections: [
    { title: "1. Choose a word from a passage you're already reading", body: [
      "Start with the whole passage rather than a random interesting word. Read John 3:1–8 before focusing on \"again.\" Nicodemus, a Pharisee and a leader, comes to Jesus at night. Jesus responds by speaking about being born again, and Nicodemus asks how someone can enter his mother's womb a second time.",
      "Write down why the word caught your attention. Good candidates include:",
      { list: ["A word that translations render differently", "An unfamiliar word, or an old English word whose meaning has changed", "A word that repeats within a passage", "A word that carries much of the passage's meaning, such as \"covenant,\" \"grace,\" or \"repent\""]},
      "One word is enough for a session. If you try to study every important word, you'll spend more time collecting definitions than understanding the text.",
    ] },
    { title: "2. Find the original Hebrew or Greek word", body: [
      "Most of the Old Testament was written in Hebrew, with some parts in Aramaic. The New Testament was written in Greek. English translations don't always translate one original word with the same English word, and the same English word can translate several original words.",
      "A concordance lists where words appear. James Strong's concordance gives each Hebrew and Greek dictionary entry a number, so you can follow the original word even when the English changes. Look up your verse, find the matching entry, and note the word, how it's pronounced, and the basic definitions.",
      "In John 3:3, \"again\" translates the Greek word *anothen* (ἄνωθεν), pronounced roughly AH-no-then. It can mean \"again,\" \"from above,\" or \"from the beginning.\"",
      "Use the original word as your starting point for further searching. If you only search for the English word \"again,\" you'll miss verses where the same Greek word was translated another way, and you'll pick up verses that use a different Greek word.",
    ] },
    { title: "3. Read several verses where the same word appears", body: [
      "Choose a range of verses, including others by the same author. For each one, read enough of the surrounding text to understand the sentence.",
      "Here are some examples for *anothen* in John's Gospel:",
      { table: { head: ["Verse", "What the verse says", "Meaning in context"], rows: [["John 3:3", "A person must be born *anothen* to see the kingdom of God.", "Jesus begins the conversation with Nicodemus."], ["John 3:7", "Jesus repeats that people must be born *anothen*.", "He restates the same requirement."], ["John 3:31", "The one who comes *anothen* is above all.", "From above. The verse contrasts that person with the one who is from the earth."], ["John 19:11", "Jesus tells Pilate he would have no authority unless it had been given *anothen*.", "From above."]]}},
      "Elsewhere, Luke 1:3 uses the word in the sense of \"from the very first,\" and Galatians 4:9 combines it with another word for \"again.\"",
      "If a word appears hundreds of times, start with the book you're reading, then look at other books by the same writer, and then check a few clearly different uses. Dictionary entries can show you the main meanings to look for.",
    ] },
    { title: "4. Decide which meaning fits your passage", body: [
      "Now return to the passage where you began. Which meaning makes sense of what the speaker and the listener say?",
      "In John 3, Nicodemus hears the idea of a second physical birth. Later in the same chapter, John uses *anothen* to describe the one who comes \"from above.\" Many Christians therefore understand Jesus' words to carry both ideas: a new birth that comes from God. The conversation depends on Nicodemus misunderstanding what Jesus says.",
      "John does something similar a few verses later. In John 3:8, the Greek word *pneuma* can mean \"wind\" or \"spirit,\" and English translations use both words in that verse to make sense of the sentence.",
    ] },
    { title: "5. Avoid a few common mistakes", body: [
      "**Don't assume every meaning applies every time.** A word can have several meanings without using all of them in one sentence. If you think two meanings are intended, as many readers do in John 3:3, point to evidence in the surrounding verses.",
      "**Don't judge meaning by a word's earliest history.** Words change over time. In English, the origins of a word don't tell you everything about how people use it today. The same is true of Hebrew and Greek. Focus on how the word is used in the Bible.",
      "**Don't draw a sharp line between similar words without checking.** It's tempting to say that one Greek word always means a higher kind of love and another always means a lower kind. Compare actual verses before making that claim. Writers often use different words for variety, and their meanings can overlap.",
      "**Don't treat an English translation's choices as the original text.** The King James Version sometimes uses different English words for one Greek word, just as newer translations do.",
    ] },
    { title: "6. Check your conclusion and write a short note", body: [
      "Read a trusted Bible dictionary or commentary after you've done your own work. See whether it raises anything you missed. Then write a few sentences in your own words:",
      { quote: ["**Passage:** John 3:3", "**Word:** *anothen* (ἄνωθεν), translated \"again\" or \"from above\"", "**Observation:** Nicodemus responds as though Jesus means being born a second time.", "**Comparison:** John 3:31 and John 19:11 use the same word for something that comes from above.", "**Conclusion:** Jesus' words can be heard as both a new birth and a birth from God. Nicodemus thinks only of another physical birth.", "**Application:** Where am I relying on my own understanding when Jesus is describing something only God can give?"]},
      "A notebook works well for this. If you want to look up original words online, the [DrashX concordance search](/search/concordance) lets you find a Hebrew or Greek word and see the verses where it appears. You can also save your findings as commentary on the verse and gather those notes into a book.",
    ] },
  ],
  sample: "commentary",
  questions: [
    { question: "How long does a Bible word study take?", answer: "You can complete a short one in about thirty minutes by choosing one word and reading four or five related verses. Set a limit before you start, and save any extra questions for another day." },
    { question: "What's the difference between a word study and a topical study?", answer: "A word study follows a particular word. A topical study follows an idea, such as forgiveness, wherever it appears, even in passages that use different words." },
    { question: "Can I do a word study with more than one English translation?", answer: "Yes. Comparing translations is a good way to notice differences and to start a study. To learn which original word was used, you'll still need a concordance, an interlinear Bible, or another tool that shows the Hebrew or Greek." },
  ],
  start: { book: "john", chapter: 3, label: "Start with John 3" },
};
export const grandchildrenGuide: Guide = {
  slug: "write-a-scripture-book-for-grandchildren", label: "Christian", published: "2026-12-30",
  title: "How to Write a Family Scripture Book for Your Grandchildren",
  metaTitle: "How to Write a Scripture Book for Grandchildren | DrashX",
  description: "Learn how to write a family Scripture book for your grandchildren, with prompts for choosing Bible passages, an entry template, and tips for sharing it.",
  deck: "A simple plan for passing on the Bible passages, memories, and prayers that shaped your faith",
  opening: [
      "Picture a grandfather sitting down to write his grandchildren a letter about his faith. He fills the first line with \"Dear kids,\" and then stops. He has decades of memories, Sunday mornings, and favorite Bible verses to draw from, and he isn't sure where to begin. So he opens his Bible instead. In the margin beside Psalm 23 is a date from the year his father died. That's where he starts.",
      "A family Scripture book doesn't need to be a full autobiography or a commentary on the whole Bible. It can be a collection of passages you love, with a short explanation of what each one has meant to you. In 2 Timothy 1:5, Paul remembers the sincere faith he saw in Timothy, which had first lived in Timothy's grandmother Lois and his mother Eunice. Your book can be one way of telling your grandchildren about the faith you'd like to pass on.",
    ],
  sections: [
    { title: "1. Decide who you're writing to", body: [
      "You might write one book for all your grandchildren, or a shorter, personal copy for each one. A shared book can tell the stories everyone should know. Personal pages allow you to mention things that are particular to one child: a hymn you sang together, a trip you took, or a question that child once asked.",
      "Choose an age range to write for. If your grandchildren are young, you can write simply enough to read aloud now and still include thoughts they'll appreciate later. Another approach is to write for the adults they'll become and say so in the opening letter.",
      "Ask the children's parents how they'd like the book to be shared. They can help you judge what suits each child, especially if there are family situations that need care.",
    ] },
    { title: "2. Choose twelve passages", body: [
      "Twelve is a manageable number. It gives you room to cover several parts of life without turning the project into something that never ends. Psalm 145:4 speaks of one generation praising God's works to another. Think about the moments when you saw God's goodness for yourself.",
      "Try writing down passages under these headings:",
      { list: ["**Learning to trust God:** a verse from your early life or your decision to follow Jesus", "**Hard seasons:** a passage that held you up during illness, loss, or uncertainty", "**Everyday life:** a verse about work, friendship, honesty, or rest", "**Other people:** a passage that taught you to forgive, serve, or be patient", "**Hope in Christ:** a passage about the resurrection or God's promises"]},
      "If you don't remember the exact references, write a few words you remember and search for them later. You can also flip through an old Bible and look at underlined verses.",
    ] },
    { title: "3. Ask your grandchildren what they want to know", body: [
      "Children often ask questions that adults don't think to answer. Invite them to send you a few, either in person, by phone, or through their parents.",
      "Some questions you can suggest if they get stuck:",
      { list: ["What is your favorite story about Jesus?", "When were you afraid, and what helped you?", "Who taught you about God?", "What do you pray for?"]},
      "You don't have to answer every question immediately. Add the answers to whichever passage fits best.",
    ] },
    { title: "4. Write each entry in the same order", body: [
      "A repeated pattern makes the book easy to read, even if a grandchild opens it at a random page years from now. Aim for one or two pages per passage.",
      { quote: ["**Passage:** Joshua 1:9", "**Scripture:** Print the verse, or give the reference so the reader can open a Bible.", "**What it meant in its setting:** God told Joshua to be strong and courageous as he prepared to lead Israel after Moses' death, and God promised to be with him.", "**My memory:** When our family moved to a new state, I read this verse every morning for the first month.", "**What I learned:** Being brave didn't mean I stopped feeling nervous. It meant I kept trusting that God was with us.", "**For you:** If you ever start over somewhere new, remember that you don't go there alone.", "**My prayer:** Lord Jesus, be near to my grandchildren whenever they face something unfamiliar."]},
      "The memory and prayer above are an imagined example. Use your own experiences, and include small, concrete details. The kitchen table, the name of the church, or the song playing in the car can make a memory feel real to someone who wasn't there.",
    ] },
    { title: "5. Write the way you talk", body: [
      "Use the names your grandchildren call you. Write in short paragraphs, and read a page aloud to hear whether it sounds like you. If typing is difficult, record yourself speaking and have someone help you transcribe it.",
      "Be honest about difficult times without making the book a list of grievances. You can say that a season was painful and explain how you prayed, while leaving out details that would hurt another family member. Before including a story about a living relative, consider how that person would feel reading it. Ask permission when you're unsure.",
      "It's also fine to include a question you haven't fully answered. Grandchildren can learn from seeing that you've brought doubts to God and kept trusting Him.",
    ] },
    { title: "6. Add an opening letter and a closing blessing", body: [
      "In the opening letter, explain why you made the book and how to read it. Include the year you wrote it, because later readers may not know. End with a blessing. Numbers 6:24–26, the priestly blessing asking the Lord to bless and keep His people, is one possibility. You could also write a blessing in your own words.",
      "If you want to involve other adults, invite your spouse, or your own children, to contribute a passage. Keep the main collection focused so it still feels like your gift.",
    ] },
    { title: "7. Prepare the book as a gift", body: [
      "Choose a comfortable type size and leave some white space. Check that every verse reference matches the verse above it, and look up the publisher's rules before reproducing text from a modern Bible translation.",
      "You can make the book by hand, in a scrapbook, or in a word processor. Another option is [DrashX](/), where you can attach your memories and reflections to specific Bible verses, invite family members to contribute, and export a print-ready book.",
      "Give the book at a birthday, a holiday, a baptism, or an ordinary visit. If you can, read one entry together when you give it. Leave a few blank pages at the back, and invite your grandchild to add verses and prayers of their own.",
    ] },
  ],
  sample: "commentary",
  questions: [
    { question: "What if I'm not a confident writer?", answer: "Start by telling one story aloud or writing a single paragraph about a favorite verse. Your grandchildren will value your voice and your memories more than polished language." },
    { question: "Can I start if I don't have grandchildren yet?", answer: "Yes. Write to the next generation of your family, or address the book to future grandchildren without naming anyone. You can add a personal letter later." },
    { question: "Should every grandchild receive the same book?", answer: "A shared copy is simpler to print and keeps a common family record. You can print the same main chapters for everyone and add a handwritten note to each copy." },
  ],
  start: { book: "psalms", chapter: 23, label: "Start with Psalm 23" },
};
