import { ArrowRight, FileSymlink, createLucideIcon, Check, Bell, BookOpen, LayoutGrid, FileText, FilePlus2, FolderOpen, FolderPlus, LibraryBig, MessageSquare, MessageSquareCheck, MessagesSquare, Search, Settings, Tag, ListFilter, SlidersHorizontal, SquarePen, UserRound, UsersRound, Plus, Quote, Pencil, Trash2, Share2, Download, ChevronRight, ChevronLeft, type LucideIcon } from "lucide-react";
import type {ProjectDestinationId} from "@/lib/project-navigation";

/** A letter with a raised 1, as a footnote looks on the page. Lucide's own superscript is a raised 2. */
const footnoteGlyph = createLucideIcon({ name:"footnote", size:24, node:[
  ["path",{d:"M3 20 8.5 7 14 20",key:"letter"}], ["path",{d:"M5.1 15h6.8",key:"bar"}], ["path",{d:"M17 5.5 19.5 4v8",key:"one"}],
] });

/** Standard semantic glyphs. Use the named role, not a visually similar icon,
 * when the action recurs elsewhere; preserve contextual accessible names. */
export const semanticIcons = {
  library:LibraryBig, books:BookOpen, resources:LayoutGrid, articles:FileText,
  addArticle:FilePlus2, editor:SquarePen, notifications:Bell, review:MessageSquareCheck,
  commentary:MessageSquare, tag:Tag, messages:MessagesSquare, project:FolderOpen, addProject:FolderPlus,
  profile:UserRound, people:UsersRound, settings:Settings, readerOptions:SlidersHorizontal,
  search:Search, filter:ListFilter, add:Plus, edit:Pencil, delete:Trash2, share:Share2, export:Download,
  save:Check, send:ArrowRight, cite:Quote, footnote:footnoteGlyph, referenceArticle:FileSymlink, back:ChevronLeft, drillDown:ChevronRight,
} as const satisfies Record<string,LucideIcon>;

export const projectDestinationIcons = {
  reader:semanticIcons.editor, articles:semanticIcons.articles, research:semanticIcons.resources,
  review:semanticIcons.review, overview:semanticIcons.project,
} satisfies Record<ProjectDestinationId,LucideIcon>;
