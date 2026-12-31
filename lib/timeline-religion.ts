// Which religion the timeline (#695) and Browse texts (#448) open on: the project's, then the reader's own, then all of them.
const saints="Latter-day Saint";
const names:Readonly<Record<string,string>>={judaism:"Jewish",jewish:"Jewish",christianity:"Christian",christian:"Christian",catholic:"Christian",protestant:"Christian",islam:"Islamic",islamic:"Islamic",muslim:"Islamic",
 "latter-day-saint":saints,"latter-day saint":saints,"latter-day saints":saints,"latter day saints":saints,mormon:saints};
const named=(value:unknown)=>typeof value==="string"&&Object.hasOwn(names,value.trim().toLowerCase())?names[value.trim().toLowerCase()]:null;
/** Empty when nobody has chosen a religion the timeline covers. */
export function openingTradition({project,religion,denomination,legacy}:{project?:unknown;religion?:unknown;denomination?:unknown;/** Older accounts, before profiles. */legacy?:unknown},available:readonly string[]):string{
 const own=named(denomination)===saints&&named(religion)==="Christian"?saints:named(religion??legacy);
 return [named(project),own].find(name=>name&&available.includes(name))??"";
}
