// AUS-306: Five editorially verified Wave 1 articles. Public body only.
import type { Guide } from "./guides";

export const waveOneGuides: readonly Guide[] = [
  {
    "slug": "how-to-write-a-good-commentary",
    "label": "Commentary",
    "title": "How to Write a Good Commentary: Core Questions to Ask Any Passage",
    "metaTitle": "How to Write a Good Commentary: Core Exegetical Questions",
    "description": "A practical, text-first framework for writing commentary on scripture: separate observation, interpretation, and application with nine sharp questions.",
    "published": "2026-12-30",
    "opening": [
      {
        "rich": [
          {
            "text": "Good commentary starts by establishing what the passage says before drawing a conclusion from it. Textual analysis has a place in Jewish biblical commentary (including peshat, or plain-sense interpretation), Christian historical-grammatical exegesis, and secular philology. These approaches are neither identical nor exclusive to one community. This guide uses a practical framework that separates layers of inquiry so the reader can see where textual evidence ends and the commentator’s judgment begins."
          }
        ]
      }
    ],
    "sections": [
      {
        "title": "Three Distinct Layers: Observation, Interpretation, and Application",
        "body": [
          {
            "rich": [
              {
                "text": "Before asking a single analytical question, split your notes into three separate columns or headings. Mixing them together is the fastest way to produce circular commentary."
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Observation",
                  "bold": true
                },
                {
                  "text": " records what is visibly on the page. Who speaks? What verbs appear? What words repeat? What happens immediately before and after? An observation should be verifiable by any attentive reader holding the same translation or original-language text, regardless of theological background."
                }
              ],
              [
                {
                  "text": "Interpretation",
                  "bold": true
                },
                {
                  "text": " asks what those observed features meant within the text’s literary, linguistic, and historical setting. How would an ancient audience have understood this idiom, legal formula, or allusion? Where do major manuscripts, translations, or historical commentators disagree? Interpretation requires inference and argument, which means it should be labeled as judgment rather than raw fact."
                }
              ],
              [
                {
                  "text": "Application",
                  "bold": true
                },
                {
                  "text": " addresses what a modern reader, community, or ethicist chooses to draw from the passage today. This is a legitimate layer of religious and philosophical reflection, and it belongs in many commentaries—but it is not the same thing as historical or literary meaning. Marking application explicitly prevents readers from mistaking contemporary advice for an ancient author’s stated intent."
                }
              ]
            ]
          },
          {
            "rich": [
              {
                "text": "When these three layers stay distinct, disagreements become productive. Two commentators may share identical observations, debate the interpretation, and draw very different applications without misrepresenting the passage."
              }
            ]
          }
        ]
      },
      {
        "title": "Nine Reusable Exegetical Questions",
        "body": [
          {
            "subheading": {
              "level": 3,
              "title": "1. Who is speaking, to whom, and in what historical setting?"
            }
          },
          {
            "rich": [
              {
                "text": "Identify the narrator, the speaker, the direct addressee, and the implied audience. A proverb addressed to a young courtier in training reads differently from an oracle delivered to exiled Judeans or a polemical letter written to a divided urban congregation. Separate what the text itself states about its setting from what later tradition or critical scholarship reconstructs."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "2. What comes immediately before and after?"
            }
          },
          {
            "rich": [
              {
                "text": "Isolated verses flatten easily into slogans. Read at least the surrounding unit—and ideally the whole chapter—to see whether the line introduces an argument, interrupts a scene, summarizes a narrative arc, or answers an objection raised ten verses earlier. Note structural hinges: changes in speaker, shifts from prose to poetry, sudden changes in location, or formulaic closing lines."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "3. What literary genre is this?"
            }
          },
          {
            "rich": [
              {
                "text": "Genre establishes reading expectations before you analyze a single word. Legal code, royal chronicle, lament psalm, proverb, parable, letter, and apocalypse each follow distinct conventions. Treating a hyperbolic proverb as an ironclad legal guarantee, or reading an apocalyptic vision as a flat news report, distorts the text at the baseline."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "4. Where have I heard this before?"
            }
          },
          {
            "rich": [
              {
                "text": "Biblical texts are dense with internal echoes, allusions, repeated formulas, and canonical cross-references. When a phrase sounds familiar, check whether it reuses wording from an earlier narrative, covenant formula, psalm, or prophetic oracle. Ask what changed between the earlier text and the later one: the alteration often carries the passage’s sharpest point. Be careful not to label every shared common noun a deliberate allusion; note exact phrasing, distinctive collocations, and shared context before claiming literary dependence."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "5. Why is it phrased this way and not a different way?"
            }
          },
          {
            "rich": [
              {
                "text": "Close reading pays attention to friction—places where the wording surprises you. Look at word choice (synonym A instead of common synonym B), syntax (what gets fronted at the start of the clause), voice (active vs. passive), and register (formal legal language vs. blunt everyday speech). Passive constructions in biblical texts, for instance, sometimes avoid naming an actor or emphasize the state of the recipient. Where an author had simpler options and chose a marked one, pause and ask what work that choice is doing."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "6. Why is it repeating itself?"
            }
          },
          {
            "rich": [
              {
                "text": "Repetition in biblical Hebrew and Greek can be deliberate rather than redundant. Repetition performs structural and rhetorical labor: emphasis, pacing, memory aid, thematic anchoring ("
              },
              {
                "text": "leitwort",
                "italic": true
              },
              {
                "text": "), or "
              },
              {
                "text": "resumptive repetition",
                "bold": true
              },
              {
                "text": " ("
              },
              {
                "text": "Wiederaufnahme",
                "italic": true
              },
              {
                "text": "), where a narrator returns to an earlier phrase after a digression to signal that the main storyline is resuming. Before dismissing a repeated clause as redundancy, map where each occurrence falls."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "7. What is left unsaid or assumed?"
            }
          },
          {
            "rich": [
              {
                "text": "Biblical narrative in particular is famous for terse gaps—omitting internal motives, physical descriptions, and moral commentary that modern fiction spells out. Note what the text declines to tell you. Does the narrator never state whether a character lied, only recording the speech and the consequence? Does an argument rely on an unstated cultural assumption about debt, kinship, purity, or patronage? Naming the gap honestly keeps you from filling it silently with speculation."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "8. Where do translations disagree—and why?"
            }
          },
          {
            "rich": [
              {
                "text": "If you read in translation, never rely on a single English rendering as if it were the original. Compare at least two translations when available, noting each edition by name and year (for example, JPS 1917). Differences may reflect a textual or philological issue: a word attested only once in a specified corpus ("
              },
              {
                "text": "hapax legomenon",
                "italic": true
              },
              {
                "text": "), an ambiguous Hebrew preposition, a variant reading between the Masoretic Text, Dead Sea Scrolls, and Septuagint, or a translator’s interpretive choice. A strong commentary flags those fault lines rather than smoothing them over."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "9. What is the overall lesson here, and how can it be applied to everyday life?"
            }
          },
          {
            "rich": [
              {
                "text": "Ask this question last, not first. After establishing observation and weighed interpretation, articulate the passage’s central claim or tension in one or two plain sentences. Then, if your commentary includes an application section, test whether your modern takeaway genuinely grows out of the text’s plain sense—or whether it depends on allegorizing away the passage’s specifics. State the bridge explicitly: "
              },
              {
                "text": "Here is what the text says in its setting; here is the principle a contemporary reader might carry forward; here is where the analogy stops.",
                "italic": true
              }
            ]
          }
        ]
      },
      {
        "title": "Quick-Reference Worksheet",
        "body": [
          {
            "richTable": {
              "head": [
                [
                  {
                    "text": "Layer"
                  }
                ],
                [
                  {
                    "text": "Core Question"
                  }
                ],
                [
                  {
                    "text": "Evidence Standard"
                  }
                ],
                [
                  {
                    "text": "Common Error"
                  }
                ]
              ],
              "rows": [
                [
                  [
                    {
                      "text": "Observation",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "What is visibly written here?"
                    }
                  ],
                  [
                    {
                      "text": "Direct wording, syntax, structure"
                    }
                  ],
                  [
                    {
                      "text": "Importing familiar theological terms not in the verse"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Interpretation",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "What did this convey in context?"
                    }
                  ],
                  [
                    {
                      "text": "Genre, philology, historical setting, textual variants"
                    }
                  ],
                  [
                    {
                      "text": "Presenting one contested reading as undisputed fact"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Application",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "What might a reader draw from it today?"
                    }
                  ],
                  [
                    {
                      "text": "Explicit bridge from the plain textual sense"
                    }
                  ],
                  [
                    {
                      "text": "Merging modern ethics back into historical meaning"
                    }
                  ]
                ]
              ]
            }
          }
        ]
      },
      {
        "title": "Working Through This Process in DrashX",
        "body": [
          {
            "rich": [
              {
                "text": "When drafting commentary inside DrashX, you can keep these layers organized directly beside the primary text:"
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Open the target chapter using "
                },
                {
                  "text": "Read",
                  "href": "/read/genesis/1"
                },
                {
                  "text": ". Use Reader options to switch available editions and reading layouts as needed."
                }
              ],
              [
                {
                  "text": "Open "
                },
                {
                  "text": "Two passages",
                  "href": "/research/panels"
                },
                {
                  "text": " to compare a possible textual echo with its source. For translation differences, use available editions in Reader options or consult the relevant published editions separately."
                }
              ],
              [
                {
                  "text": "In a project, select the verse and choose "
                },
                {
                  "text": "Add commentary",
                  "href": "/for/authors"
                },
                {
                  "text": ". Keep observations, interpretations, and applications in separate notes or headings, and cite the sources behind interpretive claims."
                }
              ]
            ]
          }
        ]
      }
    ],
    "questions": []
  },
  {
    "slug": "masoretic-text-vs-septuagint-vs-dead-sea-scrolls",
    "label": "Textual criticism",
    "title": "Masoretic Text, Septuagint, and Dead Sea Scrolls: What's the Difference?",
    "metaTitle": "Masoretic Text vs. Septuagint vs. Dead Sea Scrolls",
    "description": "Compare the Masoretic Text, Septuagint, and Dead Sea Scrolls by date, language, and manuscript tradition, and learn why scholars read them side by side.",
    "published": "2026-12-30",
    "opening": [],
    "sections": [
      {
        "title": "Introduction",
        "body": [
          {
            "rich": [
              {
                "text": "If you compare two modern translations of the Hebrew Bible, you will occasionally run into a footnote reading something like LXX reads… or Dead Sea Scrolls differ…. Those abbreviations refer to three important bodies of textual evidence used in critical editions and scholarly translations: the "
              },
              {
                "text": "Masoretic Text (MT)",
                "bold": true
              },
              {
                "text": ", the "
              },
              {
                "text": "Septuagint (LXX)",
                "bold": true
              },
              {
                "text": ", and the "
              },
              {
                "text": "Dead Sea Scrolls (DSS)",
                "bold": true
              },
              {
                "text": "."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "These are not three equivalent editions: the MT is a Hebrew textual tradition, the LXX is a collection of Greek translations and compositions, and the DSS are a collection of ancient manuscripts."
              }
            ]
          }
        ]
      },
      {
        "title": "At a Glance",
        "body": [
          {
            "richTable": {
              "head": [
                [
                  {
                    "text": "Feature"
                  }
                ],
                [
                  {
                    "text": "Masoretic Text (MT)"
                  }
                ],
                [
                  {
                    "text": "Septuagint (LXX)"
                  }
                ],
                [
                  {
                    "text": "Dead Sea Scrolls (DSS)"
                  }
                ]
              ],
              "rows": [
                [
                  [
                    {
                      "text": "Primary Language",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Hebrew (with brief Aramaic sections)"
                    }
                  ],
                  [
                    {
                      "text": "Koine Greek"
                    }
                  ],
                  [
                    {
                      "text": "Mostly Hebrew; some Aramaic and Greek"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Key Dates",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Masoretic notation developed chiefly 6th–10th c. CE; major codices 10th–11th c. CE"
                    }
                  ],
                  [
                    {
                      "text": "Pentateuch translated 3rd c. BCE; major codices 4th–5th c. CE"
                    }
                  ],
                  [
                    {
                      "text": "Qumran manuscripts chiefly copied 3rd c. BCE–1st c. CE"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Major Center or Findspot",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Jewish scribal centers, notably Tiberias and Babylonia"
                    }
                  ],
                  [
                    {
                      "text": "Alexandria, Egypt (and wider Mediterranean diaspora)"
                    }
                  ],
                  [
                    {
                      "text": "Caves near Khirbet Qumran, Dead Sea"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Primary Role Today",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Standard base text for Hebrew Bibles and many modern translations"
                    }
                  ],
                  [
                    {
                      "text": "Major witness to early Jewish interpretation in Greek and early Hebrew readings"
                    }
                  ],
                  [
                    {
                      "text": "Earliest surviving manuscript evidence for most Hebrew Bible books"
                    }
                  ]
                ]
              ]
            }
          }
        ]
      },
      {
        "title": "The Masoretic Text: Preserving the Consonantal Tradition",
        "body": [
          {
            "rich": [
              {
                "text": "Ancient Hebrew writing employed consonants and some letters indicating vowels, without a full system of vowel points. Jewish scholars known as the Masoretes developed systems of vocalization (niqqud), accents (te'amim), and textual notes (masorah), "
              },
              {
                "text": "chiefly between the 6th and 10th centuries CE",
                "href": "https://www.cambridge.org/core/books/abs/place-to-go/safeguarding-lords-word-the-work-of-the-masoretesin-palestine-and-babylon/84218C1E9C921C6B20230BB2F277E47E"
              },
              {
                "text": ". The Tiberian tradition became dominant; the underlying consonantal text is much older."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "The two landmark medieval manuscripts of this tradition are the "
              },
              {
                "text": "Aleppo Codex (10th century CE, now only partially preserved)",
                "href": "https://loc.gov/exhibits/scrolls/bib.html"
              },
              {
                "text": " and the "
              },
              {
                "text": "Leningrad Codex",
                "bold": true,
                "href": "https://www.die-bibel.de/en/en/biblia-hebraica-stuttgartensia"
              },
              {
                "text": " (dated 1008 CE)",
                "href": "https://www.die-bibel.de/en/en/biblia-hebraica-stuttgartensia"
              },
              {
                "text": ". Because it is the oldest complete surviving manuscript of the entire Hebrew Bible, the Leningrad Codex forms the base text of standard critical editions such as Biblia Hebraica Stuttgartensia, which many modern translations use as their Hebrew base text."
              }
            ]
          }
        ]
      },
      {
        "title": "The Septuagint: The Greek Witness",
        "body": [
          {
            "rich": [
              {
                "text": "The Septuagint (commonly abbreviated LXX, the Roman numeral for seventy) is "
              },
              {
                "text": "a collection of ancient Greek translations of Jewish scriptures, along with some works composed in Greek",
                "href": "https://ccat.sas.upenn.edu/nets/edition/00-front-nets.pdf#page=18"
              },
              {
                "text": ". "
              },
              {
                "text": "The Pentateuch (the first five books) was translated in Alexandria, Egypt, in the 3rd century BCE",
                "href": "https://ccat.sas.upenn.edu/ioscs/journal/volumes/bioscs18.pdf#page=9"
              },
              {
                "text": ". Other books were translated at different times, in different styles, and not necessarily in Alexandria. Some renderings closely follow Hebrew syntax, while others are freer."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "The name reflects a tradition preserved in the "
              },
              {
                "text": "Letter of Aristeas",
                "href": "https://ccat.sas.upenn.edu/ioscs/bulletin/volumes/bioscs39.pdf#page=54"
              },
              {
                "text": ", which recounts seventy-two translators producing the Greek Torah. The major surviving Greek Bible codices, including "
              },
              {
                "text": "Codex Vaticanus",
                "href": "https://manuscripts.csntm.org/Manuscript/View/GA_03"
              },
              {
                "text": " and "
              },
              {
                "text": "Codex Sinaiticus (4th century CE)",
                "href": "https://www.codexsinaiticus.org/en/codex/"
              },
              {
                "text": " and "
              },
              {
                "text": "Codex Alexandrinus (5th century CE)",
                "href": "https://bl.iro.bl.uk/entities/publication/b8f233d6-c708-43bf-a8de-aa2d67cd4206"
              },
              {
                "text": ", preserve Septuagint texts. "
              },
              {
                "text": "Earlier papyrus fragments",
                "href": "https://library.manchester.ac.uk/rylands/special-collections/subject-areas/jewish-studies-collections/"
              },
              {
                "text": " attest Greek biblical texts before the Common Era."
              }
            ]
          }
        ]
      },
      {
        "title": "The Dead Sea Scrolls: A Window into Earlier Plurality",
        "body": [
          {
            "rich": [
              {
                "text": "The "
              },
              {
                "text": "principal Qumran discoveries occurred between 1947 and 1956",
                "href": "https://www.deadseascrolls.org.il/learn-about-the-scrolls/discovery-sites"
              },
              {
                "text": " in caves near Khirbet Qumran on the northwestern shore of the Dead Sea. The manuscripts extend the surviving evidence for biblical books back approximately a millennium before the major medieval Hebrew codices. "
              },
              {
                "text": "Copied chiefly between the 3rd century BCE and the 1st century CE",
                "href": "https://www.deadseascrolls.org.il/learn-about-the-scrolls/introduction"
              },
              {
                "text": ", the Qumran collection contains biblical and other Jewish writings, including sectarian texts. Every book of the Hebrew Bible is represented "
              },
              {
                "text": "except Esther, for which no identified Qumran biblical manuscript is known",
                "href": "https://www.deadseascrolls.org.il/featured-scrolls"
              },
              {
                "text": "."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "The scrolls document the coexistence of several forms of biblical texts in the Second Temple period.",
                "href": "https://www.cambridge.org/core/books/cambridge-companion-to-the-hebrew-bibleold-testament/texts-titles-and-translations/E2FB15A92E8748D4F6892B7A4494A8D6"
              },
              {
                "text": " Some manuscripts closely agree with the consonantal tradition later preserved by the Masoretes; others contain readings resembling the Hebrew source underlying individual Septuagint translations; still others share features with the Samaritan Pentateuch."
              }
            ]
          }
        ]
      },
      {
        "title": "Where They Differ—and Why It Matters",
        "body": [
          {
            "rich": [
              {
                "text": "Many differences among these witnesses concern spelling or wording. Others affect the length and arrangement of whole passages: "
              },
              {
                "text": "the Old Greek form of 1 Samuel 17–18",
                "href": "https://ccat.sas.upenn.edu/nets/edition/09-1reigns-nets.pdf#page=4"
              },
              {
                "text": " preserves a shorter account of David and Goliath, and "
              },
              {
                "text": "the Greek account of the Tabernacle in Exodus 35–40",
                "href": "https://ccat.sas.upenn.edu/nets/edition/02-exod-nets.pdf#page=9"
              },
              {
                "text": " is substantially shorter and differently arranged than the MT."
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Spelling and scribal slips:",
                  "bold": true
                },
                {
                  "text": " Copied by hand over centuries, words could be transposed, skipped when two lines ended alike (homoioteleuton), or accidentally duplicated. Comparing witnesses helps identify where a line dropped out."
                }
              ],
              [
                {
                  "text": "Book lengths and arrangement: ",
                  "bold": true
                },
                {
                  "text": "Greek Jeremiah is substantially shorter and arranged differently",
                  "bold": true,
                  "href": "https://assets.cambridge.org/97811084/71862/excerpt/9781108471862_excerpt.pdf#page=5"
                },
                {
                  "text": " than Masoretic Jeremiah. ",
                  "bold": true
                },
                {
                  "text": "Fragments of Hebrew Jeremiah from Qumran attest readings associated with the shorter edition",
                  "bold": true,
                  "href": "https://www.cambridge.org/core/journals/harvard-theological-review/article/abs/double-readings-in-the-text-of-jeremiah/E652444B08E081EC946AC22B2EB2F04D"
                },
                {
                  "text": ", giving evidence that differences were already present in Hebrew, rather than arising entirely through Greek translation.",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Obscure vocabulary and poetry:",
                  "bold": true
                },
                {
                  "text": " When a rare Hebrew word appears once in the Bible, the Greek translator's rendering or another reading in a Qumran scroll provides additional evidence for its meaning."
                }
              ]
            ]
          }
        ]
      },
      {
        "title": "How Scholars Compare Them",
        "body": [
          {
            "rich": [
              {
                "text": "Textual criticism weighs "
              },
              {
                "text": "external evidence (the age, relationships, and transmission of manuscripts) alongside internal evidence",
                "href": "https://ccat.sas.upenn.edu/ioscs/editions.html"
              },
              {
                "text": " (which reading best accounts for the others in light of copying habits, editing, or translation choices). The date of a surviving manuscript is distinct from the age of the textual form it preserves."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "For a practical comparison, place two translations side by side and consult their textual notes. Record the manuscript or edition and passage behind each variant. Distinguish the date of manuscript copying from the translation date and the time of the events narrated. In DrashX, "
              },
              {
                "text": "Compare translations",
                "href": "/research/translations"
              },
              {
                "text": " displays available translations verse by verse, and "
              },
              {
                "text": "Two passages",
                "href": "/research/panels"
              },
              {
                "text": " allows you to read passages side by side. "
              },
              {
                "text": "Maps",
                "href": "/research/maps"
              },
              {
                "text": " and "
              },
              {
                "text": "Timeline",
                "href": "/research/timeline"
              },
              {
                "text": " provide geographical and chronological context."
              }
            ]
          }
        ]
      }
    ],
    "questions": []
  },
  {
    "slug": "life-of-herod-jewish-views-modern-scholarship",
    "label": "History",
    "title": "The Life of Herod: Traditional Jewish Views vs. Modern Scholarship",
    "metaTitle": "The Life of Herod: Jewish Tradition vs. Modern History",
    "description": "Explore the life of Herod the Great from Idumea to the Second Temple renovation, comparing Talmudic accounts (Bava Batra 3b–4a) with Josephus and modern history.",
    "published": "2026-12-30",
    "opening": [
      {
        "rich": [
          {
            "text": "Herod the Great ruled Judea as a Roman client king from his conquest of Jerusalem in 37 BCE until his death, conventionally dated to 4 BCE. He enlarged the Temple Mount and rebuilt the Second Temple, while Josephus records the executions of his wife Mariamne, three of his sons, and several members of the Hasmonean dynasty."
          }
        ]
      },
      {
        "rich": [
          {
            "text": "Herod’s career can be reconstructed primarily from Josephus, other ancient accounts, and archaeology. Classical rabbinic literature preserves a distinct account of his rise to power, the killing of sages and his rebuilding of the Temple. These sources differ in date, purpose, and some details."
          }
        ]
      }
    ],
    "sections": [
      {
        "title": "Idumean Origins and the Shadow of the Hasmoneans",
        "body": [
          {
            "rich": [
              {
                "text": "Herod was born around 73 BCE into a prominent family of Idumean ancestry on his father’s side. Idumea lay south of Judea and had been incorporated into the Judean state under the Hasmonean ruler John Hyrcanus I. Josephus reports that Hyrcanus allowed the conquered Idumeans to remain if they adopted circumcision and Jewish law ("
              },
              {
                "text": "Jewish Antiquities 13.257–258",
                "href": "https://lexundria.com/j_aj/13.254-13.283/wst"
              },
              {
                "text": ")."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Historians debate how the incorporation of the Idumeans took place and the extent of coercion. A later political dispute illustrates the lasting significance of ancestry: when Antigonus opposed Herod’s claim to the throne, he characterized Herod as an Idumean and a half-Jew (Antiquities 14.403). This was Antigonus’s argument for Hasmonean succession, not an independent ruling on Herod’s religious status."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Herod’s father Antipater supported Hyrcanus II against his brother Aristobulus II in the Hasmonean civil war and allied himself with Rome. In 47 BCE, Julius Caesar rewarded Antipater with Roman citizenship and administrative authority over Judea. Antipater subsequently appointed Herod governor of Galilee. Herod’s execution of Hezekiah and his followers prompted objections from Judean leaders, who argued that he had acted without proper judicial authorization (Antiquities 14.137–184)."
              }
            ]
          }
        ]
      },
      {
        "title": "Roman Client Kingship and the Rise to Power",
        "body": [
          {
            "rich": [
              {
                "text": "In 40 BCE, Parthian forces backed the Hasmonean claimant Antigonus Mattathias, and Herod fled to Rome. Supported by Mark Antony and Octavian (the future Augustus), Herod was declared king by the Roman Senate, though he did not yet control Judea (Antiquities 14.370–389)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Backed by Roman forces, Herod captured Jerusalem in 37 BCE after a siege in which many people were killed ("
              },
              {
                "text": "Antiquities 14.465–491",
                "href": "https://lexundria.com/j_aj/14.465-14.491/wst"
              },
              {
                "text": "). He exercised extensive domestic authority but depended on Roman support. After Octavian’s victory over Antony at Actium in 31 BCE, Herod met Octavian at Rhodes; Josephus recounts that Herod openly acknowledged his former loyalty to Antony. Octavian confirmed his kingship and subsequently expanded his territory (Antiquities 15.187–217)."
              }
            ]
          }
        ]
      },
      {
        "title": "Mariamne, the Hasmoneans, and Political Executions",
        "body": [
          {
            "rich": [
              {
                "text": "Herod married Mariamne I, a granddaughter of both Hyrcanus II and Aristobulus II. The marriage connected Herod to the Hasmonean royal family and helped strengthen his political standing among their supporters (Antiquities 14.353; 20.248)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Josephus attributes several deaths to Herod’s determination to secure his throne. Mariamne’s teenage brother Aristobulus III, appointed high priest, was drowned at Jericho on Herod’s orders. Hyrcanus II was executed on an accusation of treason; around 29 BCE, Mariamne was executed following court accusations promoted by Herod’s sister Salome. Herod later ordered the execution of his sons Alexander and Aristobulus and, days before his own death, of his eldest son Antipater (Antiquities 15.50–56, 161–178, 222–236; 16.392–394; 17.187–191; War 1.437)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Josephus reports opposition to Herod’s taxes and his introduction of Greco-Roman games and public monuments. Near the end of his reign, two teachers of Jewish law encouraged their students to remove the golden eagle that Herod had erected above the Temple’s great gate, arguing that it violated ancestral law. Herod ordered executions of those involved (Antiquities 15.267–291; 17.149–167, 304–308)."
              }
            ]
          }
        ]
      },
      {
        "title": "Rabbinic Tradition vs. Josephus: The \"Slave of the Hasmoneans\"",
        "body": [
          {
            "rich": [
              {
                "text": "The Babylonian Talmud preserves an account of Herod’s rise and the Temple renovation in "
              },
              {
                "text": "Bava Batra 3b–4a",
                "href": "https://www.sefaria.org/Bava_Batra.3b"
              },
              {
                "text": "."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "In this rabbinic account, Herod is a slave of the Hasmonean house who kills his masters but spares one young woman whom he wishes to marry. She throws herself from a roof, declaring that anyone subsequently claiming Hasmonean descent is a slave. The Talmud recounts that Herod preserves her body in honey for seven years, presenting two different explanations of his motive. It then records Herod’s killing of the sages because of their interpretation of Deuteronomy 17:15, sparing Bava ben Buta for counsel but blinding him. Herod attempts to induce the sage to curse him; the sage refuses. Herod subsequently seeks his advice."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Josephus describes Herod as the son of Antipater and records his marriage to Mariamne and their children (Antiquities 14.353; War 1.431–437). The Talmud presents the claim of slavery and the woman’s death in the context of a dispute over royal legitimacy. These accounts differ on Herod’s origins and the fate of the Hasmonean woman. The rabbinic narrative, compiled centuries after Herod’s reign, is a source for Jewish tradition about his kingship, not a contemporary record of his biography."
              }
            ]
          }
        ]
      },
      {
        "title": "The Second Temple Renovation",
        "body": [
          {
            "rich": [
              {
                "text": "In "
              },
              {
                "text": "Bava Batra 4a",
                "href": "https://www.sefaria.org/Bava_Batra.4a"
              },
              {
                "text": ", Bava ben Buta advises Herod to repair the damage caused by killing the sages by rebuilding the Temple. Josephus records a different stated motive: Herod sought a lasting memorial through an enlarged, more imposing Temple, and in his speech stressed piety and gratitude to God ("
              },
              {
                "text": "Antiquities 15.380–390",
                "href": "https://lexundria.com/j_aj/15.380-15.425/wst"
              },
              {
                "text": "). The renovation is generally dated to approximately 20/19 BCE, following the eighteenth regnal year in Antiquities 15.380; "
              },
              {
                "text": "Jewish War 1.401",
                "href": "https://lexundria.com/j_bj/1.401/wst"
              },
              {
                "text": " instead gives the fifteenth year."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Josephus states that Herod prepared materials and trained priests as stonecutters and carpenters before dismantling the older sanctuary (Antiquities 15.388–392). The work substantially enlarged the Temple Mount platform; the Western Wall preserves part of its retaining walls. Josephus gives a year and a half for the sanctuary itself and eight years for the outer enclosures and porticoes (Antiquities 15.420–421; War 1.401). Further work on the complex continued into the 60s CE (Antiquities 20.219)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Bava Batra 4a",
                "href": "https://www.sefaria.org/Bava_Batra.4a"
              },
              {
                "text": " praises Herod’s building as exceptionally beautiful. "
              },
              {
                "text": "Sukkah 51b",
                "href": "https://www.sefaria.org/Sukkah.51b?lang=bi&with=Translations"
              },
              {
                "text": " similarly praises the Temple and identifies the building in question with Herod’s renovation. Both passages report that Herod considered covering the stonework with gold, but the sages recommended retaining its varied, staggered stone facing because it resembled sea waves."
              }
            ]
          }
        ]
      },
      {
        "title": "A Divided Legacy",
        "body": [
          {
            "rich": [
              {
                "text": "Josephus describes both Herod’s building program and his famine-relief measures (Antiquities 15.299–316), as well as his political executions, contested legitimacy, and dependence on Rome. Rabbinic tradition condemns his killing of the sages and questions his right to rule, while praising the Temple itself. The surviving archaeological remains attest to the scale of his building program; the accounts of his conduct and motives must be read in their respective textual contexts."
              }
            ]
          }
        ]
      }
    ],
    "questions": [],
    "resources": [
      {
        "href": "/research/timeline",
        "label": "Timeline"
      },
      {
        "href": "/research/maps",
        "label": "Maps"
      }
    ]
  },
  {
    "slug": "catholicism-vs-protestantism",
    "label": "Comparative theology",
    "title": "Core Theological Differences Between Catholicism and Protestant Christianity",
    "metaTitle": "Catholicism vs. Protestantism: Key Theological Differences",
    "description": "Explore the core theological differences between Catholic and Protestant Christianity: Scripture, canon, justification, sacraments, and church authority.",
    "published": "2026-12-30",
    "opening": [
      {
        "rich": [
          {
            "text": "Roman Catholicism and mainstream Protestant Christianity share the foundational confessions of historic Nicene Christianity: one God in three persons, the divinity and humanity of Jesus Christ, his death and bodily resurrection, and the authority of the Christian Scriptures. Since the sixteenth-century Reformation, these traditions have answered questions about religious authority, salvation and the means of grace in distinct ways."
          }
        ]
      },
      {
        "rich": [
          {
            "text": "The Catholic Church is a worldwide communion of the Latin Church and "
          },
          {
            "text": "23 Eastern Catholic Churches",
            "href": "https://www.usccb.org/news/2026/pope-stresses-equal-dignity-eastern-catholic-churches"
          },
          {
            "text": " in communion with the Pope. Protestantism is a family of traditions—Lutheran, Reformed, Anglican, Baptist, Methodist, Pentecostal and non-denominational—with differing confessions, methods of church governance, and teachings on baptism and the Lord's Supper."
          }
        ]
      }
    ],
    "sections": [
      {
        "title": "Scripture, Tradition, and Teaching Authority",
        "body": [
          {
            "rich": [
              {
                "text": "The deepest structural divide between Catholicism and Protestantism concerns religious authority."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Catholic theology teaches that divine revelation is transmitted through one deposit of faith, entrusted to the Church and preserved through Sacred Scripture and Sacred Tradition. The Magisterium, the teaching office of the bishops in communion with the Pope, interprets this deposit authoritatively and serves the word of God rather than standing above it (Second Vatican Council, Dei Verbum §§9–10)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Historic Protestant confessions place Scripture above other authorities. Sola scriptura (Scripture alone) means that Scripture is the ultimate authoritative standard; it does not exclude secondary authorities such as confessions, creeds, councils, teachers or pastors. The Westminster Confession (ch. 1) and the Church of England's Articles of Religion (VI and XXI) distinguish the authority of Scripture from that of church councils. Anglican and Methodist traditions also give substantial roles to tradition and reason, while congregational traditions emphasize the responsibility of local churches to interpret Scripture."
              }
            ]
          }
        ]
      },
      {
        "title": "The Biblical Canon: 73 Books vs. 66 Books",
        "body": [
          {
            "rich": [
              {
                "text": "The difference is visible in the Old Testament table of contents. The Catholic biblical canon contains 73 books (46 Old Testament, 27 New Testament). The standard Protestant canon contains 66 books (39 Old Testament, 27 New Testament), although some editions include an additional Apocrypha section."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "The seven additional books—Tobit, Judith, 1 and 2 Maccabees, Wisdom of Solomon, Sirach (Ecclesiasticus), and Baruch—together with additional passages in Esther and Daniel, are called deuterocanonical by Catholics. Protestant traditions generally classify these writings among the Apocrypha. Both canons contain the same 27-book New Testament."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Ancient Jewish communities used Hebrew, Aramaic and Greek scriptural texts; surviving Greek Bible manuscripts do not present one uniform ancient canon. Early Christians inherited these traditions, and the status of several books was debated over centuries. In its fourth session on April 8, 1546, the "
              },
              {
                "text": "Council of Trent reaffirmed",
                "href": "https://www.capdox.capuchin.org.au/reform-resources-16th-century/sources/the-canons-and-decrees-of-the-council-of-trent/"
              },
              {
                "text": " the Catholic list of canonical books, including the seven deuterocanonical books (Baruch is named with Jeremiah) and the entirety of the books as received in the Latin Vulgate. The decree attached an anathema to rejection of these books as sacred and canonical. Protestant confessions generally followed the book contents of the Hebrew Jewish canon, although they differed in the status accorded to the Apocrypha. The Anglican Articles of Religion (VI), for example, allow reading those books for moral instruction but not for establishing doctrine. Early Protestant editions, including the 1611 King James Bible, printed an Apocrypha section. The distinction concerns the canon, not exclusive use of the Masoretic textual tradition for every Old Testament reading."
              }
            ]
          }
        ]
      },
      {
        "title": "Justification and Salvation",
        "body": [
          {
            "rich": [
              {
                "text": "In the sixteenth century, the sharpest theological clash concerned "
              },
              {
                "text": "justification",
                "bold": true
              },
              {
                "text": "—how a sinful person stands righteous before God."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Classical Lutheran and Reformed confessions teach sola fide (faith alone), holding that God declares believers righteous through faith on account of Christ, not their own merits. Good works follow genuine faith without providing its basis for justification (Augsburg Confession, IV and VI; Westminster Confession, XI and XVI). Protestant traditions differ on subsequent sanctification, perseverance and the role of obedience."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Catholic theology understands justification as forgiveness of sins together with inward renewal through grace. It is merited by Christ and ordinarily conferred in baptism; divine grace precedes and enables a person's response. No one merits the initial grace of forgiveness and justification, but grace-enabled good works and cooperation are part of Christian growth and merit in Catholic teaching (Catechism §§1987–2029)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "On October 31, 1999, in Augsburg, the Roman Catholic Church and the Lutheran World Federation signed the "
              },
              {
                "text": "Joint Declaration on the Doctrine of Justification",
                "href": "https://lutheranworld.org/resources/publication-joint-declaration-doctrine-justification"
              },
              {
                "text": " (JDDJ). The declaration identifies consensus on the basic truths of justification by God's grace through faith in Christ while describing continuing differences in explanation. The World Methodist Council associated in 2006, the "
              },
              {
                "text": "Anglican Consultative Council affirmed",
                "href": "https://www.anglicancommunion.org/acc-16-resolutions/"
              },
              {
                "text": " its substance in 2016, and the World Communion of Reformed Churches associated in 2017. The declaration does not imply uniform agreement among all Protestant churches, nor does it dissolve remaining confessional differences."
              }
            ]
          }
        ]
      },
      {
        "title": "Authority, Priesthood, and Apostolic Succession",
        "body": [
          {
            "rich": [
              {
                "text": "Catholicism teaches apostolic succession: episcopal ministry continues the apostolic ministry through episcopal ordination. The Pope, as Bishop of Rome and successor of Peter, has universal jurisdiction. The First Vatican Council formally defined papal infallibility in 1870 for definitive ex cathedra teachings on faith or morals addressed to the whole Church. It does not mean that every papal statement is infallible. Catholic teaching distinguishes the common priesthood of the baptized from the ordained ministerial priesthood; bishops and priests act in the person of Christ in sacramental ministry (Catechism §§880–892, 1544–1553)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Protestant traditions likewise teach that believers approach God through Christ. Their understandings of ordained ministry differ: Lutherans affirm an instituted ministry of Word and sacrament, Anglicans retain bishops, priests and deacons, while Reformed and Baptist traditions have different forms of ministry and governance. Some Anglican and Lutheran churches affirm episcopal continuity or historic succession, though they do not recognize the Pope's universal jurisdiction. Protestant governance may be episcopal, presbyterian or congregational."
              }
            ]
          }
        ]
      },
      {
        "title": "Sacraments and the Eucharist",
        "body": [
          {
            "rich": [
              {
                "text": "The Catholic Church recognizes "
              },
              {
                "text": "seven sacraments",
                "bold": true
              },
              {
                "text": ", instituted by Christ as efficacious signs that confer grace: Baptism, Confirmation, Eucharist, Reconciliation (Confession), Anointing of the Sick, Holy Orders, and Matrimony."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Many Protestant churches recognize Baptism and the Lord's Supper (Communion) as the two sacraments or ordinances instituted by Christ. There are exceptions: Lutheran confessional writings sometimes count absolution as a sacrament, while some Christian communities do not practice outward sacraments. Their accounts of Communion differ:"
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Catholicism: Transubstantiation means that the substance of the bread and wine becomes Christ's Body and Blood while the observable appearances remain. Catholic teaching also understands the Eucharist as making present Christ's one sacrifice (Catechism §§1362–1377).",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Lutheranism: Affirms that Christ's Body and Blood are truly received with the bread and wine in the sacramental union, without affirming transubstantiation (Augsburg Confession, X; Formula of Concord, VII).",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Reformed / Presbyterian: Teaches that believers truly partake of Christ spiritually through faith, without a bodily change of the elements (Westminster Confession, XXIX).",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Baptist / many independent churches: Understand Communion as a memorial ordinance, although churches differ on its theological significance (Baptist Faith and Message, VII).",
                  "bold": true
                }
              ]
            ]
          },
          {
            "rich": [
              {
                "text": "Catholics, Lutherans, Presbyterians, Anglicans and Methodists generally practice infant baptism as well as baptism of previously unbaptized converts. Baptists and many Pentecostal churches practice believer's baptism upon a profession of faith, commonly by immersion."
              }
            ]
          }
        ]
      },
      {
        "title": "Mary, the Saints, and Purgatory",
        "body": [
          {
            "rich": [
              {
                "text": "Catholic doctrine includes the veneration of Mary and the saints and teaches that saints in heaven can intercede for the living. Catholics distinguish this veneration from worship owed to God alone. Marian dogmas include Mary's motherhood of God (affirmed at Ephesus in 431), perpetual virginity, Immaculate Conception (defined in 1854), and Assumption (defined in 1950). The Catholic doctrine of purgatory concerns final purification after death for those who die in God's grace but are not yet fully purified (Catechism §§490–511, 956, 966–971, 1030–1032). Controversy over the preaching and sale of indulgences prompted Luther's Ninety-five Theses in 1517."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Classical Protestant confessions reject invoking saints as necessary or authorized mediators and reject the Roman Catholic doctrine of purgatory. They affirm Christ as the unique mediator between God and humanity (1 Timothy 2:5). Most mainstream Protestants affirm the virgin birth, and many accept Mary's title Theotokos (God-bearer) as a Christological confession, while attitudes toward perpetual virginity and Marian devotion differ. Some Anglican traditions observe practices such as prayer for the departed; Protestant views on the state of the dead also vary (Augsburg Confession, XXI; Articles of Religion, XXII; Westminster Confession, XXXII)."
              }
            ]
          }
        ]
      },
      {
        "title": "Side-by-Side Comparison",
        "body": [
          {
            "richTable": {
              "head": [
                [
                  {
                    "text": "Dimension"
                  }
                ],
                [
                  {
                    "text": "Roman Catholicism"
                  }
                ],
                [
                  {
                    "text": "Protestant Christianity"
                  }
                ]
              ],
              "rows": [
                [
                  [
                    {
                      "text": "Final Authority",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "One deposit of faith: Scripture and Tradition, authoritatively interpreted by the Magisterium"
                    }
                  ],
                  [
                    {
                      "text": "Historically, Scripture as the supreme rule; secondary authorities vary",
                      "italic": true
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Biblical Canon",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "73 books (46 OT including deuterocanonicals, 27 NT)"
                    }
                  ],
                  [
                    {
                      "text": "Standard canon: 66 books (39 OT, 27 NT); some editions include Apocrypha separately"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Justification",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Grace-initiated forgiveness + internal renewal (faith working through love)"
                    }
                  ],
                  [
                    {
                      "text": "Classical Lutheran/Reformed: justification through faith alone, on account of Christ",
                      "italic": true
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Governance & Priesthood",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Pope, bishops in apostolic succession; common and ministerial priesthood"
                    }
                  ],
                  [
                    {
                      "text": "Priesthood of all believers; diverse episcopal, elder, or congregational models"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Sacraments / Ordinances",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "7 sacraments conferring grace"
                    }
                  ],
                  [
                    {
                      "text": "Typically 2 (Baptism, Lord's Supper); views range from Real Presence to memorial"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Mary, Saints & Afterlife",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Intercession of saints, Marian dogmas, purgatory"
                    }
                  ],
                  [
                    {
                      "text": "Classical confessions reject invocation of saints and Catholic purgatory; practice varies"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Internal Diversity",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Latin Church and 23 Eastern Catholic Churches in communion with Rome"
                    }
                  ],
                  [
                    {
                      "text": "Wide spectrum across Lutheran, Reformed, Anglican, Baptist, Methodist, Pentecostal"
                    }
                  ]
                ]
              ]
            }
          }
        ]
      }
    ],
    "questions": [],
    "resources": [
      {
        "href": "https://bible.usccb.org/bible",
        "label": "Catholic Bible canon (USCCB)"
      },
      {
        "href": "/research/translations",
        "label": "Compare translations"
      },
      {
        "href": "/research/panels",
        "label": "Two passages"
      },
      {
        "href": "/research/timeline",
        "label": "Timeline"
      }
    ]
  },
  {
    "slug": "how-jewish-law-is-formed",
    "label": "Jewish law",
    "title": "How Is Jewish Law (Halakhah) Formed?",
    "metaTitle": "How Is Jewish Law Formed? A Guide to Halakhah | DrashX",
    "description": "Explore how Jewish law (halakhah) formed from Written and Oral Torah through the Talmud, classic codes, and modern responsa rulings.",
    "published": "2026-12-30",
    "opening": [
      {
        "rich": [
          {
            "text": "The Torah prohibits melakhah on Shabbat but does not enumerate its practical categories. It commands Jews to bind tefillin on the hand and between the eyes without specifying the boxes' material, shape or placement. Mishnah Shabbat 7:2 and Menachot 35a supply examples of the legal detail found in rabbinic sources."
          }
        ]
      },
      {
        "rich": [
          {
            "text": "Halakhah (הֲלָכָה), from the Hebrew root h-l-kh, meaning to walk, is Jewish law. Its application draws on received tradition, interpretation, precedent, communal practice and structured debate."
          }
        ]
      },
      {
        "rich": [
          {
            "text": "The following sections trace these layers from the Written and Oral Torah through rabbinic authority, the Talmuds, medieval codes and contemporary responsa."
          }
        ]
      }
    ],
    "sections": [
      {
        "title": "Written Torah and Oral Torah: Two Complementary Foundations",
        "body": [
          {
            "rich": [
              {
                "text": "Jewish law rests on Torah she-bikhtav (the Written Torah, the Five Books of Moses) and Torah she-be'al peh (the Oral Torah, including received explanations, methods of interpretation and rabbinic legal traditions)."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "The Traditional Understanding"
            }
          },
          {
            "rich": [
              {
                "text": "In traditional rabbinic Judaism, the Written Torah and its oral explanation were given to Moses at Sinai (Berakhot 5a; Maimonides, Introduction to the Mishneh Torah). The Oral Torah also includes legal rulings developed by later courts."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Pirkei Avot 1:1",
                "href": "https://www.sefaria.org/Pirkei_Avot.1.1"
              },
              {
                "text": " describes Torah transmission from Moses to Joshua, the elders, the prophets and the Men of the Great Assembly (Anshei Knesset ha-Gedolah). It begins משה קבל תורה מסיני (Moses received Torah at Sinai)."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "Received Tradition and Rabbinic Interpretation"
            }
          },
          {
            "rich": [
              {
                "text": "Deuteronomy 17:8–13 directs Israel to follow the authorized court's decisions. Maimonides distinguishes received teachings, laws derived by recognized interpretive methods, and decrees, enactments and customs instituted by the sages (Mishneh Torah, Laws of Rebels 1:1–3). These categories distinguish a transmitted law from a legal conclusion or ordinance established by a court."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Classical law also specifies when later courts may reconsider an interpretation and when reversing an established enactment requires additional conditions (Laws of Rebels 2:1–3)."
              }
            ]
          }
        ]
      },
      {
        "title": "The Classical Categories of Jewish Law",
        "body": [
          {
            "rich": [
              {
                "text": "The source of an obligation affects how halakhic authorities resolve doubts and conflicts."
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "De'oraita (Aramaic: of the Torah): Torah-level laws, including those derived through recognized interpretation and received traditions. As a general rule, doubts about Torah-level prohibitions are treated stringently; exceptions and disputes exist (Avodah Zarah 7a; Laws of Rebels 1:5).",
                  "bold": true,
                  "italic": true
                }
              ],
              [
                {
                  "text": "Halakhah le-Moshe mi-Sinai (a law given to Moses at Sinai): Binding oral traditions without an explicit scriptural derivation, such as specific requirements for tefillin and ritual measurements (Menachot 35a; Sukkah 5b–6a). These are treated as Torah-level obligations rather than later rabbinic enactments.",
                  "bold": true,
                  "italic": true
                }
              ],
              [
                {
                  "text": "Derabbanan (Aramaic: of the rabbis): Binding rabbinic legislation. The usual principle treats unresolved doubts about rabbinic prohibitions more leniently than Torah-level doubts, subject to exceptions (Avodah Zarah 7a).",
                  "bold": true,
                  "italic": true
                }
              ]
            ]
          },
          {
            "rich": [
              {
                "text": "Rabbinic law distinguishes several legal mechanisms:"
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Gezeirah (protective decree): A restriction instituted to prevent violation of a Torah law. The Men of the Great Assembly's instruction in ",
                  "bold": true,
                  "italic": true
                },
                {
                  "text": "Pirkei Avot 1:1",
                  "bold": true,
                  "italic": true,
                  "href": "https://www.sefaria.org/Pirkei_Avot.1.1"
                },
                {
                  "text": " is וַעֲשׂוּ סְיָג לַתּוֹרָה, meaning make a fence around the Torah. One example is handling certain implements on Shabbat (Mishnah Shabbat 17; Babylonian Talmud, Shabbat 123b).",
                  "bold": true,
                  "italic": true
                }
              ],
              [
                {
                  "text": "Takkanah (enactment): A legal ordinance for communal or procedural needs. A takkanah need not be affirmative: the ban on marrying a second wife attributed to Rabbeinu Gershom (around 1000 CE) became binding in Ashkenazic communities. Its reach was not universal (Shulchan Aruch, Even HaEzer 1:9–10, including Rema's gloss).",
                  "bold": true,
                  "italic": true
                }
              ],
              [
                {
                  "text": "Minhag (custom): An accepted practice that can carry binding force, subject to its validity and scope. Some customs are local or communal, accounting for differences in ritual and liturgy among Ashkenazic, Sephardic and Yemenite communities (Pesachim 50b).",
                  "bold": true,
                  "italic": true
                }
              ]
            ]
          }
        ]
      },
      {
        "title": "From Debate to Code: The Chronological Ladder",
        "body": [
          {
            "rich": [
              {
                "text": "The rabbinic collections preserve competing legal opinions as well as rulings."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "The Tannaitic & Amoraic Eras: Mishnah, Tosefta, and Talmuds"
            }
          },
          {
            "rich": [
              {
                "text": "Around 200 CE, Rabbi Yehudah ha-Nasi compiled the Mishnah in the Land of Israel. Its six orders are Seeds (Zeraim), Appointed Times (Moed), Women (Nashim), Damages (Nezikin), Sacred Matters (Kodashim), and Purities (Tohorot). Minority opinions are preserved alongside majority rulings (Mishnah Eduyot 1:5–6). The Tosefta is a related collection of Tannaitic teachings, commonly placed in the third century."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Amoraic discussions of the Mishnah, known as Gemara, were collected in the Jerusalem Talmud (Yerushalmi, approximately late fourth to early fifth century CE) and the Babylonian Talmud (Bavli, approximately fifth to sixth century CE, with later editorial layers). These dates are approximate. The Bavli became the principal Talmudic authority for subsequent halakhic rulings (Maimonides, Introduction to the Mishneh Torah)."
              }
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "Geonim, Rishonim, and the Great Medieval Codes"
            }
          },
          {
            "rich": [
              {
                "text": "From the late sixth to early eleventh centuries, the Geonim of Sura and Pumbedita answered legal inquiries from dispersed Jewish communities. Rav Hai Gaon's death in 1038 is a conventional marker near the end of the period."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "The Rishonim (roughly eleventh–fifteenth centuries) produced major commentaries and legal codes."
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Commentators: Rashi (Rabbi Shlomo Yitzchaki, eleventh-century France) explained the Talmud line by line. The Tosafot, including Rashi's grandsons, examined apparent contradictions across Talmudic discussions.",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Codifiers: Rabbi Yitzchak Alfasi (Rif) collected practical Talmudic rulings; Maimonides (Rambam) compiled Mishneh Torah (c. 1170–1180), a fourteen-book legal code including Temple law; Rabbi Asher ben Yechiel (Rosh) synthesized earlier rulings; his son Rabbi Yaakov ben Asher organized practical law in the four-part Arba'ah Turim (fourteenth century).",
                  "bold": true
                }
              ]
            ]
          },
          {
            "subheading": {
              "level": 3,
              "title": "Acharonim: The Shulchan Aruch and the Mapah"
            }
          },
          {
            "rich": [
              {
                "text": "Rabbi Yosef Karo's Shulchan Aruch, written in Safed after his Beit Yosef and first published in Venice in 1565–1566, summarized legal rulings drawing especially on Rif, Rambam and Rosh. Its four parts follow the Tur: Orach Chaim (daily life and festivals), Yoreh De'ah (dietary laws, ritual purity, mourning and related matters), Even HaEzer (marriage and divorce), and Choshen Mishpat (civil and judicial law)."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Rabbi Moshe Isserles (Rema) of Kraków composed the Mapah (Tablecloth), recording Ashkenazic rulings and customs where they differed from Karo's. Later editions print both together."
              }
            ]
          }
        ]
      },
      {
        "title": "Chronological Summary of Halakhic Layers",
        "body": [
          {
            "richTable": {
              "head": [
                [
                  {
                    "text": "Layer"
                  }
                ],
                [
                  {
                    "text": "Approximate Era"
                  }
                ],
                [
                  {
                    "text": "Key Texts / Figures"
                  }
                ],
                [
                  {
                    "text": "Legal Role"
                  }
                ]
              ],
              "rows": [
                [
                  [
                    {
                      "text": "Written Torah (",
                      "bold": true
                    },
                    {
                      "text": "Torah she-bikhtav",
                      "bold": true,
                      "italic": true
                    },
                    {
                      "text": ")",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Sinai (traditional dating)"
                    }
                  ],
                  [
                    {
                      "text": "Five Books of Moses (Torah)"
                    }
                  ],
                  [
                    {
                      "text": "Core constitutional text; highest legal weight ("
                    },
                    {
                      "text": "de'oraita",
                      "italic": true
                    },
                    {
                      "text": ")"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Oral Torah (",
                      "bold": true
                    },
                    {
                      "text": "Torah she-be'al peh",
                      "bold": true,
                      "italic": true
                    },
                    {
                      "text": ")",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "Sinai (traditional origin); later rulings and transmission"
                    }
                  ],
                  [
                    {
                      "text": "Unwritten legal & interpretive traditions; "
                    },
                    {
                      "text": "Anshei Knesset ha-Gedolah",
                      "italic": true
                    }
                  ],
                  [
                    {
                      "text": "Definitions, interpretive methods, and received practices"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Tannaitic Compilations",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "c. 1st–3rd c. CE"
                    }
                  ],
                  [
                    {
                      "text": "Mishnah",
                      "italic": true
                    },
                    {
                      "text": " (R. Yehudah ha-Nasi, ~200 CE), "
                    },
                    {
                      "text": "Tosefta",
                      "italic": true
                    }
                  ],
                  [
                    {
                      "text": "First major structured collections of rabbinic law & debate"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Amoraic / Talmudic Era",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "c. 200–600 CE; later editing"
                    }
                  ],
                  [
                    {
                      "text": "Jerusalem Talmud",
                      "italic": true
                    },
                    {
                      "text": " & "
                    },
                    {
                      "text": "Babylonian Talmud",
                      "italic": true
                    },
                    {
                      "text": " ("
                    },
                    {
                      "text": "Gemara",
                      "italic": true
                    },
                    {
                      "text": ")"
                    }
                  ],
                  [
                    {
                      "text": "Authoritative dialectical analysis and legal foundation"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Geonim",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "c. 6th–early 11th c. CE"
                    }
                  ],
                  [
                    {
                      "text": "Heads of Sura & Pumbedita academies"
                    }
                  ],
                  [
                    {
                      "text": "Consolidated "
                    },
                    {
                      "text": "Bavli",
                      "italic": true
                    },
                    {
                      "text": " authority; early responsa literature"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Rishonim",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "c. 11th–15th c. CE"
                    }
                  ],
                  [
                    {
                      "text": "Rashi, Tosafot, Rif, Rambam ("
                    },
                    {
                      "text": "Mishneh Torah",
                      "italic": true
                    },
                    {
                      "text": "), Rosh, "
                    },
                    {
                      "text": "Arba'ah Turim",
                      "italic": true
                    }
                  ],
                  [
                    {
                      "text": "Definitive Talmud commentaries and early comprehensive codes"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Acharonim (Early Synthesis)",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "16th c. CE"
                    }
                  ],
                  [
                    {
                      "text": "R. Yosef Karo (Shulchan Aruch, 1565–1566); R. Moshe Isserles (Mapah)"
                    }
                  ],
                  [
                    {
                      "text": "Practical legal reference with Sephardic and Ashkenazic rulings"
                    }
                  ]
                ],
                [
                  [
                    {
                      "text": "Later Responsa",
                      "bold": true
                    }
                  ],
                  [
                    {
                      "text": "16th c.–Present"
                    }
                  ],
                  [
                    {
                      "text": "Posekim and She'elot u-Teshuvot collections",
                      "italic": true
                    }
                  ],
                  [
                    {
                      "text": "Case-by-case application of precedent to novel technologies & realities"
                    }
                  ]
                ]
              ]
            }
          }
        ]
      },
      {
        "title": "How New Questions Get Answered Today",
        "body": [
          {
            "rich": [
              {
                "text": "Printed codes cannot anticipate every new circumstance. She'elot u-Teshuvot (questions and answers, or responsa) address particular cases, including new technologies."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "A legal decisor, or posek (plural: posekim), examines the facts and relevant sources, including earlier responsa, the Shulchan Aruch, medieval codes and Talmudic precedent. Authorities may disagree about how a rule applies to a new circumstance."
              }
            ]
          },
          {
            "rich": [
              {
                "text": "Consider two well-known modern examples:"
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Electricity on Shabbat: The Chazon Ish argued that completing a circuit may constitute boneh (building), while opening it may constitute soter (demolishing), and discussed other prohibitions (Chazon Ish, Orach Chaim 50:9). Rabbi Shlomo Zalman Auerbach disputed applying boneh to an ordinary electrical switch and distinguished the current itself from effects such as heating or lighting. He nonetheless restricted practical permission for certain ordinary uses to cases of pressing need (Minchat Shlomo 1:9–10).",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Cultivated meat: Kashrut authorities examine the source cells, production medium and whether the finished product is meat or pareve (neither meat nor dairy). In January 2023, then-Chief Rabbi David Lau issued an opinion on Aleph Farms' specific cultivated beef process. He distinguished cells derived from a fertilized egg from ordinary meat and restricted mixing a product resembling meat with dairy. This was not blanket certification of all cultivated meat. Separate authorities may reach different results based on production methods and legal reasoning.",
                  "bold": true
                }
              ]
            ]
          },
          {
            "rich": [
              {
                "text": "Other disputes involve agunot (women unable to remarry under Jewish law, including because a husband refuses a get), mamzer status (marriage restrictions affecting children born of certain prohibited unions), and women's ritual and judicial roles."
              }
            ]
          }
        ]
      },
      {
        "title": "How Major Denominations Weigh These Layers",
        "body": [
          {
            "rich": [
              {
                "text": "Jewish movements differ in how they understand the authority and application of halakhah:"
              }
            ]
          },
          {
            "richList": [
              [
                {
                  "text": "Orthodox Judaism regards halakhah rooted in the Written and Oral Torah as binding and applies received precedent through qualified posekim.",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Conservative Judaism treats halakhah as binding. The Rabbinical Assembly's Committee on Jewish Law and Standards (CJLS) has 25 voting rabbis; ordinary responsa receiving at least six votes become official positions. A position with 13 votes has a majority of the full 25. Distinct procedures apply to enactments and Standards. Local rabbis retain authority to rule within the movement's framework.",
                  "bold": true
                }
              ],
              [
                {
                  "text": "Reform Judaism emphasizes individual and communal religious obligation informed by Torah study, ethical principles and autonomy, rather than the classical halakhic system as uniformly binding (CCAR 1999 Statement of Principles).",
                  "bold": true
                }
              ]
            ]
          }
        ]
      },
      {
        "title": "Seeing the Whole Architecture",
        "body": [
          {
            "rich": [
              {
                "text": "The Written Torah, Oral Torah, rabbinic legislation, Talmudic arguments, codes and responsa therefore have distinct functions. Identifying a rule's source and authority is essential to understanding its practical application."
              }
            ]
          }
        ]
      }
    ],
    "questions": [],
    "resources": [
      {
        "href": "/research/timeline",
        "label": "Timeline"
      },
      {
        "href": "/research/panels",
        "label": "Two passages"
      }
    ]
  }
];
