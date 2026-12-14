"use client";

import { useEffect } from "react";
import { bindOverlayScroll } from "@/app/components/use-overlay-scroll";

/** Page scroll (the reader included) uses the same overlay thumb as menus. */
export function PageScrollbar() {
  useEffect(() => bindOverlayScroll(document.documentElement, window), []);
  return null;
}
