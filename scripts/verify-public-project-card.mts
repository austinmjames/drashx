import assert from 'node:assert/strict';
import {identityCardImage} from '../app/share/identity-card-image';
import {publicProjectPreview} from '../lib/public-project-preview';
import {badgeAccents,badgeFills,badgeFrames,badgeShapes,badgeSymbols,type ProjectBadgeStyle} from '../lib/project-badge';
const evidence=process.env.DRASHX_CARD_EVIDENCE_DIR;
let drawn=0;
async function draw(name:string,badge:ProjectBadgeStyle|null,title='Numash'){
 const bytes=Buffer.from(await (await identityCardImage({kind:'project',...publicProjectPreview(title,''),badge,path:'',detail:''})).arrayBuffer());
 assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',name);drawn++;
 if(evidence&&['quill-feather','letter','automatic'].includes(name)){const {writeFile}=await import('node:fs/promises');await writeFile(evidence+'/project-preview-'+name+'.png',bytes);}
}
await draw('automatic',null,'מִקְרָא בְּרֵאשִׁית');
for(const [index,symbol] of badgeSymbols.entries())await draw(symbol,{shape:badgeShapes[index%badgeShapes.length],frame:badgeFrames[index%badgeFrames.length],accent:badgeAccents[index%badgeAccents.length],fill:badgeFills[index%badgeFills.length],symbol,letter:symbol==='letter'?'N':null});
console.log(drawn+' project icons render as native PNG, including the automatic one and a Hebrew title.');
