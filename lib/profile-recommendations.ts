export type RecommendedPerson = { handle: string; public_name: string };
export type RecommendedProject = { public_id: string; title: string };
export type ProfileRecommendations = { people: RecommendedPerson[]; projects: RecommendedProject[] };
const handlePattern = /^[a-z][a-z0-9-]{2,29}$/;
const publicIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function person(value: unknown): value is RecommendedPerson {
  return object(value) && Object.keys(value).length===2 && typeof value.handle==="string" && handlePattern.test(value.handle) &&
    typeof value.public_name==="string" && value.public_name.trim().length>0 && value.public_name.length<=100;
}
function project(value: unknown): value is RecommendedProject {
  return object(value) && Object.keys(value).length===2 && typeof value.public_id==="string" && publicIdPattern.test(value.public_id) &&
    typeof value.title==="string" && value.title.trim().length>0 && value.title.length<=200;
}
/** Fail closed on stale/unknown projections rather than exposing unexpected fields. */
export function decodeProfileRecommendations(value: unknown): ProfileRecommendations | null {
  if(!object(value)||Object.keys(value).length!==2||!Array.isArray(value.people)||!Array.isArray(value.projects)||
    value.people.length>4||value.projects.length>4||!value.people.every(person)||!value.projects.every(project)||
    new Set(value.people.map(p=>p.handle)).size!==value.people.length||
    new Set(value.projects.map(p=>p.public_id)).size!==value.projects.length)return null;
  return {people:value.people,projects:value.projects};
}
