import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Library · DrashX" };

/** Kept for saved links. The Library opens on Books, with Resources one tap away. */
export default function LibraryPage() {
  redirect("/browse");
}
