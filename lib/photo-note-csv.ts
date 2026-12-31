import {PROJECT_IMPORT_COLUMNS,type ImportVerse} from "./project-import-csv";

export type CheckedNote={start:ImportVerse;end:ImportVerse|null;body:string};
const cell=(value:string|number)=>`"${String(value).replaceAll('"','""')}"`;
/** Checked notes as the commentary file the project import already reviews, saves once and can undo.
 * Places are the stored ones, so the file is always read in Hebrew numbering. */
export function photoNotesCsv(notes:readonly CheckedNote[]):string{
 return [PROJECT_IMPORT_COLUMNS.commentary.join(","),...notes.map(note=>[note.start.book,note.start.chapter,note.start.verse,note.end?.verse??"","",note.body,"lemma","",""].map(cell).join(","))].join("\r\n");
}
