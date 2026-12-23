export type EntityKind="person"|"place";
export type ResearchSource={title:string;version:string;attribution:string;license:string;url:string;rightsEvidence:string;sha256:string};
export type EntityForm={lang:"he"|"grc";text:string};
/** Original source reference, exact verified DrashX canonical OSIS anchor. */
export type EntityReference=readonly [source:string,osis:string];
export type PlaceLocation={modernId:string;name:string;latitude:number;longitude:number;wikidataId:string;score:number|null};
export type PlaceGeography={id:string;slug:string;name:string;identificationCount:number;locations:PlaceLocation[]};
export type ResearchEntity={id:string;kind:EntityKind;sourceKey:string;name:string;aliases:string[];forms:EntityForm[];
 description:string|null;region:string|null;sourceType:string|null;references:EntityReference[];unmappedReferences:number;unmappedSourceReferences:string[];geography?:PlaceGeography};
export type ResearchEntitySummary=Pick<ResearchEntity,"id"|"kind"|"name"|"aliases"|"forms"|"description"|"region"|"sourceType">&{referenceCount:number;hasLocations:boolean;firstReference:string|null};
export type ResearchCatalog={schemaVersion:1;sources:{step:ResearchSource;geography:ResearchSource;coordinates:ResearchSource};stats:{
 people:number;places:number;exactReferences:number;unmappedReferences:number;placesLinked:number;placesWithPoints:number;excludedAmbiguousRecords:number;
 };entities:ResearchEntity[]};
export const entityIdPattern=/^(?:person|place):[a-f0-9]{24}$/;
export function entityHref(id:string){return "/research/people-places/"+id.replace(":","-");}
export function entityIdFromSlug(slug:string){return /^(?:person|place)-[a-f0-9]{24}$/.test(slug)?slug.replace("-",":"):null;}
export function normalizeEntityQuery(value:string){return value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[’‘']/gu,"").replace(/[\p{Pd}\s]+/gu," ").trim();}
