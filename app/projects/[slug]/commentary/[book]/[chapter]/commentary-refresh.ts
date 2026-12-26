"use client";

import { createContext, useContext } from "react";

/** Reloads one verse’s panel. `pageRefreshed`: the save already sent the whole page back, so only a chapter added by scrolling needs it. */
export const CommentaryRefresh = createContext<((pageRefreshed?: boolean) => Promise<void>) | null>(null);
export const useCommentaryRefresh = () => useContext(CommentaryRefresh);
