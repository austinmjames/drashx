import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderToStaticMarkup} from "react-dom/server";
import {CustomAvatarArt} from "../app/components/custom-avatar-art";
import {defaultCustomAvatar,defaultExpandedAvatar,customAvatarOptions,legacyAvatarOptions,slottedAvatar,studioAvatar,studioAvatarOptions,type CustomAvatarRecipe} from "../lib/custom-avatar";
const svg=(r:CustomAvatarRecipe)=>renderToStaticMarkup(<CustomAvatarArt recipe={r} className="size-8"/>).split("<svg")[1];
assert.equal(svg(defaultCustomAvatar),svg(defaultExpandedAvatar),"v2 automatic styling preserves v1 geometry");
for(const key of ["shirt","headwear","hair","facialHair","accessory","eyes","necklace"] as const){
 const values=customAvatarOptions[key].filter(value=>!(legacyAvatarOptions[key] as readonly string[]).includes(value));
 const distinct=new Set(values.map(value=>svg({...defaultExpandedAvatar,[key]:value})));assert.equal(distinct.size,values.length,key+" new choices must have distinct actual SVG art");assert(!distinct.has(svg(defaultExpandedAvatar)),key+" new choices cannot be placeholders");
}
for(const key of ["faceShape","peyot","freckles","mole","eyebrowThickness","eyebrowShape"] as const){const art=new Set(customAvatarOptions[key].map(value=>svg({...defaultExpandedAvatar,[key]:value})));assert.equal(art.size,customAvatarOptions[key].length,key+" must be distinct geometry");}
assert.notEqual(svg({...defaultExpandedAvatar,presentation:"feminine"}),svg({...defaultExpandedAvatar,presentation:"neutral"}));
const styled={...defaultExpandedAvatar,peyot:"long" as const,facialHair:"connected-beard" as const,lipstick:"lipstick" as const,headwear:"fedora" as const};
assert.match(svg(styled),/data-portrait-peyot="long"/);assert.match(svg(styled),/portrait-lipstick/);
assert.equal(svg({...styled,presentation:"feminine"}),svg({...styled,presentation:"feminine",facialHair:"none",peyot:"none"}));
assert.equal(svg({...styled,presentation:"masculine"}),svg({...styled,presentation:"masculine",lipstick:"none"}));
assert.doesNotMatch(svg({...defaultExpandedAvatar,headwear:"fedora",hair:"afro"}),/data-portrait-hair-crown=/,"fedora must occlude hair above brim");

