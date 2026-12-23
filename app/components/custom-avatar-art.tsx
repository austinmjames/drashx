import type { CustomAvatarRecipe } from "@/lib/custom-avatar";

const line="var(--portrait-outline)",skin="var(--portrait-skin)",shadow="var(--portrait-skin-shadow)";
const hair="var(--portrait-hair)",hairLight="var(--portrait-hair-light)",facial="var(--portrait-facial)";
const shirt="var(--portrait-shirt)",shirtLight="var(--portrait-shirt-light)",hat="var(--portrait-hat)",hatLight="var(--portrait-hat-light)";
const metal="var(--portrait-metal)",trim="var(--portrait-trim)";
const feature={stroke:line,strokeWidth:1.35,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
function HairBack({r}:{r:CustomAvatarRecipe}){
 if(["headscarf","burqa","niqab","turban"].includes(r.headwear))return null;
 if(r.hair==="long")return <path d="M31 31Q29 9 60 12Q92 10 92 36L98 98Q79 102 65 92L43 99Q23 103 24 91Z" fill={hair} {...feature}/>;
 if(r.hair==="bun")return <><ellipse cx="79" cy="17" rx="12" ry="11" fill={hair} {...feature}/><path d="M32 38Q30 15 60 15Q88 15 89 40L86 72H34Z" fill={hair} {...feature}/></>;
 if(r.hair==="braids")return <><path d="M34 27Q43 11 60 12Q81 11 88 29L87 67L93 90L87 101L78 88L78 66H42V88L33 101L27 90L33 67Z" fill={hair} {...feature}/>{[30,80].map(x=><g key={x} stroke={hairLight} strokeWidth="1.4" fill="none"><path d={`M${x} 72l8 5 -7 5 7 5 -6 6`}/></g>)}</>;
 if(r.hair==="sidelocks")return <><path d="M33 41Q25 63 32 83Q36 90 41 79L39 40Z" fill={hair} {...feature}/><path d="M86 41Q95 63 88 83Q84 90 79 79L81 40Z" fill={hair} {...feature}/></>;
 return null;
}
function Clothing({r}:{r:CustomAvatarRecipe}){
 return <g {...feature}>
  <path d="M15 120Q19 103 35 97L48 92Q60 97 72 92L85 97Q101 103 105 120Z" fill={shirt}/>
  <path d="M48 83V94Q60 101 72 94V83" fill={shadow}/>
  {r.shirt==="t-shirt"&&<path d="M47 93Q60 107 73 93L78 96Q60 115 42 96Z" fill={shirtLight}/>}
  {r.shirt==="button-up"&&<><path d="M46 92L60 101L50 110L42 95Z M74 92L60 101L70 110L78 95Z" fill={shirtLight}/><path d="M60 101V120" stroke={shirtLight} strokeWidth="2"/><circle cx="64" cy="110" r="1.4" fill={trim}/><circle cx="64" cy="117" r="1.4" fill={trim}/></>}
  {r.shirt==="polo"&&<><path d="M46 92L60 102L51 107L43 96Z M74 92L60 102L69 107L77 96Z" fill={shirtLight}/><path d="M60 102V114" stroke={shirtLight}/><circle cx="64" cy="108" r="1.3" fill={trim}/></>}
  {r.shirt==="sweater"&&<><path d="M46 92Q60 101 74 92L80 98Q60 112 40 98Z" fill={shirtLight}/><path d="M27 106V120M93 106V120" stroke={shirtLight} strokeWidth="2"/>{[48,53,60,67,72].map(x=><path key={x} d={`M${x} 101v5`} stroke={shirt}/>)}</>}
  {r.shirt==="jacket"&&<><path d="M45 92L60 100L75 92L69 120H51Z" fill={shirtLight}/><path d="M45 92L34 99L47 107L43 112L56 120H51Z M75 92L86 99L73 107L77 112L64 120H69Z" fill={shirt}/><path d="M60 100V120" stroke={line}/></>}
 </g>;
}
function FaceOutline({r}:{r:CustomAvatarRecipe}){
 const outline=r.ageAppearance==="youth"?"M37 34Q42 23 60 23Q78 23 83 34L83 58Q82 79 60 87Q38 79 37 58Z":r.presentation==="masculine"?"M36 34Q42 22 60 22Q78 22 84 34L84 60Q82 77 72 86L60 90L48 86Q38 77 36 60Z":r.presentation==="feminine"?"M36 35Q42 22 60 22Q78 22 84 35L83 59Q81 78 60 91Q39 78 37 59Z":"M36 35Q41 22 60 22Q79 22 84 35L84 60Q83 79 60 90Q37 79 36 60Z";
 return <g {...feature}>
  <path d="M36 50Q27 46 28 58Q29 66 37 65M84 50Q93 46 92 58Q91 66 83 65" fill={skin}/>
  <path d="M32 54Q35 55 34 61M88 54Q85 55 86 61" stroke={shadow} fill="none"/>
  <path d={outline} fill={skin}/>
  <path d="M38 59Q41 81 60 86Q79 81 82 59Q80 80 60 90Q40 80 38 59Z" fill={shadow} stroke="none" opacity=".42"/>
 </g>;
}
function HairFront({r}:{r:CustomAvatarRecipe}){
 if(r.hair==="bald"||["headscarf","burqa","niqab","turban"].includes(r.headwear))return null;
 const paths:Record<Exclude<CustomAvatarRecipe["hair"],"bald">,string>={
  short:"M34 46Q25 24 42 14Q61 7 79 16Q93 24 86 46L82 39Q80 25 69 26Q50 35 40 29L39 44Z",
  wavy:"M33 46Q25 36 32 22Q38 12 49 17Q56 6 66 16Q77 9 83 22Q95 24 87 46L81 41Q81 26 72 30Q63 23 51 30Q41 18 38 43Z",
  curly:"M34 48Q25 43 29 34Q20 26 30 19Q28 9 42 12Q47 3 59 11Q67 2 77 12Q90 9 92 22Q101 28 91 38Q96 48 85 48L82 39Q80 31 72 34Q61 39 53 31Q43 37 38 32Z",
  sidelocks:"M33 46Q29 21 43 15Q63 9 78 16Q92 23 87 46L82 43L81 29Q68 25 61 30Q46 25 39 30L38 43Z",
  long:"M34 48Q23 21 43 13Q63 8 79 17Q94 25 87 48L80 42Q82 28 70 25Q61 33 45 29L39 47Z",
  bun:"M33 45Q27 23 44 16Q60 11 78 18Q94 22 87 45L81 39Q80 27 70 27Q51 34 40 29L38 43Z",
  braids:"M33 46Q26 25 40 16Q60 9 80 16Q94 26 87 46L81 39L76 29L68 26L60 25L52 26L44 29L39 42Z",
 };
 return <g {...feature}><path d={paths[r.hair]} fill={hair}/>{r.hair==="curly"?<g fill="none" stroke={hairLight} strokeWidth="1.4"><path d="M35 23q5 -8 12 -3M50 15q7 -6 13 0M68 16q8 -4 13 4M80 25q8 -2 9 6"/></g>:r.hair==="braids"?<g stroke={hairLight} strokeWidth="1.2" fill="none">{[41,49,60,71,80].map((x,i)=><path key={x} d={`M60 13Q${x} 18 ${x} ${29+i%2*3}`}/>)}</g>:<path d="M39 21Q52 13 67 18Q79 19 84 28" fill="none" stroke={hairLight} strokeWidth="2" strokeLinecap="round"/>}</g>;
}
function Eyes({r}:{r:CustomAvatarRecipe}){
 const shape={almond:"M-9 0Q0 -6 9 0Q0 6 -9 0Z",round:"M-8 0Q-7 -7 0 -7Q7 -7 8 0Q7 7 0 7Q-7 7 -8 0Z",narrow:"M-9 0Q0 -3.8 9 0Q0 4 -9 0Z",wide:"M-9 0Q-6 -7 0 -7Q6 -7 9 0Q5 7 0 7Q-5 7 -9 0Z",happy:""}[r.eyes];
 return <g {...feature}>
  {[48,72].map((x,i)=><g key={x} transform={`translate(${x} 49) scale(.82 .85)`}>
   <path d={i===0?"M-9 -11Q-2 -15 8 -12":"M-8 -12Q2 -15 9 -11"} fill="none" stroke={hair} strokeWidth={r.presentation==="masculine"?2.4:1.9}/>
   {r.eyes==="happy"?<path d="M-8 2Q0 -7 8 2" fill="none" strokeWidth="2"/>:<><path d={shape} fill="var(--portrait-white)"/><circle cy="0.5" r={r.eyes==="narrow"?3:3.6} fill="var(--portrait-eye)" stroke="none"/><circle cy=".5" r="1.8" fill="var(--portrait-pupil)" stroke="none"/><circle cx="-1.2" cy="-1" r=".8" fill="var(--portrait-white)" stroke="none"/></>}
   {r.presentation==="feminine"&&r.eyes!=="happy"&&<path d={i===0?"M-8 -1l-2 -2M-5 -4l-1 -2":"M8 -1l2 -2M5 -4l1 -2"} stroke={line} strokeWidth="1.2"/>}
  </g>)}
 </g>;
}
function Nose({r}:{r:CustomAvatarRecipe}){
 const path={small:"M59 55l-2 7q3 2 6 0",rounded:"M58 54Q55 60 55 63Q60 68 65 63Q65 60 62 59",straight:"M60 54L57 63Q61 66 65 63",broad:"M58 54Q55 60 54 63Q56 66 59 65Q60 66 62 65Q65 66 66 63L63 59",long:"M60 53L56 65Q60 68 65 65"}[r.nose];
 return <path d={path} stroke="var(--portrait-nose)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>;
}
function FacialHair({r}:{r:CustomAvatarRecipe}){
 if(r.facialHair==="none")return null;
 if(r.facialHair==="stubble")return <g fill={facial} opacity=".64">{[...Array(15)].map((_,i)=><circle key={i} cx={39+i*3} cy={73+Math.sin(i/14*Math.PI)*10} r="0.9"/>)}<circle cx="47" cy="69" r=".9"/><circle cx="73" cy="69" r=".9"/></g>;
 const mustache=<path d="M48 70Q51 65 58 68L60 70L62 68Q69 65 72 70Q67 74 60 71Q53 74 48 70Z" fill={facial} stroke={line} strokeWidth="0.8"/>;
 if(r.facialHair==="mustache")return mustache;
 if(r.facialHair==="goatee")return <g>{mustache}<path d="M53 79Q60 83 67 79L65 88Q60 94 55 88Z" fill={facial} {...feature}/></g>;
 return <g><path d={r.facialHair==="full-beard"?"M36 61Q40 66 43 65L46 74Q52 78 56 76Q60 74 64 76Q70 78 74 74L77 65Q80 66 84 61L84 77Q82 88 60 96Q38 88 36 77Z":"M38 66Q43 70 46 75Q53 83 60 79Q67 83 74 75L82 66L81 79Q77 89 60 91Q43 89 39 79Z"} fill={facial} {...feature}/>{mustache}</g>;
}
function Mouth({r}:{r:CustomAvatarRecipe}){
 const color="var(--portrait-lip)";
 const p={neutral:"M51 74Q60 72 69 74",smile:"M50 72Q60 78 70 72Q60 84 50 72Z","soft-smile":"M51 73Q60 79 69 72",full:"M50 74Q55 70 60 72Q65 70 70 74Q60 81 50 74Z",thin:"M53 74Q60 75 67 74"}[r.mouth];
 return <g><path d={p} fill={r.mouth==="smile"||r.mouth==="full"?color:"none"} stroke={color} strokeWidth="1.7" strokeLinecap="round"/>{r.mouth==="smile"&&<path d="M54 74Q60 77 66 74" stroke="var(--portrait-white)" strokeWidth="1.2" strokeLinecap="round" fill="none"/>}</g>;
}
function AgeDetails({r}:{r:CustomAvatarRecipe}){
 if(r.ageAppearance==="adult"||r.ageAppearance==="youth")return null;
 return <g stroke="var(--portrait-nose)" strokeWidth="1.05" strokeLinecap="round" opacity=".75" fill="none">
  <path d="M40 56q4 3 9 2M71 58q5 1 9 -2M46 70q-2 4 0 7M74 70q2 4 0 7"/>
  {r.ageAppearance==="senior"&&<><path d="M48 35q12 -3 24 0M46 38q14 -2 28 0M40 48l-3 -2M80 48l3 -2M40 54l-3 1M80 54l3 1M51 81q9 4 18 0"/></>}
 </g>;
}
function Glasses({r}:{r:CustomAvatarRecipe}){
 if(r.glasses==="none")return null;
 const round=r.glasses==="round-wire",horn=r.glasses==="horn-rimmed",sun=r.glasses==="sunglasses";
 return <g stroke={line} strokeWidth={round?1.5:horn?3:2.3} strokeLinejoin="round" fill={sun?"var(--portrait-pupil)":"none"}>
  {round?<><circle cx="48" cy="49" r="10.5"/><circle cx="72" cy="49" r="10.5"/></>:<><rect x="37.5" y="41" width="21" height="16" rx={horn?5:3}/><rect x="61.5" y="41" width="21" height="16" rx={horn?5:3}/></>}
  <path d="M58.5 47Q60 45 61.5 47M37.5 45l-7 -2M82.5 45l7 -2" fill="none" strokeLinecap="round"/>
  {sun&&<path d="M37 43l7 8M65 43l7 8" stroke={hairLight} strokeWidth="1.3"/>}
 </g>;
}
function Extras({r}:{r:CustomAvatarRecipe}){
 return <g {...feature}>
  {r.earrings!=="none"&&[32,88].map(x=><g key={x} fill={metal} stroke={line} strokeWidth="1">
   {r.earrings==="stud"?<circle cx={x} cy="65" r="2.2"/>:r.earrings==="hoop"?<ellipse cx={x} cy="69" rx="3" ry="5" fill="none" stroke={metal} strokeWidth="2"/>:<><circle cx={x} cy="65" r="1.7"/><path d={`M${x} 67l-2.6 5 2.6 3 2.6 -3Z`}/></>}
  </g>)}
  {r.necklace!=="none"&&<g stroke={metal} strokeWidth="1.5"><path d="M46 95Q60 119 74 95" fill="none"/>{r.necklace==="pendant"&&<path d="M60 108l4 5 -4 5 -4 -5Z" fill={metal}/>}</g>}
  {r.accessory==="bow-tie"&&<g fill="var(--portrait-accessory)"><path d="M59 102L47 97V110Z M61 102L73 97V110Z"/><rect x="57.5" y="100" width="5" height="5" rx="1.5"/></g>}
  {r.accessory==="scarf"&&<g fill="var(--portrait-accessory)"><path d="M45 92Q60 97 75 92L80 100Q62 108 40 100Z"/><path d="M69 103L76 105L79 120H68Z"/></g>}
  {r.accessory==="hearing-aid"&&<g stroke="var(--portrait-accessory)" strokeWidth="2" fill="none"><path d="M30 50Q27 55 29 61L34 63"/><circle cx="34" cy="63" r="1.3" fill="var(--portrait-accessory)"/></g>}
  {r.accessory==="hair-clip"&&r.hair!=="bald"&&!["headscarf","burqa","niqab","turban"].includes(r.headwear)&&<g stroke={metal} strokeWidth="2.4"><path d="M40 29L49 26M40 33L49 30"/></g>}
 </g>;
}
function Headwear({r}:{r:CustomAvatarRecipe}){
 if(r.headwear==="none")return null;
 const parts={...feature,fill:hat};
 switch(r.headwear){
  case "kippah":return <g {...parts}><path d="M41 16Q60 1 79 16Q70 20 60 20Q48 20 41 16Z"/><path d="M44 16Q60 10 76 16M60 5v15" stroke={hatLight} fill="none" strokeWidth="1.3"/></g>;
  case "shtreimel":return <g {...parts}><path d="M29 13Q60 3 91 13L93 27Q60 35 27 27Z"/><ellipse cx="60" cy="13" rx="31" ry="6.5" fill={hatLight}/><path d="M29 18l6 -3 4 5 5 -3 6 5 5 -4 5 5 4 -5 7 4 5 -4 6 3 7 -3M29 27Q60 31 91 27" stroke={line} fill="none" strokeWidth="1.8"/></g>;
  case "papal-mitre":return <g {...parts}><path d="M36 31L37 20L60 2L83 20L84 31Q60 36 36 31Z"/><path d="M39 28L60 7L81 28M60 7V31M38 30Q60 34 82 30" stroke={metal} strokeWidth="2.2" fill="none"/><path d="M56 20h8M60 16v10" stroke={metal} strokeWidth="1.4"/></g>;
  case "burqa":return <g {...parts}><path d="M29 25Q38 7 60 8Q82 7 91 25L102 111Q60 124 18 111Z"/><path d="M34 30Q60 13 86 30L83 66Q60 74 37 66Z" fill={hatLight}/><path d="M40 43Q60 39 80 43L79 57Q60 61 41 57Z" fill={hat}/><g stroke={hatLight} strokeWidth=".65">{[44,49,54,59,64,69,74].map(x=><path key={x} d={`M${x} 43v15`}/>)}{[46,50,54].map(y=><path key={y} d={`M41 ${y}H79`}/>)}</g><path d="M29 32Q34 69 24 107M91 32Q86 69 96 107M43 72L39 112M77 72L81 112" fill="none" stroke={hatLight}/></g>;
  case "niqab":return <g {...parts}><path fillRule="evenodd" d="M29 28Q40 9 60 10Q80 9 91 28L100 110Q60 121 20 110Z M38 43Q60 39 82 43L81 57Q60 60 39 57Z"/><path d="M37 62Q60 68 83 62M31 34Q37 82 27 108M89 34Q83 82 93 108" fill="none" stroke={hatLight}/></g>;
  case "turban":return <g {...parts}><path d="M29 33Q28 14 47 11Q62 0 82 13Q94 16 91 35L83 40Q60 35 37 40Z"/><path d="M30 30Q40 26 56 14Q66 7 77 10M33 36Q50 33 71 16Q81 11 89 20M47 36Q70 32 87 22M58 15Q75 22 86 35" stroke={hatLight} strokeWidth="2.5" fill="none"/></g>;
  case "headscarf":return <g {...parts}><path fillRule="evenodd" d="M29 29Q34 12 60 10Q86 12 91 29L99 107Q78 119 60 111Q42 119 21 107Z M37 42Q38 26 60 23Q82 26 83 42L82 60Q80 80 60 90Q40 80 38 60Z"/><path d="M35 30Q24 65 28 102M85 30Q96 65 92 102M33 83Q50 102 72 103M78 84Q64 96 44 105" stroke={hatLight} fill="none" strokeWidth="1.8"/></g>;
  case "cap":return <g {...parts}><path d="M30 33Q29 10 59 9Q89 9 90 33Z"/><path d="M55 31Q79 26 99 36Q91 42 56 36Z" fill={hatLight}/><path d="M59 10Q45 20 47 32" fill="none" stroke={hatLight}/></g>;
  case "beanie":return <g {...parts}><path d="M30 31Q28 9 60 8Q92 8 90 31Z"/><rect x="29" y="28" width="62" height="9" rx="3" fill={hatLight}/>{[37,44,51,58,65,72,79,86].map(x=><path key={x} d={`M${x} 29v7`} stroke={hat} strokeWidth="1"/>)}</g>;
  case "fedora":return <g {...parts}><path d="M39 30L42 13Q61 7 78 14L82 30Z"/><path d="M40 24Q60 28 80 24V29L40 29Z" fill={hatLight}/><ellipse cx="60" cy="34" rx="42" ry="6.5"/></g>;
 }
}

export function CustomAvatarArt({recipe:r,className="size-16"}:{recipe:CustomAvatarRecipe;className?:string}){
 return <span aria-hidden="true" data-avatar-kind="custom" data-avatar-background={r.background} data-avatar-foreground="navy"
  data-presentation={r.presentation} data-age-appearance={r.ageAppearance} data-headwear={r.headwear} data-hair-style={r.hair} data-facial-hair={r.facialHair} data-shirt-style={r.shirt} data-skin={r.skin} data-hair-color={r.hairColor} data-facial-color={r.facialHairColor} data-eye-color={r.eyeColor}
  data-shirt-color={r.shirtColor} data-headwear-color={r.headwearColor} data-jewelry-color={r.jewelryColor}
  className={`dx-profile-avatar dx-custom-avatar inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
   <svg viewBox="0 0 120 120" className="size-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
    <HairBack r={r}/><Clothing r={r}/><FaceOutline r={r}/><HairFront r={r}/><AgeDetails r={r}/><Eyes r={r}/><Nose r={r}/><FacialHair r={r}/><Mouth r={r}/><Glasses r={r}/><Extras r={r}/><Headwear r={r}/>
   </svg>
  </span>;
}
