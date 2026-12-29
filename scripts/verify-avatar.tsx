import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { GET } from "../app/avatars/[code]/route";
import { ProfileAvatar } from "../app/components/profile-avatar";
import { avatarCode, avatarFields, avatarOptions, avatarSrc, ownerAvatar, parseAvatar, readAvatarCode, selectableAvatarExtras, shuffleAvatar, startingAvatar, type Avatar } from "../lib/avatar";
import { avatarSvg, avatarNavigationSvg } from "../lib/avatar-svg";

async function main() {
  execFileSync("node", ["scripts/build-avatar-parts.mjs", "--check"], { stdio: "inherit" });

  // The browser-measured silhouette table must stay in sync with any artwork
  // changes, including newly introduced head parts. No measurement at runtime.
  const artwork = JSON.parse(readFileSync("data/avatar-parts.json", "utf8"));
  const measured = JSON.parse(readFileSync("data/avatar-head-bounds.json", "utf8"));
  const headEntries = Object.entries(artwork.parts).filter(([id]) => /^(?:head--|ears--|hair--|hat--|facialhair--|peyot--|audio--|earrings--)/u.test(id) || /^prop--unisex--(?:rose-tuck|monocle|glow|party-horn|cigar)$/u.test(id));
  assert.equal(createHash("sha256").update(JSON.stringify(headEntries)).digest("hex"), measured.partsHash, "Rebuild the measured head bounds after editing head artwork");
  assert.deepEqual(Object.keys(measured.bounds), headEntries.map(([id]) => id));
  // Every answer to every question draws something of its own, on both faces, and survives the trip through its address.
  const quiet: Partial<Record<string, Partial<Avatar>>> = { hatColor: { hat: "cap" }, hatSecond: { hat: "cap" }, hairColor: { hair: "long" }, beardColor: { beard: "gruff" }, glassesColor: { glasses: "round" }, glassesSecond: { glasses: "round" } };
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
      const navigation = avatarNavigationSvg(avatar);
      assert(navigation.startsWith("<svg") && navigation.endsWith("</svg>"));
      assert.doesNotMatch(navigation, /undefined|NaN|null|<script|<image|<foreignObject|\son\w+=|href="(?!#)|url\(#(?:clothGrad|clothDarkGrad|trimGrad|trimDarkGrad|neckGrad|neckline|softShadow|aoShadow)\)/u, `${field} ${value}: no torso, shadow or unsafe markup`);
      for (const [, id] of navigation.matchAll(/url\(#([^)]+)\)/gu)) assert(navigation.includes(`id="${id}"`), `${field} ${value} head uses a missing ${id}`);
      const viewport = navigation.match(/viewBox="([^"]+)"/u)![1].split(" ").map(Number);
      assert(viewport.every(Number.isFinite) && viewport[2] === viewport[3] && viewport[2] > 100, "positive square geometry");
      assert.match(value, /^[a-z0-9-]{1,24}$/u, "The database takes answers of this form");
      drawings++;
    }
  }
  const listed = [...readFileSync("supabase/migrations/20261225190000_avatar_second_colors.sql", "utf8").matchAll(/ constant text\[\]:=array\[([^\]]+)\]/gu)].flatMap(list => list[1].split(",").map(name => name.replaceAll("'", "")));
  assert.deepEqual(listed.sort(), [...avatarFields].sort(), "The database knows the same questions");
  // Colors do their part everywhere they are offered, a mustache goes with every beard, and a bow tie replaces what it covers.
  const draws = (one: Partial<Avatar>, two: Partial<Avatar>) => avatarSvg({ ...startingAvatar, ...one }) !== avatarSvg({ ...startingAvatar, ...one, ...two });
  for (const outfit of avatarOptions.outfit) { assert(draws({ outfit }, { outfitColor: "red" }), outfit); assert.equal(draws({ outfit }, { outfitSecond: "red" }), outfit !== "clerical", outfit); }
  for (const hat of avatarOptions.hat) for (const color of ["hatColor", "hatSecond"]) assert.equal(draws({ hat }, { [color]: "red" }), !["none", "crown", "tiara"].includes(hat), `${hat} ${color}`);
  for (const glasses of avatarOptions.glasses) for (const color of ["glassesColor", "glassesSecond"]) assert.equal(draws({ glasses }, { [color]: "red" }), glasses !== "none", `${glasses} ${color}`);
  for (const mouth of avatarOptions.mouth) assert(draws({ mouth }, { lipColor: "red" }), mouth);
  for (const beard of avatarOptions.beard) { assert.equal(draws({ beard }, { beardColor: "white" }), beard !== "none", beard); assert(draws({ beard }, { mustache: "chevron" }), beard); }
  // Each step of blush is wider than the one before.
  const cheeks = avatarOptions.blush.map(blush => Number(avatarSvg({ ...startingAvatar, blush }).match(/<ellipse[^>]*rx="([\d.]+)"[^>]*#blushGrad/u)?.[1] ?? 0));
  assert(cheeks[0] === 0 && cheeks.every((size, at) => !at || size > cheeks[at - 1]), `Blush ${cheeks}`);
  assert(draws({ sidelocks: "long", hair: "none" }, { hairColor: "white" }) && !draws({ sidelocks: "long" }, { beardColor: "white" }), "Sidelocks are hair");
  for (const extra of ["name-tag", "black-name-tag"] as const) assert.doesNotMatch(avatarSvg({ ...startingAvatar, extra }), /<text/u);

  assert.deepEqual(parseAvatar(startingAvatar), startingAvatar);
  for (const bad of [null, "x", [], {}, { ...startingAvatar, face: "toString" }, { ...startingAvatar, skin: 3 }, { background: "blue", foreground: "navy", icon: "book", letter: null }]) assert.equal(parseAvatar(bad), null);
  // An avatar from an earlier version keeps every choice that still exists; the rest start over, and nothing else comes along.
  assert.deepEqual(parseAvatar({ face: "slim", skin: "deep", hair: "braid", beard: "stubble", glasses: "red", extra: "halo", age: 3, note: "hi" }), { ...startingAvatar, face: "slim", skin: "deep", hair: "braid" });
  for (const bad of ["", "2", avatarCode(startingAvatar).slice(1), `0${avatarCode(startingAvatar).slice(1)}`, `${avatarCode(startingAvatar)}0`, avatarCode(startingAvatar).replace(/.$/u, "z"), avatarCode(startingAvatar).toUpperCase().replace(/\d/gu, "_")]) assert.equal(readAvatarCode(bad), null, bad);
  assert.equal(ownerAvatar({ avatar_look: { background: "blue", foreground: "navy", icon: "book", letter: null } }), null);

  // Retired wing art stays decodable at its original immutable address; it
  // cannot be selected again or kept/introduced by Surprise me.
  assert.deepEqual(avatarOptions.extra, ["none", "bow-tie", "rose", "name-tag", "monocle", "glow", "angel-wings", "demon-wings", "rubber-duck", "party-horn", "cigar", "black-name-tag"]);
  assert.deepEqual(selectableAvatarExtras, ["none", "bow-tie", "rose", "name-tag", "monocle", "glow", "rubber-duck", "party-horn", "cigar", "black-name-tag"]);
  const extraPosition=avatarFields.indexOf("extra")+1;
  for(const [extra,index] of [["angel-wings","6"],["demon-wings","7"]] as const){
    const old={...startingAvatar,extra},code=avatarCode(old);
    assert.equal(code[extraPosition],index);
    assert.deepEqual(parseAvatar(old),old);
    assert.deepEqual(readAvatarCode(code),old);
    assert.notEqual(avatarSvg(old),avatarSvg(startingAvatar),"legacy wing still renders");
    assert.equal(await (await GET(new Request("https://example.org"),{params:Promise.resolve({code:code+".svg"})})).text(),avatarSvg(old));
    for(const random of [0,.1,.79,.8,.99]){
      const next=shuffleAvatar(old,()=>random);
      assert(["none","bow-tie","rose"].includes(next.extra),"retired wing cannot survive randomization");
      assert.deepEqual(parseAvatar(next),next);
    }
  }
  assert.equal(avatarCode({...startingAvatar,extra:"rubber-duck"})[extraPosition],"8","later extra codes must not shift");

  // Shuffling never decides skin, face, age or anything religious for someone.
  const own: Avatar = { ...startingAvatar, skin: "deep" in avatarOptions.skin ? startingAvatar.skin : avatarOptions.skin[4], face: "slim", age: "5", hat: "hijab", necklace: "gold-cross", outfit: "tallit", sidelocks: "long", extra: "glow" };
  for (let i = 0; i < 400; i++) {
    const next = shuffleAvatar(own);
    assert.deepEqual(parseAvatar(next), next);
    for (const field of ["skin", "face", "age", "hat", "necklace", "outfit", "sidelocks", "extra", "beard", "mustache"] as const) assert.equal(next[field], own[field], field);
    const plain = shuffleAvatar(startingAvatar);
    assert(selectableAvatarExtras.includes(plain.extra));
    assert(!["kippah", "knit-kippah", "kufi", "knit-kufi", "turban", "tichel", "long-tichel", "hijab", "veil", "crown", "tiara"].includes(plain.hat) && !["thobe", "clerical", "tallit"].includes(plain.outfit) && plain.necklace === "none" && plain.sidelocks === "none");
  }

  // The picture's address, and what the page shows.
  const get = (code: string) => GET(new Request("https://example.org"), { params: Promise.resolve({ code }) });
  const ok = await get(avatarSrc(startingAvatar).split("/").pop()!);
  assert.equal(ok.status, 200); assert.equal(ok.headers.get("content-type"), "image/svg+xml; charset=utf-8");
  assert.match(ok.headers.get("cache-control")!, /immutable/u); assert.match(ok.headers.get("content-security-policy")!, /default-src 'none'/u);
  assert.equal(await ok.text(), avatarSvg(startingAvatar));
  // Both navigation controls share one HEAD-ONLY immutable SVG address. Old nav and regular URLs retain their exact prior art.
  const navSrc = avatarSrc(startingAvatar, "navigation"), nav = await get(navSrc.split("/").pop()!);
  assert.notEqual(navSrc, avatarSrc(startingAvatar)); assert.equal(nav.status, 200);
  assert.equal(nav.headers.get("content-type"), ok.headers.get("content-type"));
  assert.equal(nav.headers.get("cache-control"), ok.headers.get("cache-control"));
  assert.equal(nav.headers.get("content-security-policy"), ok.headers.get("content-security-policy"));
  for (const avatar of [startingAvatar, { ...startingAvatar, hat: "fedora", beard: "bushy", glasses: "round" }, { ...startingAvatar, face: "slim", hair: "long-waves", hat: "tiara" }] as Avatar[]) {
    const normal = avatarSvg(avatar), transparent = avatarSvg(avatar, "all", "transparent"), head = avatarNavigationSvg(avatar);
    assert.equal(transparent, normal.replace(/<\/defs><rect width="256" height="256" fill="[^"]+"\/>/u, "</defs>"));
    assert.notEqual(normal, transparent);
    assert.notEqual(head, transparent);
    assert.equal(await (await get(avatarSrc(avatar, "navigation").split("/").pop()!)).text(), head);
    assert.equal(await (await get(avatarCode(avatar)+"-nav.svg")).text(), transparent);
    assert.equal(await (await get(avatarSrc(avatar).split("/").pop()!)).text(), normal);
  }
  // Clothing/background changes cannot leak into the head-only image; all
  // saved head/face choices still affect it, and legacy wings remain decodable.
  const head = avatarNavigationSvg(startingAvatar);
  for (const field of ["outfit", "outfitColor", "outfitSecond", "necklace", "background"] as const)
    for (const value of avatarOptions[field]) assert.equal(avatarNavigationSvg({ ...startingAvatar, [field]: value }), head, `${field} ${value} cannot alter navigation`);
  for (const extra of ["bow-tie", "name-tag", "black-name-tag", "angel-wings", "demon-wings", "rubber-duck"] as const) assert.equal(avatarNavigationSvg({ ...startingAvatar, extra }), head, extra);
  for (const extra of ["rose", "monocle", "glow", "party-horn", "cigar"] as const) assert.notEqual(avatarNavigationSvg({ ...startingAvatar, extra }), head, `${extra} belongs to the head`);
  for (const field of ["hair", "hat", "beard", "sidelocks", "ears", "glasses", "mouth", "mustache"] as const) {
    const images = new Set(avatarOptions[field].map(value => avatarNavigationSvg({ ...startingAvatar, [field]: value })));
    assert.equal(images.size, avatarOptions[field].length, `${field} choices remain distinct in navigation`);
  }
  assert.equal(await (await get("invalid-nav2.svg")).status, 404);
  assert.equal(await (await get(avatarCode(startingAvatar)+"-nav2-nav2.svg")).status, 404);
  assert.equal(await (await get("invalid-nav.svg")).status, 404);
  assert.equal(await (await get(avatarCode(startingAvatar)+"-nav-nav.svg")).status, 404);
  const navMarkup=renderToStaticMarkup(<ProfileAvatar style={startingAvatar} variant="navigation" />);
  assert.match(navMarkup,/src="\/avatars\/3[0-9a-z]{32}-nav2\.svg" alt=""/u);
  assert.match(navMarkup,/class="[^"]*size-6"/u);
  assert.doesNotMatch(navMarkup,/rounded-full|bg-fg-primary/u);
  for (const bad of ["x.svg", "../secret", avatarCode(startingAvatar)]) assert.equal((await get(bad)).status, 404, bad);
  assert.match(renderToStaticMarkup(<ProfileAvatar style={startingAvatar} />), /^<img src="\/avatars\/3[0-9a-z]{32}\.svg" alt=""/u);
  assert.match(renderToStaticMarkup(<ProfileAvatar style={startingAvatar} />), /class="[^"]*size-8"/u);
  assert.match(renderToStaticMarkup(<ProfileAvatar style={null} variant="navigation" />), /class="[^"]*size-8"/u);
  assert.match(renderToStaticMarkup(<ProfileAvatar style={null} fallback="R" />), /data-avatar="default".*R<\/span>/u);
  console.log(`Avatars: ${drawings} drawings, every choice distinct on both faces, addresses, shuffling and unsafe input PASS`);
}
void main();
