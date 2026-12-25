import assert from "node:assert/strict";
import { isTranslationSlug, publicTranslationText } from "@/lib/public-translation-choice";
import { loadChapter } from "@/lib/scripture";

const text = (translation_id: number, body: string) => ({ translation_id, body });

async function main() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://reader-test.example";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-key";
  const originalFetch = globalThis.fetch;

  const translations = [
    [text(2, "Fallback"), text(1, " Default ")],
    [text(1, "Default only")],
    [text(1, " \t "), text(2, " Fallback for blank default ")],
    [text(2, ""), text(3, " Fallback for absent default ")],
    [text(1, " "), text(2, "")],
  ];

  globalThis.fetch = async (input, options) => {
    const url = new URL(input instanceof Request ? input.url : input);
    assert.equal(url.hostname, "reader-test.example");
    const table = url.pathname.split("/").at(-1);
    switch (table) {
      case "books":
        return Response.json({ id: 1, work_id: 1 });
      case "chapters":
        return Response.json({ id: 1 });
      case "work_base_translations":
        return Response.json({ translation_id: 1 });
      case "translations":
        assert.equal(url.searchParams.get("license"), "eq.public-domain");
        assert.equal(url.searchParams.get("language_code"), "eq.en");
        return Response.json([{ id: 1, slug: "default", title: "Default" }, { id: 2, slug: "alternate", title: "Alternate" }]);
      case "verses":
        if (options?.method === "HEAD") {
          return new Response(null, { headers: { "content-range": "*/5" } });
        }
        return Response.json(translations.map((verse_translations, i) => ({
          osis_id: `Gen.1.${i + 1}`,
          number: i + 1,
          original_text: "בראשית",
          omitted_in_base: false,
          verse_translations,
        })));
      default:
        throw new Error(`Unexpected table: ${table}`);
    }
  };

  try {
    const chapter = await loadChapter("genesis", 1, undefined, false, "database");
    assert.equal(chapter?.source, "database");
    assert.deepEqual(chapter.publicTranslationChoices?.filter(edition => edition.slug !== "asv" && !edition.language), [{ slug: "alternate", title: "Alternate" }]);
    assert.equal(publicTranslationText(chapter.verses[0].publicTranslationTexts, "alternate"), "Fallback");
    assert.equal(publicTranslationText(chapter.verses[1].publicTranslationTexts, "alternate"), undefined);
    assert.equal(isTranslationSlug("hello/world"), false);
    assert.equal(publicTranslationText({ alternate: "Body" }, "constructor"), undefined);
    assert.deepEqual(chapter.verses.map((verse) => verse.translation), [
      "Default",
      "Default only",
      "Fallback for blank default",
      "Fallback for absent default",
      "",
    ]);
  } finally {
    globalThis.fetch = originalFetch;
  }
  console.log("Reader translation precedence checks passed.");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
