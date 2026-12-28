import assert from "node:assert/strict";
import sharp from "sharp";
import {publicWorkPreviewImage} from "../app/share/public-work-card";
for(const [kind,title,reference] of [["commentary","","Genesis 1:1"],["article","A new study of Scripture","Project article"],["commentary","בְּרֵאשִׁית — Ἐν ἀρχῇ","Genesis 1:1"]] as const){
 const response=publicWorkPreviewImage(kind,title,reference,title.includes("בְּ")?"בְּרֵאשִׁית — Ἐν ἀρχῇ. A note on the opening verse.":"The opening verse looks back to the beginning, and invites readers to explore a richer context.");
 const bytes=Buffer.from(await response.arrayBuffer());
 const m=await sharp(bytes).metadata();
 assert.equal(m.format,"png");assert.equal(m.width,1200);assert.equal(m.height,630);
 if(process.env.DRASHX_WORK_PREVIEW_DIR)await sharp(bytes).resize(320,168).png().toFile(process.env.DRASHX_WORK_PREVIEW_DIR+"/"+kind+(title.includes("בְּ")?"-rtl":"")+".png");
}
console.log("Individual type-specific public share preview PNG dimensions PASS");
