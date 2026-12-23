import {hasAvatarDetails,showAvatarFacialHair,showAvatarLipstick,type CustomAvatarRecipe} from "@/lib/custom-avatar";

const line="var(--portrait-outline)",skin="var(--portrait-skin)",shadow="var(--portrait-skin-shadow)";
const hair="var(--portrait-hair)",hairLight="var(--portrait-hair-light)",facial="var(--portrait-facial)";
const shirt="var(--portrait-shirt)",shirtLight="var(--portrait-shirt-light)",hat="var(--portrait-hat)",hatLight="var(--portrait-hat-light)";
const metal="var(--portrait-metal)",trim="var(--portrait-trim)";
const covered=(r:CustomAvatarRecipe)=>["headscarf","burqa","niqab","turban","hijab","tichel","nun-veil"].includes(r.headwear)||r.shirt==="burqa";
const feature={stroke:line,strokeWidth:1.35,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
function HairBack({r}:{r:CustomAvatarRecipe}){
 if(covered(r)||r.headwear==="fedora"||!showAvatarFacialHair(r)&&r.hair==="sidelocks")return null;
 if(r.hair==="shoulder-length")return <path d="M31 31Q29 10 60 12Q92 10 92 36L93 89Q79 97 65 89L43 96Q26 96 27 86Z" fill={hair} {...feature}/>;
 if(r.hair==="long")return <path d="M31 31Q29 9 60 12Q92 10 92 36L98 98Q79 102 65 92L43 99Q23 103 24 91Z" fill={hair} {...feature}/>;
 if(r.hair==="bun")return <><ellipse cx="79" cy="17" rx="12" ry="11" fill={hair} {...feature}/><path d="M32 38Q30 15 60 15Q88 15 89 40L86 72H34Z" fill={hair} {...feature}/></>;
 if(r.hair==="braids")return <><path d="M34 27Q43 11 60 12Q81 11 88 29L87 67L93 90L87 101L78 88L78 66H42V88L33 101L27 90L33 67Z" fill={hair} {...feature}/>{[30,80].map(x=><g key={x} stroke={hairLight} strokeWidth="1.4" fill="none"><path d={`M${x} 72l8 5 -7 5 7 5 -6 6`}/></g>)}</>;
 if(r.hair==="ponytail")return <path d="M75 24Q104 27 97 63L90 94Q77 90 81 66Z" fill={hair} {...feature}/>;
 if(r.hair==="bob"||r.hair==="locs")return <path d="M29 38Q28 11 60 11Q92 11 92 38L94 86Q83 93 76 84L44 84Q34 93 25 86Z" fill={hair} {...feature}/>;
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

  {r.shirt==="hoodie"&&<><path d="M37 96Q41 83 48 87L60 98L72 87Q79 83 83 96L72 108L60 102L48 108Z" fill={shirtLight}/><path d="M52 103v14M68 103v14" stroke={trim} strokeWidth="2"/><path d="M47 116Q60 111 73 116" fill="none"/></>}
  {(r.shirt==="suit-open"||r.shirt==="suit-tie"||r.shirt==="missionary-shirt")&&<><path d="M43 92L60 100L77 92L72 120H48Z" fill="var(--portrait-white)"/><path d="M47 92L60 100L51 107L43 96Z M73 92L60 100L69 107L77 96Z" fill="var(--portrait-white)"/>{r.shirt!=="suit-open"&&<path d="M57 101L63 101L65 116L60 120L55 116Z" fill={shirtLight}/>} {r.shirt!=="missionary-shirt"?<path d="M43 93L32 99L45 108L41 113L51 120ZM77 93L88 99L75 108L79 113L69 120Z" fill={shirt}/>:<><path d="M15 120Q19 103 35 97L44 94L49 120ZM105 120Q101 103 85 97L76 94L71 120Z" fill="var(--portrait-white)"/><rect x="75" y="108" width="14" height="5" rx="1" fill={line}/><path d="M77 110h10" stroke="var(--portrait-white)" strokeWidth="1"/></>}</>}
  {r.shirt==="tallit"&&<><path d="M35 96L47 91L48 108L53 120H23Z M85 96L73 91L72 108L67 120H97Z" fill="var(--portrait-white)"/><path d="M36 98L28 118M42 96L36 119M84 98L92 118M78 96L84 119" stroke={shirtLight} strokeWidth="3"/><path d="M24 119h28M68 119h28" stroke={line} strokeWidth="1" strokeDasharray="1 2"/></>}
  {r.shirt==="kittel"&&<><path d="M15 120Q21 103 36 97L48 92L60 102L72 92L84 97Q99 103 105 120Z" fill="var(--portrait-white)"/><path d="M47 93L60 103L73 93M60 103V120" stroke={shirtLight} fill="none"/><circle cx="63" cy="109" r="1"/><circle cx="63" cy="116" r="1"/></>}
  {r.shirt==="pastor-robe"&&<><path d="M41 93L60 102L79 93L86 120H34Z" fill={shirtLight}/><path d="M45 94L53 102L53 120H45Z M75 94L67 102L67 120H75Z" fill={trim}/><path d="M46 111h6M49 108v8M68 111h6M71 108v8" stroke={line}/></>}
  {(r.shirt==="clerical-shirt"||r.shirt==="cassock")&&<><path d="M46 93Q60 98 74 93L75 103H45Z" fill={shirtLight}/><rect x="55" y="96" width="10" height="6" rx="1" fill="var(--portrait-white)"/>{r.shirt==="cassock"&&<><path d="M60 103V120" stroke={shirtLight}/>{[107,112,117].map(y=><circle key={y} cx="62" cy={y} r="1" fill={trim}/>)}</>}</>}
  {r.shirt==="thobe"&&<><path d="M47 90L60 97L73 90L76 101H44Z" fill={shirtLight}/><path d="M60 97V119M53 103h14" stroke={line} fill="none"/><circle cx="63" cy="108" r="1.2" fill={trim}/></>}
  {r.shirt==="abaya"&&<><path d="M47 91L60 104L73 91L83 99L71 120H49L37 99Z" fill={shirtLight}/><path d="M47 96L60 108L73 96M60 108V120" fill="none" stroke={trim} strokeWidth="2"/></>}
  {r.shirt==="burqa"&&<path d="M47 87Q60 91 73 87L92 102L105 120H15L28 102Z" fill={shirtLight}/>}
 </g>;
}
function FaceOutline({r}:{r:CustomAvatarRecipe}){
 const automatic=r.ageAppearance==="youth"?"M37 34Q42 23 60 23Q78 23 83 34L83 58Q82 79 60 87Q38 79 37 58Z":r.presentation==="masculine"?"M36 34Q42 22 60 22Q78 22 84 34L84 60Q82 77 72 86L60 90L48 86Q38 77 36 60Z":r.presentation==="feminine"?"M36 35Q42 22 60 22Q78 22 84 35L83 59Q81 78 60 91Q39 78 37 59Z":"M36 35Q41 22 60 22Q79 22 84 35L84 60Q83 79 60 90Q37 79 36 60Z";
 const shapes={oval:"M36 35Q41 20 60 20Q79 20 84 35L84 59Q81 81 60 91Q39 81 36 59Z",round:"M33 36Q41 23 60 23Q79 23 87 36L88 60Q87 82 60 88Q33 82 32 60Z",square:"M35 34Q41 22 60 22Q79 22 85 34L84 68Q84 82 72 88H48Q36 82 36 68Z",heart:"M33 32Q42 22 60 21Q78 22 87 32L85 54Q82 75 60 92Q38 75 35 54Z",long:"M38 31Q42 18 60 18Q78 18 82 31L82 60Q80 84 60 94Q40 84 38 60Z"};
 const outline=r.version===2&&r.faceShape!=="automatic"?shapes[r.faceShape]:automatic;
 return <g {...feature}>
  <path d="M36 50Q27 46 28 58Q29 66 37 65M84 50Q93 46 92 58Q91 66 83 65" fill={skin}/>
  <path d="M32 54Q35 55 34 61M88 54Q85 55 86 61" stroke={shadow} fill="none"/>
  <path d={outline} fill={skin}/>
  <path d="M38 59Q41 81 60 86Q79 81 82 59Q80 80 60 90Q40 80 38 59Z" fill={shadow} stroke="none" opacity=".42"/>
 </g>;
}
function HairFront({r}:{r:CustomAvatarRecipe}){
 if(r.hair==="bald"||covered(r)||r.headwear==="fedora")return null;
 const paths:Record<Exclude<CustomAvatarRecipe["hair"],"bald">,string>={
  "side-part":"M34 46Q27 24 40 14Q58 8 78 16Q93 24 86 45L79 36Q77 24 60 25Q49 30 43 20L39 37Z",
  "crew-cut":"M34 43Q30 29 35 21Q60 7 85 21Q90 29 86 43L80 29Q60 23 40 29Z",
  undercut:"M34 43L33 30Q28 13 48 11Q65 6 80 14Q91 19 88 32L84 43L77 28Q55 35 40 27Z",
  "slicked-back":"M34 46Q27 20 44 12Q65 5 81 14Q91 23 86 46L80 38Q82 20 65 19Q50 17 39 32Z",
  "shoulder-length":"M34 48Q26 21 43 13Q60 8 79 15Q95 24 87 48L80 42Q79 28 65 27Q49 34 40 30Z",
  pixie:"M34 45Q27 23 41 15Q57 5 70 14Q84 7 91 22L87 43L79 34L76 24L65 31L57 20L44 33L39 42Z",
  "buzz-cut":"M34 43Q31 25 41 18Q60 7 79 18Q89 25 86 43L80 29Q60 22 40 29Z",
  bob:"M33 49Q26 22 43 14Q60 9 79 14Q94 22 87 49L78 35Q59 35 43 28L39 49Z",
  ponytail:"M34 46Q28 20 45 14Q63 8 80 18Q92 26 87 46L81 40Q75 24 67 25Q51 32 40 29L39 44Z",
  afro:"M34 48Q21 47 20 33Q15 20 28 12Q34 2 49 6Q61 -1 74 6Q91 3 96 17Q106 26 98 40Q96 49 85 48L80 37Q70 30 60 34Q49 30 40 37Z",
  locs:"M33 48Q21 19 42 14Q61 8 80 14Q98 19 87 48L82 54L79 29L72 47L67 30L59 38L52 28L44 42L39 28L38 49Z",
  short:"M34 46Q25 24 42 14Q61 7 79 16Q93 24 86 46L82 39Q80 25 69 26Q50 35 40 29L39 44Z",
  wavy:"M33 46Q25 36 32 22Q38 12 49 17Q56 6 66 16Q77 9 83 22Q95 24 87 46L81 41Q81 26 72 30Q63 23 51 30Q41 18 38 43Z",
  curly:"M34 48Q25 43 29 34Q20 26 30 19Q28 9 42 12Q47 3 59 11Q67 2 77 12Q90 9 92 22Q101 28 91 38Q96 48 85 48L82 39Q80 31 72 34Q61 39 53 31Q43 37 38 32Z",
  sidelocks:"M33 46Q29 21 43 15Q63 9 78 16Q92 23 87 46L82 43L81 29Q68 25 61 30Q46 25 39 30L38 43Z",
  long:"M34 48Q23 21 43 13Q63 8 79 17Q94 25 87 48L80 42Q82 28 70 25Q61 33 45 29L39 47Z",
  bun:"M33 45Q27 23 44 16Q60 11 78 18Q94 22 87 45L81 39Q80 27 70 27Q51 34 40 29L38 43Z",
  braids:"M33 46Q26 25 40 16Q60 9 80 16Q94 26 87 46L81 39L76 29L68 26L60 25L52 26L44 29L39 42Z",
 };
 return <g {...feature}><path d={paths[!showAvatarFacialHair(r)&&r.hair==="sidelocks"?"short":r.hair]} fill={hair}/>{r.hair==="curly"?<g fill="none" stroke={hairLight} strokeWidth="1.4"><path d="M35 23q5 -8 12 -3M50 15q7 -6 13 0M68 16q8 -4 13 4M80 25q8 -2 9 6"/></g>:r.hair==="braids"?<g stroke={hairLight} strokeWidth="1.2" fill="none">{[41,49,60,71,80].map((x,i)=><path key={x} d={`M60 13Q${x} 18 ${x} ${29+i%2*3}`}/>)}</g>:<path d="M39 21Q52 13 67 18Q79 19 84 28" fill="none" stroke={hairLight} strokeWidth="2" strokeLinecap="round"/>}</g>;
}
function Eyes({r}:{r:CustomAvatarRecipe}){
 const shape={almond:"M-9 0Q0 -6 9 0Q0 6 -9 0Z",round:"M-8 0Q-7 -7 0 -7Q7 -7 8 0Q7 7 0 7Q-7 7 -8 0Z",narrow:"M-9 0Q0 -3.8 9 0Q0 4 -9 0Z",wide:"M-9 0Q-6 -7 0 -7Q6 -7 9 0Q5 7 0 7Q-5 7 -9 0Z",upturned:"M-9 2Q-1 -7 9 -4Q1 6 -9 2Z",downturned:"M-9 -3Q1 -7 9 3Q0 6 -9 -3Z",hooded:"M-9 1Q-2 -3 9 -1Q0 5 -9 1Z",monolid:"M-9 0Q0 -3 9 1Q0 4 -9 0Z","deep-set":"M-8 -1Q0 -6 8 -1Q4 5 0 5Q-4 5 -8 -1Z",happy:""}[r.eyes];
 const detail=hasAvatarDetails(r)?r:null;
 const brow=detail?.eyebrowShape==="straight"?"M-9 -11L9 -11":detail?.eyebrowShape==="arched"?"M-9 -10Q-2 -19 9 -11":detail?.eyebrowShape==="rounded"?"M-9 -10Q0 -16 9 -10":detail?.eyebrowShape==="angled"?"M-9 -10L0 -16L9 -10":null;
 const browWeight=detail?.eyebrowThickness==="thin"?1:detail?.eyebrowThickness==="medium"?2.2:detail?.eyebrowThickness==="thick"?3.3:r.presentation==="masculine"?2.4:1.9;
 return <g {...feature}>
  {[48,72].map((x,i)=><g key={x} transform={`translate(${x} 49) scale(.82 .85)`}>
   <path d={brow??(i===0?"M-9 -11Q-2 -15 8 -12":"M-8 -12Q2 -15 9 -11")} fill="none" stroke={hair} strokeWidth={browWeight}/>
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
 if(r.facialHair==="none"||!showAvatarFacialHair(r))return null;
 if(r.facialHair==="stubble")return <g fill={facial} opacity=".64">{[...Array(15)].map((_,i)=><circle key={i} cx={39+i*3} cy={73+Math.sin(i/14*Math.PI)*10} r="0.9"/>)}<circle cx="47" cy="69" r=".9"/><circle cx="73" cy="69" r=".9"/></g>;
 if(r.facialHair==="sideburns")return <path d="M35 45L40 46L40 68L35 71Z M85 45L80 46L80 68L85 71Z" fill={facial} {...feature}/>;
 if(r.facialHair==="pencil-mustache")return <path d="M50 69Q56 66 60 69Q64 66 70 69" fill="none" stroke={facial} strokeWidth="1.7" strokeLinecap="round"/>;
 if(r.facialHair==="chevron-mustache")return <path d="M47 71Q50 63 60 67Q70 63 73 71L67 73L60 70L53 73Z" fill={facial} {...feature}/>;
 if(r.facialHair==="horseshoe")return <path d="M48 70Q60 64 72 70L73 84L68 84L67 73Q60 70 53 73L52 84H47Z" fill={facial} {...feature}/>;
 const mustache=<path d="M48 70Q51 65 58 68L60 70L62 68Q69 65 72 70Q67 74 60 71Q53 74 48 70Z" fill={facial} stroke={line} strokeWidth="0.8"/>;
 if(r.facialHair==="mustache")return mustache;
 if(r.facialHair==="handlebar")return <g>{mustache}<path d="M49 71Q42 71 43 66M71 71Q78 71 77 66" stroke={facial} strokeWidth="3" fill="none" strokeLinecap="round"/></g>;
 if(r.facialHair==="connected-beard")return <g><path d="M35 43L42 45L43 64Q47 74 54 78Q60 82 66 78Q73 74 77 64L78 45L85 43L84 76Q82 94 60 99Q38 94 36 76Z" fill={facial} {...feature}/>{mustache}</g>;
 if(r.facialHair==="long-beard")return <g><path d="M36 61L46 74Q52 79 60 75Q68 79 74 74L84 61L85 82Q82 99 60 110Q38 99 35 82Z" fill={facial} {...feature}/>{mustache}</g>;
 if(r.facialHair==="goatee")return <g>{mustache}<path d="M53 79Q60 83 67 79L65 88Q60 94 55 88Z" fill={facial} {...feature}/></g>;
 return <g><path d={r.facialHair==="full-beard"?"M36 61Q40 66 43 65L46 74Q52 78 56 76Q60 74 64 76Q70 78 74 74L77 65Q80 66 84 61L84 77Q82 88 60 96Q38 88 36 77Z":"M38 66Q43 70 46 75Q53 83 60 79Q67 83 74 75L82 66L81 79Q77 89 60 91Q43 89 39 79Z"} fill={facial} {...feature}/>{mustache}</g>;
}
function Mouth({r}:{r:CustomAvatarRecipe}){
 const color=showAvatarLipstick(r)?"var(--portrait-lipstick)":"var(--portrait-lip)";
 const selected={neutral:"M51 74Q60 72 69 74",smile:"M50 72Q60 78 70 72Q60 84 50 72Z","soft-smile":"M51 73Q60 79 69 72",full:"M50 74Q55 70 60 72Q65 70 70 74Q60 81 50 74Z",thin:"M53 74Q60 75 67 74"}[r.mouth];
 const expression=r.version===2?r.expression:"automatic";
 const p=expression==="automatic"?selected:({calm:"M51 73Q60 77 69 73",happy:"M49 72Q60 79 71 72Q60 86 49 72Z",thoughtful:"M52 75Q60 72 69 74",serious:"M51 75Q60 72 69 75",surprised:"M56 74Q60 68 64 74Q66 81 60 83Q54 81 56 74Z"})[expression];
 return <g><path d={p} fill={expression==="happy"||expression==="surprised"||expression==="automatic"&&(r.mouth==="smile"||r.mouth==="full")?color:"none"} stroke={color} strokeWidth={showAvatarLipstick(r)?3:1.7} strokeLinecap="round"/>{(expression==="happy"||expression==="automatic"&&r.mouth==="smile")&&<path d="M54 74Q60 77 66 74" stroke="var(--portrait-white)" strokeWidth="1.2" strokeLinecap="round" fill="none"/>}</g>;
}
function FaceMarks({r}:{r:CustomAvatarRecipe}){if(!hasAvatarDetails(r)||(r.freckles==="none"&&r.mole==="none"))return null;const dots=r.freckles==="light"?[[44,59],[48,61],[72,61],[76,59]]:r.freckles==="many"?[[41,57],[44,60],[48,57],[51,62],[55,58],[65,58],[69,62],[72,57],[76,60],[79,57]]:[];const mole=r.mole==="left-cheek"?[43,70]:r.mole==="right-cheek"?[77,70]:r.mole==="near-lip"?[71,74]:null;return <g>{dots.map(([x,y],i)=><circle key={i} cx={x} cy={y} r=".9" fill={line} opacity=".6"/>)}{mole&&<circle cx={mole[0]} cy={mole[1]} r="1.5" fill={line}/>}</g>;}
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
  {r.necklace!=="none"&&<g stroke={metal} strokeWidth="1.5"><path d="M46 95Q60 119 74 95" fill="none"/>{r.necklace==="pendant"&&<path d="M60 108l4 5 -4 5 -4 -5Z" fill={metal}/>}
 {r.necklace==="cross"&&<path d="M60 103v15M54 108h12" strokeWidth="2.9" strokeLinecap="round"/>}{r.necklace==="star-of-david"&&<path d="M60 102L67 115H53Z M60 118L53 105H67Z" strokeWidth="1.5" fill="none"/>}{r.necklace==="crescent-moon"&&<path d="M65 103A8 8 0 1 0 67 116A7 7 0 0 1 65 103Z" fill={metal}/>}</g>}
  {r.accessory==="bow-tie"&&<g fill="var(--portrait-accessory)"><path d="M59 102L47 97V110Z M61 102L73 97V110Z"/><rect x="57.5" y="100" width="5" height="5" rx="1.5"/></g>}
  {r.accessory==="scarf"&&<g fill="var(--portrait-accessory)"><path d="M45 92Q60 97 75 92L80 100Q62 108 40 100Z"/><path d="M69 103L76 105L79 120H68Z"/></g>}
  {r.accessory==="hearing-aid"&&<g stroke="var(--portrait-accessory)" strokeWidth="2" fill="none"><path d="M30 50Q27 55 29 61L34 63"/><circle cx="34" cy="63" r="1.3" fill="var(--portrait-accessory)"/></g>}
  {r.accessory==="headphones"&&<g stroke={line} strokeWidth="3" fill="none"><path d="M29 52V34Q31 12 60 12Q89 12 91 34V52"/><rect x="25" y="48" width="10" height="19" rx="4" fill={shirtLight}/><rect x="85" y="48" width="10" height="19" rx="4" fill={shirtLight}/></g>}
  {r.accessory==="necktie"&&<path d="M57 100H63L66 115L60 120L54 115Z" fill={shirtLight}/>}
  {r.accessory==="name-badge"&&<g><rect x="75" y="106" width="15" height="6" rx="1" fill={line}/><path d="M77 108h11" stroke="var(--portrait-white)"/></g>}
  {r.accessory==="hair-clip"&&r.hair!=="bald"&&!covered(r)&&<g stroke={metal} strokeWidth="2.4"><path d="M40 29L49 26M40 33L49 30"/></g>}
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
  case "kippah":return <g {...parts}><path d="M41 16Q60 1 79 16Q70 20 60 20Q48 20 41 16Z"/><path d="M44 16Q60 10 76 16M60 5v15" stroke={hatLight} fill="none" strokeWidth="1.3"/></g>;
  case "shtreimel":return <g {...parts}><path d="M29 13Q60 3 91 13L93 27Q60 35 27 27Z"/><ellipse cx="60" cy="13" rx="31" ry="6.5" fill={hatLight}/><path d="M29 18l6 -3 4 5 5 -3 6 5 5 -4 5 5 4 -5 7 4 5 -4 6 3 7 -3M29 27Q60 31 91 27" stroke={line} fill="none" strokeWidth="1.8"/></g>;
  case "papal-mitre":return <g {...parts}><path d="M36 31L37 20L60 2L83 20L84 31Q60 36 36 31Z"/><path d="M39 28L60 7L81 28M60 7V31M38 30Q60 34 82 30" stroke={metal} strokeWidth="2.2" fill="none"/><path d="M56 20h8M60 16v10" stroke={metal} strokeWidth="1.4"/></g>;
  case "burqa":return <g {...parts}><path d="M29 25Q38 7 60 8Q82 7 91 25L102 111Q60 124 18 111Z"/><path d="M34 30Q60 13 86 30L83 66Q60 74 37 66Z" fill={hatLight}/><path d="M40 43Q60 39 80 43L79 57Q60 61 41 57Z" fill={hat}/><g stroke={hatLight} strokeWidth=".65">{[44,49,54,59,64,69,74].map(x=><path key={x} d={`M${x} 43v15`}/>)}{[46,50,54].map(y=><path key={y} d={`M41 ${y}H79`}/>)}</g><path d="M29 32Q34 69 24 107M91 32Q86 69 96 107M43 72L39 112M77 72L81 112" fill="none" stroke={hatLight}/></g>;
  case "niqab":return <g {...parts}><path fillRule="evenodd" d="M29 28Q40 9 60 10Q80 9 91 28L100 110Q60 121 20 110Z M38 43Q60 39 82 43L81 57Q60 60 39 57Z"/><path d="M37 62Q60 68 83 62M31 34Q37 82 27 108M89 34Q83 82 93 108" fill="none" stroke={hatLight}/></g>;
  case "turban":return <g {...parts}><path d="M29 33Q28 14 47 11Q62 0 82 13Q94 16 91 35L83 40Q60 35 37 40Z"/><path d="M30 30Q40 26 56 14Q66 7 77 10M33 36Q50 33 71 16Q81 11 89 20M47 36Q70 32 87 22M58 15Q75 22 86 35" stroke={hatLight} strokeWidth="2.5" fill="none"/></g>;
  case "headscarf":return <g {...parts}><path fillRule="evenodd" d="M29 29Q34 12 60 10Q86 12 91 29L99 107Q78 119 60 111Q42 119 21 107Z M37 42Q38 26 60 23Q82 26 83 42L82 60Q80 80 60 90Q40 80 38 60Z"/><path d="M35 30Q24 65 28 102M85 30Q96 65 92 102M33 83Q50 102 72 103M78 84Q64 96 44 105" stroke={hatLight} fill="none" strokeWidth="1.8"/></g>;
  case "cap":return <g {...parts}><path d="M30 33Q29 10 59 9Q89 9 90 33Z"/><path d="M55 31Q79 26 99 36Q91 42 56 36Z" fill={hatLight}/><path d="M59 10Q45 20 47 32" fill="none" stroke={hatLight}/></g>;
  case "beanie":return <g {...parts}><path d="M30 31Q28 9 60 8Q92 8 90 31Z"/><rect x="29" y="28" width="62" height="9" rx="3" fill={hatLight}/>{[37,44,51,58,65,72,79,86].map(x=><path key={x} d={`M${x} 29v7`} stroke={hat} strokeWidth="1"/>)}</g>;
  case "fedora":return <g {...parts}><path d="M14 34Q32 27 60 29Q88 27 106 34Q99 44 60 41Q21 44 14 34Z"/><path d="M30 32L35 10Q42 5 48 9Q60 14 72 9Q78 5 85 10L90 32Q60 39 30 32Z"/><path d="M34 25Q60 30 86 25L89 32Q60 38 31 32Z" fill={hatLight}/><path d="M36 11Q48 17 60 15Q72 17 84 11M18 35Q60 43 102 35" stroke={hatLight} fill="none" strokeWidth="1.5"/></g>;
 }
}

export function CustomAvatarArt({recipe:r,className="size-16"}:{recipe:CustomAvatarRecipe;className?:string}){
 return <span aria-hidden="true" data-avatar-kind="custom" data-avatar-background={r.background} data-avatar-foreground="navy"
  data-presentation={r.presentation} data-age-appearance={r.ageAppearance} data-headwear={r.headwear} data-hair-style={r.hair} data-facial-hair={r.facialHair} data-shirt-style={r.shirt} data-face-shape={r.version===2?r.faceShape:undefined} data-expression={r.version===2?r.expression:undefined} data-skin={r.skin} data-hair-color={r.hairColor} data-facial-color={r.facialHairColor} data-eye-color={r.eyeColor}
  data-lipstick-color={hasAvatarDetails(r)?r.lipstickColor:undefined} data-shirt-color={r.shirtColor} data-headwear-color={r.headwearColor} data-jewelry-color={r.jewelryColor}
  className={`dx-profile-avatar dx-custom-avatar inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full ${className}`}>
   <svg viewBox="0 0 120 120" className="size-full" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
    <HairBack r={r}/><Clothing r={r}/><FaceOutline r={r}/><HairFront r={r}/><AgeDetails r={r}/><FaceMarks r={r}/><Eyes r={r}/><Nose r={r}/><FacialHair r={r}/><Peyot r={r}/><Mouth r={r}/><Glasses r={r}/><Extras r={r}/><Headwear r={r}/>
   </svg>
  </span>;
}
