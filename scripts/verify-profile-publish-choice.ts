import assert from "node:assert/strict";
import { emptyDraft, type ProfileDraft } from "../lib/public-profile";
import { emptyProfileSectionVisibility } from "../lib/profile-section-visibility";
import { publishChoiceToken, publishedDetails } from "../lib/profile-publish-choice";
import type { PortfolioState } from "../lib/profile-portfolio";

const off = { ...emptyDraft, ...emptyProfileSectionVisibility() };
const filled: ProfileDraft = { ...off, bio: "Bio", status: "Status", religion: "Jewish", denomination: "Reform", interests: ["hebrew"], primary_language: "en",
  author_url: "https://author.example/", organization_name: "Org", organization_url: "https://org.example/", bookstore_url: "https://books.example/", project_titles: ["Title"], image_data: "data:image/webp;base64,AA==" };
assert.deepEqual(publishedDetails(off, [], null), ["Join date"]);
assert.deepEqual(publishedDetails(filled, [], null), ["Join date"], "a hidden field was listed");
const on = Object.fromEntries(Object.keys(emptyProfileSectionVisibility()).map(key => [key, true]));
const all = publishedDetails({ ...filled, ...on, show_religion: true, show_denomination: true, show_projects: true, show_bookstore_public: true }, ["founder"], null);
assert.deepEqual(all, ["Profile photo", "Join date", "Status update", "Bio", "Religion", "Denomination", "Primary language", "Areas of interest", "Project titles", "Author website", "Organization name", "Organization website", "Bookstore", "Follower count", "Following count", "Founder badge"]);
// A switch that is on with nothing behind it shows nothing.
assert.deepEqual(publishedDetails({ ...off, ...on, show_followers_public: false, show_following_public: false, show_religion: true, show_projects: true, show_bookstore_public: true }, [], null), ["Join date"]);
const portfolio: PortfolioState = { enabled: true, revision: 1, showWorks: true, showProjects: true, showCommentary: true, showArticles: true, selected: ["a"], candidates: [], eligible: { projects: 0, commentary: 0, articles: 0 } };
assert.deepEqual(publishedDetails(off, [], portfolio), ["Join date", "Published works", "Commentary count", "Article count", "Project count"]);
assert.deepEqual(publishedDetails(off, [], { ...portfolio, enabled: false }), ["Join date"]);
const choice = { version: 1, name: "A", handle: "abc", details: ["Join date"] }, token = publishChoiceToken("new", "v1", choice);
for (const other of [publishChoiceToken("r2", "v1", choice), publishChoiceToken("new", "v2", choice), publishChoiceToken("new", "v1", { ...choice, version: 2 }), publishChoiceToken("new", "v1", { ...choice, name: "B" }), publishChoiceToken("new", "v1", { ...choice, handle: "abd" }), publishChoiceToken("new", "v1", { ...choice, details: [] })]) assert.notEqual(token, other);
console.log("Publish question: lists only what would be public, and any change needs a new answer PASS");
