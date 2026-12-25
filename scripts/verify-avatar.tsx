import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { GET } from "../app/avatars/[code]/route";
import { ProfileAvatar } from "../app/components/profile-avatar";
import { avatarCode, avatarFields, avatarOptions, avatarSrc, ownerAvatar, parseAvatar, readAvatarCode, shuffleAvatar, startingAvatar, type Avatar } from "../lib/avatar";
import { avatarSvg } from "../lib/avatar-svg";

async function main() {
  execFileSync("node", ["scripts/build-avatar-parts.mjs", "--check"], { stdio: "inherit" });

  // Every answer to every question draws something of its own, on both faces, and survives the trip through its address.
  const quiet: Partial<Record<string, Partial<Avatar>>> = { hatColor: { hat: "cap" }, hairColor: { hair: "long" } };
  let drawings = 0;
  for (const face of avatarOptions.face) for (const field of avatarFields) {
    const seen = new Map<string, string>();
    for (const value of avatarOptions[field]) {
      const avatar = { ...startingAvatar, face, ...quiet[field], [field]: value } as Avatar, svg = avatarSvg(avatar);
      assert(svg.startsWith("<svg") && svg.endsWith("</svg>"), `${field} ${value}`);
      assert.doesNotMatch(svg, /undefined|NaN|null|<script|<image|<foreignObject|\son\w+=|href="(?!#)/u, `${field} ${value}`);
      for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/gu)) assert(svg.includes(`id="${id}"`), `${field} ${value} uses a missing ${id}`);
      if (field !== "face") assert(!seen.has(svg), `${face} ${field}: ${value} looks the same as ${seen.get(svg)}`);
      seen.set(svg, value);
      assert.deepEqual(readAvatarCode(avatarCode(avatar)), avatar);
      assert.match(value, /^[a-z0-9-]{1,24}$/u, "The database takes answers of this form");
      drawings++;
    }
  }
  const fields = readFileSync("supabase/migrations/20261225140000_simple_avatars_and_icons.sql", "utf8").match(/fields constant text\[\]:=array\[([^\]]+)\]/u)![1].split(",").map(name => name.replaceAll("'", ""));
  assert.deepEqual(fields, avatarFields, "The database knows the same questions");

  assert.deepEqual(parseAvatar(startingAvatar), startingAvatar);
  for (const bad of [null, "x", [], {}, { ...startingAvatar, note: "hi" }, { ...startingAvatar, hat: "toString" }, { ...startingAvatar, age: 3 }, { background: "blue", foreground: "navy", icon: "book", letter: null }]) assert.equal(parseAvatar(bad), null);
  for (const bad of ["", "1", avatarCode(startingAvatar).slice(1), `0${avatarCode(startingAvatar).slice(1)}`, `${avatarCode(startingAvatar)}0`, avatarCode(startingAvatar).replace(/.$/u, "z"), avatarCode(startingAvatar).toUpperCase().replace(/\d/gu, "_")]) assert.equal(readAvatarCode(bad), null, bad);
  assert.equal(ownerAvatar({ avatar_style: startingAvatar, show_avatar_public: true, show_avatar_project: false }), null);

  // Shuffling never decides skin, face, age or anything religious for someone.
  const own: Avatar = { ...startingAvatar, skin: "deep" in avatarOptions.skin ? startingAvatar.skin : avatarOptions.skin[4], face: "slim", age: "5", hat: "hijab", necklace: "gold-cross", outfit: "tallit", sidelocks: "long", extra: "halo" };
  for (let i = 0; i < 400; i++) {
    const next = shuffleAvatar(own);
    assert.deepEqual(parseAvatar(next), next);
    for (const field of ["skin", "face", "age", "hat", "necklace", "outfit", "sidelocks", "extra", "beard", "mustache"] as const) assert.equal(next[field], own[field], field);
    const plain = shuffleAvatar(startingAvatar);
    assert(!["kippah", "knit-kippah", "kufi", "knit-kufi", "turban", "tichel", "hijab", "veil", "crown", "tiara"].includes(plain.hat) && !["thobe", "clerical", "tallit"].includes(plain.outfit) && plain.necklace === "none" && plain.sidelocks === "none");
  }

  // The picture's address, and what the page shows.
  const get = (code: string) => GET(new Request("https://example.org"), { params: Promise.resolve({ code }) });
  const ok = await get(avatarSrc(startingAvatar).split("/").pop()!);
  assert.equal(ok.status, 200); assert.equal(ok.headers.get("content-type"), "image/svg+xml; charset=utf-8");
  assert.match(ok.headers.get("cache-control")!, /immutable/u); assert.match(ok.headers.get("content-security-policy")!, /default-src 'none'/u);
  assert.equal(await ok.text(), avatarSvg(startingAvatar));
  for (const bad of ["x.svg", "../secret", avatarCode(startingAvatar)]) assert.equal((await get(bad)).status, 404, bad);
  assert.match(renderToStaticMarkup(<ProfileAvatar style={startingAvatar} />), /^<img src="\/avatars\/1[0-9a-z]{26}\.svg" alt=""/u);
  assert.match(renderToStaticMarkup(<ProfileAvatar style={null} fallback="R" />), /data-avatar="default".*R<\/span>/u);
  console.log(`Avatars: ${drawings} drawings, every choice distinct on both faces, addresses, shuffling and unsafe input PASS`);
}
void main();
