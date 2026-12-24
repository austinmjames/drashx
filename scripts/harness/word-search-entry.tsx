// Synthetic word search counts (#174, #175). Not part of the app.
import { createRoot } from "react-dom/client";
import { WordSearchForm } from "../../app/research/words/search-form";
import { WordSearchResults } from "../../app/research/words/results";
import { parseWordQuery } from "../../lib/word-search";

const he = parseWordQuery({ word: "אור", stem: "Qal" }), grc = parseWordQuery({ word: "λόγος" });
const books = [{ value: "genesis", label: "Genesis" }];
const verse = { id: 1, slug: "genesis", title: "Genesis", chapter: 1, verse: "3", original: "וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃", words: ["א֑וֹר", "אֽוֹר"] };
createRoot(document.getElementById("root")!).render(<main className="mx-auto grid w-full min-w-0 max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-5">
  <WordSearchForm query={he} books={books} open={false} />
  <WordSearchResults query={he} names={{}} results={{ next: 9, verses: [verse, { ...verse, id: 2, verse: "4" }], summary: { words: 1234, verses: 1100, books: [{ slug: "genesis", title: "Genesis", count: 900 }, { slug: "song-of-songs", title: "Song of Songs", count: 334 }], lemmas: [{ text: "אוֹר", count: 1230, gloss: "light, illumination or a luminary in every sense" }, { text: "אוּר", count: 4, gloss: null }], forms: [{ text: "א֑וֹר", count: 700 }, { text: "אֽוֹר", count: 534 }] } }} />
  <WordSearchForm query={grc} books={[]} open={false} />
  <WordSearchResults query={grc} names={{}} results={{ next: null, verses: [{ id: 3, slug: "john", title: "John", chapter: 1, verse: "1", original: "Ἐν ἀρχῇ ἦν ὁ λόγος, καὶ ὁ λόγος ἦν πρὸς τὸν θεόν", words: ["λόγος"] }], summary: { words: 1, verses: 1, books: [], lemmas: [], forms: [] } }} />
  <WordSearchResults query={he} names={{}} results={{ next: null, verses: [], summary: null }} />
  <WordSearchResults query={he} names={{}} results={null} />
</main>);
