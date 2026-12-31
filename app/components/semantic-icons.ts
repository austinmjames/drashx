import { ArrowRight, FileSymlink, Superscript, Check, Bell, BookOpen, LayoutGrid, FileText, FilePlus2, FolderOpen, FolderPlus, LibraryBig, MessageSquare, MessageSquareCheck, MessagesSquare, Search, Settings, ListFilter, SlidersHorizontal, SquarePen, UserRound, UsersRound, Plus, Quote, Pencil, Trash2, Share2, Download, ChevronRight, ChevronLeft, type LucideIcon } from "lucide-react";
import type {ProjectDestinationId} from "@/lib/project-navigation";

/** Standard semantic glyphs. Use the named role, not a visually similar icon,
 * when the action recurs elsewhere; preserve contextual accessible names. */
export const semanticIcons = {
  library:LibraryBig, books:BookOpen, resources:LayoutGrid, articles:FileText,
  addArticle:FilePlus2, editor:SquarePen, notifications:Bell, review:MessageSquareCheck,
  commentary:MessageSquare, messages:MessagesSquare, project:FolderOpen, addProject:FolderPlus,
  profile:UserRound, people:UsersRound, settings:Settings, readerOptions:SlidersHorizontal,
  search:Search, filter:ListFilter, add:Plus, edit:Pencil, delete:Trash2, share:Share2, export:Download,
  save:Check, send:ArrowRight, cite:Quote, footnote:Superscript, referenceArticle:FileSymlink, back:ChevronLeft, drillDown:ChevronRight,
} as const satisfies Record<string,LucideIcon>;

export const projectDestinationIcons = {
  reader:semanticIcons.editor, articles:semanticIcons.articles, research:semanticIcons.resources,
  review:semanticIcons.review, overview:semanticIcons.project,
} satisfies Record<ProjectDestinationId,LucideIcon>;
