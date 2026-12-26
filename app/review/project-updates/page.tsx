import { redirect } from "next/navigation";

/** Project updates are in the notifications list now (#700). Old links still work. */
export default function ProjectUpdatesPage() { redirect("/review"); }
