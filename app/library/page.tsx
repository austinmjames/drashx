import { permanentRedirect } from "next/navigation";
import { RESOURCES_HREF } from "@/lib/project-navigation";

/** Legacy bookmarks land directly on Resources; there is no selector page. */
export default function LibraryRedirect() {
  permanentRedirect(RESOURCES_HREF);
}
