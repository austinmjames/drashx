/** Recovered from the supplied final standalone Gemini visual renderer, with a typed allowlisted boundary. */
import React,{useId,useMemo} from 'react';
import {BACKGROUNDS,SKIN_TONES,HAIR_COLORS,EYE_COLORS,EYEWEAR_COLORS,HEADWEAR_COLORS,OUTFIT_COLORS,AGE_STAGES,LIPSTICK_COLORS,sanitizeAvatarConfig} from './catalog';
import type {AvatarConfig,AvatarSvgProps,FaceMetrics,FaceShapeId,OutfitColorMeta} from './types';
const safeIdentifier=(id?:string)=>String(id||'dxav').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,100)||'dxav';
const safeSize=(size?:number|string)=>typeof size==='number'&&Number.isFinite(size)?String(Math.max(1,Math.min(4096,Math.round(size)))):typeof size==='string'&&/^(?:[1-9][0-9]{0,3}(?:px|%)?)$/.test(size)?size:'256';
const escapeXml=(s:string)=>s.replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[x]||''));
const NONE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="48" height="48" aria-hidden="true"><circle cx="32" cy="32" r="18" fill="none" stroke="#94A3B8" stroke-width="2"/><line x1="19.3" y1="44.7" x2="44.7" y2="19.3" stroke="#94A3B8" stroke-width="2" stroke-linecap="round"/></svg>`;
export const RIG = {
  CX: 128,
  HEAD_CY: 124,
  HEAD_TOP: 64,
  HEAD_BOTTOM: 184,
  HEAD_RX: 46,
  FOREHEAD_Y: 88,
  HAT_BRIM_Y: 96,
  EYE_Y: 121,
  EYE_LX: 109,
  EYE_RX: 147,
  BROW_Y: 107,
  NOSE_Y: 135,
  MOUTH_Y: 152,
  EAR_Y: 126,
  EAR_LX: 80,
  EAR_RX: 176,
  EARLOBE_Y: 138,
  NECK_TOP: 172,
  NECK_BOTTOM: 204,
  SHOULDER_Y: 196,
  PIN_X: 164,
  PIN_Y: 228,
} as const;

export function getFaceMetrics(shape: string): FaceMetrics {
  switch (shape) {
    case 'round':
      return { rx: 48, ry: 56, jawScale: 1.04, templeX: 46, crownY: 65, earX: 49, chinY: 179, neckW: 32 };
    case 'square':
      return { rx: 43, ry: 59, jawScale: 1.04, templeX: 43, crownY: 64, earX: 44, chinY: 183, neckW: 32 };
    case 'heart':
      return { rx: 44, ry: 60, jawScale: 0.84, templeX: 44, crownY: 64, earX: 45, chinY: 185, neckW: 28 };
    case 'diamond':
      return { rx: 40, ry: 60, jawScale: 0.78, templeX: 37, crownY: 64, earX: 41, chinY: 183, neckW: 27 };
    case 'long':
      return { rx: 39, ry: 64, jawScale: 0.88, templeX: 39, crownY: 60, earX: 40, chinY: 190, neckW: 28 };
    case 'oval':
    default:
      return { rx: 42, ry: 60, jawScale: 0.88, templeX: 42, crownY: 64, earX: 43, chinY: 185, neckW: 29 };
  }
}

    function getFacePath(shape: string): string {
      switch (shape) {
        case 'round': return 'M128 65 C158 65 176 89 176 123 C176 158 158 179 128 179 C98 179 80 158 80 123 C80 89 98 65 128 65 Z';
        case 'square': return 'M128 64 C158 64 171 83 171 116 L168 150 Q166 170 148 181 Q128 186 108 181 Q90 170 88 150 L85 116 C85 83 98 64 128 64 Z';
        case 'heart': return 'M128 64 C162 64 174 90 172 120 Q168 155 145 176 Q133 186 128 185 Q123 186 111 176 Q88 155 84 120 C82 90 94 64 128 64 Z';
        case 'diamond': return 'M128 64 C150 64 164 88 168 119 Q169 140 154 158 Q143 177 134 181 Q128 184 122 181 Q113 177 102 158 Q87 140 88 119 C92 88 106 64 128 64 Z';
        case 'long': return 'M128 60 C153 60 167 86 167 124 Q166 168 145 184 Q128 197 111 184 Q90 168 89 124 C89 86 103 60 128 60 Z';
        default: return 'M128 64 C153 64 170 88 170 123 Q168 154 152 172 Q141 186 128 185 Q115 186 104 172 Q88 154 86 123 C86 88 103 64 128 64 Z';
      }
    }

    function buildHairGrad(id: string, style: string, p: string, s: string, sh: string): string {
      if (style === 'ombre') return `<linearGradient id="${id}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${p}"/><stop offset="48%" stop-color="${p}"/><stop offset="100%" stop-color="${s}"/></linearGradient>`;
      if (style === 'highlights') return `<linearGradient id="${id}" x1="12%" y1="0%" x2="88%" y2="100%"><stop offset="0%" stop-color="${p}"/><stop offset="22%" stop-color="${s}"/><stop offset="40%" stop-color="${p}"/><stop offset="62%" stop-color="${s}"/><stop offset="80%" stop-color="${p}"/><stop offset="100%" stop-color="${s}"/></linearGradient>`;
      if (style === 'split') return `<linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${p}"/><stop offset="49.5%" stop-color="${p}"/><stop offset="50.5%" stop-color="${s}"/><stop offset="100%" stop-color="${s}"/></linearGradient>`;
      if (style === 'salt-pepper') return `<linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${p}"/><stop offset="26%" stop-color="#B6BEC9"/><stop offset="48%" stop-color="${p}"/><stop offset="72%" stop-color="#CBD2DB"/><stop offset="100%" stop-color="${sh}"/></linearGradient>`;
      return `<linearGradient id="${id}" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="${p}"/><stop offset="100%" stop-color="${sh}"/></linearGradient>`;
    }

    function hairTf(m: FaceMetrics): string { return ''; }

    
    function buildFadeGradDefs(prefix: string, color: string): string {
      // Fade from the temple inward, not across the whole forehead. Both
      // wedges are individually shaded so no hard horizontal brow band forms.
      return ['low','mid','high'].map(level => {
        const strength=level==='low'?.48:level==='mid'?.56:.64;
        return ['left','right'].map(side => `<linearGradient id="${prefix}-fade-${level}-${side}" x1="${side==='left'?0:1}" y1="0" x2="${side==='left'?1:0}" y2=".25"><stop offset="0%" stop-color="${color}" stop-opacity="${strength}"/><stop offset="48%" stop-color="${color}" stop-opacity="${strength*.6}"/><stop offset="100%" stop-color="${color}" stop-opacity="0"/></linearGradient>`).join('');
      }).join('');
    }

    function renderNeck(m: FaceMetrics, skinBase: string, skinShadow: string, includeShadow = true): string {
      const hw = Math.max(15, m.neckW * 0.5);
      const xL = RIG.CX - hw, xR = RIG.CX + hw;
      const topY = 162;
      // The neck and upper chest are one continuous underlay. The garment
      // neckline, not a second skin wedge, determines what remains visible.
      const shY = 188;
      const botY = 246;
      const d = `M${xL} ${topY} L${xL} ${shY} C${xL} 192, ${xL - 8} 196, ${xL - 13} 199 C${xL - 16} 215,${xL - 20} 228,${xL - 24} ${botY} L${xR + 24} ${botY} C${xR + 20} 228,${xR + 16} 215,${xR + 13} 199 C${xR + 8} 196,${xR} 192,${xR} ${shY} L${xR} ${topY} Z`;
      const jawShadow = includeShadow
        ? `<ellipse cx="128" cy="${m.chinY - 2}" rx="${hw + 1}" ry="6.5" fill="${skinShadow}" opacity="0.16"/>`
        : '';
      return `<g data-layer="neck"><path d="${d}" fill="${skinBase}"/>${jawShadow}</g>`;
    }

    function renderEars(m: FaceMetrics, skinBase: string, skinShadow: string, size = 'medium', shape = 'oval'): string {
      const scale=size==='small'?.76:size==='large'?1.22:1;
      const rx=(shape==='round'?11:9)*scale,ry=(shape==='round'?11:13.5)*scale;
      const left=RIG.CX-m.earX,right=RIG.CX+m.earX,y=RIG.EAR_Y;
      return `<g data-layer="ears" data-ear-size="${size}" data-ear-shape="${shape}">${[left,right].map((x,i)=>{
        const sign=i===0?-1:1;
        const outer=shape==='pointed'?`<path d="M${x-sign*rx*.3} ${y-ry*.68} Q${x+sign*rx*.65} ${y-ry*1.17} ${x+sign*rx*1.28} ${y-ry*1.18} Q${x+sign*rx*1.15} ${y+ry*.75} ${x} ${y+ry} Q${x-sign*rx} ${y+ry*.6} ${x-sign*rx*.3} ${y-ry*.68}Z" fill="${skinBase}"/>`:`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${skinBase}"/>`;
        return outer+`<ellipse cx="${x-sign*scale}" cy="${y+scale}" rx="${rx*.54}" ry="${ry*.59}" fill="${skinShadow}" opacity=".4"/>`;
      }).join('')}</g>`;
    }

    function renderBlankHeadNeck(faceShape: string, skinBase: string, m: FaceMetrics): string {
      const earL = RIG.CX - m.earX, earR = RIG.CX + m.earX;
      return `<g data-layer="blank-head-neck" opacity="0.96">${renderNeck(m, skinBase, skinBase, false)}<ellipse cx="${earL}" cy="${RIG.EAR_Y}" rx="8.5" ry="12.5" fill="${skinBase}"/><ellipse cx="${earR}" cy="${RIG.EAR_Y}" rx="8.5" ry="12.5" fill="${skinBase}"/><path d="${getFacePath(faceShape)}" fill="${skinBase}"/></g>`;
    }

    function renderPeyot(peyot: string, fill: string, shadow: string, m: FaceMetrics, earSize='medium'): string {
      if (!peyot || peyot === 'none') return '';
      // A peyah grows at the sideburn attachment just above the upper ear, not
      // on the forehead. Taper its root into the hairline, then grow the curl.
      const left=128-m.rx+2,right=128+m.rx-2;
      const rootY=earSize==='small'?111:earSize==='large'?105:108;
      const startY=120;
      const count=peyot==='small'?2:peyot==='medium'?4:6;
      const root=(x:number,sign:number)=>{
        const top=x+sign*2.5;
        return `<path data-peyot-root="tapered" d="M${top} ${rootY} Q${x+sign*2.5} ${rootY+4} ${x+sign*1.8} ${startY} Q${x} ${startY+2} ${x-sign*2.8} ${startY} Q${x-sign*.6} ${rootY+3} ${top} ${rootY}Z" fill="${fill}"/>`;
      };
      const curl=(x:number,sign:number)=>{
        let d=`M${x} ${startY}`;
        for(let i=0;i<count;i++){const y=startY+i*12,amp=5-i*.34;
          d+=` C${x-sign*amp} ${y+2},${x-sign*amp} ${y+8},${x} ${y+8} C${x+sign*(amp*.8)} ${y+8},${x+sign*amp*.6} ${y+2},${x-sign*amp*.22} ${y+3} Q${x-sign*amp*.8} ${y+8},${x+sign*amp*.16} ${y+12}`;}
        return d;
      };
      const strands=curl(left,1)+' '+curl(right,-1);
      return `<g data-layer="peyot" data-fit="temple-roots" data-root-y="${rootY}" fill="none" stroke-linecap="round">${root(left,1)}${root(right,-1)}<path d="${strands}" stroke="${shadow}" stroke-width="5.3"/><path d="${strands}" stroke="${fill}" stroke-width="4"/><path d="${strands}" stroke="#fff" stroke-width=".8" opacity=".18"/></g>`;
    }

    function getUpperHeadPath(m: FaceMetrics): string {
      const outer = Math.max(m.templeX, m.rx, m.earX - 0.5) + 1.5;
      const l = 128 - outer;
      const r = 128 + outer;
      const top = m.crownY - 2;
      const midY = 128;
      return `M${l} ${midY} C${l} 90, ${128 - outer * 0.72} ${top}, 128 ${top} C${128 + outer * 0.72} ${top}, ${r} 90, ${r} ${midY} L${r} ${midY + 2} L${l} ${midY + 2} Z`;
    }

    function renderFadeShell(fadePrefix: string, idTag: string, gradSuffix: string, m: FaceMetrics, topY = 76): string {
      const l=128-m.rx,r=128+m.rx;
      const top=Math.max(m.crownY+1,topY-9);
      const left=`M${l-2} 116 C${l-2} ${top+13},${l+8} ${top-2},116 ${top-5} Q109 ${top+12} ${l+15} 96 Q${l+6} 103 ${l-2} 116Z`;
      const right=`M${r+2} 116 C${r+2} ${top+13},${r-8} ${top-2},140 ${top-5} Q147 ${top+12} ${r-15} 96 Q${r-6} 103 ${r+2} 116Z`;
      return `<g data-fit="face-clip-fade" data-style="${idTag}" clip-path="url(#${fadePrefix}-face-clip)"><path data-fade-temple="left" d="${left}" fill="url(#${fadePrefix}-${gradSuffix}-left)"/><path data-fade-temple="right" d="${right}" fill="url(#${fadePrefix}-${gradSuffix}-right)"/></g>`;
    }

    function renderHairBack(style: string, fill: string, shadow: string, m: FaceMetrics): string {
      const l = 128 - m.rx, r = 128 + m.rx;
      const tf = hairTf(m);
      let inner = '';
      switch (style) {
        case 'messy-medium':
          return `<g data-style="messy-medium-back">
            <path d="M68 118 C64 72, 92 44, 128 44 C164 44, 192 72, 188 118 L194 134 L184 138 L188 156 L176 164 L168 152 L162 162 L94 162 L88 152 L80 164 L68 156 L72 138 L62 134 Z" fill="${fill}"/>
            <path d="M74 138 L86 154 M182 138 L170 154" stroke="${shadow}" stroke-width="2" stroke-linecap="round" opacity="0.28"/>
          </g>`;
        case 'messy-long':
          return `<g data-style="messy-long-back">
            <path d="M64 116 C60 66, 90 40, 128 40 C166 40, 196 66, 192 116 L198 148 L190 156 L196 184 L184 196 L186 212 L168 206 L156 218 L100 218 L88 206 L70 212 L72 196 L60 184 L66 156 L58 148 Z" fill="${fill}"/>
            <path d="M70 154 Q128 170 186 154 L186 206 Q128 218 70 206 Z" fill="${shadow}" opacity="0.24"/>
          </g>`;
        case 'sleek-lob':
          return `<g data-style="sleek-lob-back">
            <path d="M68 118 C66 68, 92 44, 128 44 C164 44, 190 68, 188 118 L192 184 C190 198, 174 204, 152 204 L104 204 C82 204, 66 198, 64 184 Z" fill="${fill}"/>
            <path d="M74 162 Q128 176 182 162 L182 194 Q128 206 74 194 Z" fill="${shadow}" opacity="0.24"/>
          </g>`;
        case 'polished-chignon':
          return `<g data-style="polished-chignon-back">
            <ellipse cx="128" cy="146" rx="26" ry="18" fill="${fill}"/>
            <path d="M106 146 Q128 134 150 146" stroke="${shadow}" stroke-width="2" fill="none" opacity="0.34"/>
            <path d="M110 150 Q128 140 146 150" stroke="rgba(255,255,255,0.22)" stroke-width="1.6" fill="none"/>
          </g>`;
        case 'bob':
          inner = `<path d="M68 112 C67 66, 93 44, 128 44 C163 44, 189 66, 188 112 L188 172 C186 184, 174 189, 156 188 L100 188 C82 189, 70 184, 68 172 Z" fill="${fill}"/>
                   <path d="M74 148 Q128 162 182 148 L182 178 Q128 190 74 178 Z" fill="${shadow}" opacity="0.28"/>`;
          break;
        case 'shoulder-long':
          inner = `<path d="M66 112 C65 65, 92 43, 128 43 C164 43, 191 65, 190 112 L196 196 C196 210, 178 216, 152 214 L104 214 C78 216, 60 210, 60 196 Z" fill="${fill}"/>
                   <path d="M70 162 Q128 176 186 162 L190 202 Q128 214 66 202 Z" fill="${shadow}" opacity="0.26"/>`;
          break;
        case 'long-wavy':
          inner = `<path d="M64 110 C62 64, 91 42, 128 42 C165 42, 194 64, 192 110 C198 136, 200 166, 194 192 C190 208, 196 220, 186 230 C166 235, 90 235, 70 230 C60 220, 66 208, 62 192 C56 166, 58 136, 64 110 Z" fill="${fill}"/>
                   <path d="M68 156 Q98 168 128 158 Q158 168 188 156 L188 220 Q128 232 68 220 Z" fill="${shadow}" opacity="0.22"/>
                   <path d="M84 120 Q78 160 84 214 M172 120 Q178 160 172 214" stroke="rgba(255,255,255,0.16)" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
          break;

        case 'curtain-bangs':
          inner = `<path d="M66 112 C64 65, 92 43, 128 43 C164 43, 192 65, 190 112 L194 194 C194 206, 174 214, 148 212 L108 212 C82 214, 62 206, 62 194 Z" fill="${fill}"/>
                   <path d="M70 156 Q128 172 186 156 L186 202 Q128 212 70 202 Z" fill="${shadow}" opacity="0.24"/>`;
          break;
        case 'shag-layers':
          inner = `<path d="M66 108 C64 64, 92 44, 128 44 C164 44, 192 64, 190 108 L198 158 L186 164 L194 196 L172 192 L166 208 L128 202 L90 208 L84 192 L62 196 L70 164 L58 158 Z" fill="${fill}"/>
                   <path d="M76 132 L68 178 M180 132 L188 178 M104 160 L96 198 M152 160 L160 198" stroke="rgba(255,255,255,0.16)" stroke-width="2" fill="none" stroke-linecap="round"/>`;
          break;
        case 'half-up-half-down':
          inner = `<path d="M65 110 C63 64, 92 43, 128 43 C164 43, 193 64, 191 110 L195 198 C193 212, 172 220, 128 220 C84 220, 63 212, 61 198 Z" fill="${fill}"/>
                   <ellipse cx="128" cy="40" rx="22" ry="18" fill="${fill}"/>
                   <path d="M110 42 Q128 28 146 42" stroke="rgba(255,255,255,0.2)" stroke-width="2.5" fill="none"/>`;
          break;
        case 'french-braid':
          inner = `<path d="M70 104 C70 64, 95 45, 128 45 C161 45, 186 64, 186 104 L182 152 C170 162, 86 162, 74 152 Z" fill="${fill}"/>
                   <g fill="${fill}" stroke="${shadow}" stroke-width="1.6">
                     <path d="M78 106 L86 118 L76 130 L86 144 L76 158 L86 172 L76 186 L86 200 L80 214"/>
                     <ellipse cx="79" cy="116" rx="9" ry="7"/><ellipse cx="77" cy="130" rx="9" ry="7"/>
                     <ellipse cx="79" cy="144" rx="8.5" ry="7"/><ellipse cx="77" cy="158" rx="8.5" ry="7"/>
                     <ellipse cx="79" cy="172" rx="8" ry="7"/><ellipse cx="78" cy="186" rx="7.5" ry="6.5"/>
                     <ellipse cx="79" cy="200" rx="7" ry="6"/><ellipse cx="79" cy="212" rx="6" ry="5"/>
                     <ellipse cx="177" cy="116" rx="9" ry="7"/><ellipse cx="179" cy="130" rx="9" ry="7"/>
                     <ellipse cx="177" cy="144" rx="8.5" ry="7"/><ellipse cx="179" cy="158" rx="8.5" ry="7"/>
                     <ellipse cx="177" cy="172" rx="8" ry="7"/><ellipse cx="178" cy="186" rx="7.5" ry="6.5"/>
                     <ellipse cx="177" cy="200" rx="7" ry="6"/><ellipse cx="177" cy="212" rx="6" ry="5"/>
                   </g>
                   <rect x="73" y="206" width="12" height="5" rx="2.5" fill="#D4A843"/>
                   <rect x="171" y="206" width="12" height="5" rx="2.5" fill="#D4A843"/>`;
          break;
        case 'bun':
          inner = `<circle cx="128" cy="36" r="24" fill="${fill}"/><path d="M112 30 Q128 18 144 30" stroke="rgba(255,255,255,0.22)" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M74 104 C74 66, 97 48, 128 48 C159 48, 182 66, 182 104 L178 146 Q128 156 78 146 Z" fill="${fill}"/>`;
          break;
        case 'man-bun':
          inner = `<g data-style="man-bun-back">
            <ellipse cx="128" cy="40" rx="19" ry="16" fill="${fill}" stroke="${shadow}" stroke-width="1.3"/>
            <path d="M116 35 C122 28, 134 28, 140 35" stroke="rgba(255,255,255,0.26)" stroke-width="2" stroke-linecap="round" fill="none"/>
          </g>`;
          break;
        case 'ponytail': {
          const outer = Math.max(m.templeX, m.rx, m.earX - 0.5) + 1.5;
          const rEdge = 128 + outer;
          return `<g data-style="ponytail-back">
            <path d="M${128 - outer} 118 C${128 - outer} 68, 102 48, 128 48 C154 48, ${rEdge} 68, ${rEdge} 118 L${rEdge} 128 L${128 - outer} 128 Z" fill="${shadow}" opacity="0.22"/>
            <path d="M${rEdge - 4} 102 C${rEdge + 22} 96, ${rEdge + 36} 118, ${rEdge + 28} 146 C${rEdge + 22} 166, ${rEdge + 12} 182, ${rEdge + 16} 200 C${rEdge + 2} 194, ${rEdge - 2} 174, ${rEdge + 4} 152 C${rEdge + 8} 136, ${rEdge + 4} 118, ${rEdge - 8} 112 Z" fill="${fill}"/>
            <path d="M${rEdge + 8} 109 C${rEdge + 24} 122, ${rEdge + 20} 148, ${rEdge + 12} 176" stroke="${shadow}" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.32"/>
            <path d="M${rEdge + 2} 108 C${rEdge + 16} 118, ${rEdge + 14} 140, ${rEdge + 8} 162" stroke="rgba(255,255,255,0.28)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
            <g transform="translate(${rEdge - 2}, 105) rotate(22)">
              <ellipse cx="0" cy="0" rx="8.5" ry="6.2" fill="#E06C88" stroke="#B84B66" stroke-width="1.2"/>
              <ellipse cx="-2" cy="-2" rx="4.2" ry="2.2" fill="#F7B2C4" opacity="0.65"/>
            </g>
          </g>`;
        }
        case 'afro': {
          const curls=[[128,32,22],[105,37,20],[151,37,20],[83,53,19],[173,53,19],[69,73,18],[187,73,18],[68,97,18],[188,97,18],[74,119,17],[182,119,17],[86,137,15],[170,137,15]];
          inner=`<g data-style="afro-back" fill="${fill}"><path d="M75 125 C60 91 77 44 104 35 Q128 20 152 35 C179 44 196 91 181 125 Q171 153 128 153 Q85 153 75 125Z"/>${curls.map(([cx,cy,r])=>`<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}</g>`;
          break;
        }
        case 'braids':
          inner = `<path d="M72 106 C72 64, 96 46, 128 46 C160 46, 184 64, 184 106 L184 168 Q128 180 72 168 Z" fill="${fill}"/>
                   <g fill="${fill}" stroke="${shadow}" stroke-width="1.2">
                     ${[68, 80, 92, 164, 176, 188].map((bx, bi) => {
                       const len = bi === 1 || bi === 4 ? 7 : 6;
                       const sway = bi < 3 ? -1.8 : 1.8;
                       let plait = '';
                       for (let k = 0; k < len; k++) {
                         const cx = bx + (k % 2 === 0 ? -1.4 : 1.4) + sway * (k * 0.22);
                         plait += `<ellipse cx="${cx.toFixed(1)}" cy="${120 + k * 13}" rx="7.6" ry="8.4"/>`;
                       }
                       const endX = bx + sway * ((len - 1) * 0.22);
                       plait += `<rect x="${(endX - 6.2).toFixed(1)}" y="${118 + (len - 1) * 13 + 5}" width="12.4" height="5" rx="2.5" fill="#D4A843" stroke="none"/>`;
                       return plait;
                     }).join('')}
                   </g>`;
          break;
        case 'dreadlocks':
          inner = `<path d="M68 110 C66 64, 95 44, 128 44 C161 44, 190 64, 188 110 C190 148, 186 184, 172 198 Q128 212 84 198 C70 184, 66 148, 68 110 Z" fill="${fill}"/>
                   <g fill="${fill}" stroke="${shadow}" stroke-width="1.3" stroke-linecap="round">
                     <path d="M74 108 C64 134, 58 164, 64 194 C66 202, 76 202, 78 193 C76 166, 80 138, 86 112 Z"/>
                     <path d="M84 114 C76 144, 72 174, 78 206 C80 214, 91 213, 93 203 C92 174, 94 144, 98 116 Z"/>
                     <path d="M95 120 C88 150, 86 178, 92 210 C95 218, 106 216, 107 206 C106 176, 106 148, 108 122 Z"/>
                     <path d="M182 108 C192 134, 198 164, 192 194 C190 202, 180 202, 178 193 C180 166, 176 138, 170 112 Z"/>
                     <path d="M172 114 C180 144, 184 174, 178 206 C176 214, 165 213, 163 203 C164 174, 162 144, 158 116 Z"/>
                     <path d="M161 120 C168 150, 170 178, 164 210 C161 218, 150 216, 149 206 C150 176, 150 148, 148 122 Z"/>
                   </g>
                   <g stroke="rgba(255,255,255,0.16)" stroke-width="2.1" stroke-linecap="round" fill="none">
                     <path d="M74 128 C68 148, 66 168, 70 186"/>
                     <path d="M84 134 C80 156, 78 178, 83 198"/>
                     <path d="M182 128 C188 148, 190 168, 186 186"/>
                     <path d="M172 134 C176 156, 178 178, 173 198"/>
                   </g>
                   <g stroke="${shadow}" stroke-width="1.8" stroke-dasharray="2.5 6" opacity="0.5" fill="none">
                     <path d="M72 130 C66 150, 65 170, 69 190"/>
                     <path d="M86 132 C82 154, 81 178, 85 202"/>
                     <path d="M184 130 C190 150, 191 170, 187 190"/>
                     <path d="M170 132 C174 154, 175 178, 171 202"/>
                   </g>`;
          break;
        case 'sidelocks': {
          const outer = Math.max(m.templeX, m.rx, m.earX - 0.5) + 2;
          const lEdge = 128 - outer, rEdge = 128 + outer;
          return `<g data-style="sidelocks-back">
            <path d="M${lEdge - 1} 106 C${lEdge - 3} 132, ${lEdge - 4} 156, ${lEdge + 4} 174 L${lEdge + 13} 168 C${lEdge + 9} 150, ${lEdge + 10} 126, ${lEdge + 12} 102 Z M${rEdge + 1} 106 C${rEdge + 3} 132, ${rEdge + 4} 156, ${rEdge - 4} 174 L${rEdge - 13} 168 C${rEdge - 9} 150, ${rEdge - 10} 126, ${rEdge - 12} 102 Z" fill="${fill}"/>
          </g>`;
        }
        case 'mullet':
          inner = `<path d="M74 112 C74 72, 98 54, 128 54 C158 54, 182 72, 182 112 L192 196 Q128 208 64 196 Z" fill="${fill}"/>
                   <path d="M74 152 Q128 164 182 152 L188 194 Q128 206 68 194 Z" fill="${shadow}" opacity="0.25"/>`;
          break;
      }
      return inner ? `<g ${tf}>${inner}</g>` : '';
    }

    function renderHairShoulderLocks(style:string,fill:string,shadow:string,highlight:string,m:FaceMetrics):string {
      const lengths:Record<string,number>={'long-wavy':234,'shoulder-long':215,'bob':190,'dreadlocks':225,'braids':228,'mullet':210,'curtain-bangs':215,'shag-layers':219,'sleek-lob':205,'messy-long':219,'french-braid':218};
      const y=lengths[style];if(!y)return '';
      const l=128-m.rx,r=128+m.rx;
      if(['braids','dreadlocks','french-braid'].includes(style)){
        const strand=(x:number,sign:number,i:number)=>`M${x} 119 Q${x+sign*4} 145 ${x+sign*1} 166 T${x+sign*(6+i*2)} ${y-i*7}`;
        return `<g data-layer="hair-foreground-locks">${[0,1,2].map(i=>`<path d="${strand(l-4-i*5,-1,i)}" stroke="${shadow}" stroke-linecap="round" stroke-width="12" fill="none"/><path d="${strand(r+4+i*5,1,i)}" stroke="${shadow}" stroke-linecap="round" stroke-width="12" fill="none"/><path d="${strand(l-4-i*5,-1,i)} ${strand(r+4+i*5,1,i)}" stroke="${fill}" stroke-linecap="round" stroke-width="9.5" fill="none"/>`).join('')}</g>`;
      }
      return `<g data-layer="hair-foreground-locks"><path d="M${l+3} 109 C${l-7} 137,${l+4} 155,${l-3} 173 Q${l-11} ${y-8} ${l-5} ${y} Q${l+18} ${y+1} ${l+17} ${y-22} C${l+8} 154,${l+3} 132,${l+3} 109Z M${r-3} 109 C${r+7} 137,${r-4} 155,${r+3} 173 Q${r+11} ${y-8} ${r+5} ${y} Q${r-18} ${y+1} ${r-17} ${y-22} C${r-8} 154,${r-3} 132,${r-3} 109Z" fill="${fill}"/><path d="M${l+1} 135 Q${l+9} 167 ${l+2} ${y-11} M${r-1} 135 Q${r-9} 167 ${r-2} ${y-11}" stroke="${highlight}" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".32"/></g>`;
    }
    function renderHairFront(style: string, fill: string, highlight: string, shadow: string, hideCrown: boolean, m: FaceMetrics, fadePrefix = 'dxav'): string {
      const l = 128 - m.rx, r = 128 + m.rx;
      if (style === 'none') return '';
      const tf = hairTf(m);
      if (hideCrown) return '';
      let inner = '';
      switch (style) {
        case 'undercut':
          inner=`<g data-style="undercut">${renderFadeShell(fadePrefix,'undercut','fade-low',m,80)}<path d="M${l-2} 88 Q${l+1} 54 104 45 Q140 30 ${r+2} 56 L${r-1} 100 Q${r-6} 89 155 82 Q142 69 117 78 Q102 83 ${l+3} 100 Q${l-2} 96 ${l-2} 88Z" fill="${fill}"/><path d="M103 57 Q132 41 162 60 M108 65 Q134 49 164 69" stroke="${highlight}" stroke-width="3" stroke-linecap="round" fill="none" opacity=".4"/></g>`;break;
        case 'crew-cut':
          inner = `<g data-style="crew-cut">${renderFadeShell(fadePrefix,'crew-cut','fade-low',m,80)}
            <path d="M${l+1} 108 C${l-1} 80,98 58,128 58 C158 58,${r+1} 80,${r-1} 108 Q${r-4} 96 157 85 Q151 78 147 78 L141 80 Q134 75 128 79 Q121 75 114 80 L109 78 Q102 81 99 88 Q${l+4} 96 ${l+1} 108Z" fill="${fill}"/>
            <path d="M106 69 Q117 62 128 63 M134 65 Q146 66 154 74 M111 75 Q119 69 126 71 M137 73 L145 75" stroke="${highlight}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity=".44"/>
          </g>`;break;
        case 'scholarly-swept':
          inner = `<g data-style="scholarly-swept"><path d="M76 114 C75 68,98 46,128 46 C158 46,181 68,180 114 L173 114 C172 95,160 80,144 77 C130 74,114 78,100 84 C88 89,82 99,81 114 Z" fill="${fill}"/><path d="M96 66 C114 56,144 54,164 62" stroke="${highlight}" stroke-width="4" stroke-linecap="round" fill="none" opacity=".35"/><path d="M92 75 C112 65,142 63,166 70" stroke="${shadow}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".4"/></g>`;break;
        case 'wavy-mid':
          inner=`<g data-style="wavy-mid" fill="${fill}"><path d="M77 114 C70 73,89 51,113 47 Q128 40 143 47 C167 49,185 76,179 114 L172 117 C168 90,152 85,145 82 Q138 92 128 84 Q118 77 111 91 Q98 85 96 94 Q83 104 83 117 Z"/><path d="M91 68Q103 53 118 59T144 57T166 69M92 82Q106 67 118 74T141 71T168 84" fill="none" stroke="${highlight}" stroke-width="3.4" stroke-linecap="round" opacity=".32"/></g>`;break;
        case 'mohawk':
          inner=`<g data-style="mohawk">${renderFadeShell(fadePrefix,'mohawk','fade-low',m,82)}
            <path d="M106 81 C105 68,109 56,118 47 C125 40,132 36,141 25 Q144 35 140 43 Q147 38 151 31 C157 48,158 65,151 78 C143 83,136 89,128 90 C119 89,111 85,106 81Z" fill="${fill}"/>
            <path d="M112 74 C114 59,126 51,141 37 M126 77 C131 65,146 57,150 45" stroke="${highlight}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".46"/>
            <path d="M110 79 Q128 84 150 77" stroke="${shadow}" stroke-width="1.4" fill="none" opacity=".42"/>
          </g>`;break;

        case 'mid-fade':
          inner = `<g data-style="mid-fade">
            ${renderFadeShell(fadePrefix, 'mid-fade', 'fade-mid', m, 76)}
            <path d="M${l-2} 102 C${l} 64, 100 52, 128 52 C156 52, ${r} 64, ${r+2} 102 C164 86, 146 81, 128 81 C110 81, 92 86, ${l-2} 102 Z" fill="${fill}"/>
            <path d="M96 67 Q128 58 160 67" stroke="${highlight}" stroke-width="2.2" fill="none" opacity="0.45" stroke-linecap="round"/>
          </g>`;
          break;

        case 'skin-fade-pomp':
          inner = `<g data-style="skin-fade-pomp">
            ${renderFadeShell(fadePrefix, 'skin-fade-pomp', 'fade-low', m, 77)}
            <path d="M${l+3} 91 Q${l+2} 63 96 55 Q106 39 125 43 Q145 46 156 38 Q177 45 ${r-2} 67 L${r-4} 93 Q164 76 146 77 Q124 78 109 70 Q98 78 ${l+3} 91Z" fill="${fill}"/>
            <path d="M96 65 Q104 47 126 51 Q144 54 157 45 M103 69 Q120 59 138 63 Q153 64 166 57 M124 72 Q148 70 164 65" stroke="${highlight}" stroke-width="2.5" fill="none" opacity=".52" stroke-linecap="round"/>
            <path d="M${l+1} 92 Q91 81 102 77 M${r-1} 94 Q168 82 156 77" fill="none" stroke="${shadow}" stroke-width="2" opacity=".4"/>
          </g>`;
          break;
        case 'taper-fade-curls': {
          const curls=[[94,76,10],[103,65,12],[117,59,13],[133,58,14],[148,63,12],[160,74,10],[148,77,10],[122,74,12],[105,80,10]];
          inner = `<g data-style="taper-fade-curls">
            ${renderFadeShell(fadePrefix, 'taper-fade-curls', 'fade-mid', m, 78)}
            <g fill="${fill}">
              <path data-hair-root="continuous" d="M${l+1} 105 C${l-1} 82,98 59,128 59 C158 59,${r+1} 82,${r-1} 105 Q${r-7} 91 157 85 Q148 88 142 82 Q133 86 128 81 Q121 87 114 82 Q103 88 98 85 Q${l+7} 91 ${l+1} 105Z"/>
              ${curls.map(([cx,cy,r])=>`<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}
            </g>
            <path d="M98 74 q3-7 11-5 M115 60 q6-7 14-3 M136 61 q6-6 12-1 M151 74 q4-5 9-2 M119 79 q5-6 11-2" stroke="${highlight}" stroke-width="1.9" fill="none" opacity=".34" stroke-linecap="round"/>
          </g>`;
          break;
        }
        case 'messy-short':
          inner = `<g data-style="messy-short">
            <g data-fit="continuous-crown">
              <path d="M${l-3} 118 C${l-3} 72, 98 52, 128 52 C158 52, ${r+3} 72, ${r+3} 118 L${r-2} 116 C${r-2} 96, 160 85, 148 86 L142 93 L134 83 L125 94 L117 82 L108 93 L99 84 C88 88, ${l+2} 98, ${l+2} 116 Z" fill="${fill}"/>
            </g>
            <path d="M82 90 L88 64 L102 66 L109 47 L120 57 L129 42 L138 55 L150 45 L157 64 L168 62 L174 88 C160 76, 144 70, 128 70 C112 70, 96 76, 82 90 Z" fill="${fill}"/>
            <path d="M100 66 L110 47 M120 64 L129 41 M141 64 L150 45" stroke="${highlight}" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.45"/>
            <path d="M109 74 L104 88 M126 73 L124 89 M143 74 L145 87" stroke="${shadow}" stroke-width="1.5" stroke-linecap="round" opacity="0.32"/>
          </g>`;
          break;
        case 'messy-medium':
          inner = `<g data-style="messy-medium">
            <path d="M72 118 C69 68, 94 44, 128 44 C162 44, 187 68, 184 118 L188 134 L177 128 L173 108 C166 94, 155 86, 144 92 L136 80 L127 96 L118 82 L108 95 L98 86 C88 94, 82 106, 79 128 L68 134 Z" fill="${fill}"/>
            <path d="M86 68 L98 48 L112 56 L124 38 L138 50 L152 40 L164 56 L176 52" fill="${fill}"/>
            <path d="M92 70 Q114 52 132 58 M130 58 Q150 48 168 68" stroke="${highlight}" stroke-width="2.1" stroke-linecap="round" fill="none" opacity="0.44"/>
            <path d="M106 72 L96 92 M126 70 L124 91 M146 72 L156 90" stroke="${shadow}" stroke-width="1.5" stroke-linecap="round" opacity="0.30"/>
          </g>`;
          break;
        case 'messy-long':
          inner = `<g data-style="messy-long">
            <path d="M68 118 C66 66, 93 40, 128 40 C163 40, 190 66, 188 118 L190 156 L178 144 L172 162 L166 130 C164 102, 156 86, 142 82 L134 94 L126 78 L116 96 L106 80 C94 86, 86 102, 84 134 L76 164 L70 144 L62 158 Z" fill="${fill}"/>
            <path d="M94 64 Q118 46 142 52 M128 46 Q154 50 172 72" stroke="${highlight}" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.42"/>
            <path d="M90 100 C86 118, 82 136, 78 156 M168 98 C172 118, 175 136, 178 152" stroke="${shadow}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.30"/>
          </g>`;
          break;
        case 'executive-part':
          inner = `<g data-style="executive-part">
            <path d="M${l} 118 C${l} 68, 98 50, 128 50 C158 50, ${r} 68, ${r} 118 L${r-4} 116 C${r-5} 96, 164 82, 150 84 C132 86, 118 74, 100 78 C92 80, ${l+4} 92, ${l+4} 116 Z" fill="${fill}"/>
            <path d="M98 63 C114 54, 144 54, 158 64" stroke="${highlight}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.36"/>
          </g>`;
          break;

        case 'sleek-lob':
          inner = `<g data-style="sleek-lob">
            <path d="M72 122 C70 68, 94 45, 128 45 C162 45, 186 68, 184 122 L182 178 L174 178 L172 114 C168 94, 154 84, 128 82 C102 84, 88 94, 84 114 L82 178 L74 178 Z" fill="${fill}"/>
            <path d="M128 46 L128 79" stroke="${shadow}" stroke-width="1.5" opacity="0.45"/>
            <path d="M94 64 C112 52, 144 52, 162 64 M84 110 C82 132, 80 154, 78 174 M172 110 C174 132, 176 154, 178 174" stroke="${highlight}" stroke-width="2.0" stroke-linecap="round" fill="none" opacity="0.38"/>
          </g>`;
          break;
        case 'polished-chignon':
          inner = `<g data-style="polished-chignon">
            <path d="M74 120 C72 68, 96 47, 128 47 C160 47, 184 68, 182 120 L176 118 C173 98, 158 84, 128 82 C98 84, 83 98, 80 118 Z" fill="${fill}"/>
            <path d="M94 64 C112 53, 144 53, 162 64 M102 72 C118 64, 138 64, 154 72" stroke="${highlight}" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.40"/>
          </g>`;
          break;


        case 'spiky-crop':
          inner = `<g data-style="spiky-crop">
            ${renderFadeShell(fadePrefix, 'spiky-crop', 'fade-low', m, 78)}
            <g data-clip="face-clip" clip-path="url(#${fadePrefix}-face-clip)">
              <path d="M${l} 116 C${l} 74, 96 56, 128 56 C160 56, ${r} 74, ${r} 116 C167 98, 154 84, 128 82 C102 84, 89 98, ${l} 116 Z" fill="${fill}"/>
              <path d="M${l} 116 C${l+2} 102, ${l+8} 94, ${l+14} 92 C${l+8} 100, ${l+5} 108, ${l+4} 118 Z M${r} 116 C${r-2} 102, ${r-8} 94, ${r-14} 92 C${r-8} 100, ${r-5} 108, ${r-4} 118 Z" fill="${fill}" opacity="0.45"/>
            </g>
            <path d="M90 88 C90 72, 95 58, 102 52 L106 58 L114 44 L121 54 L128 40 L135 54 L142 44 L150 58 L154 52 C161 58, 166 72, 166 88 C156 79, 143 76, 128 76 C113 76, 100 79, 90 88 Z" fill="${fill}"/>
            <path d="M108 66 L114 48 M125 63 L128 44 M142 64 L146 50" stroke="${highlight}" stroke-width="2" fill="none" opacity="0.42" stroke-linecap="round"/>
          </g>`;
          break;
        case 'textured-quiff':
          inner = `<g data-style="textured-quiff">
            ${renderFadeShell(fadePrefix, 'textured-quiff', 'fade-mid', m, 76)}
            <g data-fit="continuous-crown">
              <path d="M${l-3} 116 C${l-3} 74, 98 54, 128 54 C158 54, ${r+3} 74, ${r+3} 116 C164 92, 148 80, 128 79 C108 80, 92 92, ${l-3} 116 Z" fill="${fill}"/>
            </g>
            <path d="M80 94 C78 64, 94 42, 118 35 L127 26 L138 35 L152 29 L161 44 C174 55, 179 72, 175 94 C162 78, 145 72, 128 72 C111 72, 94 78, 80 94 Z" fill="${fill}"/>
            <path d="M98 62 C112 46, 126 38, 134 36 M116 64 C130 48, 144 42, 154 44 M134 66 C146 54, 158 50, 166 56" stroke="${highlight}" stroke-width="2.4" fill="none" opacity="0.46" stroke-linecap="round"/>
          </g>`;
          break;
        case 'curtain-bangs':
          inner = `<g>
            <path d="M74 114 C72 68, 94 46, 128 46 C162 46, 184 68, 182 114 C174 90, 152 74, 128 66 C104 74, 82 90, 74 114 Z" fill="${fill}"/>
            <path d="M128 48 C118 68, 96 90, 78 134 C88 122, 108 98, 128 68 C148 98, 168 122, 178 134 C160 90, 138 68, 128 48 Z" fill="${fill}"/>
            <line x1="128" y1="46" x2="128" y2="70" stroke="${shadow}" stroke-width="1.6" opacity="0.5"/>
          </g>`;
          break;
        case 'shag-layers':
          inner = `<g>
            <path d="M72 112 C68 68, 92 44, 128 44 C164 44, 188 68, 184 112 L176 92 L162 104 L152 80 L136 94 L126 76 L112 94 L98 80 L84 102 Z" fill="${fill}"/>
            <path d="M90 68 Q128 54 166 68" stroke="${highlight}" stroke-width="2" fill="none" opacity="0.42" stroke-linecap="round"/>
          </g>`;
          break;
        case 'half-up-half-down':
          inner = `<g>
            <path d="M74 108 C72 66, 95 46, 128 46 C161 46, 184 66, 182 108 C166 84, 148 76, 128 76 C108 76, 90 84, 74 108 Z" fill="${fill}"/>
            <path d="M92 66 Q128 50 164 66" stroke="${highlight}" stroke-width="2" fill="none" opacity="0.42" stroke-linecap="round"/>
            <line x1="128" y1="46" x2="128" y2="74" stroke="${shadow}" stroke-width="1.5" opacity="0.4"/>
          </g>`;
          break;
        case 'man-bun':
          inner = `<g data-style="man-bun">
            <path d="M${l-2} 122 C${l-2} 66, 94 46, 128 46 C162 46, ${r+2} 66, ${r+2} 122 L${r-3} 120 C${r-4} 96, 162 76, 144 74 C136 73, 132 80, 128 84 C124 80, 120 73, 112 74 C94 76, ${l+4} 96, ${l+3} 120 Z" fill="${fill}"/>
            <path d="M102 60 C116 52, 140 52, 154 60" stroke="${highlight}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.32"/>
          </g>`;
          break;
        case 'widows-peak-crop':
          inner = `<g data-style="widows-peak-crop">
            <path d="M${l} 118 C${l} 68, 96 50, 128 50 C160 50, ${r} 68, ${r} 118 L${r-4} 116 C${r-5} 94, 160 76, 144 74 C136 74, 132 80, 128 84 C124 80, 120 74, 112 74 C96 76, ${l+5} 94, ${l+4} 116 Z" fill="${fill}"/>
            <path d="M100 62 C116 54, 140 54, 156 62" stroke="${highlight}" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.32"/>
          </g>`;
          break;
        case 'side-swept-crop':
          inner = `<g data-style="side-swept-crop">
            <path d="M${l-2} 122 C${l-2} 72, 92 52, 128 48 C158 48, ${r+2} 66, ${r+2} 122 L${r-3} 120 C${r-4} 98, 162 82, 146 78 C128 73, 106 76, 92 84 C86 89, ${l+4} 99, ${l+3} 120 Z" fill="${fill}"/>
            <path d="M102 58 C118 50, 142 50, 158 59" stroke="${highlight}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.35"/>
          </g>`;
          break;
        case 'curly-undercut':
          inner = `<g data-style="curly-undercut">
            ${renderFadeShell(fadePrefix, 'curly-undercut', 'fade-low', m, 78)}
            <path d="M${l-2} 120 C${l-4} 78, 88 54, 98 52 C104 44, 118 44, 124 48 C134 42, 148 44, 154 52 C164 54, ${r+4} 78, ${r+2} 120 L${r-3} 118 C${r-4} 96, 160 80, 128 79 C96 80, ${l+4} 96, ${l+3} 118 Z" fill="${fill}"/>
            <path d="M98 58 C108 52, 120 52, 128 56 C138 52, 150 54, 158 62" stroke="${highlight}" stroke-width="2.2" stroke-linecap="round" fill="none" opacity="0.36"/>
          </g>`;
          break;
        case 'diagonal-fringe':
          inner = `<g data-style="diagonal-fringe">
            <path d="M${l} 118 C${l} 68, 94 46, 126 46 C144 46, 152 54, 154 62 C158 54, 166 56, 169 68 C${r} 80, ${r} 98, ${r} 118 L${r-4} 116 C${r-5} 98, 162 84, 150 76 C136 86, 116 94, ${l+4} 100 L${l+3} 116 Z" fill="${fill}"/>
            <path d="M94 60 C112 50, 134 50, 148 58" stroke="${highlight}" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.34"/>
          </g>`;
          break;
        case 'wavy-quiff':
          inner = `<g data-style="wavy-quiff">
            <path d="M${l-2} 122 C${l-2} 66, 100 40, 132 40 C150 40, 160 46, 169 52 C173 66, ${r+2} 92, ${r+2} 122 L${r-3} 120 C${r-4} 98, 162 82, 142 78 C122 76, 102 82, ${l+4} 98 L${l+3} 120 Z" fill="${fill}"/>
            <path d="M100 55 C118 45, 142 47, 159 57" stroke="${highlight}" stroke-width="2.5" stroke-linecap="round" fill="none" opacity="0.38"/>
          </g>`;
          break;
        case 'squared-pomp':
          inner = `<g data-style="squared-pomp">
            <path d="M${l-2} 122 C${l-2} 72, 86 46, 98 42 L158 42 C170 46, ${r+2} 72, ${r+2} 122 L${r-3} 120 C${r-4} 96, 160 80, 144 76 C136 75, 132 82, 128 86 C124 82, 120 75, 112 76 C96 80, ${l+4} 96, ${l+3} 120 Z" fill="${fill}"/>
            <path d="M98 50 C116 47, 140 47, 158 50" stroke="${highlight}" stroke-width="2.6" stroke-linecap="round" fill="none" opacity="0.38"/>
          </g>`;
          break;
        case 'forward-fringe':
          inner = `<g data-style="forward-fringe">
            <path d="M${l-2} 122 C${l-2} 66, 94 42, 128 42 C162 42, ${r+2} 66, ${r+2} 122 L${r-3} 120 C${r-4} 100, 166 88, 158 86 L152 95 L144 83 L134 96 L125 82 L115 95 L106 83 L96 93 C${l+6} 91, ${l+4} 100, ${l+3} 120 Z" fill="${fill}"/>
            <path d="M100 58 C116 49, 140 49, 156 58" stroke="${highlight}" stroke-width="2.5" stroke-linecap="round" fill="none" opacity="0.36"/>
          </g>`;
          break;
        case 'french-braid':
          inner = `<g>
            <path d="M74 108 C74 64, 96 46, 128 46 C160 46, 182 64, 182 108 C166 84, 148 74, 128 72 C108 74, 90 84, 74 108 Z" fill="${fill}"/>
            <path d="M128 46 L128 72" stroke="${shadow}" stroke-width="1.8" opacity="0.5"/>
            <path d="M92 66 Q110 56 126 62 M164 66 Q146 56 130 62" stroke="${highlight}" stroke-width="2" fill="none" opacity="0.45" stroke-linecap="round"/>
          </g>`;
          break;
        case 'buzz':
          inner = `<g data-style="buzz"><path d="M${l-4} 118 C${l-3} 70, 99 56, 128 56 C157 56, ${r+3} 70, ${r+4} 118 L${r-1} 118 C${r-2} 99, 154 86, 128 86 C102 86, ${l+2} 99, ${l+1} 118 Z" fill="${fill}" opacity="0.72"/><g fill="${shadow}" opacity="0.28"><circle cx="104" cy="70" r="1.2"/><circle cx="116" cy="66" r="1.1"/><circle cx="128" cy="65" r="1.2"/><circle cx="140" cy="66" r="1.1"/><circle cx="152" cy="70" r="1.2"/><circle cx="96" cy="80" r="1.1"/><circle cx="110" cy="76" r="1.1"/><circle cx="124" cy="75" r="1.1"/><circle cx="138" cy="75" r="1.1"/><circle cx="150" cy="77" r="1.1"/><circle cx="160" cy="82" r="1.1"/></g></g>`;
          break;
        case 'slicked-back':
          inner = `<g data-style="slicked-back"><path d="M${l-3} 120 C${l-4} 66, 98 46, 128 46 C158 46, ${r+4} 66, ${r+3} 120 C168 92, 152 78, 128 74 C104 78, 88 92, ${l-3} 120 Z" fill="${fill}"/><path d="M102 68 L112 52 M118 66 L124 49 M134 66 L138 49 M150 68 L156 54" stroke="${highlight}" stroke-width="2.2" stroke-linecap="round" opacity="0.45"/></g>`;
          break;
        case 'pixie':
          inner = `<g data-style="pixie">
            <path d="M${l} 118 C${l-1} 68, 96 49, 128 49 C160 49, ${r+1} 68, ${r} 118 L${r-3} 116 C${r-4} 96, 156 84, 136 86 C126 87, 118 81, 108 88 C98 85, ${l+5} 96, ${l+3} 116 Z" fill="${fill}"/>
            <path d="M98 63 C116 53, 144 54, 160 66" stroke="${highlight}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.36"/>
          </g>`;
          break;

        case 'crop':
          inner = `<g data-style="crop"><path d="M${l-4} 118 C${l-4} 66, 97 48, 128 48 C159 48, ${r+4} 66, ${r+4} 118 L${r-1} 118 C${r-2} 102, 160 88, 149 91 L141 84 L132 94 L123 83 L113 94 L104 85 L95 92 C86 90, ${l+2} 102, ${l+1} 118 Z" fill="${fill}"/><path d="M98 63 C113 54, 141 54, 156 63" stroke="${highlight}" stroke-width="4.5" stroke-linecap="round" fill="none" opacity="0.34"/><path d="M108 74 L104 88 M124 72 L122 86 M140 73 L142 87" stroke="${shadow}" stroke-width="1.6" stroke-linecap="round" opacity="0.32"/></g>`;
          break;
        case 'side-part':
          inner = `<g data-style="side-part">
            <path d="M${l} 118 C${l} 68, 96 49, 128 49 C160 49, ${r} 68, ${r} 118 L${r-4} 116 C${r-4} 96, 164 82, 148 86 C132 90, 118 76, 98 84 C90 88, ${l+4} 98, ${l+4} 116 Z" fill="${fill}"/>
            <path d="M94 64 C112 54, 144 54, 162 68" stroke="${highlight}" stroke-width="3.2" stroke-linecap="round" fill="none" opacity="0.36"/>
          </g>`;
          break;

        case 'sidelocks':
          inner=`<g data-style="sidelocks-front"><path d="M88 122 C82 84 94 49 128 49 C162 49 174 84 168 122 L164 121 C164 93 152 83 128 82 C104 83 92 93 92 121Z" fill="${fill}"/><path d="M98 65 Q128 49 158 65" stroke="${highlight}" opacity=".28" stroke-width="3" stroke-linecap="round" fill="none"/></g>`;break;
        case 'curly-short': {
          // Hairline ends sit on the temple rather than hanging outside the face.
          // Individual curls overlap a continuous root cap, without pointed side fins.
          const curls=[[96,76,10],[108,63,12],[128,58,13],[148,63,12],[160,76,10],[91,89,9],[165,89,9]];
          inner=`<g data-style="curly-short" fill="${fill}"><path d="M89 111 C84 88 91 64 108 56 Q128 45 148 56 C165 64 172 88 167 111 Q164 94 149 88 Q128 78 107 88 Q92 94 89 111Z"/>${curls.map(([cx,cy,r])=>`<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join('')}<path d="M98 81q5-7 12-3M138 76q8-6 13 2" stroke="${highlight}" stroke-width="2.4" stroke-linecap="round" opacity=".32" fill="none"/></g>`;
          break;
        }
        case 'afro': inner = `<g data-style="afro-front" fill="${fill}"><path d="M88 111 C84 72 101 53 128 53 C155 53 172 72 168 111 Q165 96 151 90 Q128 82 105 90 Q91 96 88 111 Z"/><path d="M99 79q6-9 14-2M121 68q8-8 15-2M145 77q8-6 13 2" stroke="${highlight}" stroke-width="3" stroke-linecap="round" opacity=".22" fill="none"/></g>`; break;
        case 'bob': inner = `<g data-style="bob"><path d="M74 122 C73 72, 95 48, 128 48 C161 48, 183 72, 182 122 L175 120 C172 100, 160 88, 149 85 L143 92 L135 84 L127 92 L119 84 L111 91 L103 85 C91 90, 81 102, 79 120 Z" fill="${fill}"/><path d="M90 65 C112 54, 146 55, 164 66" stroke="${highlight}" stroke-width="4.5" stroke-linecap="round" fill="none" opacity="0.30"/><path d="M107 72 L105 87 M121 71 L120 88 M136 71 L136 88 M150 73 L151 87" stroke="${shadow}" stroke-width="1.25" stroke-linecap="round" opacity="0.30"/><path d="M114 72 L113 85 M128 71 L128 86 M143 72 L143 85" stroke="${highlight}" stroke-width="1.35" stroke-linecap="round" opacity="0.36"/></g>`; break;
        case 'bun': inner = `<g data-style=\"bun\"><path d=\"M${l-3} 120 C${l-4} 68, 97 50, 128 50 C159 50, ${r+4} 68, ${r+3} 120 C170 94, 154 83, 128 83 C102 83, 86 94, ${l-3} 120 Z\" fill=\"${fill}\"/><path d=\"M98 64 C114 56, 142 56, 158 64\" stroke=\"${highlight}\" stroke-width=\"4\" stroke-linecap=\"round\" fill=\"none\" opacity=\"0.28\"/></g>`; break;
        case 'braids': inner = `<g><path d="M77 112 C76 69, 98 49, 128 49 C158 49, 180 69, 179 112 C171 93, 156 83, 128 82 C100 83, 85 93, 77 112 Z" fill="${fill}"/><path d="M128 50 L128 83" stroke="${shadow}" stroke-width="2" opacity="0.45"/></g>`; break;
        case 'dreadlocks': inner = `<g fill="${fill}"><path d="M77 112 C76 68, 98 48, 128 48 C158 48, 180 68, 179 112 C170 92, 154 83, 128 83 C102 83, 86 92, 77 112 Z"/><path d="M96 58 L91 88 M112 52 L110 83 M128 50 L128 83 M144 52 L146 83 M160 58 L165 88" stroke="${shadow}" stroke-width="2.2" stroke-linecap="round" opacity="0.42"/></g>`; break;
        case 'ponytail': {
          const outer = Math.max(m.templeX, m.rx, m.earX - 0.5) + 2;
          const lE = 128 - outer, rE = 128 + outer;
          inner = `<g data-style="ponytail-front">
            <path d="M${lE} 122 C${lE - 1} 70, 96 48, 128 48 C160 48, ${rE + 1} 70, ${rE} 122 L${rE - 4} 120 C${rE - 5} 99, 156 85, 134 83 L129 90 L122 83 L114 91 L106 84 C94 91, ${lE + 5} 101, ${lE + 4} 120 Z" fill="${fill}"/>
            <path d="M106 72 C104 79, 102 84, 99 89 M119 71 C118 78, 117 83, 115 89 M133 72 C133 78, 132 83, 130 88 M146 74 C147 79, 147 83, 148 87" stroke="${shadow}" stroke-width="1.25" stroke-linecap="round" fill="none" opacity="0.32"/>
            <path d="M111 72 C110 78, 108 82, 107 86 M125 71 C124 77, 123 81, 122 85 M139 72 C139 77, 139 81, 139 84" stroke="${highlight}" stroke-width="1.35" stroke-linecap="round" fill="none" opacity="0.38"/>
            <path d="M98 63 C114 53, 144 54, 160 64" stroke="${highlight}" stroke-width="4.2" stroke-linecap="round" fill="none" opacity="0.34"/>
            <path d="M112 50 C104 60, 96 72, ${lE + 8} 88" stroke="${shadow}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.28"/>
          </g>`;
          break;
        }
        default: inner = `<g><path d="M75 118 C74 71, 96 48, 128 48 C160 48, 182 71, 181 118 C175 97, 161 84, 136 82 C117 81, 97 89, 82 108 Z" fill="${fill}"/><path d="M94 65 C110 54, 142 53, 160 64" stroke="${highlight}" stroke-width="4.5" stroke-linecap="round" fill="none" opacity="0.28"/></g>`; break;
      }
      const needsFaceClip = ['buzz','crop','side-part','slicked-back','mid-fade','skin-fade-pomp','taper-fade-curls'].includes(style);
      if (needsFaceClip && inner) {
        // Keep tall volume above crown unclipped on pomp/taper-fade-curls while clipping scalp edges flush
        if (style === 'skin-fade-pomp' || style === 'taper-fade-curls') return inner;
        return `<g data-clip="face-clip" clip-path="url(#${fadePrefix}-face-clip)">${inner}</g>`;
      }
      return tf ? `<g ${tf}>${inner}</g>` : inner;
    }

    function renderBeardBase(style: string, base: string, m: FaceMetrics): string {
      if (!style || style === 'none') return '';
      const l = 128 - m.rx, r = 128 + m.rx;
      const gId = `bd-fade-${style}`;
      const earTop = 109;
      const sbW = 7.5;
      switch (style) {
        case 'five-oclock-shadow':
          return `<g data-layer="five-oclock-shadow"><defs><linearGradient id="${gId}-5o" x1="0" y1="134" x2="0" y2="184" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="${base}" stop-opacity="0"/><stop offset="40%" stop-color="${base}" stop-opacity="0.11"/><stop offset="80%" stop-color="${base}" stop-opacity="0.18"/><stop offset="100%" stop-color="${base}" stop-opacity="0.21"/></linearGradient></defs><path d="M${l+2} 135 C${l+5} 169, 106 185, 128 185 C150 185, ${r-5} 169, ${r-2} 135 C162 150, 146 157, 128 157 C110 157, 94 150, ${l+2} 135 Z" fill="url(#${gId}-5o)"/><path d="M107 146 C114 140, 142 140, 149 146 L149 152 C142 149, 114 149, 107 152 Z" fill="${base}" opacity="0.13"/></g>`;
        case 'stubble':
          return `<path d="M${l+3} 142 C${l+7} 169, 108 184, 128 184 C148 184, ${r-7} 169, ${r-3} 142 C161 156, 145 162, 128 162 C111 162, 95 156, ${l+3} 142 Z" fill="${base}" opacity="0.34"/>`;
        case 'goatee':
          return `<path d="M111 157 C113 173, 120 184, 128 184 C136 184, 143 173, 145 157 C139 162, 117 162, 111 157 Z" fill="${base}"/>`;
        case 'sideburns':
          return `<g data-beard="sideburns" fill="${base}"><path d="M${l+1} ${earTop} C${l+4} ${earTop+2}, ${l+sbW} ${earTop+6}, ${l+sbW-1} 138 C${l+sbW-2} 145, ${l+3} 147, ${l+1} 141 Z M${r-1} ${earTop} C${r-4} ${earTop+2}, ${r-sbW} ${earTop+6}, ${r-sbW+1} 138 C${r-sbW+2} 145, ${r-3} 147, ${r-1} 141 Z" opacity="0.92"/></g>`;
        case 'full-beard':
          return `<g data-beard="full-beard">
            <path d="M${l+1} ${earTop} C${l+4} ${earTop+2}, ${l+sbW} ${earTop+8}, ${l+sbW+1} 126 C${l+10} 152, 111 160, 128 160 C145 160, ${r-10} 152, ${r-sbW-1} 126 C${r-sbW} ${earTop+8}, ${r-4} ${earTop+2}, ${r-1} ${earTop} C${r+1} 150, 156 194, 128 194 C100 194, ${l-1} 150, ${l+1} ${earTop} Z" fill="${base}"/>
            <path d="M104 166 C108 176, 114 184, 120 188 M128 164 L128 190 M152 166 C148 176, 142 184, 136 188" stroke="rgba(255,255,255,0.16)" stroke-width="1.5" stroke-linecap="round" fill="none"/>
          </g>`;
        case 'lumberjack-beard':
          return `<g data-beard="lumberjack-beard">
            <path d="M${l+1} ${earTop} C${l+4} ${earTop+2}, ${l+sbW} ${earTop+8}, ${l+sbW+1} 126 C${l+10} 150, 112 158, 128 158 C144 158, ${r-10} 150, ${r-sbW-1} 126 C${r-sbW} ${earTop+8}, ${r-4} ${earTop+2}, ${r-1} ${earTop} C${r+4} 154, ${r+2} 184, 166 198 L156 194 L148 206 L138 200 L128 210 L118 200 L108 206 L100 194 L90 198 C${l-2} 184, ${l-4} 154, ${l+1} ${earTop} Z" fill="${base}"/>
            <path d="M98 164 C102 180, 108 192, 114 198 M116 164 L118 198 M128 162 L128 204 M140 164 L138 198 M158 164 C154 180, 148 192, 142 198" stroke="rgba(255,255,255,0.18)" stroke-width="1.6" stroke-linecap="round" fill="none"/>
          </g>`;
        case 'boxed-beard':
          return `<g data-beard="boxed-beard">
            <path d="M${l+1} ${earTop} C${l+4} ${earTop+2}, ${l+sbW} ${earTop+8}, ${l+sbW+1} 128 C${l+10} 152, 112 160, 128 160 C144 160, ${r-10} 152, ${r-sbW-1} 128 C${r-sbW} ${earTop+8}, ${r-4} ${earTop+2}, ${r-1} ${earTop} C${r} 148, 166 176, 152 186 L128 199 L104 186 C90 176, ${l} 148, ${l+1} ${earTop} Z" fill="${base}"/>
            <path d="M108 168 L120 186 M128 164 L128 194 M148 168 L136 186" stroke="rgba(255,255,255,0.18)" stroke-width="1.5" stroke-linecap="round" fill="none"/>
          </g>`;
        case 'van-dyke':
          return `<g data-beard="van-dyke">
            <path d="M111 167 C117 164, 139 164, 145 167 C144 181, 137 191, 128 194 C119 191, 112 181, 111 167 Z" fill="${base}"/>
            <path d="M120 174 C122 180, 124 186, 126 190 M136 174 C134 180, 132 186, 130 190" stroke="rgba(255,255,255,0.18)" stroke-width="1.2" stroke-linecap="round" fill="none"/>
          </g>`;
        case 'connected-beard':
          return `<g data-beard="connected-beard" fill="${base}"><path d="M${l+1} ${earTop} C${l+5} ${earTop+2}, ${l+sbW+1} ${earTop+8}, ${l+sbW+2} 128 C${l+11} 150, 112 162, 128 162 C144 162, ${r-11} 150, ${r-sbW-2} 128 C${r-sbW-1} ${earTop+8}, ${r-5} ${earTop+2}, ${r-1} ${earTop} C${r+1} 148, 156 190, 128 190 C100 190, ${l-1} 148, ${l+1} ${earTop} Z"/></g>`;
        case 'long-beard':
          return `<g data-beard="long-beard" fill="${base}"><path d="M${l+1} ${earTop} C${l+4} ${earTop+2}, ${l+sbW} ${earTop+8}, ${l+sbW+1} 128 C${l+10} 154, 112 162, 128 162 C144 162, ${r-10} 154, ${r-sbW-1} 128 C${r-sbW} ${earTop+8}, ${r-4} ${earTop+2}, ${r-1} ${earTop} C${r+1} 156, ${r-4} 196, 128 214 C${l+4} 196, ${l-1} 156, ${l+1} ${earTop} Z"/></g>`;
        case 'scholar-beard':
          return `<g data-beard="scholar-beard" fill="${base}"><path d="M${l+1} ${earTop} C${l+4} ${earTop+2}, ${l+sbW} ${earTop+8}, ${l+sbW+1} 128 C${l+10} 152, 111 160, 128 160 C145 160, ${r-10} 152, ${r-sbW-1} 128 C${r-sbW} ${earTop+8}, ${r-4} ${earTop+2}, ${r-1} ${earTop} C${r+1} 158, 152 194, 128 202 C104 194, ${l-1} 158, ${l+1} ${earTop} Z"/></g>`;
        default:
          return '';
      }
    }

    function renderMustacheLayer(style: string, base: string, m: FaceMetrics): string {
      const jx = m.jawScale.toFixed(3);
      const tf = jx === '1.000' ? '' : `transform="translate(128 152) scale(${jx} 1) translate(-128 -152)"`;
      let inner = '';
      switch (style) {
        case 'stubble': return `<path d="M108 148 C114 142, 142 142, 148 148 L147 153 C140 150, 116 150, 109 153 Z" fill="${base}" opacity="0.34" />`;
        case 'pencil-mustache': return `<path d="M110 147 Q120 142 128 146 Q136 142 146 147" stroke="${base}" stroke-width="2.8" fill="none" stroke-linecap="round" />`;
        case 'chevron-mustache': return `<g><path d="M104 150 C108 139, 122 140, 128 144 C134 140, 148 139, 152 150 L144 152 C138 148, 132 148, 128 149 C124 148, 118 148, 112 152 Z" fill="${base}" /><path d="M112 145 Q120 142 126 146 M144 145 Q136 142 130 146" stroke="rgba(255,255,255,0.22)" stroke-width="1.2" stroke-linecap="round" fill="none"/></g>`;
        case 'parted-mustache': return `<g><path d="M104 151 C107 141, 118 140, 126 144 L126 149 C120 147, 112 149, 104 151 Z M152 151 C149 141, 138 140, 130 144 L130 149 C136 147, 144 149, 152 151 Z" fill="${base}" /><path d="M112 145 Q118 143 123 145 M144 145 Q138 143 133 145" stroke="rgba(255,255,255,0.22)" stroke-width="1.1" stroke-linecap="round" fill="none"/></g>`;
        case 'walrus-mustache': return `<g><path d="M98 156 C100 140, 118 138, 128 144 C138 138, 156 140, 158 156 L149 160 C142 153, 134 151, 128 152 C122 151, 114 153, 107 160 Z" fill="${base}" /><path d="M106 148 L108 156 M116 145 L117 153 M128 146 L128 151 M140 145 L139 153 M150 148 L148 156" stroke="rgba(255,255,255,0.20)" stroke-width="1.2" stroke-linecap="round"/></g>`;
        case 'handlebar': return `<g><path d="M108 147 C114 140, 124 141, 128 145 C132 141, 142 140, 148 147 C153 149, 157 145, 158 140 C160 146, 154 154, 145 151 C138 148, 132 149, 128 150 C124 149, 118 148, 111 151 C102 154, 96 146, 98 140 C99 145, 103 149, 108 147 Z" fill="${base}" /><path d="M112 145 Q120 143 126 146 M144 145 Q136 143 130 146" stroke="rgba(255,255,255,0.24)" stroke-width="1.1" stroke-linecap="round" fill="none"/></g>`;
        case 'horseshoe': return `<path d="M106 147 C114 140, 142 140, 150 147 L152 174 L144 174 L143 151 C136 148, 120 148, 113 151 L112 174 L104 174 Z" fill="${base}" />`;
        case 'connected-beard':
        case 'long-beard': return `<path d="M100 148 C108 140, 122 140, 128 144 C134 140, 148 140, 156 148 C162 154, 165 164, 162 172 L152 164 C147 154, 138 148, 128 150 C118 148, 109 154, 104 164 L94 172 C91 164, 94 154, 100 148 Z" fill="${base}" />`;
        case 'mustache': inner = `<path d="M107 148 C113 141, 124 142, 128 146 C132 142, 143 141, 149 148 C144 152, 135 150.5, 128 148.5 C121 150.5, 112 152, 107 148 Z" fill="${base}"/>`; break;
        case 'goatee': inner = `<path d="M107 149 C112 141, 124 142, 128 146 C132 142, 144 141, 149 149 C150 154, 148 160, 144 162 L141 158 C142 153, 136 149.5, 128 148.5 C120 149.5, 114 153, 115 158 L112 162 C108 160, 106 154, 107 149 Z" fill="${base}"/>`; break;
        case 'short-beard':
        case 'full-beard':
        case 'scholar-beard':
          inner = `<path d="M89 144 C95 144, 101 146, 106 146 C113 141, 124 142, 128 146 C132 142, 143 141, 150 146 C155 146, 161 144, 167 144 L166 157 C159 158, 152 156, 146 152 C141 149.5, 134 149, 128 148.5 C122 149, 115 149.5, 110 152 C104 156, 97 158, 90 157 Z" fill="${base}"/>`;
          break;
        default: return '';
      }
      return tf ? `<g ${tf}>${inner}</g>` : inner;
    }

    function renderMouthSurround(facialHair: string, skinBase: string): string {
      if (facialHair === 'none' || facialHair === 'mustache') return '';
      return `<ellipse cx="128" cy="155" rx="17" ry="9.5" fill="${skinBase}" opacity="0.92"/>`;
    }

    function renderFacialHair(style: string, base: string, _shadow: string, m: FaceMetrics): string {
      return `${renderBeardBase(style, base, m)}${renderMustacheLayer(style, base, m)}`;
    }

    function renderEyes(style: string, eyeColor: string, spacing="normal"): string {
      const delta=spacing==="close"?-5:spacing==="wide"?0:-2.5;
      const lx = RIG.EYE_LX-delta, rx = RIG.EYE_RX+delta, y = RIG.EYE_Y;
      switch (style) {
        case 'warm-smile': return `<g stroke="#242933" stroke-width="3" stroke-linecap="round" fill="none"><path d="M${lx-8} ${y+2} C${lx-4} ${y-6}, ${lx+4} ${y-6}, ${lx+8} ${y+2}"/><path d="M${rx-8} ${y+2} C${rx-4} ${y-6}, ${rx+4} ${y-6}, ${rx+8} ${y+2}"/></g>`;
        case 'lash-almond': return `<g data-eye="lash-almond">
          <path d="M${lx-9} ${y} C${lx-4} ${y-6.2}, ${lx+5} ${y-6.2}, ${lx+9} ${y} C${lx+5} ${y+5.4}, ${lx-4} ${y+5.4}, ${lx-9} ${y} Z" fill="#FFFFFF"/>
          <circle cx="${lx}" cy="${y}" r="4.4" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="2.0" fill="#14181F"/><circle cx="${lx-1.5}" cy="${y-1.5}" r="1.4" fill="#FFFFFF"/>
          <path d="M${lx-12.5} ${y-3.5} L${lx-9} ${y-0.5} C${lx-4} ${y-7}, ${lx+5} ${y-7}, ${lx+9.5} ${y-0.8}" stroke="#14181F" stroke-width="2.4" stroke-linecap="round" fill="none"/>
          <path d="M${lx-7.5} ${y-3.2} L${lx-11} ${y-6.5} M${lx-3.5} ${y-5.8} L${lx-5} ${y-9.2}" stroke="#14181F" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M${rx-9} ${y} C${rx-5} ${y-6.2}, ${rx+4} ${y-6.2}, ${rx+9} ${y} C${rx+4} ${y+5.4}, ${rx-5} ${y+5.4}, ${rx-9} ${y} Z" fill="#FFFFFF"/>
          <circle cx="${rx}" cy="${y}" r="4.4" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="2.0" fill="#14181F"/><circle cx="${rx-1.5}" cy="${y-1.5}" r="1.4" fill="#FFFFFF"/>
          <path d="M${rx-9.5} ${y-0.8} C${rx-5} ${y-7}, ${rx+4} ${y-7}, ${rx+9} ${y-0.5} L${rx+12.5} ${y-3.5}" stroke="#14181F" stroke-width="2.4" stroke-linecap="round" fill="none"/>
          <path d="M${rx+7.5} ${y-3.2} L${rx+11} ${y-6.5} M${rx+3.5} ${y-5.8} L${rx+5} ${y-9.2}" stroke="#14181F" stroke-width="1.5" stroke-linecap="round"/>
        </g>`;
        case 'doe-lashes': return `<g data-eye="doe-lashes">
          <ellipse cx="${lx}" cy="${y}" rx="8.2" ry="8.8" fill="#FFFFFF"/>
          <circle cx="${lx}" cy="${y+0.5}" r="5.6" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.5}" r="2.7" fill="#111827"/>
          <circle cx="${lx-2.1}" cy="${y-2.1}" r="1.9" fill="#FFFFFF"/><circle cx="${lx+2.0}" cy="${y+2.2}" r="0.95" fill="#FFFFFF" opacity="0.9"/>
          <path d="M${lx-8.8} ${y-1.6} C${lx-4.8} ${y-9.4}, ${lx+4.8} ${y-9.4}, ${lx+8.6} ${y-1.8}" stroke="#14181F" stroke-width="2.5" stroke-linecap="round" fill="none"/>
          <path d="M${lx-8.2} ${y-2.8} L${lx-12.5} ${y-5.2} M${lx-5.8} ${y-6.8} L${lx-8.8} ${y-10.2} M${lx-1.8} ${y-8.6} L${lx-2.6} ${y-11.8}" stroke="#14181F" stroke-width="1.6" stroke-linecap="round"/>
          <ellipse cx="${rx}" cy="${y}" rx="8.2" ry="8.8" fill="#FFFFFF"/>
          <circle cx="${rx}" cy="${y+0.5}" r="5.6" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+0.5}" r="2.7" fill="#111827"/>
          <circle cx="${rx-2.1}" cy="${y-2.1}" r="1.9" fill="#FFFFFF"/><circle cx="${rx+2.0}" cy="${y+2.2}" r="0.95" fill="#FFFFFF" opacity="0.9"/>
          <path d="M${rx-8.6} ${y-1.8} C${rx-4.8} ${y-9.4}, ${rx+4.8} ${y-9.4}, ${rx+8.8} ${y-1.6}" stroke="#14181F" stroke-width="2.5" stroke-linecap="round" fill="none"/>
          <path d="M${rx+8.2} ${y-2.8} L${rx+12.5} ${y-5.2} M${rx+5.8} ${y-6.8} L${rx+8.8} ${y-10.2} M${rx+1.8} ${y-8.6} L${rx+2.6} ${y-11.8}" stroke="#14181F" stroke-width="1.6" stroke-linecap="round"/>
        </g>`;
        case 'glam-wink': return `<g data-eye="glam-wink">
          <ellipse cx="${lx}" cy="${y}" rx="7.6" ry="8.0" fill="#FFFFFF"/>
          <circle cx="${lx}" cy="${y+0.4}" r="5.1" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.4}" r="2.4" fill="#111827"/>
          <circle cx="${lx-1.9}" cy="${y-1.9}" r="1.7" fill="#FFFFFF"/><circle cx="${lx+1.7}" cy="${y+1.9}" r="0.85" fill="#FFFFFF" opacity="0.85"/>
          <path d="M${lx-12.2} ${y-4.2} L${lx-8.2} ${y-1.5} C${lx-4} ${y-8.8}, ${lx+4.5} ${y-8.8}, ${lx+8.2} ${y-1.8}" stroke="#14181F" stroke-width="2.6" stroke-linecap="round" fill="none"/>
          <path d="M${lx-7.4} ${y-3.4} L${lx-11} ${y-7} M${lx-3.8} ${y-6.6} L${lx-5.6} ${y-10.2}" stroke="#14181F" stroke-width="1.5" stroke-linecap="round"/>
          <path d="M${rx-8.6} ${y+1.8} C${rx-3.5} ${y-5.4}, ${rx+3.5} ${y-5.4}, ${rx+8.6} ${y+1.6} L${rx+12.8} ${y-2.2}" stroke="#14181F" stroke-width="2.8" stroke-linecap="round" fill="none"/>
          <path d="M${rx+4.2} ${y+0.4} L${rx+6.5} ${y+4.0} M${rx+7.4} ${y+1.2} L${rx+10.5} ${y+3.8}" stroke="#14181F" stroke-width="1.5" stroke-linecap="round"/>
        </g>`;
        case 'fluttery': return `<g data-eye="fluttery">
          <ellipse cx="${lx}" cy="${y}" rx="7.2" ry="7.6" fill="#FFFFFF"/>
          <circle cx="${lx}" cy="${y+0.3}" r="4.8" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.3}" r="2.2" fill="#111827"/>
          <circle cx="${lx-1.8}" cy="${y-1.7}" r="1.6" fill="#FFFFFF"/><circle cx="${lx+1.5}" cy="${y+1.8}" r="0.8" fill="#FFFFFF" opacity="0.85"/>
          <path d="M${lx-7.8} ${y-2.0} C${lx-3.8} ${y-8.2}, ${lx+3.8} ${y-8.2}, ${lx+7.8} ${y-2.0}" stroke="#14181F" stroke-width="2.3" stroke-linecap="round" fill="none"/>
          <path d="M${lx-7.2} ${y-3.2} L${lx-10.6} ${y-6.4} M${lx-4.4} ${y-6.4} L${lx-6.2} ${y-9.8} M${lx} ${y-7.8} L${lx} ${y-10.8}" stroke="#14181F" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M${lx-5.8} ${y+6.2} L${lx-7.0} ${y+8.4} M${lx-2.2} ${y+7.4} L${lx-2.6} ${y+9.6}" stroke="#14181F" stroke-width="1.05" stroke-linecap="round" opacity="0.65"/>
          <ellipse cx="${rx}" cy="${y}" rx="7.2" ry="7.6" fill="#FFFFFF"/>
          <circle cx="${rx}" cy="${y+0.3}" r="4.8" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+0.3}" r="2.2" fill="#111827"/>
          <circle cx="${rx-1.8}" cy="${y-1.7}" r="1.6" fill="#FFFFFF"/><circle cx="${rx+1.5}" cy="${y+1.8}" r="0.8" fill="#FFFFFF" opacity="0.85"/>
          <path d="M${rx-7.8} ${y-2.0} C${rx-3.8} ${y-8.2}, ${rx+3.8} ${y-8.2}, ${rx+7.8} ${y-2.0}" stroke="#14181F" stroke-width="2.3" stroke-linecap="round" fill="none"/>
          <path d="M${rx+7.2} ${y-3.2} L${rx+10.6} ${y-6.4} M${rx+4.4} ${y-6.4} L${rx+6.2} ${y-9.8} M${rx} ${y-7.8} L${rx} ${y-10.8}" stroke="#14181F" stroke-width="1.4" stroke-linecap="round"/>
          <path d="M${rx+5.8} ${y+6.2} L${rx+7.0} ${y+8.4} M${rx+2.2} ${y+7.4} L${rx+2.6} ${y+9.6}" stroke="#14181F" stroke-width="1.05" stroke-linecap="round" opacity="0.65"/>
        </g>`;
        case 'wink': return `<g><ellipse cx="${lx}" cy="${y}" rx="6.6" ry="7.1" fill="#FFFFFF"/><circle cx="${lx}" cy="${y+0.4}" r="4.6" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.4}" r="2.2" fill="#111827"/><circle cx="${lx-1.6}" cy="${y-1.6}" r="1.4" fill="#FFFFFF"/><path d="M${lx-7.4} ${y-1.8} C${lx-3.5} ${y-8}, ${lx+4} ${y-8}, ${lx+7.5} ${y-2.5} L${lx+10.5} ${y-5}" stroke="#1E242B" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M${rx-8.2} ${y+1.8} C${rx-3.5} ${y-5.2}, ${rx+3.5} ${y-5.2}, ${rx+8.2} ${y+1.8}" stroke="#1E242B" stroke-width="2.7" stroke-linecap="round" fill="none"/><path d="M${rx+7.5} ${y+0.8} L${rx+11.2} ${y-2.4}" stroke="#1E242B" stroke-width="2" stroke-linecap="round" fill="none"/></g>`;
        case 'almond': return `<g><path d="M${lx-9} ${y} C${lx-4} ${y-6}, ${lx+5} ${y-6}, ${lx+9} ${y} C${lx+5} ${y+5.5}, ${lx-4} ${y+5.5}, ${lx-9} ${y} Z" fill="#FFFFFF"/><circle cx="${lx}" cy="${y}" r="4.2" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="1.9" fill="#14181F"/><circle cx="${lx-1.5}" cy="${y-1.4}" r="1.3" fill="#FFFFFF"/><path d="M${rx-9} ${y} C${rx-5} ${y-6}, ${rx+4} ${y-6}, ${rx+9} ${y} C${rx+4} ${y+5.5}, ${rx-5} ${y+5.5}, ${rx-9} ${y} Z" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="4.2" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="1.9" fill="#14181F"/><circle cx="${rx-1.5}" cy="${y-1.4}" r="1.3" fill="#FFFFFF"/></g>`;
        case 'round': return `<g><circle cx="${lx}" cy="${y}" r="7.4" fill="#FFFFFF"/><circle cx="${lx}" cy="${y+0.4}" r="5" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.4}" r="2.4" fill="#14181F"/><circle cx="${lx-1.9}" cy="${y-1.8}" r="1.6" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="7.4" fill="#FFFFFF"/><circle cx="${rx}" cy="${y+0.4}" r="5" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+0.4}" r="2.4" fill="#14181F"/><circle cx="${rx-1.9}" cy="${y-1.8}" r="1.6" fill="#FFFFFF"/></g>`;
        case 'focused': return `<g><ellipse cx="${lx}" cy="${y+1}" rx="6.6" ry="5.2" fill="#FFFFFF"/><circle cx="${lx}" cy="${y+1}" r="3.8" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+1}" r="1.8" fill="#14181F"/><path d="M${lx-8} ${y-2.5} L${lx+8} ${y-1.5}" stroke="#242933" stroke-width="2.5" stroke-linecap="round"/><ellipse cx="${rx}" cy="${y+1}" rx="6.6" ry="5.2" fill="#FFFFFF"/><circle cx="${rx}" cy="${y+1}" r="3.8" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+1}" r="1.8" fill="#14181F"/><path d="M${rx-8} ${y-1.5} L${rx+8} ${y-2.5}" stroke="#242933" stroke-width="2.5" stroke-linecap="round"/></g>`;
        case 'narrow': return `<g><ellipse cx="${lx}" cy="${y}" rx="7.2" ry="4.4" fill="#FFFFFF"/><circle cx="${lx}" cy="${y}" r="3.4" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="1.6" fill="#14181F"/><circle cx="${lx-1.1}" cy="${y-1}" r="1.0" fill="#FFFFFF"/><ellipse cx="${rx}" cy="${y}" rx="7.2" ry="4.4" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="3.4" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="1.6" fill="#14181F"/><circle cx="${rx-1.1}" cy="${y-1}" r="1.0" fill="#FFFFFF"/></g>`;
        case 'wide': return `<g><ellipse cx="${lx}" cy="${y}" rx="8.0" ry="8.4" fill="#FFFFFF"/><circle cx="${lx}" cy="${y}" r="5.0" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="2.3" fill="#14181F"/><circle cx="${lx-1.8}" cy="${y-1.9}" r="1.7" fill="#FFFFFF"/><ellipse cx="${rx}" cy="${y}" rx="8.0" ry="8.4" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="5.0" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="2.3" fill="#14181F"/><circle cx="${rx-1.8}" cy="${y-1.9}" r="1.7" fill="#FFFFFF"/></g>`;
        case 'upturned': return `<g><path d="M${lx-8.5} ${y+1.5} C${lx-3.5} ${y-5.5}, ${lx+4.5} ${y-6}, ${lx+8.5} ${y-2} C${lx+4.5} ${y+4.5}, ${lx-3.5} ${y+5.5}, ${lx-8.5} ${y+1.5} Z" fill="#FFFFFF"/><circle cx="${lx}" cy="${y}" r="4.0" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="1.8" fill="#14181F"/><circle cx="${lx-1.2}" cy="${y-1.2}" r="1.2" fill="#FFFFFF"/><path d="M${rx-8.5} ${y-2} C${rx-4.5} ${y-6}, ${rx+3.5} ${y-5.5}, ${rx+8.5} ${y+1.5} C${rx+3.5} ${y+5.5}, ${rx-4.5} ${y+4.5}, ${rx-8.5} ${y-2} Z" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="4.0" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="1.8" fill="#14181F"/><circle cx="${rx-1.2}" cy="${y-1.2}" r="1.2" fill="#FFFFFF"/></g>`;
        case 'downturned': return `<g><path d="M${lx-8.5} ${y-2} C${lx-4} ${y-5.5}, ${lx+4.5} ${y-4.5}, ${lx+8.5} ${y+1.5} C${lx+4.5} ${y+5.5}, ${lx-4} ${y+4.5}, ${lx-8.5} ${y-2} Z" fill="#FFFFFF"/><circle cx="${lx}" cy="${y}" r="4.0" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="1.8" fill="#14181F"/><circle cx="${lx-1.2}" cy="${y-1.2}" r="1.2" fill="#FFFFFF"/><path d="M${rx-8.5} ${y+1.5} C${rx-4.5} ${y-4.5}, ${rx+4} ${y-5.5}, ${rx+8.5} ${y-2} C${rx+4} ${y+4.5}, ${rx-4.5} ${y+5.5}, ${rx-8.5} ${y+1.5} Z" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="4.0" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="1.8" fill="#14181F"/><circle cx="${rx-1.2}" cy="${y-1.2}" r="1.2" fill="#FFFFFF"/></g>`;
        case 'hooded': return `<g><ellipse cx="${lx}" cy="${y+1}" rx="6.8" ry="5.6" fill="#FFFFFF"/><circle cx="${lx}" cy="${y+1}" r="4.0" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+1}" r="1.9" fill="#14181F"/><circle cx="${lx-1.3}" cy="${y-0.3}" r="1.1" fill="#FFFFFF"/><path d="M${lx-8} ${y-2.5} Q${lx} ${y-6.5} ${lx+8} ${y-2.5}" stroke="#1E242B" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="${rx}" cy="${y+1}" rx="6.8" ry="5.6" fill="#FFFFFF"/><circle cx="${rx}" cy="${y+1}" r="4.0" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+1}" r="1.9" fill="#14181F"/><circle cx="${rx-1.3}" cy="${y-0.3}" r="1.1" fill="#FFFFFF"/><path d="M${rx-8} ${y-2.5} Q${rx} ${y-6.5} ${rx+8} ${y-2.5}" stroke="#1E242B" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`;
        case 'monolid': return `<g><path d="M${lx-8} ${y} C${lx-3} ${y-4.2}, ${lx+3} ${y-4.2}, ${lx+8} ${y} C${lx+3} ${y+3.8}, ${lx-3} ${y+3.8}, ${lx-8} ${y} Z" fill="#FFFFFF"/><circle cx="${lx}" cy="${y}" r="3.6" fill="${eyeColor}"/><circle cx="${lx}" cy="${y}" r="1.8" fill="#14181F"/><circle cx="${lx-1}" cy="${y-1}" r="1.0" fill="#FFFFFF"/><path d="M${rx-8} ${y} C${rx-3} ${y-4.2}, ${rx+3} ${y-4.2}, ${rx+8} ${y} C${rx+3} ${y+3.8}, ${rx-3} ${y+3.8}, ${rx-8} ${y} Z" fill="#FFFFFF"/><circle cx="${rx}" cy="${y}" r="3.6" fill="${eyeColor}"/><circle cx="${rx}" cy="${y}" r="1.8" fill="#14181F"/><circle cx="${rx-1}" cy="${y-1}" r="1.0" fill="#FFFFFF"/></g>`;
        case 'deep-set': return `<g><ellipse cx="${lx}" cy="${y}" rx="6.4" ry="5.8" fill="#FFFFFF" stroke="rgba(15,23,42,0.22)" stroke-width="1.2"/><circle cx="${lx}" cy="${y+0.4}" r="3.9" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.4}" r="1.9" fill="#14181F"/><circle cx="${lx-1.2}" cy="${y-1}" r="1.1" fill="#FFFFFF"/><ellipse cx="${rx}" cy="${y}" rx="6.4" ry="5.8" fill="#FFFFFF" stroke="rgba(15,23,42,0.22)" stroke-width="1.2"/><circle cx="${rx}" cy="${y+0.4}" r="3.9" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+0.4}" r="1.9" fill="#14181F"/><circle cx="${rx-1.2}" cy="${y-1}" r="1.1" fill="#FFFFFF"/></g>`;
        default: return `<g><ellipse cx="${lx}" cy="${y}" rx="6.4" ry="7" fill="#FFFFFF"/><circle cx="${lx}" cy="${y+0.4}" r="4.5" fill="${eyeColor}"/><circle cx="${lx}" cy="${y+0.4}" r="2.1" fill="#14181F"/><circle cx="${lx-1.7}" cy="${y-1.7}" r="1.4" fill="#FFFFFF"/><ellipse cx="${rx}" cy="${y}" rx="6.4" ry="7" fill="#FFFFFF"/><circle cx="${rx}" cy="${y+0.4}" r="4.5" fill="${eyeColor}"/><circle cx="${rx}" cy="${y+0.4}" r="2.1" fill="#14181F"/><circle cx="${rx-1.7}" cy="${y-1.7}" r="1.4" fill="#FFFFFF"/></g>`;
      }
    }

    function feminineLashes(eyes:string):string {
      if(eyes==='warm-smile'||eyes==='wink'||['lash-almond','doe-lashes','glam-wink','fluttery'].includes(eyes))return '';
      return `<g data-portrait-feminine-features="true" stroke="#242933" stroke-width="1.7" stroke-linecap="round" fill="none"><path d="M101 119L97.5 115.8 M103 117L101 113.7 M155 119L158.5 115.8 M153 117L155 113.7"/></g>`;
    }
    function renderEyebrows(style: string, color: string): string {
      const y = RIG.BROW_Y;
      switch (style) {
        case 'soft-arch': return `<g stroke="${color}" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M98 ${y+1} C104 ${y-5}, 114 ${y-5}, 119 ${y}"/><path d="M137 ${y} C142 ${y-5}, 152 ${y-5}, 158 ${y+1}"/></g>`;
        case 'thick': return `<g stroke="${color}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M97 ${y} C104 ${y-3}, 113 ${y-3}, 119 ${y-1}"/><path d="M137 ${y-1} C143 ${y-3}, 152 ${y-3}, 159 ${y}"/></g>`;
        case 'straight': return `<g stroke="${color}" stroke-width="3.3" stroke-linecap="round" fill="none"><path d="M98 ${y} L119 ${y}"/><path d="M137 ${y} L158 ${y}"/></g>`;
        case 'thoughtful': return `<g stroke="${color}" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M98 ${y-2} L119 ${y+2}"/><path d="M137 ${y+2} L158 ${y-2}"/></g>`;
        case 'raised': return `<g stroke="${color}" stroke-width="3.2" stroke-linecap="round" fill="none"><path d="M98 ${y-3} C104 ${y-9}, 114 ${y-9}, 119 ${y-4}"/><path d="M137 ${y-4} C142 ${y-9}, 152 ${y-9}, 158 ${y-3}"/></g>`;
        case 'rounded': return `<g stroke="${color}" stroke-width="3.6" stroke-linecap="round" fill="none"><path d="M98 106 C103 98, 114 98, 119 105"/><path d="M137 105 C142 98, 153 98, 158 106"/></g>`;
        case 'angled': return `<g stroke="${color}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M98 107 L111 100 L120 104"/><path d="M136 104 L145 100 L158 107"/></g>`;
        default: return `<g stroke="${color}" stroke-width="3.3" stroke-linecap="round" fill="none"><path d="M98 ${y+1} C105 ${y-3}, 113 ${y-3}, 119 ${y}"/><path d="M137 ${y} C143 ${y-3}, 151 ${y-3}, 158 ${y+1}"/></g>`;
      }
    }

    function renderMouth(style: string, lipColor = '#C94B63'): string {
      switch (style) {
        case 'warm-grin': return `<path d="M112 152 C117 165, 139 165, 144 152 Z" fill="#FFFFFF" stroke="#8C423B" stroke-width="2.1" stroke-linejoin="round"/>`;
        case 'open-laugh': return `<g><path d="M112 151 C116 167, 140 167, 144 151 Z" fill="#7B2D36"/><path d="M114 151 C120 155, 136 155, 142 151 L140 156 C134 158, 122 158, 116 156 Z" fill="#FFFFFF"/><ellipse cx="128" cy="161" rx="7.5" ry="3.2" fill="#DF7A7A"/></g>`;
        case 'neutral': return `<path d="M117 154 L139 154" stroke="#8C4A42" stroke-width="2.9" stroke-linecap="round" fill="none"/>`;
        case 'thoughtful': return `<path d="M116 156 C123 152, 133 152, 140 155" stroke="#8C4A42" stroke-width="2.7" stroke-linecap="round" fill="none"/>`;
        case 'serene': return `<path d="M118 153 C124 157, 132 157, 138 153" stroke="#8C4A42" stroke-width="2.6" stroke-linecap="round" fill="none"/>`;
        case 'smirk': return `<path d="M115 155 C124 156, 136 154, 143 148" stroke="#8C4A42" stroke-width="2.9" stroke-linecap="round" fill="none"/>`;
        case 'curious': return `<ellipse cx="128" cy="155" rx="5.2" ry="5.8" fill="#9E4A47"/>`;
        case 'lipstick-lips': return `<g data-layer="lipstick-lips"><path d="M111 154 C116 149, 123 148, 128 151.5 C133 148, 140 149, 145 154 C139 156, 117 156, 111 154 Z" fill="${lipColor}"/><path d="M112 154.5 C117 164.5, 139 164.5, 144 154.5 C136 156.5, 120 156.5, 112 154.5 Z" fill="${lipColor}"/><path d="M113 154.2 Q128 156.4 143 154.2" stroke="rgba(0,0,0,0.28)" stroke-width="1.2" fill="none"/><ellipse cx="128" cy="159.4" rx="5.2" ry="1.8" fill="rgba(255,255,255,0.42)"/></g>`;
        case 'kissy-face': return `<g data-layer="kissy-face"><path d="M121 151 C124 148.5, 126.5 149.5, 128 151 C129.5 149.5, 132 148.5, 135 151 C138 153.5, 136 156.2, 131.5 156.8 C135.5 158, 135 162, 128 162.5 C121 162, 120.5 158, 124.5 156.8 C120 156.2, 118 153.5, 121 151 Z" fill="${lipColor}"/><path d="M124 156.6 L132 156.6" stroke="rgba(0,0,0,0.24)" stroke-width="1.2" stroke-linecap="round"/><ellipse cx="128.8" cy="159.4" rx="2.8" ry="1.2" fill="rgba(255,255,255,0.44)"/></g>`;
        default: return `<path d="M114 152 C119 161, 137 161, 142 152" stroke="#8C4A42" stroke-width="2.9" stroke-linecap="round" fill="none"/>`;
      }
    }

    function configuredBrow(style:string,color:string,thickness:string):string {
      const markup=renderEyebrows(style,color);
      const width=thickness==='thin'?1.8:thickness==='medium'?3.5:thickness==='thick'?5:null;
      return width===null?markup:markup.replace(/stroke-width="[0-9.]+"/g,`stroke-width="${width}"`);
    }
    function configuredMouth(style:string,lipColor:string|undefined,fullness:string):string {
      const color=lipColor||'#C37572';
      let markup=renderMouth(style,color);
      if(lipColor)markup=markup.replace(/#8C4A42|#8C423B/g,lipColor);
      if(fullness==='full'&&!['open-laugh','warm-grin','kissy-face'].includes(style)){
        markup=`<path d="M110 154 C118 148,124 149,128 151 C132 149,138 148,146 154 C140 160,135 164,128 164 C121 164,115 160,110 154Z" fill="${color}" opacity=".92"/><path d="M113 154 Q128 158 143 154" stroke="rgba(75,29,28,.62)" stroke-width="1.5" fill="none"/><path d="M120 159 Q128 162 136 159" stroke="#fff" stroke-width="1.6" opacity=".32" stroke-linecap="round" fill="none"/>`;
      }
      if(fullness==='full'&&style==='kissy-face')markup=`<g transform="translate(128 155) scale(1.22) translate(-128 -155)">${markup}</g>`;
      if(fullness!=='neutral')markup=markup.replace(/stroke-width="([0-9.]+)"/g,(_,n)=>`stroke-width="${(Number(n)*(fullness==='full'?1.45:.68)).toFixed(2)}"`);
      if(lipColor&&style==='curious')markup=markup.replace('#9E4A47',lipColor);
      return markup.replace(/<path /,'<path data-portrait-mouth-shape="true" ');
    }
    function configuredNose(style:string,shadow:string):string{
      const paths:Record<string,string>={straight:'M128 125 C126 132,124 136,126 139 C128 140.5,131 140,133 138',small:'M128 129 Q125 135 128 137 Q131 139 133 136',rounded:'M127 125 Q123 133 123 138 Q128 144 135 138',broad:'M126 125 Q122 132 120 138 Q124 142 128 139 Q132 142 137 138',long:'M128 123 L124 139 Q129 145 135 140'};
      return `<path d="${paths[style]||paths.straight}" stroke="${shadow}" stroke-width="2.3" stroke-linecap="round" fill="none"/>`;
    }
    function renderEyewear(style: string, color: string, m: FaceMetrics, gradPrefix = 'dxav'): string {
      if (style === 'none') return '';
      const lx = RIG.EYE_LX, rx = RIG.EYE_RX, y = RIG.EYE_Y, txL = RIG.CX - m.earX + 2, txR = RIG.CX + m.earX - 2, glass = 'rgba(255,255,255,0.16)';
      switch (style) {
        case 'round-wire': return `<g fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round"><circle cx="${lx}" cy="${y}" r="15.5" fill="${glass}"/><circle cx="${rx}" cy="${y}" r="15.5" fill="${glass}"/><path d="M${lx+15.5} ${y} Q128 ${y-4} ${rx-15.5} ${y} M${lx-15.5} ${y-1} L${txL} ${y-4} M${rx+15.5} ${y-1} L${txR} ${y-4}"/></g>`;
        case 'round-shades': return `<g fill="#171C25" stroke="${color}" stroke-width="2.8" stroke-linecap="round"><circle cx="${lx}" cy="${y}" r="12.5"/><circle cx="${rx}" cy="${y}" r="12.5"/><path d="M${lx+12.5} ${y} Q128 ${y-4} ${rx-12.5} ${y} M${lx-12.5} ${y-1} L${txL} ${y-4} M${rx+12.5} ${y-1} L${txR} ${y-4}" fill="none"/></g>`;
        case 'square-shades': return `<g fill="#171C25" stroke="${color}" stroke-width="3" stroke-linejoin="round"><rect x="${lx-16}" y="${y-13}" width="31" height="26" rx="2.5"/><rect x="${rx-15}" y="${y-13}" width="31" height="26" rx="2.5"/><path d="M${lx+15} ${y-1} H${rx-15} M${lx-16} ${y-3} L${txL} ${y-5} M${rx+16} ${y-3} L${txR} ${y-5}" fill="none"/></g>`;

        case 'small-round': return `<g fill="none" stroke="${color}" stroke-width="2.8" stroke-linecap="round"><circle cx="${lx}" cy="${y}" r="12.5" fill="${glass}"/><circle cx="${rx}" cy="${y}" r="12.5" fill="${glass}"/><path d="M${lx+12.5} ${y} C125 ${y-2.5}, 131 ${y-2.5}, ${rx-12.5} ${y}"/><path d="M${lx-12.5} ${y-1} L${txL} ${y-4}" stroke-width="2.2"/><path d="M${rx+12.5} ${y-1} L${txR} ${y-4}" stroke-width="2.2"/><path d="M${lx-6} ${y-6} C${lx-3} ${y-8}, ${lx-1} ${y-8}, ${lx+1} ${y-7}" stroke="#FFFFFF" stroke-width="1.5" opacity="0.65"/><path d="M${rx-6} ${y-6} C${rx-3} ${y-8}, ${rx-1} ${y-8}, ${rx+1} ${y-7}" stroke="#FFFFFF" stroke-width="1.5" opacity="0.65"/></g>`;
        case 'classic': return `<g fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><rect x="92" y="110" width="32" height="23" rx="9" fill="${glass}"/><rect x="132" y="110" width="32" height="23" rx="9" fill="${glass}"/><path d="M124 119 C126 116, 130 116, 132 119"/><path d="M92 118 L${txL} 116" stroke-width="2.4"/><path d="M164 118 L${txR} 116" stroke-width="2.4"/></g>`;
        case 'square': return `<g fill="none" stroke="${color}" stroke-width="3.3" stroke-linejoin="round"><rect x="91" y="109" width="33" height="24" rx="4.5" fill="${glass}"/><rect x="132" y="109" width="33" height="24" rx="4.5" fill="${glass}"/><path d="M124 117 L132 117"/><path d="M91 116 L${txL} 115" stroke-width="2.4"/><path d="M165 116 L${txR} 115" stroke-width="2.4"/></g>`;
        case 'aviator': return `<g fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M91 115 C91 109, 123 109, 123 116 C123 130, 115 136, 105 136 C96 136, 91 129, 91 115 Z" fill="rgba(22,34,52,0.24)"/><path d="M133 116 C133 109, 165 109, 165 115 C165 129, 160 136, 151 136 C141 136, 133 130, 133 116 Z" fill="rgba(22,34,52,0.24)"/><path d="M122 113 L134 113" stroke-width="2"/><path d="M123 118 C126 115.5, 130 115.5, 133 118" stroke-width="2.1"/><path d="M91 116 L${txL} 114" stroke-width="2.2"/><path d="M165 116 L${txR} 114" stroke-width="2.2"/></g>`;
        case 'cat-eye': return `<g fill="none" stroke="${color}" stroke-width="3.2" stroke-linejoin="round"><path d="M89 111 L123 114 C123 128, 116 133, 106 133 C95 133, 90 125, 89 111 Z" fill="${glass}"/><path d="M167 111 L133 114 C133 128, 140 133, 150 133 C161 133, 166 125, 167 111 Z" fill="${glass}"/><path d="M123 118 C126 115.5, 130 115.5, 133 118"/><path d="M89 114 L${txL} 113" stroke-width="2.4"/><path d="M167 114 L${txR} 113" stroke-width="2.4"/></g>`;
        case 'browline': return `<g fill="none" stroke-linejoin="round"><path d="M91 115 C91 129, 98 133, 108 133 C118 133, 123 127, 123 115 Z" fill="${glass}" stroke="${color}" stroke-width="1.8"/><path d="M133 115 C133 127, 138 133, 148 133 C158 133, 165 129, 165 115 Z" fill="${glass}" stroke="${color}" stroke-width="1.8"/><path d="M89 113 C96 107, 118 107, 125 113" stroke="${color}" stroke-width="5" stroke-linecap="round"/><path d="M131 113 C138 107, 160 107, 167 113" stroke="${color}" stroke-width="5" stroke-linecap="round"/><path d="M124 116 C126 114, 130 114, 132 116" stroke="${color}" stroke-width="2.5"/></g>`;
        case 'rectangular': return `<g fill="none" stroke="${color}" stroke-width="2.8" stroke-linejoin="round"><rect x="89" y="112" width="35" height="19" rx="3" fill="${glass}"/><rect x="132" y="112" width="35" height="19" rx="3" fill="${glass}"/><path d="M124 119 L132 119"/><path d="M89 118 L${txL} 116" stroke-width="2.2"/><path d="M167 118 L${txR} 116" stroke-width="2.2"/></g>`;
        case 'horn-rimmed': return `<g fill="none" stroke-linejoin="round"><path d="M89 110 L125 110 L124 128 C123 133, 114 135, 106 135 C96 135, 90 130, 89 123 Z" fill="${glass}" stroke="${color}" stroke-width="3.6"/><path d="M131 110 L167 110 L167 123 C166 130, 160 135, 150 135 C142 135, 133 133, 132 128 Z" fill="${glass}" stroke="${color}" stroke-width="3.6"/><path d="M89 111 L96 111 M160 111 L167 111" stroke="${color}" stroke-width="5.2" stroke-linecap="round"/><path d="M125 116 C127 114, 129 114, 131 116" stroke="${color}" stroke-width="3.2"/><path d="M89 115 L${txL} 114" stroke="${color}" stroke-width="2.6"/><path d="M167 115 L${txR} 114" stroke="${color}" stroke-width="2.6"/></g>`;
        case 'tinted-shades': return `<g stroke="${color}" stroke-width="3" stroke-linejoin="round"><rect x="90" y="110" width="34" height="23" rx="8" fill="rgba(24,30,42,0.74)"/><rect x="132" y="110" width="34" height="23" rx="8" fill="rgba(24,30,42,0.74)"/><path d="M124 118 C126 115.5, 130 115.5, 132 118" fill="none"/><path d="M90 116 L${txL} 114" stroke-width="2.4" fill="none"/><path d="M166 116 L${txR} 114" stroke-width="2.4" fill="none"/><path d="M97 115 L109 115" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" opacity="0.34"/><path d="M139 115 L151 115" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" opacity="0.34"/></g>`;
        case 'aviator-shades': {
          const avId = `${gradPrefix}-avsh-grad`;
          return `<g data-style="aviator-shades" stroke-linecap="round" stroke-linejoin="round">
            <defs><linearGradient id="${avId}" gradientUnits="userSpaceOnUse" x1="0" y1="109" x2="0" y2="137"><stop offset="0%" stop-color="#1E293B" stop-opacity="0.92"/><stop offset="55%" stop-color="#0F172A" stop-opacity="0.82"/><stop offset="100%" stop-color="#334155" stop-opacity="0.70"/></linearGradient></defs>
            <path d="M90 114 C90 108.5, 123 108.5, 123 115.5 C123 130.5, 114.5 137, 104.5 137 C95 137, 90 129.5, 90 114 Z" fill="url(#${avId})" stroke="${color}" stroke-width="2.4"/>
            <path d="M133 115.5 C133 108.5, 166 108.5, 166 114 C166 129.5, 161 137, 151.5 137 C141.5 137, 133 130.5, 133 115.5 Z" fill="url(#${avId})" stroke="${color}" stroke-width="2.4"/>
            <path d="M121.5 111.5 L134.5 111.5" stroke="${color}" stroke-width="2.1" fill="none"/>
            <path d="M123 118 C126 115.2, 130 115.2, 133 118" stroke="${color}" stroke-width="2.0" fill="none"/>
            <path d="M90 114.5 L${txL} 113.5 M166 114.5 L${txR} 113.5" stroke="${color}" stroke-width="2.0" fill="none"/>
            <path d="M95 123 L103 113 M101 128 L111 114" stroke="rgba(255,255,255,0.40)" stroke-width="1.8" fill="none"/>
            <path d="M138 123 L146 113 M144 128 L154 114" stroke="rgba(255,255,255,0.40)" stroke-width="1.8" fill="none"/>
          </g>`;
        }
        case 'sport-shades': {
          const spId = `${gradPrefix}-spsh-grad`;
          return `<g data-style="sport-shades" stroke-linecap="round" stroke-linejoin="round">
            <defs><linearGradient id="${spId}" gradientUnits="userSpaceOnUse" x1="84" y1="108" x2="172" y2="132"><stop offset="0%" stop-color="#0F172A" stop-opacity="0.94"/><stop offset="48%" stop-color="#1D4ED8" stop-opacity="0.80"/><stop offset="100%" stop-color="#0F172A" stop-opacity="0.92"/></linearGradient></defs>
            <path d="M84 113 C84 109.5, 106 108, 128 109.5 C150 108, 172 109.5, 172 113 L169.5 124.5 C168.5 129.5, 161 132.5, 150 132 C140 131.5, 134 127.5, 128 124 C122 127.5, 116 131.5, 106 132 C95 132.5, 87.5 129.5, 86.5 124.5 Z" fill="url(#${spId})" stroke="${color}" stroke-width="2.6"/>
            <path d="M84 112.5 L${txL} 112 L${txL} 117 L85.5 119.5 Z" fill="${color}"/>
            <path d="M172 112.5 L${txR} 112 L${txR} 117 L170.5 119.5 Z" fill="${color}"/>
            <path d="M87 112.5 C106 110.2, 150 110.2, 169 112.5" stroke="rgba(255,255,255,0.34)" stroke-width="1.4" fill="none"/>
            <path d="M96 126 L109 112 M104 128 L116 113" stroke="rgba(255,255,255,0.44)" stroke-width="2.1" fill="none"/>
            <path d="M142 126 L154 112" stroke="rgba(255,255,255,0.30)" stroke-width="1.8" fill="none"/>
          </g>`;
        }
        case 'ski-goggles': {
          const skId = `${gradPrefix}-skig-grad`;
          return `<g data-style="ski-goggles" stroke-linecap="round" stroke-linejoin="round">
            <defs><linearGradient id="${skId}" gradientUnits="userSpaceOnUse" x1="84" y1="103" x2="172" y2="136"><stop offset="0%" stop-color="#0EA5E9" stop-opacity="0.92"/><stop offset="45%" stop-color="#38BDF8" stop-opacity="0.88"/><stop offset="78%" stop-color="#1D4ED8" stop-opacity="0.90"/><stop offset="100%" stop-color="#0F172A" stop-opacity="0.92"/></linearGradient></defs>
            <path d="M${txL - 1} 113 L86 113 L86 125 L${txL - 1} 123 Z" fill="${color}"/>
            <path d="M${txR + 1} 113 L170 113 L170 125 L${txR + 1} 123 Z" fill="${color}"/>
            <path d="M84 119 C84 106, 98 102, 128 102 C158 102, 172 106, 172 119 C172 132, 162 138, 146 137 C138 136.5, 134 131.5, 128 128 C122 131.5, 118 136.5, 110 137 C94 138, 84 132, 84 119 Z" fill="${color}" stroke="#0F172A" stroke-width="1.4" stroke-opacity="0.22"/>
            <path d="M90 119 C90 109.5, 102 106.5, 128 106.5 C154 106.5, 166 109.5, 166 119 C166 128.5, 158 132.5, 145.5 132 C138.5 131.6, 134 127.5, 128 124.2 C122 127.5, 117.5 131.6, 110.5 132 C98 132.5, 90 128.5, 90 119 Z" fill="url(#${skId})"/>
            <path d="M100 130 L114 108 M110 131 L122 108" stroke="rgba(255,255,255,0.48)" stroke-width="2.6" fill="none"/>
            <path d="M144 128 L155 110" stroke="rgba(255,255,255,0.28)" stroke-width="2.0" fill="none"/>
          </g>`;
        }
        default: return '';
      }
    }

    function renderHeadwearBack(style: string, color: string, m: FaceMetrics, secColor?: string): string {
      const l = 128 - m.rx, r = 128 + m.rx;
      const topY = m.crownY - 12;
      const bandY = m.crownY + 26;
      const sh = 'rgba(0,0,0,0.28)';
      if (style === 'hijab') {
        const tf = hairTf(m);
        return `<g ${tf}><path d="M68 112 C68 62, 94 42, 128 42 C162 42, 188 62, 188 112 C192 152, 186 192, 174 226 L82 226 C70 192, 64 152, 68 112 Z" fill="${color}"/><path d="M68 112 C68 62, 94 42, 128 42 C162 42, 188 62, 188 112 C192 152, 186 192, 174 226 L82 226 C70 192, 64 152, 68 112 Z" fill="rgba(0,0,0,0.2)"/></g>`;
      }
      if (style === 'nun-veil') {
        return `<g data-layer="nun-veil-back">
          <path d="M36 258 C38 210, 60 186, ${l-16} 182 C${l-22} 148, ${l-18} ${topY-2}, 128 ${topY-18} C${r+18} ${topY-2}, ${r+22} 148, ${r+16} 182 C196 186, 218 210, 220 258 Z" fill="${color}"/>
          <path d="M36 258 C38 210, 60 186, ${l-16} 182 C${l-22} 148, ${l-18} ${topY-2}, 128 ${topY-18} C${r+18} ${topY-2}, ${r+22} 148, ${r+16} 182 C196 186, 218 210, 220 258 Z" fill="rgba(0,0,0,0.22)"/>
        </g>`;
      }
      if (style === 'trucker-cap-backwards') {
        const tf = hairTf(m);
        return `<g ${tf} data-layer="trucker-bill-back">
          <path d="M${l-8} ${bandY-4} C${l-22} ${bandY-2}, ${l-26} ${bandY+12}, ${l-8} ${bandY+15} L${l+6} ${bandY+12} Z" fill="${color}"/>
          <path d="M${l-8} ${bandY-4} C${l-22} ${bandY-2}, ${l-26} ${bandY+12}, ${l-8} ${bandY+15} L${l+6} ${bandY+12} Z" fill="${sh}" opacity="0.5"/>
          <path d="M${r+8} ${bandY-4} C${r+22} ${bandY-2}, ${r+26} ${bandY+12}, ${r+8} ${bandY+15} L${r-6} ${bandY+12} Z" fill="${color}"/>
          <path d="M${r+8} ${bandY-4} C${r+22} ${bandY-2}, ${r+26} ${bandY+12}, ${r+8} ${bandY+15} L${r-6} ${bandY+12} Z" fill="${sh}" opacity="0.5"/>
        </g>`;
      }
      return '';
    }

    function renderHeadwearFront(style: string, color: string, m: FaceMetrics, secColor?: string, faceShape="oval"): string {
      const l = 128 - m.rx, r = 128 + m.rx;
      if (style === 'none') return '';
      const stripeCol = secColor || '#1F2937';
      const hi = 'rgba(255,255,255,0.28)', hiSoft = 'rgba(255,255,255,0.14)', sh = 'rgba(0,0,0,0.26)', shDeep = 'rgba(0,0,0,0.42)';
      const topY = m.crownY - 12;
      const bandY = m.crownY + 26;
      const tf = hairTf(m);
      let inner = '';
      switch (style) {
        case 'shtreimel':
          inner=`<g data-layer="shtreimel"><path d="M${l-17} ${bandY-1} Q${l-24} ${topY-13},128 ${topY-14} Q${r+24} ${topY-13},${r+17} ${bandY-1} Q128 ${bandY+14},${l-17} ${bandY-1}Z" fill="${color}" stroke="${sh}" stroke-width="3"/>${Array.from({length:14},(_,i)=>`<path d="M${l-12+i*8.5} ${topY-9} q-4 13 2 39" stroke="${hi}" stroke-width="2.3" opacity=".35" fill="none"/>`).join('')}</g>`;break;
        case 'kufi':
          inner=`<g data-layer="kufi"><path d="M${l-2} ${bandY-5} Q${l+1} ${topY-6},128 ${topY-6} Q${r-1} ${topY-6},${r+2} ${bandY-5}Z" fill="${color}" stroke="${sh}" stroke-width="2"/><path d="M${l+1} ${bandY-15} Q128 ${bandY-21} ${r-1} ${bandY-15}" fill="none" stroke="${hi}" stroke-width="3" stroke-dasharray="4 4"/></g>`;break;
        case 'turban':
          inner=`<g data-layer="turban"><path d="M${l-6} ${bandY+4} Q${l-23} ${topY-2},128 ${topY-20} Q${r+23} ${topY-2},${r+6} ${bandY+4} Q128 ${bandY-14},${l-6} ${bandY+4}Z" fill="${color}" stroke="${sh}" stroke-width="2.5"/><path d="M${l-3} ${bandY-20} Q128 ${topY+4} ${r-3} ${bandY-18} M${l+1} ${bandY-8} Q128 ${topY+9} ${r-1} ${bandY-8}" stroke="${hi}" fill="none" stroke-width="3" stroke-linecap="round"/></g>`;break;
        case 'headscarf':
          inner=`<g data-layer="headscarf"><path fill-rule="evenodd" d="M${l-8} 113 Q${l-13} 54 128 48 Q${r+13} 54 ${r+8} 113 L${r+18} 222 Q128 236 ${l-18} 222 Z M${l+6} 113 Q${l+7} 89 128 87 Q${r-7} 89 ${r-6} 113 Q${r-2} 160 128 184 Q${l+2} 160 ${l+6} 113Z" fill="${color}"/><path d="M${l+7} 111 Q128 73 ${r-7} 111" stroke="${stripeCol}" stroke-width="4" fill="none"/><path d="M${l-3} 120 Q${l-6} 174 ${l-13} 212 M${r+3} 120 Q${r+6} 174 ${r+13} 212" stroke="${hi}" stroke-width="3" fill="none"/></g>`;break;
        case 'tichel':
          inner=`<g data-layer="tichel"><path d="M${l-6} ${bandY+13} C${l-14} ${topY+1} 96 ${topY-14} 128 ${topY-14} C160 ${topY-14} ${r+14} ${topY+1} ${r+6} ${bandY+13} Q128 ${bandY-15} ${l-6} ${bandY+13}Z" fill="${color}" stroke="${sh}" stroke-width="2"/>
          <path d="M${l-4} ${bandY-2} Q108 ${topY-7} 148 ${topY+4} Q169 ${topY+7} ${r+4} ${bandY+5} M${l+5} ${bandY+4} Q128 ${topY+8} ${r+1} ${bandY+10}" fill="none" stroke="${hi}" stroke-width="5" opacity=".7"/>
          <path d="M${l+3} ${bandY-6} Q128 ${topY-1} ${r-5} ${bandY-6} M${l+8} ${bandY-17} Q128 ${topY-6} ${r-8} ${bandY-17}" fill="none" stroke="${stripeCol}" stroke-width="2.8" stroke-dasharray="3 5" stroke-linecap="round"/>
          ${[-24,-12,0,12,24].map(x=>`<path d="M${128+x} ${topY+10+Math.abs(x)/3} l3.5 4 -3.5 4 -3.5 -4Z" fill="${stripeCol}" opacity=".85"/>`).join('')}
          <path d="M${r-7} ${bandY-4} Q${r+13} ${bandY+6} ${r+7} ${bandY+19} Q${r-1} ${bandY+28} ${r-9} ${bandY+11}Z M${r+2} ${bandY+16} Q${r+17} ${bandY+32} ${r+7} ${bandY+49} L${r-3} ${bandY+41} Q${r+3} ${bandY+27} ${r-4} ${bandY+18}Z" fill="${color}" stroke="${sh}" stroke-width="2"/><path d="M${r+5} ${bandY+22} Q${r+11} ${bandY+34} ${r+4} ${bandY+41}" stroke="${stripeCol}" stroke-width="2.2" stroke-dasharray="3 4" fill="none"/></g>`;break;
        case 'biretta':
          inner=`<g data-layer="biretta"><path d="M${l-3} ${bandY} L${l} ${topY+6} L128 ${topY-4} L${r} ${topY+6} L${r+3} ${bandY}Z" fill="${color}" stroke="${sh}" stroke-width="2"/><path d="M128 ${topY-10} L128 ${topY+12} M${l} ${topY+6} L128 ${topY+16} L${r} ${topY+6}" fill="none" stroke="${hi}" stroke-width="2"/><circle cx="128" cy="${topY-10}" r="5" fill="${color}"/></g>`;break;
        case 'zucchetto':
          inner=`<g data-layer="zucchetto"><path d="M95 ${m.crownY+9} C96 ${m.crownY-11} 113 ${m.crownY-15} 128 ${m.crownY-15} C143 ${m.crownY-15} 160 ${m.crownY-11} 161 ${m.crownY+9} Q128 ${m.crownY+14} 95 ${m.crownY+9}Z" fill="${color}" stroke="${sh}" stroke-width="1.8"/><path d="M128 ${m.crownY-14} Q139 ${m.crownY-6} 139 ${m.crownY+10} M105 ${m.crownY+2} Q128 ${m.crownY-9} 151 ${m.crownY+2}" stroke="${hi}" stroke-width="1.6" fill="none"/></g>`;break;

        case 'beanie':
          inner = `<g data-style="beanie">
            <path d="M${l-3} ${bandY+2} C${l-5} ${topY-6}, 98 ${topY-16}, 128 ${topY-16} C158 ${topY-16}, ${r+5} ${topY-6}, ${r+3} ${bandY+2} Z" fill="${color}"/>
            <path d="M98 ${topY-2} C112 ${topY-11}, 144 ${topY-11}, 158 ${topY-2}" stroke="${hi}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M108 ${topY-12} C104 ${topY+2}, 102 ${topY+10}, 101 ${bandY-10} M128 ${topY-15} V${bandY-10} M148 ${topY-12} C152 ${topY+2}, 154 ${topY+10}, 155 ${bandY-10}" stroke="${sh}" stroke-width="1.3" fill="none" opacity="0.32"/>
            <path d="M${l-5} ${bandY-10} Q128 ${bandY-17} ${r+5} ${bandY-10} Q${r+13} ${bandY} ${r+5} ${bandY+9} Q128 ${bandY+2} ${l-5} ${bandY+9} Q${l-13} ${bandY} ${l-5} ${bandY-10}Z" fill="${color}"/>
            <path d="M${l-5} ${bandY-10} Q128 ${bandY-17} ${r+5} ${bandY-10} Q${r+13} ${bandY} ${r+5} ${bandY+9} Q128 ${bandY+2} ${l-5} ${bandY+9} Q${l-13} ${bandY} ${l-5} ${bandY-10}Z" fill="${sh}" opacity="0.38"/>
            <path d="M${l+6} ${bandY-10} V${bandY+5} M${l+18} ${bandY-10} V${bandY+5} M${l+30} ${bandY-10} V${bandY+5} M128 ${bandY-13} V${bandY+5} M${r-30} ${bandY-10} V${bandY+5} M${r-18} ${bandY-10} V${bandY+5} M${r-6} ${bandY-10} V${bandY+5}" stroke="${hi}" stroke-width="1.8" opacity="0.48"/>
          </g>`;
          break;
        case 'beanie-pom':
          inner = `<g data-style="beanie-pom">
            <path d="M${l-3} ${bandY+2} C${l-5} ${topY-6}, 98 ${topY-16}, 128 ${topY-16} C158 ${topY-16}, ${r+5} ${topY-6}, ${r+3} ${bandY+2} Z" fill="${color}"/>
            <path d="M98 ${topY-2} C112 ${topY-11}, 144 ${topY-11}, 158 ${topY-2}" stroke="${hi}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M108 ${topY-12} C104 ${topY+2}, 102 ${topY+10}, 101 ${bandY-10} M128 ${topY-15} V${bandY-10} M148 ${topY-12} C152 ${topY+2}, 154 ${topY+10}, 155 ${bandY-10}" stroke="${sh}" stroke-width="1.3" fill="none" opacity="0.32"/>
            <path d="M${l-5} ${bandY-10} Q128 ${bandY-17} ${r+5} ${bandY-10} Q${r+13} ${bandY} ${r+5} ${bandY+9} Q128 ${bandY+2} ${l-5} ${bandY+9} Q${l-13} ${bandY} ${l-5} ${bandY-10}Z" fill="${color}"/>
            <path d="M${l-5} ${bandY-10} Q128 ${bandY-17} ${r+5} ${bandY-10} Q${r+13} ${bandY} ${r+5} ${bandY+9} Q128 ${bandY+2} ${l-5} ${bandY+9} Q${l-13} ${bandY} ${l-5} ${bandY-10}Z" fill="${sh}" opacity="0.38"/>
            <path d="M${l+6} ${bandY-10} V${bandY+5} M${l+18} ${bandY-10} V${bandY+5} M${l+30} ${bandY-10} V${bandY+5} M128 ${bandY-13} V${bandY+5} M${r-30} ${bandY-10} V${bandY+5} M${r-18} ${bandY-10} V${bandY+5} M${r-6} ${bandY-10} V${bandY+5}" stroke="${hi}" stroke-width="1.8" opacity="0.48"/>
            <circle cx="128" cy="${topY-21}" r="9.2" fill="${color}"/>
            <circle cx="122" cy="${topY-20}" r="4.2" fill="${color}"/>
            <circle cx="134" cy="${topY-20}" r="4.2" fill="${color}"/>
            <circle cx="128" cy="${topY-26}" r="4.2" fill="${color}"/>
            <circle cx="125" cy="${topY-24}" r="3.2" fill="${hi}"/>
          </g>`;
          break;
        case 'kippah':
        case 'kippah-small':
        case 'kippah-large': {
          const large=style==='kippah-large';
          const kw=Math.min(m.rx*(large?.74:.60),large?34:27);
          const cy=m.crownY+(large?20:14),top=m.crownY-(large?9:5);
          inner=`<g data-fit="skull-curve" data-style="${large?'kippah-large':'kippah-small'}">
            <path d="M${128-kw} ${cy} C${128-kw*.78} ${top},${128+kw*.78} ${top},${128+kw} ${cy} Q128 ${cy+2} ${128-kw} ${cy} Z" fill="${color}"/>
            <path d="M${128-kw+2} ${cy-.5} Q128 ${cy+1.5} ${128+kw-2} ${cy-.5}" stroke="${stripeCol}" opacity=".65" stroke-width="1.5" fill="none"/>
            <path d="M128 ${top+5} Q${128-kw*.65} ${top+11} ${128-kw*.67} ${cy-2} M128 ${top+5} Q${128+kw*.66} ${top+11} ${128+kw*.67} ${cy-2}" fill="none" stroke="${hi}" stroke-width="1.25" stroke-linecap="round"/>
            <path d="M${128-kw*.64} ${cy-8} Q128 ${top+5} ${128+kw*.56} ${cy-9}" stroke="${hiSoft}" stroke-width="2.4" stroke-linecap="round" fill="none"/>
          </g>`;break;
        }
        case 'flat-cap':
          // Distinct flatcap / driving cap with sloped rounded crown, stitched panels, side shading & curved peak bill
          inner = `<g data-style="flat-cap">
            <path d="M${l-5} ${bandY+5} C100 ${bandY+15}, 156 ${bandY+15}, ${r+5} ${bandY+5} L${r+1} ${bandY-1} L${l-1} ${bandY-1} Z" fill="${shDeep}" opacity="0.45"/>
            <path d="M${l-9} ${bandY-2} C${l-11} ${topY+10}, 92 ${topY-7}, 128 ${topY-7} C164 ${topY-7}, ${r+11} ${topY+10}, ${r+9} ${bandY-2} C${r+9} ${bandY+4}, ${r+2} ${bandY+6}, 128 ${bandY+6} C${l-2} ${bandY+6}, ${l-9} ${bandY+4}, ${l-9} ${bandY-2} Z" fill="${color}"/>
            <path d="M${l-9} ${bandY-2} C${l-11} ${topY+10}, 92 ${topY-7}, 110 ${topY-5} L104 ${bandY+5} C${l-2} ${bandY+5}, ${l-9} ${bandY+3}, ${l-9} ${bandY-2} Z" fill="${sh}" opacity="0.34"/>
            <path d="M${r+9} ${bandY-2} C${r+11} ${topY+10}, 164 ${topY-7}, 146 ${topY-5} L152 ${bandY+5} C${r+2} ${bandY+5}, ${r+9} ${bandY+3}, ${r+9} ${bandY-2} Z" fill="${sh}" opacity="0.34"/>
            <path d="M${l+5} ${topY+4} C106 ${topY-5}, 150 ${topY-5}, ${r-5} ${topY+4} C150 ${topY+1}, 106 ${topY+1}, ${l+5} ${topY+4} Z" fill="${hi}"/>
            <path d="M128 ${topY-6} C113 ${topY+4}, 105 ${topY+16}, 103 ${bandY+5} M128 ${topY-6} C143 ${topY+4}, 151 ${topY+16}, 153 ${bandY+5} M128 ${topY-6} V${bandY+5}" stroke="${sh}" stroke-width="1.35" stroke-dasharray="3.2 2.2" fill="none" opacity="0.58"/>
            <path d="M${l-7} ${bandY+1} C98 ${bandY-6}, 158 ${bandY-6}, ${r+7} ${bandY+1} C${r+6} ${bandY+8}, ${r-4} ${bandY+14}, 128 ${bandY+15} C100 ${bandY+14}, ${l-6} ${bandY+8}, ${l-7} ${bandY+1} Z" fill="${color}"/>
            <path d="M${l-7} ${bandY+1} C98 ${bandY-6}, 158 ${bandY-6}, ${r+7} ${bandY+1} C${r+6} ${bandY+8}, ${r-4} ${bandY+14}, 128 ${bandY+15} C100 ${bandY+14}, ${l-6} ${bandY+8}, ${l-7} ${bandY+1} Z" fill="${sh}" opacity="0.46"/>
            <path d="M${l+5} ${bandY+7} C108 ${bandY+13}, 148 ${bandY+13}, ${r-5} ${bandY+7}" stroke="${hi}" stroke-width="1.4" fill="none" opacity="0.62"/>
            <path d="M${l-3} ${bandY+4} C102 ${bandY-2}, 154 ${bandY-2}, ${r+3} ${bandY+4}" stroke="${shDeep}" stroke-width="1.2" fill="none" opacity="0.4"/>
            <ellipse cx="128" cy="${topY-6}" rx="3.8" ry="2.4" fill="${shDeep}"/>
          </g>`;
          break;
        case 'academic-cap':
          inner = `<g data-fit="skull-curve" data-style="academic-cap">
            <path d="M${l-3} ${bandY+8} C${l-4} ${topY+14}, 96 ${topY+6}, 128 ${topY+6} C160 ${topY+6}, ${r+4} ${topY+14}, ${r+3} ${bandY+8} C158 ${bandY+14}, 98 ${bandY+14}, ${l-3} ${bandY+8} Z" fill="${color}"/>
            <path d="M${l-3} ${bandY+5} C100 ${bandY+12}, 156 ${bandY+12}, ${r+3} ${bandY+5} L${r+3} ${bandY+10} C156 ${bandY+16}, 100 ${bandY+16}, ${l-3} ${bandY+10} Z" fill="${sh}" opacity="0.55"/>
            <polygon points="128,${topY-4} 198,${topY+17} 128,${topY+36} 58,${topY+17}" fill="${shDeep}" opacity="0.32" transform="translate(0,3)"/>
            <polygon points="128,${topY-4} 198,${topY+17} 128,${topY+36} 58,${topY+17}" fill="${color}" stroke="${shDeep}" stroke-width="1.2" stroke-linejoin="round"/>
            <path d="M128 ${topY+17} L172 ${topY+29} L172 ${topY+48}" stroke="#E5B94C" stroke-width="2.4" stroke-linecap="round" fill="none"/>
            <path d="M168 ${topY+48} L176 ${topY+48} L178 ${topY+58} L166 ${topY+58} Z" fill="#E5B94C"/>
            <circle cx="128" cy="${topY+17}" r="3.4" fill="#E5B94C"/>
          </g>`;
          break;
        case 'baseball-cap':
          inner=`<g data-layer="baseball-cap" data-fit="skull-curve"><path d="M${l-4} ${bandY} C${l-3} ${topY+7},102 ${topY-12},128 ${topY-12} C154 ${topY-12},${r+3} ${topY+7},${r+4} ${bandY} Q128 ${bandY+6} ${l-4} ${bandY}Z" fill="${color}"/><path d="M${l+8} ${topY+5} C107 ${topY-7},149 ${topY-7},${r-8} ${topY+5}" stroke="${hi}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M128 ${topY-11} Q110 ${topY+1} 109 ${bandY} M128 ${topY-11} Q146 ${topY+1} 147 ${bandY}" stroke="${sh}" stroke-width="1.5" fill="none"/><path d="M106 ${topY+4}h44v25h-44z" fill="${stripeCol}" opacity=".12"/><g transform="translate(116 ${topY+8}) scale(.0234)" data-dx-logo="true"><path d="M0 0h286c179 0 316 153 316 350S465 700 286 700H0V482c0-98 77-178 174-178v224h112c89 0 162-79 162-178s-73-178-162-178H166C74 172 0 98 0 0Zm396 0h181c50 0 93 29 114 71l333 629h-89c-47 0-91-25-114-68L593 204C547 114 483 40 396 0Zm371 174 53-101C844 28 886 0 935 0h89L850 330ZM395 700c88-38 151-93 198-185l72-145 81 155-51 107c-22 43-65 68-117 68Z" fill="${stripeCol}"/></g><path d="M${l-10} ${bandY-1} Q128 ${bandY-12} ${r+10} ${bandY-1} Q${r+7} ${bandY+15} 128 ${bandY+13} Q${l-7} ${bandY+15} ${l-10} ${bandY-1}Z" fill="${stripeCol}" stroke="${sh}" stroke-width="1.5"/><path d="M${l+3} ${bandY+6} Q128 ${bandY+12} ${r-3} ${bandY+6}" stroke="${hi}" stroke-width="1.5" stroke-linecap="round" fill="none"/></g>`;break;
        case 'trucker-cap-forward':
          inner = `<g data-style="trucker-cap-forward">
            <path d="M${l-4} ${bandY+2} C${l-4} ${topY-2}, 96 ${topY-17}, 128 ${topY-17} C160 ${topY-17}, ${r+4} ${topY-2}, ${r+4} ${bandY+2} Z" fill="${color}"/>
            <path d="M100 ${bandY-2} C100 ${topY-6}, 110 ${topY-16}, 128 ${topY-16} C146 ${topY-16}, 156 ${topY-6}, 156 ${bandY-2} Z" fill="#FFFFFF" opacity="0.92"/>
            <path d="M100 ${bandY-2} C100 ${topY-6}, 110 ${topY-16}, 128 ${topY-16} C146 ${topY-16}, 156 ${topY-6}, 156 ${bandY-2} Z" stroke="${sh}" stroke-width="1.2" fill="none" opacity="0.45"/>
            <g fill="${shDeep}" opacity="0.42">
              <circle cx="${l+7}" cy="${topY+10}" r="1.2"/><circle cx="${l+12}" cy="${topY+14}" r="1.2"/><circle cx="${l+6}" cy="${topY+18}" r="1.2"/><circle cx="${l+11}" cy="${topY+22}" r="1.2"/><circle cx="${l+6}" cy="${topY+26}" r="1.2"/>
              <circle cx="${r-7}" cy="${topY+10}" r="1.2"/><circle cx="${r-12}" cy="${topY+14}" r="1.2"/><circle cx="${r-6}" cy="${topY+18}" r="1.2"/><circle cx="${r-11}" cy="${topY+22}" r="1.2"/><circle cx="${r-6}" cy="${topY+26}" r="1.2"/>
            </g>
            <path d="M${l-9} ${bandY+1} C96 ${bandY-9}, 160 ${bandY-9}, ${r+9} ${bandY+1} C${r+8} ${bandY+10}, 156 ${bandY+15}, 128 ${bandY+15} C100 ${bandY+15}, ${l-8} ${bandY+10}, ${l-9} ${bandY+1} Z" fill="${color}"/>
            <path d="M${l-9} ${bandY+1} C96 ${bandY-9}, 160 ${bandY-9}, ${r+9} ${bandY+1} C${r+8} ${bandY+10}, 156 ${bandY+15}, 128 ${bandY+15} C100 ${bandY+15}, ${l-8} ${bandY+10}, ${l-9} ${bandY+1} Z" fill="${sh}" opacity="0.42"/>
            <path d="M${l+4} ${bandY+7} Q128 ${bandY+13} ${r-4} ${bandY+7}" stroke="${hi}" stroke-width="1.4" fill="none" opacity="0.55"/>
            <circle cx="128" cy="${topY-16}" r="3.4" fill="${color}" stroke="${sh}" stroke-width="0.9"/>
          </g>`;
          break;
        case 'trucker-cap-sideways':
          inner = `<g data-style="trucker-cap-sideways">
            <path d="M${l-4} ${bandY+2} C${l-4} ${topY-2}, 96 ${topY-17}, 128 ${topY-17} C160 ${topY-17}, ${r+4} ${topY-2}, ${r+4} ${bandY+2} Z" fill="${color}"/>
            <path d="M126 ${topY-16} C152 ${topY-15}, ${r+2} ${topY-2}, ${r+2} ${bandY+1} L124 ${bandY+1} C121 ${topY+6}, 122 ${topY-8}, 126 ${topY-16} Z" fill="#FFFFFF" opacity="0.9"/>
            <g fill="${shDeep}" opacity="0.44">
              <circle cx="${l+8}" cy="${topY+10}" r="1.3"/><circle cx="${l+16}" cy="${topY+8}" r="1.3"/><circle cx="${l+10}" cy="${topY+17}" r="1.3"/><circle cx="${l+18}" cy="${topY+15}" r="1.3"/>
              <circle cx="${l+26}" cy="${topY+11}" r="1.3"/><circle cx="${l+14}" cy="${topY+24}" r="1.3"/><circle cx="${l+23}" cy="${topY+21}" r="1.3"/><circle cx="${l+30}" cy="${topY+18}" r="1.3"/>
            </g>
            <path d="M116 ${bandY-4} C144 ${bandY-9}, ${r+20} ${bandY-4}, ${r+30} ${bandY+5} C${r+32} ${bandY+10}, ${r+20} ${bandY+14}, 148 ${bandY+12} C132 ${bandY+10}, 118 ${bandY+5}, 116 ${bandY-4} Z" fill="${color}"/>
            <path d="M116 ${bandY-4} C144 ${bandY-9}, ${r+20} ${bandY-4}, ${r+30} ${bandY+5} C${r+32} ${bandY+10}, ${r+20} ${bandY+14}, 148 ${bandY+12} C132 ${bandY+10}, 118 ${bandY+5}, 116 ${bandY-4} Z" fill="${sh}" opacity="0.4"/>
            <path d="M126 ${bandY+2} C148 ${bandY+7}, ${r+16} ${bandY+11}, ${r+26} ${bandY+6}" stroke="${hi}" stroke-width="1.3" fill="none" opacity="0.55"/>
            <circle cx="128" cy="${topY-16}" r="3.4" fill="${color}" stroke="${sh}" stroke-width="0.9"/>
          </g>`;
          break;
        case 'trucker-cap-backwards':
          inner = `<g data-style="trucker-cap-backwards">
            <path d="M${l-4} ${bandY+2} C${l-4} ${topY-2}, 96 ${topY-17}, 128 ${topY-17} C160 ${topY-17}, ${r+4} ${topY-2}, ${r+4} ${bandY+2} Z" fill="${color}"/>
            <g fill="${shDeep}" opacity="0.38">
              <circle cx="${l+10}" cy="${topY+10}" r="1.2"/><circle cx="${l+18}" cy="${topY+7}" r="1.2"/><circle cx="${l+12}" cy="${topY+18}" r="1.2"/><circle cx="${l+20}" cy="${topY+15}" r="1.2"/>
              <circle cx="${r-10}" cy="${topY+10}" r="1.2"/><circle cx="${r-18}" cy="${topY+7}" r="1.2"/><circle cx="${r-12}" cy="${topY+18}" r="1.2"/><circle cx="${r-20}" cy="${topY+15}" r="1.2"/>
            </g>
            <path d="M${l-4} ${bandY+2} C96 ${bandY-4}, 160 ${bandY-4}, ${r+4} ${bandY+2}" stroke="${shDeep}" stroke-width="2.2" fill="none" opacity="0.4"/>
            <path d="M104 ${bandY+2} A24 19 0 0 1 152 2 Z" fill="rgba(0,0,0,0.22)" opacity="0"/>
            <path d="M104 ${bandY+2} C104 ${bandY-16}, 152 ${bandY-16}, 152 ${bandY+2} Z" fill="#0F172A" opacity="0.16"/>
            <path d="M102 ${bandY-3} H154" stroke="#E2E8F0" stroke-width="5.2" stroke-linecap="round"/>
            <path d="M102 ${bandY-3} H154" stroke="${color}" stroke-width="4.2" stroke-linecap="round" stroke-dasharray="18 5"/>
            <circle cx="116" cy="${bandY-3}" r="1.1" fill="#0F172A" opacity="0.45"/>
            <circle cx="122" cy="${bandY-3}" r="1.1" fill="#0F172A" opacity="0.45"/>
            <circle cx="128" cy="${bandY-3}" r="1.1" fill="#0F172A" opacity="0.45"/>
            <circle cx="134" cy="${bandY-3}" r="1.1" fill="#0F172A" opacity="0.45"/>
            <circle cx="140" cy="${bandY-3}" r="1.1" fill="#0F172A" opacity="0.45"/>
            <circle cx="128" cy="${topY-16}" r="3.4" fill="${color}" stroke="${sh}" stroke-width="0.9"/>
          </g>`;
          break;
        case 'crown':
          inner = `<g data-style="crown">
            <path d="M${l+6} ${bandY-3} L${l+2} ${topY-1} L103 ${topY+11} L114 ${topY-12} L128 ${topY+5} L142 ${topY-12} L153 ${topY+11} L${r-2} ${topY-1} L${r-6} ${bandY-3} Q128 ${bandY+4} ${l+6} ${bandY-3} Z" fill="#EAB308" stroke="#A16207" stroke-width="1.5" stroke-linejoin="round"/>
            <path d="M${l+6} ${bandY-7} Q128 ${bandY-1} ${r-6} ${bandY-7} L${r-6} ${bandY-2} Q128 ${bandY+4} ${l+6} ${bandY-2} Z" fill="#CA8A04"/>
            <circle cx="${l+2}" cy="${topY-2}" r="3.1" fill="#FEF08A" stroke="#A16207" stroke-width="0.9"/>
            <circle cx="114" cy="${topY-13}" r="3.4" fill="#FEF08A" stroke="#A16207" stroke-width="0.9"/>
            <circle cx="142" cy="${topY-13}" r="3.4" fill="#FEF08A" stroke="#A16207" stroke-width="0.9"/>
            <circle cx="${r-2}" cy="${topY-2}" r="3.1" fill="#FEF08A" stroke="#A16207" stroke-width="0.9"/>
            <polygon points="128,${bandY-14} 133,${bandY-7} 128,${bandY-2} 123,${bandY-7}" fill="#DC2626" stroke="#7F1D1D" stroke-width="0.8"/>
            <circle cx="105" cy="${bandY-5}" r="2.7" fill="#2563EB" stroke="#1E3A8A" stroke-width="0.7"/>
            <circle cx="151" cy="${bandY-5}" r="2.7" fill="#2563EB" stroke="#1E3A8A" stroke-width="0.7"/>
            <path d="M${l+9} ${bandY-12} L${l+6} ${topY+3} M128 ${topY+5} V${bandY-14}" stroke="#FEF9C3" stroke-width="1.5" stroke-linecap="round" opacity="0.72"/>
          </g>`;
          break;
        case 'tiara':
          inner = `<g data-style="tiara">
            <path d="M${l+9} ${bandY-2} Q128 ${bandY-12} ${r-9} ${bandY-2}" stroke="#CBD5E1" stroke-width="3.2" fill="none" stroke-linecap="round"/>
            <path d="M${l+14} ${bandY-4} C104 ${topY+12}, 116 ${topY+4}, 128 ${topY-5} C140 ${topY+4}, 152 ${topY+12}, ${r-14} ${bandY-4}" stroke="#E2E8F0" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            <path d="M${l+22} ${bandY-5} C112 ${topY+18}, 120 ${topY+12}, 128 ${topY+4} C136 ${topY+12}, 144 ${topY+18}, ${r-22} ${bandY-5}" stroke="#F8FAFC" stroke-width="1.4" fill="none" stroke-linecap="round"/>
            <polygon points="128,${topY-9} 133,${topY-1} 128,${topY+6} 123,${topY-1}" fill="#38BDF8" stroke="#E0F2FE" stroke-width="1"/>
            <circle cx="110" cy="${topY+12}" r="2.8" fill="#F472B6" stroke="#FCE7F3" stroke-width="0.9"/>
            <circle cx="146" cy="${topY+12}" r="2.8" fill="#F472B6" stroke="#FCE7F3" stroke-width="0.9"/>
            <circle cx="96" cy="${bandY-8}" r="1.9" fill="#FFFFFF"/>
            <circle cx="160" cy="${bandY-8}" r="1.9" fill="#FFFFFF"/>
          </g>`;
          break;
        case 'papal-mitre':
          inner = `<g data-style="papal-mitre">
            <path d="M${l+2} ${bandY+2} L${l+4} ${topY-2} C${l+8} ${topY-24}, 114 ${topY-42}, 128 ${topY-46} C142 ${topY-42}, ${r-8} ${topY-24}, ${r-4} ${topY-2} L${r-2} ${bandY+2} Q128 ${bandY+10} ${l+2} ${bandY+2} Z" fill="${color}" stroke="#D4A843" stroke-width="2.6" stroke-linejoin="round"/>
            <path d="M${l+6} ${bandY-8} Q128 ${bandY-1} ${r-6} ${bandY-8} L${r-3} ${bandY+2} Q128 ${bandY+9} ${l+3} ${bandY+2} Z" fill="#D4A843" opacity="0.92"/>
            <path d="M128 ${topY-39} V${bandY+2} M112 ${topY-6} H144" stroke="#D4A843" stroke-width="4.2" stroke-linecap="round"/>
            <path d="M128 ${topY-39} V${bandY+2} M112 ${topY-6} H144" stroke="#FEF08A" stroke-width="1.3" stroke-linecap="round" opacity="0.72"/>
            <circle cx="128" cy="${topY-6}" r="3.4" fill="#DC2626" stroke="#FEF08A" stroke-width="1"/>
            <path d="M${l+8} ${topY-2} L${l+10} ${bandY-10}" stroke="${hi}" stroke-width="3.2" stroke-linecap="round" opacity="0.55"/>
          </g>`;
          break;
        case 'fedora':
          inner = `<g data-style="fedora">
            <ellipse cx="128" cy="${bandY+3}" rx="${m.rx+28}" ry="10.5" fill="${shDeep}" opacity="0.34"/>
            <ellipse cx="128" cy="${bandY}" rx="${m.rx+27}" ry="10" fill="${color}"/>
            <path d="M${l-23} ${bandY+1} Q128 ${bandY+10.5} ${r+23} ${bandY+1}" stroke="${sh}" stroke-width="2.8" fill="none" opacity="0.55"/>
            <path d="M${l+2} ${bandY-2} L${l+10} ${topY-2} C106 ${topY-12}, 119 ${topY-3}, 128 ${topY-3} C137 ${topY-3}, 150 ${topY-12}, ${r-10} ${topY-2} L${r-2} ${bandY-2} Z" fill="${color}"/>
            <path d="M112 ${topY-4} Q128 ${topY+2} 144 ${topY-4}" stroke="${shDeep}" stroke-width="3.2" fill="none" opacity="0.46"/>
            <path d="M${l+10} ${topY+1} L${l+16} ${bandY-9}" stroke="${hiSoft}" stroke-width="4" stroke-linecap="round"/>
            <path d="M${l+2} ${bandY-10} Q128 ${bandY-3} ${r-2} ${bandY-10} L${r-1} ${bandY-1} Q128 ${bandY+6} ${l+1} ${bandY-1} Z" fill="${stripeCol}" stroke="rgba(0,0,0,0.18)" stroke-width="0.6"/>
            <path d="M${l+4} ${bandY-8.5} Q128 ${bandY-2.5} ${r-4} ${bandY-8.5}" stroke="${hi}" stroke-width="1.2" fill="none" opacity="0.52"/>
          </g>`;
          break;
        case 'fedora-wide':
          inner = `<g data-style="fedora-wide">
            <ellipse cx="128" cy="${bandY+4}" rx="${Math.min(m.rx+42,77)}" ry="11.5" fill="${shDeep}" opacity="0.34"/>
            <ellipse cx="128" cy="${bandY+1}" rx="${Math.min(m.rx+41,76)}" ry="11" fill="${color}"/>
            <path d="M${128-Math.min(m.rx+37,74)} ${bandY+2} Q128 ${bandY+12} ${128+Math.min(m.rx+37,74)} ${bandY+2}" stroke="${sh}" stroke-width="2.6" fill="none" opacity="0.55"/>
            <path d="M${l+3} ${bandY-1} L${l+11} ${topY-4} C107 ${topY-14}, 119 ${topY-4}, 128 ${topY-4} C137 ${topY-4}, 149 ${topY-14}, ${r-11} ${topY-4} L${r-3} ${bandY-1} Z" fill="${color}"/>
            <path d="M113 ${topY-5} Q128 ${topY+1} 143 ${topY-5}" stroke="${shDeep}" stroke-width="3.2" fill="none" opacity="0.46"/>
            <path d="M${l+11} ${topY-1} L${l+17} ${bandY-9}" stroke="${hiSoft}" stroke-width="4" stroke-linecap="round"/>
            <path d="M${l+3} ${bandY-9} Q128 ${bandY-2} ${r-3} ${bandY-9} L${r-2} ${bandY} Q128 ${bandY+7} ${l+2} ${bandY} Z" fill="${stripeCol}" stroke="rgba(0,0,0,0.18)" stroke-width="0.6"/>
            <path d="M${l+5} ${bandY-7.5} Q128 ${bandY-1.5} ${r-5} ${bandY-7.5}" stroke="${hi}" stroke-width="1.2" fill="none" opacity="0.52"/>
          </g>`;
          break;
        case 'hijab':
          inner = `<g>
            <path d="M${l-3} ${bandY+5} C${l+1} ${topY-2}, 102 ${topY-12}, 128 ${topY-12} C154 ${topY-12}, ${r-1} ${topY-2}, ${r+3} ${bandY+5} C162 ${bandY-10}, 145 ${bandY-16}, 128 ${bandY-16} C111 ${bandY-16}, 94 ${bandY-10}, ${l-3} ${bandY+5} Z" fill="${color}"/>
            <path d="M${l-5} 102 C${l-5} 152, 88 184, 128 188 C168 184, ${r+5} 152, ${r+5} 102 C${r+10} 128, ${r+12} 186, 170 220 C154 232, 102 232, 86 220 C70 186, ${l-10} 128, ${l-5} 102 Z" fill="${color}"/>
            <path d="M90 188 C109 198, 147 198, 166 188" stroke="${sh}" stroke-width="2.4" fill="none" opacity="0.45"/>
            <path d="M99 ${topY+2} C115 ${topY-6}, 141 ${topY-6}, 157 ${topY+2}" stroke="${hi}" stroke-width="3" stroke-linecap="round" fill="none"/>
          </g>`;
          break;
        case 'nun-veil':
          inner = `<g data-layer="nun-veil" data-torso-cover="true">
            <path d="M36 258 C38 214, 64 194, 92 188 L100 204 C82 214, 68 234, 60 258 Z M220 258 C218 214, 192 194, 164 188 L156 204 C174 214, 188 234, 196 258 Z" fill="${color}"/>
            <path d="M82 178 C96 186, 112 192, 128 192 C144 192, 160 186, 174 178 L194 258 L62 258 Z" fill="${color}"/>
            <path d="M86 174 C98 186, 112 190, 128 190 C144 190, 158 186, 170 174 L172 196 C164 220, 148 236, 128 238 C108 236, 92 220, 84 196 Z" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>
            <path d="M94 206 C110 216, 146 216, 162 206" stroke="#CBD5E1" stroke-width="1.2" fill="none" stroke-linecap="round" opacity="0.65"/>
            <path d="M${l-2} 105 Q${l+4} 58 128 58 Q${r-4} 58 ${r+2} 105 L${r-4} 112 Q128 83 ${l+4} 112 Z" fill="#F8FAFC"/><path d="M${l-1} 120 Q${l+1} 79 128 78 Q${r-1} 79 ${r+1} 120 L${r-3} 136 Q${r-9} 176 128 190 Q${l+9} 176 ${l+3} 136Z M${l+10} 114 Q128 88 ${r-10} 114 Q${r-7} 158 128 179 Q${l+7} 158 ${l+10} 114Z" fill="#F8FAFC" fill-rule="evenodd"/><path d="M${l+5} 108 Q128 76 ${r-5} 108" stroke="#E2E8F0" stroke-width="1.2" fill="none"/>
            <path d="M${l-3} 94 C${l-4} 64, 102 52, 128 52 C154 52, ${r+4} 64, ${r+3} 94 L${r-2} 96 C${r-4} 69, 152 62, 128 62 C104 62, ${l+4} 69, ${l+2} 96 Z" fill="${color}"/>
          </g>`;
          break;
        case 'niqab':
          inner = `<g data-style="niqab-full">
            <path d="M34 256 C36 212, 56 184, ${l-14} 170 C${l-18} ${topY-2}, 98 ${topY-18}, 128 ${topY-18} C158 ${topY-18}, ${r+18} ${topY-2}, ${r+14} 170 C200 184, 220 212, 222 256 Z M${l+8} 118 C${l+12} 107, 106 105, 128 105 C150 105, ${r-12} 107, ${r-8} 118 C${r-12} 129, 150 132, 128 132 C106 132, ${l+12} 129, ${l+8} 118 Z" fill="${color}" fill-rule="evenodd"/>
            <path d="M98 ${topY-4} C114 ${topY-12}, 142 ${topY-12}, 158 ${topY-4}" stroke="${hi}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
            <path d="M${l+7} 118 C${l+12} 106, 106 104, 128 104 C150 104, ${r-12} 106, ${r-7} 118" stroke="${shDeep}" stroke-width="2.6" fill="none" opacity="0.5"/>
            <path d="M${l+2} 142 Q128 154 ${r-2} 142 M${l-10} 176 Q128 190 ${r+10} 176 M68 214 Q128 232 188 214 M50 242 Q128 256 206 242" stroke="${hiSoft}" stroke-width="2.1" fill="none"/>
          </g>`;
          break;
        case 'burqa':
          inner = `<g data-style="burqa-full">
            <path d="M32 256 C34 210, 54 182, ${l-16} 168 C${l-20} ${topY-6}, 98 ${topY-20}, 128 ${topY-20} C158 ${topY-20}, ${r+20} ${topY-6}, ${r+16} 168 C202 182, 222 210, 224 256 Z" fill="${color}"/>
            <path d="M${l+8} 118 C${l+12} 106, 106 104, 128 104 C150 104, ${r-12} 106, ${r-8} 118 C${r-12} 131, 150 134, 128 134 C106 134, ${l+12} 131, ${l+8} 118 Z" fill="#0F172A" opacity="0.34"/>
            <path d="M${l+14} 114 H${r-14} M${l+12} 120 H${r-12} M${l+14} 126 H${r-14}" stroke="${hiSoft}" stroke-width="1" opacity="0.65"/>
            <path d="M${l+4} 148 Q128 160 ${r-4} 148 M${l-12} 182 Q128 198 ${r+12} 182 M64 218 Q128 236 192 218 M46 244 Q128 258 210 244" stroke="${sh}" stroke-width="2.1" fill="none" opacity="0.36"/>
          </g>`;
          break;
        default: return '';
      }
      return tf ? `<g ${tf}>${inner}</g>` : inner;
    }

    function renderOutfitBack(outfit: string, base: string, shadow: string, accent: string, collar: string, skinBase = '#F3C7AA', sec: OutfitColorMeta | null = null): string {
      const s = sec || { base: collar, shadow: shadow, accent: accent };
      switch (outfit) {
        case 'winter-coat':
          return `<g data-layer="outfit-back" data-outfit="winter-coat">
            <path d="M84 202 C82 178, 98 168, 128 168 C158 168, 174 178, 172 202 Z" fill="${shadow}"/>
            <path d="M88 198 C88 180, 102 172, 128 172 C154 172, 168 180, 168 198 Z" fill="${s.base}" opacity="0.92"/>
          </g>`;
        case 'hoodie':
          return `<g data-layer="outfit-back" data-outfit="hoodie">
            <path d="M84 202 C82 178, 98 164, 128 164 C158 164, 174 178, 172 202 C164 210, 92 210, 84 202 Z" fill="${shadow}"/>
            <path d="M90 202 C90 183, 104 171, 128 171 C152 171, 166 183, 166 202 Z" fill="#1E293B" opacity="0.28"/>
            <path d="M92 200 C102 208, 154 208, 164 200" stroke="${base}" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.35"/>
          </g>`;
        case 'tallit':
          return renderOutfitBack('t-shirt',base,shadow,accent,collar,skinBase,sec)+renderTallitBack();
        case 'turtleneck':
          return `<g data-layer="outfit-back" data-outfit="turtleneck">
            <path d="M100 198 C100 185, 112 182, 128 182 C144 182, 156 185, 156 198 L153 206 C142 199, 114 199, 103 206 Z" fill="${shadow}"/>
          </g>`;
        default:
          // Ordinary shirts and jackets have one front neckline; a separately
          // painted rear crescent creates a floating double collar.
          return '';

      }
    }

    function renderOutfitFront(outfit: string, base: string, shadow: string, accent: string, collar: string, skinBase = '#F3C7AA', sec: OutfitColorMeta | null = null): string {
      const s = sec || { base: collar, shadow: shadow, accent: accent };
      const secBase = s.base || collar;
      const secShadow = s.shadow || shadow;
      const secAccent = s.accent || accent;
      const torsoSideShade = `<path d="M40 256 C44 228, 62 210, 86 203 L94 256 Z" fill="${shadow}" opacity="0.28"/><path d="M216 256 C212 228, 194 210, 170 203 L162 256 Z" fill="${shadow}" opacity="0.28"/>`;
      // The trim and body use identical neckline geometry. Every opening
      // is filled by renderNeck's continuous anatomical chest underlay.
      const crewEdge="M101 198 C110 212,146 212,155 198";
      const vEdge="M103 198 L128 235 L153 198";
      const torso=(middle:string)=>`<path d="M40 256 C44 214,72 198,101 198 ${middle} C184 198,212 214,216 256 Z" fill="${base}"/>${torsoSideShade}`;
      const torsoCrew=torso("C110 212,146 212,155 198");
      const torsoV=torso("L128 218 L155 198");
      const torsoOpen=torso("L128 235 L155 198");
      const torsoHigh=torso("C112 204,144 204,155 198");
      const shirtPanelCrew=`<path data-layer="inset-shirt" d="M101 198 C110 212,146 212,155 198 L147 256 H109 Z" fill="${secBase}"/><path d="${crewEdge}" stroke="${secShadow}" stroke-width="2" fill="none" opacity=".68"/>`;
      const shirtPanelOpen=`<path data-layer="inset-shirt" d="M101 198 L112 191 Q116 215 128 228 Q140 215 144 191 L155 198 L147 256 H109Z" fill="${secBase}"/><path d="M128 229V256" stroke="${secShadow}" stroke-width="1.5"/><circle cx="128" cy="240" r="1.8" fill="${secAccent}" stroke="${secShadow}" stroke-width=".5"/><circle cx="128" cy="252" r="1.8" fill="${secAccent}" stroke="${secShadow}" stroke-width=".5"/><g data-layer="folded-shirt-collar"><path d="M112 191 L122 219 L110 223 L101 201Z M144 191 L134 219 L146 223 L155 201Z" fill="${secBase}" stroke="${secShadow}" stroke-width="1.1" stroke-linejoin="round"/></g>`;
      const shirtPanelButtoned=`<path data-layer="inset-shirt" d="M101 198 L112 190 Q128 196 144 190 L155 198 L147 256 H109Z" fill="${secBase}"/><path d="M128 202V256" stroke="${secShadow}" stroke-width="1.4"/><g data-layer="folded-shirt-collar"><path d="M112 190 L128 201 L117 214 L105 199Z M144 190 L128 201 L139 214 L151 199Z" fill="${secBase}" stroke="${secShadow}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="128" cy="205" r="1.6" fill="${secShadow}"/></g><circle cx="128" cy="223" r="1.7" fill="${secAccent}" stroke="${secShadow}" stroke-width=".5"/><circle cx="128" cy="237" r="1.7" fill="${secAccent}" stroke="${secShadow}" stroke-width=".5"/><circle cx="128" cy="251" r="1.7" fill="${secAccent}" stroke="${secShadow}" stroke-width=".5"/>`;
      // These jacket panels overlap the inner garment all along both shoulder
      // seams. The inner shirt begins at the real collar, never outside the coat.
      const jacketPanels=`<path data-layer="jacket-shell" d="M38 256 Q44 213 101 198 L120 256H38Z M218 256 Q212 213 155 198 L136 256H218Z" fill="${base}"/><path d="M101 198L89 213 100 220 120 256 111 256 82 211Z M155 198L167 213 156 220 136 256 145 256 174 211Z" fill="${shadow}"/><path d="M101 198L89 213 100 220 120 256 M155 198L167 213 156 220 136 256" fill="none" stroke="${accent}" stroke-width="1.1" opacity=".52" stroke-linejoin="round"/>${torsoSideShade}`;

      switch (outfit) {
        case 't-shirt':
          return `<g data-layer="outfit-front" data-outfit="t-shirt">${torsoCrew}
            <path d="${crewEdge}" stroke="${secBase}" stroke-width="5.2" stroke-linecap="butt" fill="none"/>
          </g>`;
        case 'polo':
          return `<g data-layer="outfit-front" data-outfit="polo">
            <path d="M40 256 C44 214, 72 197, 104 197 L111 191 L128 208 L145 191 L152 197 C184 197, 212 214, 216 256 Z" fill="${base}"/>${torsoSideShade}
            <path d="M122.5 210 H133.5 V244 H122.5 Z" fill="${secBase}" stroke="${shadow}" stroke-width="0.6" stroke-linejoin="round"/>
            <path d="M111 191 L128 208 L113 216 L101 199 Z M145 191 L128 208 L143 216 L155 199 Z" fill="${secBase}" stroke="${shadow}" stroke-width="0.8" stroke-linejoin="round"/>
            <circle cx="128" cy="223" r="1.9" fill="${base}"/>
            <circle cx="128" cy="234" r="1.9" fill="${base}"/>
          </g>`;
        case 'blouse':
          return `<g data-layer="outfit-front" data-outfit="blouse">
            <path d="M40 256 C44 214, 72 196, 102 196 C109 216, 118 226, 128 226 C138 226, 147 216, 154 196 C184 196, 212 214, 216 256 Z" fill="${base}"/>${torsoSideShade}
            <path d="M102 196 C109 216, 118 226, 128 226 C138 226, 147 216, 154 196" stroke="${secBase}" stroke-width="3.6" stroke-linecap="round" fill="none"/>
            <path d="M120 227 L128 234 L136 227 L133 236 L128 233 L123 236 Z" fill="${secBase}"/>
            <path d="M128 232 L123 248 M128 232 L133 248" stroke="${secBase}" stroke-width="2.4" stroke-linecap="round"/>
            <path d="M88 206 C92 224, 96 240, 102 256 M168 206 C164 224, 160 240, 154 256" stroke="${shadow}" stroke-width="1.4" opacity="0.28" fill="none"/>
          </g>`;
        case 'winter-coat':
          return `<g data-layer="outfit-front" data-outfit="winter-coat">
            <path d="M36 256 C38 206, 62 184, 96 176 L112 192 L128 202 L144 192 L160 176 C194 184, 218 206, 220 256 Z" fill="${base}"/>
            <path d="M52 214 Q128 228 204 214" stroke="${shadow}" stroke-width="2.4" fill="none" opacity="0.34"/>
            <path d="M44 234 Q128 248 212 234" stroke="${shadow}" stroke-width="2.4" fill="none" opacity="0.34"/>
            <path d="M40 252 Q128 264 216 252" stroke="${shadow}" stroke-width="2.2" fill="none" opacity="0.28"/>
            <path d="M90 176 L116 196 L108 214 C94 206, 84 194, 82 182 Z" fill="${base}"/>
            <path d="M166 176 L140 196 L148 214 C162 206, 172 194, 174 182 Z" fill="${base}"/>
            <path d="M88 176 C96 184, 108 194, 128 202 C148 194, 160 184, 168 176 C172 181, 172 188, 164 195 C154 203, 141 208, 128 210 C115 208, 102 203, 92 195 C84 188, 84 181, 88 176 Z" fill="${secBase}"/>
            <path d="M92 181 C100 188, 112 196, 128 202 C144 196, 156 188, 164 181" stroke="rgba(255,255,255,0.34)" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="4 4" fill="none"/>
            <rect x="124" y="202" width="8" height="54" fill="${shadow}" opacity="0.46"/>
            <line x1="128" y1="202" x2="128" y2="256" stroke="#CBD5E1" stroke-width="1.8" stroke-dasharray="3 2.5"/>
            <rect x="125.5" y="206" width="5" height="9" rx="1.6" fill="#E2E8F0" stroke="#64748B" stroke-width="0.8"/>
            ${torsoSideShade}
          </g>`;
        case 'hoodie':
          return `<g data-layer="outfit-front" data-outfit="hoodie">
            <path d="M40 256 C44 214, 72 198, 95 198 C106 218, 150 218, 161 198 C184 198, 212 214, 216 256 Z" fill="${base}"/>${torsoSideShade}
            <path d="M95 198 C106 218,150 218,161 198" stroke="${shadow}" stroke-width="7.5" stroke-linecap="round" fill="none" opacity="0.52"/>
            <path d="M95 198 C106 218,150 218,161 198" stroke="${base}" stroke-width="4" stroke-linecap="round" fill="none"/>
            <path d="M110 215 C106 226, 105 236, 106 245 M146 215 C150 226, 151 236, 150 245" stroke="${secBase}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
            <circle cx="106" cy="246" r="1.8" fill="${shadow}" opacity="0.55"/>
            <circle cx="150" cy="246" r="1.8" fill="${shadow}" opacity="0.55"/>
            <path d="M98 256 C103 244, 153 244, 158 256" stroke="${shadow}" stroke-width="2" fill="none" opacity="0.28"/>
          </g>`;
        case 'blazer-tshirt':
        case 'blazer':
        case 'jacket':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${shirtPanelCrew}${jacketPanels}</g>`;
        case 'blazer-open-shirt':
        case 'suit-open':
        case 'casual-sports-coat':
        case 'jacket-open-shirt':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${shirtPanelOpen}${jacketPanels}</g>`;
        case 'v-neck':
          return `<g data-layer="outfit-front" data-outfit="v-neck">${torsoOpen}<path d="${vEdge}" stroke="${secBase}" stroke-width="5" fill="none" stroke-linejoin="round"/></g>`;
        case 'robe':
          return `<g data-layer="outfit-front" data-outfit="robe"><path d="M26 256 Q42 210 97 193 Q128 212 159 193 Q214 210 230 256Z" fill="${base}"/><path d="M97 193L144 256H119L82 203 M159 193L112 256" stroke="${secBase}" stroke-width="6" stroke-linejoin="round" fill="none"/><path d="M83 212L73 256 M173 212L183 256" stroke="${shadow}" stroke-width="4" opacity=".6" fill="none"/></g>`;
        case 'sweatshirt':
          return `<g data-layer="outfit-front" data-outfit="sweatshirt">${torsoCrew}<path d="${crewEdge}" stroke="${secBase}" stroke-width="6" fill="none" stroke-linecap="butt"/><path d="${crewEdge}" stroke="${secShadow}" opacity=".6" stroke-width="1.2" stroke-dasharray="2 3" fill="none"/><path d="M71 221 Q83 242 83 256 M185 221 Q173 242 173 256" stroke="${shadow}" stroke-width="2" opacity=".65" fill="none"/></g>`;
        case 'jacket-vneck':
          return `<g data-layer="outfit-front" data-outfit="jacket-vneck"><path data-layer="inset-shirt" d="M101 198 L128 230 L155 198 L147 256H109Z" fill="${secBase}"/><path d="M101 198L128 230L155 198" stroke="${secShadow}" stroke-width="2" fill="none"/>${jacketPanels}</g>`;
        case 'suit-buttoned':
        case 'suit-tie':
        case 'missionary-shirt':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${shirtPanelButtoned}${jacketPanels}</g>`;
        case 'button-down':
        case 'button-up':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${torsoV}
            <path d="M128 216 L128 256" stroke="${shadow}" stroke-width="2"/>
            <circle cx="128" cy="228" r="2.1" fill="${secBase}"/>
            <circle cx="128" cy="242" r="2.1" fill="${secBase}"/>
            <path d="M102 198 L128 216 L110 223 L94 205 Z M154 198 L128 216 L146 223 L162 205 Z" fill="${secBase}" stroke="${shadow}" stroke-width="0.8" stroke-linejoin="round"/>
          </g>`;
        case 'cardigan':
          return `<g data-layer="outfit-front" data-outfit="cardigan">${torsoOpen}
            <path d="M102 198 C110 212, 146 212, 154 198 L128 248 Z" fill="${secBase}"/>
            <path d="M99 198 L128 250 L157 198" stroke="${shadow}" stroke-width="7" stroke-linecap="round" fill="none"/>
          </g>`;
        case 'tallit':
          return renderOutfitFront('t-shirt',base,shadow,accent,collar,skinBase,sec)+renderTallitFront();
        case 'scholarly-robe':
        case 'pastor-robe': {
          const stoleCol = '#C99B3B';
          const stoleShade = '#926F1E';
          const stoleStripe = 'rgba(254,240,138,0.48)';
          return `<g data-layer="outfit-front" data-outfit="${outfit}">
            <path d="M40 256 C44 214, 72 197, 128 197 C184 197, 212 214, 216 256 Z" fill="${base}"/>${torsoSideShade}
            <path d="M98 197 C112 216, 144 216, 158 197 L152 256 L104 256 Z" fill="#F8FAFC" opacity="0.96"/>
            <path d="M106 198 C116 213, 140 213, 150 198" stroke="${secBase}" stroke-width="2.2" fill="none" opacity="0.72"/>
            <path d="M96 192 C104 212, 152 212, 160 192 C170 196, 180 204, 184 218 C176 232, 166 244, 158 256 L138 256 C144 240, 148 228, 148 214 C138 220, 118 220, 108 214 C108 228, 112 240, 118 256 L98 256 C90 244, 80 232, 72 218 C76 204, 86 196, 96 192 Z" fill="${stoleCol}" stroke="${stoleShade}" stroke-width="1" stroke-linejoin="round"/>
            <path d="M84 206 C92 222, 100 238, 107 256 M172 206 C164 222, 156 238, 149 256" stroke="${stoleStripe}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
            <path d="M100 198 C112 216, 144 216, 156 198" stroke="${stoleStripe}" stroke-width="1.4" fill="none" stroke-linecap="round" opacity="0.82"/>
            <path d="M77 212 C86 226, 94 241, 101 256 M179 212 C170 226, 162 241, 155 256" stroke="rgba(255,255,255,0.2)" stroke-width="1.2" fill="none" stroke-linecap="round"/>
          </g>`;
        }
        case 'clerical-shirt':
        case 'cassock':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${torsoHigh}
            <path data-layer="raised-clerical-collar" d="M110 189 Q128 196 146 189 L152 200 L152 218 Q128 222 104 218 L104 200 Z" fill="${base}"/>
            <path d="M110 189 Q128 196 146 189 L149 202 Q128 210 107 202 Z" fill="${shadow}" stroke="${base}" stroke-width="1"/>
            <rect x="117" y="193" width="22" height="10" rx="2" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.9"/>
            <path d="M128 214 L128 256" stroke="${shadow}" stroke-width="1.8"/>
            <circle cx="128" cy="224" r="1.9" fill="${secBase}"/>
            <circle cx="128" cy="238" r="1.9" fill="${secBase}"/>
          </g>`;
        case 'kittel':
        case 'thobe':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${torsoHigh}
            <path d="M104 198 L128 207 L152 198" stroke="${secBase}" stroke-width="4" stroke-linecap="round" fill="none"/>
            <path d="M128 207 V250" stroke="${secBase}" stroke-width="2.6"/>
            <circle cx="128" cy="220" r="1.8" fill="${shadow}"/>
            <circle cx="128" cy="234" r="1.8" fill="${shadow}"/>
          </g>`;
        case 'abaya':
        case 'burqa':
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${torsoHigh}
            <path d="M100 198 L128 214 L156 198" stroke="${secBase}" stroke-width="3.5" stroke-linecap="round" fill="none"/>
            <path d="M128 214 V256" stroke="${secBase}" stroke-width="2.2" opacity="0.7"/>
          </g>`;
        case 'turtleneck':
          return `<g data-layer="outfit-front" data-outfit="turtleneck">
            <path d="M40 256 C44 214, 72 197, 102 197 L154 197 C184 197, 212 214, 216 256 Z" fill="${base}"/>${torsoSideShade}
            <path d="M102 186 C110 184, 146 184, 154 186 L157 207 C144 212, 112 212, 99 207 Z" fill="${base}" stroke="rgba(15,23,42,0.22)" stroke-width="0.9"/>
            <path d="M103 192 C116 196, 140 196, 153 192 M101 198 C116 202, 140 202, 155 198 M100 204 C116 208, 140 208, 156 204" stroke="rgba(255,255,255,0.16)" stroke-width="1.1" fill="none" stroke-linecap="round"/>
            <path d="M110 186 L109 207 M120 186 L120 208 M136 186 L136 208 M146 186 L147 207" stroke="rgba(15,23,42,0.22)" stroke-width="0.9" opacity="0.55"/>
          </g>`;
        case 'sweater':
        default:
          return `<g data-layer="outfit-front" data-outfit="${outfit}">${torsoCrew}
            <path d="${crewEdge}" stroke="${secBase}" stroke-width="5" stroke-linecap="butt" fill="none"/>
          </g>`;
      }
    }

    function renderOutfit(outfit: string, base: string, shadow: string, accent: string, collar: string, skinBase = '#F3C7AA', sec: OutfitColorMeta | null = null): string {
      return renderOutfitBack(outfit, base, shadow, accent, collar, skinBase, sec) + renderOutfitFront(outfit, base, shadow, accent, collar, skinBase, sec);
    }

    function renderWrinkles(type: string, intensity: string, skinShadow: string, m: FaceMetrics): string {
      if (!type || type === 'none') return '';
      const op = intensity === 'light' ? 0.09 : intensity === 'strong' ? 0.30 : 0.18;
      const strokeC = '#000000';
      const dx = m.rx - 46;
      const lx = 96 - dx * 0.2, rx = 160 + dx * 0.2;
      const parts = [];
      if (type === 'forehead' || type === 'full-aged') {
        parts.push(`<path d="M102 88 Q128 83 154 88" stroke="${strokeC}" stroke-width="1.25" stroke-linecap="round" fill="none"/>`);
        parts.push(`<path d="M106 96 Q128 92 150 96" stroke="${strokeC}" stroke-width="1.15" stroke-linecap="round" fill="none"/>`);
        if (type === 'full-aged') {
          parts.push(`<path d="M112 81 Q128 78 144 81" stroke="${strokeC}" stroke-width="1.1" stroke-linecap="round" fill="none"/>`);
        }
      }
      if (type === 'crows-feet' || type === 'full-aged') {
        const el = RIG.EYE_LX - 10, er = RIG.EYE_RX + 10, ey = RIG.EYE_Y;
        parts.push(`<path d="M${el} ${ey-2.5} L${el-5} ${ey-5} M${el} ${ey} L${el-6} ${ey} M${el} ${ey+2.5} L${el-5} ${ey+5}" stroke="${strokeC}" stroke-width="1.05" stroke-linecap="round" fill="none"/>`);
        parts.push(`<path d="M${er} ${ey-2.5} L${er+5} ${ey-5} M${er} ${ey} L${er+6} ${ey} M${er} ${ey+2.5} L${er+5} ${ey+5}" stroke="${strokeC}" stroke-width="1.05" stroke-linecap="round" fill="none"/>`);
      }
      if (type === 'smile-lines' || type === 'full-aged') {
        parts.push(`<path d="M109 139 C100 148, 98 159, 103 168" stroke="${strokeC}" stroke-width="1.2" stroke-linecap="round" fill="none"/>`);
        parts.push(`<path d="M147 139 C156 148, 158 159, 153 168" stroke="${strokeC}" stroke-width="1.2" stroke-linecap="round" fill="none"/>`);
      }
      if (type === 'full-aged') {
        parts.push(`<path d="M99 131 Q110 136 119 131" stroke="${strokeC}" stroke-width="1.1" stroke-linecap="round" fill="none" opacity="0.75"/>`);
        parts.push(`<path d="M137 131 Q146 136 157 131" stroke="${strokeC}" stroke-width="1.1" stroke-linecap="round" fill="none" opacity="0.75"/>`);
        parts.push(`<path d="M113 190 Q128 195 143 190" stroke="${strokeC}" stroke-width="1.15" stroke-linecap="round" fill="none" opacity="0.65"/>`);
      }
      return `<g data-layer="wrinkles" opacity="${op}">${parts.join('')}</g>`;
    }

    function renderFreckles(density: string, skinShadow: string, m: FaceMetrics, thumbnail=false): string {
      if (!density || density === 'none') return '';
      const basePts = [
        [102,134,1.3],[107,138,1.1],[112,135,1.2],[144,135,1.2],[149,138,1.1],[154,134,1.3],
        [124,132,1.0],[132,132,1.0]
      ];
      const medPts = [
        [98,139,1.1],[104,142,1.2],[110,141,1.0],[116,138,1.1],
        [140,138,1.1],[146,141,1.0],[152,142,1.2],[158,139,1.1],
        [128,130,0.95]
      ];
      const heavyPts = [
        [94,135,1.15],[96,143,1.05],[101,146,1.1],[109,145,0.95],[118,141,1.0],
        [138,141,1.0],[147,145,0.95],[155,146,1.1],[160,143,1.05],[162,135,1.15],
        [121,134,0.9],[135,134,0.9]
      ];
      const count=Number(density.split('-')[0]);
      const detailed=[6,12,18,24].includes(count);
      const pts = detailed?[...basePts,...medPts,...heavyPts].slice(0,count):density === 'light' ? basePts : density === 'medium' ? [...basePts, ...medPts] : [...basePts, ...medPts, ...heavyPts];
      return `<g data-layer="freckles" fill="${thumbnail?'#664338':skinShadow}" opacity="${thumbnail?.92:detailed?(density.endsWith('-dark')?.89:.65):.77}">${pts.map(([x,y,r]) => `<circle data-portrait-freckle="detail" cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
    }

    function renderMole(mole: string, m: FaceMetrics): string {
      if (!mole || mole === 'none') return '';
      const dx = (m.rx - 46) * 0.35;
      const pos = mole === 'left-cheek' ? [102 - dx, 146] : mole === 'right-cheek' ? [154 + dx, 146] : mole==='under-lip'?[135,169]:mole==='upper-cheek'?[151+dx,133]:[139, 150];
      return `<g data-layer="mole"><circle cx="${pos[0]}" cy="${pos[1]}" r="2.2" fill="#3B2418"/><circle cx="${pos[0]-0.6}" cy="${pos[1]-0.6}" r="0.6" fill="rgba(255,255,255,0.28)"/></g>`;
    }

    function renderAgeTexture(stage: string, skinShadow: string, m: FaceMetrics): string {
      if (!stage || stage === 'youth'||stage==='no-blush') return '';
      if (stage === 'light-texture') {
        return `<g data-layer="age-texture" opacity="0.22" fill="${skinShadow}"><circle cx="101" cy="136" r="0.9"/><circle cx="108" cy="144" r="0.8"/><circle cx="155" cy="136" r="0.9"/><circle cx="148" cy="144" r="0.8"/><path d="M108 144 Q103 153 106 161 M148 144 Q153 153 150 161" stroke="${skinShadow}" stroke-width="0.9" fill="none" stroke-linecap="round"/></g>`;
      }
      if (stage === 'weathered') {
        return `<g data-layer="age-texture" opacity="0.32" fill="${skinShadow}"><circle cx="98" cy="134" r="0.95"/><circle cx="105" cy="141" r="0.85"/><circle cx="111" cy="137" r="0.8"/><circle cx="145" cy="137" r="0.8"/><circle cx="151" cy="141" r="0.85"/><circle cx="158" cy="134" r="0.95"/><circle cx="102" cy="150" r="0.85"/><circle cx="154" cy="150" r="0.85"/><path d="M99 131 Q110 136 119 131 M137 131 Q146 136 157 131" stroke="${skinShadow}" stroke-width="1.0" fill="none" stroke-linecap="round"/><path d="M106 95 Q128 91 150 95 M108 100 Q128 97 148 100 M97 122 l-4 4 M97 126 l-3 5 M159 122 l4 4 M159 126 l3 5" stroke="${skinShadow}" stroke-width="0.85" fill="none" stroke-linecap="round"/></g>`;
      }
      if (stage === 'elder') {
        return `<g data-layer="age-texture" opacity="0.44" fill="${skinShadow}"><circle cx="97" cy="133" r="1.0"/><circle cx="104" cy="141" r="0.9"/><circle cx="111" cy="145" r="0.85"/><circle cx="145" cy="145" r="0.85"/><circle cx="152" cy="141" r="0.9"/><circle cx="159" cy="133" r="1.0"/><circle cx="100" cy="154" r="0.9"/><circle cx="156" cy="154" r="0.9"/><path d="M104 89 Q128 84 152 89 M107 97 Q128 93 149 97 M110 103 Q128 100 146 103 M97 120 l-6 5 M97 125 l-5 7 M97 129 l-3 7 M159 120 l6 5 M159 125 l5 7 M159 129 l3 7" stroke="${skinShadow}" stroke-width="1.05" fill="none" stroke-linecap="round"/><path d="M98 131 Q110 137 120 131 M136 131 Q146 137 158 131" stroke="${skinShadow}" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M108 140 Q100 152 104 166 M148 140 Q156 152 152 166" stroke="${skinShadow}" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M114 191 Q128 195 142 191" stroke="${skinShadow}" stroke-width="1.0" fill="none" stroke-linecap="round"/></g>`;
      }
      return '';
    }

    function renderScar(scar: string, skinShadow: string, m: FaceMetrics, idPrefix = 'sc'): string {
      if (!scar || scar === 'none') return '';
      const legacy:Record<string,string> = { 'brow-cut': 'temple', 'cheek': 'outer-cheek', 'nose-bridge': 'jawline' };
      const k = legacy[scar] || scar;
      const dx = (m.rx - 46) * 0.35;
      if (k === 'temple') {
        const tx = 95 - dx;
        return `<g data-layer="scar" data-mark="temple" stroke-linecap="round" fill="none"><path d="M${tx} 85 L${tx+8} 96" stroke="#4A2520" stroke-width="2.6" opacity="0.58"/><path d="M${tx+0.5} 85.4 L${tx+8.5} 96.4" stroke="#F8D8D4" stroke-width="1.5" opacity="0.94"/></g>`;
      }
      if (k === 'outer-cheek') {
        const cx = 158 + dx;
        return `<g data-layer="scar" data-mark="outer-cheek" stroke-linecap="round" fill="none"><path d="M${cx-7} 146 L${cx+5} 153" stroke="#4A2520" stroke-width="2.6" opacity="0.58"/><path d="M${cx-6.5} 146.5 L${cx+5.5} 153.5" stroke="#F8D8D4" stroke-width="1.5" opacity="0.94"/><path d="M${cx-2} 146 L${cx-4} 151 M${cx+2} 149 L${cx} 154" stroke="#4A2520" stroke-width="1.05" opacity="0.52"/></g>`;
      }
      if (k === 'jawline') {
        const jx = 148 + dx * 0.8;
        return `<g data-layer="scar" data-mark="jawline" stroke-linecap="round" fill="none"><path d="M${jx-8} 166 Q${jx-1} 171 ${jx+6} 169" stroke="#4A2520" stroke-width="2.5" opacity="0.56"/><path d="M${jx-7.5} 166.5 Q${jx-0.5} 171.5 ${jx+6.5} 169.5" stroke="#F8D8D4" stroke-width="1.45" opacity="0.92"/></g>`;
      }
      if (k === 'black-eye') {
        const gid = `${idPrefix}-be`;
        return `<g data-layer="scar" data-mark="black-eye"><defs><radialGradient id="${gid}" cx="50%" cy="52%" r="52%"><stop offset="0%" stop-color="#3B2F4A" stop-opacity="0.58"/><stop offset="55%" stop-color="#4C3B63" stop-opacity="0.34"/><stop offset="100%" stop-color="#4C3B63" stop-opacity="0"/></radialGradient></defs><ellipse cx="146" cy="126" rx="15" ry="11" fill="url(#${gid})"/><ellipse cx="146" cy="129.5" rx="11.5" ry="5.5" fill="#2E3654" opacity="0.22"/></g>`;
      }
      if (k === 'vitiligo-light') {
        return `<g data-layer="scar" data-mark="vitiligo-light" fill="#FFF7EE" opacity="0.46"><path d="M92 135 C95 129, 104 132, 102 140 C100 146, 93 143, 92 135 Z"/><path d="M122 173 C127 170, 134 172, 132 177 C130 181, 121 178, 122 173 Z" opacity="0.65"/></g>`;
      }
      if (k === 'vitiligo-medium' || k === 'vitiligo') {
        return `<g data-layer="scar" data-mark="vitiligo-medium" fill="#FFF7EE" opacity="0.54"><path d="M90 132 C94 124, 108 128, 106 140 C104 150, 91 146, 90 132 Z"/><path d="M138 82 C148 79, 158 88, 152 98 C146 105, 134 96, 138 82 Z" opacity="0.72"/><path d="M118 172 C126 168, 138 171, 135 178 C131 184, 117 180, 118 172 Z" opacity="0.68"/></g>`;
      }
      if (k === 'vitiligo-heavy') {
        return `<g data-layer="scar" data-mark="vitiligo-heavy" fill="#FFF7EE" opacity="0.62"><path d="M86 126 C92 115, 112 120, 111 139 C110 156, 90 154, 86 126 Z"/><path d="M135 76 C151 73, 166 86, 158 103 C150 113, 131 101, 135 76 Z" opacity="0.82"/><path d="M142 134 C150 128, 166 132, 164 148 C161 160, 143 156, 142 134 Z" opacity="0.72"/><path d="M112 169 C124 163, 144 167, 140 180 C134 188, 110 184, 112 169 Z" opacity="0.76"/><path d="M114 190 C122 186, 132 190, 129 197 C124 202, 112 198, 114 190 Z" opacity="0.64"/></g>`;
      }
      return '';
    }

    function renderTallitBack(): string {
      return `<g data-layer="tallit-back"><path d="M77 209 Q88 191 106 187 Q128 196 150 187 Q168 191 179 209 L160 222 Q128 203 96 222Z" fill="#E8E4D9" stroke="#D5D0C2" stroke-width="1.1"/></g>`;
    }

    function renderTallitFront(): string {
      // Two hanging panels over the shoulders, without a band across the neck.
      const left=`<path d="M96 194 Q86 198 70 209 L77 246 Q91 254 111 248 L107 207 Q98 202 96 194Z" fill="#FDFCF5" stroke="#D8D5C9" stroke-width="1.2"/><path d="M75 225 Q90 230 109 227 M76 232 Q91 237 110 234" stroke="#254777" stroke-width="5" fill="none"/><path d="M77 240 Q92 245 110 242" stroke="#254777" stroke-width="1.7" fill="none"/>${[79,86,93,100,107].map((x,i)=>`<path d="M${x} ${248+(i===2?3:0)}q-2 5 0 10" stroke="#F5EFE0" stroke-width="2.2" stroke-linecap="round" fill="none"/>`).join('')}`;
      return `<g data-layer="tallit-accessory" data-drape="front-panels">${left}<g transform="translate(256 0) scale(-1 1)">${left}</g></g>`;
    }

    function renderExtras(extras: readonly string[], m: FaceMetrics, sec: OutfitColorMeta | null = null, mode = 'front', earSize = 'medium', outfit = ''): string {
      const tieColor = (sec && sec.base) ? sec.base : '#1E3A5F';
      const tieShadow = (sec && sec.shadow) ? sec.shadow : '#0F172A';
      const l = 128 - m.rx, r = 128 + m.rx;
      const active = new Set((extras || []).filter(e => e !== 'none'));
      const hasScarf = active.has('scarf');
      const earL = RIG.CX - m.earX, earR = RIG.CX + m.earX;
      const earLobeY=RIG.EARLOBE_Y+(earSize==='small'?-3:earSize==='large'?3:0);
      const parts = [];
      if (mode === 'behind') {
        if (active.has('angel-wings')) {
          const feather=(x:number,y:number,len:number,width:number,angle:number,fill:string)=>`<path data-feather="true" d="M0 0 C${-width*.65} ${-len*.18} ${-width*.7} ${-len*.72} 0 ${-len} C${width*.7} ${-len*.72} ${width*.65} ${-len*.18} 0 0Z" transform="translate(${x} ${y}) rotate(${angle})" fill="${fill}" stroke="#CBD5E1" stroke-width="1.15" stroke-linejoin="round"/>`;
          const left=`<path d="M94 213 C63 215 37 190 22 161 C12 141 18 128 25 138 C45 168 66 177 92 181 Q105 191 94 213Z" fill="#E4EAF2" stroke="#CBD5E1" stroke-width="1.4"/>${[
            [49,198,69,15,-36],[58,207,68,15,-43],[67,213,60,15,-46],[77,218,53,15,-52],[87,220,45,14,-56],
            [57,188,44,15,-36],[67,196,42,15,-42],[77,204,38,15,-48],[87,211,31,14,-52],
            [73,188,25,14,-44],[83,195,24,14,-49],[93,204,21,12,-52]
          ].map(([x,y,len,w,angle],i)=>feather(x,y,len,w,angle,i<5?'#F8FAFC':'#FFFFFF')).join('')}`;
          parts.push(`<g data-layer="angel-wings" data-art="layered-feathers">${left}<g transform="translate(256 0) scale(-1 1)">${left}</g></g>`);
        }
        if (active.has('demon-wings')) {
          parts.push(`<g data-layer="demon-wings">
            <path d="M88 206 L64 166 L10 156 L22 178 C16 186, 18 196, 26 202 C20 210, 24 220, 34 222 C36 230, 44 236, 54 232 C66 236, 78 226, 92 218 Z" fill="#3F1D2E" stroke="#18181B" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M82 206 L62 176 L26 168 L38 192 C48 198, 64 208, 78 216 Z" fill="#7F1D1D" opacity="0.72"/>
            <path d="M64 166 L46 218 M64 166 L26 202" stroke="#18181B" stroke-width="1.6" stroke-linecap="round" fill="none"/>
            <path d="M168 206 L192 166 L246 156 L234 178 C240 186, 238 196, 230 202 C236 210, 232 220, 222 222 C220 230, 212 236, 202 232 C190 236, 178 226, 164 218 Z" fill="#3F1D2E" stroke="#18181B" stroke-width="1.8" stroke-linejoin="round"/>
            <path d="M174 206 L194 176 L230 168 L218 192 C208 198, 192 208, 178 216 Z" fill="#7F1D1D" opacity="0.72"/>
            <path d="M192 166 L210 218 M192 166 L230 202" stroke="#18181B" stroke-width="1.6" stroke-linecap="round" fill="none"/>
          </g>`);
        }
        return parts.join('');
      }
      if(active.has('tallit')) parts.push(renderTallitFront());
      if(active.has('earbuds')){
        parts.push(`<g data-layer="earbuds" data-portrait-audio="earbuds"><rect x="${earL-2}" y="122" width="6" height="13" rx="3" fill="#FBFDFF" stroke="#9CA3AF" stroke-width=".8"/><rect x="${earR-4}" y="122" width="6" height="13" rx="3" fill="#FBFDFF" stroke="#9CA3AF" stroke-width=".8"/><path d="M${earL+1} 133v5M${earR-1} 133v5" stroke="#E2E8F0" stroke-width="3.2" stroke-linecap="round"/></g>`);
      }
      if (active.has('earrings')) {
        parts.push(`<g fill="#E5B94C" stroke="#B78926" stroke-width="0.9"><circle cx="${earL}" cy="${earLobeY}" r="3.6"/><circle cx="${earR}" cy="${earLobeY}" r="3.6"/><circle cx="${earL-1}" cy="${earLobeY-1}" r="1.1" fill="#FFF7D6" stroke="none"/><circle cx="${earR-1}" cy="${earLobeY-1}" r="1.1" fill="#FFF7D6" stroke="none"/></g>`);
      }
      if (hasScarf) {
        parts.push(`<g data-layer="scarf" data-portrait-neckwear="scarf">
          <path d="M93 216 C90 230, 88 244, 90 258 L111 258 C115 244, 115 230, 111 216 Z" fill="#9E3131"/>
          <path d="M88 196 C104 210, 152 210, 168 196 C172 204, 170 215, 162 221 C144 231, 112 231, 94 221 C86 215, 84 204, 88 196 Z" fill="#C94F4F"/>
          <path d="M91 205 C110 217, 146 217, 165 205" stroke="rgba(255,255,255,0.26)" stroke-width="2.1" stroke-linecap="round" fill="none"/>
          <path d="M93 214 C112 224, 144 224, 163 214" stroke="rgba(15,23,42,0.16)" stroke-width="1.8" stroke-linecap="round" fill="none"/>
        </g>`);
      }
      if (active.has('necklace')) {
        const ny = hasScarf ? 231 : 216, topY = hasScarf ? 212 : 198;
        parts.push(`<g fill="none"><path d="M108 ${topY} C116 ${ny+2}, 140 ${ny+2}, 148 ${topY}" stroke="#E5B94C" stroke-width="2.1" stroke-linecap="round"/><circle cx="128" cy="${ny}" r="4.2" fill="#E5B94C" stroke="#B78926" stroke-width="1"/><circle cx="126.9" cy="${ny-1.1}" r="1.1" fill="#FFF8DB"/></g>`);
      }
      if (active.has('pins')) {
        parts.push(`<g transform="translate(${RIG.PIN_X}, ${RIG.PIN_Y})"><circle cx="0" cy="0" r="7.5" fill="#1A73E8" stroke="#FFFFFF" stroke-width="1.8"/><path d="M-2.8 -2.8 L2.8 2.8 M2.8 -2.8 L-2.8 2.8" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/></g>`);
      }
      if (active.has('book-badge')) {
        parts.push(`<g transform="translate(202, 202)"><circle cx="0" cy="0" r="23" fill="#FFFFFF" stroke="#E0E3EB" stroke-width="2"/><path d="M-10 -6.5 C-5.5 -9.5, -2 -8.5, 0 -5.5 C2 -8.5, 5.5 -9.5, 10 -6.5 L10 7.5 C5.5 4.5, 2 5.5, 0 8.5 C-2 5.5, -5.5 4.5, -10 7.5 Z" fill="rgba(26,115,232,0.16)" stroke="#1A73E8" stroke-width="1.9" stroke-linejoin="round"/><path d="M0 -5.5 L0 8.5" stroke="#1A73E8" stroke-width="1.9"/></g>`);
      }
      if (active.has('sparkles')) {
        parts.push(`<g fill="#FFFFFF" opacity="0.92"><path d="M54 58 L57 67 L66 70 L57 73 L54 82 L51 73 L42 70 L51 67 Z"/><path d="M202 52 L204 58 L210 60 L204 62 L202 68 L200 62 L194 60 L200 58 Z" opacity="0.82"/><circle cx="192" cy="82" r="2.8" opacity="0.72"/></g>`);
      }
      if (active.has('earring-hoop')) {
        parts.push(`<g fill="none" stroke="#E5B94C" stroke-width="2.4"><circle cx="${earL}" cy="${earLobeY+4}" r="6.2"/><circle cx="${earR}" cy="${earLobeY+4}" r="6.2"/></g>`);
      }
      if (active.has('earring-drop')) {
        parts.push(`<g><line x1="${earL}" y1="${earLobeY}" x2="${earL}" y2="${earLobeY+8}" stroke="#B78926" stroke-width="1.4"/><path d="M${earL} ${earLobeY+6} L${earL-3.5} ${earLobeY+12} L${earL} ${earLobeY+17} L${earL+3.5} ${earLobeY+12} Z" fill="#60A5FA" stroke="#1D4ED8" stroke-width="0.9"/><line x1="${earR}" y1="${earLobeY}" x2="${earR}" y2="${earLobeY+8}" stroke="#B78926" stroke-width="1.4"/><path d="M${earR} ${earLobeY+6} L${earR-3.5} ${earLobeY+12} L${earR} ${earLobeY+17} L${earR+3.5} ${earLobeY+12} Z" fill="#60A5FA" stroke="#1D4ED8" stroke-width="0.9"/></g>`);
      }
      if (active.has('gauge-medium')) {
        parts.push(`<g><circle cx="${earL}" cy="${earLobeY}" r="5.2" fill="#1E293B" stroke="#94A3B8" stroke-width="1.6"/><circle cx="${earL}" cy="${earLobeY}" r="2.6" fill="rgba(255,255,255,0.22)"/><circle cx="${earR}" cy="${earLobeY}" r="5.2" fill="#1E293B" stroke="#94A3B8" stroke-width="1.6"/><circle cx="${earR}" cy="${earLobeY}" r="2.6" fill="rgba(255,255,255,0.22)"/></g>`);
      }
      if (active.has('gauge-large')) {
        parts.push(`<g><circle cx="${earL}" cy="${earLobeY+1}" r="7.4" fill="#0F172A" stroke="#CBD5E1" stroke-width="2"/><circle cx="${earL}" cy="${earLobeY+1}" r="4.2" fill="rgba(255,255,255,0.18)"/><circle cx="${earR}" cy="${earLobeY+1}" r="7.4" fill="#0F172A" stroke="#CBD5E1" stroke-width="2"/><circle cx="${earR}" cy="${earLobeY+1}" r="4.2" fill="rgba(255,255,255,0.18)"/></g>`);
      }
      if (active.has('necklace-chain')) {
        parts.push(`<g fill="none"><path d="M107 198 C116 218, 140 218, 149 198" stroke="#CBD5E1" stroke-width="3.4" stroke-dasharray="3 1.5" stroke-linecap="round"/><path d="M107 198 C116 218, 140 218, 149 198" stroke="#94A3B8" stroke-width="1" stroke-linecap="round"/></g>`);
      }
      if (active.has('necklace-cross')) {
        parts.push(`<g><path d="M108 198 C116 217, 140 217, 148 198" stroke="#E5B94C" stroke-width="2" fill="none"/><path d="M128 212 V229 M122 217 H134" stroke="#E5B94C" stroke-width="3.2" stroke-linecap="round"/><path d="M128 212 V229 M122 217 H134" stroke="#FFF7D6" stroke-width="1" stroke-linecap="round" opacity="0.65"/></g>`);
      }
      if (active.has('necklace-star-of-david')) {
        parts.push(`<g><path d="M108 198 C116 217, 140 217, 148 198" stroke="#E5B94C" stroke-width="1.9" fill="none"/><g transform="translate(128,221)" fill="none" stroke="#E5B94C" stroke-width="1.9" stroke-linejoin="round"><polygon points="0,-7.5 6.5,3.8 -6.5,3.8"/><polygon points="0,7.5 6.5,-3.8 -6.5,-3.8"/></g></g>`);
      }
      if (active.has('necklace-crescent-moon')) {
        parts.push(`<g><path d="M108 198 C116 217, 140 217, 148 198" stroke="#E5B94C" stroke-width="1.9" fill="none"/><path d="M131 213 C124 213, 121 219, 124 225 C127 229, 134 228, 136 223 C131 226, 126 223, 127 218 C127.5 215, 129.5 213.5, 131 213 Z" fill="#E5B94C"/></g>`);
      }
      if (active.has('headphones')) {
        parts.push(`<g data-layer="headphones" data-portrait-audio="headphones"><path d="M${earL-3} ${RIG.EAR_Y-2} C${earL-6} 54, ${earR+6} 54, ${earR+3} ${RIG.EAR_Y-2}" stroke="#1E293B" stroke-width="7.5" fill="none" stroke-linecap="round"/><path d="M${earL-3} ${RIG.EAR_Y-2} C${earL-6} 54, ${earR+6} 54, ${earR+3} ${RIG.EAR_Y-2}" stroke="#475569" stroke-width="2.2" fill="none" stroke-linecap="round"/><rect x="${earL-10}" y="${RIG.EAR_Y-16}" width="13" height="30" rx="6" fill="#0F172A" stroke="#64748B" stroke-width="1.5"/><rect x="${earR-3}" y="${RIG.EAR_Y-16}" width="13" height="30" rx="6" fill="#0F172A" stroke="#64748B" stroke-width="1.5"/></g>`);
      }
      if (active.has('hearing-aid')) {
        parts.push(`<g data-layer="hearing-aid" data-portrait-audio="hearing-aid"><path d="M${earL-5} ${RIG.EAR_Y-8} C${earL-10} ${RIG.EAR_Y-2}, ${earL-9} ${RIG.EAR_Y+8}, ${earL-3} ${RIG.EAR_Y+10}" stroke="#38BDF8" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="${earL-1}" cy="${RIG.EAR_Y+4}" r="2.8" fill="#E2E8F0" stroke="#475569" stroke-width="0.9"/><path d="M${earR+5} ${RIG.EAR_Y-8} C${earR+10} ${RIG.EAR_Y-2}, ${earR+9} ${RIG.EAR_Y+8}, ${earR+3} ${RIG.EAR_Y+10}" stroke="#38BDF8" stroke-width="3.2" fill="none" stroke-linecap="round"/><circle cx="${earR+1}" cy="${RIG.EAR_Y+4}" r="2.8" fill="#E2E8F0" stroke="#475569" stroke-width="0.9"/></g>`);
      }
      if (active.has('hair-clip')) {
        parts.push(`<g transform="translate(${RIG.CX - m.rx + 18}, ${m.crownY + 26}) rotate(-18)"><rect x="-10" y="-3.2" width="20" height="6.4" rx="3.2" fill="#EC4899" stroke="#BE185D" stroke-width="1"/><circle cx="-4" cy="0" r="1.6" fill="#FDE68A"/><circle cx="3" cy="0" r="1.6" fill="#FFFFFF" opacity="0.85"/></g>`);
      }
      if (active.has('eye-patch')) {
        const lx = RIG.CX - 18, y = RIG.EYE_Y;
        const crownL = 128 - m.rx + 2, crownR = 128 + m.rx - 2;
        parts.push(`<g data-layer="eye-patch"><path d="M${crownL-1} ${m.crownY+48} L${lx-10} ${y-6} M${lx+10} ${y-4} C128 ${y-14}, 152 ${m.crownY+24}, ${crownR+1} ${m.crownY+44}" stroke="#0F172A" stroke-width="3.2" stroke-linecap="round" fill="none"/><path d="M${lx-11} ${y-5} C${lx-11} ${y-11}, ${lx+11} ${y-11}, ${lx+11} ${y-4} C${lx+11} ${y+6}, ${lx+5} ${y+11}, ${lx} ${y+11} C${lx-6} ${y+11}, ${lx-11} ${y+6}, ${lx-11} ${y-5} Z" fill="#1E293B" stroke="#0F172A" stroke-width="1.3"/><path d="M${lx-6} ${y-4} C${lx-2} ${y-8}, ${lx+5} ${y-7}, ${lx+7} ${y-3}" stroke="rgba(255,255,255,0.22)" stroke-width="1.6" stroke-linecap="round" fill="none"/></g>`);
      }
      // Keep knot seated at the actual neckline; open collars use a loose
      // loop over the neck and a lower knot, not a detached knot on skin.
      const formal=['suit-buttoned','suit-tie','missionary-shirt'].includes(outfit);
      const open=['blazer-open-shirt','suit-open','casual-sports-coat','jacket-open-shirt'].includes(outfit);
      const neckY=formal?199:outfit==='polo'?208:['button-down','button-up'].includes(outfit)?216:open?218:205;
      const tieShift=neckY-205;
      const looseBand=(color:string)=>open?`<path d="M113 191 Q116 207 128 218 Q140 207 143 191" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`:'';
      const drawTie = (tFill:string, tKnot:string, tStroke:string, tSheen:string, layerName:string) => `<g data-layer="${layerName}" data-portrait-neckwear="necktie" data-collar-anchor="${neckY}">${looseBand(tKnot)}<g transform="translate(0 ${tieShift})">
          <path d="M122 219 L134 219 L142 262 L114 262 Z" fill="${tFill}" stroke="${tStroke}" stroke-width="1.1" stroke-linejoin="round"/>
          <path d="M125 220 L121 262 M131 220 L135 262" stroke="rgba(0,0,0,0.10)" stroke-width="1.2" fill="none"/>
          <path d="M128 220 L128 262" stroke="${tSheen}" stroke-width="1.6" opacity="0.72"/>
          <path d="M118 205 L138 205 L134 219 L122 219 Z" fill="${tKnot}" stroke="${tStroke}" stroke-width="1.1" stroke-linejoin="round"/>
          <path d="M121 209 C125 211, 131 211, 135 209" stroke="${tSheen}" stroke-width="1.3" stroke-linecap="round" fill="none" opacity="0.78"/>
          <path d="M126.5 216 L128 219 L129.5 216" stroke="rgba(0,0,0,0.26)" stroke-width="1.1" fill="none" stroke-linecap="round"/>
        </g></g>`;
      if (active.has('necktie')) parts.push(drawTie(tieColor, tieShadow, 'rgba(15,23,42,0.24)', 'rgba(255,255,255,0.24)', 'necktie'));
      if (active.has('necktie-red')) parts.push(drawTie('#DC2626', '#991B1B', 'rgba(127,29,29,0.42)', 'rgba(255,255,255,0.30)', 'necktie-red'));
      if (active.has('necktie-black')) parts.push(drawTie('#111827', '#020617', 'rgba(2,6,23,0.65)', 'rgba(255,255,255,0.20)', 'necktie-black'));
      if (active.has('necktie-white')) parts.push(drawTie('#FFFFFF', '#E2E8F0', '#CBD5E1', 'rgba(148,163,184,0.35)', 'necktie-white'));
      if (active.has('monocle')) {
        parts.push(`<g data-layer="monocle">
          <path d="M159 124 C166 138, 168 164, 158 192" stroke="#D4AF37" stroke-width="1.4" fill="none" stroke-dasharray="2.5 2"/>
          <circle cx="146" cy="118" r="13.5" fill="rgba(224,242,254,0.24)" stroke="#D4AF37" stroke-width="2.2"/>
          <path d="M138 112 C141 108, 146 107, 150 109" stroke="rgba(255,255,255,0.68)" stroke-width="1.6" stroke-linecap="round" fill="none"/>
        </g>`);
      }
      if (active.has('shoulder-duck')) {
        parts.push(`<g data-layer="shoulder-duck" transform="translate(66,184)">
          <ellipse cx="14" cy="16" rx="11" ry="7.5" fill="#FACC15" stroke="#CA8A04" stroke-width="0.9"/>
          <circle cx="19" cy="8" r="6" fill="#FACC15" stroke="#CA8A04" stroke-width="0.9"/>
          <path d="M24 7 L29 8.5 L24 10 Z" fill="#F97316"/>
          <circle cx="20.5" cy="6.8" r="1.1" fill="#1E293B"/>
          <path d="M8 15 C11 19, 16 19, 18 14" stroke="#EAB308" stroke-width="1.4" fill="none" stroke-linecap="round"/>
        </g>`);
      }
      if (active.has('party-horn')) {
        parts.push(`<g data-layer="party-horn" transform="translate(141,148) rotate(-14)">
          <path d="M0 4 L20 0 L20 10 L0 6 Z" fill="#14B8A6" stroke="#0F766E" stroke-width="0.8" stroke-linejoin="round"/>
          <path d="M7 2.5 L7 7.5 M13 1.5 L13 8.5" stroke="#FDE047" stroke-width="1.6"/>
          <circle cx="23" cy="5" r="4.5" fill="#F43F5E" stroke="#BE123C" stroke-width="0.8"/>
          <path d="M21 5 C21 3, 25 3, 25 5 C25 6.8, 22.8 6.8, 22.8 5.2" stroke="#FDE047" stroke-width="1.1" fill="none" stroke-linecap="round"/>
        </g>`);
      }
      if (active.has('cigar')) {
        parts.push(`<g data-layer="cigar" transform="translate(141,151) rotate(13)">
          <rect x="0" y="0" width="29" height="6.2" rx="2.6" fill="#78350F" stroke="#451A03" stroke-width="0.8"/>
          <rect x="5" y="0.4" width="4.8" height="5.4" fill="#DC2626"/>
          <rect x="5.4" y="0.4" width="1.1" height="5.4" fill="#FACC15"/>
          <rect x="8.3" y="0.4" width="1.1" height="5.4" fill="#FACC15"/>
          <rect x="25.5" y="0.5" width="3.5" height="5.2" rx="1.2" fill="#9CA3AF"/>
          <circle cx="28.6" cy="3.1" r="1.9" fill="#F97316"/>
          <circle cx="28.8" cy="3.1" r="1.0" fill="#FEF08A"/>
          <path d="M30 -1 C34 -6, 28 -11, 33 -17 C36 -21, 32 -26, 35 -30" stroke="rgba(226,232,240,0.82)" stroke-width="2.0" stroke-linecap="round" fill="none"/>
          <path d="M33 0 C37 -4, 34 -9, 38 -14" stroke="rgba(241,245,249,0.58)" stroke-width="1.4" stroke-linecap="round" fill="none"/>
        </g>`);
      }
      if (active.has('halo')) {
        const hy = Math.max(20, m.crownY - 30);
        parts.push(`<g data-layer="halo">
          <ellipse cx="128" cy="${hy}" rx="42" ry="10.5" fill="none" stroke="rgba(250,204,21,0.34)" stroke-width="11"/>
          <ellipse cx="128" cy="${hy}" rx="42" ry="10.5" fill="none" stroke="#FACC15" stroke-width="5.2"/>
          <ellipse cx="128" cy="${hy}" rx="42" ry="10.5" fill="none" stroke="#FEF9C3" stroke-width="1.8" opacity="0.9"/>
        </g>`);
      }
      const bow=['bow-tie','bow-tie-red','bow-tie-black','bow-tie-white'].find(v=>active.has(v));
      if (bow) {
        const bowFill=bow==='bow-tie-red'?'#DC2626':bow==='bow-tie-black'?'#111827':bow==='bow-tie-white'?'#FFFFFF':tieColor;
        const bowShadow=bow==='bow-tie-red'?'#991B1B':bow==='bow-tie-black'?'#020617':bow==='bow-tie-white'?'#CBD5E1':tieShadow;
        parts.push(`<g data-layer="${bow}" data-portrait-neckwear="bow-tie" data-collar-anchor="${neckY}">${looseBand(bowFill)}<g transform="translate(0 ${outfit?neckY-210:0})">
          <path d="M125 209 L114 203 C112 207, 112 213, 114 217 L125 211 Z M131 209 L142 203 C144 207, 144 213, 142 217 L131 211 Z" fill="${bowFill}" stroke="rgba(15,23,42,0.16)" stroke-width="0.6" stroke-linejoin="round"/>
          <rect x="124.5" y="206.5" width="7" height="7" rx="1.8" fill="${bowShadow}"/>
          <path d="M126 208 H130" stroke="rgba(255,255,255,0.26)" stroke-width="0.9"/>
        </g></g>`);
      }
      if (active.has('name-badge')) {
        parts.push(`<g transform="translate(154, 229) scale(0.85)"><rect x="0" y="0" width="38" height="17" rx="2.5" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.2"/><rect x="4" y="4.2" width="22" height="2.6" rx="1.3" fill="#FFFFFF"/><rect x="4" y="9.2" width="30" height="2.1" rx="1" fill="#CBD5E1"/><rect x="4" y="13" width="16" height="1.5" rx="0.75" fill="#94A3B8"/><line x1="2" y1="1.6" x2="36" y2="1.6" stroke="rgba(255,255,255,0.22)" stroke-width="0.9"/></g>`);
      }
      return parts.join('');
    }

    export function renderOptionThumbnailSvg(kind: string, id: string, config: AvatarConfig, idPrefix: string): string {
      const cfg = sanitizeAvatarConfig(config);
      if(typeof id!=='string'||!/^[a-z0-9-]{1,64}$/.test(id))return NONE_ICON_SVG;
      const safeId = safeIdentifier(idPrefix);
      const m = getFaceMetrics(cfg.faceShape);
      const hair = HAIR_COLORS.find(h => h.id === cfg.hairColor) || HAIR_COLORS[1];
      const hair2 = HAIR_COLORS.find(h => h.id === cfg.hairColorSecondary) || hair;
      const toneStyle = cfg.hairToneStyle || 'solid';
      const eyeColor = (EYE_COLORS.find(c => c.id === cfg.eyeColor) || EYE_COLORS[1]).swatch ?? '#523420';
      const ewColor = (EYEWEAR_COLORS.find(c => c.id === cfg.eyewearColor) || EYEWEAR_COLORS[0]).swatch ?? '#1F242B';
      const hwColor = (HEADWEAR_COLORS.find(c => c.id === cfg.headwearColor) || HEADWEAR_COLORS[0]).swatch ?? '#1E3A5F';
      const oc = OUTFIT_COLORS.find(c => c.id === cfg.outfitColor) || OUTFIT_COLORS[0];

      if (kind === 'background') {
        const bg = BACKGROUNDS.find(b => b.id === id) || BACKGROUNDS[0];
        const stops = bg.stops.map(s => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join('');
        const def = bg.type === 'radial'
          ? `<radialGradient id="${safeId}-bg" cx="35%" cy="28%" r="82%">${stops}</radialGradient>`
          : `<linearGradient id="${safeId}-bg" x1="0%" y1="0%" x2="100%" y2="100%">${stops}</linearGradient>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="60" height="60"><defs>${def}</defs><rect x="2" y="2" width="60" height="60" rx="14" fill="url(#${safeId}-bg)"/></svg>`;
      }
      if (kind === 'faceShape') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="62 48 132 148" width="58" height="58"><path d="${getFacePath(id)}" fill="#FFFFFF" stroke="#475569" stroke-width="5"/></svg>`;
      if (kind === 'skinTone') { const st = SKIN_TONES.find(s => s.id === id) || SKIN_TONES[2]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><circle cx="24" cy="24" r="21" fill="${st.base}" stroke="rgba(15,23,42,0.12)" stroke-width="1.5"/></svg>`; }
      if (kind === 'ageStage') {
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        const stg = AGE_STAGES.find(a => a.id === id) || AGE_STAGES[0];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="72 62 112 132" width="60" height="60">${renderBlankHeadNeck(cfg.faceShape, sk.base, m)}<ellipse cx="97" cy="139" rx="10.5" ry="6" fill="${sk.blush}" opacity="${stg.blushOpacity}"/><ellipse cx="159" cy="139" rx="10.5" ry="6" fill="${sk.blush}" opacity="${stg.blushOpacity}"/>${renderAgeTexture(id, sk.shadow, m)}</svg>`;
      }
      if (kind === 'wrinkleType') {
        if (id === 'none') return NONE_ICON_SVG;
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 68 104 128" width="60" height="60">${renderBlankHeadNeck(cfg.faceShape, sk.base, m)}${renderWrinkles(id, cfg.wrinkleIntensity || 'medium', sk.shadow, m)}</svg>`;
      }
      if (kind === 'wrinkleIntensity') {
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        const previewType = (!cfg.wrinkleType || cfg.wrinkleType === 'none') ? 'full-aged' : cfg.wrinkleType;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 68 104 128" width="60" height="60">${renderBlankHeadNeck(cfg.faceShape, sk.base, m)}${renderWrinkles(previewType, id, sk.shadow, m)}</svg>`;
      }
      if (kind === 'freckles') {
        if (id === 'none') return NONE_ICON_SVG;
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 112 104 54" width="60" height="60">${renderBlankHeadNeck(cfg.faceShape, sk.base, m)}${renderFreckles(id, sk.shadow, m,true)}</svg>`;
      }
      if (kind === 'mole') {
        if (id === 'none') return NONE_ICON_SVG;
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 118 104 56" width="60" height="60">${renderBlankHeadNeck(cfg.faceShape, sk.base, m)}${renderMole(id, m)}</svg>`;
      }
      if (kind === 'scar') {
        if (id === 'none') return NONE_ICON_SVG;
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="72 68 112 122" width="60" height="60">${renderBlankHeadNeck(cfg.faceShape, sk.base, m)}${renderScar(id, sk.shadow, m, safeId)}</svg>`;
      }
      if (kind === 'hairstyle') {
        if (id === 'none') return NONE_ICON_SVG;
        const skin = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        const gradId = safeId + '-hg';
        const hairFill = toneStyle === 'solid' ? hair.base : `url(#${gradId})`;
        const vb = id === 'afro' ? '18 0 220 224'
          : ['long-wavy','braids','dreadlocks','shoulder-long','curtain-bangs','shag-layers','half-up-half-down','french-braid','ponytail','mullet','bob'].includes(id) ? '34 22 198 220'
          : ['bun','man-bun','skin-fade-pomp','textured-quiff','mohawk','squared-pomp','wavy-quiff','curly-undercut','spiky-crop'].includes(id) ? '42 8 172 204'
          : '46 30 164 182';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="60" height="60"><defs>${buildHairGrad(gradId, toneStyle, hair.base, hair2.base, hair.shadow)}${buildFadeGradDefs(safeId, hair.base)}${buildFadeGradDefs(safeId+'-actual',hair.base)}<clipPath id="${safeId}-face-clip"><path d="${getFacePath('oval')}"/></clipPath><clipPath id="${safeId}-actual-face-clip"><path d="${getFacePath(cfg.faceShape)}"/></clipPath>${hairFaceClearanceDefs(safeId,cfg.faceShape)}</defs>${fittedHairBack(id,hairFill,hair.shadow,m)}${renderBlankHeadNeck(cfg.faceShape, skin.base, m)}${fittedHairFront(id,hairFill,hair.highlight,hair.shadow,m,safeId)}${fittedHairLocks(id,hairFill,hair.shadow,hair.highlight,m,safeId)}</svg>`;
      }
      if (kind === 'peyot') {
        if (id === 'none') return NONE_ICON_SVG;
        const skin = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        const gradId = safeId + '-pg';
        const hairFill = toneStyle === 'solid' ? hair.base : `url(#${gradId})`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="46 52 164 176" width="60" height="60"><defs>${buildHairGrad(gradId, toneStyle, hair.base, hair2.base, hair.shadow)}</defs>${renderBlankHeadNeck(cfg.faceShape, skin.base, m)}${renderPeyot(id, hairFill, hair.shadow, m,cfg.earSize)}</svg>`;
      }
      if (kind === 'mustache') {
       if (id === 'none') return NONE_ICON_SVG;
        if (id === 'none') return NONE_ICON_SVG;
        const fhColor = (HAIR_COLORS.find(h => h.id === (cfg.facialHairColor || cfg.hairColor)) || hair).base;
        const mapped = id === 'classic-mustache' ? 'mustache' : id;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="82 132 92 48" width="58" height="58">${renderMustacheLayer(mapped, fhColor, m)}</svg>`;
      }
      if (kind === 'beard') {
       if (id === 'none') return NONE_ICON_SVG;
        if (id === 'none') return NONE_ICON_SVG;
        const fhColor = (HAIR_COLORS.find(h => h.id === (cfg.facialHairColor || cfg.hairColor)) || hair).base;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="70 120 116 106" width="58" height="58">${renderBeardBase(id, fhColor, m)}</svg>`;
      }
      if (kind === 'hairTone') {
        const gradId = safeId + '-ht';
        const fill = id === 'solid' ? hair.base : `url(#${gradId})`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><defs>${buildHairGrad(gradId, id, hair.base, hair2.base, hair.shadow)}</defs><circle cx="24" cy="24" r="21" fill="${fill}" stroke="rgba(15,23,42,0.14)" stroke-width="1.5"/></svg>`;
      }
      if (kind === 'hairColor') { const hc = HAIR_COLORS.find(h => h.id === id) || hair; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><circle cx="24" cy="24" r="21" fill="${hc.base}" stroke="rgba(15,23,42,0.14)" stroke-width="1.5"/></svg>`; }
      if (kind === 'facialHair') return id === 'none' ? NONE_ICON_SVG : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="70 124 116 86" width="58" height="58">${renderFacialHair(id, hair.base, hair.shadow, m)}</svg>`;
      if(kind==='nose'){const sk=SKIN_TONES.find(v=>v.id===cfg.skinTone)||SKIN_TONES[2];return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="112 115 32 35" width="58" height="58">${configuredNose(id,sk.shadow)}</svg>`;}
      if(kind==='eyebrowThickness')return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="88 90 80 34" width="58" height="58">${configuredBrow(cfg.eyebrows,hair.base,id)}</svg>`;
      if(kind==='lipFullness')return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 140 52 34" width="58" height="58">${configuredMouth(cfg.mouth,undefined,id)}</svg>`;
      if(kind==='lipstickColor'){const lip=LIPSTICK_COLORS.find(c=>c.id===id)?.swatch;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 140 52 34" width="58" height="58">${configuredMouth(cfg.mouth,id==='none'?undefined:lip,cfg.lipFullness)}</svg>`;}
      if(kind==='ageAppearance'){const sk=SKIN_TONES.find(v=>v.id===cfg.skinTone)||SKIN_TONES[2];const stage=id==='youth'?'youth':id==='middle-aged'?'weathered':id==='senior'?'elder':'no-blush';return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="72 62 112 132" width="58" height="58">${renderBlankHeadNeck(cfg.faceShape,sk.base,m)}${stage==='youth'?'<path d="M91 131 Q102 125 114 135 Q105 145 91 139ZM165 131 Q154 125 142 135 Q151 145 165 139Z" fill="'+sk.blush+'" opacity=".85"/>':''}${renderAgeTexture(stage,sk.shadow,m)}</svg>`;}
      if(kind==='jewelryColor'){const silver=id==='silver';return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><circle cx="24" cy="24" r="20" fill="${silver?'#CBD5E1':'#E5B94C'}" stroke="${silver?'#64748B':'#B78926'}" stroke-width="1.5"/></svg>`;}
      if(kind==='earSize'||kind==='earShape'){const sk=SKIN_TONES.find(v=>v.id===cfg.skinTone)||SKIN_TONES[2];return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 95 136 66" width="64" height="58">${renderEars(m,sk.base,sk.shadow,kind==='earSize'?id:cfg.earSize,kind==='earShape'?id:cfg.earShape)}<path d="${getFacePath(cfg.faceShape)}" fill="${sk.base}"/></svg>`;}
      if (kind === 'eyes'||kind==='eyeSpacing') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="90 108 76 26" width="76" height="52">${renderEyes(kind==='eyes'?id:cfg.eyes, eyeColor,kind==='eyeSpacing'?id:cfg.eyeSpacing)}</svg>`;
      if (kind === 'eyeColor') { const ec = EYE_COLORS.find(c => c.id === id) || EYE_COLORS[1]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44" width="44" height="44"><circle cx="22" cy="22" r="19" fill="${ec.swatch}" stroke="rgba(15,23,42,0.12)" stroke-width="1.5"/><circle cx="22" cy="22" r="8.5" fill="#14181F"/><circle cx="16.5" cy="15.5" r="3.8" fill="#FFFFFF" opacity="0.88"/></svg>`; }
      if (kind === 'eyebrows') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="88 90 80 34" width="58" height="58">${renderEyebrows(id, hair.base)}</svg>`;
      if (kind === 'mouth') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 140 52 34" width="58" height="58">${renderMouth(id)}</svg>`;
      if (kind === 'eyewear') return id === 'none' ? NONE_ICON_SVG : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 98 104 48" width="60" height="60">${renderEyewear(id, ewColor, m,safeId)}</svg>`;
      if (kind === 'eyewearColor') { const ec = EYEWEAR_COLORS.find(c => c.id === id) || EYEWEAR_COLORS[0]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><circle cx="24" cy="24" r="21" fill="${ec.swatch}" stroke="rgba(15,23,42,0.14)" stroke-width="1.5"/></svg>`; }
      if (kind === 'headwear') {
        if (id === 'none') return NONE_ICON_SVG;
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        const hwSecColor = (HEADWEAR_COLORS.find(c => c.id === (cfg.headwearSecondaryColor || 'burgundy')) || HEADWEAR_COLORS[0]).swatch ?? '#1E3A5F';
        const topHeadGuide = `<g><ellipse cx="${RIG.CX - m.earX}" cy="${RIG.EAR_Y}" rx="7.5" ry="11" fill="${sk.base}" opacity="0.92"/><ellipse cx="${RIG.CX + m.earX}" cy="${RIG.EAR_Y}" rx="7.5" ry="11" fill="${sk.base}" opacity="0.92"/><path d="${getFacePath(cfg.faceShape)}" fill="${sk.base}"/></g>`;
        const vb = ['hijab','nun-veil','niqab','burqa'].includes(id) ? '48 24 160 212'
          : id === 'academic-cap' ? '48 18 160 112'
          : id === 'papal-mitre' ? '62 0 132 132'
          : id === 'fedora-wide' ? '34 22 188 114'
          : id === 'trucker-cap-sideways' ? '56 20 162 114'
          : '54 20 148 114';
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="60" height="60">${renderHeadwearBack(id, hwColor, m, hwSecColor)}${topHeadGuide}${renderHeadwearFront(id, hwColor, m, hwSecColor,cfg.faceShape)}</svg>`;
      }
      if (kind === 'headwearColor') { const hc = HEADWEAR_COLORS.find(c => c.id === id) || HEADWEAR_COLORS[0]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><circle cx="24" cy="24" r="21" fill="${hc.swatch}" stroke="rgba(15,23,42,0.14)" stroke-width="1.5"/></svg>`; }
      if (kind === 'outfit') {
        const sk = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
        const oc2 = OUTFIT_COLORS.find(c => c.id === (cfg.outfitSecondaryColor || 'warm-oatmeal')) || OUTFIT_COLORS[5];
        const neckX = RIG.CX - m.neckW / 2;
        const neckJawGuide = `<g>${renderNeck(m, sk.base, sk.shadow, true)}<path d="${getFacePath(cfg.faceShape)}" fill="${sk.base}"/></g>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="36 146 184 114" width="60" height="60">${renderOutfitBack(id, oc.base, oc.shadow, oc.accent, oc.collar, sk.base, oc2)}${neckJawGuide}${renderOutfitFront(id, oc.base, oc.shadow, oc.accent, oc.collar, sk.base, oc2)}</svg>`;
      }
      if (kind === 'outfitColor') { const c = OUTFIT_COLORS.find(x => x.id === id) || oc; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="46" height="46"><circle cx="24" cy="24" r="21" fill="${c.base}" stroke="${c.base === '#FFFFFF' ? '#CBD5E1' : 'rgba(15,23,42,0.14)'}" stroke-width="1.5"/></svg>`; }
      if (id === 'none') return NONE_ICON_SVG;
      if (id === 'earrings') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52"><circle cx="20" cy="32" r="8" fill="#E5B94C" stroke="#B78926" stroke-width="2"/><circle cx="44" cy="32" r="8" fill="#E5B94C" stroke="#B78926" stroke-width="2"/><circle cx="17.5" cy="29.5" r="2.2" fill="#FFF7D6"/><circle cx="41.5" cy="29.5" r="2.2" fill="#FFF7D6"/></svg>`;
      if (id === 'earring-hoop') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52"><circle cx="21" cy="34" r="10" fill="none" stroke="#E5B94C" stroke-width="3.6"/><circle cx="43" cy="34" r="10" fill="none" stroke="#E5B94C" stroke-width="3.6"/></svg>`;
      if (id === 'earring-drop') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52"><line x1="21" y1="14" x2="21" y2="27" stroke="#B78926" stroke-width="2.4"/><path d="M21 24 L13 38 L21 50 L29 38 Z" fill="#60A5FA" stroke="#1D4ED8" stroke-width="1.8"/><line x1="43" y1="14" x2="43" y2="27" stroke="#B78926" stroke-width="2.4"/><path d="M43 24 L35 38 L43 50 L51 38 Z" fill="#60A5FA" stroke="#1D4ED8" stroke-width="1.8"/></svg>`;
      if (id === 'gauge-medium') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52"><circle cx="21" cy="32" r="9.5" fill="#1E293B" stroke="#94A3B8" stroke-width="2.5"/><circle cx="21" cy="32" r="4.6" fill="#FFFFFF"/><circle cx="43" cy="32" r="9.5" fill="#1E293B" stroke="#94A3B8" stroke-width="2.5"/><circle cx="43" cy="32" r="4.6" fill="#FFFFFF"/></svg>`;
      if (id === 'gauge-large') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52"><circle cx="19" cy="32" r="12.5" fill="#0F172A" stroke="#CBD5E1" stroke-width="3"/><circle cx="19" cy="32" r="6.8" fill="#FFFFFF"/><circle cx="45" cy="32" r="12.5" fill="#0F172A" stroke="#CBD5E1" stroke-width="3"/><circle cx="45" cy="32" r="6.8" fill="#FFFFFF"/></svg>`;
      if (id === 'necklace') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="96 190 64 42" width="56" height="56">${renderExtras(['necklace'], m)}</svg>`;
      if (id === 'necklace-chain') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="98 190 60 36" width="56" height="56">${renderExtras(['necklace-chain'], m)}</svg>`;
      if (id === 'necklace-cross') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 192 52 44" width="56" height="56">${renderExtras(['necklace-cross'], m)}</svg>`;
      if (id === 'necklace-star-of-david') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 192 52 44" width="56" height="56">${renderExtras(['necklace-star-of-david'], m)}</svg>`;
      if (id === 'necklace-crescent-moon') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="102 192 52 44" width="56" height="56">${renderExtras(['necklace-crescent-moon'], m)}</svg>`;
      if (id === 'scarf') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 186 104 68" width="58" height="58">${renderExtras(['scarf'], m)}</svg>`;
      if (id === 'pins') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="148 212 32 32" width="48" height="48">${renderExtras(['pins'], m)}</svg>`;
      if (id === 'book-badge') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="174 174 56 56" width="52" height="52">${renderExtras(['book-badge'], m)}</svg>`;
      if (id === 'sparkles') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="32 42 52 52" width="52" height="52" style="background:#1A73E8;border-radius:12px;">${renderExtras(['sparkles'], m)}</svg>`;
      if (id === 'earbuds') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="72 112 112 32" width="58" height="58">${renderExtras(['earbuds'],m)}</svg>`;
      if (id === 'tallit') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="68 186 120 76" width="60" height="60">${renderTallitBack()}${renderTallitFront()}</svg>`;
      if (id === 'headphones') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="62 46 132 110" width="58" height="58">${renderExtras(['headphones'], m)}</svg>`;
      if (id === 'hearing-aid') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="52" height="52"><path d="M24 14 C12 20, 12 40, 26 48" stroke="#38BDF8" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="28" cy="40" r="6" fill="#E2E8F0" stroke="#475569" stroke-width="2"/><path d="M40 14 C52 20, 52 40, 38 48" stroke="#38BDF8" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="36" cy="40" r="6" fill="#E2E8F0" stroke="#475569" stroke-width="2"/></svg>`;
      if (id === 'hair-clip') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="56" height="56"><g transform="translate(32,32) rotate(-18)"><rect x="-22" y="-8" width="44" height="16" rx="8" fill="#EC4899" stroke="#BE185D" stroke-width="2.2"/><circle cx="-9" cy="0" r="3.6" fill="#FDE68A"/><circle cx="7" cy="0" r="3.6" fill="#FFFFFF" opacity="0.88"/></g></svg>`;
      if (id === 'eye-patch') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="72 86 112 66" width="60" height="60"><path d="M74 114 L98 118 M120 118 L178 98" stroke="#0F172A" stroke-width="3.8" stroke-linecap="round" fill="none"/><path d="M94 112 C94 103, 122 103, 122 112 C122 126, 114 134, 108 134 C101 134, 94 126, 94 112 Z" fill="#1E293B" stroke="#0F172A" stroke-width="1.8"/><path d="M100 111 C105 106, 113 107, 116 112" stroke="rgba(255,255,255,0.24)" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;
      if (id === 'necktie') { const oc2 = OUTFIT_COLORS.find(c => c.id === (cfg.outfitSecondaryColor || 'warm-oatmeal')) || OUTFIT_COLORS[2]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="106 200 44 54" width="56" height="56">${renderExtras(['necktie'], m, oc2)}</svg>`; }
      if (id === 'necktie-red' || id === 'necktie-black' || id === 'necktie-white') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="106 200 44 54" width="56" height="56">${renderExtras([id], m)}</svg>`;
      if (id === 'monocle') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="126 98 46 68" width="56" height="56">${renderExtras(['monocle'], m)}</svg>`;
      if (id === 'shoulder-duck') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="64 179 34 32" width="56" height="56">${renderExtras(['shoulder-duck'], m)}</svg>`;
      if (id === 'party-horn') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="136 132 42 36" width="56" height="56">${renderExtras(['party-horn'], m)}</svg>`;
      if (id === 'cigar') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="134 118 52 50" width="56" height="56">${renderExtras(['cigar'], m)}</svg>`;
      if (id === 'halo') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="76 ${Math.max(2, m.crownY - 48)} 104 42" width="56" height="56">${renderExtras(['halo'], m)}</svg>`;
      if (id === 'angel-wings') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 158 256 90" width="60" height="60">${renderExtras(['angel-wings'], m, null, 'behind')}</svg>`;
      if (id === 'demon-wings') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 148 256 96" width="60" height="60">${renderExtras(['demon-wings'], m, null, 'behind')}</svg>`;
      if (['bow-tie','bow-tie-red','bow-tie-black','bow-tie-white'].includes(id)) { const oc2 = OUTFIT_COLORS.find(c => c.id === (cfg.outfitSecondaryColor || 'warm-oatmeal')) || OUTFIT_COLORS[2]; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="106 194 44 32" width="56" height="56">${renderExtras([id], m, oc2)}</svg>`; }
      if (id === 'name-badge') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 44" width="60" height="44"><rect x="4" y="9" width="52" height="26" rx="4" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.8"/><rect x="10" y="15" width="30" height="3.8" rx="1.9" fill="#FFFFFF"/><rect x="10" y="22" width="40" height="3" rx="1.5" fill="#CBD5E1"/><rect x="10" y="28" width="22" height="2.2" rx="1.1" fill="#94A3B8"/><line x1="7" y1="11.5" x2="53" y2="11.5" stroke="rgba(255,255,255,0.25)" stroke-width="1.2"/></svg>`;
      return NONE_ICON_SVG;
    }

    // A crown-only compression leaves the lower hairline/brim seated while
    // giving extreme styles headroom in the fixed portrait camera.
    const HAIR_REFERENCE = getFaceMetrics('oval');
    function fitHairToScalp(markup:string,m:FaceMetrics,layer:'back'|'front'|'locks'):string {
      if(!markup)return '';
      // All hair paths share the same oval construction scaffold. Map that
      // scaffold to this face's temple/crown landmarks; the anatomy is untouched.
      // Using a common mapping prevents fixed-width curls from floating on long
      // or tapered faces and keeps rear/front hair and shoulder locks joined.
      const sx=(m.templeX+2)/(HAIR_REFERENCE.templeX+2);
      const sy=(118-m.crownY)/(118-HAIR_REFERENCE.crownY);
      return `<g data-fit="scalp-attachment" data-hair-layer="${layer}" transform="translate(128 118) scale(${sx.toFixed(5)} ${sy.toFixed(5)}) translate(-128 -118)">${markup}</g>`;
    }

    function fitHairVolume(markup: string, style: string, back = false): string {
      const scale=style==='afro'&&back?.68:['mohawk','bun','man-bun','half-up-half-down','textured-quiff'].includes(style)?.78:1;
      return markup&&scale!==1?`<g data-fit="hair-volume" transform="translate(128 112) scale(${style==='afro'&&back?.86:1} ${scale}) translate(-128 -112)">${markup}</g>`:markup;
    }

    function hairFaceClearanceDefs(prefix:string,faceShape:string):string {
      const d=getFacePath(faceShape);
      // Foreground strands may overlap clothing and ears but cannot reshape
      // the cheek or chin. Only the upper cap may overlap forehead/bangs.
      const mask=(name:string,allowBangs:boolean)=>`<mask id="${prefix}-${name}" maskUnits="userSpaceOnUse" x="0" y="0" width="256" height="256" style="mask-type:luminance"><rect width="256" height="256" fill="white"/><path d="${d}" fill="black"/>${allowBangs?'<rect width="256" height="110" fill="white"/>':''}</mask>`;
      return mask('hair-front-clear',true)+mask('hair-locks-clear',false);
    }

    function fittedHairBack(style:string,fill:string,shadow:string,m:FaceMetrics,headwear='none'):string {
      if(['bun','man-bun'].includes(style)&&['kippah','kippah-small','kippah-large','zucchetto'].includes(headwear)){
        const lowerKnot=`<g data-fit="tucked-bun"><path d="M151 105 C171 110 176 126 173 146 C181 149 183 156 182 164 C182 177 172 181 161 175 Q151 168 154 158 C155 143 152 123 151 105Z" fill="${fill}" stroke="${shadow}" stroke-width="1.3"/><path d="M167 153 Q177 155 178 164 M163 160 Q174 165 170 173 M165 131 Q169 143 165 152" stroke="rgba(255,255,255,.17)" stroke-width="1.5" stroke-linecap="round" fill="none"/></g>`;
        return fitHairToScalp(lowerKnot,m,'back');
      }
      return fitHairToScalp(fitHairVolume(renderHairBack(style,fill,shadow,HAIR_REFERENCE),style,true),m,'back');
    }
    function fittedHairFront(style:string,fill:string,highlight:string,shadow:string,m:FaceMetrics,prefix:string,headwear='none'):string {
      // Cropped styles should follow the exact scalp outline rather than the
      // affine approximation of the scaffold (which can leave a bare rim).
      if(['buzz','crop','side-part','slicked-back','mid-fade'].includes(style)){
        const markup=renderHairFront(style,fill,highlight,shadow,false,m,prefix+'-actual');
        return `<g data-fit="scalp-attachment" data-hair-layer="front" clip-path="url(#${prefix}-actual-face-clip)">${markup}</g>`;
      }
      const coveredMohawk=style==='mohawk'&&['kippah','kippah-small','kippah-large','zucchetto'].includes(headwear);
      if(coveredMohawk){
        const markup=renderHairFront('buzz',fill,highlight,shadow,false,m,prefix+'-actual');
        return `<g data-fit="skullcap-crest" data-hair-layer="front" clip-path="url(#${prefix}-actual-face-clip)">${markup}</g>`;
      }
      const raw=fitHairVolume(renderHairFront(style,fill,highlight,shadow,false,HAIR_REFERENCE,prefix),style);
      const markup=fitHairToScalp(raw,m,'front');
      return markup?`<g data-fit="face-clearance" mask="url(#${prefix}-hair-front-clear)">${markup}</g>`:'';
    }
    function fittedHairLocks(style:string,fill:string,shadow:string,highlight:string,m:FaceMetrics,prefix:string):string {
      const markup=fitHairToScalp(renderHairShoulderLocks(style,fill,shadow,highlight,HAIR_REFERENCE),m,'locks');
      return markup?`<g data-fit="face-clearance" mask="url(#${prefix}-hair-locks-clear)">${markup}</g>`:'';
    }

    // Hats cover the crown while hair grows from the sides beneath the
    // opening. Use a tapered, head-shaped aperture instead of cutting every
    // hairstyle across the same horizontal/curved stripe. Long locks can flare
    // naturally below the ears; short or voluminous hair stays close to scalp.
    function hatHairAperture(style:string,hairStyle:string,m:FaceMetrics):string {
      const l=128-m.templeX,r=128+m.templeX;
      const long=['long-wavy','shoulder-long','bob','dreadlocks','braids','mullet','ponytail','sidelocks','curtain-bangs','shag-layers','sleek-lob','messy-long','half-up-half-down','french-braid'].includes(hairStyle);
      const bandY=m.crownY+26;
      const highBand=['kufi','biretta','papal-mitre'].includes(style);
      const seam=bandY-(highBand?5:2);
      const sideGrowth=long?14:4;
      const flare=long?26:8;
      return `M${l+1} ${seam} Q128 ${seam+18} ${r-1} ${seam} C${r-1} ${seam+8},${r+3} ${seam+23},${r+sideGrowth} ${seam+34} Q${r+flare} ${seam+60} ${r+flare} 190 L256 256H0 L${l-flare} 190 Q${l-flare} ${seam+60} ${l-sideGrowth} ${seam+34} C${l-3} ${seam+23},${l+1} ${seam+8},${l+1} ${seam}Z`;
    }

    function renderHatSideRoots(style:string,fill:string,highlight:string,m:FaceMetrics):string {
      if(!['curly-short','afro','taper-fade-curls','curly-undercut'].includes(style))return '';
      const side=(sign:number)=>{const x=128+sign*(m.templeX-1),y=m.crownY+37;
        return `<g data-fit="hat-temple-curls" fill="${fill}"><path d="M${x-sign*8} ${y-8} Q${x+sign*3} ${y-10} ${x+sign*5} ${y+1} Q${x+sign*3} ${y+12} ${x-sign*6} ${y+15}Z"/><circle cx="${x}" cy="${y+1}" r="6"/><circle cx="${x-sign*3}" cy="${y+9}" r="5.2"/><path d="M${x-sign*3} ${y-2} q${sign*4} -4 ${sign*6} 0" stroke="${highlight}" stroke-width="1.4" fill="none" opacity=".3" stroke-linecap="round"/></g>`;};
      return side(-1)+side(1);
    }

    function skullcapHairLift(style:string,hairStyle:string):number {
      if(!['kippah','kippah-small','kippah-large','zucchetto'].includes(style))return 0;
      if(hairStyle==='none'||hairStyle==='buzz')return 0;
      if(hairStyle==='mohawk')return 0;
      if(['bun','man-bun'].includes(hairStyle))return -6;
      if(hairStyle==='crew-cut')return -5;
      if(['crop','side-part','slicked-back','mid-fade'].includes(hairStyle))return 0;
      // Seat skullcaps on the compressed hair crown, including the longer
      // styles that have their volume above the anatomical bald scalp.
      if(['afro','curly-short','taper-fade-curls','textured-quiff','skin-fade-pomp','curly-undercut','wavy-quiff','squared-pomp'].includes(hairStyle))return -18;
      if(['long-wavy','shoulder-long','bob','dreadlocks','braids','mullet','ponytail','bun','man-bun','half-up-half-down','curtain-bangs','shag-layers','sleek-lob','messy-long','french-braid','polished-chignon'].includes(hairStyle))return -13;
      return -8;
    }

    function fitHatVolume(markup: string, style: string, m: FaceMetrics): string {
      const scale=style==='papal-mitre'?.65:style==='beanie-pom'?.80:1;
      const anchor=m.crownY+26;
      return markup&&scale!==1?`<g data-fit="hat-crown" transform="translate(128 ${anchor}) scale(1 ${scale}) translate(-128 -${anchor})">${markup}</g>`:markup;
    }

    function renderPortraitHalo():string {
      return `<g data-layer="halo" data-fit="fixed-frame"><ellipse cx="128" cy="24" rx="33" ry="7" fill="none" stroke="#FACC15" stroke-width="5"/><ellipse cx="128" cy="24" rx="33" ry="7" fill="none" stroke="#FEF9C3" stroke-width="1.6"/></g>`;
    }

    export function renderAvatarSvgString(config: AvatarConfig, opts: {idPrefix?: string;size?: number|string;title?:string;circular?:boolean} = {}): string {
      const cfg = sanitizeAvatarConfig(config);
      const idPrefix=safeIdentifier(opts.idPrefix);
      const size=safeSize(opts.size);
      const title=escapeXml(typeof opts.title==='string'?opts.title.slice(0,200):'DrashX avatar');
      const clipAttr=opts.circular===false?'':`clip-path="url(#${ idPrefix }-clip)"`;
      const bg = BACKGROUNDS.find(b => b.id === cfg.background) || BACKGROUNDS[0];
      const skin = SKIN_TONES.find(s => s.id === cfg.skinTone) || SKIN_TONES[2];
      const hair = HAIR_COLORS.find(h => h.id === cfg.hairColor) || HAIR_COLORS[1];
      const hair2 = HAIR_COLORS.find(h => h.id === cfg.hairColorSecondary) || hair;
      const toneStyle = cfg.hairToneStyle || 'solid';
      const eyeColor = (EYE_COLORS.find(c => c.id === cfg.eyeColor) || EYE_COLORS[1]).swatch ?? '#523420';
      const eyewearColor = (EYEWEAR_COLORS.find(c => c.id === cfg.eyewearColor) || EYEWEAR_COLORS[0]).swatch ?? '#1F242B';
      const headwearColor = (HEADWEAR_COLORS.find(c => c.id === cfg.headwearColor) || HEADWEAR_COLORS[0]).swatch ?? '#1E3A5F';
      const outfitColor = OUTFIT_COLORS.find(c => c.id === cfg.outfitColor) || OUTFIT_COLORS[0];
      const m = getFaceMetrics(cfg.faceShape);

      const bgId = idPrefix + '-bg', clipId = idPrefix + '-clip', faceId = idPrefix + '-face', hairId = idPrefix + '-hair';
      const hairFill = `url(#${hairId})`;
      const stops = bg.stops.map(s => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join('');
      const bgDef = bg.type === 'radial'
        ? `<radialGradient id="${bgId}" cx="35%" cy="28%" r="82%">${stops}</radialGradient>`
        : `<linearGradient id="${bgId}" x1="0%" y1="0%" x2="100%" y2="100%">${stops}</linearGradient>`;
      const headwearSecColor = (HEADWEAR_COLORS.find(c => c.id === (cfg.headwearSecondaryColor || 'burgundy')) || HEADWEAR_COLORS[0]).swatch ?? '#1E3A5F';
      const fullWrapHeadwear = ['hijab','niqab','burqa','nun-veil','headscarf'].includes(cfg.headwear);
      const hideHair=fullWrapHeadwear||['tichel','turban'].includes(cfg.headwear);
      const standardHat = ['baseball-cap','beanie','beanie-pom','flat-cap','academic-cap','trucker-cap-forward','trucker-cap-sideways','trucker-cap-backwards','papal-mitre','fedora','fedora-wide','shtreimel','kufi','biretta'].includes(cfg.headwear);
      // One camera and one anatomical rig for every recipe. Hair, hats, wings and
      // other accessories are fitted to the portrait; they never resize the head.
      const headX=1.38, headY=1.14;
      const rigTransform=`translate(128 184) scale(${headX} ${headY}) translate(-128 -184)`;
      const foregroundScale=1.14;
      const foregroundTransform=`translate(128 58) scale(${foregroundScale}) translate(-128 -58)`;
      const headExtras=cfg.extras.filter(v=>['earrings','earring-hoop','earring-drop','gauge-medium','gauge-large','headphones','hearing-aid','earbuds','hair-clip','eye-patch','monocle','party-horn','cigar','sparkles'].includes(v));
      const bodyExtras=cfg.extras.filter(v=>!headExtras.includes(v)&&v!=='halo'&&(v!=='tallit'||cfg.outfit!=='tallit'));
      const kippahLift=skullcapHairLift(cfg.headwear,cfg.hairstyle);
      const brimClipId = idPrefix + '-below-brim';
      const earL = RIG.CX - m.earX, earR = RIG.CX + m.earX, neckX = RIG.CX - m.neckW / 2;

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="${size}" height="${size}" role="img" aria-label="${title}">
  <title>${title}</title>
  <defs>
    ${bgDef}
    ${toneStyle==='solid'? `<radialGradient id="${hairId}" cx="35%" cy="22%" r="83%"><stop offset="0%" stop-color="${hair.highlight}"/><stop offset="43%" stop-color="${hair.base}"/><stop offset="100%" stop-color="${hair.shadow}"/></radialGradient>`:buildHairGrad(hairId, toneStyle, hair.base, hair2.base, hair.shadow)}
    ${buildFadeGradDefs(idPrefix, hair.base)}${buildFadeGradDefs(idPrefix+'-actual',hair.base)}
    <radialGradient id="${faceId}" cx="42%" cy="32%" r="72%"><stop offset="0%" stop-color="${skin.highlight}"/><stop offset="68%" stop-color="${skin.base}"/><stop offset="100%" stop-color="${skin.shadow}"/></radialGradient>
    <radialGradient id="${idPrefix}-iris" cx="38%" cy="28%" r="75%"><stop offset="0%" stop-color="${eyeColor}"/><stop offset="50%" stop-color="${eyeColor}"/><stop offset="100%" stop-color="${cfg.eyeColor==='pure-white'?'#dedede':'#172033'}"/></radialGradient>
    <linearGradient id="${idPrefix}-sclera" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b7a89d"/><stop offset="40%" stop-color="#fffdf7"/><stop offset="100%" stop-color="#ece3da"/></linearGradient>
    <radialGradient id="${idPrefix}-nose-light"><stop offset="0%" stop-color="${skin.highlight}" stop-opacity=".9"/><stop offset="100%" stop-color="${skin.highlight}" stop-opacity="0"/></radialGradient>
    <clipPath id="${clipId}"><circle cx="128" cy="128" r="128"/></clipPath>
    <clipPath id="${idPrefix}-face-clip"><path d="${getFacePath('oval')}"/></clipPath>
    <clipPath id="${idPrefix}-actual-face-clip"><path d="${getFacePath(cfg.faceShape)}"/></clipPath>
    ${hairFaceClearanceDefs(idPrefix,cfg.faceShape)}
    <clipPath id="${brimClipId}"><path d="${hatHairAperture(cfg.headwear,cfg.hairstyle,m)}"/></clipPath>
  </defs>
  <g ${clipAttr}>
    <rect width="256" height="256" fill="url(#${bgId})"/>
    ${bg.orbColor ? `<circle cx="192" cy="56" r="76" fill="${bg.orbColor}" opacity="${bg.orbOpacity ?? .25}"/>` : ''}
    ${bg.orbColor ? `<circle cx="52" cy="212" r="64" fill="${bg.orbColor}" opacity="${(bg.orbOpacity ?? .25) * 0.5}"/>` : ''}
    ${renderExtras(cfg.extras, m, null, 'behind')}
    ${cfg.extras.includes('halo')?renderPortraitHalo():''}
    <g data-portrait-foreground-scale="${foregroundScale}" transform="${foregroundTransform}">
    <g transform="${rigTransform}" data-layer="portrait-back-head">${renderHeadwearBack(cfg.headwear, cfg.outfit==='burqa'?outfitColor.base:headwearColor, m, headwearSecColor)}
    ${!hideHair ? (standardHat?`<g clip-path="url(#${brimClipId})">${fittedHairBack(cfg.hairstyle,hairFill,hair.shadow,m,cfg.headwear)}</g>`:fittedHairBack(cfg.hairstyle,hairFill,hair.shadow,m,cfg.headwear)) : ''}</g>
    ${renderOutfitBack(cfg.outfit, outfitColor.base, outfitColor.shadow, outfitColor.accent, outfitColor.collar, skin.base, OUTFIT_COLORS.find(c => c.id === (cfg.outfitSecondaryColor || 'warm-oatmeal')) || OUTFIT_COLORS[5])}
    ${cfg.extras.includes('tallit')&&cfg.outfit!=='tallit'?renderTallitBack():''}
    ${renderNeck(m, skin.base, skin.shadow, !cfg.beard||cfg.beard==='none')}
    ${renderOutfitFront(cfg.outfit, outfitColor.base, outfitColor.shadow, outfitColor.accent, outfitColor.collar, skin.base, OUTFIT_COLORS.find(c => c.id === (cfg.outfitSecondaryColor || 'warm-oatmeal')) || OUTFIT_COLORS[5])}
    ${(()=>{const markup=renderExtras(bodyExtras,m,OUTFIT_COLORS.find(c=>c.id===(cfg.outfitSecondaryColor||'warm-oatmeal'))||OUTFIT_COLORS[5],'front',cfg.earSize,cfg.outfit);return cfg.jewelryColor==='silver'?markup.replace(/#E5B94C/g,'#CBD5E1').replace(/#B78926/g,'#64748B').replace(/#FFF7D6|#FFF8DB/g,'#F8FAFC'):markup})()}
    <g transform="${rigTransform}" data-portrait-head-scale="${headX}">
    ${!fullWrapHeadwear ? renderEars(m,skin.base,skin.shadow,cfg.earSize,cfg.earShape) : ''}
    <path d="${getFacePath(cfg.faceShape)}" fill="url(#${faceId})"/>
    ${(() => { const stg = AGE_STAGES.find(a => a.id === (cfg.ageStage || ({youth:'youth',adult:'no-blush','middle-aged':'weathered',senior:'elder'} as const)[cfg.ageAppearance])) || AGE_STAGES[0]; return (stg.id==='youth'?`<path d="M88 130 Q103 120 117 137 L112 151 Q93 151 88 130Z M168 130 Q153 120 139 137 L144 151 Q163 151 168 130Z" fill="${skin.blush}" opacity=".35" data-layer="youth-flush"/>`:'') + renderAgeTexture(stg.id, skin.shadow, m); })()}
    <ellipse cx="127" cy="133" rx="9" ry="12" fill="url(#${idPrefix}-nose-light)"/>${configuredNose(cfg.nose,skin.shadow).replace('stroke-width="2.3"','stroke-width="1.9"')}
    ${hideHair ? '' : (standardHat ? `<g data-clip="below-brim" clip-path="url(#${brimClipId})">${fittedHairFront(cfg.hairstyle,hairFill,hair.highlight,hair.shadow,m,idPrefix,cfg.headwear)}${renderHatSideRoots(cfg.hairstyle,hairFill,hair.highlight,m)}</g>` : fittedHairFront(cfg.hairstyle,hairFill,hair.highlight,hair.shadow,m,idPrefix,cfg.headwear))}
    ${hideHair?'':standardHat?`<g data-clip="hat-side-locks" clip-path="url(#${brimClipId})">${fittedHairLocks(cfg.hairstyle,hairFill,hair.shadow,hair.highlight,m,idPrefix)}</g>`:fittedHairLocks(cfg.hairstyle,hairFill,hair.shadow,hair.highlight,m,idPrefix)}
    ${renderFreckles(cfg.freckles || 'none', skin.shadow, m)}
    ${renderWrinkles(cfg.wrinkleType || 'none', cfg.wrinkleIntensity || 'medium', skin.shadow, m)}
    ${renderMole(cfg.mole || 'none', m)}
    ${(() => { const fhC = (HAIR_COLORS.find(h => h.id === (cfg.facialHairColor || cfg.hairColor)) || hair).base; const bd = cfg.beard || 'none'; const mu = (cfg.mustache === 'classic-mustache' ? 'mustache' : (cfg.mustache || 'none')); const connected=mu==='mustache'&&['short-beard','full-beard','connected-beard','long-beard'].includes(bd);return renderBeardBase(bd, fhC, m) + renderMouthSurround(bd, skin.base) + '<g data-portrait-mouth-expression="'+cfg.mouth+'" data-portrait-lip-fullness="'+cfg.lipFullness+'">' + configuredMouth(cfg.mouth, cfg.lipstickColor==='none'?undefined:LIPSTICK_COLORS.find(c=>c.id===cfg.lipstickColor)?.swatch,cfg.lipFullness) + '</g>' + (connected?'<g data-portrait-beard-join="true">'+renderMustacheLayer('full-beard',fhC,m)+'</g>':renderMustacheLayer(mu, fhC, m)); })()}
    ${hideHair?'':renderPeyot(cfg.peyot || 'none', hairFill, hair.shadow, m,cfg.earSize)}
    <g transform="translate(0 -3)">${configuredBrow(cfg.eyebrows,hair.base,cfg.eyebrowThickness)}</g>
    ${cfg.scar === 'black-eye' ? renderScar('black-eye', skin.shadow, m, idPrefix) : ''}
    <g data-portrait-eye-shape="${cfg.eyes}" data-eye-spacing="${cfg.eyeSpacing??'normal'}" transform="translate(128 121) scale(1.05 1.53) translate(-128 -121)">${renderEyes(cfg.eyes, eyeColor,cfg.eyeSpacing).replaceAll('fill="#FFFFFF"','fill="url(#'+idPrefix+'-sclera)"').replaceAll('fill="'+eyeColor+'"','fill="url(#'+idPrefix+'-iris)"').replace(/(<circle[^>]* r="(?:1\.[0-9]|1|2\.1)" )fill="url\(#[^"]+?-sclera\)"/g,'$1fill="#FFFFFF"')}${cfg.presentation==='feminine'?feminineLashes(cfg.eyes):''}</g>
    ${cfg.scar && cfg.scar !== 'black-eye' ? renderScar(cfg.scar, skin.shadow, m, idPrefix) : ''}
    ${renderEyewear(cfg.eyewear, eyewearColor, m, idPrefix)}
    <g transform="translate(0 ${kippahLift})">${fitHatVolume(renderHeadwearFront(cfg.headwear, cfg.outfit==='burqa'?outfitColor.base:headwearColor, m, headwearSecColor,cfg.faceShape),cfg.headwear,m)}</g>
    ${(()=>{const markup=renderExtras(headExtras,m,OUTFIT_COLORS.find(c=>c.id===(cfg.outfitSecondaryColor||'warm-oatmeal'))||OUTFIT_COLORS[5],'front',cfg.earSize);return cfg.jewelryColor==='silver'?markup.replace(/#E5B94C/g,'#CBD5E1').replace(/#B78926/g,'#64748B').replace(/#FFF7D6|#FFF8DB/g,'#F8FAFC'):markup})()}
    </g>
    </g>
  </g>
</svg>`;
    }

export function AvatarSvg({
  config,
  size = 160,
  className = '',
  title = 'DrashX user avatar',
  idPrefix,
  circular = true,
}: AvatarSvgProps) {
  const reactId = useId();
  const safePrefix = idPrefix || `dxav-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const markup = useMemo(
    () => renderAvatarSvgString(config, { idPrefix: safePrefix, size, title, circular }),
    [config, safePrefix, size, title, circular]
  );

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center leading-none ${className}`}
      style={{ width: /^\d+$/.test(safeSize(size)) ? Number(safeSize(size)) : safeSize(size), height: /^\d+$/.test(safeSize(size)) ? Number(safeSize(size)) : safeSize(size) }}
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
