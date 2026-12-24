import { AudienceLanding } from "../audience-landing";
import { audiencePages, audiencePath } from "@/lib/audience-pages";
import { publicMetadata } from "@/lib/public-seo";

const page = audiencePages.translators;
export const metadata = publicMetadata(page.metaTitle, page.description, audiencePath("translators"));

export default function Page() {
  return <AudienceLanding audience="translators" />;
}
