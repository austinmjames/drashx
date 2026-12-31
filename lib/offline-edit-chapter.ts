import type {OfflineSnapshot} from "./offline-edit-rpc";
export type OfflineVerse={id:number;label:string;original:string;english:string};
/** One chapter to write on: the edits the server allows here, each with the version it was read at. */
export type OfflineChapter={place:string;verses:OfflineVerse[];snapshots:OfflineSnapshot[];/** Own notes that only the full editor can change. */held:number};
