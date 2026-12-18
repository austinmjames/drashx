"use client";

import { createContext, useContext } from "react";

export const CommentaryRefresh = createContext<(() => Promise<void>) | null>(null);
export const useCommentaryRefresh = () => useContext(CommentaryRefresh);
