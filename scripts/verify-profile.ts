import { readFileSync } from "node:fs";
import {
  FULL_NAME_MAX,
  needsDetailsPrompt,
  normalizeFullName,
  pathAfterProfilePrompt,
  profileFormMessage,
  profileInitials,
  profileSignupData,
  RELIGIONS,
  religionFromForm,
  startingLibrary,
} from "../lib/profile";
import {
  DEFAULT_READER_PREFS,
  readerPrefsFromStored,
  resolveAccountPrefs,
  sameReaderPrefs,
} from "../lib/reader-prefs";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function main() {
  assert(
    RELIGIONS.join("|") === "Jewish|Catholic|Protestant|Muslim|Latter-day Saint|None|Other",
    "religion options changed",
  );

  const blankReligion = religionFromForm("");
  const spacedReligion = religionFromForm("  ");
  const jewish = religionFromForm("Jewish");
  assert("religion" in blankReligion && blankReligion.religion === null, "a blank religion must stay blank");
  assert("religion" in spacedReligion && spacedReligion.religion === null, "whitespace is not a religion");
  assert("religion" in jewish && jewish.religion === "Jewish", "Jewish was rejected");
  assert("error" in religionFromForm("Jedi"), "an unknown religion was accepted");
  assert(startingLibrary(null) === "tanakh", "a blank religion must start on the Tanakh");
  assert(startingLibrary("None") === "tanakh", "None must start on the Tanakh");
  assert(startingLibrary("Other") === "tanakh", "Other must start on the Tanakh");
  assert(startingLibrary("Jewish") === "jewish", "Jewish starting library changed");
  assert(startingLibrary("Muslim") === "muslim", "Muslim starting library changed");
  assert(startingLibrary("Catholic") === "christian", "Catholic starting library changed");
  assert(startingLibrary("Protestant") === "christian", "Protestant starting library changed");
  assert(startingLibrary("Latter-day Saint") === "christian", "Latter-day Saint starting library changed");

  const trimmed = normalizeFullName("  Rivka   Cohen ");
  const maxName = normalizeFullName("A".repeat(FULL_NAME_MAX));
  assert("name" in trimmed && trimmed.name === "Rivka Cohen", "the display name was not trimmed");
  assert("error" in normalizeFullName("   "), "a blank name was accepted");
  assert("error" in normalizeFullName("A".repeat(FULL_NAME_MAX + 1)), "a long name was accepted");
  assert("name" in maxName && maxName.name.length === FULL_NAME_MAX, "80 characters was rejected");

  const empty = { fullName: null, religion: null, detailsPromptedAt: null };
  assert(needsDetailsPrompt(null), "a missing profile should be asked");
  assert(needsDetailsPrompt(empty), "a legacy account with no name or religion should be asked");
  assert(
    needsDetailsPrompt({ fullName: "Rivka Cohen", religion: null, detailsPromptedAt: null }),
    "a legacy account with no religion should be asked once",
  );
  assert(
    !needsDetailsPrompt({ fullName: "Rivka Cohen", religion: "Jewish", detailsPromptedAt: null }),
    "a complete profile should not be asked",
  );
  assert(
    !needsDetailsPrompt({ ...empty, detailsPromptedAt: "2026-12-14T00:00:00.000Z" }),
    "skip must not ask again",
  );
  assert(
    !needsDetailsPrompt({ fullName: "Rivka Cohen", religion: null, detailsPromptedAt: "2026-12-14T00:00:00.000Z" }),
    "a saved blank religion must not ask again",
  );

  const blank = profileSignupData("Rivka Cohen", null);
  assert(blank.full_name === "Rivka Cohen" && blank.religion === "" && blank.profile_details_seen === true, "blank signup metadata changed");
  assert(profileSignupData("Rivka Cohen", "Muslim").religion === "Muslim", "signup metadata dropped the religion");

  assert(profileInitials("Rivka Cohen", null) === "RC", "two-word initials changed");
  assert(profileInitials("Rivka", "other@example.com") === "RI", "a single name should not fall through to the email");
  assert(profileInitials(null, "rivka.cohen@example.com") === "RC", "email initials changed");
  assert(profileInitials(null, null) === "DX", "the empty initials mark changed");
  assert(profileInitials("דוד", null) === "דו", "a one-word name should use its first two letters");

  assert(pathAfterProfilePrompt("/read/genesis/1") === "/read/genesis/1", "the return path was rewritten");
  assert(pathAfterProfilePrompt("/account/details?next=/read/genesis/1") === "/account", "the prompt looped onto itself");
  assert(pathAfterProfilePrompt("https://evil.example") === "/projects", "an absolute next was allowed");
  assert(profileFormMessage("religion") === "Choose a religion from the list, or leave it blank.", "religion error copy changed");
  assert(profileFormMessage("nope") === null, "an unknown form error produced copy");

  const remote = { ...DEFAULT_READER_PREFS, theme: "dark" as const };
  const upload = resolveAccountPrefs(DEFAULT_READER_PREFS, null);
  assert(upload.shouldUpload && !upload.useRemote, "a new account should upload the browser settings");
  const replace = resolveAccountPrefs(DEFAULT_READER_PREFS, remote);
  assert(replace.useRemote && !replace.shouldUpload && replace.prefs.theme === "dark", "saved account settings should win");
  assert(sameReaderPrefs(remote, readerPrefsFromStored(remote) ?? DEFAULT_READER_PREFS), "stored prefs did not round-trip");
  assert(readerPrefsFromStored(null) === null, "a missing prefs column was treated as defaults");
  assert(readerPrefsFromStored(["dark"]) === null, "an array of prefs was accepted");
  assert(readerPrefsFromStored({ theme: "nope" })?.theme === "system", "an unknown theme was kept");

  const register = readFileSync("app/register/page.tsx", "utf8");
  const religionField = readFileSync("app/components/account-fields.tsx", "utf8");
  assert(register.includes('name="full_name"'), "registration does not ask for a full name");
  assert(register.includes("required"), "registration dropped a required field");
  assert(register.includes("<LegalAgreement />"), "registration dropped the legal acceptance box");
  assert(religionField.includes("Leave blank"), "religion cannot be left blank");
  assert(!religionField.includes("required"), "religion was marked required");
  assert(religionField.includes("RELIGIONS.map"), "religion options are not the shared list");
  assert(religionField.includes("Blank starts with the Tanakh"), "the blank-library note is missing");

  const auth = readFileSync("app/actions/auth.ts", "utf8");
  assert(auth.includes("agreedToLegal"), "registration no longer checks the legal box");
  assert(auth.includes("legalAcceptanceMetadata"), "registration no longer records legal acceptance");
  assert(auth.includes("profileSignupData"), "registration does not write profile metadata");

  const footer = readFileSync("app/components/site-footer.tsx", "utf8");
  for (const href of ["/legal/terms", "/legal/privacy", "/legal/acceptable-use", "/legal/attributions"]) {
    assert(footer.includes(href), `the legal footer lost ${href}`);
  }

  const migration = readFileSync("supabase/migrations/20261214224500_profiles.sql", "utf8");
  assert(migration.includes("enable row level security"), "profiles are missing row level security");
  assert(migration.includes("force row level security"), "profiles do not force row level security");
  assert(migration.includes("id = (select auth.uid())"), "profile policies do not use auth.uid()");
  assert(
    migration.includes("grant select, insert, update on table public.profiles to authenticated"),
    "the account owner cannot update their profile",
  );
  assert(!migration.includes("grant select") || !migration.includes("to anon"), "anonymous clients were granted profile access");
  assert(!/grant\s+select[\s\S]*to anon/.test(migration), "anonymous clients can select profiles");
  assert(!migration.includes("to anon, authenticated"), "profiles were opened to anonymous clients");
  for (const religion of RELIGIONS) {
    assert(migration.includes(`'${religion}'`), `migration is missing ${religion}`);
  }
  assert(migration.includes("on_auth_user_created"), "sign-up does not copy metadata into profiles");
}

main();
