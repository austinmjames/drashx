import {hasAvatarDetails,hasAvatarSlots,hasAvatarStudio,avatarAccessorySlots,avatarNeckwearAllowed,sanitizeCustomAvatar,avatarMouthExpression,lipFullness,showAvatarFacialHair,showAvatarLipstick,type CustomAvatarRecipe} from "@/lib/custom-avatar";

const line="var(--portrait-outline)",skin="var(--portrait-skin)",shadow="var(--portrait-skin-shadow)";
const hair="var(--portrait-hair)",hairLight="var(--portrait-hair-light)",hairAccent="var(--portrait-hair-accent, var(--portrait-hair))",facial="var(--portrait-facial)";
const shirt="var(--portrait-shirt)",shirtLight="var(--portrait-shirt-light)",hat="var(--portrait-hat)",hatLight="var(--portrait-hat-light)";
const secondary="var(--portrait-shirt-secondary,var(--portrait-white))";
const metal="var(--portrait-metal)",trim="var(--portrait-trim)",seam="var(--portrait-shirt-seam,var(--portrait-outline))";
const covered=(r:CustomAvatarRecipe)=>["headscarf","burqa","niqab","turban","hijab","tichel","nun-veil"].includes(r.headwear)||r.shirt==="burqa";
const crownCovered=(r:CustomAvatarRecipe)=>["cap","beanie","fedora","flat-cap","kufi","biretta","papal-mitre","shtreimel"].includes(r.headwear);
function headFit(r:CustomAvatarRecipe){
 if(r.version===2&&r.faceShape!=="automatic")return ({oval:{top:20,width:1},round:{top:23,width:1.15},square:{top:22,width:1.04},heart:{top:21,width:1.1},long:{top:18,width:.92},diamond:{top:21,width:.88}})[r.faceShape];
 return r.ageAppearance==="youth"?{top:23,width:.96}:r.presentation==="feminine"?{top:22,width:.98}:{top:22,width:1};
}
function hairFitTransform(r:CustomAvatarRecipe){const {top,width}=headFit(r);return `translate(60 ${top}) scale(${width} 1) translate(-60 -22)`;}
const feature={stroke:line,strokeWidth:1.35,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
/** Individual rope-like locks, rounded ends and segmented highlights. The
 * crown and longer side strands are separate front/back artwork layers. */
function LockStrands({paths,width=6.5,mirror=false}:{paths:readonly string[];width?:number;mirror?:boolean}){
 return <g transform={mirror?"translate(120 0) scale(-1 1)":undefined} fill="none" strokeLinecap="round" strokeLinejoin="round">
  {paths.map((d,i)=><g key={i} data-portrait-lock={i+1}><path d={d} stroke={line} strokeWidth={width+1.25}/><path d={d} stroke={i%3===1?hairAccent:hair} strokeWidth={width}/><path d={d} stroke={hairLight} strokeWidth="1.35" strokeDasharray="2.2 3.5" strokeDashoffset={i*1.4} opacity=".92"/></g>)}
 </g>;
}
function LocsBack({coveredCrown=false}:{coveredCrown?:boolean}){
 const paths=coveredCrown?["M33 41Q23 55 28 69Q24 82 30 95","M39 42Q31 60 34 76Q30 86 35 94","M43 43Q37 60 40 74Q36 83 42 90"]:["M45 19Q29 23 29 43Q20 65 27 78Q23 91 28 97","M40 20Q32 33 33 48Q26 63 32 77Q27 86 34 96","M49 18Q36 27 39 48Q31 64 38 77Q34 91 40 92","M48 25Q43 42 43 57Q39 77 45 88"];
 return <g data-portrait-locs-back><LockStrands paths={paths}/><LockStrands paths={paths} mirror/></g>;
}
function LocsFront({coveredCrown=false}:{coveredCrown?:boolean}){
 const side=coveredCrown?["M37 42Q31 55 35 70Q30 84 37 90","M42 43Q39 54 41 68L43 79"]:["M39 26Q31 43 35 55Q30 68 35 81Q32 88 37 95","M44 28Q37 40 40 56Q36 68 41 82"];
 return <g data-portrait-locs-front>
  {!coveredCrown&&<g data-portrait-hair-crown="locs"><path d="M35 35Q32 18 47 15Q60 10 75 15Q90 19 85 35L77 31Q60 25 43 31Z" fill={hair} {...feature}/>
   <LockStrands width={6} paths={["M40 29Q41 18 49 18L46 28Q45 34 43 38","M51 16Q50 28 54 33","M60 15Q57 23 61 30","M69 16Q72 25 67 32","M78 23Q76 16 73 18Q76 26 77 33"]}/>
  </g>}
  <LockStrands paths={side} width={5.7}/><LockStrands paths={side} width={5.7} mirror/>
 </g>;
}
function BraidsEnds({coveredCrown=false}:{coveredCrown?:boolean}){
 return <g data-portrait-braid-ends>{[false,true].map(mirror=><g key={String(mirror)} transform={mirror?"translate(120 0) scale(-1 1)":undefined}>
  <path d={coveredCrown?"M35 42Q30 61 33 74L32 99":"M38 33Q30 52 33 73L32 99"} fill="none" stroke={line} strokeWidth="8.5" strokeLinecap="round"/>
  {Array.from({length:coveredCrown?10:12},(_,i)=>{const y=(coveredCrown?46:37)+i*5,x=33+(i%2===0?-1.1:1.1);return <ellipse key={i} cx={x} cy={y} rx="3.6" ry="4.5" transform={`rotate(${i%2===0?-30:30} ${x} ${y})`} fill={i%3===1?hairAccent:hair} stroke={hairLight} strokeWidth=".8"/>;})}
  <path d="M29 95h7" stroke={metal} strokeWidth="1.7" strokeLinecap="round"/>
 </g>)}</g>;
}
function HairBack({r}:{r:CustomAvatarRecipe}){
 if(covered(r)||!showAvatarFacialHair(r)&&r.hair==="sidelocks")return null;
 if(r.hair==="man-bun"&&!crownCovered(r))return <g data-portrait-man-bun><ellipse cx="60" cy="13" rx="12" ry="10" fill={hair} {...feature}/><path d="M51 12Q62 4 69 14M54 15Q62 11 66 18" fill="none" stroke={hairLight} strokeWidth="1.6"/><path d="M52 17Q60 21 68 17" fill="none" stroke={hairAccent} strokeWidth="3"/></g>;
 if(r.hair==="mullet")return <g data-portrait-mullet-back {...feature}><path d="M35 43Q28 65 32 77L27 93Q36 102 47 95L44 70L46 44ZM85 43Q92 65 88 77L93 93Q84 102 73 95L76 70L74 44Z" fill={hair}/><path d="M35 57Q31 74 35 91M85 57Q89 74 85 91" stroke={hairAccent} strokeWidth="3.2" fill="none"/></g>;
 if(r.hair==="locs")return <LocsBack coveredCrown={crownCovered(r)}/>;
 if(r.hair==="braids")return <BraidsEnds coveredCrown={crownCovered(r)}/>;
 if(crownCovered(r)){
  // Only intentional lower locks remain outside a structured hat's crown.
  const tails:Partial<Record<CustomAvatarRecipe["hair"],string>>={
   long:"M34 39L27 88Q23 97 43 99L54 89H66L77 99Q97 103 98 91L86 39Z",
   "shoulder-length":"M34 39L27 86Q26 96 43 96L54 86H66L77 96Q93 97 93 86L86 39Z",
   bob:"M34 39L27 82Q25 91 44 84H76Q94 91 94 82L86 39Z",
   ponytail:"M82 39Q100 46 97 63L90 94Q77 90 81 66Z",
   sidelocks:"M34 41Q25 63 32 83Q36 90 41 79L39 41ZM86 41Q95 63 88 83Q84 90 79 79L81 41Z",
  };const path=tails[r.hair];return path?<path data-portrait-hair-ends d={path} fill={hair} {...feature}/>:null;
 }
 if(r.hair==="shoulder-length")return <path d="M31 31Q29 10 60 12Q92 10 92 36L93 89Q79 97 65 89L43 96Q26 96 27 86Z" fill={hair} {...feature}/>;
 if(r.hair==="long")return <path d="M31 31Q29 9 60 12Q92 10 92 36L98 98Q79 102 65 92L43 99Q23 103 24 91Z" fill={hair} {...feature}/>;
 if(r.hair==="bun")return <><ellipse cx="79" cy="17" rx="12" ry="11" fill={hair} {...feature}/><path d="M72 10Q84 12 85 20M72 14Q82 17 80 24" stroke={hairLight} fill="none" strokeWidth="1.6"/><path d="M32 38Q30 15 60 15Q88 15 89 40L86 72H34Z" fill={hair} {...feature}/></>;
 if(r.hair==="ponytail")return <g><path d="M75 24Q104 27 97 63L90 94Q77 90 81 66Z" fill={hair} {...feature}/><path d="M86 31Q97 45 88 78" stroke={hairLight} fill="none" strokeWidth="1.8"/><path d="M82 28L91 32" stroke={metal} strokeWidth="2.4" strokeLinecap="round"/></g>;
 if(r.hair==="bob")return <path d="M29 38Q28 11 60 11Q92 11 92 38L94 86Q83 93 76 84L44 84Q34 93 25 86Z" fill={hair} {...feature}/>;
 if(r.hair==="sidelocks")return <g><path d="M33 41Q25 63 32 83Q36 90 41 79L39 40Z" fill={hair} {...feature}/><path d="M86 41Q95 63 88 83Q84 90 79 79L81 40Z" fill={hair} {...feature}/><path d="M34 49q-7 9 1 16q5 6 0 12M86 49q7 9 -1 16q-5 6 0 12" stroke={hairLight} strokeWidth="1.65" fill="none" strokeLinecap="round"/></g>;
 return null;
}
function Clothing({r}:{r:CustomAvatarRecipe}){
 const slots=avatarAccessorySlots(r),replaceTie=hasAvatarSlots(r)&&slots.neckwear!=="none"&&avatarNeckwearAllowed(r,slots.neckwear);
 return <g {...feature}>
  <path d="M15 120Q19 103 35 97L48 92Q60 97 72 92L85 97Q101 103 105 120Z" fill={shirt}/>
  <path d="M48 83V94Q60 101 72 94V83" fill={shadow}/>
  {r.shirt==="t-shirt"&&<path d="M47 93Q60 107 73 93L78 96Q60 115 42 96Z" fill={shirtLight}/>}
  {r.shirt==="button-up"&&<><path d="M46 92L60 101L50 110L42 95Z M74 92L60 101L70 110L78 95Z" fill={shirtLight}/><path d="M60 101V120" stroke={shirtLight} strokeWidth="2"/><circle cx="60" cy="110" r="1.4" fill={trim}/><circle cx="60" cy="117" r="1.4" fill={trim}/></>}
  {r.shirt==="polo"&&<><path d="M46 92L60 102L51 107L43 96Z M74 92L60 102L69 107L77 96Z" fill={shirtLight}/><path d="M60 102V114" stroke={shirtLight}/><circle cx="60" cy="108" r="1.3" fill={trim}/></>}
  {r.shirt==="sweater"&&<><path d="M46 92Q60 101 74 92L80 98Q60 112 40 98Z" fill={shirtLight}/><path d="M27 106V120M93 106V120" stroke={shirtLight} strokeWidth="2"/>{[48,53,60,67,72].map(x=><path key={x} d={`M${x} 101v5`} stroke={shirt}/>)}</>}
  {r.shirt==="jacket"&&<g stroke={seam}><path d="M43 92Q60 106 77 92L72 120H48Z" fill={secondary}/><path d="M45 92Q60 103 75 92L74 97Q60 111 46 97Z" fill={shirtLight}/><path d="M45 92L34 99L47 107L43 112L51 120H32L37 103Z M75 92L86 99L73 107L77 112L69 120H88L83 103Z" fill={shirt}/><path d="M47 107L51 120M73 107L69 120" fill="none"/></g>}

  {r.shirt==="hoodie"&&<><path d="M37 96Q41 83 48 87L60 98L72 87Q79 83 83 96L72 108L60 102L48 108Z" fill={shirtLight}/><path d="M52 103v14M68 103v14" stroke={trim} strokeWidth="2"/><path d="M47 116Q60 111 73 116" fill="none"/></>}
  {(r.shirt==="suit-open"||r.shirt==="suit-tie"||r.shirt==="missionary-shirt")&&<g stroke={seam}><path d="M42 91L60 99L78 91L73 120H47Z" fill={secondary}/>{r.shirt==="suit-open"?<><path data-portrait-open-shirt d="M51 92L60 110L69 92L60 98Z" fill={skin}/><path d="M48 92L59 109L49 104L43 95Z M72 92L61 109L71 104L77 95Z" fill={secondary}/></>:<><path d="M47 92L60 100L51 107L43 96Z M73 92L60 100L69 107L77 96Z" fill={secondary}/><path d="M60 100V120" stroke={shirtLight}/></>}{r.shirt==="missionary-shirt"&&!replaceTie&&<path data-portrait-garment-tie d="M57 101L63 101L65 116L60 120L55 116Z" fill={shirtLight}/>} {r.shirt!=="missionary-shirt"?<><path d="M43 93L32 99L45 108L41 113L51 120ZM77 93L88 99L75 108L79 113L69 120Z" fill={shirt}/><path d="M60 110V120" stroke={shirtLight}/><circle cx="60" cy="117" r="1.3" fill={trim}/></>:<><path d="M15 120Q19 103 35 97L44 94L49 120ZM105 120Q101 103 85 97L76 94L71 120Z" fill={secondary}/>{!hasAvatarSlots(r)&&<g><rect x="75" y="108" width="14" height="5" rx="1" fill={line}/><path d="M77 110h10" stroke="var(--portrait-white)" strokeWidth="1"/></g>}</>}</g>}
  {r.shirt==="tallit"&&<><path d="M35 96L47 91L48 108L53 120H23Z M85 96L73 91L72 108L67 120H97Z" fill="var(--portrait-white)"/><path d="M36 98L28 118M42 96L36 119M84 98L92 118M78 96L84 119" stroke={shirtLight} strokeWidth="3"/><path d="M24 119h28M68 119h28" stroke={line} strokeWidth="1" strokeDasharray="1 2"/></>}
  {r.shirt==="kittel"&&<><path d="M15 120Q21 103 36 97L48 92L60 102L72 92L84 97Q99 103 105 120Z" fill="var(--portrait-white)"/><path d="M47 93L60 103L73 93M60 103V120" stroke={shirtLight} fill="none"/><circle cx="60" cy="109" r="1"/><circle cx="60" cy="116" r="1"/></>}
  {r.shirt==="pastor-robe"&&<g stroke={seam}><path d="M40 92Q60 104 80 92L92 120H28Z" fill={shirt}/><path d="M43 93L52 99L52 120H42Z M77 93L68 99L68 120H78Z" fill={shirtLight}/><path d="M47 106v11M43 110h8M73 106v11M69 110h8" stroke={trim} strokeWidth="2.2"/><path d="M58 104V120M25 113L29 120M95 113L91 120" fill="none"/></g>}
  {(r.shirt==="clerical-shirt"||r.shirt==="cassock")&&<><path d="M47 91Q60 95 73 91L74 101Q60 105 46 101Z" fill={shirt} stroke={seam}/><rect x="55.5" y="93" width="9" height="7.5" rx=".7" fill="var(--portrait-white)" stroke="none"/>{r.shirt==="cassock"&&<><path d="M60 103V120" stroke={shirtLight}/>{[107,112,117].map(y=><circle key={y} cx="60" cy={y} r="1" fill={trim}/>)}</>}</>}
  {r.shirt==="thobe"&&<><path d="M47 90Q60 95 73 90L74 99Q60 103 46 99Z" fill={shirtLight} stroke={seam}/><path d="M57 100H63V117H57Z" fill={shirtLight} stroke={seam}/><circle cx="60" cy="108" r="1.2" fill={trim}/></>}
  {r.shirt==="abaya"&&<><path d="M47 91L60 104L73 91L83 99L71 120H49L37 99Z" fill={shirtLight}/><path d="M47 96L60 108L73 96M60 108V120" fill="none" stroke={trim} strokeWidth="2"/></>}
  {r.shirt==="burqa"&&<path d="M47 87Q60 91 73 87L92 102L105 120H15L28 102Z" fill={shirtLight}/>}
 </g>;
}
function FaceOutline({r}:{r:CustomAvatarRecipe}){
 const automatic=r.ageAppearance==="youth"?"M37 34Q42 23 60 23Q78 23 83 34L83 58Q82 79 60 87Q38 79 37 58Z":r.presentation==="masculine"?"M36 34Q42 22 60 22Q78 22 84 34L84 60Q82 77 72 86L60 90L48 86Q38 77 36 60Z":r.presentation==="feminine"?"M36 35Q42 22 60 22Q78 22 84 35L83 59Q81 78 60 91Q39 78 37 59Z":"M36 35Q41 22 60 22Q79 22 84 35L84 60Q83 79 60 90Q37 79 36 60Z";
 const shapes={oval:"M36 35Q41 20 60 20Q79 20 84 35L84 59Q81 81 60 91Q39 81 36 59Z",round:"M33 36Q41 23 60 23Q79 23 87 36L88 60Q87 82 60 88Q33 82 32 60Z",square:"M35 34Q41 22 60 22Q79 22 85 34L84 68Q84 82 72 88H48Q36 82 36 68Z",heart:"M33 32Q42 22 60 21Q78 22 87 32L85 54Q82 75 60 92Q38 75 35 54Z",long:"M38 31Q42 18 60 18Q78 18 82 31L82 60Q80 84 60 94Q40 84 38 60Z",diamond:"M40 31Q45 21 60 21Q75 21 80 31L80 58Q76 77 60 90Q44 77 40 58Z"};
 const outline=r.version===2&&r.faceShape!=="automatic"?shapes[r.faceShape]:automatic;
 return <g {...feature}>
  <path d="M36 50Q27 46 28 58Q29 66 37 65M84 50Q93 46 92 58Q91 66 83 65" fill={skin}/>
  <path d="M32 54Q35 55 34 61M88 54Q85 55 86 61" stroke={shadow} fill="none"/>
  <path d={outline} fill={skin}/>
  <path d="M38 59Q41 81 60 86Q79 81 82 59Q80 80 60 90Q40 80 38 59Z" fill={shadow} stroke="none" opacity=".42"/>
 </g>;
}
function FrontHairEnds({r}:{r:CustomAvatarRecipe}){
 const bottom=r.hair==="long"?97:r.hair==="shoulder-length"?88:r.hair==="bob"?77:r.hair==="locs"?82:null;
 if(bottom===null)return null;
 return <g {...feature} data-portrait-hair-front-ends><path d={`M35 39Q31 54 30 67L30 ${bottom-5}Q34 ${bottom} 40 ${bottom-3}L36 64Q38 51 39 40Z M85 39Q89 54 90 67L90 ${bottom-5}Q86 ${bottom} 80 ${bottom-3}L84 64Q82 51 81 40Z`} fill={hair}/><path d={`M33 51Q35 66 33 ${bottom-9}M87 51Q85 66 87 ${bottom-9}`} stroke={r.hairColor.startsWith("black-")?hairAccent:hairLight} strokeWidth={r.hairColor.startsWith("black-")?3:1.4} fill="none"/></g>;
}
function HairFront({r}:{r:CustomAvatarRecipe}){
 if(r.hair==="bald"||covered(r))return null;
 if(r.hair==="locs")return <LocsFront coveredCrown={crownCovered(r)}/>;
 if(crownCovered(r))return <g data-portrait-temple-hair {...feature}><path d="M34 37L39 37L39 45L35 49Z M86 37L81 37L81 45L85 49Z" fill={hair} opacity={r.hair==="buzz-cut"?.52:1}/><FrontHairEnds r={r}/></g>;
 if(r.hair==="buzz-cut"){
  // Near-scalp cut: low strip and short stubble, unlike full crown hairstyles.
  const stubble=[[43,26],[48,24],[53,23],[58,23],[63,23],[68,24],[73,25],[78,27],[39,30],[44,29],[49,28],[55,27],[60,27],[65,28],[71,29],[77,30],[81,33],[37,35],[41,34],[79,35],[83,36]];
  return <g data-portrait-hair-crown="buzz-cut" data-portrait-buzz-texture><path d="M36 37Q36 28 45 23Q60 18 75 23Q84 28 84 37L81 40Q78 29 60 29Q42 29 39 40Z" fill={hair} opacity=".48" stroke={hair} strokeWidth=".7"/>{stubble.map(([x,y],i)=><circle key={i} cx={x} cy={y} r=".72" fill={i%3===1?hairAccent:hair} opacity=".85"/>)}</g>;
 }
 const paths:Record<Exclude<CustomAvatarRecipe["hair"],"bald"|"buzz-cut"|"locs">,string>={
  "mid-fade":"M38 39Q36 17 60 14Q84 17 82 39Z",
  "skin-fade-pomp":"M39 34Q38 12 62 9Q84 10 82 34Z",
  "taper-fade-curls":"M37 39Q30 21 48 14Q62 4 76 14Q92 21 83 39Z",
  "textured-quiff":"M36 40Q30 18 49 12L59 8L68 15L78 10Q88 24 84 40Z",
  "messy-short":"M36 42Q28 18 43 15L50 9L59 14L67 8L77 15Q90 22 84 42Z",
  mohawk:"M48 34Q47 20 51 12L54 5Q58 2 60 9L64 4Q70 7 72 17L72 33Q60 36 48 34Z",
  mullet:"M34 43Q29 24 40 16Q57 8 76 17Q88 25 86 43L78 34L74 27Q59 31 47 26L40 36Z",
  "man-bun":"M34 45Q28 22 43 16Q60 10 77 16Q92 23 86 45L81 38Q76 29 60 25Q44 29 39 38Z",
  "side-part":"M34 46Q27 24 40 14Q58 8 78 16Q93 24 86 45L79 36Q77 24 60 25Q49 30 43 20L39 37Z",
  "crew-cut":"M34 43Q30 29 35 21Q60 7 85 21Q90 29 86 43L80 29Q60 23 40 29Z",
  undercut:"M34 43L33 30Q28 13 48 11Q65 6 80 14Q91 19 88 32L84 43L77 28Q55 35 40 27Z",
  "slicked-back":"M34 46Q28 26 35 17Q48 7 70 12Q92 13 87 43L81 40L78 28Q66 22 57 23Q45 24 40 31L39 44Z",
  "shoulder-length":"M34 48Q26 21 43 13Q60 8 79 15Q95 24 87 48L80 42Q79 28 65 27Q49 34 40 30Z",
  pixie:"M34 45Q27 23 41 15Q57 5 70 14Q84 7 91 22L87 43L79 34L76 24L65 31L57 20L44 33L39 42Z",
  bob:"M33 49Q26 22 43 14Q60 9 79 14Q94 22 87 49L78 35Q59 35 43 28L39 49Z",
  ponytail:"M34 46Q28 20 45 14Q63 8 80 18Q92 26 87 46L81 40Q75 24 67 25Q51 32 40 29L39 44Z",
  afro:"M34 48Q21 47 20 33Q15 20 28 12Q34 2 49 6Q61 -1 74 6Q91 3 96 17Q106 26 98 40Q96 49 85 48L80 37Q70 30 60 34Q49 30 40 37Z",
  short:"M34 46Q25 24 42 14Q61 7 79 16Q93 24 86 46L82 39Q80 25 69 26Q50 35 40 29L39 44Z",
  wavy:"M33 46Q25 36 32 22Q38 12 49 17Q56 6 66 16Q77 9 83 22Q95 24 87 46L81 41Q81 26 72 30Q63 23 51 30Q41 18 38 43Z",
  curly:"M34 48Q25 43 29 34Q20 26 30 19Q28 9 42 12Q47 3 59 11Q67 2 77 12Q90 9 92 22Q101 28 91 38Q96 48 85 48L82 39Q80 31 72 34Q61 39 53 31Q43 37 38 32Z",
  sidelocks:"M33 46Q29 21 43 15Q63 9 78 16Q92 23 87 46L82 43L81 29Q68 25 61 30Q46 25 39 30L38 43Z",
  long:"M34 48Q23 21 43 13Q63 8 79 17Q94 25 87 48L80 42Q82 28 70 25Q61 33 45 29L39 47Z",
  bun:"M33 45Q27 23 44 16Q60 11 78 18Q94 22 87 45L81 39Q80 27 70 27Q51 34 40 29L38 43Z",
  braids:"M33 46Q26 25 40 16Q60 9 80 16Q94 26 87 46L81 39L76 29L68 26L60 25L52 26L44 29L39 42Z",
 };
 const mixed=r.hairColor.startsWith("black-");
 const accentPath=r.hair==="mohawk"?"M60 10Q56 20 60 31":r.hair==="afro"?"M31 22q5 -8 11 -4M52 12q6 -6 12 1M78 18q7 -4 9 5":r.hair==="curly"?"M37 19q5 -5 9 0M54 13q5 -3 8 2M76 18q6 -3 9 3":r.hair==="wavy"?"M35 25Q41 17 49 23T65 22T80 26":r.hair==="pixie"?"M40 22L49 16L54 21M67 19L77 16L84 24":r.hair==="man-bun"?"M40 27Q49 17 60 17Q72 17 80 27":r.hair==="side-part"?"M48 18Q63 12 79 21":r.hair==="slicked-back"?"M38 27Q45 15 72 17":r.hair==="undercut"?"M43 19Q62 9 79 20":r.hair==="crew-cut"?"M42 23Q60 17 78 23":r.hair==="braids"?"M52 17L48 27M68 17L72 27":"M40 23Q52 15 68 19Q79 20 82 29";
 return <g data-portrait-hair-crown={r.hair} {...feature}><path d={paths[!showAvatarFacialHair(r)&&r.hair==="sidelocks"?"short":r.hair]} fill={hair}/>{r.hair==="mohawk"&&<g fill="none" stroke={hairLight} strokeWidth="1.4"><path d="M55 16L56 29M64 13L64 29"/><path d="M35 33l3 -4M37 38l3 -4M82 29l3 4M80 34l3 4" strokeDasharray="1 2"/></g>}{r.hair==="afro"?<g fill="none" stroke={hairLight} strokeWidth="1.5" strokeLinecap="round"><path d="M28 26q-3 -5 3 -8q6 -2 8 4M40 14q4 -7 10 -2q4 4 -1 7M56 12q7 -7 13 0q3 4 -2 7M76 15q6 -4 10 1q3 4 -2 7M86 27q7 -5 9 2q0 5 -5 5M26 35q4 -5 9 0q4 5 -1 7M48 25q5 -6 11 -1q4 3 0 7M69 25q6 -5 12 1q2 4 -2 6"/></g>:r.hair==="side-part"?<g stroke={hairLight} strokeWidth="1.8" fill="none"><path d="M43 17Q43 26 39 35M45 17Q60 9 79 18M47 21Q63 16 81 25M49 25Q64 23 78 31"/></g>:r.hair==="slicked-back"?<g stroke={hairLight} strokeWidth="1.8" fill="none"><path d="M36 28Q41 15 60 15Q74 14 82 20M40 24Q46 18 64 17Q75 17 83 23"/></g>:r.hair==="wavy"?<g stroke={hairLight} strokeWidth="1.8" fill="none"><path d="M35 24Q41 13 49 21T65 20T81 25M41 29Q49 20 56 26T71 25T83 33"/></g>:r.hair==="undercut"?<g stroke={hairLight} strokeWidth="1.6" fill="none"><path d="M35 31v7M85 33v7M45 17Q61 7 79 18M44 22Q62 14 82 24"/></g>:r.hair==="curly"?<g fill="none" stroke={hairLight} strokeWidth="1.4"><path d="M35 23q5 -8 12 -3M50 15q7 -6 13 0M68 16q8 -4 13 4M80 25q8 -2 9 6"/></g>:r.hair==="braids"?<g stroke={hairLight} strokeWidth="1.2" fill="none">{[41,49,60,71,80].map((x,i)=><path key={x} d={`M60 13Q${x} 18 ${x} ${29+i%2*3}`}/>)}</g> :<path d={r.hair==="mohawk"?"M54 15Q60 9 66 15":r.hair==="man-bun"?"M40 26Q48 18 60 17Q72 18 80 26":"M39 21Q52 13 67 18Q79 19 84 28"} fill="none" stroke={hairLight} strokeWidth="2" strokeLinecap="round"/>}{mixed&&<path data-portrait-hair-dyed-section d={accentPath} fill="none" stroke={hairAccent} strokeWidth="4.2" strokeLinecap="round"/>}<FrontHairEnds r={r}/></g>;
}
function Eyes({r}:{r:CustomAvatarRecipe}){
 // Each asymmetric shape is authored for the left eye, with the outer corner
 // at x=-9. Mirror the complete eye/brow/lash geometry across the face.
 const shape={almond:"M-9 0Q0 -6 9 0Q0 6 -9 0Z",round:"M-7.5 0Q-6 -4.8 0 -4.8Q6 -4.8 7.5 0Q6 4.8 0 4.8Q-6 4.8 -7.5 0Z",narrow:"M-9 0Q0 -3.8 9 0Q0 4 -9 0Z",wide:"M-8 0Q-7 -7 0 -7Q7 -7 8 0Q7 7 0 7Q-7 7 -8 0Z",upturned:"M-9 -3Q-1 -6 9 2Q1 5 -9 -3Z",downturned:"M-9 3Q-1 -6 9 -2Q1 6 -9 3Z",hooded:"M-9 0Q-2 -3 9 1Q0 5 -9 0Z",monolid:"M-9 -1Q0 -4 9 1Q0 4.2 -9 -1Z","deep-set":"M-8 -1Q0 -6 8 -1Q4 5 0 5Q-4 5 -8 -1Z",happy:""}[r.eyes];
 const detail=hasAvatarDetails(r)?r:null;
 const brow=detail?.eyebrowShape==="straight"?"M-9 -11L9 -11":detail?.eyebrowShape==="arched"?"M-9 -10Q-2 -19 9 -11":detail?.eyebrowShape==="rounded"?"M-9 -10Q0 -16 9 -10":detail?.eyebrowShape==="angled"?"M-9 -10L0 -16L9 -10":null;
 const browWeight=detail?.eyebrowThickness==="thin"?1:detail?.eyebrowThickness==="medium"?2.2:detail?.eyebrowThickness==="thick"?3.3:r.presentation==="masculine"?2.4:1.9;
 const shallow=["narrow","hooded","monolid"].includes(r.eyes),tilted=["upturned","downturned"].includes(r.eyes);
 const irisY=tilted?-.1:0,irisRY=shallow?1.55:tilted?2.3:r.eyes==="round"?3.2:r.eyes==="wide"?3.6:r.eyes==="deep-set"?2.8:2.45;
 return <g {...feature}>
  {[48,72].map((x,i)=><g key={x} data-portrait-eye-side={i===0?"left":"right"} transform={`translate(${x} 49) scale(${i===0?".82":"-.82"} .85)`}>
   <path d={brow??"M-9 -11Q-2 -15 8 -12"} fill="none" stroke={hair} strokeWidth={browWeight}/>
   {r.eyes==="happy"?<path d="M-8 2Q0 -7 8 2" fill="none" strokeWidth="2"/>:<><path data-portrait-eye-shape={r.eyes} d={shape} fill="var(--portrait-white)"/><ellipse cy={irisY} rx={shallow?2.7:3.6} ry={irisRY} fill="var(--portrait-eye)" stroke="none"/><ellipse cy={irisY} rx="1.55" ry={shallow?1:1.7} fill="var(--portrait-pupil)" stroke="none"/><circle cx={i===0?-1:1} cy={irisY-.7} r={shallow?".5":".8"} fill="var(--portrait-white)" stroke="none"/>{r.eyes==="hooded"&&<path d="M-9 -2Q-2 -6 8 -3" fill="none" stroke={shadow} strokeWidth="1.65"/>}</>}
   {r.presentation==="feminine"&&r.eyes!=="happy"&&<path d="M-8 -1l-2 -2M-5 -3l-1 -2" stroke={line} strokeWidth="1.2"/>}
  </g>)}
 </g>;
}
function Nose({r}:{r:CustomAvatarRecipe}){
 const path={small:"M59 55l-2 7q3 2 6 0",rounded:"M58 54Q55 60 55 63Q60 68 65 63Q65 60 62 59",straight:"M60 54L57 63Q61 66 65 63",broad:"M58 54Q55 60 54 63Q56 66 59 65Q60 66 62 65Q65 66 66 63L63 59",long:"M60 53L56 65Q60 68 65 65"}[r.nose];
 return <path d={path} stroke="var(--portrait-nose)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>;
}
function FacialHair({r}:{r:CustomAvatarRecipe}){
 if(r.facialHair==="none"||!showAvatarFacialHair(r))return null;
 if(r.facialHair==="stubble")return <g fill={facial} opacity=".64">{[...Array(15)].map((_,i)=><circle key={i} cx={39+i*3} cy={73+Math.sin(i/14*Math.PI)*10} r="0.9"/>)}<circle cx="47" cy="69" r=".9"/><circle cx="73" cy="69" r=".9"/></g>;
 if(r.facialHair==="sideburns")return <path d="M35 45L40 46L40 68L35 71Z M85 45L80 46L80 68L85 71Z" fill={facial} {...feature}/>;
 if(r.facialHair==="pencil-mustache")return <path d="M50 69Q56 66 60 69Q64 66 70 69" fill="none" stroke={facial} strokeWidth="1.7" strokeLinecap="round"/>;
 if(r.facialHair==="chevron-mustache")return <path d="M47 71Q50 63 60 67Q70 63 73 71L67 73L60 70L53 73Z" fill={facial} {...feature}/>;
 if(r.facialHair==="horseshoe")return <path d="M48 70Q60 64 72 70L73 84L68 84L67 73Q60 70 53 73L52 84H47Z" fill={facial} {...feature}/>;
 // Match the jaw rather than the crown; the heart face has a broad forehead
 // but a tapered jaw. Preserve the natural fit of older automatic recipes.
 const faceWidth=r.version===2?({automatic:1,oval:1,round:1.14,square:1.04,heart:r.facialHair==="connected-beard"?1.03:.98,long:.92,diamond:.85})[r.faceShape]:1;
 const beardFit=faceWidth===1?undefined:`translate(60 0) scale(${faceWidth} 1) translate(-60 0)`;
 const mustache=<path d="M48 70Q51 65 58 68L60 70L62 68Q69 65 72 70Q67 74 60 71Q53 74 48 70Z" fill={facial} stroke={line} strokeWidth="0.8"/>;
 // Blend the outer corners of a beard's mustache into its cheek hair,
 // leaving an opening around the mouth for every expression/lip choice.
 const beardJoin=<path data-portrait-beard-join d="M48 69Q46 71 46 75L48 79L52 76Q50 73 53 71Z M72 69Q74 71 74 75L72 79L68 76Q70 73 67 71Z" fill={facial} stroke="none"/>;
 if(r.facialHair==="mustache")return mustache;
 if(r.facialHair==="handlebar")return <g>{mustache}<path d="M49 71Q42 71 43 66M71 71Q78 71 77 66" stroke={facial} strokeWidth="3" fill="none" strokeLinecap="round"/></g>;
 if(r.facialHair==="connected-beard")return <g transform={beardFit}><path d="M35 39Q39 43 41 49Q40 62 45 68Q49 72 51 74Q55 78 60 78Q65 78 69 74Q71 72 75 68Q80 62 79 49Q81 43 85 39L84 75Q82 94 60 99Q38 94 36 75Z" fill={facial} {...feature}/>{beardJoin}{mustache}</g>;
 if(r.facialHair==="long-beard")return <g transform={beardFit}><path d="M36 61L46 74Q52 79 60 75Q68 79 74 74L84 61L85 82Q82 99 60 110Q38 99 35 82Z" fill={facial} {...feature}/>{beardJoin}{mustache}</g>;
 if(r.facialHair==="goatee")return <g>{mustache}<path d="M53 79Q60 83 67 79L65 88Q60 94 55 88Z" fill={facial} {...feature}/></g>;
 return <g transform={beardFit}><path d={r.facialHair==="full-beard"?"M36 61Q40 66 43 65L46 74Q52 78 56 76Q60 74 64 76Q70 78 74 74L77 65Q80 66 84 61L84 77Q82 88 60 96Q38 88 36 77Z":"M38 66Q43 70 46 75Q53 83 60 79Q67 83 74 75L82 66L81 79Q77 89 60 91Q43 89 39 79Z"} fill={facial} {...feature}/>{beardJoin}{mustache}</g>;
}
function Mouth({r}:{r:CustomAvatarRecipe}){
 const color=showAvatarLipstick(r)?"var(--portrait-lipstick)":"var(--portrait-lip)";
 const expression=avatarMouthExpression(r),fullness=lipFullness(r.mouth);
 // Lip controls never replace the expression geometry. Keep the opening dark
 // and teeth distinct from the lip border, even with makeup/full lips.
 const paths={"kissy-face":"M54 74Q60 69 66 74Q60 81 54 74Z",smile:"M51 73Q60 80 69 73","straight-face":"M51 75H69",smirk:"M51 75Q59 78 69 71","open-smile":"M50 72Q60 77 70 72Q68 83 60 83Q52 83 50 72Z",calm:"M51 73Q60 79 69 73",happy:"M50 73Q60 77 70 73Q68 84 60 84Q52 84 50 73Z",thoughtful:"M52 75Q60 72 69 74",serious:"M51 75Q60 72 69 75",surprised:"M56 75Q60 69 64 75Q67 83 60 85Q53 83 56 75Z"};
 const open=expression==="happy"||expression==="surprised"||expression==="open-smile";
 const strokeWidth=fullness==="full"?3:fullness==="thin"?1:1.7;
 const offset=showAvatarFacialHair(r)&&!["none","stubble","sideburns"].includes(r.facialHair)?0:r.version===2&&r.faceShape==="round"?-1:0;
 return <g data-portrait-mouth-expression={expression} data-portrait-lip-fullness={fullness} transform={offset?`translate(0 ${offset})`:undefined}><path data-portrait-mouth-shape d={paths[expression]} fill={open?"var(--portrait-pupil)":"none"} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round"/>{(expression==="happy"||expression==="open-smile")&&<path d="M54 76Q60 78 66 76" stroke="var(--portrait-white)" strokeWidth="1.4" strokeLinecap="round" fill="none"/>}</g>;
}
// Nested deterministic clusters: irregular cheek and nose positions, never random at render.
const frecklePositions=[[43,58],[48,61],[55,59],[65,59],[72,60],[77,58],[46,56],[51,63],[58,56],[63,56],[70,63],[75,55],[40,61],[45,64],[52,56],[57,62],[68,56],[79,62],[41,56],[49,65],[54,65],[66,65],[73,65],[80,56]];
function FaceMarks({r}:{r:CustomAvatarRecipe}){if(!hasAvatarDetails(r)||(r.freckles==="none"&&r.mole==="none"))return null;const count=Number(r.freckles.split("-")[0]),detailed=Number.isFinite(count),dots=detailed?frecklePositions.slice(0,count):r.freckles==="light"?[[44,59],[48,61],[72,61],[76,59]]:r.freckles==="many"?[[41,57],[44,60],[48,57],[51,62],[55,58],[65,58],[69,62],[72,57],[76,60],[79,57]]:[];const mole=r.mole==="left-cheek"?[43,70]:r.mole==="right-cheek"?[77,70]:r.mole==="near-lip"?[71,74]:null;return <g>{dots.map(([x,y],i)=><circle key={i} data-portrait-freckle={detailed?"detail":"legacy"} cx={x} cy={y} r={detailed?(i%3===0?".85":".65"):".9"} fill={detailed?"color-mix(in srgb, var(--portrait-skin), black 65%)":line} opacity={detailed?(r.freckles.endsWith("-dark")?".75":".38"):".6"}/>)}{mole&&<circle cx={mole[0]} cy={mole[1]} r="1.5" fill={line}/>}</g>;}
function Peyot({r}:{r:CustomAvatarRecipe}){if(!hasAvatarDetails(r)||r.presentation==="feminine"||r.peyot==="none"||["burqa","niqab","hijab","headscarf","nun-veil","tichel"].includes(r.headwear)||r.shirt==="burqa")return null;const y=r.peyot==="short"?65:r.peyot==="medium"?82:103;return <g data-portrait-peyot={r.peyot} stroke={hair} strokeWidth="5.2" strokeLinecap="round" fill="none"><path d={`M36 41Q29 52 33 62Q38 66 32 ${y-7}Q27 ${y} 35 ${y}`}/><path d={`M84 41Q91 52 87 62Q82 66 88 ${y-7}Q93 ${y} 85 ${y}`}/></g>;}
function AgeDetails({r}:{r:CustomAvatarRecipe}){
 if(r.ageAppearance==="adult"||r.ageAppearance==="youth")return null;
 return <g stroke="var(--portrait-nose)" strokeWidth="1.05" strokeLinecap="round" opacity=".75" fill="none">
  <path d="M40 56q4 3 9 2M71 58q5 1 9 -2M46 70q-2 4 0 7M74 70q2 4 0 7"/>
  {r.ageAppearance==="senior"&&<><path d="M48 35q12 -3 24 0M46 38q14 -2 28 0M40 48l-3 -2M80 48l3 -2M40 54l-3 1M80 54l3 1M51 81q9 4 18 0"/></>}
 </g>;
}
function Glasses({r}:{r:CustomAvatarRecipe}){
 if(r.glasses==="none")return null;
 const round=["round-wire","small-round","round-shades"].includes(r.glasses),horn=r.glasses==="horn-rimmed",sun=["sunglasses","aviator-shades","round-shades","square-shades"].includes(r.glasses),aviator=["aviator","aviator-shades"].includes(r.glasses),small=["small-round","round-shades"].includes(r.glasses),square=["square","square-shades"].includes(r.glasses);
 return <g stroke={line} strokeWidth={round?1.5:horn?3:2.3} strokeLinejoin="round" fill={sun?"var(--portrait-pupil)":"none"}>
  {aviator?<><path d="M36.5 42Q48 37 59.5 42Q60 57 51 60Q42 61 36.5 42Z M60.5 42Q72 37 83.5 42Q78 61 69 60Q60 57 60.5 42Z"/><path d="M56 39Q60 37 64 39" fill="none"/></>:round?<><circle cx="48" cy="49" r={small?8.5:10.5}/><circle cx="72" cy="49" r={small?8.5:10.5}/></>:<><rect x="37.5" y="41" width="21" height={square?19:16} rx={square?1.5:horn?5:3}/><rect x="61.5" y="41" width="21" height={square?19:16} rx={square?1.5:horn?5:3}/></>}
  <path d="M58.5 47Q60 45 61.5 47M37.5 45l-7 -2M82.5 45l7 -2" fill="none" strokeLinecap="round"/>
  {sun&&<path d="M37 43l7 8M65 43l7 8" stroke={hairLight} strokeWidth="1.3"/>}
 </g>;
}
function Extras({r}:{r:CustomAvatarRecipe}){
 const slots=avatarAccessorySlots(r),neckwear=hasAvatarSlots(r)&&!avatarNeckwearAllowed(r,slots.neckwear)?"none":slots.neckwear;
 return <g {...feature}>
  {r.earrings!=="none"&&[32,88].map(x=><g key={x} fill={metal} stroke={line} strokeWidth="1">
   {r.earrings==="gauge-medium"||r.earrings==="gauge-large"?<g data-portrait-gauge={r.earrings}><circle cx={x} cy="64.8" r={r.earrings==="gauge-large"?4.5:3.1} fill={line} stroke={metal} strokeWidth="1"/><circle cx={x} cy="64.8" r={r.earrings==="gauge-large"?2.6:1.55} fill={skin} stroke={line} strokeWidth=".65"/></g>:r.earrings==="stud"?<circle cx={x} cy="65" r="2.2"/>:r.earrings==="hoop"?<ellipse cx={x} cy="69" rx="3" ry="5" fill="none" stroke={metal} strokeWidth="2"/>:<><circle cx={x} cy="65" r="1.7"/><path d={`M${x} 67l-2.6 5 2.6 3 2.6 -3Z`}/></>}
  </g>)}
  {r.necklace!=="none"&&<g stroke={metal} strokeWidth="1.5"><path d="M46 95Q60 119 74 95" fill="none"/>{r.necklace==="pendant"&&<path d="M60 108l4 5 -4 5 -4 -5Z" fill={metal}/>}
 {r.necklace==="cross"&&<path d="M60 103v15M54 108h12" strokeWidth="2.9" strokeLinecap="round"/>}{r.necklace==="star-of-david"&&<path d="M60 102L67 115H53Z M60 118L53 105H67Z" strokeWidth="1.5" fill="none"/>}{r.necklace==="crescent-moon"&&<path d="M65 103A8 8 0 1 0 67 116A7 7 0 0 1 65 103Z" fill={metal}/>}</g>}
  {neckwear==="bow-tie"&&<g data-portrait-neckwear="bow-tie" fill="var(--portrait-accessory)"><path d="M59 102L47 97V110Z M61 102L73 97V110Z"/><rect x="57.5" y="100" width="5" height="5" rx="1.5"/></g>}
  {neckwear==="scarf"&&<g data-portrait-neckwear="scarf" fill="var(--portrait-accessory)"><path d="M45 92Q60 97 75 92L80 100Q62 108 40 100Z"/><path d="M69 103L76 105L79 120H68Z"/></g>}
  {slots.audio==="hearing-aid"&&<g data-portrait-audio="hearing-aid" stroke="var(--portrait-accessory)" strokeWidth="2" fill="none"><path d="M30 50Q27 55 29 61L34 63"/><circle cx="34" cy="63" r="1.3" fill="var(--portrait-accessory)"/>{hasAvatarSlots(r)&&<g transform="translate(120 0) scale(-1 1)"><path d="M30 50Q27 55 29 61L34 63"/><circle cx="34" cy="63" r="1.3" fill="var(--portrait-accessory)"/></g>}</g>}
  {slots.audio==="headphones"&&<g data-portrait-audio="headphones" stroke={line} strokeWidth="3" fill="none"><path d="M29 52V34Q31 12 60 12Q89 12 91 34V52"/><rect x="25" y="48" width="10" height="19" rx="4" fill={shirtLight}/><rect x="85" y="48" width="10" height="19" rx="4" fill={shirtLight}/></g>}
  {neckwear==="necktie"&&<path data-portrait-neckwear="necktie" d="M57 100H63L66 115L60 120L54 115Z" fill={shirtLight}/>}
  {slots.badge==="name-badge"&&<g data-portrait-badge="name-badge"><rect x="75" y="106" width="15" height="6" rx="1" fill={line}/><path d="M77 108h11" stroke="var(--portrait-white)"/></g>}
  {slots.hairAccessory==="hair-clip"&&r.hair!=="bald"&&!covered(r)&&<g data-portrait-hair-accessory="hair-clip" stroke={metal} strokeWidth="2.4"><path d="M40 29L49 26M40 33L49 30"/></g>}
 </g>;
}
function Headwear({r}:{r:CustomAvatarRecipe}){
 if(r.headwear==="none"&&r.shirt!=="burqa")return null;
 const parts={...feature,fill:r.shirt==="burqa"?shirt:hat};
 const headwear=r.shirt==="burqa"?"burqa":r.headwear;
 switch(headwear){
  case "zucchetto":return <g {...parts}><path d="M40 17Q60 1 80 17Q70 22 60 22Q50 22 40 17Z"/><path d="M60 5v16" stroke={hatLight}/></g>;
  case "kufi":return <g {...parts}><path d="M34 31L35 18Q60 7 85 18L86 31Z"/><path d="M36 22Q60 14 84 22M36 26Q60 20 84 26" stroke={hatLight} strokeWidth="2" fill="none"/></g>;
  case "biretta":return <g {...parts}><path d="M32 30L36 15L48 19L60 9L72 19L84 15L88 30Q60 35 32 30Z"/><circle cx="60" cy="11" r="4" fill={hatLight}/></g>;
  case "tichel":return <g {...parts}><path d="M32 43Q24 25 40 15Q60 7 80 15Q96 25 88 43L81 37Q76 22 60 25Q44 22 39 37Z"/><path d="M31 23Q60 31 88 23M34 18Q60 23 86 18" stroke={hatLight} fill="none" strokeWidth="2"/><path d="M83 31L96 42L88 55L80 36Z" fill={hatLight}/></g>;
  case "nun-veil":return <g {...parts}><path fillRule="evenodd" d="M29 29Q34 10 60 10Q86 10 91 29L100 108Q81 118 60 112Q39 118 20 108Z M37 42Q38 25 60 24Q82 25 83 42L82 60Q80 80 60 90Q40 80 38 60Z"/><path d="M37 39Q38 23 60 21Q82 23 83 39L79 38Q77 29 60 28Q43 29 41 38Z" fill="var(--portrait-white)"/><path d="M29 91Q60 110 91 91L86 103Q60 117 34 103Z" fill="var(--portrait-white)"/></g>;
  case "hijab":return <g {...parts}><path fillRule="evenodd" d="M29 29Q34 12 60 10Q86 12 91 29L100 111Q76 120 60 108Q44 120 20 111Z M37 42Q38 26 60 23Q82 26 83 42L82 60Q80 80 60 89Q40 80 38 60Z"/><path d="M35 30Q24 65 29 104M85 30Q98 65 91 104M30 97Q60 115 92 93" stroke={hatLight} strokeWidth="2" fill="none"/></g>;
  case "kippah":case "kippah-large":{
   const large=headwear==="kippah-large";
   const {top:scalp,width}=headFit(r);
   const crown=r.hair==="bald"||r.hair==="buzz-cut"?scalp:(r.hair==="mohawk"?6:r.hair==="afro"?8:r.hair==="curly"?13:r.hair==="wavy"?15:r.hair==="bun"?18:15)+(scalp-22);
   const edge=crown+(large?7:3),half=(large?25:15)*width,top=crown-(large?10:7);
   return <g {...parts} data-portrait-kippah={large?"large":"small"} data-portrait-crown={crown}><path d={`M${60-half} ${edge}Q60 ${top} ${60+half} ${edge}Q60 ${edge+5} ${60-half} ${edge}Z`}/><path d={`M${62-half} ${edge-1}Q60 ${edge-4} ${58+half} ${edge-1}M60 ${(edge+top)/2}V${edge+2}`} stroke={hatLight} fill="none" strokeWidth="1.2"/></g>;
  }
  case "shtreimel":return <g {...parts}><path d="M29 13Q60 3 91 13L93 27Q60 35 27 27Z"/><ellipse cx="60" cy="13" rx="31" ry="6.5" fill={hatLight}/><path d="M29 18l6 -3 4 5 5 -3 6 5 5 -4 5 5 4 -5 7 4 5 -4 6 3 7 -3M29 27Q60 31 91 27" stroke={line} fill="none" strokeWidth="1.8"/></g>;
  case "papal-mitre":return <g {...parts}><path d="M36 31L37 20L60 2L83 20L84 31Q60 36 36 31Z"/><path d="M39 28L60 7L81 28M60 7V31M38 30Q60 34 82 30" stroke={metal} strokeWidth="2.2" fill="none"/><path d="M56 20h8M60 16v10" stroke={metal} strokeWidth="1.4"/></g>;
  case "burqa":return <g {...parts}><path d="M29 25Q38 7 60 8Q82 7 91 25L102 111Q60 124 18 111Z"/><path d="M34 30Q60 13 86 30L83 66Q60 74 37 66Z" fill={hatLight}/><path d="M40 43Q60 39 80 43L79 57Q60 61 41 57Z" fill={hat}/><g stroke={hatLight} strokeWidth=".65">{[44,49,54,59,64,69,74].map(x=><path key={x} d={`M${x} 43v15`}/>)}{[46,50,54].map(y=><path key={y} d={`M41 ${y}H79`}/>)}</g><path d="M29 32Q34 69 24 107M91 32Q86 69 96 107M43 72L39 112M77 72L81 112" fill="none" stroke={hatLight}/></g>;
  case "niqab":return <g {...parts}><path fillRule="evenodd" d="M29 28Q40 9 60 10Q80 9 91 28L100 110Q60 121 20 110Z M38 43Q60 39 82 43L81 57Q60 60 39 57Z"/><path d="M37 62Q60 68 83 62M31 34Q37 82 27 108M89 34Q83 82 93 108" fill="none" stroke={hatLight}/></g>;
  case "turban":return <g {...parts}><path d="M29 33Q28 14 47 11Q62 0 82 13Q94 16 91 35L83 40Q60 35 37 40Z"/><path d="M30 30Q40 26 56 14Q66 7 77 10M33 36Q50 33 71 16Q81 11 89 20M47 36Q70 32 87 22M58 15Q75 22 86 35" stroke={hatLight} strokeWidth="2.5" fill="none"/></g>;
  case "headscarf":return <g {...parts}><path fillRule="evenodd" d="M29 29Q34 12 60 10Q86 12 91 29L99 107Q78 119 60 111Q42 119 21 107Z M37 42Q38 26 60 23Q82 26 83 42L82 60Q80 80 60 90Q40 80 38 60Z"/><path d="M35 30Q24 65 28 102M85 30Q96 65 92 102M33 83Q50 102 72 103M78 84Q64 96 44 105" stroke={hatLight} fill="none" strokeWidth="1.8"/></g>;
  case "flat-cap":return <g {...parts} data-portrait-flat-cap><path d="M28 34Q29 15 43 10Q72 2 87 15L94 32Q66 38 28 34Z"/><path d="M29 33Q50 28 77 30Q91 30 101 36Q88 42 51 39L27 36Z" fill={hatLight}/><path d="M45 12Q39 21 39 31M67 10Q80 19 85 31" stroke={hatLight} fill="none"/></g>;
  case "cap":return <g {...parts}><path d="M30 33Q29 10 59 9Q89 9 90 33Z"/><path d="M55 31Q79 26 99 36Q91 42 56 36Z" fill={hatLight}/><path d="M59 10Q45 20 47 32" fill="none" stroke={hatLight}/></g>;
  case "beanie":return <g {...parts}><path d="M30 31Q28 9 60 8Q92 8 90 31Z"/><rect x="29" y="28" width="62" height="9" rx="3" fill={hatLight}/>{[37,44,51,58,65,72,79,86].map(x=><path key={x} d={`M${x} 29v7`} stroke={hat} strokeWidth="1"/>)}</g>;
  case "fedora":return <g {...parts}><path d="M14 34Q32 27 60 29Q88 27 106 34Q99 44 60 41Q21 44 14 34Z"/><path d="M30 32L35 10Q42 5 48 9Q60 14 72 9Q78 5 85 10L90 32Q60 39 30 32Z"/><path d="M34 25Q60 30 86 25L89 32Q60 38 31 32Z" fill={hatLight}/><path d="M36 11Q48 17 60 15Q72 17 84 11M18 35Q60 43 102 35" stroke={hatLight} fill="none" strokeWidth="1.5"/></g>;
 }
}

export function CustomAvatarArt({recipe,className="size-16"}:{recipe:CustomAvatarRecipe;className?:string}){
 const r=sanitizeCustomAvatar(recipe);
 return <span aria-hidden="true" data-avatar-kind="custom" data-avatar-background={r.background} data-avatar-foreground="navy"
  data-presentation={r.presentation} data-age-appearance={r.ageAppearance} data-headwear={r.headwear} data-hair-style={r.hair} data-facial-hair={r.facialHair} data-shirt-style={r.shirt} data-face-shape={r.version===2?r.faceShape:undefined} data-expression={r.version===2?r.expression:undefined} data-skin={r.skin} data-hair-color={r.hairColor} data-facial-color={r.facialHairColor} data-eye-color={r.eyeColor}
  data-lipstick-color={hasAvatarDetails(r)?r.lipstickColor:undefined} data-shirt-color={r.shirtColor} data-shirt-secondary-color={hasAvatarStudio(r)?r.shirtSecondaryColor:undefined} data-headwear-color={r.headwearColor} data-jewelry-color={r.jewelryColor}
  className={`dx-profile-avatar dx-custom-avatar inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
   <svg viewBox="0 0 120 120" className="size-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
    <g data-portrait-hair-layer="back" transform={hairFitTransform(r)}><HairBack r={r}/></g><Clothing r={r}/><FaceOutline r={r}/><g data-portrait-hair-layer="front" transform={hairFitTransform(r)}><HairFront r={r}/></g><AgeDetails r={r}/><FaceMarks r={r}/><Eyes r={r}/><Nose r={r}/><FacialHair r={r}/><Peyot r={r}/><Mouth r={r}/><Glasses r={r}/><Extras r={r}/>{crownCovered(r)&&r.shirt!=="burqa"?<g data-portrait-structured-hat transform={hairFitTransform(r)}><Headwear r={r}/></g>:<Headwear r={r}/>}
   </svg>
  </span>;
}
