import {IdentityCardTrigger} from "@/app/components/identity-card-provider";
import Image from "next/image";
import {ProfileAvatar} from "@/app/components/profile-avatar";
import { BookOpen, Building2, Globe2, Languages, Link2, UserRound } from "lucide-react";
import {bookstoreLink} from "@/lib/profile-bookstore-link";
import { httpsProfileUrl, interestLabels, type profilePreview } from "@/lib/public-profile";
import { languageLabel } from "@/lib/profile-options";

type Preview = ReturnType<typeof profilePreview>;
const profileLink = "inline-flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-full bg-md-secondary-container px-3 py-2 text-sm font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-focus-ring";

export function ProfileCard({preview, publicHeading=false,privateHeading=false,localImage}: {preview:Preview; publicHeading?:boolean;privateHeading?:boolean;localImage?:string|null}) {
  const author=httpsProfileUrl(preview.authorUrl), organization=httpsProfileUrl(preview.organizationUrl), bookstore=bookstoreLink(preview.bookstoreUrl);
  const name=preview.name||"Display name";
  const interests = preview.interests.filter(key=>Object.hasOwn(interestLabels,key));
  const details = [
    { label:"Primary language", text:languageLabel.get(preview.primaryLanguage), Icon:Languages },
    { label:"Religion", text:preview.religion, Icon:Globe2 },
    { label:"Denomination or tradition", text:preview.denomination, Icon:Globe2 },
  ].filter(item=>item.text);
  const Heading = publicHeading ? "h1" : privateHeading ? "h2" : "h3";
  const SectionHeading = publicHeading ? "h2" : privateHeading ? "h3" : "h4";
  return <article aria-label={publicHeading?"Public profile":"Profile preview"}
    className="grid min-w-0 self-start gap-4 rounded-2xl bg-md-surface-container p-4 ring-1 ring-border-subtle [overflow-wrap:anywhere] sm:p-5">
    <header className="flex min-w-0 items-center gap-3">
      {preview.avatar?<ProfileAvatar style={preview.avatar} className="size-14 sm:size-16 text-xl"/>:preview.photoVisible&&(localImage?.startsWith("blob:")||preview.image?.startsWith("data:image/webp;base64,"))
        ? <Image src={localImage?.startsWith("blob:")?localImage:preview.image!} alt="" width={64} height={64} unoptimized className="size-14 shrink-0 rounded-full object-cover sm:size-16"/>
        : <span aria-hidden="true" className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container sm:size-16"><UserRound className="size-6" /></span>}
      <div className="min-w-0">
        <Heading aria-label={name} className={`${publicHeading ? "text-2xl sm:text-3xl" : "text-xl"} font-semibold`}>{publicHeading||privateHeading?<IdentityCardTrigger username={preview.handle} className="inline-flex flex-col items-start gap-0">{name}{preview.handle&&<span className="text-sm font-normal text-fg-secondary-elevated">@{preview.handle}</span>}</IdentityCardTrigger>:name}</Heading>
        {preview.handle&&!publicHeading&&!privateHeading&&<p className="text-sm text-fg-secondary-elevated">@{preview.handle}</p>}
      </div>
    </header>
    {(preview.followers!==null||preview.following!==null)&&<dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm" aria-label="Relationship counts">
      {preview.followers!==null&&<div className="flex items-baseline gap-1.5"><dt className="order-2 text-fg-secondary">{preview.followers===1?"Follower":"Followers"}</dt><dd className="order-1 font-semibold tabular-nums">{preview.followers.toLocaleString("en-US")}</dd></div>}
      {preview.following!==null&&<div className="flex items-baseline gap-1.5"><dt className="order-2 text-fg-secondary">Following</dt><dd className="order-1 font-semibold tabular-nums">{preview.following.toLocaleString("en-US")}</dd></div>}
    </dl>}
    {(preview.status || preview.bio) && <div className="grid gap-2">
      {preview.status&&<p className="text-sm font-medium">{preview.status}</p>}
      {preview.bio&&<p className="whitespace-pre-wrap leading-relaxed">{preview.bio}</p>}
    </div>}
    {(details.length>0 || author || bookstore || organization || preview.organization) && <div className="grid min-w-0 gap-2 border-t border-border-subtle pt-3">
      {details.length>0 && <dl className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
        {details.map(({label,text,Icon})=><div key={label} className="flex min-w-0 items-start gap-2">
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-secondary-elevated" /><div className="min-w-0"><dt className="text-xs text-fg-secondary-elevated">{label}</dt><dd>{text}</dd></div>
        </div>)}
      </dl>}
      {(author || bookstore || organization || preview.organization) && <div className="flex min-w-0 flex-wrap items-center gap-2">
        {author&&<a href={author} rel="ugc nofollow noreferrer" className={profileLink}><Link2 aria-hidden="true" className="size-4 shrink-0" /> Author website</a>}
        {bookstore&&<a href={bookstore} rel="ugc nofollow noreferrer" className={profileLink}><BookOpen aria-hidden="true" className="size-4 shrink-0"/> Bookstore</a>}
        {organization
          ? <a href={organization} rel="ugc nofollow noreferrer" className={profileLink}><Building2 aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0">{preview.organization||"Organization website"}</span></a>
          : preview.organization ? <p className="inline-flex min-w-0 items-center gap-2 text-sm"><Building2 aria-hidden="true" className="size-4 shrink-0" /><span className="min-w-0">{preview.organization}</span></p> : null}
      </div>}
    </div>}
    {interests.length>0&&<section className="grid min-w-0 gap-2 border-t border-border-subtle pt-3">
      <SectionHeading className="text-sm font-semibold">Areas of interest</SectionHeading>
      <ul className="flex min-w-0 flex-wrap gap-2">{interests.map(key=><li key={key} className="max-w-full rounded-full bg-md-secondary-container px-2.5 py-1 text-sm text-md-on-secondary-container">{interestLabels[key]}</li>)}</ul>
    </section>}
    {preview.projects.length>0&&<section className="grid min-w-0 gap-2 border-t border-border-subtle pt-3">
      <SectionHeading className="flex items-center gap-2 text-sm font-semibold"><BookOpen aria-hidden="true" className="size-4 shrink-0" /> Selected projects</SectionHeading>
      <ul className="grid min-w-0 gap-1 text-sm sm:grid-cols-2">{preview.projects.map((name,i)=><li className="min-w-0" key={i}>{name}</li>)}</ul>
    </section>}
  </article>;
}