const css=readFileSync("app/globals.css","utf8"),lum=(hex:string)=>{const expanded=hex.length===3?[...hex].map(c=>c+c).join(""):hex;const rgb=[0,2,4].map(i=>parseInt(expanded.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];};
for(const bg of customAvatarOptions.background){const rule=css.match(new RegExp(`\\[data-avatar-background="${bg}"\\][^}]*--avatar-fill: ([^;]+);`));assert(rule,bg+" background token");for(const hex of rule[1].match(/#[0-9a-f]{3,6}/gi)??[]){assert((lum(hex.slice(1))+.05)/(lum("483c37")+.05)>=4.5,bg+" contrast");}}
console.log("Small avatar deterministic SVG artwork PASS: v1 parity, every new wardrobe/hat/face/expression/hair/accessory distinct, Female features.");

const art=(r:CustomAvatarRecipe)=>renderToStaticMarkup(<CustomAvatarArt recipe={r}/>);
for(const eye of ["upturned","downturned","hooded","monolid"] as const){const value=svg({...defaultExpandedAvatar,eyes:eye});assert.match(value,/data-portrait-eye-side="left" transform="translate\(48 49\) scale\(\.82 \.85\)"/);assert.match(value,/data-portrait-eye-side="right" transform="translate\(72 49\) scale\(-\.82 \.85\)"/);}
assert.match(svg({...defaultExpandedAvatar,eyes:"wide"}),/M-8 0Q-7 -7 0 -7Q7 -7 8 0Q7 7 0 7Q-7 7 -8 0Z/);
assert.match(svg({...defaultExpandedAvatar,eyes:"round"}),/M-7\.5 0Q-6 -4\.8/);
assert.notEqual(svg({...defaultExpandedAvatar,eyes:"hooded"}),svg({...defaultExpandedAvatar,eyes:"monolid"}));
for(const faceShape of customAvatarOptions.faceShape){const small=svg({...defaultExpandedAvatar,hair:"bald",headwear:"kippah",faceShape});const large=svg({...defaultExpandedAvatar,hair:"bald",headwear:"kippah-large",faceShape});assert.match(small,/data-portrait-kippah="small" data-portrait-crown="(18|20|21|22|23)"/);assert.match(large,/data-portrait-kippah="large"/);assert.notEqual(small,large);}
assert.notEqual(svg({...defaultExpandedAvatar,hair:"bald",headwear:"kippah"}),svg({...defaultExpandedAvatar,hair:"afro",headwear:"kippah"}));
assert.equal(svg({...defaultExpandedAvatar,presentation:"masculine",headwear:"niqab",shirt:"burqa"}),svg({...defaultExpandedAvatar,presentation:"masculine",headwear:"none",shirt:"button-up"}));
const mouthShape=(r:CustomAvatarRecipe)=>art(r).match(/data-portrait-mouth-shape="true" d="([^"]+)"/)?.[1];
const shapes=new Set<string>();
for(const expression of ["calm","happy","thoughtful","serious","surprised"] as const){const base={...defaultExpandedAvatar,expression};const expected=mouthShape(base);assert(expected);shapes.add(expected);
 for(const mouth of ["neutral","thin","full"] as const){const recipe={...base,mouth,lipstick:"lipstick" as const,facialHair:"full-beard" as const};assert.equal(mouthShape(recipe),expected);const value=art(recipe);assert.match(value,/data-portrait-mouth-expression="/);assert.doesNotMatch(value,/translate\(0 2\)/);if(expression==="happy"||expression==="surprised")assert.match(value,/data-portrait-mouth-shape="true"[^>]*fill="var\(--portrait-pupil\)"/);}
}
assert.equal(shapes.size,5);
console.log("Mirrored eye sides, smaller Round and old Wide, scalp-anchored kippah variants, and distinct expression geometry across lip fullness/makeup/beards PASS");

const buzz=art({...defaultExpandedAvatar,hair:"buzz-cut"});
assert.match(buzz,/data-portrait-buzz-texture="true"/);
assert.notEqual(svg({...defaultExpandedAvatar,hair:"buzz-cut"}),svg({...defaultExpandedAvatar,hair:"crew-cut"}));
for(const shape of ["round","long","square","heart","oval"] as const){const value=art({...defaultExpandedAvatar,hair:"long",faceShape:shape});const layers=[...value.matchAll(/data-portrait-hair-layer="(?:back|front)" transform="([^"]+)"/g)];assert.equal(layers.length,2);assert.equal(layers[0][1],layers[1][1]);}
for(const headwear of ["fedora","cap","beanie","kufi","shtreimel","papal-mitre"] as const){const value=art({...defaultExpandedAvatar,hair:"long",headwear});assert.doesNotMatch(value,/data-portrait-hair-crown=/);assert.match(value,/data-portrait-hair-ends="true"/);assert.match(value,/data-portrait-temple-hair="true"/);}
for(const headwear of ["hijab","burqa","niqab","headscarf","nun-veil"] as const){const value=art({...defaultExpandedAvatar,hair:"long",headwear});assert.doesNotMatch(value,/data-portrait-hair-(?:crown|ends)=|data-portrait-temple-hair=/);}
assert.match(art({...defaultExpandedAvatar,hair:"long",headwear:"kippah-large"}),/data-portrait-hair-crown="long"/);
console.log("Near-scalp textured buzz cut, face-fitted layered hair, structured hat crown occlusion, intentional ends and full-cover suppression PASS");

const allHair=new Set(customAvatarOptions.hair.map(hair=>svg({...defaultExpandedAvatar,hair,headwear:"none"})));assert.equal(allHair.size,customAvatarOptions.hair.length);
for(const faceShape of customAvatarOptions.faceShape){const locs=art({...defaultExpandedAvatar,hair:"locs",faceShape});assert.match(locs,/data-portrait-locs-front="true"/);assert.match(locs,/data-portrait-locs-back="true"/);assert((locs.match(/data-portrait-lock=/g)??[]).length>=12);assert.match(locs,/stroke-dasharray="2.2 3.5"/);}
const cappedLocs=art({...defaultExpandedAvatar,hair:"locs",headwear:"fedora"});assert.doesNotMatch(cappedLocs,/data-portrait-hair-crown="locs"/);assert.match(cappedLocs,/data-portrait-locs-back/);assert.match(cappedLocs,/data-portrait-locs-front/);
assert.doesNotMatch(art({...defaultExpandedAvatar,hair:"locs",headwear:"hijab"}),/data-portrait-locs-(?:back|front)/);
assert.match(art({...defaultExpandedAvatar,hair:"braids"}),/data-portrait-braid-ends/);
console.log("All 19 hairstyles distinct; individual loc strands, roots, rounded tips, textured strands, fitted cover behavior and braided plaits PASS");

const slots=slottedAvatar({...defaultExpandedAvatar,shirt:"button-up"});
const combination={...slots,audio:"headphones" as const,neckwear:"necktie" as const,badge:"name-badge" as const,hairAccessory:"hair-clip" as const,earrings:"gauge-large" as const};
const pairedArt=art(combination);for(const marker of ['data-portrait-audio="headphones"','data-portrait-neckwear="necktie"','data-portrait-badge="name-badge"','data-portrait-hair-accessory="hair-clip"','data-portrait-gauge="gauge-large"'])assert(pairedArt.includes(marker));
assert.equal((pairedArt.match(/data-portrait-gauge=/g)??[]).length,2);
const switched=art({...combination,audio:"hearing-aid",neckwear:"bow-tie"});assert.match(switched,/data-portrait-audio="hearing-aid"/);assert.doesNotMatch(switched,/data-portrait-audio="headphones"/);assert.match(switched,/data-portrait-neckwear="bow-tie"/);assert.doesNotMatch(switched,/data-portrait-neckwear="necktie"/);assert.match(switched,/data-portrait-badge="name-badge"/);
assert.notEqual(art({...combination,earrings:"gauge-medium"}),pairedArt);assert.doesNotMatch(art({...combination,shirt:"clerical-shirt"}),/data-portrait-neckwear=/);
assert.doesNotMatch(art({...combination,shirt:"suit-tie"}),/data-portrait-garment-tie=/);assert.doesNotMatch(art({...slots,shirt:"suit-tie"}),/data-portrait-garment-tie=/);
console.log("Accessory combinations render independently, exclusive audio/neckwear, gauge sizes, garment tie replacement and existing badge mapping PASS");

const newHair=["mohawk","mullet","man-bun"] as const,colors=["vibrant-red","pink","blue","green","black-red","black-pink","black-blue","black-green"] as const;
assert.equal(new Set(newHair.map(hair=>svg({...slots,hair}))).size,3);
for(const hair of newHair)for(const hairColor of colors){const value=art({...slots,hair,hairColor});assert.match(value,new RegExp('data-hair-color="'+hairColor+'"'));if(hairColor.startsWith("black-"))assert.match(value,/data-portrait-hair-dyed-section/);}
assert.match(art({...slots,hair:"mullet"}),/data-portrait-mullet-back/);
assert.match(art({...slots,hair:"man-bun"}),/data-portrait-man-bun/);
const mixedLocs=art({...slots,hair:"locs",hairColor:"black-blue"});assert.match(mixedLocs,/var\(--portrait-hair-accent, var\(--portrait-hair\)\)/);
for(const color of colors)assert(css.includes('data-hair-color="'+color+'"'));
console.log("Distinct three additional hairstyle silhouettes and visible dyed sections/individual colored locks with CSS palette PASS");

for(const skin of ["porcelain","rich-deep"] as const)for(const amount of [6,12,18,24])for(const intensity of ["light","dark"]){const recipe={...slots,skin,freckles:`${amount}-${intensity}`} as typeof slots;const rendered=art(recipe);assert.equal((rendered.match(/data-portrait-freckle="detail"/g)||[]).length,amount);assert.match(rendered,/color-mix\(in srgb, var\(--portrait-skin\), black 65%\)/);assert.match(rendered,new RegExp('opacity="'+(intensity==="dark"?"\\.75":"\\.38")+'"'));}
assert.equal((art({...defaultExpandedAvatar,freckles:"light"}).match(/data-portrait-freckle="legacy"/g)||[]).length,4);
assert.equal((art({...defaultExpandedAvatar,freckles:"many"}).match(/data-portrait-freckle="legacy"/g)||[]).length,10);
console.log("Freckle exact amounts and skin-relative intensity; legacy artwork preserved PASS");

// Dec 23 visual hotfix retains exact persisted recipe IDs.
assert.match(art({...slots,shirt:"suit-open"}),/data-portrait-open-shirt/);
assert.doesNotMatch(art({...slots,shirt:"suit-tie"}),/data-portrait-garment-tie/);
assert.match(art({...slots,shirt:"missionary-shirt"}),/data-portrait-garment-tie/);
assert.match(art({...slots,faceShape:"round",facialHair:"connected-beard"}),/scale\(1\.14 1\)/);
assert.match(art({...slots,shirt:"jacket"}),/portrait-shirt-seam/);
assert.match(css,/data-shirt-color="navy"[^}]+portrait-shirt-seam/);
console.log("Dec 23 wardrobe detail, independent tie, round-face beard fit and contrast PASS");
const studio=studioAvatar(slots);
for(const key of ["expression","glasses","headwear"] as const){
 const old=key==="expression"?customAvatarOptions.expression:key==="glasses"?customAvatarOptions.glasses:customAvatarOptions.headwear;
 const options=studioAvatarOptions[key].filter(value=>!(old as readonly string[]).includes(value));
 const variants=new Set(options.map(value=>svg({...studio,[key]:value})));
 assert.equal(variants.size,options.length,key+" every added choice has distinct artwork");
}
assert.match(art({...studio,shirt:"suit-open",shirtColor:"black",shirtSecondaryColor:"teal"}),/data-shirt-secondary-color="teal"/);
assert.match(art({...studio,headwear:"flat-cap"}),/data-portrait-flat-cap/);
console.log("Studio flat cap shape, six distinct eyewear forms, four expressions and two-tone garment rendering PASS");

// Native visual acceptance: beard mustache joins do not affect standalone
// mustaches/goatees, recipe IDs, expression geometry, or face-specific fit.
const joinedBeards=["connected-beard","full-beard","long-beard","short-beard"] as const;
const standalone=["none","mustache","handlebar","goatee","pencil-mustache","horseshoe","stubble"] as const;
for(const faceShape of ["oval","round","square","heart","long"] as const){
 for(const facialHair of joinedBeards){
  const recipe={...studio,faceShape,facialHair,expression:"open-smile" as const};
  const rendered=art(recipe);
  assert.match(rendered,/data-portrait-beard-join="true"/);
  assert.equal(mouthShape(recipe),mouthShape({...recipe,facialHair:"none"}));
  assert.match(rendered,/data-portrait-mouth-expression="open-smile"/);
  if(faceShape==="long")assert.match(rendered,/scale\(0\.92 1\)/);
  if(faceShape==="square")assert.match(rendered,/scale\(1\.04 1\)/);
 }
 for(const facialHair of standalone)assert.doesNotMatch(art({...studio,faceShape,facialHair}),/data-portrait-beard-join/);
}
assert.match(css,/data-avatar-background="gradient-rainbow"[^}]+#ef91ac 8%[^}]+#c4a1ef 92%/);
console.log("All four connected beard silhouettes fit five faces; standalone mustaches, expression geometry and strengthened Rainbow preserved PASS");
