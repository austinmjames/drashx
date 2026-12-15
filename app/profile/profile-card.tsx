import Image from "next/image";
import { httpsProfileUrl, interestLabels, type profilePreview } from "@/lib/public-profile";
import { languageLabel } from "@/lib/profile-options";

type Preview = ReturnType<typeof profilePreview>;

export function ProfileCard({preview, publicHeading=false}: {preview:Preview; publicHeading?:boolean}) {
  const author=httpsProfileUrl(preview.authorUrl), organization=httpsProfileUrl(preview.organizationUrl);
  const name=preview.name||"Display name";
  return <article aria-label={publicHeading?"Public profile":"Profile preview"} className="grid min-w-0 self-start gap-4 rounded-2xl bg-md-surface-container p-5 [overflow-wrap:anywhere]">
    {preview.image?.startsWith("data:image/webp;base64,")&&<Image src={preview.image} alt="" width={96} height={96} unoptimized className="rounded-full"/>}
    <div>
      {publicHeading?<h1 className="text-3xl font-semibold">{name}</h1>:<h2 className="text-2xl font-semibold">{name}</h2>}
      {preview.handle&&<p className="text-sm text-fg-secondary-elevated">@{preview.handle}</p>}
    </div>
    {preview.status&&<p className="font-medium">{preview.status}</p>}
    {preview.bio&&<p className="whitespace-pre-wrap">{preview.bio}</p>}
    {preview.primaryLanguage&&languageLabel.has(preview.primaryLanguage)&&<p>Primary language: {languageLabel.get(preview.primaryLanguage)}</p>}
    {preview.religion&&<p>Religion: {preview.religion}</p>}
    {preview.denomination&&<p>Denomination or tradition: {preview.denomination}</p>}
    {author&&<a href={author} rel="ugc nofollow noreferrer" className="inline-flex min-h-11 items-center underline">Author website</a>}
    {organization?<a href={organization} rel="ugc nofollow noreferrer" className="inline-flex min-h-11 items-center underline">{preview.organization||"Organization website"}</a>:preview.organization?<p>{preview.organization}</p>:null}
    {preview.interests.length>0&&<div><h3 className="font-semibold">Areas of interest</h3><ul className="mt-2 flex flex-wrap gap-2">{preview.interests.filter(key=>Object.hasOwn(interestLabels,key)).map(key=><li key={key} className="rounded-full bg-md-secondary-container px-3 py-1 text-sm text-md-on-secondary-container">{interestLabels[key]}</li>)}</ul></div>}
    {preview.projects.length>0&&<div><h3 className="font-semibold">Current projects</h3><ul className="list-disc ps-5">{preview.projects.map((name,i)=><li key={i}>{name}</li>)}</ul></div>}
  </article>;
}
