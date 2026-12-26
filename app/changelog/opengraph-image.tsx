import { releaseCard } from "@/app/share/release-card";
export const alt = "What’s new in DrashX";
export const size = { width:1200,height:630 };
export const contentType = "image/png";
export default function ChangelogImage(){
 return releaseCard("What’s new in DrashX","Scripture reader, writing projects, and commentary");
}
