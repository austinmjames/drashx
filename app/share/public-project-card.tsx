import {renderProjectIconSvgString} from '@/app/components/project-icon/ProjectIconSvg';
import {ImageResponse} from 'next/og';
import {DX_PATH} from '@/app/components/dx-monogram';
import {projectBadgeShapePaths} from '@/app/components/project-badge';
import {createElement} from 'react';
import {previewBadgeSymbolNodes} from '@/lib/project-badge-preview-symbols';
import {automaticProjectBadge,type ProjectBadgeStyle} from '@/lib/project-badge';
import {previewBadgeFills,previewBadgeInks} from '@/lib/project-badge-preview-colors';
import {clipShareText} from '@/lib/public-work-sharing';
import {shareImageTitleLines} from '@/lib/share-image-bidi';
const palette={canvas:'#faf9ff',ink:'#191b23',primary:'#285da8',container:'#dce9ff',secondary:'#424754'} as const;
// Satori renders a self-contained sanitized SVG into the generated PNG, not a web image fetch.
/* eslint-disable @next/next/no-img-element */
export function publicProjectPreviewImage(title:string,badge:ProjectBadgeStyle|null){
 const style=badge??automaticProjectBadge(title),[fill,edge]=previewBadgeFills[style.fill],[ink,inkEdge]=previewBadgeInks[style.ink],nodes=style.symbol==="letter"||style.symbol==="none"?null:previewBadgeSymbolNodes[style.symbol];
 const iconUrl=style.icon_config?'data:image/svg+xml;base64,'+Buffer.from(renderProjectIconSvgString(style.icon_config,176,title)).toString('base64'):null;
 const heading=clipShareText(title,48)||'Public project',rtl=/[\p{Script=Hebrew}\p{Script=Arabic}]/u.test(heading),lines=rtl?shareImageTitleLines(heading,20):null;
 return new ImageResponse(<div style={{width:'100%',height:'100%',display:'flex',flexDirection:'column',justifyContent:'space-between',padding:'54px 68px',background:palette.canvas,color:palette.ink,borderTop:'12px solid '+palette.primary}}>
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}><svg width={112} height={77} viewBox="0 0 1024 700" fill={palette.ink}><path d={DX_PATH}/></svg><div style={{display:'flex',background:palette.container,color:palette.primary,borderRadius:30,padding:'14px 24px',fontSize:34,fontWeight:700}}>PUBLIC PROJECT</div></div>
  <div style={{display:'flex',alignItems:'center',gap:36,width:'100%'}}>
   <div style={{position:'relative',display:'flex',flexShrink:0,width:176,height:176,alignItems:'center',justifyContent:'center'}}>{iconUrl?<img src={iconUrl} width={176} height={176} alt=""/>:<><svg width={176} height={176} viewBox="0 0 28 28" fill={fill}><path d={projectBadgeShapePaths[style.shape]} stroke={edge} strokeWidth={1.1} strokeLinejoin="round"/>{style.shape==='paper'&&<path d="M18 2v5h5" fill="none" stroke={edge} strokeWidth={.75}/>}</svg>
    <div style={{position:'absolute',display:'flex',alignItems:'center',justifyContent:'center',width:88,height:88,top:style.shape==='folder'||style.shape==='triangle'?51:44,left:44}}>{style.symbol==='letter'?<div style={{fontSize:70,fontWeight:700,color:ink,textShadow:`2px 2px ${inkEdge}, -2px -2px ${inkEdge}`}}>{style.letter}</div>:nodes&&<svg width={82} height={82} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round"><g stroke={inkEdge} strokeWidth={3.6}>{nodes.map(([tag,attrs],i)=>createElement(tag,{...attrs,key:i}))}</g><g stroke={ink} strokeWidth={1.8}>{nodes.map(([tag,attrs],i)=>createElement(tag,{...attrs,key:i}))}</g></svg>}</div></>}
   </div>
   {lines?<div style={{display:'flex',flexDirection:'column',width:770,alignItems:lines.rtl?'flex-end':'flex-start',fontSize:56,lineHeight:1.1,fontWeight:700}}>{lines.lines.map((line,i)=><div key={i} style={{whiteSpace:'nowrap'}}>{line}</div>)}</div>:<div style={{width:770,wordBreak:'break-word',fontSize:heading.length>36?60:78,fontWeight:700,lineHeight:1.08}}>{heading}</div>}
  </div>
  <div style={{display:'flex',justifyContent:'space-between',fontSize:34,color:palette.secondary}}><div>Biblical research &amp; writing</div><div style={{fontWeight:700,color:palette.primary}}>drashx.com</div></div>
 </div>,{width:1200,height:630,headers:{'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow'}});
}
