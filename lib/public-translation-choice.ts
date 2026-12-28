export type PublicTranslationChoice = { slug: string; title: string; compactTitle?:string; compactWorkingTitle?:string; /** English unless named. */ language?: "ar" | "de" | "es" | "fr"; kind?: "named-base" | "source-edition"; editionHref?: string; workingTitle?: string; sourceTitle?: string; category?: string };
export type PublicTranslationTexts = Record<string, string>;

const translationSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function isTranslationSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 80 && translationSlug.test(value);
}

export function translationPreferenceKey(book: string, project?: string) {
  return project ? `drashx-project-comparison:${encodeURIComponent(project)}:${book}` : `drashx-public-translation:${book}`;
}

export function publicTranslationText(choices: PublicTranslationTexts | undefined, selected: string | null) {
  return isTranslationSlug(selected) && choices && Object.prototype.hasOwnProperty.call(choices, selected)
    ? choices[selected] : undefined;
}
