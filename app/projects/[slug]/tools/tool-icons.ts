import { BookMarked, FolderTree, History, Link2, ListChecks, Quote, ScrollText, SquareCheck, type LucideIcon } from "lucide-react";
import type { ProjectToolKey } from "@/lib/project-tools";
export const toolIcons: Record<ProjectToolKey, LucideIcon> = {
  sources: Quote, outline: FolderTree, glossary: BookMarked, "style-guide": ScrollText, alignment: Link2, checks: ListChecks, approvals: SquareCheck, history: History,
};
