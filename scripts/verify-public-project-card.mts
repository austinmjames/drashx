import assert from 'node:assert/strict';
import {publicProjectPreviewImage} from '../app/share/public-project-card';
import {previewBadgeSymbolNodes} from '../lib/project-badge-preview-symbols';
import type {ProjectBadgeStyle} from '../lib/project-badge';
const mapping={leaf:'leaf',flame:'flame',scales:'scale',star:'star',sparkle:'sparkles',book:'book-open',scroll:'scroll-text',pen:'pen-line',cross:'cross',heart:'heart',sun:'sun',moon:'moon',globe:'earth',anchor:'anchor'} as const;
for(const [symbol,path] of Object.entries(mapping)){
 const mod=await import('lucide-react/icons/'+path);
 assert.deepEqual(previewBadgeSymbolNodes[symbol as keyof typeof mapping],mod.__iconData.node.map(([tag,attrs]:[string,Record<string,unknown>])=>[tag,Object.fromEntries(Object.entries(attrs).filter(([k])=>k!=='key'))]));
}
const symbols=['none','letter',...Object.keys(previewBadgeSymbolNodes)] as ProjectBadgeStyle['symbol'][];
for(const symbol of symbols){
 const image=publicProjectPreviewImage(symbol==='menorah'?'מִקְרָא בְּרֵאשִׁית':'Numash',{shape:'folder',fill:'none',symbol,ink:'navy',letter:'N'});
 const bytes=Buffer.from(await image.arrayBuffer());assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a',symbol);
 if(process.env.DRASHX_CARD_EVIDENCE_DIR&&(symbol==='flame'||symbol==='menorah')){const {writeFile}=await import('node:fs/promises');await writeFile(process.env.DRASHX_CARD_EVIDENCE_DIR+'/drashx-project-preview-'+symbol+'.png',bytes);}
}
console.log('All '+symbols.length+' project badge marks render as native PNG, including Hebrew and exact Lucide geometry.');
