# Review of Gemini's Phase 2 timeline events (#695)

770 events in 11 batches, reviewed 2026-12-29. One decision for each event is in `timeline-phase2-review.json`.
Nothing here is imported. Gemini's wording is not copied into the site.

## Result

**Do not import the set as it is.** Its titles, summaries, descriptions and references are the same as in Gemini's earlier master bundle. The "verified" mark covers added labels, not a check against sources.

| Decision | Events |
| --- | ---: |
| Already on the live timeline | 153 |
| Partly live: the subject is there, the event is narrower or wider | 29 |
| Repeats another event in the set | 2 |
| Two views of one event, to show together | 18 |
| Wrong, correct first | 21 |
| Background covering 75 years or more, or still open | 40 |
| Undated tradition | 2 |
| Possible new event, needs a source quote | 505 |

Each event has one decision, the first that applies. Another 4 already-live events also have an error, so 25 have a correction.

## Sources

- 498 of 770 links go to a site's front page, not to a source for the event. Of these, Gemini marks 411 verified.
- 518 use a broad label such as "Medieval & Early Modern European Chronicles (1200–1600)" as the citation.
- 573 have at least one of these two problems.
- Some links are about something else. The King James Bible, the Synod of Dort and the Mayflower link to the Vatican. Spinoza links to Yad Vashem. Nostra Aetate and the Oslo Accords link to the Abraham Accords page.
- The `refs` field (Josephus, Mishnah, Eusebius and so on) is the useful part. It says where to look for a quote.

## Second Temple corrections

"Checked" means the source was read during this review. The others come from general knowledge and need a quote before anyone relies on them.

| No. | Problem | Basis |
| ---: | --- | --- |
| 28 | The link between the eight days and Sukkot is in 2 Maccabees 10:6, not 1 Maccabees 4 | Checked |
| 30 | "Nearly twenty-to-one" should be about 27 to one (1 Maccabees 9:4-6) | Checked |
| 31 | Onias fled from Antiochus, not from a Hasmonean takeover (Josephus, War 7.10) | Checked |
| 46 | The Talmud tells this story of King Yannai, not John Hyrcanus (Kiddushin 66a) | Checked |
| 76 | Marked exact, but Josephus gives both the 15th and the 18th year of Herod | Checked |
| 89, 174 | Gemini's working notes are in the public text ("Phase 2 Window 2") | Checked |
| 91 | The rebel of 4 BCE was Judas, son of Ezekias, not "Judas of Galilee's father" (Antiquities 17.10) | Checked |
| 173, 184 | The dates do not match the event's own title or twin | Checked |
| 182 | Gives 9 Av; Josephus says the tenth of Lous (War 6.4.5). Name both | Checked |
| 10 | Credits the "identical translations" legend to the Letter of Aristeas | Needs a quote |
| 35, 37, 65 | Qumran dates, the Testaments and the earthquake are stated too firmly | Needs a quote |
| 53 | The queen as Shimon ben Shetach's sister is tradition, not fact | Needs a quote |
| 60 | "Religio licita" was not a Roman legal category | Needs a quote |
| 117, 120, 144, 151 | Tradition or conflicting accounts stated as fact | Needs a quote |

## Dates to show as a choice

Use the pattern already used for the kings: show the dates, and say whose each one is.

| Event | Live now | Gemini | Suggestion |
| --- | --- | --- | --- |
| Temple desecrated | 168 BCE (Graetz) | 167 BCE | Offer both |
| Temple rededicated | 165 BCE (Graetz) | 164 BCE | Offer both |
| Herod rebuilds the Temple | 20 BCE | 20–19 BCE | Offer Josephus's 15th and 18th year |
| Stephen, Paul's turning | 37 CE (Schaff) | 33–36 CE | Offer both |
| Crucifixion | 30 CE | 30 or 33 CE | Offer both |
| Second Temple destroyed, rabbinic count | 67/68 CE | 68/69 CE | Keep ours, say that counts differ |
| Masada falls | 72 CE (Graetz) | 73 or 74 CE | Offer 73 and 74, keep 72 as Graetz's |
| Bar Kokhba revolt begins | 133 CE (Graetz) | 132 CE | Offer both |

Later live dates that also differ from Gemini's: Yarmuk (634 or 636), Qadisiyya (635 or 636), Jerusalem's surrender (636, or 637–638), the Mughal empire (1525 or 1526). Our dates come from older books. The modern ones need a source we may quote.

## Also

- Muhammad's life: 16 events are marked historical evidence, but rest on later Muslim biography. Label them that way.
- No. 756 (11 September 2001) is held for "disputed dating". Its date is not disputed. Others were held only for having a date range, so Gemini's 161 holds are not a reliable guide.
- This compares with our 428 researched events and the seven built-in world events. It does not compare with the separate world-event list (#778).

## Next batch

46 possible new events up to 200 CE cite Josephus, whose public-domain translation we already quote (`"josephus": true` in the data file). They are the quickest to source: for example Herod and the grain famine, the golden eagle, the Samaritans and the bones, Pilate's aqueduct, Caligula's statue, and Florus and the Temple treasury. Then the other Second Temple events, then the later ones.

## First batch taken from this list

The 47 possible events up to 200 CE that cite Josephus were checked against his text, Graetz (volumes 1, 2 and 6) and Schaff (volume I). They led to the 26 events in `data/research/jewish-events-6.json`, written afresh from those books. Some join two entries, and a few are closely related events that the same pages date.

Left out for now:

- **Our books give a clearly different year:** the Seleucid conquest of Judea (Graetz 203, usually about 200), Tiberias (Graetz 24–26, usually about 19), the conversion of Izates (Graetz 18, usually the 30s), and Anilai and Asinai (Graetz 20 BCE, Josephus the first century CE).
- **No dated source yet:** the founding of Alexandria, Qasr al-Abd, the Pharisees, Sadducees and Essenes, Herod's fortresses, Caesarea, Aelius Gallus, the birth of Philo, Aretas IV, the ministry and death of John the Baptist, Caiaphas, the Nabataean cavalry, and the bones scattered in the Temple.
- **Not an event of its own:** the Antonia garrison, the massacre of the infants as an assessment, and the passage on Jesus in Josephus.

Some Hasmonean dates are Graetz's and run one to three years from those often used now, such as Aristobulus in 106–105 (often 104–103). They are marked approximate.
