import { SaveSelect } from "../app/components/save-select";
import { FormLock } from "../app/components/form-lock";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { ButtonProgress } from "../app/components/button-progress";
import { PendingSubmitButton } from "../app/components/pending-submit-button";
import { StatusLine } from "../app/components/status-line";

const words = (html: string) => html.replace(/<[^>]*>/gu, "");
const idle = renderToStaticMarkup(<ButtonProgress pending={false}>Save access</ButtonProgress>), busy = renderToStaticMarkup(<ButtonProgress pending>Save access</ButtonProgress>);
assert.equal(words(busy), "Save access", "the words stay, so the button keeps its size and name");
assert.ok(busy.includes("motion-safe:animate-spin") && !idle.includes("<svg"));
assert.match(renderToStaticMarkup(<PendingSubmitButton pendingLabel="Saving access…">Save access</PendingSubmitButton>), /type="submit"/);

const error = renderToStaticMarkup(<StatusLine error id="why">Try again.</StatusLine>);
assert.match(error, /^<p id="why" role="alert"/);
assert.equal(words(error), "Error: Try again.");
assert.ok(error.includes("text-status-error") && error.includes("text-fg-primary"), "only the icon is red");
assert.match(renderToStaticMarkup(<StatusLine>Saved.</StatusLine>), /role="status"[^>]*><span[^>]*>Saved\.<\/span>/);

assert.match(renderToStaticMarkup(<FormLock pending><input /></FormLock>), /^<fieldset[^>]*disabled=""/u, "fields freeze while a save runs");
assert.ok(!/disabled|aria-busy/u.test(renderToStaticMarkup(<FormLock><input /></FormLock>)));
const choice = renderToStaticMarkup(<SaveSelect label="Style" name="style" initial="a" options={[{ value: "a", label: "A" }]} saveLabel="Save style" pendingLabel="Saving style…" />);
assert.match(choice, /<button(?=[^>]*aria-label="Save style")(?=[^>]*aria-disabled="true")(?![^>]* disabled="")/u, "an unchanged choice cannot be saved, and its button keeps focus (#616)");
// Forms whose text would be lost if it could be typed during a save (#614, #615).
for (const file of ["projects/[slug]/tools/document-list", "register/registration-form", "projects/[slug]/timelines/timeline-editor", "projects/[slug]/maps/map-editor", "projects/[slug]/translation-family-settings", "components/project-community-controls", "profile/profile-form", "profile/collaboration-name", "profile/publication-credit", "profile/credits/credit-manager", "projects/new/page", "account/details/page"])
  assert.match(readFileSync(`app/${file}.tsx`, "utf8"), /<FormLock[ >]/u, `${file} freezes its fields while it saves`);

// The avatar and project icon builders are being replaced, so they are not checked here.
const replaced = /custom-avatar-builder|preset-avatar-picker|project-icon|project-badge-settings/u;
for (const file of readdirSync("app", { recursive: true, encoding: "utf8" }).filter(name => name.endsWith(".tsx") && !replaced.test(name))) {
  const source = readFileSync(`app/${file}`, "utf8");
  assert.ok(!/<p[^<>]*role="alert"/u.test(source) || file === "components/status-line.tsx", `${file} reports errors with StatusLine or StatusNotice`);
  assert.ok(!/\?\s*["'][A-Z][a-z]+ing[^"']*…["']\s*:[^{}<>]*\}\s*<\/button>/u.test(source), `${file} keeps its button's words while it works`);
}
console.log("Feedback: buttons keep their size, and there is one line and one notice for messages.");
