// Actual optimized Next application + real isolated PGlite PostgreSQL SQL/RLS
// via a minimal loopback PostgREST-shaped fixture. No hosted API or real users.
// DRASHX_PGLITE_MODULE must point to a separately installed development-only
// @electric-sql/pglite module, not a production dependency.
import assert from "node:assert/strict";
import {readFile,readdir} from "node:fs/promises";
import {createServer} from "node:http";
import {createHash} from "node:crypto";
import {spawn,spawnSync} from "node:child_process";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
if(!process.env.DRASHX_PGLITE_MODULE)throw new Error("Set DRASHX_PGLITE_MODULE to isolated development-only PGlite");
const {PGlite}=await import(process.env.DRASHX_PGLITE_MODULE);
const db=new PGlite();
const ids=["10000000-0000-4000-8000-000000000001","10000000-0000-4000-8000-000000000002","10000000-0000-4000-8000-000000000003"];
const [owner,recipient,viewer]=ids;
const names=["Fixture Owner","Fixture Recipient","Fixture Viewer"];
const users=new Map(ids.map((id,i)=>[id,{id,email:`fixture-${i}@example.test`,aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}}]));
const enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url");
function session(id){const exp=Math.floor(Date.now()/1000)+3600;return "base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user:users.get(id)});}
const legacy=documentBySlug("privacy");
const privacy={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
await db.exec(await readFile("supabase/tests/auth_stub.sql","utf8"));
if(process.env.DRASHX_PUBLIC_PROJECT_FIXTURE==="1"||process.env.DRASHX_PROJECT_BADGE_FIXTURE==="1")await db.exec("alter table auth.users add column email_confirmed_at timestamptz");
const growthReturnFixture=process.env.DRASHX_GROWTH_RETURN_FIXTURE==="1";
const socialFixture=process.env.DRASHX_SOCIAL_AUTH_FIXTURE==="1"||growthReturnFixture;
const referralCommunityFixture=process.env.DRASHX_REFERRAL_COMMUNITY_FIXTURE==="1"||growthReturnFixture;
const notificationsFixture=process.env.DRASHX_NOTIFICATIONS_FIXTURE==="1";
const discussionFixture=process.env.DRASHX_PROJECT_DISCUSSION_FIXTURE==="1"||referralCommunityFixture||socialFixture;
const referralLandingFixture=process.env.DRASHX_REFERRAL_LANDING_FIXTURE==="1";
const referralFixture=process.env.DRASHX_REFERRAL_FIXTURE==="1"||referralCommunityFixture||referralLandingFixture||socialFixture;
if(referralFixture)await db.exec("alter table auth.users add column if not exists email text unique,add column if not exists email_confirmed_at timestamptz,add column if not exists created_at timestamptz default now()");
const directInviteFixture=process.env.DRASHX_DIRECT_INVITE_FIXTURE==="1";
const directInviteDisabledFixture=process.env.DRASHX_DIRECT_INVITE_DISABLED_FIXTURE==="1";
const directInviteLegacyFixture=process.env.DRASHX_DIRECT_INVITE_LEGACY_FIXTURE==="1";
const pendingAccessFixture=process.env.DRASHX_PENDING_ACCESS_FIXTURE==="1";
const pendingAccessDisabledFixture=process.env.DRASHX_PENDING_ACCESS_DISABLED_FIXTURE==="1";
const pendingAccessLegacyFixture=process.env.DRASHX_PENDING_ACCESS_LEGACY_FIXTURE==="1";
const singleUseFixture=process.env.DRASHX_SINGLE_USE_INVITE_FIXTURE==="1";
const singleUseDisabledFixture=process.env.DRASHX_SINGLE_USE_INVITE_DISABLED_FIXTURE==="1";
const singleUseLegacyFixture=process.env.DRASHX_SINGLE_USE_INVITE_LEGACY_FIXTURE==="1";
const projectBioFixture=process.env.DRASHX_PROJECT_BIO_FIXTURE==="1";
const featureCounts=[];
let failPromptAnswer=false;const promptAnswers=[];
const profilePromptFixture=process.env.DRASHX_PROFILE_PROMPT_FIXTURE==="1";
const profileSectionsFixture=process.env.DRASHX_PROFILE_SECTIONS_FIXTURE==="1"||profilePromptFixture;
const integratedProfileFixture=process.env.DRASHX_INTEGRATED_PROFILE_FIXTURE==="1";
const originalSourceProjectFixture=process.env.DRASHX_ORIGINAL_SOURCE_PROJECT_FIXTURE==="1";
const scriptureSearchProjectFixture=process.env.DRASHX_SCRIPTURE_SEARCH_PROJECT_FIXTURE==="1";
const interlinearProjectFixture=process.env.DRASHX_INTERLINEAR_PROJECT_FIXTURE==="1";
const sectionDraftFixture=process.env.DRASHX_SECTION_DRAFT_FIXTURE==="1";
const sectionLanguageFixture=process.env.DRASHX_SECTION_LANGUAGE_FIXTURE==="1"||sectionDraftFixture;
const sectionLanguageLegacyFixture=process.env.DRASHX_SECTION_LANGUAGE_LEGACY_FIXTURE==="1";
const namedMetadataFixture=process.env.DRASHX_NAMED_METADATA_FIXTURE==="1";
let replaceAsvMissing=false;
const findReplaceFixture=process.env.DRASHX_MANUSCRIPT_REPLACE_FIXTURE==="1"||namedMetadataFixture;
const comparisonFixture=process.env.DRASHX_NAMED_COMPARISON_FIXTURE==="1";
const projectTimelineFixture=process.env.DRASHX_PROJECT_TIMELINE_FIXTURE==="1";
const inlineExportFixture=process.env.DRASHX_INLINE_EXPORT_FIXTURE==="1";
const researchExportFixture=process.env.DRASHX_RESEARCH_EXPORT_FIXTURE==="1"||inlineExportFixture;
const translationFamilyFixture=process.env.DRASHX_TRANSLATION_FAMILY_FIXTURE==="1";
const namedTranslationFixture=process.env.DRASHX_NAMED_TRANSLATION_FIXTURE==="1"||comparisonFixture;
const translationDraftFixture=process.env.DRASHX_TRANSLATION_DRAFT_FIXTURE==="1";
const translationDraftLegacyFixture=process.env.DRASHX_TRANSLATION_DRAFT_LEGACY_FIXTURE==="1";
const articleDraftFixture=process.env.DRASHX_ARTICLE_DRAFT_FIXTURE==="1";
const articleLimitFixture=process.env.DRASHX_ARTICLE_LIMIT_FIXTURE==="1";
const articleTableFixture=process.env.DRASHX_ARTICLE_TABLE_FIXTURE==="1";
const articleLimitLegacyFixture=process.env.DRASHX_ARTICLE_LIMIT_LEGACY_FIXTURE==="1";
const articleLimitGateOffFixture=process.env.DRASHX_ARTICLE_LIMIT_GATE_OFF_FIXTURE==="1";
const commentaryMenuPublicationFixture=process.env.DRASHX_COMMENTARY_PUBLICATION_MENU_FIXTURE==="1";
const portfolioFixture=process.env.DRASHX_PORTFOLIO_FIXTURE==="1"||commentaryMenuPublicationFixture;
let commentaryPublicationReads=0,commentaryPublicationDelay=0,commentaryPublicationFailure=false;
const managerFixture=process.env.DRASHX_BOOK_CREDIT_MANAGER_FIXTURE==="1";
const creditPreferencesFixture=process.env.DRASHX_CREDIT_PREFERENCES_FIXTURE==="1"||managerFixture;
const projectCreditInviteFixture=(singleUseFixture||pendingAccessFixture||directInviteFixture)&&process.env.DRASHX_PROJECT_CREDIT_INVITE_FIXTURE==="1";
const invitationAuthFixture=directInviteFixture||directInviteDisabledFixture||directInviteLegacyFixture||pendingAccessFixture||pendingAccessDisabledFixture||pendingAccessLegacyFixture||singleUseFixture||singleUseDisabledFixture||singleUseLegacyFixture;
if(namedMetadataFixture||referralFixture||researchExportFixture||notificationsFixture||discussionFixture||integratedProfileFixture||creditPreferencesFixture||invitationAuthFixture||projectBioFixture||profileSectionsFixture||portfolioFixture||sectionLanguageFixture||sectionLanguageLegacyFixture)await db.exec("alter table auth.users add column if not exists email text unique,add column if not exists email_confirmed_at timestamptz");
if(process.env.DRASHX_IMPORT_PREVIEW_FIXTURE==="1"||process.env.DRASHX_IMPORT_COMMIT_FIXTURE==="1"||integratedProfileFixture||creditPreferencesFixture||projectCreditInviteFixture||articleLimitFixture||articleLimitGateOffFixture||articleLimitLegacyFixture)await db.exec("alter table auth.users add column if not exists raw_app_meta_data jsonb default '{}'::jsonb");
const articleMentionLegacyFixture=process.env.DRASHX_ARTICLE_MENTION_LEGACY_FIXTURE==="1";
const articleMentionGateOffFixture=process.env.DRASHX_ARTICLE_MENTION_GATE_OFF_FIXTURE==="1";
const blockFixture=process.env.DRASHX_BLOCK_FIXTURE==="1";
const blockGateOffFixture=process.env.DRASHX_BLOCK_GATE_OFF_FIXTURE==="1";
const followFixture=process.env.DRASHX_FOLLOW_FIXTURE==="1";
const followGateOffFixture=process.env.DRASHX_FOLLOW_GATE_OFF_FIXTURE==="1";
const badgeFixture=process.env.DRASHX_PROJECT_BADGE_FIXTURE==="1";
const projectDetailsFixture=process.env.DRASHX_PROJECT_DETAILS_FIXTURE==="1"||badgeFixture;
const importCommitFixture=process.env.DRASHX_IMPORT_COMMIT_FIXTURE==="1";
const importPreviewFixture=process.env.DRASHX_IMPORT_PREVIEW_FIXTURE==="1"||importCommitFixture;
const publicProjectFixture=process.env.DRASHX_PUBLIC_PROJECT_FIXTURE==="1";
const publicScopeFixture=process.env.DRASHX_PUBLIC_SCOPE_FIXTURE==="1";
const wordContributionFixture=process.env.DRASHX_WORD_CONTRIBUTION_FIXTURE==="1";
const identityCardFixture=process.env.DRASHX_IDENTITY_CARD_FIXTURE==="1";
const identityFixture=process.env.DRASHX_COLLABORATION_IDENTITY_FIXTURE==="1";
let failThreadCounts=false,hideVerses=null;
const branchFixture=process.env.DRASHX_REPLY_BRANCH_FIXTURE==="1";
const projectToolsBundleFixture=process.env.DRASHX_PROJECT_TOOLS_BUNDLE_FIXTURE==="1";
const editorialApprovalFixture=process.env.DRASHX_EDITORIAL_APPROVAL_FIXTURE==="1"||projectToolsBundleFixture;
// The live site has reply branches off; the list must work the same way there.
const notificationsFlat=process.env.DRASHX_NOTIFICATIONS_FLAT==="1";
let notificationsDelay=0,notificationsFailure=false;
// Missing-schema invitation fixtures model an older database: dependent later
// credit/publication migrations cannot have been applied before their prerequisites.
const creditDependents=["_project_announcement_discussions.sql","_manage_book_credits.sql","_publication_credit_preferences.sql","_publication_credits.sql","_project_publication_credit_choices.sql","_public_manuscript_works.sql","_published_commentary_share_links.sql","_profile_publication_portfolio.sql","_individual_link_only_shares.sql","_project_member_bios.sql","_profile_section_visibility.sql","_profile_bookstore_link.sql"];
// Article-limit legacy UI models a missing PostgREST RPC (see the fixture API), while retaining the paused 20k SQL guard. Later translations and tables depend on these migrations.
const migrationFiles=(await readdir("supabase/migrations")).filter(x=>x.endsWith(".sql")&&(!translationDraftLegacyFixture||(!x.endsWith("_translation_draft_checked_save.sql")&&!x.endsWith("_named_project_translation_editions.sql")&&!x.endsWith("_manuscript_find_replace.sql")))&&(!sectionLanguageLegacyFixture||!x.endsWith("_section_language_availability.sql"))&&(!directInviteLegacyFixture||!creditDependents.some(suffix=>x.endsWith(suffix)))&&(!(pendingAccessLegacyFixture||singleUseLegacyFixture)||!["_project_publication_credit_choices.sql","_publication_credit_preferences.sql","_manage_book_credits.sql"].some(suffix=>x.endsWith(suffix)))&&(!singleUseLegacyFixture||!x.endsWith("_single_use_project_invitations.sql"))&&(!pendingAccessLegacyFixture||(!x.endsWith("_pending_invitation_access.sql")&&!x.endsWith("_single_use_project_invitations.sql")))&&(!directInviteLegacyFixture||(!x.endsWith("_direct_project_invitations.sql")&&!x.endsWith("_pending_invitation_access.sql")&&!x.endsWith("_single_use_project_invitations.sql")))&&(!articleMentionLegacyFixture||(!x.endsWith("_article_reply_mentions.sql")&&!x.endsWith("_private_user_blocks.sql")&&!x.endsWith("_private_follow_graph.sql")&&!x.endsWith("_review_notification_filters.sql")&&!x.endsWith("_project_announcement_discussions.sql")))).filter(x=>!translationDraftLegacyFixture||(!x.endsWith("_effective_manuscript_replace.sql")&&!x.endsWith("_named_translation_metadata.sql"))).sort();
for(const file of migrationFiles)await db.exec(await readFile("supabase/migrations/"+file,"utf8"));
if(editorialApprovalFixture)await db.exec("update private.project_tool_controls set enabled=true");
const projectTimelinePackaged=migrationFiles.some(x=>x.endsWith("_project_timelines.sql"));
if((projectTimelineFixture||researchExportFixture)&&projectTimelinePackaged)await db.exec("update private.project_timeline_controls set enabled=true");
const projectMapPackaged=migrationFiles.some(x=>x.endsWith("_project_maps.sql"));
if(researchExportFixture&&projectMapPackaged)await db.exec("update private.project_map_controls set enabled=true");
const namedTranslationPackaged=migrationFiles.some(x=>x.endsWith("_named_project_translation_editions.sql"));
const translationFamilyPackaged=migrationFiles.some(x=>x.endsWith("_project_translation_families.sql"));
const namedMetadataPackaged=migrationFiles.some(x=>x.endsWith("_named_translation_metadata.sql"));
if(translationFamilyFixture&&translationFamilyPackaged)await db.exec("update private.project_translation_family_controls set enabled=true");
if((namedTranslationFixture||findReplaceFixture||translationFamilyFixture)&&namedTranslationPackaged)await db.exec("update private.named_translation_controls set enabled=true");
if(findReplaceFixture)await db.exec("update private.manuscript_replace_controls set enabled=true");
const translationDraftPackaged=migrationFiles.some(x=>x.endsWith("_translation_draft_checked_save.sql"));
const directInvitePackaged=migrationFiles.some(x=>x.endsWith("_direct_project_invitations.sql")),pendingAccessPackaged=migrationFiles.some(x=>x.endsWith("_pending_invitation_access.sql")),singleUsePackaged=migrationFiles.some(x=>x.endsWith("_single_use_project_invitations.sql"));
if(directInvitePackaged&&(directInviteFixture||pendingAccessFixture||pendingAccessDisabledFixture||pendingAccessLegacyFixture||singleUseFixture||singleUseDisabledFixture||singleUseLegacyFixture))await db.exec("update private.project_invitation_controls set enabled=true");
if(pendingAccessPackaged&&pendingAccessFixture)await db.exec("update private.project_invitation_controls set pending_access_enabled=true");
if(singleUsePackaged&&singleUseFixture)await db.exec("update private.project_invitation_controls set single_use_enabled=true,pending_access_enabled=true");
if(integratedProfileFixture||projectCreditInviteFixture||creditPreferencesFixture)await db.exec("update private.publication_credit_controls set enabled=true;update private.project_credit_choice_controls set enabled=true");
if(importPreviewFixture||integratedProfileFixture||creditPreferencesFixture)await db.exec("update private.publication_credit_preferences_controls set enabled=true");
if(managerFixture)await db.exec("update private.book_credit_manager_controls set enabled=true");
if(projectBioFixture)await db.exec("update private.project_bio_controls set enabled=true");
if(articleLimitFixture)await db.exec("update private.article_limit_controls set enabled=true");
if(integratedProfileFixture||identityFixture||badgeFixture)await db.exec("update private.custom_avatar_controls set enabled=true");
if(badgeFixture)await db.exec("update private.project_publication_controls set enabled=true");
if(profilePromptFixture)await db.exec("update private.profile_publish_prompt_controls set enabled=true");
if(profileSectionsFixture)await db.exec("update private.user_follow_controls set enabled=true;update private.user_block_controls set enabled=true");
if(discussionFixture||notificationsFixture)await db.exec("update private.project_publication_controls set enabled=true;update private.project_community_controls set enabled=true;update private.project_discussion_controls set enabled=true");
if(portfolioFixture)await db.exec("update private.project_publication_controls set enabled=true;update private.work_publication_controls set enabled=true;update private.profile_portfolio_controls set enabled=true;update private.link_share_controls set enabled=true");
if(integratedProfileFixture&&!identityCardFixture)await db.exec("update private.identity_card_controls set enabled=true");
if(identityCardFixture)await db.exec("update private.identity_card_controls set enabled=true;update private.user_block_controls set enabled=true;update private.user_follow_controls set enabled=true;update private.reply_thread_controls set enabled=true;update private.reply_thread_controls set article_mentions_enabled=true");
const nestedFixture=process.env.DRASHX_NESTED_REPLY_FIXTURE==="1";
const articleThreadFixture=process.env.DRASHX_ARTICLE_THREAD_FIXTURE==="1";
const articleMentionFixture=process.env.DRASHX_ARTICLE_MENTION_FIXTURE==="1";
const articleMentionPackaged=migrationFiles.some(x=>x.endsWith("_article_reply_mentions.sql"));
const blockPackaged=migrationFiles.some(x=>x.endsWith("_private_user_blocks.sql"));
const followPackaged=migrationFiles.some(x=>x.endsWith("_private_follow_graph.sql"));
const branchPackaged=migrationFiles.some(x=>x.endsWith("_reply_branch_resolution.sql"));
const filterPackaged=migrationFiles.some(x=>x.endsWith("_review_notification_filters.sql"));
const gateDisabledFixture=process.env.DRASHX_REPLY_GATE_DISABLED_FIXTURE==="1";
const packaged=migrationFiles.some(x=>x.endsWith("_nested_reply_activity.sql"));
if(packaged){
  if(nestedFixture||articleThreadFixture||articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture||blockFixture||blockGateOffFixture||branchFixture||notificationsFixture||discussionFixture)await db.exec("update private.reply_thread_controls set enabled=true");
  if(articleMentionPackaged&&(articleMentionFixture||blockFixture||branchFixture))await db.exec("update private.reply_thread_controls set article_mentions_enabled=true");
  if(blockPackaged&&(blockFixture||followFixture||followGateOffFixture))await db.exec("update private.user_block_controls set enabled=true");
  if(followPackaged&&followFixture)await db.exec("update private.user_follow_controls set enabled=true");
  if(filterPackaged)await db.exec("update private.review_filter_controls set enabled=true");
  if(branchPackaged&&!gateDisabledFixture&&!notificationsFlat)await db.exec("update private.reply_branch_controls set enabled=true");
}else{
  if(articleThreadFixture)await db.exec(await readFile("supabase/review/article-reply-thread-prototype.sql","utf8"));
  if(nestedFixture)await db.exec(await readFile("supabase/review/commentary-reply-thread-prototype.sql","utf8"));
}
await db.query("insert into public.legal_documents(slug,version,published_at,title,body,requires_acceptance) values('privacy',$1,$2,$3,$4,true)",[privacy.version,privacy.publishedAt,privacy.title,documentBody(privacy)]);
for(let i=0;i<ids.length;i++){
 if(namedMetadataFixture||referralFixture||researchExportFixture||discussionFixture||notificationsFixture||integratedProfileFixture||creditPreferencesFixture||invitationAuthFixture||projectBioFixture||profileSectionsFixture||portfolioFixture||sectionLanguageFixture||sectionLanguageLegacyFixture)await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[ids[i],users.get(ids[i]).email]);
 else await db.query("insert into auth.users(id) values($1)",[ids[i]]);
 await db.query("insert into public.profiles(id,full_name,details_prompted_at) values($1,$2,now()) on conflict(id) do update set full_name=excluded.full_name,details_prompted_at=now()",[ids[i],names[i]]);
 await db.query("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[ids[i]]);
}
if(publicProjectFixture||badgeFixture)await db.exec("update auth.users set email_confirmed_at=now()");
if(referralFixture)await db.exec("update private.referral_controls set enabled=true;update auth.users set created_at=now()-interval '7 days'");
// Actual isolated PostgreSQL rows, API adapter executes with the same authenticated role/RLS.
const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
const first=async(sql,args=[]) => (await q(sql,args))[0];
const book=await first("select id,work_id from public.books where slug='genesis'");
const chapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[book.id]);
const verse=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.1.1','בראשית') returning id",[chapter.id]);
const translation=await first("select id from public.translations where slug='jps-1917'");
await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,'In the beginning God created.')",[verse.id,translation.id]);
// Native standard corpus is public-domain and bundled. Only the dedicated
// replacement fixture loads it; other browser fixtures remain small.
if(findReplaceFixture){
 for(const work of ["tanakh","nt"]){
  const standard=await first("select id from public.translations where slug=$1",[work==="tanakh"?"jps-1917":"web"]);
  for(const file of (await readdir("data/texts/"+work)).filter(x=>x.endsWith(".json"))){
   const source=JSON.parse(await readFile("data/texts/"+work+"/"+file,"utf8"));
   const target=await first("select id from public.books where slug=$1",[source.slug]);
   const records=JSON.stringify(source.verses);
   await q('insert into public.chapters(book_id,number) select distinct $1::bigint,x.chapter from jsonb_to_recordset($2::jsonb) as x(chapter integer) on conflict do nothing',[target.id,records]);
   await q('insert into public.verses(chapter_id,number,osis_id,original_text,omitted_in_base) select c.id,x.number,x."osisId",x.original,x."omittedInBase" from jsonb_to_recordset($2::jsonb) as x(chapter integer,number integer,"osisId" text,original text,"omittedInBase" boolean) join public.chapters c on c.book_id=$1 and c.number=x.chapter on conflict do nothing',[target.id,records]);
   await q('insert into public.verse_translations(verse_id,translation_id,body) select v.id,$1::bigint,x.translation from jsonb_to_recordset($2::jsonb) as x("osisId" text,translation text) join public.verses v on v.osis_id=x."osisId" on conflict do nothing',[standard.id,records]);
  }
 }
}

const project=await first("insert into public.projects(slug,title,owner_id) values('review-fixture','Review fixture',$1) returning id",[owner]);
await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','reply_only'),($1,$3,'viewer','read_only')",[project.id,recipient,viewer]);
if(translationDraftFixture||sectionDraftFixture||editorialApprovalFixture)await q("update public.project_members set role='editor',access_level='full_editor' where project_id=$1 and user_id=$2",[project.id,recipient]);
if(editorialApprovalFixture){
  await q("insert into public.project_books(project_id,book_id) values($1,$2) on conflict do nothing",[project.id,book.id]);
  for(let i=0;i<ids.length;i++)await q("update public.profiles set collaboration_name=$1 where id=$2",[names[i],ids[i]]);
}
let discussionPublicId;
if(discussionFixture){
 await q("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,viewer]);
 await q("insert into private.project_publications(project_id,published,revision,title,about,consented_by,consented_at) values($1,true,1,'Published research fixture','Public description',$2,now())",[project.id,owner]);
 discussionPublicId=(await first("select public_id from private.project_publications where project_id=$1",[project.id])).public_id;
 await q("update public.profiles set collaboration_name='Private team name' where id=$1",[recipient]);
}
const commentary=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Fixture commentary','A private commentary.') returning id",[project.id,verse.id,owner]);
const otherProject=await first("insert into public.projects(slug,title,owner_id) values('unshared-fixture','Unshared fixture',$1) returning id",[owner]);
// Badges from before the current maker stay stored, and are neither shown nor changed.
await q("insert into public.project_badges(project_id,shape,fill,symbol,ink,letter) values($1,'book','teal','letter','forest','R'),($2,'paper','gold','star','navy',null)",[project.id,otherProject.id]);
await q("insert into public.project_icons(project_id,shape,symbol,letter) values($1,'scroll','letter','R'),($2,'circle','star-of-david',null)",[project.id,otherProject.id]);
let compareNtBook,compareNtChapter,compareNtVerse;
if(comparisonFixture||translationFamilyFixture){
 const add=async(bookId,ch,number,osis,original,body,edition)=>{const row=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,$2,$3,$4) returning id",[ch,number,osis,original]);if(body!==null)await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,$3)",[row.id,edition,body]);return row;};
 await add(book.id,chapter.id,2,"Gen.1.2","הארץ","Exact JPS unedited",translation.id);
 await add(book.id,chapter.id,999,"Gen.1.999","חסר",null,translation.id);
 compareNtBook=await first("select id,work_id from public.books where slug='matthew'");
 compareNtChapter=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[compareNtBook.id]);
 const web=await first("select id from public.translations where slug='web'");
 compareNtVerse=await add(compareNtBook.id,compareNtChapter.id,1,"Matt.1.1","Βίβλος","Exact WEB original",web.id);
 await add(compareNtBook.id,compareNtChapter.id,2,"Matt.1.2","Ἀβραάμ","Exact WEB unedited",web.id);
 if(comparisonFixture){
 await q("insert into public.project_translation_settings(project_id,edition,locked_at) values($1,'standard',now()),($2,'standard',now())",[project.id,otherProject.id]);
 await q("insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition) values($1,$2,'Shared name תורה','standard'),($1,$3,'Shared name תורה','standard'),($4,$2,'Shared name תורה','standard')",[project.id,book.work_id,compareNtBook.work_id,otherProject.id]);
 await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition) values($1,$2,'Edited Hebrew category λόγος',$3,$4,true,'standard'),($1,$5,'Edited Greek category בְּרֵאשִׁית',$6,$4,true,'standard'),($7,$2,'Separate private project text',$3,$4,true,'standard')",[project.id,verse.id,translation.id,owner,compareNtVerse.id,web.id,otherProject.id]);
 }
}
let arabicWork,greekWork,arabicFirst;
if(sectionLanguageFixture||sectionLanguageLegacyFixture){
 if(sectionLanguageFixture)await q("update private.section_translation_controls set enabled=true");
 arabicWork=await first("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-arabic-work','Arabic original','ar','rtl','public-domain','https://example.invalid/arabic','Synthetic Arabic attribution',20301) returning id");
 greekWork=await first("insert into public.works(slug,title,language_code,direction,license,source_url,attribution,sort_order) values('qa-greek-work','Greek partial','grc','ltr','public-domain','https://example.invalid/greek','Synthetic Greek attribution',20302) returning id");
 arabicFirst=await first("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','first','First Arabic passage',1) returning id",[arabicWork.id]);
 const second=await first("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','second','Second Arabic passage',2) returning id",[arabicWork.id]);
 await q("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','empty','Empty Arabic passage',3)",[arabicWork.id]);
 const gFirst=await first("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','first','First Greek passage',1) returning id",[greekWork.id]);
 const gSecond=await first("insert into public.sections(work_id,kind,slug,title,sort_order) values($1,'chapter','second','Second Greek passage',2) returning id",[greekWork.id]);
 await q("insert into public.section_texts(section_id,language_code,direction,body) values($1,'ar','rtl','العربية اختبار'),($2,'ar','rtl','نص ثان'),($3,'grc','ltr','λόγος'),($3,'en-us','ltr','Sample English'),($4,'grc','ltr','ἄνθρωπος'),($4,'es-mx','ltr','Texto')",[arabicFirst.id,second.id,gFirst.id,gSecond.id]);
}
const coverageOnly=process.env.DRASHX_COVERAGE_ONLY==="1";
const coveragePaletteOnly=process.env.DRASHX_COVERAGE_PALETTE_ONLY==="1";
if(coverageOnly){
 const source=JSON.parse(await readFile("data/texts/tanakh/genesis.json","utf8")).verses.filter(v=>v.chapter===1);
 await q("update public.verses set original_text=$1 where id=$2",[source[0].original,verse.id]);
 await q("update public.verse_translations set body=$1 where verse_id=$2",[source[0].translation,verse.id]);
 const idsByNumber=new Map([[1,verse.id]]);
 for(const v of source.slice(1)){
  const row=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,$2,$3,$4) returning id",[chapter.id,v.number,v.osisId,v.original]);
  idsByNumber.set(v.number,row.id);
  await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,$3)",[row.id,translation.id,v.translation]);
 }
 for(const number of [2,4])await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Coverage note','A saved note.')",[project.id,idsByNumber.get(number),owner]);
 for(const number of [2,3])await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited,base_edition) values($1,$2,$3,$4,$5,true,'standard')",[project.id,idsByNumber.get(number),source[number-1].translation,translation.id,owner]);
}
await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'note','Unshared note','This is separate.') returning id",[otherProject.id,verse.id,owner]);
let queue=Promise.resolve(),oldSchema=false,oldThreadSchema=false;
let reviewBadgeTestCount=null;
const serial=fn=>{const job=queue.then(fn);queue=job.catch(()=>{});return job;};
async function actor(id,fn){await db.exec("begin");try{await db.exec(id?"set local role authenticated":"set local role anon");await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??""]);const result=await fn();await db.exec("commit");return result;}catch(error){await db.exec("rollback");throw error;}}
const rows=q;
let checkedTranslationWrites=0,legacyTranslationWrites=0;
const eq=(url,key)=>url.searchParams.get(key)?.startsWith("eq.")?url.searchParams.get(key).slice(3):null;
const referralConfirmationTokens=new Map();
const socialCodes=new Map();let socialScenario="new",socialFacebookAvailable=true,socialGoogleAvailable=true,latestSocialCallback="",latestSocialUser=null,socialExchanges=0,socialSettingsReads=0;
const fixtureAuthSession=id=>({access_token:[enc({alg:"HS256"}),enc({sub:id,exp:Math.floor(Date.now()/1000)+3600}),"fixture"].join("."),refresh_token:"fixture",expires_in:3600,token_type:"bearer",user:users.get(id)});
let replaceResponseFault=null;
const api=createServer(async(req,res)=>{
 if(hideVerses&&req.method==="PATCH"&&req.url.includes("project_commentary_discussions"))res.on("finish",()=>{if(hideVerses)hideVerses.saved=true;});
 const url=new URL(req.url,"http://localhost"),name=url.pathname.split("/").at(-1);
 let id;try{id=JSON.parse(Buffer.from(req.headers.authorization.split(".")[1],"base64url")).sub;if(!users.has(id))id=null;}catch{}
 const send=(data,status=200)=>{if(req.headers.accept?.includes("object")&&Array.isArray(data))data=data[0]??null;res.writeHead(status,{"Content-Type":"application/json"}).end(JSON.stringify(data));};
 try{
  if(name==="user")return id?send(users.get(id)):send({message:"Not signed in"},401);
  if(socialFixture&&name==="settings"){socialSettingsReads++;return send({external:{google:socialGoogleAvailable,facebook:socialFacebookAvailable,email:true}});}
  if(socialFixture&&name==="authorize"){
   const provider=url.searchParams.get("provider"),callback=new URL(url.searchParams.get("redirect_to")??"");
   assert(["google","facebook"].includes(provider));assert.equal(callback.origin,base);assert.equal(callback.pathname,"/auth/social/callback");assert(callback.searchParams.get("nonce"));assert.equal(url.searchParams.get("code_challenge_method"),"s256");
   if(socialScenario==="cancel"){callback.searchParams.set("error","access_denied");callback.searchParams.set("error_description","Sensitive fixture provider text");latestSocialCallback=callback.href;res.writeHead(302,{Location:callback.href}).end();return;}
   const code=crypto.randomUUID();let userId,user;
   if(socialScenario==="existing"){userId=viewer;user=users.get(userId);}
   else{
    userId=crypto.randomUUID();const email=userId+"@oauth-fixture.invalid";user={id:userId,email,aud:"authenticated",role:"authenticated",created_at:new Date().toISOString(),email_confirmed_at:new Date().toISOString(),app_metadata:{provider,providers:[provider]},user_metadata:{full_name:"Private Provider Name",avatar_url:"https://provider.invalid/photo"}};
    await serial(()=>q("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3::jsonb)",[userId,email,JSON.stringify(user.user_metadata)]));
   }
   user.email_confirmed_at=new Date().toISOString();user.identities=[{id:"fixture-provider-"+userId,identity_id:crypto.randomUUID(),user_id:userId,provider,identity_data:{sub:"fixture-provider-"+userId,email:user.email,email_verified:socialScenario!=="unverified"}}];users.set(userId,user);
   latestSocialUser=userId;
   socialCodes.set(code,{id:userId,challenge:url.searchParams.get("code_challenge"),used:false});
   callback.searchParams.set("code",code);
   if(socialScenario==="wrong-nonce")callback.searchParams.set("nonce",crypto.randomUUID());
   if(socialScenario==="wrong-flow")callback.searchParams.set("sb_flow_id","incorrect-flow-id");
   latestSocialCallback=callback.href;
   res.writeHead(302,{Location:callback.href}).end();return;
  }
  if(socialFixture&&name==="logout")return socialScenario==="unverified"?send({code:"fixture_logout_failure",message:"Synthetic revoke unavailable"},400):send({});

  if(["single_use_invite_capability","create_single_use_project_invite","my_single_use_project_invites","revoke_single_use_project_invite","preview_single_use_project_invite","redeem_single_use_project_invite"].includes(name)&&!singleUsePackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["pending_invite_access_capability","change_pending_project_invite_access"].includes(name)&&!pendingAccessPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["project_invitation_capability","request_username_project_invite","create_email_project_invite","my_project_invite_outbox","my_project_email_invites","revoke_username_project_invite","my_project_invitations","my_project_invitation_count","project_invite_link_state","respond_project_invitation","reserve_project_invitation_email"].includes(name)&&!directInvitePackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(name==="reply_branch_capability"&&!branchPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["review_filter_capability","review_filtered_page","review_filtered_authors","open_review_filtered_reply"].includes(name)&&!filterPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["profile_follow_state","set_profile_follow","my_follow_management_available","my_follow_counts","my_following_profiles","unfollow_my_profile_user"].includes(name)&&!followPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(["profile_block_state","set_profile_block","block_management_available","my_blocked_profiles","unblock_my_profile_user","project_reply_members"].includes(name)&&!blockPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(sectionLanguageLegacyFixture&&["section_work_language_availability","search_catalog_sections","section_translation_capability","my_project_section_starts","my_project_section_translation","save_project_section_translation","my_project_section_work_export","create_section_translation_project"].includes(name))return send({code:"PGRST202",message:"function unavailable"},404);
  if(name==="my_article_character_limit"&&articleLimitLegacyFixture)return send({code:"PGRST202",message:"function unavailable"},404);
  if(name==="article_mention_capability"&&!articleMentionPackaged)return send({code:"PGRST202",message:"function unavailable"},404);
  if(!packaged&&(name.startsWith("review_activity_")||name==="open_review_activity"))return send({code:"PGRST202",message:"function unavailable"},404);
  if(oldSchema&&["my_notifications","open_my_notification","personal_review_summary","personal_review_page","open_personal_review_reply","review_mention_candidates","personal_review_project_attention","open_project_review_reply"].includes(name))return send({code:"PGRST202",message:"function unavailable"},404);
  if(oldThreadSchema&&name==="chapter_intro_notes"&&url.searchParams.get("select")?.includes("thread_root_id"))return send({code:"42703",message:"article thread column unavailable"},400);
  if(oldThreadSchema&&name==="commentaries"&&url.searchParams.get("select")?.includes("reply_to_id"))return send({code:"42703",message:"thread column unavailable"},400);
  if(oldSchema&&name==="commentaries"&&url.searchParams.get("select")?.includes("mention_targets"))return send({code:"42703",message:"mention column unavailable"},400);
  const chunks=[];for await(const chunk of req)chunks.push(chunk);const info=chunks.length?JSON.parse(Buffer.concat(chunks)):{};
  if(name==="count_feature_use"){featureCounts.push(info.p_area);return send(null);}
  if(socialFixture&&name==="token"&&url.searchParams.get("grant_type")==="pkce"){
   const entry=socialCodes.get(info.auth_code);if(!entry||entry.used||typeof info.code_verifier!=="string"||createHash("sha256").update(info.code_verifier).digest("base64url")!==entry.challenge)return send({code:"bad_code_verifier",message:"Fixture PKCE refused"},400);
   entry.used=true;socialExchanges++;
   return send({...fixtureAuthSession(entry.id),provider_token:"synthetic-provider-token-not-to-persist",provider_refresh_token:"synthetic-provider-refresh-not-to-persist"});
  }
  if(referralCommunityFixture&&name==="verify"){
   const pending=referralConfirmationTokens.get(info.token_hash);
   if(!pending||pending.used)return send({code:"otp_expired",message:"Fixture confirmation expired"},400);
   pending.used=true;
   await serial(async()=>{await q("update auth.users set email_confirmed_at=now() where id=$1",[pending.id]);await q("update public.profiles set details_prompted_at=now() where id=$1",[pending.id]);});
   return send(fixtureAuthSession(pending.id));
  }
  if(referralCommunityFixture&&name==="token"&&url.searchParams.get("grant_type")==="password"){
   const match=[...users.values()].find(u=>u.email===info.email);
   if(!match||info.password!=="fixture-password")return send({code:"invalid_credentials",message:"Invalid fixture credentials"},400);
   return send(fixtureAuthSession(match.id));
  }
  if(referralFixture&&name==="signup"){
   const userId=crypto.randomUUID(),metadata=info.data??{};
   const fixtureUser={id:userId,email:info.email,aud:"authenticated",role:"authenticated",created_at:new Date().toISOString(),app_metadata:{},user_metadata:metadata};
   await serial(async()=>{await q("insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,case when $4 then null else now() end,$3::jsonb)",[userId,info.email,JSON.stringify(metadata),referralCommunityFixture]);if(!referralCommunityFixture)await q("insert into public.legal_acceptances(user_id,slug,version) select $1,slug,version from public.legal_documents where requires_acceptance",[userId]);});
   if(referralCommunityFixture){users.set(userId,fixtureUser);referralConfirmationTokens.set(userId,{id:userId,used:false,redirect:url.searchParams.get("redirect_to")});}
   return send(fixtureUser);
  }
  if(name==="my_notifications"){if(notificationsDelay)await sleep(notificationsDelay);if(notificationsFailure){notificationsFailure=false;return send({message:"Synthetic temporary failure",code:"XX000"},500);}}
  if(commentaryMenuPublicationFixture&&name==="my_work_publication"){
   commentaryPublicationReads++;
   if(commentaryPublicationDelay)await sleep(commentaryPublicationDelay);
   if(commentaryPublicationFailure){commentaryPublicationFailure=false;return send({message:"Synthetic publication check failure",code:"PGRST202"},503);}
  }
  const response=await serial(()=>actor(id,async()=>{
    if(referralFixture&&name==="account_referrals_available")return (await first("select public.account_referrals_available() data")).data;
    if(referralFixture&&name==="my_account_referrals")return (await first("select public.my_account_referrals() data")).data;
    if(referralFixture&&name==="create_my_referral_code")return (await first("select public.create_my_referral_code() data")).data;
    if(referralFixture&&name==="claim_my_referral_prompt")return (await first("select public.claim_my_referral_prompt() data")).data;
    if(referralFixture&&name==="dismiss_my_referral_prompt")return (await first("select public.dismiss_my_referral_prompt($1) data",[info.p_claim])).data;
    if(referralFixture&&name==="collaboration_identity_available")return (await first("select public.collaboration_identity_available() data")).data;
    if(projectToolsBundleFixture&&name==="read_project_document")return (await first("select public.read_project_document($1,$2,$3) data",[info.p_project,info.p_kind,info.p_key??""])).data;
    if(projectToolsBundleFixture&&name==="save_project_document")return (await first("select public.save_project_document($1,$2,$3,$4,$5::jsonb) data",[info.p_project,info.p_kind,info.p_key,info.p_revision,JSON.stringify(info.p_body)])).data;
    if(projectToolsBundleFixture&&name==="list_project_alignments")return (await first("select public.list_project_alignments($1) data",[info.p_project])).data;
    if(projectToolsBundleFixture&&name==="list_project_revisions")return (await first("select public.list_project_revisions($1,p_before=>$2,p_chapter=>$3) data",[info.p_project,info.p_before??null,info.p_chapter??null])).data;
    if(projectToolsBundleFixture&&name==="list_project_languages")return (await first("select public.list_project_languages($1) data",[info.p_project])).data;
    if(projectToolsBundleFixture&&name==="add_project_language"){await q("select public.add_project_language($1,$2)",[info.p_project,info.p_tag]);return null;}
    if(projectToolsBundleFixture&&name==="read_language_verses")return (await first("select public.read_language_verses($1,$2,$3,$4) data",[info.p_project,info.p_tag,info.p_book,info.p_chapter??null])).data;
    if(projectToolsBundleFixture&&name==="read_back_translations")return (await first("select public.read_back_translations($1,$2,$3,$4) data",[info.p_project,info.p_tag,info.p_book,info.p_chapter])).data;
    if(projectToolsBundleFixture&&name==="save_language_verse")return (await first("select public.save_language_verse($1,$2,$3,$4,$5) data",[info.p_project,info.p_tag,info.p_verse,info.p_revision,info.p_body])).data;
    if(editorialApprovalFixture&&name==="project_tools_available")return (await first("select public.project_tools_available($1) data",[info.p_project])).data;
    if(editorialApprovalFixture&&name==="list_chapter_reviews")return (await first("select public.list_chapter_reviews($1) data",[info.p_project])).data;
    if(editorialApprovalFixture&&name==="list_verse_reviews")return (await first("select public.list_verse_reviews($1,$2) data",[info.p_project,info.p_chapter])).data;
    if(editorialApprovalFixture&&name==="transition_chapter_review")return (await first("select public.transition_chapter_review($1,$2,$3,$4) data",[info.p_project,info.p_chapter,info.p_action,info.p_revision])).data;
    if(editorialApprovalFixture&&name==="transition_verse_review")return (await first("select public.transition_verse_review($1,$2,$3,$4) data",[info.p_project,info.p_verse,info.p_action,info.p_revision])).data;
    if(name==="legal_documents")return rows("select slug,version,published_at,title,body,requires_acceptance from public.legal_documents where slug='privacy' order by published_at desc,version desc limit 2");
    if((referralCommunityFixture||socialFixture)&&name==="legal_acceptances"&&req.method==="POST"){for(const row of (Array.isArray(info)?info:[info]))await q("insert into public.legal_acceptances(user_id,slug,version,accepted_at) values($1,$2,$3,$4) on conflict do nothing",[row.user_id,row.slug,row.version,row.accepted_at]);return null;}
    if(name==="legal_acceptances")return rows("select slug,version from public.legal_acceptances where ($1::text is null or slug=$1) and ($2::text is null or version=$2)",[eq(url,"slug"),eq(url,"version")]);
    if(name==="project_icons"){
      if(projectDetailsFixture&&req.method==="POST"){
        const item=Array.isArray(info)?info[0]:info;
        assert.deepEqual(Object.keys(item).sort(),["accent","fill","frame","letter","project_id","shape","symbol"]);
        return rows("insert into public.project_icons(project_id,shape,frame,accent,fill,symbol,letter) values($1,$2,$3,$4,$5,$6,$7) on conflict(project_id) do update set shape=excluded.shape,frame=excluded.frame,accent=excluded.accent,fill=excluded.fill,symbol=excluded.symbol,letter=excluded.letter returning project_id",[item.project_id,item.shape,item.frame,item.accent,item.fill,item.symbol,item.letter]);
      }
      if(projectDetailsFixture&&req.method==="DELETE")return rows("delete from public.project_icons where project_id=$1 returning project_id",[eq(url,"project_id")]);
      return rows("select * from public.project_icons");
    }
    if(name==="public_profile_drafts"){
      if((identityFixture||projectBioFixture||profileSectionsFixture||badgeFixture||portfolioFixture)&&["POST","PATCH"].includes(req.method)){
        const item=Array.isArray(info)?info[0]:info;
        const safe=["user_id","public_name","name_revision","handle","bio","status","religion","show_religion","author_url","organization_name","organization_url","project_titles","show_projects","denomination","show_denomination","interests","primary_language","published","search_discoverable","publication_consent_at","publication_privacy_version","image_data","avatar_look","show_bio_public","show_bio_project","show_status_public","show_primary_language_public","show_interests_public","show_author_website_public","show_organization_name_public","show_organization_website_public","show_photo_public","show_followers_public","show_following_public","bookstore_url","show_bookstore_public"];
        const columns=Object.keys(item).filter(k=>safe.includes(k));
        assert.equal(columns.length,Object.keys(item).length,"fixture accepts only known profile fields");
        const values=columns.map(k=>k==="avatar_look"&&item[k]!==null?JSON.stringify(item[k]):item[k]);
        if(req.method==="POST")return rows("insert into public.public_profile_drafts("+columns.join(",")+") values("+columns.map((_,i)=>"$"+(i+1)).join(",")+") returning user_id,updated_at",values);
        return rows("update public.public_profile_drafts set "+columns.map((k,i)=>k+"=$"+(i+1)).join(",")+" where user_id=$"+(columns.length+1)+" and updated_at=$"+(columns.length+2)+" returning user_id,updated_at",[...values,eq(url,"user_id"),eq(url,"updated_at")]);
      }
      return rows("select * from public.public_profile_drafts where ($1::uuid is null or user_id=$1)",[eq(url,"user_id")]);
    }
    if(name==="section_work_language_availability")return rows("select * from public.section_work_language_availability($1::bigint[])",[info.p_work_ids??[]]);
    if(name==="search_catalog_sections")return rows("select * from public.search_catalog_sections($1,$2)",[info.p_query,info.p_limit??4]);
    if(name==="read_section_path")return (await first("select public.read_section_path($1,$2::text[]) data",[info.p_work_id,info.p_slugs])).data;
    if(name==="section_translation_capability")return (await first("select public.section_translation_capability($1) data",[info.p_section])).data;
    if(name==="my_project_section_translation")return (await first("select public.my_project_section_translation($1,$2) data",[info.p_project,info.p_section])).data;
    if(name==="save_project_section_translation")return (await first("select public.save_project_section_translation($1,$2,$3,$4,$5) data",[info.p_project,info.p_section,info.p_language,info.p_body,info.p_revision])).data;
    if(name==="my_project_section_work_export")return (await first("select public.my_project_section_work_export($1,$2,$3) data",[info.p_project,info.p_work,info.p_section??null])).data;
    if(name==="create_section_translation_project")return (await first("select public.create_section_translation_project($1,$2,$3,$4) data",[info.p_slug,info.p_title,info.p_description,info.p_section])).data;
    if(name==="my_project_section_starts"&&migrationFiles.some(x=>x.endsWith("_section_language_availability.sql")))return rows("select * from public.my_project_section_starts()");
    if(name==="works"&&url.searchParams.get("select")?.includes("sections!inner"))return rows("select w.id,w.slug,w.title,w.language_code,jsonb_agg(jsonb_build_object('id',s.id)) sections from public.works w join public.sections s on s.work_id=w.id and s.parent_id is null group by w.id order by w.sort_order,w.id");
    if(name==="works")return rows("select * from public.works where ($1::text is null or slug=$1)",[eq(url,"slug")]);
    if(name==="sections")return rows("select id,slug,title,kind from public.sections where work_id=$1 and parent_id is not distinct from $2::bigint order by sort_order,id limit 41",[eq(url,"work_id"),eq(url,"parent_id")]);
    if(name==="section_texts")return rows("select language_code,direction,body from public.section_texts where section_id=$1 order by language_code",[eq(url,"section_id")]);
    if(name==="my_article_character_limit")return (await first("select public.my_article_character_limit($1) value",[info.p_project])).value;
    if(name==="profile_custom_avatar_capability")return (await first("select public.profile_custom_avatar_capability() enabled")).enabled;
    if(name==="profile_custom_avatar_expanded_capability")return (await first("select public.profile_custom_avatar_expanded_capability() enabled")).enabled;
    if(name==="my_project_bio_visibility")return projectBioFixture||profileSectionsFixture?(await first("select public.my_project_bio_visibility() data")).data:null;
    if(name==="studio_member_bios")return projectBioFixture?rows("select * from public.studio_member_bios($1)",[info.p_project]):[];
    if(name==="my_profile_contribution_totals")return portfolioFixture?(await first("select public.my_profile_contribution_totals() data")).data:null;
    if(name==="my_profile_publish_prompt")return profilePromptFixture?(await first("select public.my_profile_publish_prompt() data")).data:null;
    if(name==="answer_my_profile_publish_prompt"){promptAnswers.push(info.p_choice);if(failPromptAnswer)throw new Error("Synthetic failure");return (await first("select public.answer_my_profile_publish_prompt($1,$2) data",[info.p_version,info.p_choice])).data;}
    if(name==="my_profile_badges")return profilePromptFixture?(await first("select public.my_profile_badges() data")).data:[];
    if(name==="my_profile_portfolio")return portfolioFixture||profilePromptFixture?(await first("select public.my_profile_portfolio($1) data",[info.p_query??""])).data:null;
    if(name==="read_public_profile_portfolio")return portfolioFixture?(await first("select public.read_public_profile_portfolio($1) data",[info.p_handle])).data:null;
    if(name==="save_my_profile_portfolio")return (await first("select public.save_my_profile_portfolio($1,$2::uuid[],$3,$4,$5,$6) data",[info.p_revision,info.p_selected,info.p_show_works,info.p_show_project_count,info.p_show_commentary_count,info.p_show_article_count])).data;
    if(name==="work_publication_available")return portfolioFixture?(await first("select public.work_publication_available() data")).data:false;
    if(commentaryMenuPublicationFixture&&name==="my_work_publication")return (await first("select public.my_work_publication($1,$2,$3) data",[info.p_project,info.p_kind,info.p_id])).data;
    if(commentaryMenuPublicationFixture&&name==="project_work_publications")return (await first("select public.project_work_publications($1) data",[info.p_project])).data;
    if(commentaryMenuPublicationFixture&&name==="project_published_commentary_links")return (await first("select public.project_published_commentary_links($1,$2) data",[info.p_project,info.p_chapter])).data;
    if(commentaryMenuPublicationFixture&&name==="link_share_available")return (await first("select public.link_share_available() data")).data;
    if(commentaryMenuPublicationFixture&&name==="project_link_shares")return (await first("select public.project_link_shares($1) data",[info.p_project])).data;
    if(commentaryMenuPublicationFixture&&name==="submit_work_publication")return (await first("select public.submit_work_publication($1,$2,$3,$4,$5,$6) data",[info.p_project,info.p_kind,info.p_id,info.p_revision,info.p_source_hash,info.p_byline])).data;
    if(commentaryMenuPublicationFixture&&name==="approve_work_publication")return (await first("select public.approve_work_publication($1,$2) data",[info.p_public_id,info.p_revision])).data;

    if(name==="my_work_publications")return portfolioFixture?(await first("select public.my_work_publications() data")).data:[];
    if(name==="withdraw_work_publication")return (await first("select public.withdraw_work_publication($1,$2) data",[info.p_public_id,info.p_revision])).data;
    if(["work_like_state","set_work_like","my_work_like_preferences","set_my_work_like_preferences","profile_like_total"].includes(name)){if(!portfolioFixture)return null;
     const args=name==="work_like_state"?[info.p_public_id]:name==="set_work_like"?[info.p_public_id,info.p_liked]:name==="set_my_work_like_preferences"?[info.p_works,info.p_profile]:name==="profile_like_total"?[info.p_handle]:[];
     const value=(await first(`select public.${name}(${args.map((_,i)=>"$"+(i+1)).join(",")}) data`,args)).data;return name==="profile_like_total"&&value!==null?Number(value):value;}
    if(name==="read_published_work")return portfolioFixture?(await first("select public.read_published_work($1) data",[info.p_public_id])).data:null;
    if(name==="read_public_profile")return (await first("select public.read_public_profile($1) data",[info.p_handle])).data;
    if(name==="resolve_public_username_alias")return (await first("select public.resolve_public_username_alias($1) data",[info.p_handle])).data;
    if(name==="profile_invite_projects")return (await first("select public.profile_invite_projects($1) data",[info.p_handle])).data;
    if(name==="profile_follow_state")return (await first("select public.profile_follow_state($1) data",[info.p_handle])).data;
    if(name==="set_profile_follow")return (await first("select public.set_profile_follow($1,$2) data",[info.p_handle,info.p_following])).data;
    if(name==="my_follow_management_available")return (await first("select public.my_follow_management_available() data")).data;
    if(name==="my_follow_counts")return rows("select * from public.my_follow_counts()");
    if(name==="my_following_profiles")return rows("select * from public.my_following_profiles()");
    if(name==="unfollow_my_profile_user")return (await first("select public.unfollow_my_profile_user($1) data",[info.p_user])).data;
    if(name==="profile_block_state")return (await first("select public.profile_block_state($1) data",[info.p_handle])).data;
    if(name==="set_profile_block")return (await first("select public.set_profile_block($1,$2) data",[info.p_handle,info.p_blocked])).data;
    if(name==="block_management_available")return (await first("select public.block_management_available() data")).data;
    if(name==="my_blocked_profiles")return rows("select * from public.my_blocked_profiles()");
    if(name==="unblock_my_profile_user")return (await first("select public.unblock_my_profile_user($1) data",[info.p_user])).data;
    if(name==="project_reply_members")return rows("select * from public.project_reply_members($1,$2::uuid[])",[info.p_project,info.p_targets??null]);
    if(name==="my_project_scope_catalog")return (await first("select public.my_project_scope_catalog($1) data",[info.p_project])).data;
    if(name==="set_my_project_publication_scoped")return (await first("select public.set_my_project_publication_scoped($1,$2,$3,$4,$5::jsonb,$6::date,$7,$8::jsonb,$9,$10::text[],$11,$12,$13,$14::jsonb) data",[info.p_project,info.p_revision,info.p_title,info.p_about,info.p_badge===null?null:JSON.stringify(info.p_badge),info.p_start_date,info.p_collaborator_count,info.p_progress===null?null:JSON.stringify(info.p_progress),info.p_show_public_works,info.p_keys,info.p_show_scope,info.p_show_completion,info.p_show_names,JSON.stringify(info.p_reviewed)])).data;
    if(name==="my_project_publication")return (await first("select public.my_project_publication($1) data",[info.p_project])).data;
    if(name==="set_my_project_publication")return (await first("select public.set_my_project_publication($1,$2,$3,$4,$5,$6::jsonb) data",[info.p_project,info.p_publish,info.p_revision,info.p_title,info.p_about,info.p_badge===null?null:JSON.stringify(info.p_badge)])).data;
    if(name==="set_my_project_publication_details")return (await first("select public.set_my_project_publication_details($1,$2,$3,$4,$5::jsonb,$6::date,$7,$8::jsonb,$9) data",[info.p_project,info.p_revision,info.p_title,info.p_about,info.p_badge===null?null:JSON.stringify(info.p_badge),info.p_start_date,info.p_collaborator_count,info.p_progress===null?null:JSON.stringify(info.p_progress),info.p_show_public_works])).data;
    if(name==="my_project_public_page_path")return (await first("select public.my_project_public_page_path($1) data",[info.p_project])).data;
    if(name==="project_import_pro")return (await first("select public.project_import_pro($1) data",[info.p_project]))?.data;
    if(name==="project_import_commit_available")return (await first("select public.project_import_commit_available($1,$2) data",[info.p_project,info.p_kind])).data;
    if(name==="project_import_history")return (await first("select public.project_import_history($1) data",[info.p_project])).data;
    if(name==="project_import_receipt")return (await first("select public.project_import_receipt($1,$2,$3,$4,$5) data",[info.p_project,info.p_request,info.p_hash,info.p_kind,info.p_numbering])).data;
    if(name==="project_import_commit")return (await first("select public.project_import_commit($1,$2,$3,$4,$5,$6::jsonb) data",[info.p_project,info.p_request,info.p_hash,info.p_kind,info.p_numbering,JSON.stringify(info.p_rows)])).data;
    if(name==="project_import_undo")return (await first("select public.project_import_undo($1,$2) data",[info.p_project,info.p_batch])).data;
    if(name==="project_import_preview_available")return (await first("select public.project_import_preview_available($1) data",[info.p_project])).data;
    if(name==="project_import_catalog")return (await first("select public.project_import_catalog($1,$2,$3::jsonb) data",[info.p_project,info.p_kind,JSON.stringify(info.p_chapters)])).data;
    if(name==="project_import_snapshot")return (await first("select public.project_import_snapshot($1,$2,$3::bigint[],$4::text[]) data",[info.p_project,info.p_kind,info.p_verses,info.p_sources])).data;
    if(name==="my_project_support")return (await first("select public.my_project_support($1) data",[info.p_project])).data;
    if(name==="set_project_support")return (await first("select public.set_project_support($1,$2,$3) data",[info.p_project,info.p_revision,info.p_url])).data;
    if((discussionFixture||notificationsFixture)&&name==="read_project_community")return (await first("select public.read_project_community($1) data",[info.p_public_id])).data;
    if((discussionFixture||notificationsFixture)&&name==="my_project_community")return (await first("select public.my_project_community($1) data",[info.p_project])).data;
    if((discussionFixture||notificationsFixture)&&name==="set_project_following")return (await first("select public.set_project_following($1,$2) data",[info.p_public_id,info.p_follow])).data;
    if((discussionFixture||notificationsFixture)&&name==="set_project_announcement")return (await first("select public.set_project_announcement($1,$2,$3,$4,$5,$6) data",[info.p_project,info.p_id,info.p_revision,info.p_mode,info.p_title,info.p_body])).data;
    if((discussionFixture||notificationsFixture)&&name==="read_project_announcement_discussion_summaries")return (await first("select public.read_project_announcement_discussion_summaries($1) data",[info.p_public_id])).data;
    if((discussionFixture||notificationsFixture)&&name==="read_project_announcement_comments")return (await first("select public.read_project_announcement_comments($1,$2,$3,$4,$5) data",[info.p_public_id,info.p_post,info.p_before,info.p_before_id,info.p_limit])).data;
    if((discussionFixture||notificationsFixture)&&name==="set_project_announcement_like")return (await first("select public.set_project_announcement_like($1,$2,$3) data",[info.p_public_id,info.p_post,info.p_liked])).data;
    if((discussionFixture||notificationsFixture)&&name==="set_project_announcement_comment_reply")return (await first("select public.set_project_announcement_comment_reply($1,$2,$3,$4,$5,$6,$7,$8) data",[info.p_public_id,info.p_post,info.p_comment,info.p_revision,info.p_mode,info.p_body,info.p_consent,info.p_parent])).data;
    if((discussionFixture||notificationsFixture)&&name==="set_project_announcement_comment")return (await first("select public.set_project_announcement_comment($1,$2,$3,$4,$5,$6,$7) data",[info.p_public_id,info.p_post,info.p_comment,info.p_revision,info.p_mode,info.p_body,info.p_consent])).data;
    if((discussionFixture||notificationsFixture)&&name==="project_community_activity_summary")return (await first("select public.project_community_activity_summary() data")).data;
    if((discussionFixture||notificationsFixture)&&name==="my_project_community_notifications")return (await first("select public.my_project_community_notifications($1,$2,$3) data",[info.p_before,info.p_before_id,info.p_limit])).data;
    if((discussionFixture||notificationsFixture)&&name==="open_project_community_notification")return (await first("select public.open_project_community_notification($1) data",[info.p_id])).data;
    if(name==="read_published_project")return (await first("select public.read_published_project($1) data",[info.p_public_id])).data;
    if(name==="project_member_word_contributions")return (await first("select public.project_member_word_contributions($1) data",[info.p_project])).data;
    if(name==="project_member_contributions")return (await first("select public.project_member_contributions($1) data",[info.p_project])).data;
    if(name==="read_identity_card")return (await first("select public.read_identity_card($1) data",[info.p_handle])).data;
    if(name==="set_identity_card_follow")return (await first("select public.set_identity_card_follow($1,$2) data",[info.p_handle,info.p_following])).data;
    if(name==="set_identity_card_block")return (await first("select public.set_identity_card_block($1,$2) data",[info.p_handle,info.p_blocked])).data;
    if(name==="search_public_profiles")return rows("select * from public.search_public_profiles($1)",[info.p_query]);
    if(name==="single_use_invite_capability")return (await first("select public.single_use_invite_capability() data")).data;
    if(name==="create_single_use_project_invite")return (await first("select public.create_single_use_project_invite($1,$2,$3) data",[info.p_project,info.p_access,info.p_permissions])).data;
    if(name==="my_single_use_project_invites")return rows("select * from public.my_single_use_project_invites($1)",[info.p_project]);
    if(name==="revoke_single_use_project_invite")return (await first("select public.revoke_single_use_project_invite($1,$2) data",[info.p_project,info.p_invite])).data;
    if(name==="preview_single_use_project_invite")return (await first("select public.preview_single_use_project_invite($1) data",[info.p_token])).data;
    if(name==="project_credit_candidates")return (await first("select public.project_credit_candidates($1) data",[info.p_project])).data;
    if(name==="my_book_credit_manager"&&managerFixture)return (await first("select public.my_book_credit_manager() data")).data;
    if(name==="manage_my_book_credits"&&managerFixture)return (await first("select public.manage_my_book_credits($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) data",[info.p_operation,info.p_revision,info.p_card,info.p_name,info.p_role,info.p_default,info.p_apply_all,info.p_confirm,info.p_count,info.p_project,info.p_project_revision,info.p_consent])).data;
    if(name==="my_publication_credit")return (integratedProfileFixture||projectCreditInviteFixture||creditPreferencesFixture)?(await first("select public.my_publication_credit() data")).data:null;
    if(name==="my_project_credit_choices")return (integratedProfileFixture||projectCreditInviteFixture||creditPreferencesFixture)?(await first("select public.my_project_credit_choices() data")).data:null;
    if(name==="set_my_publication_credit_preferences")return (await first("select public.set_my_publication_credit_preferences($1,$2,$3,$4,$5,$6) data",[info.p_use_name,info.p_credit,info.p_allow_username,info.p_default_role,info.p_custom_role,info.p_revision])).data;
    if(name==="set_my_publication_credit")return (await first("select public.set_my_publication_credit($1,$2,$3) data",[info.p_credit,info.p_allow_username,info.p_revision])).data;
    if(name==="set_my_project_credit_preferences")return (await first("select public.set_my_project_credit_preferences($1,$2,$3,$4,$5) data",[info.p_project,info.p_mode,info.p_credit,info.p_role,info.p_revision])).data;
    if(name==="set_my_project_credit_choice")return (await first("select public.set_my_project_credit_choice($1,$2,$3,$4) data",[info.p_project,info.p_mode,info.p_credit,info.p_revision])).data;
    if(name==="respond_project_invitation_with_credit")return (await first("select public.respond_project_invitation_with_credit($1,$2,$3,$4,$5,$6,$7) data",[info.p_kind,info.p_id,info.p_expected_revision,info.p_mode,info.p_credit,info.p_global_revision,info.p_expected_name])).data;
    if(name==="invite_credit_options")return projectCreditInviteFixture?(await first("select public.invite_credit_options() data")).data:{enabled:false};
    if(name==="redeem_single_use_project_invite_with_credit")return (await first("select public.redeem_single_use_project_invite_with_credit($1,$2,$3,$4,$5,$6) slug",[info.p_token,info.p_expected_revision,info.p_mode,info.p_credit,info.p_global_revision,info.p_expected_name])).slug;
    if(name==="redeem_single_use_project_invite")return (await first("select public.redeem_single_use_project_invite($1,$2) slug",[info.p_token,info.p_expected_revision])).slug;
    if(name==="pending_invite_access_capability")return (await first("select public.pending_invite_access_capability() data")).data;
    if(name==="change_pending_project_invite_access")return (await first("select public.change_pending_project_invite_access($1,$2,$3,$4,$5,$6) data",[info.p_project,info.p_kind,info.p_invite,info.p_expected_revision,info.p_access,info.p_permissions])).data;
    if(name==="project_invitation_capability")return (await first("select public.project_invitation_capability() data")).data;
    if(name==="request_username_project_invite")return (await first("select public.request_username_project_invite($1,$2,$3,$4) data",[info.p_project,info.p_username,info.p_access,info.p_permissions])).data;
    if(name==="create_email_project_invite")return (await first("select public.create_email_project_invite($1,$2,$3,$4) data",[info.p_project,info.p_email,info.p_access,info.p_permissions])).data;
    if(name==="my_project_email_invites")return rows("select * from public.my_project_email_invites($1)",[info.p_project]);
    if(name==="my_project_invite_outbox")return rows("select * from public.my_project_invite_outbox($1)",[info.p_project]);
    if(name==="revoke_username_project_invite")return (await first("select public.revoke_username_project_invite($1,$2) data",[info.p_project,info.p_invite])).data;
    if(name==="my_project_invitations")return rows("select * from public.my_project_invitations()");
    if(name==="my_project_invitation_count")return (await first("select public.my_project_invitation_count() data")).data;
    if(name==="project_invite_link_state")return (await first("select public.project_invite_link_state($1) data",[info.p_token])).data;
    if(name==="respond_project_invitation")return (await first(info.p_expected_revision===undefined?"select public.respond_project_invitation($1,$2,$3) data":"select public.respond_project_invitation($1,$2,$3,$4) data",info.p_expected_revision===undefined?[info.p_kind,info.p_id,info.p_accept]:[info.p_kind,info.p_id,info.p_accept,info.p_expected_revision])).data;
    if(name==="reserve_project_invitation_email")return (await first("select public.reserve_project_invitation_email($1,$2) data",[info.p_project,info.p_invite])).data;
    if(name==="project_invites"){
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;return rows("insert into public.project_invites(project_id,email,invited_by,role,access_level,permissions) values($1,$2,$3,$4,$5,$6) returning id",[item.project_id,item.email,item.invited_by,item.role,item.access_level??null,item.permissions??[]]);}
      if(req.method==="DELETE")return rows("delete from public.project_invites where id=$1 and project_id=$2 and accepted_at is null returning id",[eq(url,"id"),eq(url,"project_id")]);
      return rows("select id,email,token,role,access_level,expires_at"+(directInvitePackaged?",declined_at":"")+" from public.project_invites where ($1::bigint is null or project_id=$1) and accepted_at is null order by created_at desc",[eq(url,"project_id")]);
    }
    if(name==="my_username_status")return (await first("select public.my_username_status() data")).data;
    if(["studio_member_names","studio_member_looks","studio_member_public_handles"].includes(name))return rows("select * from public."+name+"($1)",[info.p_project]);
    if(name==="profiles"){
      if((identityFixture||creditPreferencesFixture)&&req.method==="PATCH"&&Object.hasOwn(info,"collaboration_name"))
        return rows("update public.profiles set collaboration_name=$1 where id=$2 and collaboration_revision=$3 returning id",[info.collaboration_name,eq(url,"id"),eq(url,"collaboration_revision")]);
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;if(!id||item.id!==id)throw new Error("Wrong fixture profile");await q("update public.profiles set reader_prefs=$1::jsonb where id=$2",[JSON.stringify(item.reader_prefs),id]);return [];}
      return rows("select id,full_name,details_prompted_at,religion,reader_prefs,collaboration_name,collaboration_revision from public.profiles where id=$1",[id??null]);
    }
    if(name==="projects"){
      if(growthReturnFixture&&req.method==="POST"){
        assert(id&&info.owner_id===id&&/^growth-note-\d+$/.test(info.slug));
        await q("insert into public.projects(slug,title,description,owner_id) values($1,$2,$3,$4)",[info.slug,info.title,info.description,id]);return [];
      }
      if(req.method==="PATCH"&&(projectDetailsFixture||publicProjectFixture)){
        const field=Object.hasOwn(info,"title")?"title":Object.hasOwn(info,"description")?"description":null;
        assert(field&&Object.keys(info).length===1);
        return rows("update public.projects set "+field+"=$1 where id=$2 and "+field+"=$3 returning title,description,updated_at",[info[field],eq(url,"id"),eq(url,field)]);
      }
      return rows("select id,slug,title,description,owner_id,created_at,updated_at from public.projects where ($1::text is null or slug=$1) and ($2::bigint is null or id=$2) order by updated_at desc",[eq(url,"slug"),eq(url,"id")]);
    }
    if(name==="project_verse_numbering"&&scriptureSearchProjectFixture)return rows("select numbering from public.project_verse_numbering where project_id=$1",[eq(url,"project_id")]);
    if(name==="project_members")return rows("select project_id,user_id,role,access_level,permissions from public.project_members where ($1::bigint is null or project_id=$1) and ($2::uuid is null or user_id=$2)",[eq(url,"project_id"),eq(url,"user_id")]);
    if(name==="article_mention_capability")return (await first("select public.article_mention_capability() enabled")).enabled;
    if(name==="reply_branch_capability")return (await first("select public.reply_branch_capability() enabled")).enabled;
    if(name==="review_branch_summary")return rows("select * from public.review_branch_summary($1)",[info.p_project]);
    if(name==="review_branch_project_attention")return rows("select * from public.review_branch_project_attention()");
    if(name==="review_branch_filtered_page")return rows("select * from public.review_branch_filtered_page($1,$2,$3,$4,$5,$6,$7,$8)",[info.p_mode,info.p_status,info.p_project,info.p_author??null,info.p_before??null,info.p_before_kind??null,info.p_before_id??null,info.p_limit]);
    if(name==="review_branch_filtered_authors")return rows("select * from public.review_branch_filtered_authors($1,$2)",[info.p_mode,info.p_project]);
    if(name==="open_review_branch_reply")return rows("select * from public.open_review_branch_reply($1,$2,$3,$4,$5,$6)",[info.p_mode,info.p_status,info.p_project,info.p_author??null,info.p_kind,info.p_reply]);
    if(name==="my_notifications")return (await first("select public.my_notifications($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) data",[info.p_project,info.p_only,info.p_attention,info.p_unread,info.p_type,info.p_author,info.p_before,info.p_before_key,info.p_limit,info.p_resolved??null])).data;
    if(name==="open_my_notification")return (await first("select public.open_my_notification($1) data",[info.p_key])).data;
    if(name==="review_filter_capability")return (await first("select public.review_filter_capability() enabled")).enabled;
    if(name==="review_filtered_page")return rows("select * from public.review_filtered_page($1,$2,$3,$4,$5,$6,$7,$8)",[info.p_mode,info.p_status,info.p_project,info.p_author??null,info.p_before??null,info.p_before_kind??null,info.p_before_id??null,info.p_limit]);
    if(name==="review_filtered_authors")return rows("select * from public.review_filtered_authors($1,$2)",[info.p_mode,info.p_project]);
    if(name==="open_review_filtered_reply")return rows("select * from public.open_review_filtered_reply($1,$2,$3,$4,$5,$6)",[info.p_mode,info.p_status,info.p_project,info.p_author??null,info.p_kind,info.p_reply]);
    if(name==="reply_thread_capability")return packaged?(await first("select public.reply_thread_capability() enabled")).enabled:!!(nestedFixture||articleThreadFixture||articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture);
    if(name.startsWith("review_activity_")||name==="open_review_activity"){
      if(name==="review_activity_project_attention"&&failThreadCounts)throw Object.assign(new Error("Missing count"),{code:"PGRST202"});
      if(name==="review_activity_project_attention")return rows("select * from public.review_activity_project_attention()");
      if(name==="review_activity_summary")return rows("select * from public.review_activity_summary($1)",[info.p_project]);
      if(name==="review_activity_page")return rows("select * from public.review_activity_page($1,$2,$3,$4,$5,$6)",[info.p_mode,info.p_project,info.p_before,info.p_before_kind,info.p_before_id,info.p_limit]);
      if(name==="open_review_activity")return rows("select * from public.open_review_activity($1,$2,$3)",[info.p_kind,info.p_reply,info.p_project]);
    }
    if(name==="personal_review_project_attention"&&reviewBadgeTestCount!==null)return [{project_id:project.id,unresolved:reviewBadgeTestCount,mentions:0,unread:0,attention:reviewBadgeTestCount}];
    if(name==="personal_review_project_attention")return rows("select * from public.personal_review_project_attention()");
    if(name==="open_project_review_reply")return rows("select * from public.open_project_review_reply($1,$2)",[info.p_reply,info.p_project]);
    if(name==="personal_review_summary"&&reviewBadgeTestCount!==null)return [{unresolved:reviewBadgeTestCount,mentions:0,unread:0,attention:reviewBadgeTestCount}];
    if(name==="personal_review_summary")return rows("select * from public.personal_review_summary($1)",[info.p_project??null]);
    if(name==="personal_review_page")return rows("select * from public.personal_review_page($1,$2,$3,$4,$5)",[info.p_mode,info.p_project??null,info.p_before??null,info.p_before_id??null,info.p_limit]);
    if(name==="open_personal_review_reply")return rows("select * from public.open_personal_review_reply($1)",[info.p_reply]);
    if(name==="review_mention_candidates")return rows("select * from public.review_mention_candidates($1)",[info.p_project]);
    if(name==="studio_member_icons")return rows("select * from public.studio_member_icons($1)",[info.p_project]);
    if(findReplaceFixture&&name==="books")return rows("select b.*,jsonb_build_object('title',w.title,'language_code',w.language_code,'sort_order',w.sort_order) works,jsonb_build_array(jsonb_build_object('number',1)) chapters from public.books b join public.works w on w.id=b.work_id where w.slug in ('tanakh','nt') and ($1::text is null or b.slug=$1) and ($2::bigint is null or b.id=$2) and ($3::bigint is null or b.work_id=$3) and ($4::text is null or b.osis_code=$4) order by b.sort_order",[eq(url,"slug"),eq(url,"id"),eq(url,"work_id"),eq(url,"osis_code")]);
    if((comparisonFixture||translationFamilyFixture)&&name==="books")return rows("select b.*,jsonb_build_object('title',w.title,'language_code',w.language_code,'sort_order',w.sort_order) works,jsonb_build_array(jsonb_build_object('number',1)) chapters from public.books b join public.works w on w.id=b.work_id where ($1::text is null or b.slug=$1) and ($2::text is null or b.osis_code=$2) and b.slug in ('genesis','matthew')",[eq(url,"slug"),eq(url,"osis_code")]);
    if((comparisonFixture||translationFamilyFixture||findReplaceFixture)&&name==="chapters")return rows("select id,book_id,number from public.chapters where ($1::bigint is null or book_id=$1) and ($2::int is null or number=$2)",[eq(url,"book_id"),eq(url,"number")]);
    if((comparisonFixture||translationFamilyFixture||findReplaceFixture)&&name==="verses")return rows("select v.*,coalesce((select jsonb_agg(jsonb_build_object('body',t.body,'translation_id',t.translation_id)) from public.verse_translations t where t.verse_id=v.id),'[]') verse_translations from public.verses v where ($1::bigint is null or chapter_id=$1) and ($2::bigint is null or v.id=$2) and ($3::integer is null or v.number=$3) order by v.number",[eq(url,"chapter_id"),eq(url,"id"),eq(url,"number")]);
    if((comparisonFixture||translationFamilyFixture||findReplaceFixture)&&name==="work_base_translations")return rows("select w.*,jsonb_build_object('title',t.title) translations from public.work_base_translations w join public.translations t on t.id=w.translation_id where work_id=$1",[eq(url,"work_id")]);
    if((comparisonFixture||translationFamilyFixture||findReplaceFixture)&&name==="translations")return rows("select * from public.translations where ($1::text is null or slug=$1) and ($2::bigint is null or id=$2)",[eq(url,"slug"),eq(url,"id")]);
    if(name==="project_books")return rows("select book_id from public.project_books where project_id=$1",[eq(url,"project_id")]);
    if(name==="books")return rows("select b.*,jsonb_build_object('title',w.title,'language_code',w.language_code,'sort_order',w.sort_order) works,(select jsonb_agg(jsonb_build_object('number',c.number) order by c.number) from public.chapters c where c.book_id=b.id) chapters from public.books b join public.works w on w.id=b.work_id where b.slug='genesis'");
    if(name==="chapters")return rows("select id,book_id,number from public.chapters where book_id=$1 and ($2::int is null or number=$2) and ($3::bigint is null or id=$3)",[book.id,eq(url,"number"),eq(url,"id")]);
    if(name==="verses"&&hideVerses?.saved&&eq(url,"chapter_id")===String(hideVerses.chapter))throw Object.assign(new Error("Verses unavailable"),{code:"57014"});
    if(name==="verses")return rows("select v.*,coalesce((select jsonb_agg(jsonb_build_object('body',t.body,'translation_id',t.translation_id)) from public.verse_translations t where t.verse_id=v.id),'[]') verse_translations from public.verses v where v.chapter_id=$1 and ($2::bigint is null or v.id=$2) and ($3::integer is null or v.number=$3)",[eq(url,"chapter_id")??chapter.id,eq(url,"id"),eq(url,"number")]);
    if(name==="work_base_translations")return rows("select * from public.work_base_translations where work_id=$1",[book.work_id]);
    if(name==="translations")return rows("select * from public.translations where id=$1",[translation.id]);
    if(name==="project_verse_translations")return rows("select verse_id,body,is_edited,updated_at::text updated_at from public.project_verse_translations where project_id=$1",[eq(url,"project_id")]);
    if(name==="project_verse_translation_footnotes")return rows("select verse_id,sort_order,body from public.project_verse_translation_footnotes where project_id=$1 order by sort_order",[eq(url,"project_id")]);
    if(findReplaceFixture&&name==="project_bulk_translation_verses")return (await first("select public.project_bulk_translation_verses($1,$2::bigint[]) data",[info.p_project,info.p_verses])).data;
    if(findReplaceFixture&&name==="manuscript_replace_preview_page_v2")return (await first("select public.manuscript_replace_preview_page_v2($1,$2,$3,$4,$5,$6,$7,$8,$9) data",[info.p_project,info.p_work,info.p_edition,info.p_revision,info.p_base,info.p_kind,info.p_book,info.p_after,info.p_limit])).data;
    if(findReplaceFixture&&name==="manuscript_replace_asv_rows")return (await first("select public.manuscript_replace_asv_rows($1,$2,$3,$4,$5,$6::text[]) data",[info.p_project,info.p_work,info.p_edition,info.p_revision,info.p_book,info.p_osis])).data;
    if(findReplaceFixture&&name==="manuscript_replace_commit_named_v3"&&namedMetadataPackaged)return (await first("select public.manuscript_replace_commit_named_v3($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11) data",[info.p_project,info.p_work,info.p_edition,info.p_revision,info.p_base,info.p_kind,info.p_book,info.p_name,JSON.stringify(info.p_changes),info.p_abbreviation,info.p_edition_year])).data;
    if(findReplaceFixture&&name==="manuscript_replace_commit_v2")return (await first("select public.manuscript_replace_commit_v2($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb) data",[info.p_project,info.p_work,info.p_edition,info.p_revision,info.p_base,info.p_kind,info.p_book,info.p_name,JSON.stringify(info.p_changes)])).data;
    if(findReplaceFixture&&name==="manuscript_replace_undo_v2")return (await first("select public.manuscript_replace_undo_v2($1,$2,$3,$4::uuid) data",[info.p_project,info.p_work,info.p_edition,info.p_batch])).data;
    if(name==="manuscript_replace_available")return (await first("select public.manuscript_replace_available() data")).data;
    if(name==="manuscript_replace_preview")return (await first("select public.manuscript_replace_preview($1,$2,$3,$4,$5) data",[info.p_project,info.p_work,info.p_edition,info.p_kind,info.p_book])).data;
    if(name==="manuscript_replace_commit")return (await first("select public.manuscript_replace_commit($1,$2,$3,$4,$5,$6::jsonb) data",[info.p_project,info.p_work,info.p_edition,info.p_kind,info.p_book,JSON.stringify(info.p_changes)])).data;
    if(name==="manuscript_replace_recent")return (await first("select public.manuscript_replace_recent($1) data",[info.p_project])).data;
    if(name==="manuscript_replace_undo")return (await first("select public.manuscript_replace_undo($1,$2,$3,$4::uuid) data",[info.p_project,info.p_work,info.p_edition,info.p_batch])).data;
    if(name==="named_project_translations_available")return namedTranslationPackaged?(await first("select public.named_project_translations_available() data")).data:false;
    if(name==="project_maps_available")return projectMapPackaged?(await first("select public.project_maps_available($1) data",[info.p_project])).data:false;
    if(name==="list_project_maps"&&projectMapPackaged)return (await first("select public.list_project_maps($1) data",[info.p_project])).data;
    if(name==="project_timelines_available")return projectTimelinePackaged?(await first("select public.project_timelines_available() data")).data:false;
    if(name==="my_project_timelines"&&projectTimelinePackaged)return (await first("select public.my_project_timelines($1) data",[info.p_project])).data;
    if(name==="set_project_timeline"&&projectTimelinePackaged)return (await first("select public.set_project_timeline($1,$2,$3,$4,$5,$6::jsonb) data",[info.p_project,info.p_id,info.p_revision,info.p_mode,info.p_title,JSON.stringify(info.p_events)])).data;
    if(name==="project_translation_families_available")return translationFamilyPackaged?(await first("select public.project_translation_families_available() data")).data:false;
    if(name==="my_project_translation_families"&&translationFamilyPackaged)return (await first("select public.my_project_translation_families($1) data",[info.p_project])).data;
    if(name==="studio_save_named_translation_family_metadata_checked"&&namedMetadataPackaged)return (await first("select public.studio_save_named_translation_family_metadata_checked($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14::timestamptz,$15::jsonb,$16,$17) data",[info.p_project,info.p_work,info.p_name,info.p_anchor,info.p_anchor_revision,info.p_family,info.p_family_revision,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition,info.p_expected_updated_at,JSON.stringify(info.p_expected_notes),info.p_abbreviation,info.p_edition_year])).data;
    if(name==="studio_save_named_translation_family_checked"&&translationFamilyPackaged)return (await first("select public.studio_save_named_translation_family_checked($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14::timestamptz,$15::jsonb) data",[info.p_project,info.p_work,info.p_name,info.p_anchor,info.p_anchor_revision,info.p_family,info.p_family_revision,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition,info.p_expected_updated_at,JSON.stringify(info.p_expected_notes)])).data;
    if(name==="rename_project_translation_family"&&translationFamilyPackaged)return (await first("select public.rename_project_translation_family($1,$2,$3,$4) data",[info.p_project,info.p_family,info.p_revision,info.p_name])).data;
    if(name==="relink_project_translation_family"&&translationFamilyPackaged)return (await first("select public.relink_project_translation_family($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) data",[info.p_project,info.p_edition,info.p_revision,info.p_current_family,info.p_current_revision,info.p_anchor,info.p_anchor_revision,info.p_family,info.p_family_revision,info.p_name])).data;
    if(name==="link_project_translation_family"&&translationFamilyPackaged)return (await first("select public.link_project_translation_family($1,$2,$3,$4,$5,$6,$7,$8) data",[info.p_project,info.p_edition,info.p_revision,info.p_anchor,info.p_anchor_revision,info.p_family,info.p_family_revision,info.p_name])).data;
    if(name==="my_project_named_translations"&&namedTranslationPackaged)return (await first("select public.my_project_named_translations($1,$2) data",[info.p_project,info.p_work])).data;
    if(name==="name_project_translation_metadata"&&namedMetadataPackaged)return (await first("select public.name_project_translation_metadata($1,$2,$3,$4,$5,$6,$7) data",[info.p_project,info.p_work,info.p_edition_id,info.p_name,info.p_revision,info.p_abbreviation,info.p_edition_year])).data;
    if(name==="name_project_translation_edition"&&namedTranslationPackaged)return (await first("select public.name_project_translation_edition($1,$2,$3,$4,$5) data",[info.p_project,info.p_work,info.p_edition_id,info.p_name,info.p_revision])).data;
    if(name==="studio_save_named_translation_metadata_checked"&&namedMetadataPackaged)return (await first("select public.studio_save_named_translation_metadata_checked($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10::timestamptz,$11::jsonb,$12,$13) data",[info.p_project,info.p_work,info.p_name,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition,info.p_expected_updated_at,JSON.stringify(info.p_expected_notes),info.p_abbreviation,info.p_edition_year])).data;
    if(name==="studio_save_named_translation_checked"&&namedTranslationPackaged)return (await first("select public.studio_save_named_translation_checked($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11::timestamptz,$12::jsonb) data",[info.p_project,info.p_work,info.p_edition_id,info.p_name,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition,info.p_expected_updated_at,JSON.stringify(info.p_expected_notes)])).data;
    if(name==="translation_draft_recovery_available")return translationDraftPackaged?(await first("select public.translation_draft_recovery_available() data")).data:false;
    if(name==="studio_save_translation_checked"&&translationDraftPackaged){checkedTranslationWrites++;await q("select public.studio_save_translation_checked($1,$2,$3,$4,$5,$6::jsonb,$7,$8::timestamptz,$9::jsonb)",[info.p_project,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition,info.p_expected_updated_at,JSON.stringify(info.p_expected_notes)]);return null;}
    if(name==="project_translation_settings")return rows("select edition,locked_at from public.project_translation_settings where project_id=$1",[eq(url,"project_id")]);
    if(name==="studio_save_translation_exact"){legacyTranslationWrites++;await q("select public.studio_save_translation_exact($1,$2,$3,$4,$5,$6::jsonb,$7)",[info.p_project,info.p_book,info.p_chapter,info.p_verse,info.p_body,JSON.stringify(info.p_notes),info.p_edition]);return null;}
    if(name==="studio_insert_commentary")return (await first("select public.studio_insert_commentary($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9,$10) as id",[info.p_project,info.p_verse,info.p_style,info.p_title,info.p_body,JSON.stringify(info.p_document),info.p_end,JSON.stringify(info.p_notes),info.p_previous,info.p_next])).id;
    if(name==="commentaries"&&req.method==="DELETE")return rows("delete from public.commentaries where id=$1 and project_id=$2 and verse_id=$3 returning id",[eq(url,"id"),eq(url,"project_id"),eq(url,"verse_id")]);
    if(name==="chapter_intro_articles"){
      if((articleDraftFixture||articleTableFixture||articleLimitFixture||articleLimitLegacyFixture||articleLimitGateOffFixture)&&req.method==="POST"){
        const item=Array.isArray(info)?info[0]:info;
        return rows("insert into public.chapter_intro_articles(project_id,scope,book_id,chapter_id,section_id,position,title,body,body_doc,hide_title) values($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10) returning id",[item.project_id,item.scope,item.book_id,item.chapter_id,item.section_id,item.position,item.title,item.body,JSON.stringify(item.body_doc),item.hide_title??false]);
      }
      if((articleDraftFixture||articleTableFixture||articleLimitFixture||articleLimitLegacyFixture||articleLimitGateOffFixture)&&req.method==="PATCH"){
        return rows("update public.chapter_intro_articles set title=$1,body=$2,body_doc=$3::jsonb,hide_title=$4 where id=$5 and project_id=$6 and updated_at=$7 returning id",[info.title,info.body,JSON.stringify(info.body_doc),info.hide_title??false,eq(url,"id"),eq(url,"project_id"),eq(url,"updated_at")]);
      }
      return rows("select a.*,case when ch.id is null then null else jsonb_build_object('number',ch.number,'book_id',ch.book_id) end chapters,case when s.id is null then null else jsonb_build_object('title',s.title,'range_start',s.range_start,'kind',s.kind) end sections from public.chapter_intro_articles a left join public.chapters ch on ch.id=a.chapter_id left join public.sections s on s.id=a.section_id where ($1::bigint is null or a.project_id=$1) and ($2::bigint is null or a.id=$2) and ($3::bigint[] is null or a.id=any($3)) and ($4::text is null or a.title ilike $4) order by a.id",[eq(url,"project_id"),eq(url,"id"),url.searchParams.get("id")?.match(/^in\.\(([\d,]+)\)$/)?.[1].split(",").map(Number)??null,url.searchParams.get("title")?.match(/^ilike\.(.+)$/)?.[1]??null]);
    }
    if(name==="chapter_intro_notes"){
      if(req.method==="PATCH"&&Object.hasOwn(info,"resolved_at"))return rows("update public.chapter_intro_notes set resolved_at=$1 where id=$2 and article_id=$3 returning id",[info.resolved_at,eq(url,"id"),eq(url,"article_id")]);
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;if(articleMentionPackaged)return rows("insert into public.chapter_intro_notes(article_id,parent_id,quote,body,mention_targets) values($1,$2,$3,$4,$5::jsonb) returning id",[item.article_id,item.parent_id??null,item.quote??null,item.body,JSON.stringify(item.mention_targets??[])]);return rows("insert into public.chapter_intro_notes(article_id,parent_id,quote,body) values($1,$2,$3,$4) returning id",[item.article_id,item.parent_id??null,item.quote??null,item.body]);}
      return rows("select * from public.chapter_intro_notes where ($1::bigint is null or article_id=$1) and ($2::bigint is null or id=$2) and ($3::boolean is not true or parent_id is null)",[eq(url,"article_id"),eq(url,"id"),url.searchParams.get("parent_id")==="is.null"]);
    }
    if(name==="commentaries")return rows("select c.*, '[]'::jsonb commentary_footnotes,coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from public.project_commentary_discussions d where d.commentary_id=c.id),'[]') project_commentary_discussions from public.commentaries c where ($1::bigint is null or c.project_id=$1) and ($2::bigint is null or c.id=$2)",[eq(url,"project_id"),eq(url,"id")]);
    if(name==="project_commentary_discussions"){
      if(req.method==="POST"){const item=Array.isArray(info)?info[0]:info;if(packaged||nestedFixture)return rows("insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets,reply_to_id) values($1,$2,$3,$4::jsonb,$5) returning id",[item.commentary_id,item.author_id,item.body,JSON.stringify(item.mention_targets??[]),item.reply_to_id??null]);return rows("insert into public.project_commentary_discussions(commentary_id,author_id,body,mention_targets) values($1,$2,$3,$4::jsonb) returning id",[item.commentary_id,item.author_id,item.body,JSON.stringify(item.mention_targets??[])]);}
      if(req.method==="PATCH"&&Object.hasOwn(info,"resolved_at"))return rows("update public.project_commentary_discussions set resolved_at=$1 where id=$2 returning id",[info.resolved_at,eq(url,"id")]);
      if(req.method==="PATCH"&&Object.hasOwn(info,"body"))return rows("update public.project_commentary_discussions set body=$1,mention_targets=$2::jsonb where id=$3 returning id",[info.body,JSON.stringify(info.mention_targets??[]),eq(url,"id")]);
      if(req.method==="DELETE")return rows("delete from public.project_commentary_discussions where id=$1 returning id",[eq(url,"id")]);
      return rows("select * from public.project_commentary_discussions where ($1::bigint is null or id=$1) and ($2::bigint is null or commentary_id=$2)",[eq(url,"id"),eq(url,"commentary_id")]);
    }
    if(name==="accept_project_invite")return (await first("select public.accept_project_invite($1) data",[info.p_token])).data;
    if(name==="accept_my_invites")return invitationAuthFixture?(await first("select public.accept_my_invites() data")).data:0;
    if(name==="project_progress")return {books:[],covered:0,commentary:0};
    return [];
  }));
  if(replaceAsvMissing&&name==="manuscript_replace_asv_rows")return send({code:"PGRST202",message:"Could not find the function"},404);
  if(findReplaceFixture&&replaceResponseFault===name){replaceResponseFault=null;return send({code:"08006",message:"Synthetic lost database response after commit"},503);}
  return send(response);
 }catch(error){console.error("Fixture API",name,error.code,error.message);return send({code:error.code??"XX000",message:error.message,details:error.detail??null},error.code==="42501"?403:400);}
});
const port=process.env.DRASHX_TEST_PORT??"4568",apiPort=Number(process.env.DRASHX_TEST_API_PORT??"4567"),base=(referralCommunityFixture||socialFixture?"http://localhost:":"http://127.0.0.1:")+port;api.listen(apiPort,"127.0.0.1");await once(api,"listening");
// The Resolved pill asks first: Cancel changes nothing, then the same press reopens it.
async function reopenReply(row){const pill=row.getByRole("button",{name:"Resolved, mark as unresolved",exact:true}),ask=row.page().getByRole("dialog",{name:"Do you want to mark this as unresolved?",exact:true});
 assert.equal((await pill.innerText()).trim(),"Resolved");const box=await pill.boundingBox();assert(box&&box.height>=44,"44px pill");
 await pill.click();await ask.getByRole("button",{name:"Cancel",exact:true}).click();await ask.waitFor({state:"detached"});await pill.waitFor();
 await pill.click();if(process.env.DRASHX_RESOLVED_SHOTS)await row.page().screenshot({path:process.env.DRASHX_RESOLVED_SHOTS+"/ask-"+row.page().viewportSize().width+".png"});await ask.getByRole("button",{name:"Mark as unresolved",exact:true}).click();}
const app=spawn(process.execPath,["node_modules/next/dist/bin/next",process.env.DRASHX_TEST_START??"start","-H","127.0.0.1","-p",port],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",DRASHX_IDENTITY_CARDS_ENABLED:identityCardFixture||integratedProfileFixture?"1":"0",DRASHX_NESTED_REPLIES_ENABLED:process.env.DRASHX_STAGED_NESTED==="0"?"0":identityCardFixture||nestedFixture||articleThreadFixture||articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture||blockFixture||blockGateOffFixture||gateDisabledFixture||branchFixture||notificationsFixture?"1":"0",DRASHX_PUBLIC_METRICS_ENABLED:"0",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",...(socialFixture?{DRASHX_AUTH_GOOGLE_ENABLED:process.env.DRASHX_SOCIAL_TEST_GOOGLE??"1",DRASHX_AUTH_FACEBOOK_ENABLED:process.env.DRASHX_SOCIAL_TEST_FACEBOOK??"1",DRASHX_SOCIAL_AUTH_ORIGINS:base}:{})},stdio:["ignore","inherit","inherit"]});
let browser;
try{
 let ready=false;for(let i=0;i<60&&!ready;i++){try{ready=(await fetch(base+"/login",{signal:AbortSignal.timeout(3000)})).ok;}catch{await sleep(200);}}assert(ready);
 browser=await chromium.launch(process.env.DRASHX_CHROMIUM_PATH||translationFamilyFixture&&process.env.DRASHX_FAMILY_CHROMIUM||projectTimelineFixture&&process.env.DRASHX_TIMELINE_CHROMIUM?{executablePath:process.env.DRASHX_CHROMIUM_PATH||process.env.DRASHX_FAMILY_CHROMIUM||process.env.DRASHX_TIMELINE_CHROMIUM,args:["--no-sandbox","--disable-gpu","--disable-dev-shm-usage"]}:{executablePath:await bundled.executablePath(),args:process.env.DRASHX_TEST_DISABLE_GPU==="1"?["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"]:bundled.args});
 const make=async(id,width)=>{const ctx=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768});await ctx.route("**/*",r=>{const target=new URL(r.request().url());if(target.origin===base||socialFixture&&target.origin==="http://127.0.0.1:"+apiPort&&target.pathname==="/auth/v1/authorize")return r.continue();return r.abort();});if(id)await ctx.addCookies([{name:"sb-127-auth-token",value:session(id),url:base}]);return ctx;};
 if(projectToolsBundleFixture){
  const {selectMenuValue}=await import("./select-menu-test-helper.mjs");
  const root=base+"/projects/review-fixture/tools", docs=[["sources","Sources"],["outline","Outline"],["glossary","Glossary"],["style-guide","Style guide"],["alignment","Word alignment"],["checks","Translation checks"],["languages","Languages"],["approvals","Approvals"],["history","Version history"]];
  const start=async(page,path,title)=>{await page.goto(root+path);await page.getByRole("heading",{name:title,exact:true}).waitFor();};
  const fits=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"tool overflow");
  const activeDocument=kind=>serial(()=>first("select revision,body from private.project_documents where project_id=$1 and kind=$2",[project.id,kind]));
  for(const width of [390,1280]){
   const oc=await make(owner,width),vc=await make(viewer,width),admin=await oc.newPage(),read=await vc.newPage();admin.setDefaultTimeout(30000);read.setDefaultTimeout(30000);
   await start(admin,"","Project tools");for(const [key,title] of docs)assert.equal(await admin.getByRole("link",{name:new RegExp("^"+title)}).count(),1,key);
   await start(read,"","Project tools");assert.equal(await read.getByRole("link",{name:/^Version history/}).count(),0);
   await start(admin,"/sources","Sources");await admin.getByRole("button",{name:"Add source",exact:true}).click();await admin.getByLabel(/Title.*required/).fill("QA Source "+width);await admin.getByLabel("Private note").fill("Fixture research only");await admin.getByRole("button",{name:"Save source",exact:true}).click();await admin.getByText("QA Source "+width,{exact:false}).first().waitFor();assert((await activeDocument("sources")).body.some(x=>x.title==="QA Source "+width));await fits(admin);
   // An essay in an edited book (#156): its editors show at once, the series waits under More details, and both come back when edited.
   await admin.getByRole("button",{name:"Add source",exact:true}).click();await selectMenuValue(admin.getByRole("combobox",{name:"Source type",exact:true}),"chapter");
   const sourceField=name=>admin.getByRole("textbox",{name});await sourceField(/^Title/).fill("Essay "+width);await sourceField(/^Authors/).fill("Reed, Ada");await sourceField(/^Book title/).fill("Collected "+width);await sourceField(/^Editors/).fill("Lee, Sam\nNg, Bo");await sourceField(/^Pages/).fill("95-110");await sourceField(/^Publisher/).fill("Press");await sourceField(/^Year/).fill("2016");
   assert.equal(await sourceField(/^Series/).isVisible(),false);await admin.getByText("More details",{exact:true}).click();await sourceField(/^Series/).fill("AB 3");await fits(admin);
   if(process.env.DRASHX_TOOLS_SHOTS)await admin.screenshot({path:process.env.DRASHX_TOOLS_SHOTS+"/essay-"+width+".png",fullPage:true});
   await admin.getByRole("button",{name:"Save source",exact:true}).click();const essay=admin.getByRole("listitem").filter({hasText:"Essay "+width});await essay.waitFor();
   await selectMenuValue(admin.getByRole("combobox",{name:"Citation style",exact:true}),"sbl");await essay.getByText("Reed, Ada. “Essay "+width+".” Pages 95–110 in Collected "+width+". Edited by Sam Lee and Bo Ng. AB 3. Press, 2016.",{exact:true}).waitFor();
   assert.deepEqual((await activeDocument("sources")).body.find(x=>x.title==="Essay "+width).editors,["Lee, Sam","Ng, Bo"]);
   await admin.getByRole("button",{name:"Edit Essay "+width,exact:true}).click();assert.equal(await sourceField(/^Series/).inputValue(),"AB 3");assert(await sourceField(/^Series/).isVisible(),"filled details are shown");assert.equal(await sourceField(/^Editors/).inputValue(),"Lee, Sam\nNg, Bo");await admin.getByRole("button",{name:"Cancel",exact:true}).click();
   // Pasted citations (#156): counted before saving, repeats and unreadable entries are named, focus returns to the button.
   const paste=admin.getByRole("button",{name:"Paste citations",exact:true});await paste.click();const box=admin.getByRole("textbox",{name:/^BibTeX or RIS/}),entries="@book{a, title={Pasted "+width+"}, author={Martin Buber}, publisher={East}, year=1946, isbn={123}}\n@article{b, title={Study "+width+"}, author={Lee, Ann}, journal={Journal}, year=2001}\n@patent{c, title={Widget}}\n@comment{@book{d, title={Draft "+width+"}}}";
   await box.fill("just words");await admin.getByText("No citations found. Copy them as BibTeX or RIS.",{exact:true}).waitFor();assert.equal(await admin.getByRole("button",{name:"Add sources",exact:true}).getAttribute("aria-disabled"),"true");
   // More than the list holds is said before saving, and nothing is cut.
   await box.fill(Array.from({length:2001},(_,i)=>`@book{n${i}, title={Number ${i}}}`).join("\n"));await admin.getByText(/This list has room for [\d,]+ more sources?\. Paste fewer at a time\./).waitFor();assert.equal(await admin.getByRole("button",{name:"Add sources",exact:true}).getAttribute("aria-disabled"),"true");await fits(admin);
   if(process.env.DRASHX_TOOLS_SHOTS)await admin.screenshot({path:process.env.DRASHX_TOOLS_SHOTS+"/room-"+width+".png"});
   await box.fill(entries);await admin.getByText("2 new sources.",{exact:true}).waitFor();await admin.getByText("Widget",{exact:true}).waitFor();await admin.getByText("Pasted "+width+": ISBN",{exact:true}).waitFor();await fits(admin);
   if(process.env.DRASHX_TOOLS_SHOTS)await admin.screenshot({path:process.env.DRASHX_TOOLS_SHOTS+"/paste-"+width+".png",fullPage:true});
   await admin.getByRole("button",{name:"Add 2 sources",exact:true}).click();await admin.getByRole("listitem").filter({hasText:"Pasted "+width}).waitFor();assert(await paste.evaluate(node=>node===document.activeElement),"focus returns to Paste citations");
   assert.deepEqual((await activeDocument("sources")).body.filter(x=>[`Pasted ${width}`,`Study ${width}`].includes(x.title)).map(x=>x.authors),[["Buber, Martin"],["Lee, Ann"]]);
   await paste.click();await admin.locator('input[type="file"]').setInputFiles({name:"again.bib",mimeType:"text/plain",buffer:Buffer.from(entries)});await admin.getByText("0 new sources, 2 already in the list.",{exact:true}).waitFor();await admin.getByRole("button",{name:"Cancel",exact:true}).click();
   // Copies keep italics and hanging lines for Word, with plain text beside them (#157).
   await oc.grantPermissions(["clipboard-read","clipboard-write"],{origin:base});const copied=()=>admin.evaluate(async()=>{const [item]=await navigator.clipboard.read();return Object.fromEntries(await Promise.all(item.types.map(async type=>[type,await (await item.getType(type)).text()])));});
   await admin.getByRole("button",{name:"Copy bibliography",exact:true}).click();await admin.getByText("Bibliography copied.",{exact:true}).waitFor();let held=await copied();assert.match(held["text/html"],new RegExp("text-indent:.*<em>Collected "+width+"</em>"));assert.match(held["text/plain"],new RegExp("in Collected "+width+"\\. Edited by"));
   await admin.getByRole("button",{name:"Copy citation for Essay "+width,exact:true}).click();await admin.getByText("Citation copied.",{exact:true}).waitFor();held=await copied();assert.match(held["text/html"],new RegExp("<em>Collected "+width+"</em>"));assert(!held["text/plain"].includes("<"));
   // Sources a later version saved (#156): an essay stays whole when it is edited here, one of an unknown kind is named and kept exactly.
   const {normalizeCitation}=await import("../lib/citation-records.ts"),laterEssay=normalizeCitation({kind:"chapter",title:"Later essay "+width,authors:["Reed, Ada"],year:2016,editors:["Lee, Sam","Ng, Bo"],translators:["Or, Tal"],containerTitle:"Collected "+width,pages:"95-110",publisher:"Press",series:"AB 3"}).record,film={id:"cite-film",kind:"film",title:"A film "+width,director:{name:"Ada"},reels:[1,2]},odd=[film,{id:"cite-future-integrity-key",kind:"book",title:"Another key "+width,authors:["Example"],year:2020},{id:"cite-later-form",kind:"book",title:"Another form "+width,authors:["Example"],series:null}];
   await serial(()=>rows("update private.project_documents set body=body||$1::jsonb where project_id=$2 and kind='sources' returning revision",[JSON.stringify([laterEssay,...odd]),project.id]));
   await start(admin,"/sources","Sources");const kept=async()=>(await activeDocument("sources")).body.filter(x=>odd.some(y=>y.title===x.title));
   await admin.getByText(/can’t be shown here\. (It is|They are) kept exactly as (it was|they were) saved:/).filter({hasText:film.title}).waitFor();
   if(process.env.DRASHX_TOOLS_SHOTS)await admin.screenshot({path:process.env.DRASHX_TOOLS_SHOTS+"/held-"+width+".png",fullPage:true});
   const offered=async label=>{await admin.getByRole("combobox",{name:label,exact:true}).click();const names=await admin.getByRole("option").filter({visible:true}).allInnerTexts();await admin.keyboard.press("Escape");return names.map(name=>name.trim());};
   assert.deepEqual(await offered("Citation style"),["Author and date","Numbered","SBL"]);
   await admin.getByRole("button",{name:"Add source",exact:true}).click();assert.deepEqual(await offered("Source type"),["Book","Essay in a book","Article","Web page"]);
   await sourceField(/^Title/).fill("Beside "+width);await admin.getByRole("button",{name:"Save source",exact:true}).click();await admin.getByRole("button",{name:"Edit Beside "+width,exact:true}).waitFor();assert.deepEqual(await kept(),odd,"kept when another source is added");
   await admin.getByRole("button",{name:"Edit Later essay "+width,exact:true}).click();assert.equal(await sourceField(/^Editors/).inputValue(),"Lee, Sam\nNg, Bo");assert.equal(await sourceField(/^Series/).inputValue(),"AB 3");await sourceField(/^Year/).fill("2017");await fits(admin);
   if(process.env.DRASHX_TOOLS_SHOTS)await admin.screenshot({path:process.env.DRASHX_TOOLS_SHOTS+"/later-essay-"+width+".png",fullPage:true});
   await admin.getByRole("button",{name:"Save source",exact:true}).click();await admin.getByRole("button",{name:"Edit Later essay "+width,exact:true}).waitFor();
   const {id:_old,...wanted}={...laterEssay,year:2017},{id:_new,...found}=(await activeDocument("sources")).body.find(x=>x.title===laterEssay.title);assert.deepEqual(found,wanted,"an edited essay keeps every detail");assert.deepEqual(await kept(),odd,"kept when another source is edited");
   await admin.getByRole("button",{name:"Delete Beside "+width,exact:true}).click();await admin.getByRole("dialog").getByRole("button",{name:"Delete source",exact:true}).click();await admin.getByRole("button",{name:"Edit Beside "+width,exact:true}).waitFor({state:"detached"});assert.deepEqual(await kept(),odd,"kept when another source is deleted");
   // A list that changed meanwhile is not overwritten.
   await serial(()=>rows("update private.project_documents set revision=revision+1 where project_id=$1 and kind='sources' returning revision",[project.id]));const before=await activeDocument("sources");
   await admin.getByRole("button",{name:"Edit Later essay "+width,exact:true}).click();await sourceField(/^Year/).fill("2018");await admin.getByRole("button",{name:"Save source",exact:true}).click();await admin.getByText("Someone else changed this list. Copy your changes, then reload the page.",{exact:false}).waitFor();assert.deepEqual(await activeDocument("sources"),before);
   await start(admin,"/glossary","Glossary");await admin.getByRole("button",{name:"Add term",exact:true}).click();await admin.getByLabel(/Original term.*required/).fill(width===390?"חֶסֶד":"בְּרֵאשִׁית");await admin.getByLabel(/Translation.*required/).fill("QA rendering "+width);await admin.getByRole("textbox",{name:/^Tags/}).fill("fixture, research");await admin.getByLabel("Note",{exact:true}).fill("Glossary note");await admin.getByRole("button",{name:"Save term",exact:true}).click();await admin.getByText("QA rendering "+width,{exact:true}).waitFor();assert((await activeDocument("glossary")).body.some(x=>x.translation==="QA rendering "+width&&x.tags.includes("fixture")));await fits(admin);
   await start(admin,"/style-guide","Style guide");await admin.getByRole("button",{name:"Add rule",exact:true}).click();await admin.getByLabel(/^Term.*required/).fill("Rule "+width);await admin.getByLabel(/Rendering.*required/).fill("Rule wording "+width);await admin.getByRole("button",{name:"Save rule",exact:true}).click();await admin.getByText("Rule wording "+width,{exact:true}).waitFor();assert((await activeDocument("style_guide")).body.some(x=>x.rendering==="Rule wording "+width));await fits(admin);
   await start(admin,"/outline","Outline");await admin.getByLabel("New section",{exact:true}).fill("Part "+width);await admin.getByRole("button",{name:"Add section",exact:true}).click();await admin.getByRole("button",{name:"Save outline",exact:true}).click();await admin.getByText("Outline saved.",{exact:true}).waitFor();assert((await activeDocument("outline")).body.some(x=>x.title==="Part "+width));
   await start(admin,"/alignment?book=genesis&chapter=1","Word alignment");const w=admin.getByRole("region",{name:"Word links",exact:true});await w.waitFor();if(width===390){await w.getByRole("group",{name:"Original",exact:true}).getByRole("button").first().click();await w.getByRole("group",{name:"Translation",exact:true}).getByRole("button").first().click();await w.getByRole("button",{name:"Link words",exact:true}).click();await w.getByRole("button",{name:"Save links",exact:true}).click();await w.getByRole("button",{name:"Save links",exact:true}).waitFor();assert((await activeDocument("alignment")).body[0].links.length>0);}else assert(await w.getByRole("button",{name:"Remove link 1"}).count()===1);
   await fits(admin);await start(admin,"/checks?book=genesis&chapter=1","Translation checks");await admin.getByRole("heading",{name:/Missing text/}).waitFor();await fits(admin);
   await start(admin,"/languages?book=genesis&chapter=1&language=ar","Languages");if(width===390){await selectMenuValue(admin.getByRole("combobox",{name:"Add language",exact:true}),"ar");}
   const field=admin.getByRole("textbox",{name:"Arabic, verse 1",exact:true});await field.waitFor();await field.fill(width===390?"فِي الْبَدْءِ":"نَصّ تَجْرِيبِي");assert.equal(await field.getAttribute("dir"),"rtl");await field.blur();await admin.waitForTimeout(1300);const saved=await serial(()=>first("select body from private.project_language_verses where project_id=$1 and tag='ar' and verse_id=$2",[project.id,verse.id]));assert.equal(saved.body,width===390?"فِي الْبَدْءِ":"نَصّ تَجْرِيبِي");
   await start(admin,"/approvals?book=genesis","Approvals");await admin.getByRole("region",{name:"Approvals"}).waitFor();await start(admin,"/history","Version history");await admin.getByText("No earlier versions yet.",{exact:true}).waitFor();
   for(const [path,title,add] of [["/sources","Sources","Add source"],["/glossary","Glossary","Add term"],["/style-guide","Style guide","Add rule"],["/outline","Outline","Add section"],["/alignment?book=genesis&chapter=1","Word alignment","Link words"]]){await start(read,path,title);assert.equal(await read.getByRole("button",{name:add,exact:true}).count(),0);assert.equal(await read.getByRole("button",{name:"Paste citations"}).count(),0);await fits(read);}
   await start(read,"/languages?book=genesis&chapter=1&language=ar","Languages");assert.equal(await read.getByRole("textbox",{name:"Arabic, verse 1"}).count(),0);await fits(read);
   await Promise.all([oc.close(),vc.close()]);console.log(width+" all nine gated tools, actual source/glossary/style/outline/alignment/language saves, checks/history smoke and read-only controls PASS");
  }
  await serial(()=>q("update private.project_tool_controls set enabled=false"));const c=await make(owner,390),page=await c.newPage();for(const path of ["","/sources","/outline","/glossary","/style-guide","/alignment","/checks","/languages","/approvals","/history"]){const response=await page.goto(root+path);assert(response&&response.status()===404||!await page.getByRole("heading",{name:path===""?"Project tools":docs.find(x=>"/"+x[0]===path)?.[1],exact:true}).isVisible(),"gate-off route visible "+path);}await c.close();console.log("All project tools off routes denied PASS");
 }else if(editorialApprovalFixture){
  const path=base+"/projects/review-fixture/tools/approvals?book=genesis";
  const button=(page,action,item)=>page.getByRole("button",{name:action+", "+item,exact:true});
  const section=page=>page.getByRole("region",{name:"Approvals",exact:true});
  const openVerses=async page=>{const toggle=page.getByRole("button",{name:"Verses in chapter 1",exact:true});await toggle.waitFor();if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();await page.getByRole("list",{name:"Verses in chapter 1",exact:true}).waitFor();};
  const current=async(table,column,id)=>serial(()=>first("select state,revision,updated_by from private."+table+" where project_id=$1 and "+column+"=$2",[project.id,id]));
  const fits=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"approval page overflow");
  const manuscript=()=>serial(()=>first("select (select md5(coalesce(string_agg(to_jsonb(c)::text,'' order by id),'')) from public.commentaries c where project_id=$1) commentary,(select md5(coalesce(string_agg(to_jsonb(v)::text,'' order by verse_id),'')) from public.project_verse_translations v where project_id=$1) translations",[project.id]));
  const manuscriptBefore=await manuscript();
  for(const width of [320,390,1280]){
   const ec=await make(recipient,width),vc=await make(viewer,width),oc=await make(owner,width),editor=await ec.newPage(),read=await vc.newPage(),admin=await oc.newPage(),stale=await oc.newPage();
   for(const p of [editor,read,admin,stale])p.setDefaultTimeout(30000);
   await editor.goto(path);await section(editor).waitFor();await fits(editor);await openVerses(editor);await fits(editor);
   await button(editor,"Send for review","chapter 1").click();await button(editor,"Withdraw","chapter 1").waitFor();
   await button(editor,"Send for review","verse 1").click();await button(editor,"Withdraw","verse 1").waitFor();
   assert.equal((await current("project_chapter_reviews","chapter_id",chapter.id)).state,"in_review");assert.equal((await current("project_verse_reviews","verse_id",verse.id)).state,"in_review");
   assert.equal(await section(editor).getByText("Fixture Recipient",{exact:true}).count(),2);
   assert.equal(await button(editor,"Approve","chapter 1").count(),0);assert.equal(await button(editor,"Approve","verse 1").count(),0);
   await read.goto(path);await section(read).waitFor();await openVerses(read);assert.equal(await section(read).getByText("In review",{exact:true}).count(),2);assert.equal(await section(read).getByRole("button",{name:/^(Approve|Send for review|Withdraw|Request changes|Reopen|Send again),/}).count(),0);await fits(read);
   await admin.goto(path);await section(admin).waitFor();await openVerses(admin);await stale.goto(path);await section(stale).waitFor();await openVerses(stale);
   await button(admin,"Request changes","chapter 1").click();await button(admin,"Send again","chapter 1").waitFor();
   await button(stale,"Approve","chapter 1").click();await section(stale).getByRole("alert").filter({hasText:"This chapter’s status changed. Reload the page to see the latest."}).waitFor();
   assert.equal((await current("project_chapter_reviews","chapter_id",chapter.id)).state,"changes_requested");assert.equal((await current("project_verse_reviews","verse_id",verse.id)).state,"in_review");
   await editor.reload();await button(editor,"Send again","chapter 1").click();await button(editor,"Withdraw","chapter 1").waitFor();
   await admin.reload();await button(admin,"Approve","chapter 1").click();await button(admin,"Reopen","chapter 1").waitFor();assert.equal((await current("project_chapter_reviews","chapter_id",chapter.id)).updated_by,owner);
   await openVerses(admin);await button(admin,"Approve","verse 1").click();await button(admin,"Reopen","verse 1").waitFor();
   assert.equal((await current("project_verse_reviews","verse_id",verse.id)).updated_by,owner);
   assert.equal(await section(admin).getByText("Fixture Owner",{exact:true}).count(),2);
   await section(admin).getByText("1 of 1 chapter approved. Approval is a record only. It does not lock or publish the text.",{exact:true}).waitFor();
   await read.reload();await section(read).waitFor();await openVerses(read);assert.equal(await section(read).getByText("Approved",{exact:true}).count(),2);await fits(read);
   await admin.evaluate(()=>document.documentElement.dir="rtl");await fits(admin);assert.equal(await section(admin).getByRole("link",{name:"Verse 1",exact:true}).count(),1);
   await button(admin,"Reopen","chapter 1").click();await button(admin,"Send for review","chapter 1").waitFor();await button(admin,"Reopen","verse 1").click();await button(admin,"Send for review","verse 1").waitFor();
   assert.equal((await current("project_chapter_reviews","chapter_id",chapter.id)).state,"draft");assert.equal((await current("project_verse_reviews","verse_id",verse.id)).state,"draft");
   await Promise.all([ec.close(),vc.close(),oc.close()]);console.log(width+" actual editorial chapter/verse approvals, reviewer attribution, stale revision, role denial, independent state, RTL and reopen PASS");
  }
  await serial(()=>q("update private.project_tool_controls set enabled=false"));
  const off=await make(owner,390),page=await off.newPage(),response=await page.goto(path);assert(response&&response.status()===404||!await section(page).isVisible(),"Default off still hides approvals");await off.close();
  console.log("Project tools gate off hides approval page PASS");
  assert.deepEqual(await manuscript(),manuscriptBefore,"Approval transitions never mutate manuscript text");
  console.log("Manuscript data unchanged PASS");
 }else if(growthReturnFixture){
  const target="/read/genesis/1?v=1&openCommentary=1#verse-number-1";
  const passage="/read/genesis/1/1";
  for(const width of [320,390,768,1280]){
   const mode=width===320||width===768?"email":"oauth",ctx=await make(null,width),p=await ctx.newPage();p.setDefaultTimeout(30000);
   await p.goto(base+passage);
   const cta=p.getByRole("link",{name:"Start a note for free",exact:true});await cta.waitFor();await cta.click();
   await p.waitForURL(u=>u.pathname==="/register");
   assert.equal(new URL(p.url()).searchParams.get("returnTo"),target);
   assert.equal(await p.locator('input[name="next"]').first().inputValue(),target);
   let account;
   if(mode==="email"){
    const mail="growth-email-"+width+"@example.test";await p.getByLabel("Name",{exact:true}).fill("Growth reader");await p.getByLabel("Email",{exact:true}).fill(mail);await p.getByLabel("Password",{exact:true}).fill("fixture-password");await p.getByRole("checkbox",{name:/I agree/}).check();
    await p.getByRole("button",{name:"Create account",exact:true}).click();await p.waitForURL(u=>u.pathname==="/register/check-email");assert.equal(new URL(p.url()).searchParams.get("next"),target);
    account=[...users.values()].find(u=>u.email===mail).id;const confirmation=referralConfirmationTokens.get(account);assert.equal(new URL(confirmation.redirect).searchParams.get("next"),target);
    await p.goto(base+"/auth/confirm?"+new URLSearchParams({token_hash:account,type:"email",next:target}));
   }else{socialScenario="new";await p.getByRole("button",{name:"Continue with Google",exact:true}).click();}
   await p.waitForURL(u=>u.pathname==="/legal/accept");if(mode==="oauth")account=latestSocialUser;
   assert.equal(new URL(p.url()).searchParams.get("next"),target);
   await p.getByRole("checkbox",{name:/I agree/}).check();await p.getByRole("button",{name:"Accept terms",exact:true}).click();
   await p.waitForURL(u=>u.pathname==="/account/details"||u.pathname==="/read/genesis/1");
   if(new URL(p.url()).pathname==="/account/details"){assert.equal(new URL(p.url()).searchParams.get("next"),target);await p.getByRole("button",{name:/Skip/}).click();}
   await p.waitForURL(u=>u.pathname==="/read/genesis/1"&&u.searchParams.get("openCommentary")==="1");
   assert.equal(new URL(p.url()).hash,"#verse-number-1");
   const panel=width<768?p.getByRole("dialog",{name:"Commentary",exact:true}):p.getByRole("complementary",{name:"Commentary panel"});
   await panel.getByRole("heading",{name:/Genesis 1:1|Bereshit 1:1|Bereishit 1:1/}).waitFor();
   assert.equal((await serial(()=>first("select count(*)::int n from public.projects where owner_id=$1",[account]))).n,0);
   assert(await panel.getByRole("link",{name:"Create project",exact:true}).isVisible());
   if(width===390){
    await panel.getByRole("link",{name:"Create project",exact:true}).click();await p.getByText(/Starting passage: Genesis 1:1/).waitFor();
    assert.equal(await p.locator('input[name="openCommentary"]').inputValue(),"1");
    await p.getByLabel("Project name",{exact:true}).fill("Growth note 390");await p.getByRole("button",{name:"Create project",exact:true}).click();
    await p.waitForURL(u=>u.pathname==="/projects/growth-note-390/commentary/genesis/1"&&u.searchParams.get("openCommentary")==="1");
    await p.getByRole("dialog",{name:"Commentary",exact:true}).getByRole("button",{name:"Add commentary",exact:true}).waitFor();
    assert.equal((await serial(()=>first("select count(*)::int n from public.projects where owner_id=$1",[account]))).n,1);
    assert.equal((await serial(()=>first("select count(*)::int n from public.commentaries where author_id=$1",[account]))).n,0);
   }
   await p.goto(base+passage);await p.getByRole("heading",{name:"Genesis 1:1",exact:true}).waitFor();assert.equal(await p.getByRole("link",{name:"Start a note for free",exact:true}).count(),0);
   await ctx.close();console.log(width,mode,"guest exact return, confirmation/legal/profile, verse panel, no automatic project/note, signed-in CTA hidden PASS");
  }
  const ownerContext=await make(null,1280),p=await ownerContext.newPage();p.setDefaultTimeout(30000);
  await p.goto(base+"/login?returnTo="+encodeURIComponent(target));
  const form=p.locator("form").filter({has:p.getByRole("button",{name:"Log in",exact:true})});await form.getByLabel("Email",{exact:true}).fill(users.get(owner).email);await form.getByLabel("Password",{exact:true}).fill("fixture-password");await form.getByRole("button",{name:"Log in",exact:true}).click();
  await p.waitForURL(u=>u.pathname.startsWith("/projects/")&&u.pathname.endsWith("/commentary/genesis/1")&&u.searchParams.get("openCommentary")==="1");
  await p.getByRole("complementary",{name:"Commentary panel"}).getByRole("button",{name:"Add commentary",exact:true}).first().waitFor();
  assert.equal(new URL(p.url()).searchParams.get("v"),"1");assert.equal(new URL(p.url()).hash,"#verse-number-1");await ownerContext.close();
  console.log("Existing password account returns to authorized project, verse and open commentary PASS");
 }else if(socialFixture){
  const publicPath=base+"/published-projects/"+discussionPublicId;
  const post=await serial(async()=>{assert.equal((await actor(owner,()=>first("select public.set_project_announcement($1,null,0,'publish','OAuth compatibility','Public update') data",[project.id]))).data,true);return first("select id from private.project_announcements where project_id=$1 and title='OAuth compatibility'",[project.id]);});
  const parent=crypto.randomUUID();await serial(async()=>assert.equal((await actor(owner,()=>first("select public.set_project_announcement_comment_reply($1,$2,$3,0,'create','Parent comment',true,null) data",[discussionPublicId,post.id,parent]))).data,true));
  const referral=await serial(async()=>(await actor(owner,()=>first("select public.create_my_referral_code() data"))).data);
  const referralCount=()=>serial(()=>first("select count(*)::int n from private.account_referral_attribution").then(r=>r.n));
  async function noProviderTokens(context){
   const parts=(await context.cookies()).filter(c=>/^sb-127-auth-token(?:\.\d+)?$/.test(c.name)).sort((a,b)=>a.name.localeCompare(b.name));assert(parts.length>0);
   const raw=parts.map(c=>c.value).join("");const session=JSON.parse(Buffer.from(raw.replace(/^base64-/,""),"base64url").toString());assert(!session.provider_token&&!session.provider_refresh_token);
  }
  if(process.env.DRASHX_SOCIAL_TEST_GOOGLE==="0"||process.env.DRASHX_SOCIAL_TEST_FACEBOOK==="0"){
   const ctx=await make(null,390),p=await ctx.newPage();await p.goto(base+"/login");
   const google=process.env.DRASHX_SOCIAL_TEST_GOOGLE!=="0",facebook=process.env.DRASHX_SOCIAL_TEST_FACEBOOK!=="0";
   if(google)await p.getByRole("button",{name:"Continue with Google"}).waitFor();if(facebook)await p.getByRole("button",{name:"Continue with Facebook"}).waitFor();
   assert.equal(await p.getByRole("button",{name:"Continue with Google"}).count(),google?1:0);assert.equal(await p.getByRole("button",{name:"Continue with Facebook"}).count(),facebook?1:0);
   await p.getByRole("button",{name:"Log in",exact:true}).waitFor();if(!google&&!facebook)assert.equal(socialSettingsReads,0,"No external settings fetch while all flags off");await ctx.close();console.log("Independent app provider gates; password login retained PASS");
  }else for(const width of [320,390,768,1280]){
   const initial=await referralCount();socialFacebookAvailable=false;
   const guest=await make(null,width),g=await guest.newPage();g.setDefaultTimeout(30000);
   await g.goto(base+"/login");await g.getByRole("button",{name:"Continue with Google"}).waitFor();assert.equal(await g.getByRole("button",{name:"Continue with Facebook"}).count(),0);await g.getByRole("button",{name:"Log in",exact:true}).waitFor();socialFacebookAvailable=true;
   await g.goto(base+"/register?referral="+referral);const social=g.getByRole("region",{name:"Social sign-in"});
   await social.getByText(/To use this referral/).waitFor();assert.equal(await social.getByRole("button",{name:"Continue with Google"}).count(),0);
   await g.getByRole("button",{name:"Remove referral code"}).click();await social.getByRole("button",{name:"Continue with Google"}).waitFor();await g.getByRole("button",{name:"Create account",exact:true}).waitFor();
   if(width===320){
    const restricted=await make(null,width);await restricted.addInitScript(()=>{const get=Storage.prototype.getItem,set=Storage.prototype.setItem;Storage.prototype.getItem=function(k){if(k==="dx-signup-referral-prefill-v1")throw new DOMException("Fixture storage denied","SecurityError");return get.call(this,k);};Storage.prototype.setItem=function(k,v){if(k==="dx-signup-referral-prefill-v1")throw new DOMException("Fixture storage denied","SecurityError");return set.call(this,k,v);};});
    const rp=await restricted.newPage();await rp.goto(base+"/register?referral="+referral);await rp.getByText(/To use this referral/).waitFor();assert.equal(await rp.getByRole("button",{name:"Continue with Google"}).count(),0);await rp.getByRole("button",{name:"Remove referral code"}).click();await rp.getByRole("button",{name:"Continue with Google"}).waitFor();await restricted.close();
    await g.goto(base+"/help/data-deletion");await g.getByRole("heading",{name:"Request account and data deletion"}).waitFor();assert.equal(await g.getByRole("link",{name:"support@drashx.com"}).getAttribute("href"),"mailto:support@drashx.com");
   }
   await g.goto(publicPath);await g.getByRole("button",{name:"Follow project",exact:true}).click();await g.waitForURL(u=>u.pathname==="/register");
   socialScenario="new";await g.getByRole("button",{name:"Continue with Google"}).click();await g.waitForURL(u=>u.pathname==="/legal/accept");
   const googleUser=latestSocialUser,callback=latestSocialCallback;
   assert.equal((await serial(()=>first("select count(*)::int n from private.project_followers where user_id=$1",[googleUser]))).n,0);
   await g.getByRole("checkbox",{name:/I agree/}).check();await g.getByRole("button",{name:"Accept terms",exact:true}).click();
   if(new URL(g.url()).pathname==="/account/details")await g.getByRole("button",{name:/Skip/}).click();
   await g.getByRole("button",{name:"Unfollow",exact:true}).waitFor();assert.equal((await serial(()=>first("select count(*)::int n from private.project_followers where user_id=$1",[googleUser]))).n,1);
   assert.equal((await serial(()=>first("select count(*)::int n from public.public_profile_drafts where user_id=$1 and published",[googleUser]))).n,0);
   await noProviderTokens(guest);const exchanged=socialExchanges;await g.goto(callback);await g.waitForURL(u=>u.searchParams.get("social")==="expired");assert.equal(socialExchanges,exchanged);await guest.close();
   const existing=await make(null,width),e=await existing.newPage();e.setDefaultTimeout(30000);await e.goto(publicPath+"?discussion="+post.id);
   await e.locator('[data-announcement-discussion="'+post.id+'"]').getByRole("button",{name:/Reply to Reader/}).click();await e.waitForURL(u=>u.pathname==="/register");
   socialScenario="existing";await e.getByRole("button",{name:"Continue with Facebook"}).click();const composer=e.locator('[data-announcement-discussion="'+post.id+'"]').getByLabel("Write a public reply",{exact:true});await composer.waitFor();assert.equal(await composer.inputValue(),"");
   assert.equal((await serial(()=>first("select count(*)::int n from private.project_announcement_comments where author_id=$1",[viewer]))).n,0);assert.equal(latestSocialUser,viewer);await noProviderTokens(existing);await existing.close();
   if(width===320){
    await serial(()=>q("insert into private.user_blocks(blocker_id,blocked_id) values($1,$2) on conflict do nothing",[owner,viewer]));
    const blocked=await make(null,width),b=await blocked.newPage();b.setDefaultTimeout(30000);
    await b.goto(publicPath);await b.getByRole("button",{name:"Follow project",exact:true}).click();await b.waitForURL(u=>u.pathname==="/register");socialScenario="existing";await b.getByRole("button",{name:"Continue with Facebook"}).click();await b.waitForURL(u=>u.searchParams.get("interaction")==="failed");
    assert.equal((await serial(()=>first("select count(*)::int n from private.project_followers where user_id=$1 and project_id=$2",[viewer,project.id]))).n,0,"Existing block cannot be bypassed via OAuth");
    await blocked.close();await serial(()=>q("delete from private.user_blocks where blocker_id=$1 and blocked_id=$2",[owner,viewer]));
   }
   for(const scenario of ["cancel","wrong-nonce","wrong-flow","unverified"]){
    const cx=await make(null,width),p=await cx.newPage();p.setDefaultTimeout(30000);socialScenario=scenario;
    await p.goto(base+"/login?next="+encodeURIComponent("/projects"));const before=socialExchanges;await p.getByRole("button",{name:"Continue with Google"}).click();
    const expected=scenario==="cancel"?"cancelled":scenario==="wrong-nonce"?"expired":scenario==="wrong-flow"?"failed":"identity";
    await p.waitForURL(u=>u.pathname==="/login"&&u.searchParams.get("social")===expected);await p.getByRole("heading",{name:"Log in",exact:true}).waitFor();
    assert(!(await p.locator("body").innerText()).includes("Sensitive fixture provider text"));assert.equal(socialExchanges,before+(scenario==="unverified"?1:0));
    assert.equal((await cx.cookies()).filter(c=>/^sb-127-auth-token(?:\.\d+)?$/.test(c.name)).length,0);await cx.close();
   }
   assert.equal(await referralCount(),initial,"OAuth never creates or reassigns referral attribution");
   console.log(width,"Google verified new account/legal/Follow; Facebook existing identity/Reply no auto-post; referral/email fallback; configured-provider detection; PKCE replay/nonce/flow/email/cancel; no provider token or published profile PASS");
  }
 }else if(referralLandingFixture){
  const state=(id=owner)=>serial(()=>first("select claim_id,shown_at,dismissed_at from private.account_referral_prompt_state where account_id=$1",[id]));
  const modalTitle="Refer a friend and get a month of Pro free!";
  const waitDismiss=async(id=owner)=>{for(let i=0;i<30;i++){if((await state(id))?.dismissed_at)return;await sleep(100);}assert.fail("Reminder dismissal must persist");};
  for(const width of [320,390,768,1280]){
   await serial(async()=>{await q("delete from private.account_referral_prompt_state");await q("update private.referral_controls set reward_enabled=false,prompt_enabled=false");});
   const ctx=await make(owner,width),p=await ctx.newPage();p.setDefaultTimeout(30000);await ctx.grantPermissions(["clipboard-read","clipboard-write"],{origin:base});
   const modal=p.getByRole("dialog",{name:modalTitle});
   await p.goto(base+"/projects");await p.getByRole("heading",{name:"Projects",exact:true}).waitFor();await sleep(1200);assert.equal(await modal.count(),0);assert.equal(await state(),undefined);
   await serial(()=>q("update private.referral_controls set reward_enabled=true,prompt_enabled=true"));
   await p.goto(base+"/");await p.waitForURL(url=>url.pathname!=="/");assert(/\/read\/|\/commentary\//.test(new URL(p.url()).pathname));await sleep(1200);assert.equal(await modal.count(),0);assert.equal(await state(),undefined,"Reader auto-resume never claims");
   await p.goto(base+"/read/genesis/1");await sleep(1000);assert.equal(await modal.count(),0);assert.equal(await state(),undefined);
   const anon=await make(null,width),a=await anon.newPage();await a.goto(base+"/pricing");await a.getByRole("heading",{name:"Pricing",exact:true}).waitFor();await sleep(1000);assert.equal(await a.getByRole("dialog",{name:modalTitle}).count(),0);await anon.close();
   await p.goto(base+"/projects");await modal.waitFor();const firstClaim=await state();assert(firstClaim?.claim_id);assert.equal(await modal.count(),1);
   await modal.getByRole("button",{name:"Copy referral link",exact:true}).click();await modal.getByRole("status").filter({hasText:"Referral link copied."}).waitFor();
   const link=await p.evaluate(()=>navigator.clipboard.readText());assert(link.startsWith(base+"/register?referral="));
   await modal.getByRole("button",{name:"Not now",exact:true}).click();await modal.waitFor({state:"hidden"});
   await waitDismiss();
   await p.goto(base+"/settings?section=account");const card=p.getByRole("region",{name:"Referrals",exact:true});await card.waitFor();await sleep(1200);assert.equal(await modal.count(),0);assert.equal((await state()).claim_id,firstClaim.claim_id);
   await card.getByRole("button",{name:"Copy referral link",exact:true}).click();await p.getByText("Referral link copied.").first().waitFor();assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),link);
   await serial(()=>q("update private.account_referral_prompt_state set shown_at=now()-interval '59 days' where account_id=$1",[owner]));
   await p.goto(base+"/pricing");await p.getByRole("heading",{name:"Pricing",exact:true}).waitFor();await sleep(1200);assert.equal(await modal.count(),0);
   await serial(()=>q("update private.account_referral_prompt_state set shown_at=now()-interval '60 days' where account_id=$1",[owner]));
   await p.goto(base+"/settings?section=account");await card.waitFor();const codeInput=p.locator("header").getByPlaceholder("Search DrashX").filter({visible:true});await codeInput.focus();await sleep(1800);assert.equal(await modal.count(),0,"Do not claim while account field focused");assert.equal((await state()).claim_id,firstClaim.claim_id);
   await codeInput.evaluate(node=>node.blur());await modal.waitFor();const secondClaim=await state();assert.notEqual(secondClaim.claim_id,firstClaim.claim_id);
   await p.keyboard.press("Escape");await modal.waitFor({state:"hidden"});await waitDismiss();
   const another=await make(owner,width),b=await another.newPage();await b.goto(base+"/pricing");await b.getByRole("heading",{name:"Pricing",exact:true}).waitFor();await sleep(1200);assert.equal(await b.getByRole("dialog",{name:modalTitle}).count(),0);await another.close();
   const separate=await make(recipient,width),c=await separate.newPage();await c.goto(base+"/pricing");const otherModal=c.getByRole("dialog",{name:modalTitle});await otherModal.waitFor();assert((await state(recipient))?.claim_id);assert.notEqual((await state(recipient)).claim_id,secondClaim.claim_id);await otherModal.getByRole("button",{name:"Not now",exact:true}).click();await waitDismiss(recipient);await separate.close();
   await ctx.close();console.log(width,"Stable project-manager/pricing reminder, root-reader and guest exclusion, Account no duplicate, focus suppression, 59/60-day boundary, copy/Escape and cross-session/account PASS");
  }
 }else if(referralCommunityFixture){
  const publicPath=base+"/published-projects/"+discussionPublicId;
  const post=await serial(async()=>{assert.equal((await actor(owner,()=>first("select public.set_project_announcement($1,null,0,'publish','Referral compatibility','Public update') data",[project.id]))).data,true);return first("select id from private.project_announcements where project_id=$1 and title='Referral compatibility'",[project.id]);});
  const parent=crypto.randomUUID();
  await serial(async()=>assert.equal((await actor(owner,()=>first("select public.set_project_announcement_comment_reply($1,$2,$3,0,'create','Parent comment',true,null) data",[discussionPublicId,post.id,parent]))).data,true));
  const ref=await serial(async()=>(await actor(owner,()=>first("select public.create_my_referral_code() data"))).data);
  const count=()=>serial(()=>first("select count(*)::int n from private.account_referral_attribution where referrer_id=$1",[owner]).then(r=>r.n));
  for(const width of [320,390,768,1280]){
   for(const mode of ["follow","reply"]){
    const before=await count(),ctx=await make(null,width),p=await ctx.newPage();p.setDefaultTimeout(30000);
    await p.goto(base+"/register?referral="+ref);await p.getByLabel("Referral code",{exact:true}).waitFor();await p.waitForFunction(()=>!!sessionStorage.getItem("dx-signup-referral-prefill-v1"));
    await p.goto(publicPath+(mode==="reply"?"?discussion="+post.id:""));
    if(mode==="follow")await p.getByRole("button",{name:"Follow project",exact:true}).click();else await p.locator('[data-announcement-discussion="'+post.id+'"]').getByRole("button",{name:/Reply to Reader/}).click();
    await p.waitForURL(url=>url.pathname==="/register");const next=new URL(p.url()).searchParams.get("next");
    assert(next.startsWith("/community-intent?nonce="));
    await p.getByLabel("Referral code",{exact:true}).waitFor();assert.equal(await p.getByLabel("Referral code",{exact:true}).inputValue(),ref);
    const consent=p.getByRole("checkbox",{name:/Include this referral/});assert.equal(await consent.isChecked(),false);await consent.check();
    const email="compatible-"+mode+"-"+width+"@example.test";
    await p.getByLabel("Name",{exact:true}).fill("Guest");
    await p.getByLabel("Email",{exact:true}).fill(email);await p.getByLabel("Password",{exact:true}).fill("fixture-password");await p.getByRole("checkbox",{name:/I agree/}).check();
    await p.getByRole("button",{name:"Create account",exact:true}).click();await p.waitForURL(url=>url.pathname==="/register/check-email");
    assert.equal(await count(),before+1);assert.equal(await p.evaluate(()=>sessionStorage.getItem("dx-signup-referral-prefill-v1")),null);
    const user=[...users.values()].find(u=>u.email===email),confirmation=referralConfirmationTokens.get(user.id);assert(confirmation.redirect);assert.equal(new URL(confirmation.redirect).searchParams.get("next"),next);
    const confirmPath=base+"/auth/confirm?"+new URLSearchParams({token_hash:user.id,type:"email",next});await p.goto(confirmPath);
    await p.waitForURL(url=>url.pathname==="/legal/accept");assert.equal((await serial(()=>first("select count(*)::int n from private.project_followers where user_id=$1",[user.id]))).n,0);
    try{await p.getByRole("checkbox",{name:/I agree/}).check({timeout:5000});}catch(error){console.log("LEGAL DIAGNOSTIC",p.url(),(await p.locator("body").innerText()).slice(0,1800),(await ctx.cookies()).map(x=>({name:x.name,domain:x.domain,path:x.path})));throw error;}await p.getByRole("button",{name:"Accept terms",exact:true}).click();
    if(mode==="follow"){await p.getByRole("button",{name:"Unfollow",exact:true}).waitFor();assert.equal((await serial(()=>first("select count(*)::int n from private.project_followers where user_id=$1",[user.id]))).n,1);}
    else{const discussion=p.locator('[data-announcement-discussion="'+post.id+'"]');await discussion.getByLabel("Write a public reply",{exact:true}).waitFor();assert.equal(await discussion.getByLabel("Write a public reply",{exact:true}).inputValue(),"");await discussion.getByText("Reply to Reader",{exact:true}).waitFor();assert.equal((await serial(()=>first("select count(*)::int n from private.project_announcement_comments where author_id=$1",[user.id]))).n,0);}
    await p.goto(confirmPath);await p.waitForURL(url=>url.pathname==="/login"&&url.searchParams.get("error")==="confirm-failed");assert.equal(await count(),before+1);
    await ctx.close();
   }
   const before=await count(),existing=await make(null,width),e=await existing.newPage();e.setDefaultTimeout(30000);
   await e.goto(base+"/register?referral="+ref);await e.waitForFunction(()=>!!sessionStorage.getItem("dx-signup-referral-prefill-v1"));await e.goto(publicPath);await e.getByRole("button",{name:"Follow project",exact:true}).click();await e.waitForURL(url=>url.pathname==="/register");
   await e.getByRole("link",{name:/Already registered/}).click();await e.waitForURL(url=>url.pathname==="/login");await e.getByRole("heading",{name:"Log in",exact:true}).waitFor();const loginForm=e.locator("form").filter({has:e.getByRole("button",{name:"Log in",exact:true})});await loginForm.getByLabel("Email",{exact:true}).fill(users.get(viewer).email);await loginForm.getByLabel("Password",{exact:true}).fill("fixture-password");await loginForm.getByRole("button",{name:"Log in",exact:true}).click();await e.getByRole("button",{name:"Unfollow",exact:true}).waitFor();
   assert.equal(await count(),before);assert.equal(await e.evaluate(()=>sessionStorage.getItem("dx-signup-referral-prefill-v1")),null);await existing.close();
   console.log(width,"Referral arrived before public Follow/Reply, explicit signup attribution, actual synthetic email confirmation and legal gate, one action, no automatic reply, confirmation replay, existing login no attribution PASS");
  }
 }else if(referralFixture){
  for(const width of [320,390,768,1280]){
   await serial(async()=>{await q("delete from private.account_referral_prompt_state");await q("delete from private.account_referral_codes");await q("delete from private.account_referral_attribution");await q("update private.referral_controls set reward_enabled=false,prompt_enabled=false");});
   const context=await make(owner,width),page=await context.newPage();page.setDefaultTimeout(30000);await context.grantPermissions(["clipboard-read","clipboard-write"],{origin:base});
   await page.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
   await page.goto(base+"/settings");const card=page.getByRole("region",{name:"Referrals",exact:true});await card.waitFor();
   await card.getByRole("button",{name:"Create referral link",exact:true}).click();
   const copy=card.getByRole("button",{name:"Copy referral link",exact:true});await copy.click();await page.waitForFunction(async start=>(await navigator.clipboard.readText()).startsWith(start),base+"/register?referral=");const code=new URL(await page.evaluate(()=>navigator.clipboard.readText())).searchParams.get("referral");assert.match(code,/^[a-f0-9]{32}$/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.evaluate(()=>navigator.clipboard.writeText(""));await page.reload();await copy.click();await page.waitForFunction(async expected=>await navigator.clipboard.readText()===expected,base+"/register?referral="+code);
   const guest=await make(null,width),r=await guest.newPage();r.setDefaultTimeout(30000);
   await r.goto(base+"/register?referral="+code);await r.getByLabel("Referral code",{exact:true}).waitFor();assert.equal(await r.getByLabel("Referral code",{exact:true}).inputValue(),code);
   const consent=r.getByRole("checkbox",{name:/Include this referral/});assert.equal(await consent.isChecked(),false);
   await r.getByLabel("Name",{exact:true}).fill("Guest");
   await r.getByLabel("Email",{exact:true}).fill("guest-"+width+"@example.test");await r.getByLabel("Password",{exact:true}).fill("fixture-password");
   await consent.check();await r.getByRole("checkbox",{name:/I agree/}).check();await r.getByRole("button",{name:"Create account",exact:true}).click();
   await r.waitForURL(url=>url.pathname==="/register/check-email");
   assert.equal((await serial(()=>first("select count(*)::int n from private.account_referral_attribution where referrer_id=$1",[owner]))).n,1);
   await r.goto(base+"/register?referral="+code);await r.getByLabel("Name",{exact:true}).fill("Opt-out");
   await r.getByLabel("Email",{exact:true}).fill("optout-"+width+"@example.test");await r.getByLabel("Password",{exact:true}).fill("fixture-password");await r.getByRole("checkbox",{name:/I agree/}).check();await r.getByRole("button",{name:"Create account",exact:true}).click();await r.waitForURL(url=>url.pathname==="/register/check-email");
   assert.equal((await serial(()=>first("select count(*)::int n from private.account_referral_attribution where referrer_id=$1",[owner]))).n,1,"Unchecked consent does not attribute signup");
   await page.reload();await card.getByText("1 confirmed · 0 months earned",{exact:true}).waitFor();
   assert.equal(await page.getByRole("dialog").count(),0,"No prompt until separate explicit rollout");
   await serial(()=>q("update private.referral_controls set reward_enabled=true,prompt_enabled=true"));
   await page.reload();const modal=page.getByRole("dialog",{name:"Refer a friend and get a month of Pro free!"});await modal.waitFor();
   await modal.getByRole("button",{name:"Copy referral link",exact:true}).click();await modal.getByRole("status").filter({hasText:"Referral link copied."}).waitFor();await modal.getByRole("button",{name:"Not now",exact:true}).click();await modal.waitFor({state:"hidden"});
   await page.reload();await card.waitFor();await sleep(550);assert.equal(await modal.count(),0);
   const secondContext=await make(owner,width),secondPage=await secondContext.newPage();await secondPage.goto(base+"/settings");await secondPage.getByRole("region",{name:"Referrals",exact:true}).waitFor();await sleep(550);assert.equal(await secondPage.getByRole("dialog",{name:"Refer a friend and get a month of Pro free!"}).count(),0);
   assert.equal((await serial(()=>first("select count(*)::int n from private.account_referral_prompt_state where account_id=$1 and dismissed_at is not null",[owner]))).n,1);
   await secondContext.close();await guest.close();await context.close();
   console.log(width,"Account referral copy, real synthetic signup POST opt-in and opt-out, private stats, modal copy/activation/dismissal/cross-session suppression PASS");
  }
 }else if(discussionFixture){
  const publicPath=base+"/published-projects/"+discussionPublicId;
  const publish=async(title)=>serial(async()=>{assert.equal((await actor(owner,()=>first("select public.set_project_announcement($1,null,0,'publish',$2,'Public scholarly content') data",[project.id,title]))).data,true);return first("select id from private.project_announcements where project_id=$1 and title=$2",[project.id,title]);});
  for(const width of [320,390,768,1280]){
    await serial(async()=>{await q("delete from private.project_announcements where project_id=$1",[project.id]);await q("delete from private.project_followers where project_id=$1",[project.id]);});
    const followCtx=await make(null,width),f=await followCtx.newPage();f.setDefaultTimeout(30000);await f.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
    await f.goto(publicPath);await f.getByRole("button",{name:"Follow project",exact:true}).click();await f.waitForURL(url=>url.pathname==="/register");const followNext=new URL(f.url()).searchParams.get("next");assert(followNext.startsWith("/community-intent?nonce="));assert.equal(await serial(()=>first("select count(*)::int n from private.project_followers where project_id=$1",[project.id])).then(r=>r.n),0);await followCtx.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await f.goto(base+followNext);await f.getByRole("button",{name:"Unfollow",exact:true}).waitFor();
    const post=await publish("New research update "+width);await f.reload();
    await f.getByRole("heading",{name:"New research update "+width,exact:true}).waitFor();
    const review=f.getByRole("link",{name:/1 unread update/}).filter({visible:true}).first();await review.waitFor();await review.click();
    await f.getByRole("heading",{name:"Notifications",exact:true}).waitFor();const notifications=f.getByRole("list",{name:"Notifications",exact:true});
    await notifications.getByRole("button",{name:/Project update/}).click();await f.waitForURL(url=>url.searchParams.get("discussion")===post.id);
    const section=f.locator('[data-announcement-discussion="'+post.id+'"]');await section.getByRole("region",{name:"Announcement discussion",exact:true}).waitFor();
    await section.getByRole("button",{name:"Like announcement, 0 likes",exact:true}).click();await section.getByRole("button",{name:"Unlike announcement, 1 likes",exact:true}).waitFor();
    assert(await f.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const memberCtx=await make(recipient,width),m=await memberCtx.newPage();m.setDefaultTimeout(30000);await m.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
    await m.goto(publicPath);const discussion=m.locator('[data-announcement-discussion="'+post.id+'"]');await discussion.getByRole("button",{name:/0 comments/}).click();
    await discussion.getByLabel("Write a public comment",{exact:true}).fill("Team comment שָׁלוֹם "+width);await discussion.getByRole("button",{name:"Post comment",exact:true}).click();
    await discussion.getByText("Project Contributor",{exact:true}).waitFor();await discussion.getByText("Team comment שָׁלוֹם "+width,{exact:true}).waitFor();
    await discussion.getByRole("button",{name:"Edit comment",exact:true}).click();try{await discussion.getByLabel("Edit public comment",{exact:true}).waitFor();}catch(e){console.log("EDIT DIAGNOSTIC",await discussion.innerText(),await discussion.locator("button").allTextContents());throw e;}await discussion.getByLabel("Edit public comment",{exact:true}).fill("Edited public comment λόγος "+width);await discussion.getByRole("button",{name:"Save edit",exact:true}).click();await discussion.getByText("Edited public comment λόγος "+width,{exact:true}).waitFor();
    const replyGuest=await make(null,width),rg=await replyGuest.newPage();rg.setDefaultTimeout(30000);await rg.goto(publicPath+"?discussion="+post.id);const rgd=rg.locator('[data-announcement-discussion="'+post.id+'"]');await rgd.getByRole("button",{name:/Reply to Reader/}).click();await rg.waitForURL(url=>url.pathname==="/register");const replyNext=new URL(rg.url()).searchParams.get("next");await replyGuest.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await rg.goto(base+replyNext);await rgd.getByLabel("Write a public reply",{exact:true}).waitFor();assert.equal(await rgd.getByLabel("Write a public reply",{exact:true}).inputValue(),"");await rgd.getByText("Reply to Reader",{exact:true}).waitFor();await replyGuest.close();
    await publish("Later announcement "+width);
    const ownerCtx=await make(owner,width),o=await ownerCtx.newPage();o.setDefaultTimeout(30000);await o.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
    await o.goto(base+"/review?project=review-fixture");await o.getByRole("heading",{name:"Notifications",exact:true}).waitFor();
    const event=o.getByRole("list",{name:"Notifications",exact:true}).getByRole("button",{name:/New comment/});await event.waitFor();assert.equal(await event.count(),1);await event.click();await o.waitForURL(url=>url.searchParams.get("discussion")===post.id);
    const od=o.locator('[data-announcement-discussion="'+post.id+'"]');await od.getByText("Edited public comment λόγος "+width,{exact:true}).waitFor();await od.getByText("Project Contributor",{exact:true}).waitFor();assert.equal(await od.getByRole("button",{name:"Edit comment",exact:true}).count(),0);assert(!(await od.innerText()).includes("Private team name"));
    await od.getByRole("button",{name:/Reply to Reader/}).click();await od.getByLabel("Write a public reply",{exact:true}).fill("Owner reply "+width);await od.getByRole("button",{name:"Post reply",exact:true}).click();await od.getByText("Owner reply "+width,{exact:true}).waitFor();await m.goto(base+"/review/project-updates");await m.getByRole("button",{name:/New comment/}).first().waitFor();
    if(process.env.DRASHX_DISCUSSION_SHOTS)await o.screenshot({path:process.env.DRASHX_DISCUSSION_SHOTS+"/drashx-461-"+width+".png"});
    await od.getByRole("button",{name:"Remove comment",exact:true}).click();await o.getByRole("dialog",{name:"Remove public comment?"}).getByRole("button",{name:"Remove comment",exact:true}).click();await od.getByText("No comments yet.",{exact:true}).waitFor();
    await f.goto(publicPath);const followButton=f.getByRole("button",{name:"Unfollow",exact:true});await followButton.waitFor();await followButton.click();await f.getByRole("button",{name:"Follow project",exact:true}).waitFor();await f.goto(base+"/review/project-updates");await f.getByText("No notifications yet.",{exact:true}).waitFor();
    const guest=await make(null,width),g=await guest.newPage();await g.goto(publicPath+"?discussion="+post.id+"#announcement-"+post.id);const gd=g.locator('[data-announcement-discussion="'+post.id+'"]');await gd.getByRole("region",{name:"Announcement discussion"}).waitFor();await gd.getByRole("button",{name:"Sign in to comment",exact:true}).waitFor();await gd.getByRole("button",{name:/Like announcement/}).waitFor();await gd.getByRole("button",{name:/Like announcement/}).click();await g.waitForURL(url=>url.pathname==="/register");const likeNext=new URL(g.url()).searchParams.get("next");await guest.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await g.goto(base+likeNext);await g.locator('[data-announcement-discussion="'+post.id+'"]').getByRole("button",{name:"Unlike announcement, 1 likes",exact:true}).waitFor();
    const commentGuest=await make(null,width),cg=await commentGuest.newPage();cg.setDefaultTimeout(30000);await cg.goto(publicPath+"?discussion="+post.id);const cgd=cg.locator('[data-announcement-discussion="'+post.id+'"]');await cgd.getByRole("button",{name:"Sign in to comment",exact:true}).click();await cg.waitForURL(url=>url.pathname==="/register");const commentNext=new URL(cg.url()).searchParams.get("next");await commentGuest.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await cg.goto(base+commentNext);await cgd.getByLabel("Write a public comment",{exact:true}).waitFor();assert.equal(await cgd.getByLabel("Write a public comment",{exact:true}).inputValue(),"");await cgd.getByText("No comments yet.",{exact:true}).waitFor();await commentGuest.close();
    await f.goto(base+followNext);await f.waitForURL(url=>url.searchParams.get("interaction")==="expired");await f.getByRole("button",{name:"Follow project",exact:true}).waitFor();
    await guest.close();await ownerCtx.close();await memberCtx.close();await followCtx.close();
    console.log(width,"actual guest registration intent Follow, Like, Comment, Reply (synthetic auth success), replay refusal, nested reply, inherited moderation, verified badge, notification and no-project nav, older update deep link, unfollow PASS");
  }
 }else if(managerFixture){
  const read=()=>serial(()=>actor(owner,async()=>(await first("select public.my_book_credit_manager() data")).data));
  const projectCredit=pid=>serial(()=>first("select private.printable_project_credit($1,$2) name,private.printable_project_credit_role($1,$2) role",[owner,pid]));
  const reset=async()=>{await q("delete from private.project_credit_choices where user_id=$1",[owner]);await q("delete from private.book_credit_manager_state where user_id=$1",[owner]);await q("delete from private.saved_book_credits where user_id=$1",[owner]);await q("update auth.users set raw_app_meta_data='{}'::jsonb where id=$1",[owner]);};
  for(const width of [320,390,768,1280]){
    await serial(reset);
    const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
    await p.goto(base+"/profile");await p.getByRole("link",{name:"Manage credits",exact:true}).click();await p.getByRole("heading",{name:"Manage credits",exact:true}).waitFor();
    const saved=p.getByRole("region",{name:"Saved credits",exact:true}),future=p.getByRole("region",{name:"Future projects",exact:true}),assignments=p.getByRole("region",{name:"Project assignments",exact:true});
    assert.equal(await p.getByText("No approved publication credit",{exact:true}).count(),0);
    await saved.getByRole("button",{name:"Create credit",exact:true}).click();
    await saved.getByLabel("Credit name",{exact:true}).fill("Free Writer "+width);
    await saved.getByRole("combobox",{name:"Credit role",exact:true}).fill("Research editor");await p.keyboard.press("Tab");
    await saved.getByRole("checkbox",{name:"Make default",exact:false}).check();
    const create=saved.getByRole("button",{name:"Create credit",exact:true}).last();assert(await create.isDisabled());
    await saved.getByRole("checkbox",{name:/I approve this name/}).check();await create.click();await p.waitForURL(/saved=1/);
    await future.getByText("Free Writer "+width,{exact:true}).waitFor();assert.equal((await projectCredit(project.id)).name,null);assert.equal((await projectCredit(otherProject.id)).name,null);
    assert.equal((await read()).credits.length,1);assert.equal(await saved.getByRole("button",{name:"Create credit",exact:true}).count(),0);
    assert.equal(await assignments.getByRole("combobox").count(),0);
    await serial(()=>q("update auth.users set raw_app_meta_data=$2::jsonb where id=$1",[owner,JSON.stringify({drashx_author_pro_until:"2099-01-01T00:00:00Z"})]));
    await p.reload();await saved.getByRole("button",{name:"Create credit",exact:true}).click();await saved.getByLabel("Credit name",{exact:true}).fill("Pro Pen "+width);
    await saved.getByRole("combobox",{name:"Credit role",exact:true}).fill("Translator");await p.keyboard.press("Tab");
    await saved.getByRole("checkbox",{name:/Apply to all current projects/}).check();
    await saved.getByRole("checkbox",{name:/I approve this name/}).check();await saved.getByRole("textbox",{name:"Type APPLY TO ALL",exact:true}).fill("WRONG");
    const submit=saved.getByRole("button",{name:"Create credit",exact:true}).last();await submit.click();assert.equal((await read()).credits.length,1);
    await saved.getByRole("textbox",{name:"Type APPLY TO ALL",exact:true}).fill("APPLY TO ALL");await submit.click();await p.waitForURL(/saved=1/);await assignments.getByText("Pro Pen "+width,{exact:false}).first().waitFor();
    assert.equal((await projectCredit(project.id)).name,"Pro Pen "+width);assert.equal((await projectCredit(otherProject.id)).name,"Pro Pen "+width);
    await future.getByText("Free Writer "+width,{exact:true}).waitFor();
    const picker=assignments.getByRole("combobox",{name:"Credit for Review fixture",exact:true});await picker.click();
    await p.getByRole("listbox",{name:"Credit for Review fixture",exact:true}).getByRole("option",{name:"Uncredited",exact:true}).click();
    await assignments.getByRole("button",{name:"Save credit for Review fixture",exact:true}).click();await p.waitForURL(/saved=1/);await assignments.getByText("Uncredited",{exact:true}).filter({visible:true}).first().waitFor();
    assert.equal((await projectCredit(project.id)).name,null);assert.equal((await projectCredit(otherProject.id)).name,"Pro Pen "+width);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if(process.env.DRASHX_CREDIT_MANAGER_SHOTS)await p.screenshot({path:process.env.DRASHX_CREDIT_MANAGER_SHOTS+"/drashx-credit-manager-"+width+".png",fullPage:true});
    await serial(()=>q("update auth.users set raw_app_meta_data='{}'::jsonb where id=$1",[owner]));await p.reload();
    await saved.getByText(/existing Pro credits and assignments/).waitFor();assert.equal(await assignments.getByRole("combobox").count(),0);
    assert.equal((await projectCredit(otherProject.id)).name,"Pro Pen "+width);assert.equal((await read()).credits.length,2);
    const vc=await make(viewer,width),vp=await vc.newPage();await vp.goto(base+"/profile/credits");await vp.getByRole("heading",{name:"Manage credits",exact:true}).waitFor();assert.equal(await vp.getByText("Pro Pen "+width,{exact:true}).count(),0);await vc.close();await c.close();
    console.log(width,"separate credits route, Free limit/default, Pro create + explicit apply all, per-project Uncredited, downgrade, isolation, no overflow PASS");
  }
 }else if(creditPreferencesFixture){
  await q("update auth.users set raw_app_meta_data=$2::jsonb where id=$1",[owner,JSON.stringify({drashx_author_pro_until:"2099-01-01T00:00:00Z"})]);
  await q("update public.profiles set collaboration_name='Default Author Name' where id=$1",[owner]);
  for(const [width,scheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:scheme});await p.goto(base+"/profile");
   await p.getByRole("button",{name:"About Name"}).click();await p.getByRole("note").getByText(/default name for book credits/).waitFor();await p.keyboard.press("Escape");
   await p.getByRole("link",{name:"Manage credits",exact:true}).click();await p.getByRole("heading",{name:"Manage credits",exact:true}).waitFor();
   const identity=p.getByRole("main");
   const book=p.getByRole("button",{name:"About book credits"}).locator("../..").locator("details");
   await book.locator("summary").click();await book.getByRole("combobox",{name:"Default role",exact:true}).fill("Author");
   const toggle=book.getByRole("switch",{name:"Use a custom credit name"});if(await toggle.isChecked())await toggle.uncheck();
   await book.getByRole("button",{name:"Save credit",exact:true}).click();await p.waitForURL(/creditSaved=1/);await p.goto(base+"/profile/credits");
   let saved=await serial(()=>first("select credit,default_role,use_name from private.publication_credit_settings where user_id=$1",[owner]));
   assert.equal(saved.credit,"Default Author Name");assert.equal(saved.default_role,"Author");assert.equal(saved.use_name,true);
   const projectRow=identity.getByRole("button",{name:"About Review fixture Credit Name"}).locator("../..");
   await projectRow.locator("summary").click();const projectToggle=projectRow.getByRole("switch",{name:"Separate credit name for Review fixture"});if(!await projectToggle.isChecked())await projectToggle.check();
   await projectRow.getByLabel("Review fixture Credit Name",{exact:true}).fill("Project Pen "+width);
   await projectRow.getByRole("combobox",{name:"Project credit role",exact:true}).fill("Research editor "+width);
   await projectRow.getByRole("button",{name:"Save project Credit",exact:true}).click();await p.waitForURL(/projectCreditSaved=1/);
   saved=await serial(()=>first("select credit,credit_role from private.project_credit_choices where project_id=$1 and user_id=$2",[project.id,owner]));assert.equal(saved.credit,"Project Pen "+width);assert.equal(saved.credit_role,"Research editor "+width);
   assert.equal((await serial(()=>first("select private.printable_project_credit_role($1,$2) role",[owner,otherProject.id]))).role,"Author");
   assert.equal((await serial(()=>first("select count(*)::int n from public.public_profile_drafts where published"))).n,0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log(width,scheme,"Name consent, default role, compact project switch, custom role, isolated project and no public profile PASS");
   await c.close();
  }
 }else if(commentaryMenuPublicationFixture){
  const root=base+"/projects/review-fixture/commentary/genesis/1?v=1";
  const projectState=async()=> (await serial(()=>actor(owner,()=>first("select public.my_project_publication($1) data",[project.id])))).data;
  const publishProject=async()=>{
   const state=await projectState();
   assert.equal((await serial(()=>actor(owner,()=>first("select public.set_my_project_publication_details($1,$2,$3,$4,$5::jsonb,$6::date,$7,null,true) data",[project.id,state.revision,state.current_title,state.current_about,JSON.stringify(state.current_badge),state.current_start_date,state.current_collaborator_count])))).data,true);
  };
  const makePrivate=async()=>{
   const state=await projectState();
   assert.equal((await serial(()=>actor(owner,()=>first("select public.set_my_project_publication($1,false,$2,null,null,null) data",[project.id,state.revision])))).data,true);
  };
  const workState=(id,actorId=owner)=>serial(()=>actor(actorId,async()=> (await first("select public.my_work_publication($1,'commentary',$2) data",[project.id,id])).data));
  const widths=process.env.DRASHX_COMMENTARY_MENU_WIDTH?[Number(process.env.DRASHX_COMMENTARY_MENU_WIDTH)]:[320,390,768,1280];
  assert(widths.every(w=>[320,390,768,1280].includes(w)));
  for(const width of widths){
   const ctx=await make(owner,width),p=await ctx.newPage();p.setDefaultTimeout(30000);await p.emulateMedia({colorScheme:width===320||width===1280?"dark":"light"});
   const source=await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,19,'note',$4,'Synthetic contributor commentary') returning id",[project.id,verse.id,recipient,"Contributor "+width]);
   const other=await make(recipient,width),a=await other.newPage();a.setDefaultTimeout(30000);
   const view=await make(viewer,width),v=await view.newPage();v.setDefaultTimeout(30000);
   const ensurePanel=async page=>{const panel=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel",exact:true});if(!(await panel.isVisible()))await page.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();await panel.waitFor();};
   const openReader=async page=>{await page.goto(root);await ensurePanel(page);};
   const card=(page,id)=>page.locator("#commentary-"+id);
   const ownerCard=card(p,commentary.id);
   const options=ownerCard.getByRole("button",{name:"Commentary options",exact:true});
   const dialog=page=>page.getByRole("dialog",{name:"Commentary actions",exact:true});
   const open=async(page,control)=>{if(width<768)await control.tap();else await control.press("Enter");const menu=dialog(page);await menu.waitFor();return menu;};
   const dismiss=async(page)=>{await page.keyboard.press("Escape");await dialog(page).waitFor({state:"hidden"});};
   const waitSaved=async page=>{await page.waitForURL(url=>url.searchParams.has("saved")||url.searchParams.has("error"));assert.equal(new URL(page.url()).searchParams.get("saved"),"1",(await page.locator("body").innerText()).slice(0,500));await page.getByRole("status").filter({hasText:"Publication status updated."}).waitFor();};
   const initialReads=commentaryPublicationReads;
   await openReader(p);await options.waitFor();assert.equal(commentaryPublicationReads,initialReads,"No extra work-state read on initial chapter");
   commentaryPublicationDelay=350;
   let menu=await open(p,options);
   await menu.getByText("Checking publication…",{exact:true}).waitFor();
   await menu.getByText("Checking publication…",{exact:true}).waitFor({state:"hidden"});
   commentaryPublicationDelay=0;
   assert.equal(await menu.locator("[data-commentary-publication-action]").count(),0,"Private project must not offer Publish");
   assert.equal((await menu.getByRole("button",{name:"Edit commentary",exact:true}).innerText()).trim(),"Edit");
   const del=menu.getByRole("button",{name:"Delete commentary",exact:true});assert.equal((await del.innerText()).trim(),"Delete");assert(await del.evaluate(el=>el.parentElement.classList.contains("border-t")));
   await dismiss(p);assert.equal(commentaryPublicationReads,initialReads+1);
   await p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Commentary options");
   assert(["none","withdrawn"].includes((await workState(commentary.id)).state));
   await publishProject();
   await p.reload();await ensurePanel(p);await options.waitFor();
   const beforeForeign=commentaryPublicationReads;
   const foreign=card(p,source.id).getByRole("button",{name:"Commentary options",exact:true});
   menu=await open(p,foreign);assert.equal(await menu.locator("[data-commentary-publication-action]").count(),0,"Owner cannot submit someone else's unrequested text");await dismiss(p);
   assert.equal(commentaryPublicationReads,beforeForeign,"No arbitrary author work lookup");
   if(width===1280){
    commentaryPublicationDelay=700;const reads=commentaryPublicationReads;
    await open(p,options);await dialog(p).getByText("Checking publication…",{exact:true}).waitFor();await dismiss(p);
    await p.waitForTimeout(750);assert.equal(await dialog(p).count(),0);
    assert.equal(commentaryPublicationReads,reads+1);commentaryPublicationDelay=0;
   }
   commentaryPublicationFailure=true;
   menu=await open(p,options);await menu.getByText(/Couldn’t check publication/).waitFor();
   assert.equal(await menu.locator("[data-commentary-publication-action]").count(),0);await dismiss(p);
   menu=await open(p,options);const publish=menu.getByRole("link",{name:"Publish",exact:true});await publish.waitFor();
   assert.equal(await menu.getByRole("link",{name:"Share commentary",exact:true}).count(),1,"Sharing remains separate");
   const beforePublish=await workState(commentary.id);assert(["none","withdrawn"].includes(beforePublish.state));
   await publish.click();await p.getByRole("heading",{name:"Review publication"}).waitFor();
   assert.equal((await workState(commentary.id)).revision,beforePublish.revision,"Menu navigation does not write");
   const consent=p.getByRole("checkbox",{name:/I consent to publishing/});assert.equal(await consent.isChecked(),false);
   await consent.check();await p.getByRole("button",{name:"Publish reviewed copy",exact:true}).click();await waitSaved(p);
   const published=await workState(commentary.id);assert.equal(published.state,"published");
   // An authorized viewer can share the public copy, but cannot publish,
   // review private state, edit or delete the source commentary.
   await openReader(v);const viewOptions=card(v,commentary.id).getByRole("button",{name:"Commentary options",exact:true});await viewOptions.waitFor();const viewReads=commentaryPublicationReads;
   const viewerMenu=await open(v,viewOptions);await viewerMenu.getByRole("button",{name:"Share commentary",exact:true}).waitFor();
   assert.equal(await viewerMenu.locator("[data-commentary-publication-action]").count(),0);assert.equal(await viewerMenu.getByRole("button",{name:"Edit commentary"}).count(),0);assert.equal(await viewerMenu.getByRole("button",{name:"Delete commentary"}).count(),0);
   await dismiss(v);assert.equal(commentaryPublicationReads,viewReads);
   await openReader(p);await options.waitFor();menu=await open(p,options);
   await menu.getByRole("link",{name:"Unpublish",exact:true}).click();await p.getByRole("heading",{name:"Review publication"}).waitFor();
   assert.equal((await workState(commentary.id)).state,"published");
   await p.getByRole("button",{name:"Unpublish",exact:true}).click();await waitSaved(p);assert.equal((await workState(commentary.id)).state,"withdrawn");
   // A collaborating source author requests owner consent; the owner may
   // review and approve that exact pending snapshot, not publish on their behalf.
   await openReader(a);const authorOptions=card(a,source.id).getByRole("button",{name:"Commentary options",exact:true});await authorOptions.waitFor();
   const authorMenu=await open(a,authorOptions);await authorMenu.getByRole("link",{name:"Publish",exact:true}).click();await a.getByRole("heading",{name:"Review publication"}).waitFor();
   await a.getByRole("checkbox",{name:/I consent to publishing/}).check();await a.getByRole("button",{name:"Request owner approval",exact:true}).click();await waitSaved(a);
   assert.equal((await workState(source.id,recipient)).state,"pending");
   await openReader(p);await foreign.waitFor();menu=await open(p,foreign);await menu.getByRole("link",{name:"Review publication",exact:true}).click();await p.getByRole("heading",{name:"Review publication"}).waitFor();
   await p.getByRole("checkbox",{name:/I approve this exact public copy/}).check();await p.getByRole("button",{name:"Approve publication",exact:true}).click();await waitSaved(p);
   assert.equal((await workState(source.id)).state,"published");
   await makePrivate();
   if(width===1280)await q("update private.work_publication_controls set enabled=false");
   // A saved published copy can still be explicitly withdrawn while its
   // project is private; no new publication is offered for the other note.
   await openReader(p);await foreign.waitFor();menu=await open(p,foreign);await menu.getByRole("link",{name:"Unpublish",exact:true}).click();
   await p.getByRole("heading",{name:"Review publication"}).waitFor();await p.getByRole("button",{name:"Unpublish",exact:true}).click();await waitSaved(p);
   assert.equal((await workState(source.id)).state,"withdrawn");
   if(width===1280)await q("update private.work_publication_controls set enabled=true");
   await openReader(p);await options.waitFor();menu=await open(p,options);
   await menu.getByText("Checking publication…",{exact:true}).waitFor({state:"hidden"});await p.waitForTimeout(300);
   assert.equal(await menu.locator("[data-commentary-publication-action]").count(),0);
   await dismiss(p);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await ctx.close();await other.close();await view.close();
   await q("delete from public.commentaries where id=$1 and project_id=$2",[source.id,project.id]);
   console.log(width,"Commentary Edit/Publish/Unpublish/Delete, lazy eligibility, private/public, owner/author/viewer, existing review consent and no automatic publication PASS");
  }
 }else if(portfolioFixture){
  const privacyVersion=(await first("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1")).version;
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict(version) do nothing",[privacyVersion]);
  const handle=(await serial(()=>actor(owner,()=>first("select public.my_username_status() data")))).data.handle;
  await serial(()=>actor(owner,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version) values($1,$2,'Portfolio fixture author',true,now(),$3)",[owner,handle,privacyVersion])));
  const publicState=(await serial(()=>actor(owner,()=>first("select public.my_project_publication($1) data",[project.id])))).data;
  assert.equal((await serial(()=>actor(owner,()=>first("select public.set_my_project_publication_details($1,$2,$3,$4,$5::jsonb,$6::date,$7,null,true) data",[project.id,publicState.revision,publicState.current_title,publicState.current_about,JSON.stringify(publicState.current_badge),publicState.current_start_date,publicState.current_collaborator_count])))).data,true);
  const article=await serial(()=>actor(owner,()=>first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Portfolio article','Public article body') returning id",[project.id])));
  const publish=async(kind,id)=>{const state=(await serial(()=>actor(owner,()=>first("select public.my_work_publication($1,$2,$3) data",[project.id,kind,id])))).data;const result=(await serial(()=>actor(owner,()=>first("select public.submit_work_publication($1,$2,$3,0,$4,'Public Pen') data",[project.id,kind,id,state.source_hash])))).data;assert(result);return result;};
  const commentId=await publish("commentary",commentary.id),articleId=await publish("article",article.id);
  const privateNote=await q("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,19,'note','PRIVATE ONLY NOTE','Private body') returning id",[project.id,verse.id,owner]);
  const linkState=(await serial(()=>actor(owner,()=>first("select public.my_link_share($1,'commentary',$2) data",[project.id,privateNote[0].id])))).data;
  const unlisted=(await serial(()=>actor(owner,()=>first("select public.submit_link_share($1,'commentary',$2,0,$3,null,null,null,true) data",[project.id,privateNote[0].id,linkState.source_hash])))).data;assert(unlisted);
  // #271: likes on these works. The whole flow, from both sides.
  if(process.env.DRASHX_WORK_LIKES_ONLY==="1"){
   const like=p=>p.getByRole("button",{name:/^Like/}),saved=()=>serial(()=>first("select count(*)::int n from private.work_likes where work_id=$1",[articleId]));
   {const c=await make(viewer,390),p=await c.newPage();await p.goto(base+"/published-works/"+articleId);await p.getByRole("button",{name:"Share article"}).waitFor();await p.waitForTimeout(800);assert.equal(await like(p).count(),0,"off: no heart");await p.close();await c.close();}
   await serial(()=>q("update private.work_like_controls set enabled=true"));
   for(const [width,colorScheme] of [[320,"dark"],[390,"light"],[768,"light"],[1280,"dark"]]){
    await serial(()=>q("delete from private.work_like_preferences"));
    const c=await make(owner,width),p=await c.newPage(),r=await make(viewer,width),v=await r.newPage(),guest=await make(null,width),g=await guest.newPage();
    for(const page of [p,v,g]){page.setDefaultTimeout(20000);await page.emulateMedia({colorScheme});}
    await v.goto(base+"/published-works/"+articleId);await like(v).waitFor();assert.equal(await like(v).getAttribute("aria-label"),"Like");assert.equal(await like(v).getAttribute("aria-pressed"),"false");
    const box=await like(v).boundingBox();assert(box.width>=44&&box.height>=44);await v.waitForTimeout(600);await like(v).focus();await v.keyboard.press("Enter");await like(v).and(v.locator('[aria-pressed="true"]')).waitFor();
    for(let i=0;i<40&&(await saved()).n!==1;i++)await v.waitForTimeout(100);assert.equal((await saved()).n,1);assert(await like(v).evaluate(el=>el===document.activeElement));
    await p.goto(base+"/published-works/"+articleId);await p.getByText("1 like",{exact:true}).waitFor();assert.equal(await like(p).count(),0,"no heart on your own work");
    await g.goto(base+"/published-works/"+articleId);assert.match(await g.getByRole("link",{name:"Sign in to like",exact:true}).getAttribute("href"),/^\/login\?next=%2Fpublished-works%2F/);
    await p.goto(base+"/profile/publications");const panel=p.getByRole("region",{name:"Likes",exact:true});await panel.waitFor();await p.waitForTimeout(600);
    for(const [name,key] of [["Show likes on works under my name","show_on_works"],["Show total on my profile","show_on_profile"]]){await panel.getByRole("switch",{name}).click();for(let i=0;i<40&&!(await serial(()=>first(`select ${key} shown from private.work_like_preferences where user_id=$1`,[owner])))?.shown;i++)await p.waitForTimeout(100);}
    if(process.env.DRASHX_SHOTS)await panel.screenshot({path:`${process.env.DRASHX_SHOTS}/likes-settings-${width}.png`});
    await p.reload();await panel.waitFor();for(const name of ["Show likes on works under my name","Show total on my profile"])assert(await panel.getByRole("switch",{name}).isChecked());
    await g.reload();await g.getByRole("link",{name:"Sign in to like, 1 like",exact:true}).waitFor();await g.goto(base+"/people/"+handle);await g.getByText("Like",{exact:true}).waitFor();
    assert(!(await g.content()).includes(viewer),"nobody learns who liked it");
    await v.reload();await like(v).waitFor();await v.waitForTimeout(500);assert.equal(await like(v).getAttribute("aria-label"),"Like, 1 like");assert(await v.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.DRASHX_SHOTS){await like(v).scrollIntoViewIfNeeded();await v.screenshot({path:`${process.env.DRASHX_SHOTS}/likes-${width}.png`});}
    await like(v).click();await v.getByRole("button",{name:"Like, 0 likes",exact:true}).waitFor();for(let i=0;i<40&&(await saved()).n!==0;i++)await v.waitForTimeout(100);assert.equal((await saved()).n,0);
    // The day's limit and a failed save both put the heart back as it was.
    await serial(()=>q("update private.work_like_days set used=30"));await like(v).click();await v.getByText("You can like 30 works a day.").waitFor();assert.equal(await like(v).getAttribute("aria-pressed"),"false");
    await r.setOffline(true);await like(v).click();await v.getByText("Like not saved. Try again.").waitFor();assert.equal(await like(v).getAttribute("aria-pressed"),"false");await r.setOffline(false);
    await serial(()=>q("update private.work_like_days set used=0"));
    await c.close();await r.close();await guest.close();console.log(width,colorScheme,"likes: reader, author, signed out, switches, limit, offline PASS");
   }
  }else for(const width of (process.env.DRASHX_PORTFOLIO_WIDTH?[Number(process.env.DRASHX_PORTFOLIO_WIDTH)]:[320,390,1280])){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);
   const guest=await make(null,width),g=await guest.newPage();g.setDefaultTimeout(20000);
   if(width===390){await p.goto(base+"/profile");await p.getByRole("link",{name:"Published works",exact:true}).click();}else await p.goto(base+"/profile/publications");
      const panel=p.getByRole("region",{name:"Portfolio settings",exact:true});await panel.waitFor();
   const picker=panel.getByRole("group",{name:"Select up to 50 works",exact:true});
   await picker.getByRole("checkbox",{name:/Portfolio article/}).check();
   await picker.getByRole("checkbox",{name:/Fixture commentary/}).check();
   assert.equal(await picker.getByRole("checkbox",{name:/PRIVATE ONLY NOTE/}).count(),0);
   await panel.getByRole("switch",{name:"Show selected published works",exact:true}).check();
   await panel.getByRole("checkbox",{name:/I approve displaying/}).check();
   await panel.getByRole("button",{name:"Save portfolio",exact:true}).click();await p.waitForURL(/portfolioSaved=1/);
   const current=(await serial(()=>actor(null,()=>first("select public.read_public_profile_portfolio($1) data",[handle])))).data;
   assert.deepEqual(current.works.map(w=>w.id),[articleId,commentId]);assert.equal(current.commentary,null);assert.equal(current.projects,null);assert.equal(current.articles,null);assert.equal(current.translated_verses,null);
   await g.goto(base+"/people/"+handle);
   const portfolio=g.getByRole("region",{name:"Published works",exact:true});await portfolio.waitFor();
   assert.deepEqual(await portfolio.getByRole("link").evaluateAll(nodes=>nodes.map(n=>n.getAttribute("href"))),["/published-works/"+articleId,"/published-works/"+commentId]);
   assert(!(await g.content()).includes("PRIVATE ONLY NOTE"));assert(!JSON.stringify(current).includes(unlisted));
   // Counts are chosen with the profile's own Save, beside unrelated edits, and leave the chosen works alone.
   assert.equal(await g.getByRole("region",{name:"Contributions",exact:true}).count(),0);
   await p.goto(base+"/profile");await p.locator("summary").filter({hasText:"Privacy"}).click();
   const counts=p.getByRole("group",{name:"Public counts",exact:true});for(const name of ["Commentary","Articles","Projects"])assert(!await counts.getByRole("switch",{name,exact:true}).isChecked());
   await counts.getByRole("switch",{name:"Commentary",exact:true}).check();await p.locator("#profile-preview").getByRole("region",{name:"Contributions",exact:true}).getByText("1",{exact:true}).waitFor();
   await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
   const counted=(await serial(()=>actor(null,()=>first("select public.read_public_profile_portfolio($1) data",[handle])))).data;
   assert.deepEqual(counted.works.map(w=>w.id),[articleId,commentId]);assert.equal(counted.commentary,1);assert.equal(counted.articles,null);assert.equal(counted.projects,null);
   await g.reload();await g.getByRole("region",{name:"Contributions",exact:true}).getByText("1",{exact:true}).waitFor();assert.equal(await g.getByRole("region",{name:"Projects",exact:true}).count(),0);
   // One count hidden and another shown in the same save. An older tab changes nothing. A profile refused later keeps the count hidden and never shows the new one.
   const shownCounts=()=>serial(()=>first("select show_commentary_count commentary,show_article_count articles,show_project_count projects from private.profile_portfolios where user_id=$1",[owner]));
   const saveProfile=p.getByRole("button",{name:"Save changes",exact:true}),bio=p.getByLabel("Bio",{exact:true}),username=p.getByRole("textbox",{name:"Username",exact:true});
   const swap=async(hide,show)=>{await p.goto(base+"/profile");await p.locator("summary").filter({hasText:"Privacy"}).click();await counts.getByRole("switch",{name:hide,exact:true}).uncheck();await counts.getByRole("switch",{name:show,exact:true}).check();await bio.fill("Mixed edit "+width+hide);};
   await swap("Commentary","Articles");await serial(()=>q("update public.public_profile_drafts set status='Elsewhere '||clock_timestamp() where user_id=$1",[owner]));await saveProfile.click();await p.getByRole("alert").filter({hasText:"Your profile changed elsewhere"}).waitFor();
   assert.deepEqual(await shownCounts(),{commentary:true,articles:false,projects:false},"an older tab changed the counts");assert.equal(await bio.inputValue(),"Mixed edit "+width+"Commentary");assert(await counts.getByRole("switch",{name:"Articles",exact:true}).isChecked());
   await swap("Commentary","Articles");const ownHandle=await username.inputValue();await username.fill("admin");await saveProfile.click();await p.getByRole("alert").filter({hasText:"Choose a valid URL-safe username"}).waitFor();
   assert.deepEqual(await shownCounts(),{commentary:false,articles:false,projects:false},"a refused username showed a count");assert.equal(await bio.inputValue(),"Mixed edit "+width+"Commentary");
   // Corrected in the same editor: everything is saved, and only now does the new count show.
   await username.fill(ownHandle);await saveProfile.click();await p.waitForURL(u=>u.pathname==="/people/"+handle);assert.deepEqual(await shownCounts(),{commentary:false,articles:true,projects:false});
   assert.equal((await serial(()=>first("select bio from public.public_profile_drafts where user_id=$1",[owner]))).bio,"Mixed edit "+width+"Commentary");
   await swap("Articles","Commentary");await saveProfile.click();await p.waitForURL(u=>u.pathname==="/people/"+handle);assert.deepEqual(await shownCounts(),{commentary:true,articles:false,projects:false});
   await p.goto(base+"/profile/publications");await panel.waitFor();
   if(width===1280){
     const outside=await make(viewer,width),outsidePage=await outside.newPage();await outsidePage.goto(base+"/profile/publications");await outsidePage.getByRole("region",{name:"Portfolio settings",exact:true}).waitFor();assert.equal(await outsidePage.getByText("Portfolio article",{exact:true}).count(),0);assert.equal(await outsidePage.getByText("Fixture commentary",{exact:true}).count(),0);await outside.close();
     assert.equal((await serial(()=>actor(owner,()=>first("select public.withdraw_work_publication($1,1) data",[commentId])))).data,true);
     await g.reload();await portfolio.getByRole("link",{name:/Portfolio article/}).waitFor();assert.equal(await portfolio.getByRole("link",{name:/Fixture commentary/}).count(),0);
     const changed=(await serial(()=>actor(null,()=>first("select public.read_public_profile_portfolio($1) data",[handle])))).data;assert.equal(changed.commentary,0);
   }
   if(width===390){
     await serial(()=>q("update private.profile_portfolio_controls set enabled=false"));
     await g.reload();await g.getByRole("heading",{name:"Portfolio fixture author",exact:true}).waitFor();await portfolio.waitFor({state:"hidden"});
     await p.reload();await panel.getByText(/Public portfolio settings are temporarily unavailable/).waitFor();
   }
   const hidePortfolio=panel.getByRole("button",{name:"Hide works and counts",exact:true});await hidePortfolio.click();await hidePortfolio.waitFor({state:"hidden"});
   let stillActive=true;for(let attempt=0;attempt<40&&stillActive;attempt++){stillActive=(await serial(()=>first("select show_works or show_project_count or show_commentary_count or show_article_count active from private.profile_portfolios where user_id=$1",[owner]))).active;if(stillActive)await sleep(100);}
   if(stillActive)console.log("Hide action did not finish",p.url(),(await p.locator("body").innerText()).slice(-900));
   assert.equal(stillActive,false);
   if(width===390)await serial(()=>q("update private.profile_portfolio_controls set enabled=true"));
   await g.reload();await g.getByRole("heading",{name:"Portfolio fixture author",exact:true}).waitFor();await portfolio.waitFor({state:"hidden"});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await c.close();await guest.close();console.log(width,"owner-only portfolio picks, selection order, public index isolation, counts, refused mixed count changes and withdrawal PASS");
  }
 }else if(originalSourceProjectFixture){
  const before=await serial(()=>first("select original_text from public.verses where id=$1",[verse.id]));
  const commentaryBefore=await serial(()=>first("select body from public.commentaries where id=$1",[commentary.id]));
  for(const width of [390,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);
   const firstPath="/projects/review-fixture/commentary/genesis/1",otherPath="/projects/unshared-fixture/commentary/genesis/1";
   const open=async()=>{const menu=p.getByRole("button",{name:"Page options",exact:true});if(await menu.isVisible())await menu.click();await p.getByRole("button",{name:"Reader options",exact:true}).click();const pane=p.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();return pane;};
   await p.goto(base+firstPath);const original=p.locator('[id="Gen.1.1"] button[data-word-study]').first();await original.waitFor();
   const pane=await open(),selector=pane.getByRole("combobox",{name:"Original source edition"});await selector.click();await pane.getByRole("listbox",{name:"Original source edition"}).getByRole("option",{name:"QA Hebrew source · Fixture 1"}).click();await p.keyboard.press("Escape");await pane.waitFor({state:"hidden"});const alt=p.locator('[id="Gen.1.1"] [data-original-source="qa-original-hebrew"]:visible').first();await alt.waitFor();assert.equal(await original.count(),0);
   await p.goto(base+otherPath);await original.waitFor();assert.equal(await alt.count(),0);
   await p.goto(base+"/read/genesis/1");await original.waitFor();assert.equal(await alt.count(),0);
   await p.goto(base+firstPath);await alt.waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(await serial(()=>first("select original_text from public.verses where id=$1",[verse.id])),before);
   assert.deepEqual(await serial(()=>first("select body from public.commentaries where id=$1",[commentary.id])),commentaryBefore);
   await c.close();console.log(width,"private project original-view preference scoped, canonical text and commentary unchanged PASS");
  }
 }else if(scriptureSearchProjectFixture){
  await q("insert into public.project_verse_numbering(project_id,numbering) values($1,'english')",[project.id]);
  const body={q:"how many are mine adversaries",type:"verse",scripture:{corpus:"tanakh",book:"psalms",page:1}};
  for(const [id,slug,status] of [[owner,"review-fixture",200],[viewer,"review-fixture",200],[viewer,"unshared-fixture",403],[null,"review-fixture",403],[null,undefined,200]]){
   const c=await make(id,390);const response=await c.request.post(base+"/api/search",{data:{...body,project:slug}});assert.equal(response.status(),status);
   const result=await response.json();if(status===403)assert.deepEqual(result.results,[]);else{
    assert.equal(result.total,1);const match=result.results[0];assert.equal(match.verse,2);assert.equal(match.chapter,3);assert.equal(match.displayReference,slug?"3:1":"3:2");assert.equal(match.href,slug?`/projects/${slug}/commentary/psalms/3?v=2#verse-number-2`:"/read/psalms/3?v=2");assert(!JSON.stringify(result).includes("A private commentary"));
   }await c.close();
  }
  await serial(()=>q("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,viewer]));
  const revoked=await make(viewer,390);const denied=await revoked.request.post(base+"/api/search",{data:{...body,project:"review-fixture"}});assert.equal(denied.status(),403);await revoked.close();console.log("Actual RLS membership, revoked viewer, public/project versification and canonical verse identity PASS");
 }else if(interlinearProjectFixture){
  const text=JSON.parse(await readFile("data/texts/tanakh/genesis.json","utf8")).verses.find(v=>v.osisId==="Gen.1.1").original;
  await serial(()=>q("update public.verses set original_text=$1 where id=$2",[text,verse.id]));
  for(const width of [390,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);
   let requests=0;
   await p.route("**/api/read/tokens/*",async route=>{requests++;const id=decodeURIComponent(new URL(route.request().url()).pathname.split("/").at(-1));const tokens=id==="Gen.1.1"?text.trim().split(/\s+/u).map((surface,position)=>({position,surface,lemma:null,root:null,prefixes:null,suffixes:null,partOfSpeech:null,gender:null,number:null,person:null,tenseOrStem:null,gloss:"Fixture project gloss",lexiconId:null,morphCode:null})):[];await route.fulfill({json:{tokens}});});
   const firstPath="/projects/review-fixture/commentary/genesis/1",otherPath="/projects/unshared-fixture/commentary/genesis/1";
   const open=async()=>{const menu=p.getByRole("button",{name:"Page options",exact:true});if(await menu.isVisible())await menu.click();await p.getByRole("button",{name:"Reader options",exact:true}).click();const pane=p.getByRole("dialog",{name:"Reader options",exact:true});await pane.waitFor();return pane;};
   await p.goto(base+firstPath);const word=p.locator('[id="Gen.1.1"] button[data-word-study]').first();await word.waitFor();assert.equal(requests,0);
   let opts=await open();const toggle=opts.getByRole("switch",{name:"Interlinear glosses",exact:true});assert.equal(await toggle.getAttribute("aria-checked"),"false");await toggle.click();await p.keyboard.press("Escape");await opts.waitFor({state:"hidden"});await p.locator('[id="Gen.1.1"] [data-interlinear-gloss]').first().waitFor();
   await p.goto(base+otherPath);await p.locator('[id="Gen.1.1"] button[data-word-study]').first().waitFor();opts=await open();assert.equal(await opts.getByRole("switch",{name:"Interlinear glosses",exact:true}).getAttribute("aria-checked"),"false");await p.keyboard.press("Escape");assert.equal(await p.locator('[id="Gen.1.1"] [data-interlinear-gloss]').count(),0);
   await p.goto(base+"/read/genesis/1");await p.locator('[id="Gen.1.1"] button[data-word-study]').first().waitFor();opts=await open();assert.equal(await opts.getByRole("switch",{name:"Interlinear glosses",exact:true}).getAttribute("aria-checked"),"false");await p.keyboard.press("Escape");
   await p.goto(base+firstPath);await p.locator('[id="Gen.1.1"] [data-interlinear-gloss]').first().waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();console.log(width,"private project/book opt-in, other project/public isolation and persisted original word alignment PASS");
  }
 }else if(sectionDraftFixture){
  const route=(slug="review-fixture",segment="first")=>base+"/projects/"+slug+"/sections/qa-arabic-work/"+segment;
  const prefix="drashx:section-translation-draft:v1:";
  const region=p=>p.getByRole("region",{name:"Project translations",exact:true});
  const add=p=>region(p).getByRole("button",{name:"Add translation",exact:true});
  const edit=(p,label)=>region(p).getByRole("button",{name:"Edit "+label+" translation",exact:true});
  const body=p=>region(p).getByRole("textbox",{name:"Translation",exact:true});
  const language=p=>region(p).getByLabel("Translation language (BCP 47)",{exact:true});
  const save=p=>region(p).getByRole("button",{name:"Save translation",exact:true});
  const recover=p=>region(p).getByRole("button",{name:"Recover draft",exact:true});
  const review=p=>region(p).getByRole("button",{name:"Review draft text",exact:true});
  const values=p=>p.evaluate(prefix=>Object.keys(sessionStorage).filter(k=>k.startsWith(prefix)),prefix);
  const persisted=tag=>serial(()=>first("select body,revision from private.project_section_translations where project_id=$1 and section_id=$2 and language_code=$3",[project.id,arabicFirst.id,tag]));
  const navigate=async(p,url)=>{await p.goto(url);await region(p).waitFor();};
  for(const [width,tag,label] of [[390,"en","English"],[1280,"grc","Ancient Greek"]]){
   const ctx=await make(owner,width),p=await ctx.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390?"light":"dark"});
   p.on("dialog",async d=>{if(d.type()==="beforeunload")await d.accept();else await d.dismiss();});
   await navigate(p,route());await add(p).click();try{await language(p).waitFor({timeout:8000});}catch(error){console.log("Section input diagnostic",await region(p).innerText(),await region(p).locator("input").evaluateAll(rows=>rows.map(e=>({outer:e.outerHTML}))));throw error;}await language(p).fill(tag);const text="Private translation • Ελληνικά · שָׁלוֹם "+width;await body(p).fill(text);
   await navigate(p,route());await add(p).click();await recover(p).waitFor();assert(await save(p).isDisabled());await recover(p).click();assert.equal(await language(p).inputValue(),tag);assert.equal(await body(p).inputValue(),text);
   await navigate(p,route("unshared-fixture"));await add(p).click();assert.equal(await recover(p).count(),0);
   await navigate(p,route("review-fixture","second"));await add(p).click();assert.equal(await recover(p).count(),0);
   await navigate(p,route());await add(p).click();await recover(p).waitFor();await recover(p).click();assert.equal(await persisted(tag),undefined);await save(p).click();try{await edit(p,label).waitFor({timeout:10000});}catch(error){console.log("Section save diagnostic",width,tag,await region(p).innerText(),await persisted(tag),await region(p).getByRole("button").evaluateAll(rows=>rows.map(e=>[e.getAttribute("aria-label"),e.textContent])));throw error;}
   const saved=await persisted(tag);assert.equal(saved.body,text);assert.equal(saved.revision,1);assert.equal((await values(p)).length,0);
   await edit(p,label).click();await body(p).fill("Older draft "+width);await p.waitForFunction(prefix=>Object.keys(sessionStorage).some(k=>k.startsWith(prefix)&&sessionStorage.getItem(k)?.includes("Older draft")),prefix);
   await serial(()=>actor(recipient,()=>q("select public.save_project_section_translation($1,$2,$3,$4,$5)",[project.id,arabicFirst.id,tag,"Other contributor "+width,saved.revision])));
   await save(p).click();await region(p).getByText(/Another editor updated this translation/).waitFor();assert.equal((await persisted(tag)).body,"Other contributor "+width);
   await navigate(p,route());await edit(p,label).click();await review(p).waitFor();assert.equal(await recover(p).count(),0);assert(await save(p).isDisabled());await review(p).click();assert((await region(p).getByRole("textbox",{name:"Recovered draft text",exact:true}).inputValue()).includes("Older draft"));
   await ctx.addCookies([{name:"sb-127-auth-token",value:session(recipient),url:base}]);await navigate(p,route());await edit(p,label).click();assert.equal(await review(p).count(),0);
   await ctx.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await navigate(p,route());await edit(p,label).click();await review(p).waitFor();
   const viewerCtx=await make(viewer,width),vp=await viewerCtx.newPage();await navigate(vp,route());assert.equal(await add(vp).count(),0);assert.equal(await edit(vp,label).count(),0);await viewerCtx.close();
   await region(p).getByRole("button",{name:"Discard draft",exact:true}).click();assert.equal((await values(p)).length,0);assert.equal(await body(p).inputValue(),"Other contributor "+width);
   await body(p).fill("Discard me");await region(p).getByRole("button",{name:"Cancel",exact:true}).click();const confirm=p.getByRole("dialog",{name:"Discard this translation draft?",exact:true});await confirm.waitFor();await confirm.getByRole("button",{name:"Cancel",exact:true}).click();assert.equal(await body(p).inputValue(),"Discard me");await region(p).getByRole("button",{name:"Cancel",exact:true}).click();await confirm.getByRole("button",{name:"Discard draft",exact:true}).click();await body(p).waitFor({state:"hidden"});assert.equal((await values(p)).length,0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));console.log(width,"section translation new/existing draft Unicode, isolation, concurrent stale save and discard PASS");
   if(width===1280){
    // Another contributor creates the same new language before recovery.
    await add(p).click();await language(p).fill("es");await body(p).fill("Pending new Spanish");await p.waitForFunction(prefix=>Object.keys(sessionStorage).some(k=>k.startsWith(prefix)),prefix);
    await serial(()=>actor(recipient,()=>q("select public.save_project_section_translation($1,$2,'es','Existing Spanish',0)",[project.id,arabicFirst.id])));
    await navigate(p,route());await add(p).click();await review(p).waitFor();assert.equal(await recover(p).count(),0);assert(await save(p).isDisabled());await region(p).getByRole("button",{name:"Discard draft",exact:true}).click();
    await body(p).fill("Signout clears section draft");await p.waitForFunction(prefix=>Object.keys(sessionStorage).some(k=>k.startsWith(prefix)),prefix);
    await p.goto(base+"/settings");await p.getByRole("button",{name:"Log out",exact:true}).click();await p.waitForURL(url=>url.pathname==="/");assert.equal((await values(p)).length,0);
   }
   await ctx.close();
  }
  const quota=await make(owner,390);await quota.addInitScript(prefix=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(String(key).startsWith(prefix))throw new DOMException("fixture quota","QuotaExceededError");return set.call(this,key,value);};},prefix);
  const qp=await quota.newPage();qp.setDefaultTimeout(25000);await navigate(qp,route());await edit(qp,"English").click();await body(qp).fill("Quota keeps explicit save available");await region(qp).getByText(/latest draft could not be stored/).waitFor();await save(qp).click();await edit(qp,"English").waitFor();assert.equal((await persisted("en")).body,"Quota keeps explicit save available");await quota.close();console.log("Section draft new-language collision, signout and unavailable storage PASS");
  const lost=await make(owner,390),lp=await lost.newPage();lp.setDefaultTimeout(25000);lp.on("dialog",async d=>{if(d.type()==="beforeunload")await d.accept();else await d.dismiss();});
  await navigate(lp,route());await edit(lp,"English").click();await body(lp).fill("Saved section response lost · λόγος");
  let intercepted=false;const matcher=url=>url.pathname.endsWith("/sections/qa-arabic-work/first");await lp.route(matcher,async request=>{if(!intercepted&&request.request().method()==="POST"&&request.request().headers()["next-action"]){intercepted=true;await request.fetch();await request.abort("failed");}else await request.continue();});
  await save(lp).click();await region(lp).getByText(/Could not save your translation/).waitFor();assert(intercepted);const committed=await persisted("en");assert.equal(committed.body,"Saved section response lost · λόγος");
  await lp.unroute(matcher);await navigate(lp,route());await edit(lp,"English").click();await review(lp).waitFor();assert.equal(await recover(lp).count(),0);assert.deepEqual(await persisted("en"),committed);await region(lp).getByRole("button",{name:"Discard draft",exact:true}).click();assert.equal((await values(lp)).length,0);await lost.close();console.log("Section translation lost response preserves a stale read-only draft PASS");
 }else if(sectionLanguageFixture||sectionLanguageLegacyFixture){
  if(process.env.DRASHX_SECTION_PRIVATE_ONLY!=="1")for(const [width,scheme] of sectionLanguageLegacyFixture?[[390,"light"]]:[[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
    const ctx=await make(null,width),page=await ctx.newPage();page.setDefaultTimeout(20000);await page.emulateMedia({colorScheme:scheme});
    await page.goto(base+"/read/sections");
    const arabicLink=page.getByRole("link",{name:/Arabic original/});await arabicLink.waitFor();
    if(!sectionLanguageLegacyFixture){await arabicLink.getByText("AR",{exact:true}).waitFor();await page.getByRole("link",{name:/Greek partial/}).getByText("English partial",{exact:true}).waitFor();}
    await arabicLink.click();
    if(!sectionLanguageLegacyFixture)await page.getByText(/Arabic · No English translation available/).waitFor();
    await page.getByRole("link",{name:"First Arabic passage"}).click();
    const passage=page.locator('article[aria-label="Section text"] section[lang="ar"][dir="rtl"]');await passage.getByText("العربية اختبار",{exact:true}).waitFor();
    assert.equal(await page.locator('article[aria-label="Section text"] section').count(),1);
    if(!sectionLanguageLegacyFixture){
      const search=page.getByRole("search",{name:"DrashX search"}).getByRole("combobox",{name:"Search DrashX"});await search.fill("العربية");
      const hit=page.getByRole("option").filter({hasText:"Arabic original · First Arabic passage"});await hit.waitFor();await hit.click();await page.waitForURL(/qa-arabic-work\/first/);
      await page.getByRole("link",{name:"Start a translation project"}).waitFor();
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    console.log(width+"px "+scheme+": original-only Arabic/RTL, partial-English badge, exact section path/search PASS");
    await ctx.close();
  }
  if(!sectionLanguageLegacyFixture&&process.env.DRASHX_SECTION_PUBLIC_ONLY!=="1"){
    const ctx=await make(owner,390),page=await ctx.newPage();page.setDefaultTimeout(25000);
    await page.goto(base+"/read/sections/qa-arabic-work/first");
    await page.getByRole("link",{name:"Start a translation project"}).click();
    await page.getByText(/Starting source: Arabic original · First Arabic passage/).waitFor();
    await page.getByLabel("Project name",{exact:true}).fill("Original translation fixture");
    await page.getByRole("button",{name:"Create project",exact:true}).click();
    await page.waitForURL(/projects\/original-translation-fixture\/sections\/qa-arabic-work\/first/);
    const originalText=page.locator('[data-section-text-role="original"]:visible');
    await originalText.waitFor();
    const beforeSize=await originalText.evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    await page.getByRole("button",{name:"Reader options",exact:true}).click();
    const sectionOptions=page.getByRole("dialog",{name:"Reader options",exact:true});
    assert.equal(await sectionOptions.getByRole("slider",{name:"Translation size",exact:true}).count(),0);
    const sectionSize=sectionOptions.getByRole("slider",{name:"Original size",exact:true});
    await sectionSize.focus();await page.keyboard.press("ArrowRight");
    assert((await originalText.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)))>beforeSize);
    await page.keyboard.press("Escape");await sectionOptions.waitFor({state:"hidden"});
    await page.getByRole("button",{name:"Add translation",exact:true}).click();
    const draftField=page.getByRole("textbox",{name:"Translation",exact:true}),cancelDraft=page.getByRole("region",{name:"Project translations",exact:true}).getByRole("button",{name:"Cancel",exact:true}),discardDialog=page.getByRole("dialog",{name:"Discard this translation draft?",exact:true});
    await draftField.fill("Unsaved section translation");await cancelDraft.click();await discardDialog.waitFor();await discardDialog.getByRole("button",{name:"Cancel",exact:true}).click();await discardDialog.waitFor({state:"hidden"});assert.equal(await draftField.inputValue(),"Unsaved section translation");await cancelDraft.click();await discardDialog.waitFor();await page.keyboard.press("Escape");await discardDialog.waitFor({state:"hidden"});assert.equal(await draftField.inputValue(),"Unsaved section translation");await cancelDraft.click();await discardDialog.waitFor();await discardDialog.getByRole("button",{name:"Discard draft",exact:true}).click();await draftField.waitFor({state:"hidden"});
    await page.getByRole("button",{name:"Add translation",exact:true}).click();
    await draftField.fill("My private Arabic translation");
    await page.getByRole("button",{name:"Save translation",exact:true}).click();
    try{await page.getByRole("button",{name:"Edit English translation",exact:true}).waitFor({timeout:12000});}catch(error){console.log("Section save diagnostic:",(await page.locator("body").innerText()).slice(-1200));throw error;}
    await page.getByText("My private Arabic translation",{exact:true}).waitFor();
    await page.getByRole("button",{name:"Reader options",exact:true}).click();const after=page.getByRole("dialog",{name:"Reader options",exact:true});await after.getByRole("switch",{name:"Different translation size",exact:true}).waitFor();await page.keyboard.press("Escape");await after.waitFor({state:"hidden"});
    const created=await serial(()=>first("select id from public.projects where slug='original-translation-fixture'"));
    assert.equal((await serial(()=>first("select body from private.project_section_translations where project_id=$1",[created.id]))).body,"My private Arabic translation");
    const ownerDesktop=await make(owner,1280),desktop=await ownerDesktop.newPage();await desktop.goto(base+"/projects/original-translation-fixture/sections/qa-arabic-work/first");await desktop.getByRole("button",{name:"Edit English translation",exact:true}).click();const desktopDraft=desktop.getByRole("textbox",{name:"Translation",exact:true}),desktopCancel=desktop.getByRole("region",{name:"Project translations",exact:true}).getByRole("button",{name:"Cancel",exact:true}),desktopDiscard=desktop.getByRole("dialog",{name:"Discard this translation draft?",exact:true});await desktopDraft.fill("Unsaved desktop change");await desktopCancel.click();await desktopDiscard.waitFor();await desktopDiscard.getByRole("button",{name:"Cancel",exact:true}).click();await desktopDiscard.waitFor({state:"hidden"});assert.equal(await desktopDraft.inputValue(),"Unsaved desktop change");await desktopCancel.click();await desktopDiscard.waitFor();await desktopDiscard.getByRole("button",{name:"Discard draft",exact:true}).click();await desktopDraft.waitFor({state:"hidden"});assert.equal((await serial(()=>first("select body from private.project_section_translations where project_id=$1",[created.id]))).body,"My private Arabic translation");await ownerDesktop.close();
    await page.goto(base+"/projects/original-translation-fixture");
    const editor=page.getByRole("link",{name:"Editor",exact:true}).filter({visible:true}).first();await editor.waitFor();assert((await editor.getAttribute("href")).includes("/sections/qa-arabic-work/first"));
    await page.goto(base+"/projects/original-translation-fixture/sections/qa-arabic-work");await page.getByRole("button",{name:"Export work (PDF)",exact:true}).waitFor();
    await page.getByRole("link",{name:"Empty Arabic passage",exact:true}).click();await page.getByText("No source text has been added to this section yet.",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:"Export section (PDF)",exact:true}).count(),0);assert.equal(await page.getByRole("button",{name:"Add translation",exact:true}).count(),0);
    await page.goto(base+"/projects/original-translation-fixture/export");
    const download=page.getByRole("button",{name:"Export work (PDF)",exact:true});await download.waitFor();
    const ready=page.waitForEvent("download",{timeout:60000}).catch(e=>e);
    const network=page.waitForResponse(r=>r.url().includes("/sections/export?work="),{timeout:60000});
    await download.click();const response=await network;
    if(!response.ok())throw Error("Section PDF response "+response.status()+": "+(await response.text()).slice(0,500));
    const file=await ready;if(file instanceof Error)throw file;
    const bytes=await readFile(await file.path());assert.equal(bytes.subarray(0,4).toString(),"%PDF");
    const extracted=spawnSync("pdftotext",["-","-"],{input:bytes,encoding:"utf8"});assert.equal(extracted.status,0);assert.match(extracted.stdout,/My private Arabic translation/);assert.match(extracted.stdout,/No project translation saved/);assert.match(extracted.stdout,/Synthetic Arabic attribution/);assert.match(extracted.stdout,/\p{Script=Arabic}/u);
    const fonts=spawnSync("pdffonts",["-"],{input:bytes,encoding:"utf8"});assert.equal(fonts.status,0);assert.match(fonts.stdout,/NotoNaskhArabic/i);
    await serial(()=>q("update private.publication_credit_controls set enabled=true"));
    const reviewCredits=await ctx.request.post(base+"/projects/original-translation-fixture/sections/export?work="+arabicWork.id);
    assert.equal(reviewCredits.status(),409);assert.match((await reviewCredits.json()).error,/Review and save credits/);
    await serial(()=>q("update private.publication_credit_controls set enabled=false"));
    await serial(()=>q("update private.section_translation_controls set enabled=false"));
    await page.goto(base+"/projects/original-translation-fixture/sections/qa-arabic-work/first");
    await page.getByText("My private Arabic translation",{exact:true}).waitFor();assert.equal(await page.getByRole("button",{name:"Edit English translation",exact:true}).count(),0);
    await page.getByRole("button",{name:"Export section (PDF)",exact:true}).waitFor();
    const other=await make(viewer,1280),outside=await other.newPage();await outside.goto(base+"/projects/original-translation-fixture/sections/qa-arabic-work/first");
    assert(!((await outside.locator("body").innerText()).includes("My private Arabic translation")));
    const forbidden=await other.request.post(base+"/projects/original-translation-fixture/sections/export?work="+arabicWork.id);assert.notEqual(forbidden.status(),200);
    await other.close();await ctx.close();
    // #812: needs a server with VERCEL_ENV=production and DRASHX_FEATURE_USE_KEY. Section works count like chapters; lists of sections do not.
    if(process.env.DRASHX_FEATURE_USE_KEY){
     const reader=await browser.newContext({userAgent:"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",viewport:{width:1280,height:860}});
     await reader.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base},{name:"dx_analytics",value:`${process.env.DRASHX_NOTICE_VERSION}.basic.${Date.now()-1000}`,url:base}]);
     const view=await reader.newPage(),project="/projects/original-translation-fixture";
     for(const [path,area] of [[project+"/export","export"],[project+"/export?mode=verses","export"],[project+"/sections/qa-arabic-work/first","editor"],[project+"/sections/qa-arabic-work",null],["/read/sections/qa-arabic-work/first","reader"],["/read/sections/qa-arabic-work",null],["/projects/no-such-project/export",null]]){
      featureCounts.length=0;await view.goto(base+path);await view.waitForTimeout(1500);assert.deepEqual(featureCounts,area?[area]:[],path);
     }
     await reader.close();console.log("Section works: export, editor and reader each count once per opening, lists and missing projects do not PASS");
    }
    console.log("Real SQL project creation/start, private translation save, correct Arabic PDF glyphs/coverage/attribution, outsider denial PASS");
  }
 }else if(comparisonFixture){
   const snapshot=()=>serial(()=>q("select project_id,verse_id,body,is_edited,updated_at from public.project_verse_translations order by project_id,verse_id"));
   const before=await snapshot();
   const originalBefore=await serial(()=>q("select verse_id,translation_id,body from public.verse_translations order by verse_id,translation_id"));
   const route=(slug,book)=>base+"/projects/"+slug+"/commentary/"+book+"/1";
   async function choose(p,name){
      const menu=p.getByRole("button",{name:"Page options",exact:true});await Promise.race([menu.waitFor(),p.getByRole("button",{name:"Reader options",exact:true}).waitFor()]);if(await menu.isVisible())await menu.click();
      try{await p.getByRole("button",{name:"Reader options",exact:true}).click();}catch(e){console.log("COMPARE MENU DIAGNOSTIC",p.url(),(await p.locator("body").innerText()).slice(0,2500),await p.getByRole("button").allTextContents());throw e;}
      const panel=p.getByRole("dialog",{name:"Reader options",exact:true});await panel.waitFor();
      const select=panel.getByRole("combobox",{name:"Compare translation",exact:true});await select.click();
      await panel.getByRole("listbox",{name:"Compare translation",exact:true}).getByRole("option",{name,exact:true}).click();
      await p.keyboard.press("Escape");await panel.waitFor({state:"hidden"});
   }
   const compare=(p,osis)=>p.locator('[id="'+osis+'"] [aria-label="Named translation comparison"]');
   for(const width of [320,390,768,1280]){
     const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
     await p.goto(route("review-fixture","genesis"));await choose(p,"Shared name תורה ↔ JPS 1917");
     const g=compare(p,"Gen.1.1");await g.waitFor();assert((await g.innerText()).includes("Edited Hebrew category λόγος"));assert((await g.innerText()).includes("In the beginning God created."));assert((await g.innerText()).includes("Text differs"));
     const two=compare(p,"Gen.1.2");await two.waitFor();assert((await two.innerText()).includes("Unedited — original shown"));assert.equal(await two.getByText("Exact JPS unedited",{exact:true}).count(),2);
     const missing=compare(p,"Gen.1.999");await missing.waitFor();assert((await missing.innerText()).includes("Original source unavailable"));
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
     if(process.env.DRASHX_COMPARISON_SHOTS)await p.screenshot({path:process.env.DRASHX_COMPARISON_SHOTS+"/drashx-170-"+width+".png"});
     await p.goto(route("review-fixture","matthew"));await choose(p,"Shared name תורה ↔ World English Bible");const m=compare(p,"Matt.1.1");await m.waitFor();assert((await m.innerText()).includes("Exact WEB original"));assert((await m.innerText()).includes("Edited Greek category"));assert(!(await m.innerText()).includes("JPS 1917"));
     await p.goto(route("unshared-fixture","genesis"));assert.equal(await compare(p,"Gen.1.1").count(),0);await choose(p,"Shared name תורה ↔ JPS 1917");assert((await compare(p,"Gen.1.1").innerText()).includes("Separate private project text"));assert(!(await compare(p,"Gen.1.1").innerText()).includes("Edited Hebrew category"));
     await p.goto(route("review-fixture","genesis"));await g.waitFor();await choose(p,"No comparison");await g.waitFor({state:"detached"});
     await choose(p,"Shared name תורה ↔ JPS 1917");await g.waitFor();
     await serial(()=>q("update private.project_named_translation_editions set display_name='Renamed same ID' where project_id=$1 and work_id=$2",[project.id,book.work_id]));
     await p.reload();await g.getByText("Renamed same ID · Edited",{exact:true}).waitFor();
     await serial(()=>q("update private.project_named_translation_editions set display_name='Shared name תורה' where project_id=$1 and work_id=$2",[project.id,book.work_id]));
     const vc=await make(viewer,width),vp=await vc.newPage();await vp.goto(route("review-fixture","genesis"));await choose(vp,"Shared name תורה ↔ JPS 1917");await compare(vp,"Gen.1.1").waitFor();assert.equal(await vp.getByRole("region",{name:"Translation editor"}).count(),0);
     await vp.goto(route("unshared-fixture","genesis"));assert(!(await vp.locator("body").innerText()).includes("Separate private project text"));await vc.close();
     if(width===1280){
       await serial(()=>q("delete from private.project_named_translation_editions where project_id=$1 and work_id=$2",[project.id,book.work_id]));
       await p.reload();await p.getByRole("heading",{name:"Genesis 1",exact:true}).waitFor();assert.equal(await g.count(),0);
       await serial(()=>q("insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition) values($1,$2,'Shared name תורה','standard')",[project.id,book.work_id]));
       await p.reload();await p.getByRole("heading",{name:"Genesis 1",exact:true}).waitFor();assert.equal(await g.count(),0);
       await choose(p,"Shared name תורה ↔ JPS 1917");await g.waitFor();
     }
     await c.close();
     console.log(width,"named source same-category, explicit missing/unedited, two-project isolation, rename retains selection, read-only viewer, cancel PASS");
   }
   assert.deepEqual(await snapshot(),before);assert.deepEqual(await serial(()=>q("select verse_id,translation_id,body from public.verse_translations order by verse_id,translation_id")),originalBefore);
   console.log("ALL original and project translation rows unchanged");
 }else if(namedMetadataFixture){
  assert(namedMetadataPackaged);
  const nt=await first("select id from public.works where slug='nt'");
  const john=await first("select id from public.books where slug='2-john'");
  const {defaultsForExport}=await import("../lib/project-export-options.ts");
  for(const width of [320,390,1280]){
   const slug="edition-meta-"+width,fresh=await serial(()=>first("insert into public.projects(slug,title,owner_id) values($1,'Synthetic edition metadata',$2) returning id",[slug,owner]));
   await serial(()=>q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','read_only')",[fresh.id,viewer]));
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(45000);
   const path=base+"/projects/"+slug,reader=path+"/commentary/genesis/1",settings=path+"?tab=settings";
   const records=()=>serial(()=>q("select id,work_id,display_name,revision,abbreviation,edition_year from private.project_named_translation_editions where project_id=$1 order by work_id",[fresh.id]));
   const pristine=()=>serial(()=>first("select (select count(*) from public.project_verse_translations where project_id=$1) edits,(select count(*) from private.project_named_translation_editions where project_id=$1) names,(select locked_at from public.project_translation_settings where project_id=$1) lock",[fresh.id]));
   const dialog=()=>p.getByRole("dialog",{name:"Name this edited translation",exact:true});
   const fields=async(scope,abbr,year)=>{const expand=scope.getByRole("button",{name:"Expand edition details",exact:true});if(await expand.isVisible())await expand.click();await scope.getByRole("textbox",{name:"Abbreviation",exact:true}).fill(abbr);await scope.getByRole("textbox",{name:"Edition year",exact:true}).fill(year);};
   await p.goto(reader+"?edit="+verse.id);await dialog().waitFor();assert.equal(await dialog().getByRole("textbox",{name:"Abbreviation",exact:true}).isVisible(),false);
   await dialog().getByRole("textbox",{name:"Edited translation name"}).fill("My New Translation "+width);await fields(dialog(),"MNT","0");assert(await dialog().getByRole("button",{name:"Continue editing"}).isDisabled());
   await fields(dialog(),"MNT","2026");await dialog().getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual(await pristine(),{edits:0,names:0,lock:null});
   await p.goto(reader+"?edit="+verse.id);await dialog().getByRole("textbox",{name:"Edited translation name"}).fill("My New Translation "+width);await fields(dialog(),"MNT","2026");await dialog().getByRole("button",{name:"Continue editing"}).click();
   const editor=p.getByRole("region",{name:"Translation editor",exact:true});await editor.getByRole("textbox",{name:"English translation",exact:true}).fill("Deliberate first wording "+width);assert.deepEqual(await pristine(),{edits:0,names:0,lock:null});
   await editor.getByRole("button",{name:"Save translation",exact:true}).click();await p.getByText("Translation saved.",{exact:true}).first().waitFor();const original=(await records())[0];assert.equal(original.abbreviation,"MNT");assert.equal(original.edition_year,2026);assert.equal(original.revision,1);
   await p.goto(settings);const edit=p.getByRole("button",{name:/Edit .* edition details/});await edit.click();await fields(p,"DISCARD","2025");await p.getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual((await records())[0],original);
   await edit.click();await fields(p,"MNT","2027");await p.getByRole("button",{name:"Save details",exact:true}).click();await p.getByText("Edition details saved.",{exact:true}).first().waitFor();const revised=(await records())[0];assert.equal(revised.id,original.id);assert.equal(revised.display_name,original.display_name);assert.equal(revised.edition_year,2027);assert.equal(revised.revision,2);
   if(width===1280){await c.grantPermissions(["clipboard-read","clipboard-write"],{origin:base});await p.getByRole("button",{name:/Copy edition citation/}).click();assert.match(await p.evaluate(()=>navigator.clipboard.readText()),/^MNT 2027 · /);}
   await p.goto(reader);const options=p.getByRole("button",{name:"Reader options",exact:true});const overflow=p.getByRole("button",{name:"Page options",exact:true});await Promise.race([options.waitFor(),overflow.waitFor()]);if(await overflow.isVisible())await overflow.click();await options.click();
   const panel=p.getByRole("dialog",{name:"Reader options",exact:true});const select=panel.getByRole("combobox",{name:"Compare translation",exact:true});await select.click();await panel.getByRole("option",{name:"My New Translation "+width+" (MNT 2027) ↔ JPS 1917",exact:true}).click();
   assert.match(await select.innerText(),/MNT 2027 ↔ JPS 1917/);assert(!(await select.innerText()).includes("My New Translation"));await panel.getByRole("button",{name:"Close options"}).click();
   const v=await make(viewer,width),vp=await v.newPage();await vp.goto(settings);assert.equal(await vp.getByRole("button",{name:/Edit .* edition details/}).count(),0);await vp.goto(base+"/projects/unshared-fixture?tab=settings");assert(!(await vp.locator("body").innerText()).includes("My New Translation"));await v.close();
   await p.goto(path+"/find-replace");const edition=p.getByRole("combobox",{name:"Translation",exact:true});await edition.click();await p.getByRole("option",{name:/New Testament.*World English Bible.*new/i}).click();await p.getByRole("combobox",{name:"Book",exact:true}).click();await p.getByRole("option",{name:"II John",exact:true}).click();
   await p.getByRole("textbox",{name:"Find",exact:true}).fill("Jesus");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("Yeshua");await p.getByRole("button",{name:"Preview matches"}).click();await p.getByRole("heading",{name:"2 matches",exact:true}).waitFor();await p.getByRole("button",{name:"Select all",exact:true}).click();
   await p.getByRole("textbox",{name:"Translation name",exact:true}).fill("My Greek Translation "+width);await fields(p,"MNT","2028");await p.getByRole("button",{name:"Replace 2",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Cancel",exact:true}).click();assert.equal((await records()).length,1);
   await p.getByRole("button",{name:"Replace 2",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Replace 2",exact:true}).click();await p.getByText("2 replacements applied.",{exact:true}).waitFor();const bulk=(await records()).find(r=>r.work_id===nt.id);assert.equal(bulk.abbreviation,"MNT");assert.equal(bulk.edition_year,2028);assert.equal(bulk.revision,1);assert.match(await edition.innerText(),/MNT 2028/);
   if(width===1280){
    const options={...defaultsForExport("Edition credit proof",[john.id]),range:"chapters",book:john.id,start:1,end:1,original:false,commentary:false,front:false,back:false};
    const response=await c.request.post(path+"/export/pdf",{data:{intent:"preview",options}});if(response.status()!==200)console.log("Edition PDF diagnostic",response.status(),await response.text());assert.equal(response.status(),200);
    const pdf=spawnSync("pdftotext",["-layout","-","-"],{input:await response.body(),encoding:"utf8"});assert.equal(pdf.status,0);const flat=pdf.stdout.replace(/\s+/g," ");
    assert(flat.includes("My Greek Translation "+width+" (MNT 2028)"));assert(flat.includes("World English Bible, public domain"));assert(!flat.includes("My New Translation "+width));assert(flat.includes("Yeshua"));
   }
   await p.getByRole("button",{name:"Undo 2 replacements",exact:true}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();assert.deepEqual((await records()).find(r=>r.work_id===nt.id),bulk);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();
   console.log(width,"optional metadata first manual/bulk, cancel, invalid year, same-edition settings, compact/full comparison, viewer privacy, Undo PASS");
  }
 }else if(findReplaceFixture&&process.env.DRASHX_REPLACE_ASV_ONLY==="1"){
  // #677: the original ASV, in a project whose base is the ASV and which has no edits yet.
  const asvProject=await first("insert into public.projects(slug,title,owner_id) values('asv-fixture','ASV fixture',$1) returning id",[owner]);
  await q("insert into public.project_books(project_id,book_id) select $1,id from public.books where slug in ('ruth','matthew')",[asvProject.id]);
  await serial(()=>actor(owner,()=>first("select public.choose_project_translation($1,'asv-1901')",[asvProject.id])));
  const route=base+"/projects/asv-fixture/find-replace",ruth=JSON.parse(await readFile("data/translation-editions/asv/ruth.json","utf8"));
  const has=word=>Object.entries(ruth).filter(([,body])=>new RegExp("\\b"+word+"\\b","i").test(body)),count=word=>has(word).reduce((sum,[,body])=>sum+body.match(new RegExp("\\b"+word+"\\b","gi")).length,0);
  const saved=()=>serial(()=>q("select v.osis_id,t.body from public.project_verse_translations t join public.verses v on v.id=t.verse_id where t.project_id=$1 and t.is_edited order by v.id",[asvProject.id]));
  const total=count("Jehovah");assert(total>10);
  const choose=async(p,name,option)=>{const control=p.getByRole("combobox",{name,exact:true});if(await control.evaluate(el=>el instanceof HTMLSelectElement)){const label=(await control.locator("option").allTextContents()).find(text=>option.test(text));assert(label,name);await control.selectOption({label});}else{await control.click();await p.getByRole("option",{name:option}).click();}};
  const search=async(p,find,replacement)=>{await p.getByRole("textbox",{name:"Find",exact:true}).fill(find);await p.getByRole("textbox",{name:"Replace with",exact:true}).fill(replacement);await p.getByRole("button",{name:"Preview matches"}).click();};
  for(const width of [320,390,768,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
   const direct=await p.goto(route);assert.equal(direct.status(),200,"runtime-enabled Find & Replace should not return a build-time 404");await p.getByRole("heading",{name:"Find & Replace"}).waitFor();await p.waitForTimeout(700);
   await choose(p,"Translation",/Hebrew Bible|Tanakh/);await choose(p,"Book",/^Ruth$/);
   await search(p,"Jehovah","Yahweh");await p.getByRole("heading",{name:total+" matches",exact:true}).waitFor();
   assert.equal((await saved()).length,0,"a preview saves nothing");assert.equal(await p.getByText(/saved wording was searched/).count(),0,"Ruth is complete in the ASV");
   if(process.env.DRASHX_SHOTS)await p.screenshot({path:`${process.env.DRASHX_SHOTS}/asv-${width}.png`});
   await p.getByRole("button",{name:"Select all",exact:true}).click();
   const naming=p.getByRole("textbox",{name:"Translation name",exact:true});if(await naming.count())await naming.fill("My ASV");
   await p.getByRole("button",{name:"Replace "+total,exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Replace "+total,exact:true}).click();await p.getByText(total+" replacements applied.",{exact:true}).waitFor();
   const wrote=await saved();assert.deepEqual(wrote.map(x=>x.osis_id).sort(),has("Jehovah").map(([osis])=>osis).sort());
   for(const row of wrote)assert.equal(row.body,ruth[row.osis_id].replace(/\bJehovah\b/g,"Yahweh"),"only the matched word of the ASV changed");
   // Saved and original wording are searched together, each verse once.
   const naomi=count("Naomi");await search(p,"Naomi","Noomi");await p.getByRole("heading",{name:naomi+" matches",exact:true}).waitFor();
   const places=await p.getByRole("region",{name:"Matches"}).or(p.locator('section[aria-label="Matches"]')).first().getByRole("link").allTextContents();
   const order=places.map(x=>x.match(/(\d+):(\d+)/).slice(1).map(Number)).map(([a,b])=>a*1000+b);assert.deepEqual(order,[...order].sort((a,b)=>a-b),"matches are in reading order");
   await search(p,"Jehovah","x");await p.getByRole("heading",{name:"0 matches",exact:true}).waitFor();
   await p.getByRole("button",{name:/^Undo /}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();assert.equal((await saved()).length,0);
   await search(p,"Jehovah","Yahweh");await p.getByRole("heading",{name:total+" matches",exact:true}).waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await c.close();console.log(width,"ASV preview, replace, mixed search, order and Undo PASS");
  }
  const c=await make(owner,1280),p=await c.newPage();p.setDefaultTimeout(25000);await p.goto(route);await p.waitForTimeout(700);
  await choose(p,"Translation",/New Testament/);await search(p,"Jesus","Yeshua");
  await p.getByText(/The ASV has no text for \d+ verses here/).waitFor();
  // Before the database update, a named ASV translation still searches saved wording and says so.
  replaceAsvMissing=true;await choose(p,"Translation",/My ASV/);await choose(p,"Book",/^Ruth$/);await search(p,"Jehovah","Yahweh");await p.getByText("Only your saved wording was searched, not the original ASV text.").waitFor();await p.getByRole("heading",{name:"0 matches",exact:true}).waitFor();
  replaceAsvMissing=false;await c.close();console.log("ASV gaps and older database are stated PASS");
 }else if(findReplaceFixture){
  const settings=base+"/projects/review-fixture?tab=settings",route=base+"/projects/review-fixture/find-replace";
  await serial(()=>actor(owner,()=>first("select public.studio_save_named_translation_checked($1,$2,null,'QA Custom','genesis',1,$3,'Messiah, messiah! MESSIAH. landlord {{fn:1}}','[{\"sort_order\":1,\"body\":\"Keep Messiah note\"}]'::jsonb,'standard',null,'[]') id",[project.id,book.work_id,verse.id])));
  const original="Messiah, messiah! MESSIAH. landlord {{fn:1}}";
  const text=()=>serial(()=>first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse.id]));
  for(const width of [320,390,768,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===320||width===1280?"dark":"light"});
   await p.goto(settings);await p.getByRole("link",{name:/Find & Replace/}).click();try{await p.getByRole("heading",{name:"Find & Replace"}).waitFor();}catch(error){console.log("Find Replace page diagnostic",p.url(),(await p.locator("body").innerText()).slice(0,2500));throw error;}
   assert.match(await p.getByRole("combobox",{name:"Translation",exact:true}).innerText(),/QA Custom/);await p.getByRole("textbox",{name:"Find",exact:true}).fill("messiah");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("anointed");
   const previewButton=p.getByRole("button",{name:"Preview matches"});if(width<768)await previewButton.tap();else{await previewButton.focus();await p.keyboard.press("Enter");}await p.getByRole("heading",{name:"3 matches"}).waitFor();assert.equal((await text()).body,original);
   await p.getByRole("button",{name:"Select all",exact:true}).click();await p.getByRole("button",{name:"Replace 3",exact:true}).click();const confirmation=p.getByRole("dialog",{name:"Replace 3 matches?"});await confirmation.waitFor();assert(await confirmation.getByRole("button",{name:"Cancel",exact:true}).evaluate(el=>document.activeElement===el));if(width<768)await confirmation.getByRole("button",{name:"Cancel",exact:true}).tap();else await p.keyboard.press("Escape");await confirmation.waitFor({state:"hidden"});assert.equal((await text()).body,original);
   await p.getByRole("button",{name:"Replace 3",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:/^Replace \d$/}).click();await p.getByText("3 replacements applied.",{exact:true}).waitFor();assert.equal((await text()).body,"Anointed, anointed! ANOINTED. landlord {{fn:1}}");
   if(width===1280){await p.reload();await p.getByRole("button",{name:/^Undo last replacement/}).click();}else await p.getByRole("button",{name:"Undo 3 replacements"}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();assert.equal((await text()).body,original);
   // Response loss must never offer another write until history is reloaded.
   const matcher=url=>url.pathname.endsWith("/find-replace");
   await p.getByRole("textbox",{name:"Find",exact:true}).fill("messiah");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("anointed");
   await p.getByRole("button",{name:"Preview matches"}).click();await p.getByRole("heading",{name:"3 matches"}).waitFor();await p.getByRole("button",{name:"Select all",exact:true}).click();
   const beforeCount=await serial(()=>first("select count(*)::int n from private.manuscript_replace_batches where project_id=$1",[project.id]));
   let intercepted=false,releaseResponse;const barrier=new Promise(resolve=>{releaseResponse=resolve;});
   await p.route(matcher,async interceptedRoute=>{if(!intercepted&&interceptedRoute.request().method()==="POST"&&interceptedRoute.request().headers()["next-action"]){intercepted=true;const response=await interceptedRoute.fetch();await barrier;if(width<768)await interceptedRoute.abort("failed");else await interceptedRoute.fulfill({response});}else await interceptedRoute.continue();});
   if(width>=768)replaceResponseFault="manuscript_replace_commit_v2";
   await p.getByRole("button",{name:"Replace 3",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Replace 3",exact:true}).click();
   try{await p.getByText("Applying replacements…",{exact:true}).waitFor();assert(await p.getByRole("button",{name:"Preview matches"}).isDisabled());assert(await p.getByRole("button",{name:"Clear selection"}).isDisabled());assert(await p.getByRole("textbox",{name:"Find",exact:true}).isDisabled());assert.equal(await p.getByRole("button",{name:"Preview matches"}).getAttribute("aria-busy"),null);assert.equal(await p.getByRole("button",{name:"Replace 3",exact:true}).getAttribute("aria-busy"),"true");}finally{releaseResponse();}
   await p.getByRole("button",{name:"Reload page",exact:true}).waitFor();assert(intercepted);await p.unroute(matcher);assert.equal((await text()).body,"Anointed, anointed! ANOINTED. landlord {{fn:1}}");assert.equal((await serial(()=>first("select count(*)::int n from private.manuscript_replace_batches where project_id=$1",[project.id]))).n,beforeCount.n+1);
   assert(await p.getByRole("button",{name:"Preview matches"}).isDisabled());assert(await p.getByRole("textbox",{name:"Find",exact:true}).isDisabled());
   if(width===1280){replaceResponseFault="manuscript_replace_recent";await p.getByRole("button",{name:"Reload page",exact:true}).click();await p.getByText(/Recent replacement history could not be checked/).waitFor();assert(await p.getByRole("textbox",{name:"Find",exact:true}).isDisabled());}
   await p.getByRole("button",{name:"Reload page",exact:true}).click();const recovered=p.getByRole("button",{name:/^Undo last replacement/});await recovered.waitFor();assert(await recovered.isEnabled());
   intercepted=false;let releaseUndo;const undoBarrier=new Promise(resolve=>{releaseUndo=resolve;});
   await p.route(matcher,async interceptedRoute=>{if(!intercepted&&interceptedRoute.request().method()==="POST"&&interceptedRoute.request().headers()["next-action"]){intercepted=true;const response=await interceptedRoute.fetch();await undoBarrier;if(width<768)await interceptedRoute.abort("failed");else await interceptedRoute.fulfill({response});}else await interceptedRoute.continue();});
   if(width>=768)replaceResponseFault="manuscript_replace_undo_v2";
   await recovered.click();try{await p.getByText("Undoing replacement…",{exact:true}).waitFor();assert(await recovered.isDisabled());assert.equal(await recovered.getAttribute("aria-busy"),"true");assert(await p.getByRole("button",{name:"Preview matches"}).isDisabled());}finally{releaseUndo();}
   await p.getByRole("button",{name:"Reload page",exact:true}).waitFor();assert(intercepted);await p.unroute(matcher);assert(await recovered.isDisabled());assert.equal((await text()).body,original);
   await p.getByRole("button",{name:"Reload page",exact:true}).click();await p.getByRole("heading",{name:"Find & Replace"}).waitFor();assert.equal(await p.getByRole("button",{name:/^Undo last replacement/}).count(),0);assert(await p.getByRole("textbox",{name:"Find",exact:true}).isEnabled());
   console.log(width,"Find & Replace committed-response loss, pending lock, reload receipt, Undo response loss PASS");
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   const v=await make(viewer,width),outside=await v.newPage();await outside.goto(settings);assert.equal(await outside.getByRole("link",{name:/Find & Replace/}).count(),0);await outside.goto(route);assert(!(await outside.locator("body").innerText()).includes("Messiah, messiah"));await v.close();await c.close();console.log(width,"Find & Replace preview/cancel/apply/undo, preserved case and notes, viewer exclusion PASS");
  }

  // Reproduce the owner-reported effective native verse before any custom
  // edition exists, then actually save, reopen and undo at each viewport.
  const matt=await first("select id from public.verses where osis_id='Matt.1.23'");
  const native=await first("select t.body from public.verse_translations t join public.translations e on e.id=t.translation_id where e.slug='web' and t.verse_id=$1",[matt.id]);
  assert.match(native.body,/\bvirgin\b/i);
  for(const width of [320,390,1280]){
   const slug="bulk-first-"+width;
   const fresh=await serial(()=>first("insert into public.projects(slug,title,owner_id) values($1,'Bulk first fixture',$2) returning id",[slug,owner]));
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(60000);
   await p.goto(base+"/projects/"+slug+"/find-replace");await p.getByRole("heading",{name:"Find & Replace"}).waitFor();
   await p.getByRole("combobox",{name:"Translation",exact:true}).click();await p.getByRole("option",{name:/New Testament.*World English Bible.*new/i}).click();
   await p.getByRole("textbox",{name:"Find",exact:true}).fill("virgin");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("young maiden");
   await p.getByRole("button",{name:"Preview matches"}).click();
   const hit=p.getByRole("listitem").filter({has:p.getByRole("link",{name:"Matthew 1:23 · translation",exact:true})});await hit.waitFor();
   const untouched=()=>serial(()=>first("select (select count(*) from public.project_verse_translations where project_id=$1) as edits,(select count(*) from private.project_named_translation_editions where project_id=$1) as names,(select locked_at from public.project_translation_settings where project_id=$1) as lock",[fresh.id]));
   assert.deepEqual(await untouched(),{edits:0,names:0,lock:null});
   await hit.getByRole("checkbox").check();await p.getByRole("textbox",{name:"Translation name",exact:true}).fill("Bulk NT "+width);
   await p.getByRole("button",{name:"Replace 1",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Cancel",exact:true}).click();assert.deepEqual(await untouched(),{edits:0,names:0,lock:null});
   await p.getByRole("button",{name:"Replace 1",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Replace 1",exact:true}).click();await p.getByText("1 replacements applied.",{exact:true}).waitFor();
   assert.match((await serial(()=>first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[fresh.id,matt.id]))).body,/young maiden/);
   assert.equal((await untouched()).names,1);assert((await untouched()).lock);
   assert.match(await p.getByRole("combobox",{name:"Translation",exact:true}).innerText(),new RegExp("Bulk NT "+width));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await p.goto(base+"/projects/"+slug+"/commentary/matthew/1");
   const verseRow=p.locator('[id="Matt.1.23"]');await verseRow.waitFor();assert.match(await verseRow.innerText(),/young maiden/);assert.equal(await verseRow.locator('[data-edited-translation]').count(),0);
   await p.goto(base+"/projects/"+slug+"/find-replace");await p.getByRole("button",{name:/Undo last replacement/}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();
   const restored=await serial(()=>first("select body,is_edited from public.project_verse_translations where project_id=$1 and verse_id=$2",[fresh.id,matt.id]));
   assert.equal(restored.body,native.body);assert.equal(restored.is_edited,false);
   // Existing named edition now finds the original effective verse again.
   await p.getByRole("textbox",{name:"Find",exact:true}).fill("virgin");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("young maiden");await p.getByRole("button",{name:"Preview matches"}).click();await hit.waitFor();
   if(width===1280){
    await p.getByRole("textbox",{name:"Find",exact:true}).fill("Jesus");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("Yeshua");await p.getByRole("button",{name:"Preview matches"}).click();
    const heading=p.getByRole("heading",{name:/^\d+ matches$/});await heading.waitFor();const count=Number((await heading.innerText()).split(" ")[0]);assert(count>500&&count<4000);
    assert(await p.getByRole("checkbox").count()<=60);await p.getByRole("button",{name:"Next matches"}).click();await p.getByRole("button",{name:"Select all",exact:true}).click();await p.getByRole("button",{name:"Replace "+count,exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Replace "+count,exact:true}).click();await p.getByText(count+" replacements applied.",{exact:true}).waitFor({timeout:120000});
    assert((await serial(()=>first("select count(*)::int count from public.project_verse_translations where project_id=$1 and is_edited",[fresh.id]))).count>500);
    await p.getByRole("button",{name:"Undo "+count+" replacements",exact:true}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor({timeout:120000});
    assert.equal((await serial(()=>first("select count(*)::int count from public.project_verse_translations where project_id=$1 and is_edited",[fresh.id]))).count,0);
    console.log("Whole NT Jesus → Yeshua",count,"matches; bounded review, real atomic apply and Undo PASS");
    const firstBulk=async(find,replacement)=>{
     await p.getByRole("textbox",{name:"Find",exact:true}).fill(find);await p.getByRole("textbox",{name:"Replace with",exact:true}).fill(replacement);await p.getByRole("button",{name:"Preview matches"}).click();await hit.waitFor();
     await hit.getByRole("checkbox").check();await p.getByRole("button",{name:"Replace 1",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:"Replace 1",exact:true}).click();await p.getByText("1 replacements applied.",{exact:true}).waitFor();
    };
    await firstBulk("virgin","young maiden");
    await p.goto(base+"/projects/"+slug+"/commentary/matthew/1");await verseRow.waitFor();assert.match(await verseRow.innerText(),/young maiden/);assert.equal(await verseRow.locator("[data-edited-translation]").count(),0);
    await verseRow.hover();await verseRow.getByRole("button",{name:"Edit translation for Matthew 1:23",exact:true}).click();
    const editor=p.getByRole("textbox",{name:"English translation",exact:true});await editor.fill("Deliberate young maiden wording");await p.getByRole("button",{name:"Save translation",exact:true}).click();await p.getByText("Translation saved.",{exact:true}).first().waitFor();await verseRow.locator("[data-edited-translation]").waitFor();
    await p.goto(base+"/projects/"+slug+"/find-replace");await firstBulk("maiden","woman");await p.goto(base+"/projects/"+slug+"/commentary/matthew/1");await verseRow.waitFor();assert.match(await verseRow.innerText(),/young woman/);await verseRow.locator("[data-edited-translation]").waitFor();
    await p.goto(base+"/projects/"+slug+"/find-replace");await p.getByRole("button",{name:/Undo last replacement/}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();await p.goto(base+"/projects/"+slug+"/commentary/matthew/1");await verseRow.waitFor();assert.match(await verseRow.innerText(),/young maiden/);await verseRow.locator("[data-edited-translation]").waitFor();
    console.log("Manual after bulk, bulk after manual, exact reader text and manual marker after Undo PASS");
   }
   await c.close();console.log(width,"native Matthew 1:23 preview, unnamed/cancel, first edition save, reload/Undo and re-preview PASS");
  }
  assert.equal((await serial(()=>first("select t.body from public.verse_translations t join public.translations e on e.id=t.translation_id where e.slug='web' and t.verse_id=$1",[matt.id]))).body,native.body);
  // Exercise the all-content scope and selected-only apply against real saved
  // structured commentary/article rows. The export pipeline receives the actual
  // stored verse, notes, document and article resulting from the browser action.
  const richDoc=(text,mark)=>({type:"doc",content:[{type:"paragraph",content:[{type:"text",text,marks:[{type:mark}]}]}]});
  await serial(async()=>{
    await q("update public.commentaries set title='Messiah heading',body='Messiah commentary',body_doc=$1::jsonb where id=$2",[JSON.stringify(richDoc("Messiah commentary","bold")),commentary.id]);
    await q("insert into public.chapter_intro_articles(project_id,scope,book_id,title,body,body_doc) values($1,'book',$2,'Messiah article title','Messiah article body',$3::jsonb)",[project.id,book.id,JSON.stringify(richDoc("Messiah article body","italic"))]);
    await q("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Messiah unscoped','Messiah unscoped body')",[project.id]);
  });
  const c=await make(owner,1280),p=await c.newPage();p.setDefaultTimeout(25000);await p.goto(route);
  const choose=async()=>{assert.match(await p.getByRole("combobox",{name:"Translation",exact:true}).innerText(),/QA Custom/);await p.getByRole("combobox",{name:"Look in",exact:true}).click();await p.getByRole("option",{name:"All three",exact:true}).click();await p.getByRole("textbox",{name:"Find",exact:true}).fill("messiah");await p.getByRole("textbox",{name:"Replace with",exact:true}).fill("anointed");await p.getByRole("button",{name:"Preview matches"}).click();};
  await choose();await p.getByRole("heading",{name:"7 matches"}).waitFor();
  const bodyMatch=p.getByRole("listitem").filter({hasText:"commentary · body"});await bodyMatch.getByRole("checkbox").check();await p.getByRole("button",{name:"Replace 1",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:/^Replace \d$/}).click();await p.getByText("1 replacements applied.",{exact:true}).waitFor();
  const savedComment=()=>serial(()=>first("select body,title,body_doc from public.commentaries where id=$1",[commentary.id]));
  assert.equal((await savedComment()).body,"Anointed commentary");assert.equal((await savedComment()).title,"Messiah heading");assert.equal((await text()).body,original);
  await p.getByRole("button",{name:"Undo 1 replacements"}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();assert.equal((await savedComment()).body,"Messiah commentary");
  await p.getByRole("button",{name:"Preview matches"}).click();await p.getByRole("heading",{name:"7 matches"}).waitFor();await p.getByRole("button",{name:"Select all",exact:true}).click();await p.getByRole("button",{name:"Replace 7",exact:true}).click();await p.getByRole("dialog").getByRole("button",{name:/^Replace \d$/}).click();await p.getByText("7 replacements applied.",{exact:true}).waitFor();
  const snapshot=await serial(async()=>({translation:await first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse.id]),notes:await q("select sort_order,body from public.project_verse_translation_footnotes where project_id=$1 and verse_id=$2",[project.id,verse.id]),original:await first("select original_text from public.verses where id=$1",[verse.id]),source:await first("select body from public.verse_translations where verse_id=$1",[verse.id]),commentary:await first("select id,kind,title,lemma,body,body_doc from public.commentaries where id=$1",[commentary.id]),article:await first("select title,body,body_doc from public.chapter_intro_articles where project_id=$1 and scope='book'",[project.id]),unscoped:await first("select body from public.chapter_intro_articles where project_id=$1 and scope='project'",[project.id])}));
  assert.equal(snapshot.commentary.body_doc.content[0].content[0].marks[0].type,"bold");assert.equal(snapshot.article.body_doc.content[0].content[0].marks[0].type,"italic");assert.equal(snapshot.unscoped.body,"Messiah unscoped body");assert.equal(snapshot.source.body,"In the beginning God created.");
  const {sectionsForPrint}=await import("../lib/project-export-content.ts"),{defaultsForExport}=await import("../lib/project-export-options.ts"),{composeProjectPdf}=await import("../lib/project-export-pdf.ts");
  const options=defaultsForExport("Synthetic replacement proof",[book.id]);const data={title:"Synthetic replacement proof",matter:[],notices:[],chapters:[{book:{id:book.id,title:"Genesis",chapterCount:1,sort:1,work:book.work_id,language:"he"},number:1,bookIntros:[snapshot.article],verses:[{label:"1",original:snapshot.original.original_text,translation:snapshot.translation.body,notes:[{...snapshot.commentary,commentary_footnotes:[]}],footnotes:snapshot.notes}]}]};
  const proof=await composeProjectPdf(sectionsForPrint(data,options),options,true);assert.equal(proof.pdf.subarray(0,4).toString(),"%PDF");const extracted=spawnSync("pdftotext",["-","-"],{input:proof.pdf,encoding:"utf8"});assert.equal(extracted.status,0);assert.match(extracted.stdout,/Anointed, anointed! ANOINTED/);assert.match(extracted.stdout,/Anointed\s+commentary/);assert.match(extracted.stdout,/Anointed article body/);assert.match(extracted.stdout,/Keep Messiah note/);
  await p.getByRole("button",{name:"Undo 7 replacements"}).click();await p.getByText("Replacement undone.",{exact:true}).waitFor();assert.equal((await text()).body,original);await c.close();console.log("All three scopes, selected-only apply, real saved structured prose/footnote/source and actual PDF PASS");
 }else if(inlineExportFixture){
  await q("insert into public.project_books(project_id,book_id) values($1,$2) on conflict do nothing",[project.id,book.id]);
  const other=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,2,'Gen.1.2','והארץ') returning id",[chapter.id]);
  await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,'UNANNOTATEDMARKER')",[other.id,translation.id]);
  await q("update public.commentaries set body='INLINECOMMENTARYMARKER',body_doc=$1::jsonb where id=$2",[JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:"INLINECOMMENTARYMARKER"}]}]}),commentary.id]);
  const route=base+"/projects/review-fixture/export";
  for(const width of [320,390,768,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(30000);await p.goto(route);
   await p.getByRole("button",{name:/Book Layout/}).click();
   const full=p.getByRole("button",{name:"Full text",exact:true}),annotated=p.getByRole("button",{name:"Only text with commentary",exact:true});
   await full.click();
   await p.getByRole("radio",{name:"Original language and English translation",exact:true}).check();
   const facing=p.getByRole("radio",{name:"Study edition · translation left, original right",exact:true});await facing.check();
   await p.getByRole("button",{name:"About verses to include",exact:true}).click();
   await p.getByText(/Unannotated passages are omitted/).waitFor();
   await p.keyboard.press("Escape");
   await annotated.click();assert.equal(await annotated.getAttribute("aria-pressed"),"true");assert.equal(await facing.count(),0);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/inline-layout-"+width+".png",fullPage:true});
   await p.getByRole("button",{name:/Title and copyright/}).click();
   const colophon=p.getByRole("checkbox",{name:/Add a “Typeset with DrashX” link/});
   assert.equal(await colophon.isChecked(),false);await colophon.check();
   const proof=p.waitForResponse(r=>r.url().endsWith("/export/pdf")&&r.request().method()==="POST",{timeout:90000});await p.getByRole("button",{name:"Build preview",exact:true}).click();const response=await proof;
   assert.equal(response.status(),200);const options=response.request().postDataJSON().options;assert.equal(options.annotatedOnly,true);assert.equal(options.verseLayout,"study-facing");assert.equal(options.drashxColophon,true);
   const pdf=spawnSync("pdftotext",["-layout","-","-"],{input:await response.body(),encoding:"utf8"});assert.equal(pdf.status,0);assert(pdf.stdout.includes("INLINECOMMENTARYMARKER"),pdf.stdout);assert(!pdf.stdout.includes("UNANNOTATEDMARKER"));assert.match(pdf.stdout,/Typeset with DrashX.*drashx.com/);
   if(width===1280){
    for(const intent of ["docx","epub"]){
     const editable=await p.request.post(base+"/projects/review-fixture/export/pdf",{headers:{origin:base},data:{intent,options}});
     assert.equal(editable.status(),200,intent);
     const inspect=spawnSync("python",["-c","import sys,zipfile,io; z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())); assert not any(b'Typeset with DrashX' in z.read(p) for p in z.namelist() if p.endswith(('.xml','.xhtml','.rels'))); print('editable colophon excluded')"],{input:await editable.body(),encoding:"utf8"});assert.equal(inspect.status,0,intent+inspect.stderr);
    }
   }
   await colophon.uncheck();await p.getByRole("button",{name:/Book Layout/}).click();await full.click();assert(await facing.isChecked());
   const allProof=p.waitForResponse(r=>r.url().endsWith("/export/pdf")&&r.request().method()==="POST",{timeout:90000});await p.getByRole("button",{name:"Build preview",exact:true}).click();const all=await allProof;assert.equal(all.status(),200);
   const allPdf=spawnSync("pdftotext",["-layout","-","-"],{input:await all.body(),encoding:"utf8"});assert.equal(allPdf.status,0);assert(allPdf.stdout.includes("UNANNOTATEDMARKER"));assert(!allPdf.stdout.includes("Typeset with DrashX"));
   await c.close();console.log(width,"inline commentary choice, help, no overflow, actual PDF omissions, full-text restoration PASS");
  }
 }else if(researchExportFixture){
  const mapDoc={points:[{id:"11111111-1111-4111-8111-111111111111",kind:"custom",label:"Fixture Sinai A",note:"Uncertain candidate",icon:"mountain",latitude:28,longitude:34,certainty:"approximate",source:"Fixture source"},{id:"22222222-2222-4222-8222-222222222222",kind:"custom",label:"Fixture Sinai B",note:"Alternative",icon:"mountain",latitude:31,longitude:35,certainty:"user-entered",source:"Author hypothesis"}],routes:[{id:"33333333-3333-4333-8333-333333333333",label:"Fixture journey",waypoints:["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222"],style:"dash",note:"Illustrative route"}]};
  const map=await first("insert into private.project_maps(project_id,title,document) values($1,'Fixture research map',$2::jsonb) returning id",[project.id,JSON.stringify(mapDoc)]);
  const foreign=await first("insert into private.project_maps(project_id,title,document) values($1,'Foreign hidden map',$2::jsonb) returning id",[otherProject.id,JSON.stringify(mapDoc)]);
  const t=await first("insert into private.project_timelines(project_id,title,events) values($1,'Fixture chronology',$2::jsonb) returning id",[project.id,JSON.stringify([{id:"44444444-4444-4444-8444-444444444444",title:"Fixture event A",group:"Event",opinion:"Opinion A",startYear:-586,endYear:-586,hebrewYear:null,approximate:true,note:"Candidate date",catalogId:null},{id:"55555555-5555-4555-8555-555555555555",title:"Fixture event B",group:"Event",opinion:"Opinion B",startYear:-587,endYear:-587,hebrewYear:null,approximate:true,note:"Alternate date",catalogId:null}])]);
  await q("insert into public.project_books(project_id,book_id) values($1,$2) on conflict do nothing",[project.id,book.id]);
  const route=base+"/projects/review-fixture/export";
  for(const width of [390,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(30000);await p.goto(route);
   await p.getByRole("button",{name:/Book Layout/}).click();
   const firstMap=p.getByRole("checkbox",{name:/Fixture research map/}),firstTimeline=p.getByRole("checkbox",{name:/Fixture chronology/});
   await firstMap.waitFor();await firstTimeline.waitFor();assert(!(await firstMap.isChecked())&&!(await firstTimeline.isChecked()));assert.equal(await p.getByText("Foreign hidden map",{exact:false}).count(),0);
   await firstMap.check();await firstTimeline.check();
   const proof=p.waitForResponse(r=>r.url().endsWith("/export/pdf")&&r.request().method()==="POST",{timeout:90000}).catch(error=>{console.log("Preview response error",error.message);return null;});p.on("request",r=>{if(r.url().endsWith("/export/pdf"))console.log("Research preview request",r.method());});p.on("pageerror",e=>console.log("Research preview page error",e.message));const build=p.getByRole("button",{name:"Build preview",exact:true});console.log("Export preview enabled",await build.isEnabled());try{await build.click({timeout:4000});}catch(error){console.log("Export click diagnostic",await p.locator("main").innerText());throw error;}const response=await proof;if(!response){console.log("Export diagnostic",await p.locator("main").innerText());throw Error("No export response");}assert.equal(response.status(),200);
   const options=response.request().postDataJSON().options;assert.deepEqual(new Set(options.researchArtifacts),new Set(["map:"+map.id,"timeline:"+t.id]));
   const pdf=spawnSync("pdftotext",["-layout","-","-"],{input:await response.body(),encoding:"utf8"});assert.equal(pdf.status,0);const flat=pdf.stdout.replace(/\s+/g," ");
   for(const expected of ["Fixture research map","Fixture Sinai A","Fixture Sinai B","Fixture journey","Map and timeline sources","Fixture chronology","Fixture event A","Opinion B"])assert(flat.includes(expected),flat);
   const bad=await c.request.post(route+"/pdf",{data:{intent:"preview",options:{...options,researchArtifacts:["map:"+foreign.id]}}});
   assert.equal(bad.status(),422);const refused=await bad.json();assert.match(refused.error,/selected map or timeline is no longer available/);assert.deepEqual(refused.unavailable,["map:"+foreign.id]);
   // Preflight (#200): a wrong reference, a long footnote and a lost link, each naming where to fix it.
   const words=count=>"Plain synthetic words for measuring ".repeat(count/5).trim();
   const write=(body,footnote)=>serial(()=>q("update public.commentaries set body=$1,body_doc=$2::jsonb where id=$3",[body,JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text:body},...(footnote?[{type:"footnoteReference",attrs:{body:footnote}}]:[])]}]}),commentary.id]));
   const before=await serial(()=>first("select body,body_doc from public.commentaries where id=$1",[commentary.id]));
   const rebuild=async()=>{const answer=p.waitForResponse(r=>r.url().endsWith("/export/pdf")&&r.request().method()==="POST",{timeout:90000});await p.getByRole("button",{name:"Build preview",exact:true}).click();return answer;};
   await write("See Genesis 60:1.",words(520));
   assert.equal((await rebuild()).status(),200);
   const preview=p.getByRole("region",{name:"PDF preview"});
   const wrong=preview.getByRole("link",{name:/\(Genesis 60:1\) \(opens in a new tab\)/});await wrong.waitFor();
   assert.match(await wrong.getAttribute("href"),/^\/projects\/review-fixture\/commentary\/genesis\/1\?v=1#verse-number-1$/);
   await preview.getByText(/footnotes fill more than a quarter of the page/).waitFor();
   if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/preflight-warnings-"+width+".png",fullPage:true});
   await write(words(3000));
   const stopped=await rebuild();assert.equal(stopped.status(),422);
   const problem=p.getByRole("alert").filter({hasText:"Too long for one page"});await problem.getByRole("link",{name:/1:1/}).waitFor();
   if(process.env.DRASHX_SHOTS)await problem.screenshot({path:process.env.DRASHX_SHOTS+"/preflight-overflow-"+width+".png"});
   await write("Fits again.");
   // The map is deleted while this page is open: one tap removes it and the export works.
   await serial(()=>q("alter table private.project_maps disable trigger user"));
   await serial(()=>q("update private.project_maps set project_id=$1 where id=$2",[otherProject.id,map.id]));
   assert.equal((await rebuild()).status(),422);
   const lost=p.getByRole("alert").filter({hasText:"no longer available"});await lost.waitFor();
   if(process.env.DRASHX_SHOTS)await lost.screenshot({path:process.env.DRASHX_SHOTS+"/preflight-lost-map-"+width+".png"});
   await lost.getByRole("button",{name:"Remove unavailable selections",exact:true}).click();await lost.waitFor({state:"detached"});
   assert.equal((await rebuild()).status(),200);
   await serial(()=>q("update private.project_maps set project_id=$1 where id=$2",[project.id,map.id]));
   await serial(()=>q("alter table private.project_maps enable trigger user"));
   await serial(()=>q("update public.commentaries set body=$1,body_doc=$2 where id=$3",[before.body,before.body_doc,commentary.id]));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await c.close();console.log(width,"select private research maps and timelines, actual PDF and foreign project denial PASS");
  }
 }else if(projectTimelineFixture){
  const path=base+"/projects/review-fixture/timelines";
  const read=()=>serial(()=>first("select id,title,events,revision from private.project_timelines where project_id=$1",[project.id]));
  for(const width of [320,390,768,1280]){
    await serial(()=>q("delete from private.project_timelines where project_id=$1",[project.id]));
    const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});await p.goto(path);
    const landed=text=>p.waitForFunction(t=>(document.activeElement?.getAttribute("aria-label")??document.activeElement?.textContent)===t,text);await p.getByText("No timelines yet.",{exact:true}).waitFor();await p.getByRole("button",{name:"New timeline",exact:true}).click();await p.getByRole("button",{name:"Cancel",exact:true}).click();await landed("New timeline");await p.getByRole("button",{name:"New timeline",exact:true}).click();await p.getByLabel("Timeline title",{exact:true}).fill("Research תורה "+width);await p.getByRole("button",{name:"Create timeline",exact:true}).click();await p.getByText("Saved.",{exact:true}).waitFor();await landed("Add event");assert.equal((await read()).title,"Research תורה "+width);
    await p.getByRole("button",{name:"Import from research"}).click();await p.getByRole("searchbox",{name:"Find an event"}).fill("First Temple");await p.getByRole("button",{name:"Import Fall of Jerusalem and the First Temple"}).click();await p.getByRole("button",{name:"Save event",exact:true}).click();await p.getByText("Saved.",{exact:true}).waitFor();assert.equal((await read()).events[0].catalogId,"timeline:jerusalem-first-temple");
    await p.getByRole("button",{name:"Add alternative opinion",exact:true}).click();await p.getByLabel("Opinion label").fill("Alternate source");await p.getByLabel("Start year (minus for BCE, empty if undated)").fill("-586");await p.getByRole("button",{name:"Save event",exact:true}).click();await p.getByText("Saved.",{exact:true}).waitFor();assert.equal((await read()).events.length,2);
    await p.getByRole("switch",{name:"Compare opinions"}).check();await p.getByText("Alternate source",{exact:true}).waitFor();await p.getByRole("button",{name:"Hebrew year (AM)"}).click();assert((await p.getByRole("region",{name:"Timeline workspace"}).innerText()).includes("Hebrew years are estimated"));
    await p.getByText("Opinions shown (2/2)",{exact:true}).click();await p.getByRole("checkbox",{name:"Fall of Jerusalem and the First Temple · Alternate source"}).uncheck();await p.getByText("Opinions shown (1/2)",{exact:true}).waitFor();assert.equal(await p.getByText("Alternate source",{exact:true}).count(),0);await p.getByRole("button",{name:"Show all",exact:true}).click();await p.getByText("Opinions shown (2/2)",{exact:true}).waitFor();
    await p.getByRole("button",{name:"Add event",exact:true}).click();await p.getByLabel("Event title",{exact:true}).fill("Custom event λόγος");await p.getByLabel("Hebrew year (optional)").fill("5787");await p.getByRole("button",{name:"Save event",exact:true}).click();await p.getByText("Saved.",{exact:true}).waitFor();assert((await read()).events.some(e=>e.title==="Custom event λόγος"&&e.hebrewYear===5787&&e.startYear===null));
    await p.getByRole("button",{name:"Edit Custom event λόγος",exact:true}).click();await p.getByLabel("Event title",{exact:true}).fill("Revised custom event");await p.getByRole("button",{name:"Save event",exact:true}).click();await p.getByText("Saved.",{exact:true}).waitFor();assert((await read()).events.some(e=>e.title==="Revised custom event"));
    await p.getByRole("button",{name:"Remove Revised custom event",exact:true}).click();await p.getByRole("dialog",{name:"Remove timeline event?"}).getByRole("button",{name:"Remove",exact:true}).click();await p.getByText("Saved.",{exact:true}).waitFor();assert.equal((await read()).events.length,2);
    await p.getByRole("button",{name:"Rename timeline"}).click();await p.getByLabel("Timeline title",{exact:true}).fill("Rename canceled");await p.getByRole("button",{name:"Cancel",exact:true}).click();assert.equal((await read()).title,"Research תורה "+width);
    const v=await make(viewer,width),vp=await v.newPage();await vp.goto(path);await vp.getByRole("heading",{name:"Research תורה "+width}).waitFor();assert.equal(await vp.getByRole("button",{name:"Add event"}).count(),0);await v.close();
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await p.getByRole("button",{name:"Remove timeline",exact:true}).click();const dialog=p.getByRole("dialog",{name:"Remove timeline?"});await dialog.getByRole("button",{name:"Cancel",exact:true}).click();assert(await read());await p.getByRole("button",{name:"Remove timeline",exact:true}).click();await dialog.getByRole("button",{name:"Remove timeline",exact:true}).click();await p.getByText("Timeline removed.",{exact:true}).waitFor();assert.equal(await read(),undefined);await c.close();console.log(width,"private timeline CRUD/catalog/alternative/Hebrew display, viewer and cancel PASS");
  }
 }else if(translationFamilyFixture){
  const reader=slug=>base+"/projects/review-fixture/commentary/"+slug+"/1?edit="+(slug==='genesis'?verse.id:compareNtVerse.id),settings=base+"/projects/review-fixture?tab=settings";
  const records=()=>serial(()=>q("select e.id,e.work_id,e.display_name,e.base_edition,m.family_id from private.project_named_translation_editions e left join private.project_translation_family_members m on m.edition_id=e.id where e.project_id=$1 order by e.work_id",[project.id]));
  for(const width of [320,390,768,1280]){
   await serial(async()=>{await q("delete from private.project_translation_families where project_id=$1",[project.id]);await q("delete from private.project_named_translation_editions where project_id=$1",[project.id]);await q("delete from public.project_verse_translation_footnotes where project_id=$1",[project.id]);await q("delete from public.project_verse_translations where project_id=$1",[project.id]);await q("delete from public.project_translation_settings where project_id=$1",[project.id]);});
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});
   const dialog=()=>p.getByRole("dialog",{name:"Name this edited translation",exact:true}),editor=()=>p.getByRole("region",{name:"Translation editor",exact:true});
   await p.goto(reader('genesis'));await dialog().getByRole("textbox",{name:"Edited translation name"}).fill("Shared תורה "+width);await dialog().getByRole("button",{name:"Continue editing",exact:true}).click();await editor().getByRole("textbox",{name:"English translation",exact:true}).fill("Tanakh content "+width);await editor().getByRole("button",{name:"Save translation",exact:true}).click();await p.getByText("Translation saved.",{exact:true}).first().waitFor();const first=(await records())[0];assert(first.family_id);
   await p.goto(reader('matthew'));await dialog().waitFor();assert((await dialog().innerText()).includes("World English Bible"));await dialog().getByRole("radio",{name:/Reuse Shared תורה/}).check();await dialog().getByRole("button",{name:"Cancel",exact:true}).click();assert.equal((await records()).length,1);
   await p.goto(reader('matthew'));await dialog().getByRole("radio",{name:/Reuse Shared תורה/}).check();await dialog().getByRole("button",{name:"Continue editing",exact:true}).click();await editor().getByRole("textbox",{name:"English translation",exact:true}).fill("NT content "+width);await editor().getByRole("button",{name:"Save translation",exact:true}).click();await p.getByText("Translation saved.",{exact:true}).first().waitFor();const both=await records();assert.equal(both.length,2);assert.equal(both[0].family_id,both[1].family_id);assert.notEqual(both[0].id,both[1].id);
   await p.goto(settings);const region=p.getByRole("region",{name:"Shared translation names",exact:true});await region.getByRole("button",{name:/Edit shared translation name/}).click();await region.getByRole("textbox",{name:"Shared translation name"}).fill("Unified "+width);await region.getByRole("button",{name:"Save shared translation name"}).click();await region.getByText("Translation name saved.",{exact:true}).waitFor();assert((await records()).every(e=>e.display_name==="Unified "+width));assert.deepEqual((await records()).map(e=>e.id),both.map(e=>e.id));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(width===1280){const separate=region.getByRole("button",{name:"Separate New Testament",exact:true});await separate.click();await p.getByRole("dialog",{name:"Separate this collection?"}).getByRole("button",{name:"Separate collection"}).click();await region.getByText("Collection separated.",{exact:true}).waitFor();const separated=await records();assert.notEqual(separated[0].family_id,separated[1].family_id);await region.getByRole("button",{name:"Reuse a name for New Testament",exact:true}).click();await region.getByLabel("Existing translation").selectOption({label:"Unified "+width+" (Hebrew Bible)"});await region.getByRole("button",{name:"Link name",exact:true}).click();await p.getByRole("dialog",{name:"Use the same translation name?"}).getByRole("button",{name:"Link translation"}).click();await region.getByText("Translation names linked.",{exact:true}).waitFor();const relinked=await records();assert.equal(relinked[0].family_id,relinked[1].family_id);assert.deepEqual(relinked.map(e=>e.id),both.map(e=>e.id));}
   const v=await make(viewer,width),vp=await v.newPage();await vp.goto(settings);await vp.getByRole("region",{name:"Shared translation names",exact:true}).getByText("Unified "+width,{exact:true}).waitFor();assert.equal(await vp.getByRole("button",{name:/Edit shared translation name/}).count(),0);await v.close();await c.close();console.log(width,"explicit new/reuse/cancel, distinct edition IDs, shared rename, viewer PASS");
  }
 }else if(namedTranslationFixture){
  const reader=base+"/projects/review-fixture/commentary/genesis/1?edit="+verse.id;
  const settings=base+"/projects/review-fixture?tab=settings";
  const named=()=>serial(()=>first("select id,display_name,revision from private.project_named_translation_editions where project_id=$1 and work_id=$2",[project.id,book.work_id]));
  const savedText=()=>serial(()=>first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse.id]));
  for(const width of [320,390,768,1280]){
    await serial(async()=>{await q("delete from private.project_named_translation_editions where project_id=$1",[project.id]);await q("delete from public.project_verse_translation_footnotes where project_id=$1",[project.id]);await q("delete from public.project_verse_translations where project_id=$1",[project.id]);await q("delete from public.project_translation_settings where project_id=$1",[project.id]);});
    const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);
    await p.emulateMedia({colorScheme:width===390||width===1280?"dark":"light"});await p.goto(reader);
    let dialog=p.getByRole("dialog",{name:"Name this edited translation",exact:true});await dialog.waitFor();
    await dialog.getByRole("textbox",{name:"Edited translation name"}).fill("Canceled draft name");
    await dialog.getByRole("button",{name:"Cancel",exact:true}).click();await dialog.waitFor({state:"hidden"});
    assert.equal(await named(),undefined);assert.equal(await savedText(),undefined);
    await p.goto(reader);dialog=p.getByRole("dialog",{name:"Name this edited translation",exact:true});await dialog.waitFor();
    assert((await dialog.innerText()).includes("JPS 1917"));await dialog.getByRole("textbox",{name:"Edited translation name"}).fill("Named תורה "+width);
    await dialog.getByRole("button",{name:"Continue editing",exact:true}).click();
    const editor=p.getByRole("region",{name:"Translation editor",exact:true});await editor.waitFor();
    assert.equal(await named(),undefined);
    await editor.getByRole("textbox",{name:"English translation",exact:true}).fill("Edited λόγος "+width);
    await editor.getByRole("button",{name:"Save translation",exact:true}).click();await p.getByText("Translation saved.",{exact:true}).first().waitFor();
    const original=await named();assert.equal(original.display_name,"Named תורה "+width);assert.equal((await savedText()).body,"Edited λόγος "+width);
    await p.goto(reader);await editor.waitFor();assert.equal(await p.getByRole("dialog",{name:"Name this edited translation"}).count(),0);
    await p.goto(settings);const names=p.getByRole("region",{name:"Edited translations",exact:true});await names.waitFor();
    await names.getByRole("button",{name:/Edit .* translation name/}).click();const field=names.getByRole("textbox",{name:"Edited translation name"});
    await field.fill("Discard rename");await field.press("Escape");assert.equal((await named()).display_name,original.display_name);
    await names.getByRole("button",{name:/Edit .* translation name/}).click();await field.fill("Renamed "+width);await field.press("Enter");
    await names.getByText("Renamed "+width,{exact:true}).waitFor();await names.getByText("Saved.",{exact:true}).waitFor();const renamed=await named();assert.equal(renamed.id,original.id);assert.equal(renamed.display_name,"Renamed "+width);assert.equal((await savedText()).body,"Edited λόγος "+width);
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const vc=await make(viewer,width),vp=await vc.newPage();await vp.goto(settings);const vn=vp.getByRole("region",{name:"Edited translations",exact:true});await vn.getByText("Renamed "+width).waitFor();assert.equal(await vn.getByRole("button",{name:/Edit .* translation name/}).count(),0);await vc.close();await c.close();
    console.log(width,"first edit name/cancel, checked save, no second prompt, inline rename/Cancel, no manuscript change, viewer read-only PASS");
  }
 }else if(translationDraftFixture){
  const target=slug=>base+"/projects/"+slug+"/commentary/genesis/1?edit="+verse.id;
  const prefix="drashx:translation-draft:v1:";
  const drafts=p=>p.evaluate(prefix=>Object.keys(sessionStorage).filter(key=>key.startsWith(prefix)),prefix);
  const editor=p=>p.getByRole("region",{name:"Translation editor",exact:true});
  const body=p=>editor(p).getByRole("textbox",{name:"English translation",exact:true});
  const save=p=>editor(p).getByRole("button",{name:"Save translation",exact:true});
  const recover=p=>editor(p).getByRole("button",{name:"Recover draft",exact:true});
  const open=async(p,slug="review-fixture")=>{
   await p.goto(target(slug));const lock=p.getByRole("dialog",{name:/first edit locks/});
   await Promise.race([lock.waitFor(),editor(p).waitFor()]);if(await lock.isVisible())await lock.getByRole("button",{name:"Continue editing"}).click();
   await editor(p).waitFor();await body(p).waitFor();
  };
  const row=()=>serial(()=>first("select body,is_edited,updated_at::text revision from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse.id]));
  const sourceNotes=()=>serial(()=>q("select sort_order,body from public.project_verse_translation_footnotes where project_id=$1 and verse_id=$2 order by sort_order",[project.id,verse.id]));
  for(const width of [390,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390?"light":"dark"});
   await open(p);
   const prior=await row(),draft="Translation בְּרֵאשִׁית · λόγος "+width;
   if(prior){const remove=p.getByRole("dialog",{name:/Delete this footnote/});await body(p).fill(draft);if(await remove.isVisible())await remove.getByRole("button",{name:"Delete",exact:true}).click();}else await body(p).fill(draft);
   await body(p).press("End");await editor(p).getByRole("button",{name:"Add footnote",exact:true}).click();
   const note=p.getByRole("dialog",{name:"Add footnote",exact:true});await note.getByRole("textbox",{name:"Footnote text"}).fill("Source "+width+" שָׁלוֹם");await note.getByRole("button",{name:"Save footnote"}).click();await note.waitFor({state:"hidden"});
   await open(p);await recover(p).waitFor();assert(await save(p).isDisabled());await recover(p).click();assert((await body(p).innerText()).includes(draft));
   // Same-account alternate project does not see this draft; viewer has no editor.
   await open(p,"unshared-fixture");assert.equal(await recover(p).count(),0);
   const vc=await make(viewer,width),vp=await vc.newPage();await vp.goto(target("review-fixture"));await vp.getByRole("heading",{name:"Genesis 1",exact:true}).waitFor();assert.equal(await editor(vp).count(),0);await vc.close();
   await open(p);await recover(p).waitFor();await recover(p).click();assert((await body(p).innerText()).includes(draft));assert.deepEqual(await row(),prior,"Unsaved draft must not write");
   await save(p).click();await p.getByText("Translation saved.",{exact:true}).first().waitFor();const saved=await row();assert(saved.body.includes(draft));assert((await sourceNotes()).some(n=>n.body==="Source "+width+" שָׁלוֹם"));assert.equal((await drafts(p)).length,0);
   await open(p);await body(p).focus();await body(p).press("End");await p.keyboard.insertText(" Older draft");await p.waitForFunction(prefix=>Object.keys(sessionStorage).some(key=>key.startsWith(prefix)&&sessionStorage.getItem(key)?.includes("Older draft")),prefix);
   await serial(()=>actor(recipient,()=>q("select public.studio_save_translation_exact($1,'genesis',1,$2,'Contributor update','[]'::jsonb,'standard')",[project.id,verse.id])));
   await save(p).click();await p.getByText(/translation or source edition changed/i).waitFor();assert.equal((await row()).body,"Contributor update");
   await open(p);const review=editor(p).getByRole("button",{name:"Review draft text",exact:true});await review.waitFor();assert.equal(await recover(p).count(),0);assert(await save(p).isDisabled());await review.click();assert((await editor(p).getByRole("textbox",{name:"Recovered draft text"}).inputValue()).includes("Older draft"));
   // Force another account into the same tab without signout; the stored draft stays scoped.
   await c.addCookies([{name:"sb-127-auth-token",value:session(recipient),url:base}]);await open(p);assert.equal(await review.count(),0);
   await c.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await open(p);await review.waitFor();
   await editor(p).getByRole("button",{name:"Discard draft",exact:true}).click();assert.equal((await drafts(p)).length,0);assert((await body(p).innerText()).includes("Contributor update"));
   await body(p).fill("Discard me");await editor(p).getByRole("button",{name:"Cancel",exact:true}).click();const confirm=p.getByRole("dialog",{name:"Discard unsaved translation changes?"});await confirm.waitFor();await confirm.getByRole("button",{name:"Cancel",exact:true}).click();assert.equal(await body(p).innerText(),"Discard me");
   await editor(p).getByRole("button",{name:"Cancel",exact:true}).click();await confirm.getByRole("button",{name:"Discard draft"}).click();await editor(p).waitFor({state:"hidden"});assert.equal((await drafts(p)).length,0);
   await open(p);assert((await body(p).innerText()).includes("Contributor update"));
   if(width===1280){await body(p).fill("Signout clears translation draft");await p.waitForFunction(prefix=>Object.keys(sessionStorage).some(key=>key.startsWith(prefix)),prefix);await p.goto(base+"/settings");await p.getByRole("button",{name:"Log out",exact:true}).click();await p.waitForURL(url=>url.pathname==="/");assert.equal((await drafts(p)).length,0);}
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await c.close();console.log(width,"translation draft reload, Unicode/footnote, explicit save, stale contributor reject, actor/project/viewer isolation and cancel PASS");
  }
  const quota=await make(owner,390);
  await quota.addInitScript(prefix=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(String(key).startsWith(prefix))throw new DOMException("fixture quota","QuotaExceededError");return set.call(this,key,value);};},prefix);
  const qp=await quota.newPage();qp.setDefaultTimeout(25000);await open(qp);await body(qp).fill("Quota does not block an explicit save.");
  await editor(qp).getByText(/latest translation draft could not be stored/).waitFor();await save(qp).click();await qp.getByText("Translation saved.",{exact:true}).first().waitFor();assert.equal((await row()).body,"Quota does not block an explicit save.");
  await open(qp);const reset=editor(qp).getByRole("button",{name:"Reset to base English",exact:true});await reset.click();await qp.getByRole("dialog",{name:/Reset this verse to the base English translation/}).getByRole("button",{name:"Reset translation",exact:true}).click();await qp.getByText("Translation reset to base English.",{exact:true}).first().waitFor();assert.equal((await row()).is_edited,false);assert.deepEqual(await sourceNotes(),[]);
  await quota.close();console.log("Translation draft storage restrictions, explicit save and checked reset PASS");
  const lost=await make(owner,390),lp=await lost.newPage();lp.setDefaultTimeout(25000);await open(lp);await body(lp).fill("Saved but response lost — שָׁלוֹם");
  let intercepted=false;const matcher=url=>url.pathname.endsWith("/commentary/genesis/1");
  await lp.route(matcher,async route=>{if(!intercepted&&route.request().method()==="POST"&&route.request().headers()["next-action"]){intercepted=true;await route.fetch();await route.abort("failed");}else await route.continue();});
  await save(lp).click();await editor(lp).getByText(/change could not be saved/i).waitFor();assert(intercepted);const committed=await row();assert.equal(committed.body,"Saved but response lost — שָׁלוֹם");
  await lp.unroute(matcher);await open(lp);await editor(lp).getByRole("button",{name:"Review draft text",exact:true}).waitFor();assert.equal(await recover(lp).count(),0);assert(await save(lp).isDisabled());assert.deepEqual(await row(),committed);
  await editor(lp).getByRole("button",{name:"Discard draft",exact:true}).click();assert.equal((await drafts(lp)).length,0);await lost.close();console.log("Lost successful translation response preserves a stale read-only draft without overwriting the saved revision PASS");
 }else if(articleDraftFixture){
  const path="/projects/review-fixture/commentary/genesis/1/introductions/",newHref=path+"new?scope=chapter";
  const getDrafts=p=>p.evaluate(()=>Object.keys(sessionStorage).filter(key=>key.startsWith("drashx:article-draft:v1:")));
  const title=p=>p.getByRole("textbox",{name:"Title",exact:true});const body=p=>p.getByRole("textbox",{name:"Article text",exact:true});const save=p=>p.getByRole("button",{name:"Save article",exact:true});
  const recover=p=>p.getByRole("button",{name:"Recover draft",exact:true});
  const replaceBody=async(p,text)=>{await body(p).focus();await body(p).press("Control+A");if(text)await p.keyboard.insertText(text);else await p.keyboard.press("Backspace");};
  for(const width of [390,1280]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(25000);await p.emulateMedia({colorScheme:width===390?"light":"dark"});
   await p.goto(base+newHref);await title(p).waitFor();
   const newTitle=`Unsaved Hebrew article ${width}`,newBody="בְּרֵאשִׁית · λόγος · Unsaved article paragraph";
   await title(p).fill(newTitle);await body(p).fill(newBody);await body(p).press("Control+A");await p.getByRole("button",{name:"Italic",exact:true}).click();assert(await body(p).locator("em").count()>0);await p.getByRole("button",{name:"Editor options",exact:true}).click();await p.getByRole("checkbox",{name:"Hide title in PDF"}).check();
   await body(p).press("End");await p.getByRole("button",{name:"Add footnote",exact:true}).click();const foot=p.getByRole("dialog",{name:"Add footnote",exact:true});await foot.getByRole("textbox",{name:"Footnote text"}).fill("Source note שָׁלוֹם");await foot.getByRole("button",{name:"Save footnote"}).click();await foot.waitFor({state:"hidden"});
   // Immediate reload intentionally exercises the pagehide flush before debounce.
   await p.reload();await recover(p).waitFor();assert(await save(p).isDisabled());await recover(p).click();assert.equal(await title(p).inputValue(),newTitle);assert((await body(p).innerText()).includes(newBody));assert(await body(p).locator("em").count()>0);assert(await p.locator('input[name="hideTitle"]').isChecked());
   await p.getByText("Footnotes (1)",{exact:false}).first().click();await p.getByText("Source note שָׁלוֹם",{exact:true}).waitFor();
   assert.equal((await serial(()=>first("select count(*)::int n from public.chapter_intro_articles where title=$1",[newTitle]))).n,0,"Recovery must not save automatically");
   // New article scopes: same-account alternative project, and same project different scope.
   await p.goto(base+"/projects/unshared-fixture/commentary/genesis/1/introductions/new?scope=chapter");await title(p).waitFor();assert.equal(await recover(p).count(),0);assert.equal(await title(p).inputValue(),"");
   await p.goto(base+path+"new?scope=book");await title(p).waitFor();assert.equal(await recover(p).count(),0);
   await p.goto(base+newHref);await recover(p).waitFor();await recover(p).click();assert.equal(await title(p).inputValue(),newTitle);
   // Submit success removes only the matching draft.
   await save(p).click();await p.waitForURL(url=>/introductions\/\d+$/.test(url.pathname));const id=Number(new URL(p.url()).pathname.split("/").at(-1));
   const row=await serial(()=>first("select title,body,body_doc,hide_title from public.chapter_intro_articles where id=$1",[id]));assert.equal(row.title,newTitle);assert.equal(row.body,newBody);assert.equal(row.hide_title,true);assert(JSON.stringify(row.body_doc).includes("Source note שָׁלוֹם"));assert(JSON.stringify(row.body_doc).includes("italic"));assert.equal((await getDrafts(p)).length,0);
   const editHref=base+path+id+"?mode=edit";await p.goto(editHref);await title(p).fill("A changed draft title");const footnoteRemoval=p.waitForEvent("dialog").then(async d=>{assert.match(d.message(),/Delete this footnote/);await d.accept();});await replaceBody(p,"Temporary private draft edits: Ελληνικά");await footnoteRemoval;assert.equal((await body(p).innerText()).trim(),"Temporary private draft edits: Ελληνικά");
   await p.reload();await recover(p).waitFor();await recover(p).click();assert.equal(await title(p).inputValue(),"A changed draft title");assert.equal((await body(p).innerText()).trim(),"Temporary private draft edits: Ελληνικά");
   // Failed server validation does not clear the title-only or empty-text draft.
   await replaceBody(p,"");await save(p).click();await p.getByText("Enter article text.",{exact:false}).waitFor();assert.equal((await getDrafts(p)).length,1);await p.reload();await recover(p).waitFor();await recover(p).click();assert.equal(await title(p).inputValue(),"A changed draft title");
   await replaceBody(p,"Stale draft body");await p.waitForFunction(()=>Object.keys(sessionStorage).some(key=>key.includes(":article:")&&sessionStorage.getItem(key)?.includes("Stale draft body")));
   await serial(()=>actor(owner,()=>q("update public.chapter_intro_articles set title='Concurrent saved revision' where id=$1",[id])));
   await p.reload();const review=p.getByRole("button",{name:"Review draft text",exact:true});await review.waitFor();assert.equal(await recover(p).count(),0);assert(await save(p).isDisabled());await review.click();assert((await p.getByRole("textbox",{name:"Recovered draft text",exact:true}).inputValue()).includes("Stale draft body"));
   const readOnly=await make(viewer,width),v=await readOnly.newPage();await v.goto(editHref);await v.getByRole("heading",{name:"Concurrent saved revision",exact:true}).waitFor();assert.equal(await v.getByRole("button",{name:"Recover draft"}).count(),0);assert.equal(await v.getByRole("button",{name:"Save article"}).count(),0);await readOnly.close();
   if(width===1280){
    // Force an account change in the same tab without normal sign-out to prove
    // actor-scoped recovery cannot surface the other account's local draft.
    await c.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);await p.goto(editHref);await p.getByRole("heading",{name:"Concurrent saved revision",exact:true}).waitFor();assert.equal(await p.getByRole("button",{name:"Review draft text"}).count(),0);assert(!(await p.locator("body").innerText()).includes("Stale draft body"));
    await c.addCookies([{name:"sb-127-auth-token",value:session(owner),url:base}]);await p.goto(editHref);await review.waitFor();
   }
   await p.getByRole("button",{name:"Discard draft",exact:true}).click();assert.equal(await title(p).inputValue(),"Concurrent saved revision");assert.equal((await getDrafts(p)).length,0);
   await title(p).fill("Explicitly discarded draft");await p.getByRole("button",{name:"Cancel",exact:true}).click();const confirm=p.getByRole("dialog",{name:"Discard unsaved article changes?"});await confirm.waitFor();await confirm.getByRole("button",{name:"Cancel",exact:true}).click();assert.equal(await title(p).inputValue(),"Explicitly discarded draft");
   await p.getByRole("button",{name:"Cancel",exact:true}).click();await confirm.getByRole("button",{name:"Discard draft",exact:true}).click();await p.getByRole("heading",{name:"Concurrent saved revision",exact:true}).waitFor();await p.goto(editHref);await title(p).waitFor();assert.equal(await recover(p).count(),0);assert.equal(await title(p).inputValue(),"Concurrent saved revision");assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.equal((await serial(()=>first("select title from public.chapter_intro_articles where id=$1",[id]))).title,"Concurrent saved revision");
   if(width===1280){
    await title(p).fill("Signout clears this article draft");await p.waitForFunction(()=>Object.keys(sessionStorage).some(key=>key.startsWith("drashx:article-draft:v1:")&&sessionStorage.getItem(key)?.includes("Signout clears")));
    await p.goto(base+"/settings");await p.getByRole("button",{name:"Log out",exact:true}).click();await p.waitForURL(url=>url.pathname==="/");assert.equal((await getDrafts(p)).length,0);
   }
   await c.close();console.log(width,"article new/existing reload, explicit recovery/discard, Unicode/formatting/footnote, stale revision, failed save, project/scope/viewer isolation PASS");
  }
  const blocked=await make(owner,390);await blocked.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(String(k).startsWith("drashx:article-draft:v1:"))throw new DOMException("Synthetic draft quota exceeded","QuotaExceededError");return original.call(this,k,v);};});
  const p=await blocked.newPage();p.setDefaultTimeout(25000);await p.goto(base+newHref);await title(p).fill("Quota fixture");await body(p).fill("Save still works when tab storage is blocked");await p.getByText(/latest draft could not be stored/).waitFor();await save(p).click();await p.waitForURL(url=>/introductions\/\d+$/.test(url.pathname));assert.equal((await getDrafts(p)).length,0);await blocked.close();console.log("Normal signout clears drafts; unavailable storage warns without blocking legitimate save PASS");
  const ambiguous=await make(owner,390),ap=await ambiguous.newPage();ap.setDefaultTimeout(25000);await ap.goto(base+newHref);await title(ap).fill("Unconfirmed save fixture");await body(ap).fill("The server receives this note but the response is dropped.");let intercepted=false;
  const routeMatcher=url=>url.pathname.endsWith("/introductions/new");await ap.route(routeMatcher,async route=>{if(!intercepted&&route.request().method()==="POST"&&route.request().headers()["next-action"]){intercepted=true;await route.fetch();await route.abort("failed");}else await route.continue();});
  await save(ap).click();await ap.getByText("A previous save may have reached the server.",{exact:false}).waitFor();assert(intercepted);assert.equal((await serial(()=>first("select count(*)::int n from public.chapter_intro_articles where title='Unconfirmed save fixture'"))).n,1);
  await ap.unroute(routeMatcher);await ap.reload();await ap.getByText("We could not confirm a previous save.",{exact:false}).waitFor();await recover(ap).waitFor();await ap.getByRole("button",{name:"Discard draft",exact:true}).click();assert.equal((await getDrafts(ap)).length,0);assert.equal((await serial(()=>first("select count(*)::int n from public.chapter_intro_articles where title='Unconfirmed save fixture'"))).n,1);await ambiguous.close();console.log("Lost successful new-article response: persisted uncertainty and no duplicate automatic save PASS");
 }else if(articleTableFixture&&process.env.DRASHX_ARTICLE_REFERENCES==="1"){
  // Article references and footnotes (#285): insert at the caret, save, follow, reopen, rename and delete the target.
  const href=base+"/projects/review-fixture/commentary/genesis/1/introductions/",width=Number(process.env.DRASHX_TEST_WIDTH||390),dark=process.env.DRASHX_TEST_DARK==="1",rtl=process.env.DRASHX_TEST_RTL==="1";
  const project=await serial(()=>first("select id from public.projects where slug='review-fixture'")),chapter=await serial(()=>first("select ch.id from public.chapters ch join public.books b on b.id=ch.book_id where b.slug='genesis' and ch.number=1"));
  const add=(title,body)=>serial(()=>first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,$3,$4) returning id",[project.id,chapter.id,title,body]));
  const target=await add("Creation overview","Target text"),other=await add("בראשית essay","Other text");
  const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(30000);await p.emulateMedia({colorScheme:dark?"dark":"light"});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  if(rtl)await p.addInitScript(()=>addEventListener("DOMContentLoaded",()=>{document.documentElement.dir="rtl";}));
  const main=p.locator("main:visible"),text=p.getByRole("textbox",{name:"Article text",exact:true}),tool=name=>p.getByRole("button",{name,exact:true}).filter({visible:true});
  const flat=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  const shot=async name=>{if(process.env.DRASHX_TEST_SHOTS)await p.screenshot({path:`${process.env.DRASHX_TEST_SHOTS}/${name}-${width}${dark?"-dark":""}${rtl?"-rtl":""}.png`});};
  await p.goto(href+"new?scope=chapter");await text.waitFor();await p.waitForTimeout(600);
  await p.getByRole("textbox",{name:"Title",exact:true}).fill("Citing article");
  await text.click();await p.keyboard.type("See for more.");
  for(let i=0;i<" for more.".length;i++)await p.keyboard.press("ArrowLeft");
  await p.keyboard.type(" ");
  // Icon only, named, and a full touch target.
  for(const name of ["Insert article reference","Add footnote"]){
    const button=tool(name);await button.scrollIntoViewIfNeeded();const box=await button.boundingBox();
    assert(box.height>=44&&(width>=1024||box.width>=44),name+" target "+JSON.stringify(box));
    assert.equal((await button.innerText()).trim(),"");assert.equal(await button.getAttribute("title"),name);assert.equal(await button.locator("svg").count(),1);
  }
  // Keyboard only: open, search, choose; the cursor goes on after the reference.
  await tool("Insert article reference").focus();await p.keyboard.press("Enter");
  const find=p.getByRole("combobox",{name:"Find an article in this project"});await find.waitFor();
  await p.getByRole("option",{name:/Creation overview/}).waitFor();assert.equal(await p.getByRole("option").count(),2);
  await p.keyboard.press("Escape");assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("aria-label")),"Insert article reference");
  await p.keyboard.press("Enter");await find.waitFor();await p.keyboard.type("creation");
  await p.waitForFunction(()=>document.querySelectorAll('[role="option"]').length===1);assert(await flat());await shot("picker");
  await p.keyboard.press("Enter");await p.waitForTimeout(150);
  assert(await text.evaluate(el=>el===document.activeElement),"choosing returns to the text");
  await p.keyboard.press("Backspace");
  assert.equal(await text.locator("> p").first().innerText(),"See Creation overview for more.","inserted at the caret");
  await p.keyboard.press("Control+End");
  await tool("Add footnote").scrollIntoViewIfNeeded();await tool("Add footnote").focus();await p.keyboard.press("Enter");
  await p.getByRole("textbox",{name:"Footnote text"}).waitFor();await p.waitForTimeout(150);await p.keyboard.insertText("First note שלום");
  await p.keyboard.press("Tab");await p.getByRole("dialog").getByRole("button",{name:/Add footnote|Save footnote/}).click();await p.waitForTimeout(200);
  assert(await flat());await shot("reference-editor");
  await tool("Save article").click();await p.waitForURL(u=>/introductions\/\d+$/.test(u.pathname));
  const id=Number(new URL(p.url()).pathname.split("/").at(-1)),stored=()=>serial(()=>first("select body,body_doc from public.chapter_intro_articles where id=$1",[id]));
  assert.equal((await stored()).body,"See Creation overview for more.");
  // Reader: a link to the article, and numbers that lead to the note and back.
  const link=main.getByRole("link",{name:"Creation overview",exact:true}),marker=main.getByRole("link",{name:"Footnote 1",exact:true});
  await link.waitFor();assert.equal(await link.getAttribute("href"),"/projects/review-fixture/articles/"+target.id);await p.waitForTimeout(600);
  await marker.focus();await p.keyboard.press("Enter");const back=main.getByRole("link",{name:"Back to footnote 1 in the text"});await back.waitFor({state:"visible"});
  assert.match(await main.locator("#article-footnote-1").innerText(),/First note שלום/);assert(await flat());await shot("reference-reader");
  const {default:axe}=await import("axe-core");await p.evaluate(axe.source);
  assert.deepEqual(await main.evaluate(async el=>(await globalThis.axe.run(el,{rules:{"target-size":{enabled:false}}})).violations.map(v=>v.id+": "+v.nodes[0].html.slice(0,160))),[]);
  await back.click();assert.equal(new URL(p.url()).hash,"#article-footnote-1-text");
  await p.goto(base+"/projects/review-fixture/articles/"+target.id);await main.getByText("Target text").first().waitFor();
  // Reopen, edit the note, and pick up the target's new title.
  await serial(()=>q("update public.chapter_intro_articles set title='Creation renamed' where id=$1",[target.id]));
  await p.goto(href+id+"?mode=edit");await text.getByText("Creation overview").waitFor();await p.waitForTimeout(600);
  const list=main.getByText(/^Footnotes \(1\)$/);if(await list.count()&&!await tool("Edit footnote 1").count())await list.first().click();
  await tool("Edit footnote 1").click();await p.getByRole("textbox",{name:"Footnote text"}).waitFor();await p.waitForTimeout(150);await p.keyboard.press("Control+End");await p.keyboard.insertText(" edited");
  await p.getByRole("dialog").getByRole("button",{name:/Save|Update/}).click();await p.waitForTimeout(150);
  await tool("Save article").click();await main.getByRole("link",{name:"Creation renamed",exact:true}).waitFor();
  assert.equal((await stored()).body,"See Creation renamed for more.");assert.match(JSON.stringify((await stored()).body_doc),/First note שלום edited/);
  // A deleted target keeps its words, opens nothing, and must be removed before the next save.
  await serial(()=>q("delete from public.chapter_intro_articles where id=$1",[target.id]));
  const gone=await p.request.get(base+"/projects/review-fixture/articles/"+target.id);assert.equal(gone.status(),404);assert.doesNotMatch(await gone.text(),/Creation|Target/);
  await p.goto(href+id+"?mode=edit");await text.getByText("Creation renamed").waitFor();await p.waitForTimeout(600);await text.click();await p.keyboard.press("Control+End");await p.keyboard.type("!");
  await tool("Save article").click();await p.getByText("“Creation renamed” is no longer available in this project.",{exact:false}).first().waitFor();
  assert.equal((await stored()).body,"See Creation renamed for more.","nothing is saved");assert(await flat());await shot("reference-deleted");
  // Commentary uses the same tools and the same check.
  if(width>=1024){
    await p.goto(base+"/projects/review-fixture/commentary/genesis/1");await p.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).waitFor();await p.waitForTimeout(800);
    await p.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
    await p.getByRole("button",{name:/^Add commentary/}).filter({visible:true}).first().click();
    const pane=p.getByRole("region",{name:"Add commentary editor"}),note=pane.getByRole("textbox",{name:"Commentary",exact:true});await note.click();await p.keyboard.type("Compare ");
    for(const name of ["Insert article reference","Add footnote"]){const button=pane.getByRole("button",{name,exact:true});assert.equal((await button.innerText()).trim(),"");assert.equal(await button.getAttribute("title"),name);}
    await pane.getByRole("button",{name:"Insert article reference",exact:true}).click();await p.getByRole("option",{name:/essay/}).click();
    await serial(()=>q("update public.chapter_intro_articles set title='Essay renamed' where id=$1",[other.id]));
    await pane.getByRole("button",{name:"Save commentary",exact:true}).click();await p.getByRole("link",{name:"Essay renamed",exact:true}).filter({visible:true}).first().waitFor();
    const saved=await serial(()=>first("select body,body_doc from public.commentaries where project_id=$1 order by id desc limit 1",[project.id]));
    assert.equal(saved.body,"Compare Essay renamed");assert(JSON.stringify(saved.body_doc).includes(`"articleId":${other.id}`)||JSON.stringify(saved.body_doc).includes(`"articleId": ${other.id}`));
  }
  assert.deepEqual(errors,[]);await c.close();
  console.log(`${width} article references${dark?" dark":""}${rtl?" RTL":""} PASS`);
 }else if(articleTableFixture){
  // Article tables (#284): insert, move, change, paste, save, read and reopen through the real action and database.
  const href=base+"/projects/review-fixture/commentary/genesis/1/introductions/",width=Number(process.env.DRASHX_TEST_WIDTH||390),dark=process.env.DRASHX_TEST_DARK==="1",rtl=process.env.DRASHX_TEST_RTL==="1";
  const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(30000);await p.emulateMedia({colorScheme:dark?"dark":"light"});
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  if(rtl)await p.addInitScript(()=>addEventListener("DOMContentLoaded",()=>{document.documentElement.dir="rtl";}));
  const text=p.getByRole("textbox",{name:"Article text",exact:true}),option=name=>p.getByRole("button",{name,exact:true}).filter({visible:true});
  const cells=()=>text.locator("tr").evaluateAll(rows=>rows.map(row=>[...row.children].map(cell=>cell.textContent)));
  const flat=()=>p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  const shot=async name=>{if(process.env.DRASHX_TEST_SHOTS)await p.screenshot({path:`${process.env.DRASHX_TEST_SHOTS}/${name}-${width}${dark?"-dark":""}${rtl?"-rtl":""}.png`});};
  await p.goto(href+"new?scope=chapter");await text.waitFor();await p.waitForTimeout(600);
  await p.getByRole("textbox",{name:"Title",exact:true}).fill("Word table");
  await text.click();await p.keyboard.type("Before");
  const insert=option("Insert table");await insert.scrollIntoViewIfNeeded();await insert.focus();await p.keyboard.press("Enter");
  await text.locator("table").waitFor();
  assert.deepEqual(await cells(),[["","",""],["","",""],["","",""]]);await p.waitForTimeout(150);
  assert.equal(await option("Add row").count(),0,"inserting does not open the options");
  assert.equal(await text.locator("th[scope=col]").count(),3);
  // The cursor is in the first cell, and Tab walks the cells.
  for(const word of ["Hebrew","Greek","Meaning","בְּרֵאשִׁית","ἐν ἀρχῇ","In the beginning"]){await p.keyboard.insertText(word);await p.keyboard.press("Tab");}
  for(const word of ["שלום","εἰρήνη","peace"]){await p.keyboard.insertText(word);if(word!=="peace")await p.keyboard.press("Tab");}
  await p.keyboard.press("Tab");assert.equal((await cells()).length,4,"Tab after the last cell adds a row");
  await p.keyboard.press("Shift+Tab");await p.keyboard.type("!");assert.equal((await cells())[2][2],"!","Shift+Tab selects the cell before");
  await p.keyboard.press("Control+z");
  for(const name of ["Heading","Subheading","Bulleted list","Ordered list"])assert(await p.getByRole("button",{name,exact:true}).isDisabled(),name+" is off in a cell");
  // Keyboard: Alt+F10 reaches the options, Escape returns to the cell.
  await p.keyboard.press("Alt+F10");assert.equal(await p.evaluate(()=>document.activeElement.getAttribute("aria-label")),"Table options");
  await p.keyboard.press("Enter");await option("Add row").waitFor();await p.waitForTimeout(150);
  assert.equal(await p.evaluate(()=>document.activeElement.textContent),"Add row");
  assert(await flat());await shot("options");
  const box=await option("Add row").boundingBox();assert(box.height>=44&&box.x>=0&&box.x+box.width<=width);
  await option("Delete table").focus();await p.keyboard.press("Escape");await p.waitForTimeout(150);
  assert(await text.evaluate(el=>el===document.activeElement),"Escape returns to the text");
  // Pointer: the options keep the cursor in the cell and stay open for the next change.
  const options=option("Table options"),press=async name=>{const b=option(name);if(!await b.count()){await options.click();await b.waitFor();}await b.click();await p.waitForTimeout(60);};
  const kept=await cells(),undo=async()=>{await p.keyboard.press("Control+z");await p.keyboard.press("Control+z");assert.deepEqual(await cells(),kept,"undo restores the table");};
  await press("Add column");assert((await cells()).every(row=>row.length===4));assert.equal(await text.locator("th").count(),4);
  await press("Delete column");assert((await cells()).every(row=>row.length===3));await undo();
  await press("Add row");assert.equal((await cells()).length,5);await press("Delete row");assert.equal((await cells()).length,4);await undo();
  await press("Heading row");assert.equal(await text.locator("th").count(),0);await press("Heading row");assert.equal(await text.locator("th").count(),3);
  await p.keyboard.press("Escape");
  // Merged and oversized pasted tables.
  const paste=html=>text.evaluate((el,html)=>{const data=new DataTransfer();data.setData("text/html",html);el.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}));},html);
  await text.locator("> p").last().click();
  await paste("<table><tr><th colspan=2>Merged</th></tr><tr><td>one</td><td>two</td></tr></table>");
  await text.locator("table").nth(1).waitFor();assert.deepEqual(await text.locator("table").nth(1).locator("tr").evaluateAll(rows=>rows.map(row=>[...row.children].map(cell=>cell.textContent))),[["Merged",""],["one","two"]]);
  await text.locator("> p").last().click();
  await paste("<table><tr>"+"<td>x</td>".repeat(9)+"</tr></table>");
  await p.getByText("Tables can have up to 8 columns and 50 rows.",{exact:true}).first().waitFor();assert.equal(await text.locator("table").count(),2);await p.getByRole("button",{name:"Dismiss notification"}).first().click();
  // The first table grows to its widest: only the table scrolls.
  await text.locator("table").first().locator("td").last().click();
  for(let i=0;i<5;i++)await press("Add column");
  assert.equal(await option("Add column").getAttribute("aria-disabled"),"true");await p.keyboard.press("Escape");
  assert(await flat(),"the page never scrolls sideways");await shot("editor");
  const before=await cells();
  await p.getByRole("button",{name:"Save article",exact:true}).click();await p.waitForURL(u=>/introductions\/\d+$/.test(u.pathname));
  const id=Number(new URL(p.url()).pathname.split("/").at(-1));
  const table=p.getByRole("group",{name:"Table",exact:true}).filter({visible:true}).first();await table.waitFor();await p.waitForTimeout(600);
  const seen=await table.evaluate(el=>({cells:[...el.querySelectorAll("tr")].map(row=>[...row.children].map(cell=>cell.textContent)),scroll:el.scrollWidth>el.clientWidth,
    sides:[...el.querySelectorAll("tbody tr:first-child p")].slice(0,3).map(line=>line.dir),dir:el.dir,start:el.scrollLeft===0&&el.querySelector("tr>*").getBoundingClientRect().left>=el.getBoundingClientRect().left-1,scope:el.querySelectorAll("thead th[scope=col]").length}));
  assert.deepEqual(seen.cells,before.slice(0,seen.cells.length));assert.deepEqual(seen.sides,["rtl","ltr","ltr"]);assert.equal(seen.dir,"ltr");assert(seen.start,"the first column shows first");assert.equal(seen.scope,3,"only named headings are headings");
  if(width<768)assert(seen.scroll,"a wide table scrolls on its own");
  if(width>=1024)assert(await table.evaluate(el=>{const side=[...document.querySelectorAll("h2")].find(h=>/Project disc/.test(h.textContent)&&h.getClientRects().length)?.getBoundingClientRect();return !side||el.getBoundingClientRect().right<=side.left;}),"the table stays in its column");
  assert(await flat());await table.scrollIntoViewIfNeeded();await shot("article");
  const {default:axe}=await import("axe-core");await p.evaluate(axe.source);
  const found=await table.evaluate(async el=>(await globalThis.axe.run(el)).violations.map(v=>v.id+": "+v.nodes[0].html.slice(0,160)));assert.deepEqual(found,[]);
  const stored=await serial(()=>first("select body,body_doc from public.chapter_intro_articles where id=$1",[id]));
  assert(stored.body.includes("בְּרֵאשִׁית\nἐν ἀρχῇ\nIn the beginning"));assert.equal(JSON.stringify(stored.body_doc).includes("colspan"),false);
  await p.goto(href+id+"?mode=edit");await text.locator("table").first().waitFor();assert.deepEqual(await cells(),before,"reopened unchanged");await p.waitForTimeout(600);
  assert.equal(await p.locator("[data-dx-authoring-editor]").getAttribute("data-dx-authoring-dirty"),"false");
  await text.locator("table").first().locator("td").first().click();await press("Delete table");assert.equal(await text.locator("table").count(),1);
  assert.deepEqual(errors,[]);await c.close();
  console.log(`${width} article tables${dark?" dark":""}${rtl?" RTL":""} PASS`);
 }else if(articleLimitFixture||articleLimitLegacyFixture||articleLimitGateOffFixture){
  const href=base+"/projects/review-fixture/commentary/genesis/1/introductions/";
  const newHref=href+"new?scope=chapter";
  const open=async(id,width,url)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(60000);await p.goto(url);return{c,p};};
  const count=p=>p.getByLabel("Article character count",{exact:true});
  const body=p=>p.getByRole("textbox",{name:"Article text",exact:true});
  const save=p=>p.getByRole("button",{name:"Save article",exact:true});
  const fill=async(p,text,n,cap,replace=false)=>{if(replace){await body(p).focus();await body(p).press("Control+A");await p.keyboard.insertText(text);}else await body(p).fill(text);try{await p.getByText(n.toLocaleString("en-US")+" / "+cap.toLocaleString("en-US")+" characters",{exact:true}).waitFor({timeout:12000});}catch(e){const actual=await body(p).innerText();console.log("Article count diagnostic",{expected:n,expectedCap:cap,actual:await count(p).innerText(),actualPoints:[...actual.trim()].length,head:actual.slice(0,15),tail:actual.slice(-15)});throw e;}const viewport=await p.evaluate(()=>({width:innerWidth,layout:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,screen:screen.width}));assert(viewport.scroll<=viewport.layout+1&&viewport.width<=viewport.layout+1,"No article horizontal overflow: "+JSON.stringify(viewport));};
  const clickSave=async(p)=>{
   try{await save(p).click({timeout:15000});}
   catch(e){
    console.log("Article save geometry",await save(p).evaluate(el=>{const r=el.getBoundingClientRect(),foot=el.parentElement?.parentElement,f=foot?.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {r:r.toJSON(),f:f?.toJSON(),hit:hit?.tagName,hitClass:hit?.className,position:foot&&getComputedStyle(foot).position,z:foot&&getComputedStyle(foot).zIndex,bodyScroll:document.documentElement.scrollHeight,scrollY,innerHeight,active:document.activeElement?.tagName};}));
    await p.screenshot({path:"/tmp/drashx-articlecap-save-diagnostic.png"}).catch(()=>{});throw e;
   }
  };
  const submitted=async(p)=>{await clickSave(p);await p.waitForURL(u=>/introductions\/\d+$/.test(u.pathname));return Number(new URL(p.url()).pathname.split("/").at(-1));};
  const error=async(p,text)=>{await clickSave(p);await p.getByText(text,{exact:false}).waitFor();};
  if(articleLimitLegacyFixture||articleLimitGateOffFixture){
   const {c,p}=await open(owner,390,newHref);await p.getByRole("textbox",{name:"Title",exact:true}).fill("Compatibility");
   await fill(p,"a".repeat(20001),20001,20000);await error(p,"up to 20,000 characters");
   assert.equal((await serial(()=>first("select count(*) n from public.chapter_intro_articles where title='Compatibility'"))).n,0);
   assert.equal((await body(p).innerText()).length,20001);await fill(p,"a".repeat(20000),20000,20000);await submitted(p);await c.close();
   console.log("Article limits old/paused schema actual 20k save and preserved over-limit draft PASS");
  }else{
   const astralOnly=process.env.DRASHX_ARTICLE_LIMIT_ASTRAL_ONLY==="1",expiryOnly=process.env.DRASHX_ARTICLE_LIMIT_EXPIRY_ONLY==="1";
   if(!astralOnly&&!expiryOnly){
   const free=await open(owner,320,newHref),p=free.p;await p.getByRole("textbox",{name:"Title",exact:true}).fill("Free article");
   const freeBody="a".repeat(49999)+"😀",tooLong=freeBody+"x";
   await fill(p,tooLong,50001,50000);await error(p,"up to 50,000 characters");
   assert.equal((await body(p).innerText()).length,tooLong.length);
   await fill(p,freeBody,50000,50000);const freeId=await submitted(p);
   assert.equal((await serial(()=>first("select char_length(body) n from public.chapter_intro_articles where id=$1",[freeId]))).n,50000);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await free.c.close();
   console.log("320 free 50k actual Unicode editor/save, rejection and draft retention PASS");
   }
   await serial(()=>q("update auth.users set raw_app_meta_data=$2::jsonb where id=$1",[owner,JSON.stringify({drashx_author_pro_until:new Date(Date.now()+86400000).toISOString()})]));
   let longId;
   if(expiryOnly){const text="a ".repeat(74999)+"😀x";longId=(await serial(()=>actor(owner,()=>first("insert into public.chapter_intro_articles(project_id,chapter_id,scope,title,body,body_doc) values($1,$2,'chapter','Pro article',$3,$4::jsonb) returning id",[project.id,chapter.id,text,JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text}]}]})])))).id;}else{
   const pro=await open(owner,390,newHref),pp=pro.p;await pp.getByRole("textbox",{name:"Title",exact:true}).fill("Pro article");
   const proBody=astralOnly?(("😀".repeat(49)+" ").repeat(3000).slice(0,-1)+"😀"):"a ".repeat(74999)+"😀"+"x";
   await fill(pp,proBody+"b",150001,150000);await error(pp,"up to 150,000 characters");
   assert.equal((await body(pp).innerText()).length,proBody.length+1);
   await fill(pp,proBody,150000,150000);longId=await submitted(pp);
   assert.equal((await serial(()=>first("select char_length(body) n from public.chapter_intro_articles where id=$1",[longId]))).n,150000);
   await pp.goto(href+longId+"?mode=edit");await count(pp).waitFor();await body(pp).waitFor();assert.equal((await body(pp).innerText()).length,proBody.length);await pro.c.close();
   console.log("390 verified Pro 150k actual server action, over-limit retention, save/reopen PASS",astralOnly?"(147001 supplementary Unicode characters)":"");
   }
   if(!astralOnly){
   await serial(()=>q("update auth.users set raw_app_meta_data='{}'::jsonb where id=$1",[owner]));
   const ex=await open(owner,1280,href+longId+"?mode=edit"),ep=ex.p;
   await ep.getByText(/limit is 50,000 characters/).waitFor();
   await fill(ep,"a ".repeat(60000-1)+"bc",120000,150000,true);await clickSave(ep);await ep.getByRole("button",{name:"Edit article",exact:true}).waitFor();
   assert.equal((await serial(()=>first("select char_length(body) n from public.chapter_intro_articles where id=$1",[longId]))).n,120000);
   await ep.goto(href+longId+"?mode=edit");await fill(ep,"a ".repeat(60000)+"b",120001,120000,true);await error(ep,"without increasing");
   // Current saved revision, not the page's stale count, guards the write.
   await serial(()=>actor(owner,()=>q("update public.chapter_intro_articles set title='Concurrent change' where id=$1",[longId])));
   await fill(ep,"a ".repeat(59999)+"bc",120000,120000,true);await error(ep,"changed elsewhere");
   assert.equal((await serial(()=>first("select title from public.chapter_intro_articles where id=$1",[longId]))).title,"Concurrent change");
   assert(await ep.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await ex.c.close();
   const v=await open(viewer,390,href+longId);await v.p.getByRole("heading",{name:"Concurrent change",exact:true}).waitFor();assert.equal(await body(v.p).count(),0);assert.equal(await v.p.getByRole("button",{name:"Edit article",exact:true}).count(),0);await v.c.close();
   console.log("1280 expired Pro non-growth, persisted limit, CAS draft retention and viewer protection PASS");
   }
  }
 }else if(profilePromptFixture){
  const axeSource=await readFile("node_modules/axe-core/axe.min.js","utf8");
  const privacyVersion=(await first("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1")).version;
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict(version) do nothing",[privacyVersion]);
  await q("update public.profiles set collaboration_name='Prompt fixture' where id=$1",[recipient]);
  const handle=(await serial(()=>actor(recipient,()=>first("select public.my_username_status() data")))).data.handle;
  const reset=(withDraft=false)=>serial(async()=>{
   await q("delete from public.public_profile_drafts where user_id=$1",[recipient]);await q("delete from private.profile_publish_prompt_answers where user_id=$1",[recipient]);
   await q("update private.username_reservations set was_public=false where user_id=$1",[recipient]);promptAnswers.length=0;failPromptAnswer=false;
   if(withDraft)await actor(recipient,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name,bio,status,show_bio_public,religion) values($1,$2,'Draft name','Shown bio','Hidden status',true,'Hidden religion')",[recipient,handle]));
  });
  const state=()=>serial(()=>first("select published,search_discoverable,public_name,show_bio_public,show_status_public from public.public_profile_drafts where user_id=$1",[recipient]));
  const answer=()=>serial(async()=>(await first("select choice from private.profile_publish_prompt_answers where user_id=$1",[recipient]))?.choice??null);
  const anyone=()=>serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle]))).then(row=>row.data);
  for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"light"],[1280,"dark"]]){
   await reset(true);
   const c=await make(recipient,width),p=await c.newPage();p.setDefaultTimeout(15000);await p.emulateMedia({colorScheme:scheme});
   const dialog=p.getByRole("dialog",{name:"Publish your profile?",exact:true}),keep=dialog.getByRole("button",{name:"Keep private",exact:true}),publish=dialog.getByRole("button",{name:"Publish & show in search",exact:true});
   const quiet=async why=>{await p.goto(base+"/profile/view");await p.getByText("Only you can see this.",{exact:true}).waitFor();await sleep(900);assert.equal(await dialog.count(),0,why);};
   await p.goto(base+"/profile/view");await dialog.waitFor();await sleep(300);
   // Says exactly what becomes public, and nothing that stays hidden.
   await dialog.getByText("Draft name",{exact:true}).waitFor();await dialog.getByText("@"+handle,{exact:true}).waitFor();
   assert.deepEqual(await dialog.getByRole("list",{name:"Also shown"}).getByRole("listitem").allInnerTexts(),["Join date","Bio"]);
   const [a,b]=[await keep.boundingBox(),await publish.boundingBox()];
   assert(a.height>=44&&b.height>=44&&Math.abs(a.width-b.width)<1,"the two answers are not equal");assert.equal(await keep.getAttribute("class"),await publish.getAttribute("class"));
   assert(a.x>=0&&b.x+b.width<=width&&Math.max(a.y+a.height,b.y+b.height)<=860);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.evaluate(axeSource);assert.deepEqual(await p.evaluate(async()=>(await window.axe.run(document.querySelector("dialog[open]"))).violations.map(v=>v.id)),[]);
   if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/prompt-"+width+".png"});
   // Escape keeps it private, is remembered, and is never asked again.
   await p.keyboard.press("Escape");await dialog.waitFor({state:"detached"});for(let i=0;i<40&&!await answer();i++)await sleep(50);
   assert.equal(await answer(),"private");assert.equal((await state()).published,false);assert.equal(await anyone(),null);await quiet("asked twice");
   // The Keep private button and a tap outside do the same; a lost answer says so and asks again.
   await reset(true);failPromptAnswer=true;await p.goto(base+"/profile/view");await keep.click();await p.getByText("Still private. Your answer wasn’t saved.",{exact:true}).waitFor();assert.equal((await state()).published,false);
   failPromptAnswer=false;await p.goto(base+"/profile/view");await dialog.waitFor();await sleep(300);await p.mouse.click(width/2,20);await dialog.waitFor({state:"detached"});for(let i=0;i<40&&!await answer();i++)await sleep(50);assert.equal(await answer(),"private");
   // Details changed in another tab: nothing is published until they are shown.
   await reset(true);await p.goto(base+"/profile/view");await dialog.waitFor();await sleep(300);
   await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set show_status_public=true where user_id=$1",[recipient])));
   await publish.click();await dialog.getByRole("alert").filter({hasText:"Not published. Reload to review your current details."}).waitFor();assert.equal((await state()).published,false);assert.equal(await answer(),null);
   if(process.env.DRASHX_SHOTS&&width===320)await p.screenshot({path:process.env.DRASHX_SHOTS+"/prompt-changed.png"});
   await p.reload();await dialog.waitFor();await sleep(300);await c.setOffline(true);await publish.click();await dialog.getByRole("alert").filter({hasText:"Could not reach DrashX"}).waitFor();await c.setOffline(false);
   await p.reload();await dialog.getByText("Status update",{exact:true}).waitFor();await sleep(300);
   await publish.focus();await p.keyboard.press("Enter");await p.waitForURL(u=>u.pathname==="/people/"+handle);await p.getByRole("heading",{name:"Draft name",exact:true}).waitFor();
   assert.deepEqual(await state(),{published:true,search_discoverable:true,public_name:"Draft name",show_bio_public:true,show_status_public:true});
   const shown=await anyone();assert.equal(shown.bio,"Shown bio");assert.equal(shown.status,"Hidden status");assert.equal(shown.religion,"");
   // Going private again later is not asked about, even if the answer itself was lost.
   await serial(async()=>{await q("delete from private.profile_publish_prompt_answers where user_id=$1",[recipient]);await actor(recipient,()=>q("update public.public_profile_drafts set published=false where user_id=$1",[recipient]));});await quiet("asked after unpublishing");
   // No saved profile yet: publishing shows the name and username only.
   await reset();await p.goto(base+"/profile/view");await dialog.getByText("Prompt fixture",{exact:true}).waitFor();await sleep(300);await publish.click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
   assert.deepEqual(await state(),{published:true,search_discoverable:true,public_name:"Prompt fixture",show_bio_public:false,show_status_public:false});
   await reset(true);await serial(()=>q("update private.profile_publish_prompt_controls set enabled=false"));await quiet("asked while switched off");await serial(()=>q("update private.profile_publish_prompt_controls set enabled=true"));
   await c.close();console.log(width,"publish question: disclosure, equal answers, Escape, outside tap, lost answer, changed details, offline, publish, once only and axe PASS");
  }
 }else if(profileSectionsFixture){
  const privacyVersion=(await first("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1")).version;
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict(version) do nothing",[privacyVersion]);
  const handle=(await serial(()=>actor(recipient,()=>first("select public.my_username_status() data")))).data.handle;
  const ownerHandle=(await serial(()=>actor(owner,()=>first("select public.my_username_status() data")))).data.handle;
  await serial(()=>actor(owner,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version) values($1,$2,'Visible connection',true,now(),$3)",[owner,ownerHandle,privacyVersion])));
  for(const width of (process.env.DRASHX_PROFILE_SECTION_WIDTH?[Number(process.env.DRASHX_PROFILE_SECTION_WIDTH)]:[320,390,1280])){
   await serial(()=>q("delete from private.user_follows where follower_id=$1 or followed_id=$1",[recipient]));
   await serial(()=>q("delete from public.public_profile_drafts where user_id=$1",[recipient]));
   const c=await make(recipient,width),p=await c.newPage();p.setDefaultTimeout(20000);
   const guest=await make(null,width),g=await guest.newPage();g.setDefaultTimeout(20000);
   const status="Synthetic status "+width,bio="Private bio "+width,site="https://private-"+width+".example";
   await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();await p.getByRole("textbox",{name:"Name",exact:true}).fill("Visibility fixture");await p.getByLabel("Bio",{exact:true}).fill(bio);
   await p.getByText("More profile details",{exact:true}).click();await p.getByRole("textbox",{name:"Status update",exact:true}).fill(status);
   await p.getByText("Websites",{exact:true}).click();await p.getByRole("textbox",{name:"Author website",exact:true}).fill(site);
   const bookstore="https://bookstore-"+width+".example/";const bookSwitch=p.getByRole("switch",{name:"Show bookstore on my public profile",exact:true});await p.getByRole("textbox",{name:"Bookstore",exact:true}).fill(bookstore);assert(!await bookSwitch.isChecked());
   await p.getByText("Privacy",{exact:true}).click();
   const section=p.getByRole("group",{name:"Public profile details",exact:true});
   const switchStatus=section.getByRole("switch",{name:"Status update",exact:true}),switchBio=section.getByRole("switch",{name:"Show bio on my public profile",exact:true}),switchFollowers=section.getByRole("switch",{name:"Follower count",exact:true}),switchFollowing=section.getByRole("switch",{name:"Following count",exact:true});
   // What others would see is asked only once there are others (#654).
   const choose=mode=>p.getByRole("radio",{name:mode,exact:true}).check({force:true});
   assert.equal(await section.count(),0,"public details shown for a private profile");assert.equal(await p.getByRole("group",{name:"Public counts",exact:true}).count(),0);
   await choose("Public");await section.waitFor();await choose("Private");await section.waitFor({state:"hidden"});await choose("Unlisted");
   assert(!await switchStatus.isChecked());assert(!await switchBio.isChecked());assert(!await switchFollowers.isChecked());assert(!await switchFollowing.isChecked());
   await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
   const hidden=(await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data;
   assert.equal(hidden.bio,"");assert.equal(hidden.status,"");assert.equal(hidden.author_url,"");assert.equal(hidden.bookstore_url,"");assert.equal(hidden.followers_count,null);assert.equal(hidden.following_count,null);
   await serial(()=>actor(owner,()=>q("select public.set_profile_follow($1,true)",[handle])));
   await serial(()=>actor(recipient,()=>q("select public.set_profile_follow($1,true)",[ownerHandle])));
   await p.goto(base+"/profile");await p.getByText("Websites",{exact:true}).click();await bookSwitch.check();await p.locator("#profile-preview").getByRole("link",{name:"Bookstore",exact:true}).waitFor();await p.getByText("Privacy",{exact:true}).click();await switchStatus.check();await switchFollowers.check();
   await p.locator("#profile-preview").getByText(status,{exact:true}).waitFor();
   await p.locator("#profile-preview").getByText("Follower",{exact:true}).waitFor();assert.equal(await p.locator("#profile-preview").getByText("Following",{exact:true}).count(),0);
   await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
   const selected=(await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data;
   assert.equal(selected.status,status);assert.equal(selected.bio,"");assert.equal(selected.author_url,"");assert.equal(selected.bookstore_url,bookstore);assert.equal(selected.followers_count,1);assert.equal(selected.following_count,null);
   await g.goto(base+"/people/"+handle);await g.getByRole("heading",{name:"Visibility fixture",exact:true}).waitFor();await g.getByText(status,{exact:true}).waitFor();assert.equal(await g.getByRole("link",{name:"Bookstore",exact:true}).getAttribute("href"),bookstore);assert(!(await g.content()).includes(bio));assert(!(await g.content()).includes(site));
   await p.goto(base+"/profile");await p.getByText("Websites",{exact:true}).click();await bookSwitch.uncheck();await p.getByText("Privacy",{exact:true}).click();await switchStatus.uncheck();await switchFollowers.uncheck();await switchFollowing.check();
   await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
   const refreshed=(await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data;
   assert.equal(refreshed.status,"");assert.equal(refreshed.bookstore_url,"");assert.equal(refreshed.followers_count,null);assert.equal(refreshed.following_count,1);
   await g.reload();await g.getByRole("heading",{name:"Visibility fixture",exact:true}).waitFor();await g.getByText("Following",{exact:true}).waitFor();assert(!(await g.content()).includes(status));assert(!(await g.content()).includes(bookstore));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   // Private hides the choices and keeps them, edited ones too, through a save and back.
   const choices=()=>serial(()=>first("select published,search_discoverable,show_status_public,show_followers_public,show_following_public from public.public_profile_drafts where user_id=$1",[recipient]));
   await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();await switchStatus.check();await choose("Private");await section.waitFor({state:"hidden"});
   await p.locator("summary").filter({hasText:"Privacy"}).focus();for(let i=0;i<4;i++)await p.keyboard.press("Tab");assert(await p.evaluate(()=>!document.activeElement?.closest("[data-public-details]")),"a hidden choice took keyboard focus");
   const saveBar=p.locator("[data-profile-save-bar]"),saveButton=saveBar.getByRole("button");assert.equal((await saveButton.innerText()).trim(),"Save changes");assert.equal(await saveBar.locator("button,a").count(),1);
   const pill=await saveButton.boundingBox();assert(pill.height>=44&&pill.x>=0&&pill.x+pill.width<=width);if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/private-"+width+".png"});
   await saveButton.click();await p.waitForURL(u=>u.pathname==="/profile/view");
   assert.deepEqual(await choices(),{published:false,search_discoverable:false,show_status_public:true,show_followers_public:false,show_following_public:true});
   assert.equal((await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data,null);
   await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();assert.equal(await section.count(),0);await choose("Unlisted");assert(await switchStatus.isChecked());assert(await switchFollowing.isChecked());assert(!await switchFollowers.isChecked());
   await saveBar.getByText("Saving makes your profile unlisted",{exact:true}).waitFor();if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/unlisted-"+width+".png"});
   await saveButton.click();await p.waitForURL(u=>u.pathname==="/people/"+handle);assert.equal((await choices()).published,true);
   await c.close();await guest.close();console.log(width,"public section switches, hidden and kept while private, live preview, anonymous API/HTML and independent counts PASS");
  }
 }else if(projectBioFixture){
  const privacyVersion=(await first("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1")).version;
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict(version) do nothing",[privacyVersion]);
  const handle=(await serial(()=>actor(recipient,()=>first("select public.my_username_status() data")))).data.handle;
  for(const width of (process.env.DRASHX_BIO_WIDTH?[Number(process.env.DRASHX_BIO_WIDTH)]:[320,390,1280])){
    await serial(()=>q("delete from public.public_profile_drafts where user_id=$1",[recipient]));
    const c=await make(recipient,width),p=await c.newPage();p.setDefaultTimeout(20000);
    const sample="Project collaborator bio at "+width+" — שָׁלוֹם";
    const reader=await make(owner,width),r=await reader.newPage();r.setDefaultTimeout(20000);
    const spectator=await make(viewer,width),v=await spectator.newPage();v.setDefaultTimeout(20000);
    const guest=await make(null,width),g=await guest.newPage();g.setDefaultTimeout(20000);
    await p.goto(base+"/profile");await p.getByRole("textbox",{name:"Name",exact:true}).fill("Synthetic Collaborator");await p.getByLabel("Bio",{exact:true}).fill(sample);
    await p.getByText("Privacy",{exact:true}).click();
    const projectBox=p.getByRole("switch",{name:"Show my bio to project collaborators",exact:true}),publicBox=p.getByRole("switch",{name:"Show bio on my public profile",exact:true});
    assert(!await projectBox.isChecked());assert.equal(await publicBox.count(),0);await projectBox.check();
    await p.getByRole("region",{name:"Project collaborator bio preview",exact:true}).getByText(sample,{exact:true}).waitFor();
    assert.equal(await p.locator("#profile-preview").getByText(sample,{exact:true}).count(),1);
    await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/profile/view");
    const own=await serial(()=>first("select show_bio_project,show_bio_public,published from public.public_profile_drafts where user_id=$1",[recipient]));
    assert.deepEqual(own,{show_bio_project:true,show_bio_public:false,published:false});
    await r.goto(base+"/projects/review-fixture?tab=people");await r.getByText(sample,{exact:true}).waitFor();
    await v.goto(base+"/projects/review-fixture?tab=people");await v.getByText(sample,{exact:true}).waitFor();
    await r.goto(base+"/projects/unshared-fixture?tab=people");assert.equal(await r.getByText(sample,{exact:true}).count(),0);
    assert.equal((await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data,null);
    // Publishing a profile still excludes the Bio until public Bio is separately enabled.
    await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();await p.getByRole("radio",{name:"Unlisted",exact:true}).check({force:true});
    await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
    assert.equal((await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data.bio,"");
    await g.goto(base+"/people/"+handle);await g.getByRole("heading",{name:"Synthetic Collaborator",exact:true}).waitFor();assert.equal(await g.getByText(sample,{exact:true}).count(),0);assert(!(await g.content()).includes("Project collaborator bio at "+width));
    // Switch only the project grant off while enabling public Bio.
    await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();await projectBox.uncheck();await publicBox.check();
    await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
    assert.equal((await serial(()=>actor(null,()=>first("select public.read_public_profile($1) data",[handle])))).data.bio,sample);
    await v.reload();await v.getByRole("heading",{name:"People",exact:true}).waitFor();assert.equal(await v.getByText(sample,{exact:true}).count(),0);
    if(width===390){
      await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();await projectBox.check();
      await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
      await serial(()=>q("update private.project_bio_controls set enabled=false"));
      await p.goto(base+"/profile");await p.getByText("Privacy",{exact:true}).click();await p.getByText("Sharing is paused. You can still turn this off.",{exact:true}).waitFor();await projectBox.uncheck();
      await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/people/"+handle);
      assert.equal((await serial(()=>first("select show_bio_project from public.public_profile_drafts where user_id=$1",[recipient]))).show_bio_project,false);
      await serial(()=>q("update private.project_bio_controls set enabled=true"));
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await c.close();await reader.close();await spectator.close();await guest.close();
    console.log(width,"project-only bio, independent public visibility, live preview, member access and withdrawal PASS");
  }
 }else if(badgeFixture){
   // New icons and avatars are stored beside the old ones: the old rows and the old public copy never change.
   const oldAvatar={background:"blue",foreground:"navy",icon:"book",letter:null};
   await q("update public.projects set title='Numash' where id=$1",[project.id]);await q("delete from public.project_icons where project_id=$1",[project.id]);
   await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict do nothing",[notice.version]);
   await q("insert into public.public_profile_drafts(user_id,handle,avatar_style) values($1,private.ensure_username($1),$2::jsonb)",[owner,JSON.stringify(oldAvatar)]);
   const state=()=>serial(()=>actor(owner,()=>first("select public.my_project_publication($1) data",[project.id]))).then(r=>r.data);
   const draft=await state();
   await serial(async()=>assert.equal((await actor(owner,()=>first("select public.set_my_project_publication_details($1,$2,$3,$4,$5::jsonb,$6::date,$7,null,false) data",[project.id,draft.revision,draft.current_title,draft.current_about,JSON.stringify(draft.current_badge),draft.current_start_date,draft.current_collaborator_count]))).data,true));
   const published=()=>serial(()=>first("select public_id,published,icon,badge from private.project_publications where project_id=$1",[project.id]));
   const kept=()=>serial(async()=>({badges:await rows("select to_jsonb(b) b from public.project_badges b order by project_id"),publicBadge:(await first("select badge from private.project_publications where project_id=$1",[project.id])).badge,avatar:await first("select avatar_style,show_avatar_public,show_avatar_project from public.public_profile_drafts where user_id=$1",[owner])}));
   const before=await kept(),icon=()=>serial(()=>first("select shape,frame,accent,fill,symbol,letter from public.project_icons where project_id=$1",[project.id]));
   assert.equal(before.badges.length,2);assert.equal(before.publicBadge.ink,"forest");assert.deepEqual(before.avatar.avatar_style,oldAvatar);
   const publicPath="/published-projects/"+(await published()).public_id;
   for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]){
     const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.emulateMedia({colorScheme:scheme,forcedColors:width===1280?"active":"none"});await p.goto(base+"/projects/review-fixture");
     const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     const details=p.getByRole("region",{name:"Project details",exact:true});await details.waitFor();
     const edit=details.getByRole("button",{name:"Edit project icon",exact:true}),mark=edit.locator("[data-project-badge]");
     await mark.locator("bdi").getByText("N",{exact:true}).waitFor();assert.equal(await mark.getAttribute("data-automatic-badge"),"true","an old badge shows as the default");
     const dialog=p.getByRole("dialog",{name:"Project icon",exact:true}),tab=name=>dialog.getByRole("tab",{name,exact:true}).click(),pick=name=>dialog.getByRole("radio",{name,exact:true}).check({force:true});
     const save=dialog.getByRole("button",{name:"Save project icon",exact:true});
     await edit.click();await dialog.waitFor();assert.equal(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);await fits();
     await tab("Symbol");await pick("Letter");const glyph=dialog.getByRole("textbox",{name:"Letter or symbol",exact:true});
     await glyph.fill("AB");assert(await save.isDisabled());const chosen=width===320?"שָׁ":width===390?"👩‍🔬":width===768?"α":"★";await glyph.fill(chosen);assert(await save.isEnabled());
     await tab("Shape");await pick("Hexagon");await dialog.getByRole("switch",{name:"Fill",exact:true}).check();await tab("Details");await pick("Laurel");
     await save.click();await dialog.waitFor({state:"hidden"});
     const saved=await icon();assert.equal(saved.shape,"hexagon");assert.equal(saved.frame,"laurel");assert.notEqual(saved.fill,"none");assert.equal(saved.symbol,"letter");assert.equal(saved.letter,chosen.normalize("NFC"));
     assert.deepEqual((await published()).icon,saved,"the public page follows a saved icon");
     await p.reload();await mark.locator("bdi").getByText(chosen,{exact:true}).waitFor();assert.equal(await mark.getAttribute("data-automatic-badge"),null);
     // Closing without saving keeps what was there, after asking.
     await edit.click();await dialog.waitFor();await tab("Shape");assert(await dialog.getByRole("radio",{name:"Hexagon",exact:true}).isChecked());await pick("Circle");
     await dialog.getByRole("button",{name:"Cancel",exact:true}).click();await p.getByRole("button",{name:"Discard changes",exact:true}).click();await dialog.waitFor({state:"hidden"});assert.deepEqual(await icon(),saved);
     const guest=await make(null,width),g=await guest.newPage();await g.goto(base+publicPath);await g.getByRole("heading",{name:"Numash",exact:true}).waitFor();await g.locator("main [data-project-badge] bdi").getByText(chosen,{exact:true}).first().waitFor();
     const member=await make(recipient,width),m=await member.newPage();await m.goto(base+"/projects/review-fixture");const theirs=m.getByRole("region",{name:"Project details",exact:true});await theirs.locator("[data-project-badge] bdi").getByText(chosen,{exact:true}).waitFor();assert.equal(await m.getByRole("button",{name:"Edit project icon",exact:true}).count(),0);
     // The avatar: the old one shows as the default; a new one saves at once and reaches the project's members.
     await p.goto(base+"/profile");const avatar=p.getByRole("button",{name:"Edit avatar",exact:true}),builder=p.getByRole("dialog",{name:"Avatar",exact:true}),saveAvatar=builder.getByRole("button",{name:"Save avatar",exact:true});
     await avatar.locator('[data-avatar="default"]').waitFor();await avatar.click();await builder.waitFor();await builder.getByRole("tab",{name:"Hair",exact:true}).click();await builder.getByRole("radio",{name:"Braid",exact:true}).check({force:true});await saveAvatar.click();await builder.waitFor({state:"hidden"});
     await avatar.locator('[data-avatar="custom"]').waitFor();await fits();
     const look=()=>serial(()=>first("select avatar_look from public.public_profile_drafts where user_id=$1",[owner])).then(r=>r.avatar_look);assert.equal((await look()).hair,"braid");
     const src=await avatar.locator("img").getAttribute("src");await m.goto(base+"/projects/review-fixture?tab=people");await m.locator(`img[data-avatar="custom"][src="${src}"]`).first().waitFor();
     // Someone outside the project gets neither, and an unpublished profile stays closed.
     const outside=await serial(()=>actor(null,async()=>({icons:(await rows("select 1 from public.project_icons").catch(()=>[])).length,drafts:(await rows("select 1 from public.public_profile_drafts").catch(()=>[])).length})));assert.deepEqual(outside,{icons:0,drafts:0});
     await avatar.click();await builder.waitFor();await builder.getByRole("button",{name:"Use the default",exact:true}).click();await saveAvatar.click();await builder.waitFor({state:"hidden"});await avatar.locator('[data-avatar="default"]').waitFor();assert.equal(await look(),null);
     await m.reload();await m.locator("main:not([aria-busy])").waitFor();assert.equal(await m.locator(`img[src="${src}"]`).count(),0);
     // Back to the default icon, everywhere.
     await p.goto(base+"/projects/review-fixture");await edit.click();await dialog.waitFor();await dialog.getByRole("button",{name:"Use the default",exact:true}).click();await save.click();await dialog.waitFor({state:"hidden"});assert.equal(await icon(),undefined);assert.equal((await published()).icon,null);
     await p.reload();await mark.locator("bdi").getByText("N",{exact:true}).waitFor();await g.reload();await g.locator("main [data-project-badge] bdi").getByText("N",{exact:true}).first().waitFor();
     assert.deepEqual(await kept(),before,"old badges, the old public copy and the old avatar are untouched");
     await c.close();await guest.close();await member.close();console.log(width,scheme,"new icon and avatar beside the old: save, letter, cancel, reopen, public page, members, reset PASS");
   }
   // Hiding the project removes the public copy of a new icon.
   await serial(()=>actor(owner,()=>q("insert into public.project_icons(project_id,shape,symbol) values($1,'circle','dove')",[project.id])));assert.equal((await published()).icon.symbol,"dove");
   const shown=await state();await serial(async()=>assert.equal((await actor(owner,()=>first("select public.set_my_project_publication($1,false,$2,'','',null) data",[project.id,shown.revision]))).data,true));assert.equal((await published()).icon,null);
   const closed=await make(null,390),q1=await closed.newPage();await q1.goto(base+publicPath);assert.equal(await q1.locator("main [data-project-badge]").count(),0);await closed.close();console.log("hidden project keeps no public icon PASS");
 }else if(projectDetailsFixture){
  await q("update public.project_members set role='editor',access_level='full_editor' where project_id=$1 and user_id=$2",[project.id,recipient]);
  for(const [width,scheme] of (process.env.DRASHX_DETAILS_WIDTH?[[Number(process.env.DRASHX_DETAILS_WIDTH),"light"]]:[[320,"dark"],[390,"light"],[768,"dark"],[1280,"dark"]])){
    await q("update public.projects set title='Review fixture',description='Initial About' where id=$1",[project.id]);
    const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});await p.goto(base+"/projects/review-fixture");
    const details=p.getByRole("region",{name:"Project details",exact:true});const main=p.getByRole("main");await details.waitFor();
    assert.equal(await details.getByRole("textbox").count(),0);
    const badgeBox=await details.locator("[data-project-identity-badge]").boundingBox(), fieldsBox=await details.locator("[data-project-identity-fields]").boundingBox(), metaBox=await details.locator("[data-project-identity-meta]").boundingBox();
    assert(badgeBox&&fieldsBox&&metaBox&&badgeBox.x+badgeBox.width<=fieldsBox.x&&Math.abs(badgeBox.y-fieldsBox.y)<16&&metaBox.y>=fieldsBox.y+fieldsBox.height);
    assert.equal(await p.getByRole("main").getByRole("link",{name:"Open editor",exact:true}).count(),0);
    assert.equal(await p.getByRole("link",{name:"View public page",exact:true}).count(),0);
    assert(await p.getByRole("link",{name:"Editor",exact:true}).filter({visible:true}).first().getAttribute("href"));
    if(process.env.DRASHX_PROJECT_LAYOUT_SHOTS)await p.screenshot({path:process.env.DRASHX_PROJECT_LAYOUT_SHOTS+"/drashx-project-layout-"+width+".png"});
    const d=await details.boundingBox(),progress=await p.getByRole("region",{name:"Project progress"}).boundingBox();assert(d&&progress&&d.y<progress.y);
    assert.equal(await details.getByText("Started",{exact:true}).count(),1);
    assert.equal(await p.getByRole("region",{name:"Project progress"}).getByText("Started",{exact:true}).count(),0);
    await main.getByRole("button",{name:"Edit Project name",exact:true}).click();let title=main.getByRole("textbox",{name:"Project name",exact:true});await title.fill("Edited "+width);await title.press("Enter");
    await main.getByText("Saved.",{exact:true}).waitFor();assert.equal((await first("select title from public.projects where id=$1",[project.id])).title,"Edited "+width);
    await main.getByRole("button",{name:"Undo Project name change",exact:true}).click();await main.getByText("Restored.",{exact:true}).waitFor();
    assert.equal((await first("select title from public.projects where id=$1",[project.id])).title,"Review fixture");
    await details.getByRole("button",{name:"Edit About",exact:true}).click();let about=details.getByRole("textbox",{name:"About",exact:true});await about.fill("Paragraph one\nParagraph two");await q("update public.projects set title='Independent title update' where id=$1",[project.id]);await details.locator("[data-project-identity-meta]").click();await main.getByText("Saved.",{exact:true}).waitFor();
    assert.equal((await first("select description from public.projects where id=$1",[project.id])).description,"Paragraph one\nParagraph two");assert.equal((await first("select title from public.projects where id=$1",[project.id])).title,"Independent title update");
    await details.getByRole("button",{name:"Edit About",exact:true}).click();about=details.getByRole("textbox",{name:"About",exact:true});await about.fill("Cancel this");await about.press("Escape");assert.equal(await details.getByRole("textbox").count(),0);
    await main.getByRole("button",{name:"Edit Project name",exact:true}).click();title=main.getByRole("textbox",{name:"Project name",exact:true});await title.fill("My draft");await q("update public.projects set title='Concurrent change' where id=$1",[project.id]);await title.press("Enter");await main.getByText("Current value: Concurrent change",{exact:true}).waitFor();assert.equal(await title.inputValue(),"My draft");assert.equal((await first("select title from public.projects where id=$1",[project.id])).title,"Concurrent change");await title.press("Escape");
    const badge=details.getByRole("button",{name:"Edit project icon",exact:true});await badge.click();const dialog=p.getByRole("dialog",{name:"Project icon",exact:true});await dialog.waitFor();const circle=async()=>{await dialog.getByRole("tab",{name:"Shape",exact:true}).click();await dialog.getByRole("radio",{name:"Circle",exact:true}).check({force:true});},saveIcon=dialog.getByRole("button",{name:"Save project icon",exact:true});await circle();await dialog.getByRole("button",{name:"Cancel",exact:true}).click();await p.getByRole("button",{name:"Discard changes",exact:true}).click();await dialog.waitFor({state:"hidden"});assert.equal((await first("select shape from public.project_icons where project_id=$1",[project.id])).shape,"scroll");
    if(width===390){
      await badge.click();await circle();await saveIcon.click();await dialog.waitFor({state:"hidden"});
      assert.equal((await first("select shape from public.project_icons where project_id=$1",[project.id])).shape,"circle");
      await badge.click();await dialog.getByRole("button",{name:"Use the default",exact:true}).click();await saveIcon.click();await dialog.waitFor({state:"hidden"});assert.equal(await first("select shape from public.project_icons where project_id=$1",[project.id]),undefined);
      await q("insert into public.project_icons(project_id,shape,symbol,letter) values($1,'scroll','letter','R')",[project.id]);
      const editor=await make(recipient,width),ep=await editor.newPage();await ep.goto(base+"/projects/review-fixture");const ed=ep.getByRole("region",{name:"Project details",exact:true});
      await ed.getByRole("button",{name:"Edit About",exact:true}).click();let ta=ed.getByRole("textbox",{name:"About",exact:true});await ta.fill("Editor About");await ed.getByRole("button",{name:"Done editing About",exact:true}).click();await ep.getByRole("main").getByText("Saved.",{exact:true}).waitFor();assert.equal((await first("select description from public.projects where id=$1",[project.id])).description,"Editor About");assert.equal(await ed.getByRole("button",{name:"Edit project icon",exact:true}).count(),0);
      await editor.close();
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.getByRole("navigation",{name:"Project details sections"}).getByRole("link",{name:"Settings",exact:true}).click();await p.getByRole("heading",{name:"Settings",exact:true}).waitFor();assert.equal(await p.getByRole("button",{name:"Edit project icon",exact:true}).count(),0);
    await c.close();
    const v=await make(viewer,width),vp=await v.newPage();await vp.goto(base+"/projects/review-fixture");await vp.getByRole("region",{name:"Project details",exact:true}).waitFor();assert.equal(await vp.getByRole("button",{name:/Edit Project name|Edit About|Edit project icon/}).count(),0);await v.close();
    console.log(width,scheme,"identity above progress, edit/undo, multiline About, conflict, icon cancel, viewer permissions PASS");
  }
 }else if(singleUseFixture||singleUseDisabledFixture||singleUseLegacyFixture){
  const route="/projects/unshared-fixture?tab=people";
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return{c,p};};
  if(singleUseDisabledFixture||singleUseLegacyFixture){
    const t=await open(owner,390,route);await t.p.getByText("Invite collaborators",{exact:true}).click();
    await t.p.getByRole("textbox",{name:"Username or email",exact:true}).waitFor();
    assert.equal(await t.p.getByText("Create single-use link",{exact:true}).count(),0);
    await t.c.close();console.log(singleUseLegacyFixture?"Missing single-use schema: normal invite flow preserved PASS":"Single-use gate off hides creation PASS");
  }else{
    for(const [width,scheme] of (process.env.DRASHX_INVITE_WIDTH?[[Number(process.env.DRASHX_INVITE_WIDTH),"dark"]]:[[320,"dark"],[390,"light"],[1280,"dark"]])){
      const t=await open(owner,width,route),p=t.p;await p.emulateMedia({colorScheme:scheme});
      await p.getByText("Invite collaborators",{exact:true}).click();
      const createDisclosure=p.locator("summary").filter({hasText:"Create single-use link"});
      await createDisclosure.click();
      const createForm=createDisclosure.locator("..");const role=createForm.getByRole("combobox",{name:"Access level",exact:true});await role.click();await p.getByRole("option",{name:"Consultant",exact:true}).click();
      await createForm.getByRole("button",{name:"Create single-use link",exact:true}).click();
      const list=p.getByRole("list",{name:"Single-use invitation links",exact:true});await list.getByRole("button",{name:"Copy invite link for single-use invitation",exact:true}).waitFor();
      const original=(await serial(()=>actor(owner,()=>q("select * from public.my_single_use_project_invites($1)",[otherProject.id])))).find(x=>x.state==="pending");
      assert.match(original.token,/^[a-f0-9]{64}$/);assert.equal(original.access_level,"reply_only");
      const guestContext=await make(null,width),gp=await guestContext.newPage(),guest={c:guestContext,p:gp};gp.setDefaultTimeout(18000);
      const leaked=[];gp.on("request",r=>{if(r.url().includes(original.token))leaked.push(r.url());});
      const response=await gp.goto(base+"/join#"+original.token);
      const headers=await response.allHeaders();assert.equal(headers["referrer-policy"],"no-referrer");assert.match(headers["x-robots-tag"]??"",/noindex/);assert.match(headers["cache-control"]??"",/no-store/);
      const joinLogin=gp.getByRole("main").getByRole("link",{name:"Log in",exact:true});await joinLogin.waitFor();
      await gp.waitForURL(url=>url.pathname==="/join"&&!url.hash);
      assert(!gp.url().includes(original.token));assert.equal(await gp.evaluate(()=>sessionStorage.getItem("drashx:join-token")!==null),true);
      assert.equal(await joinLogin.getAttribute("href"),"/login?next=%2Fjoin");
      // Simulate returning from auth in the same browser tab with the
      // synthetic confirmed-account cookie. No actual sign-in email.
      await guest.c.addCookies([{name:"sb-127-auth-token",value:session(recipient),url:base}]);
      await gp.goto(base+"/join");await gp.getByText("Unshared fixture",{exact:true}).waitFor();
      await gp.getByText(/Consultant · Expires/).waitFor();
      if(projectCreditInviteFixture){
        await gp.getByRole("combobox",{name:"Publication credit choice",exact:true}).click();
        await gp.getByRole("option",{name:"Set my global Profile Credit",exact:true}).click();
        await gp.getByLabel("Global Credit name",{exact:true}).fill("Synthetic Invite Credit "+width);
      }
      const row=list.getByRole("listitem").first();await row.getByText("Change access",{exact:true}).click();
      const edit=row.getByRole("combobox",{name:"Access level",exact:true});await edit.click();await p.getByRole("option",{name:"Viewer",exact:true}).click();
      await row.getByRole("button",{name:"Save access",exact:true}).click();await p.getByText("Invitation access updated.",{exact:true}).first().waitFor();
      const revised=(await serial(()=>actor(owner,()=>q("select * from public.my_single_use_project_invites($1)",[otherProject.id])))).find(x=>x.id===original.id);
      assert.equal(revised.token,original.token);assert.equal(revised.access_revision,1);
      await gp.getByRole("button",{name:"Accept invitation",exact:true}).click();
      await gp.getByText(/The invitation (?:or credit choice )?changed or could not be accepted/).waitFor();await gp.getByText(/Viewer · Expires/).waitFor();
      assert.equal((await serial(()=>first("select count(*)::int n from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient]))).n,0);
      if(process.env.DRASHX_SINGLE_USE_SHOT&&width===390)await gp.screenshot({path:process.env.DRASHX_SINGLE_USE_SHOT});
      await gp.getByRole("button",{name:"Accept invitation",exact:true}).click();await gp.waitForURL(url=>url.pathname==="/projects/unshared-fixture");
      assert.equal((await serial(()=>first("select access_level from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient]))).access_level,"read_only");
      if(projectCreditInviteFixture){
        const savedChoice=await serial(()=>first("select mode,credit from private.project_credit_choices where user_id=$1 and project_id=$2",[recipient,otherProject.id]));
        const global=await serial(()=>first("select credit from private.publication_credit_settings where user_id=$1",[recipient]));
        assert.equal(savedChoice.mode,"global");assert.equal(global.credit,"Synthetic Invite Credit "+width);
      }
      assert.equal(await gp.evaluate(()=>sessionStorage.getItem("drashx:join-token")),null);assert.deepEqual(leaked,[]);
      const replay=await open(viewer,width,"/join#"+original.token);await replay.p.getByText(/This invitation is unavailable/).waitFor();
      assert.equal((await serial(()=>first("select count(*)::int n from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,viewer]))).n,0);await replay.c.close();
      await p.goto(base+route);await p.getByText("Invite collaborators",{exact:true}).click();
      assert.equal(await p.getByRole("button",{name:"Copy invite link for single-use invitation",exact:true}).count(),0);
      await p.locator("summary").filter({hasText:"Create single-use link"}).click();
      await p.getByRole("button",{name:"Create single-use link",exact:true}).click();
      await p.getByRole("button",{name:"Revoke single-use link",exact:true}).waitFor();
      const pending=(await serial(()=>actor(owner,()=>q("select * from public.my_single_use_project_invites($1)",[otherProject.id])))).find(x=>x.state==="pending");
      await p.getByRole("button",{name:"Revoke single-use link",exact:true}).click();await p.getByText("Invite revoked.",{exact:true}).first().waitFor();
      const revoked=await open(viewer,width,"/join#"+pending.token);await revoked.p.getByText(/This invitation is unavailable/).waitFor();await revoked.c.close();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await guest.c.close();await t.c.close();await serial(()=>q("delete from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient]));
      console.log(width,scheme,"single-use fragment, guest sign-in, role revision, explicit accept, replay/revoke and token cleanup PASS");
    }
  }

 }else if(pendingAccessFixture||pendingAccessDisabledFixture||pendingAccessLegacyFixture){
  const route="/projects/unshared-fixture?tab=people",mail=users.get(viewer).email;
  const handle=(await serial(()=>actor(recipient,()=>first("select public.my_username_status() data")))).data.handle;
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return{c,p};};
  if(pendingAccessDisabledFixture||pendingAccessLegacyFixture){
    const t=await open(owner,390,route);await t.p.getByText("Invite collaborators",{exact:true}).click();
    await t.p.getByRole("textbox",{name:"Username or email",exact:true}).fill(mail);
    await t.p.getByRole("button",{name:"Create link",exact:true}).click();
    await t.p.getByRole("button",{name:"Copy invite link for "+mail}).waitFor();
    assert.equal(await t.p.getByText("Change access",{exact:true}).count(),0);
    await t.c.close();console.log(pendingAccessLegacyFixture?"Missing pending-access schema: direct invitations remain intact PASS":"Pending-access gate off hides edits PASS");
  }else{
    for(const [width,scheme] of (process.env.DRASHX_INVITE_WIDTH?[[Number(process.env.DRASHX_INVITE_WIDTH),"dark"]]:[[320,"dark"],[390,"light"],[1280,"dark"]])){
      const t=await open(owner,width,route),p=t.p;await p.emulateMedia({colorScheme:scheme});await p.getByText("Invite collaborators",{exact:true}).click();
      await p.getByRole("textbox",{name:"Username or email",exact:true}).fill(mail);await p.getByRole("button",{name:"Create link",exact:true}).click();
      await p.getByRole("button",{name:"Copy invite link for "+mail}).waitFor();
      const original=await serial(()=>first("select id,token,expires_at,access_level,access_revision from public.project_invites where project_id=$1 and email=$2 and accepted_at is null and declined_at is null",[otherProject.id,mail]));
      assert.equal(original.access_level,"full_editor");assert.equal(original.access_revision,0);
      const stale=await open(viewer,width,"/invite/"+original.token);
      await stale.p.getByText(/Editor · Expires/).waitFor();
      const emailRow=p.getByRole("list",{name:"Pending invitations",exact:true}).getByRole("listitem").filter({hasText:mail});
      await emailRow.getByText("Change access",{exact:true}).click();
      const edit= emailRow.getByRole("combobox",{name:"Access level",exact:true});await edit.waitFor();
      assert.equal(await edit.getAttribute("data-value"),"full_editor");
      await edit.click();await p.getByRole("option",{name:"Consultant",exact:true}).click();
      if(process.env.DRASHX_PENDING_ACCESS_SHOT&&width===390)await emailRow.screenshot({path:process.env.DRASHX_PENDING_ACCESS_SHOT});
      await emailRow.getByRole("button",{name:"Save access",exact:true}).click();
      await p.getByText("Invitation access updated.",{exact:true}).first().waitFor();
      const revised=await serial(()=>first("select id,token,expires_at,access_level,access_revision from public.project_invites where id=$1",[original.id]));
      assert.equal(revised.token,original.token);assert.equal(String(revised.expires_at),String(original.expires_at));assert.equal(revised.access_level,"reply_only");assert.equal(revised.access_revision,1);
      // The recipient saw Editor before this change and cannot accept a
      // stale role snapshot. They can review the updated Consultant invite.
      await stale.p.getByRole("button",{name:"Accept invitation",exact:true}).click();
      await stale.p.waitForURL(url=>url.pathname==="/projects"&&url.searchParams.get("inviteResponse")==="unavailable");
      assert.equal((await serial(()=>first("select count(*)::int n from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,viewer]))).n,0);
      const inbox=stale.p.getByRole("region",{name:/Project invitations/});await inbox.getByText(/Consultant · Expires/).waitFor();
      if(projectCreditInviteFixture){await inbox.getByText("How should your name appear in books?",{exact:true}).waitFor();}
      await inbox.getByRole("button",{name:"Accept invitation",exact:true}).click();await stale.p.waitForURL(url=>url.pathname==="/projects/unshared-fixture");
      assert.equal((await serial(()=>first("select access_level from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,viewer]))).access_level,"reply_only");
      if(projectCreditInviteFixture)assert.equal((await serial(()=>first("select mode from private.project_credit_choices where user_id=$1 and project_id=$2",[viewer,otherProject.id]))).mode,"withhold");
      await p.goto(base+route);await p.getByText("Invite collaborators",{exact:true}).click();
      await p.getByRole("textbox",{name:"Username or email",exact:true}).fill(handle);await p.getByRole("button",{name:"Send invite",exact:true}).click();
      await p.getByText("Invitation requested.",{exact:false}).waitFor();
      const uRow=p.getByRole("list",{name:"Requested username invitations",exact:true}).getByRole("listitem").filter({hasText:"@"+handle});
      await uRow.getByText("Change access",{exact:true}).click();const uEdit=uRow.getByRole("combobox",{name:"Access level",exact:true});await uEdit.click();await p.getByRole("option",{name:"Custom",exact:true}).click();
      await uRow.getByRole("checkbox",{name:"Add replies",exact:true}).check();await uRow.getByRole("button",{name:"Save access",exact:true}).click();await p.getByText("Invitation access updated.",{exact:true}).first().waitFor();
      if(projectCreditInviteFixture)await serial(()=>q("update auth.users set raw_app_meta_data=$1 where id=$2",[JSON.stringify({drashx_author_pro_until:"2099-01-01T00:00:00Z"}),recipient]));
      const receiver=await open(recipient,width,"/projects");const ri=receiver.p.getByRole("region",{name:/Project invitations/});await ri.getByText("Add replies",{exact:true}).waitFor();
      if(projectCreditInviteFixture){await ri.getByRole("combobox",{name:"Publication credit choice",exact:true}).click();await receiver.p.getByRole("option",{name:"Set a Credit for this project only",exact:true}).click();await ri.getByLabel("Project-only Credit name",{exact:true}).fill("Project Pen "+width);}
      await ri.getByRole("button",{name:"Accept invitation",exact:true}).click();await receiver.p.waitForURL(url=>url.pathname==="/projects/unshared-fixture");
      assert.deepEqual(await serial(()=>first("select access_level,permissions from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient])),{access_level:"custom",permissions:["add_replies"]});
      if(projectCreditInviteFixture){
        const saved=await serial(()=>first("select mode,credit from private.project_credit_choices where user_id=$1 and project_id=$2",[recipient,otherProject.id]));assert.deepEqual(saved,{mode:"custom",credit:"Project Pen "+width});
        await receiver.p.goto(base+"/profile/credits");const section=receiver.p.getByRole("region",{name:"Per-project Credit"});const projectRow=section.getByRole("button",{name:"About Unshared fixture Credit Name"}).locator("../..");await projectRow.locator("summary").click();
        const input=section.getByLabel("Unshared fixture Credit Name",{exact:true});await input.fill("Updated Pen "+width);await section.getByRole("button",{name:"Save project Credit",exact:true}).click();await receiver.p.waitForURL(/projectCreditSaved=1/);
        assert.equal((await serial(()=>first("select credit from private.project_credit_choices where user_id=$1 and project_id=$2",[recipient,otherProject.id]))).credit,"Updated Pen "+width);
        await serial(()=>q("update auth.users set raw_app_meta_data='{}'::jsonb where id=$1",[recipient]));
        await receiver.p.goto(base+"/profile/credits");await projectRow.locator("summary").click();assert(await input.isEditable()===false);assert.equal(await input.inputValue(),"Updated Pen "+width);
        await projectRow.getByRole("switch",{name:"Separate credit name for Unshared fixture"}).uncheck();await section.getByRole("combobox",{name:"Publication credit for Unshared fixture"}).click();await receiver.p.getByRole("option",{name:"Withhold publication credit"}).click();await section.getByRole("button",{name:"Save project Credit",exact:true}).click();await receiver.p.waitForURL(/projectCreditSaved=1/);
        assert.equal((await serial(()=>first("select mode from private.project_credit_choices where user_id=$1 and project_id=$2",[recipient,otherProject.id]))).mode,"withhold");
      }
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await stale.c.close();await receiver.c.close();await t.c.close();
      await serial(()=>q("delete from public.project_members where project_id=$1 and user_id=any($2::uuid[])",[otherProject.id,[recipient,viewer]]));
      console.log(width,scheme,"pending email and username access edit, stable token/expiry, stale recipient rejection and updated role acceptance PASS");
    }
  }

 }else if(directInviteFixture||directInviteDisabledFixture||directInviteLegacyFixture){
  const route="/projects/unshared-fixture?tab=people";
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return{c,p};};
  if(directInviteDisabledFixture||directInviteLegacyFixture){
    const t=await open(owner,390,route);await t.p.getByText("Invite collaborators",{exact:true}).click();
    await t.p.getByRole("textbox",{name:"Email",exact:true}).fill("fallback@example.invalid");
    assert.equal(await t.p.getByRole("textbox",{name:"Username or email"}).count(),0);
    await t.p.getByRole("button",{name:"Create link",exact:true}).click();
    await t.p.getByRole("button",{name:"Copy invite link for fallback@example.invalid"}).waitFor();
    await t.c.close();console.log(directInviteLegacyFixture?"Missing direct-invite schema: old manual link creation passes":"Direct-invite gate off: old manual link creation passes");
  }else{
    const username=(await serial(()=>actor(recipient,()=>first("select public.my_username_status() data")))).data.handle;
    const mail=users.get(viewer).email;
    // #71: the same invitation, started from the person's public profile.
    await serial(async()=>{await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict(version) do nothing",[privacy.version]);});
    await serial(()=>actor(recipient,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version) select $1,$2,'Ezra Halevi',true,now(),version from public.legal_documents where slug='privacy' order by published_at desc limit 1 on conflict(user_id) do update set published=true,publication_consent_at=excluded.publication_consent_at,publication_privacy_version=excluded.publication_privacy_version",[recipient,username])));
    for(const [width,scheme] of process.env.DRASHX_PROFILE_INVITE_ONLY?[[320,"dark"],[390,"light"],[768,"light"],[1280,"dark"]]:[]){
      const t=await open(owner,width,"/people/"+username),p=t.p;await p.emulateMedia({colorScheme:scheme});
      const trigger=p.getByRole("button",{name:"Invite to project",exact:true});await trigger.waitFor();await p.waitForTimeout(700);assert((await trigger.boundingBox()).height>=44);
      await trigger.click();const dialog=p.getByRole("dialog",{name:"Invite @"+username,exact:true});await dialog.waitFor();
      await dialog.getByRole("combobox",{name:"Project",exact:true}).click();assert.deepEqual(await p.getByRole("option").allInnerTexts(),["Unshared fixture"],"projects they are already in are left out");await p.getByRole("option",{name:"Unshared fixture",exact:true}).click();
      await p.keyboard.press("Escape");await dialog.waitFor({state:"detached"});await p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Invite to project");
      await p.keyboard.press("Enter");await dialog.waitFor();await dialog.getByRole("combobox",{name:"Access level",exact:true}).click();await p.getByRole("option",{name:"Consultant",exact:true}).click();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/invite-"+width+".png"});
      await dialog.getByRole("button",{name:"Send invite",exact:true}).click();await p.getByText("Invitation requested.",{exact:true}).first().waitFor();await dialog.waitFor({state:"detached"});await trigger.waitFor({state:"detached"});
      if(process.env.DRASHX_SHOTS)await p.screenshot({path:process.env.DRASHX_SHOTS+"/invited-"+width+".png"});
      const sent=await serial(()=>q("select recipient_id,access_level from private.direct_project_invites where project_id=$1 and state='pending'",[otherProject.id]));assert.deepEqual(sent,[{recipient_id:recipient,access_level:"reply_only"}]);
      assert.equal((await serial(()=>first("select count(*)::int n from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient]))).n,0);
      const own=await open(recipient,width,"/people/"+username);await own.p.getByRole("link",{name:"Edit profile"}).waitFor();assert.equal(await own.p.getByRole("button",{name:"Invite to project"}).count(),0);await own.c.close();
      const guest=await open(null,width,"/people/"+username);await guest.p.getByRole("heading",{name:"Ezra Halevi"}).waitFor();await guest.p.getByRole("button",{name:"Share profile"}).waitFor();assert.equal(await guest.p.getByRole("button",{name:"Invite to project"}).count(),0);await guest.c.close();
      await serial(()=>q("delete from private.direct_project_invites where project_id=$1",[otherProject.id]));await t.c.close();console.log(width,scheme,"invite from a public profile PASS");
    }
    for(const [width,scheme] of process.env.DRASHX_PROFILE_INVITE_ONLY?[]:(process.env.DRASHX_INVITE_WIDTH?[[Number(process.env.DRASHX_INVITE_WIDTH),"dark"]]:[[320,"dark"],[390,"light"],[1280,"dark"]])){
      const t=await open(owner,width,route),p=t.p;await p.emulateMedia({colorScheme:scheme});
      await p.getByText("Invite collaborators",{exact:true}).click();
      let identity=p.getByRole("textbox",{name:"Username or email",exact:true});
      await identity.fill("@"+username);assert.equal(await p.getByRole("button",{name:"Create link",exact:true}).count(),0);
      const access=p.getByRole("combobox",{name:"Access level",exact:true});
      await access.click();await p.getByRole("option",{name:"Consultant",exact:true}).click();
      if(process.env.DRASHX_DIRECT_INVITE_OWNER_SHOT&&width===390)await p.screenshot({path:process.env.DRASHX_DIRECT_INVITE_OWNER_SHOT});
      await p.getByRole("button",{name:"Send invite",exact:true}).click();await p.getByText("Invitation requested.",{exact:false}).waitFor();
      const requested=p.getByRole("list",{name:"Requested username invitations"});
      await requested.getByText("@"+username,{exact:true}).waitFor();
      assert.equal((await serial(()=>first("select count(*)::int n from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient]))).n,0);
      // Recipient's new project isn't their active project. The single
      // project menu has a separate invitations count and opens the inbox.
      if(width===390)await serial(()=>q("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,recipient]));
      const received=await open(recipient,width,"/projects");
      const rp=received.p,section=rp.getByRole("region",{name:/Project invitations/});
      await section.getByText("Unshared fixture",{exact:true}).waitFor();
      const navigation=rp.getByRole("button",{name:/pending project invitations/}).filter({visible:true}).first();
      await navigation.waitFor();
      await navigation.click();await rp.getByRole("dialog",{name:"Projects",exact:true}).getByRole("link",{name:/Project invitations/}).click();await section.getByText("Unshared fixture",{exact:true}).waitFor();
      if(process.env.DRASHX_DIRECT_INVITE_SHOT&&width===390)await rp.screenshot({path:process.env.DRASHX_DIRECT_INVITE_SHOT});
      await section.getByRole("button",{name:"Accept invitation",exact:true}).click();
      await rp.waitForURL(url=>url.pathname==="/projects/unshared-fixture");
      assert.equal((await serial(()=>first("select access_level from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,recipient]))).access_level,"reply_only");
      await p.goto(base+route);await p.getByText("Invite collaborators",{exact:true}).click();
      await p.locator("#project-people").getByText("@"+username,{exact:false}).first().waitFor();assert.equal(await p.getByRole("list",{name:"Requested username invitations"}).count(),0);
      identity=p.getByRole("textbox",{name:"Username or email",exact:true});await identity.fill("not-found-"+width);await p.getByRole("button",{name:"Send invite",exact:true}).click();
      await p.getByText("Invitation requested.",{exact:false}).waitFor();await p.getByText("@not-found-"+width,{exact:true}).waitFor();
      await p.getByRole("button",{name:"Revoke invitation for @not-found-"+width}).click();await p.getByText("Invite revoked.",{exact:true}).first().waitFor();
      await p.getByRole("textbox",{name:"Username or email",exact:true}).fill(mail);
      await p.getByRole("button",{name:"Create link",exact:true}).waitFor();
      await p.getByRole("button",{name:"Send invite",exact:true}).click();
      await p.getByText("Email delivery is not confirmed.",{exact:false}).waitFor();
      const copy=p.getByRole("button",{name:"Copy invite link for "+mail});await copy.waitFor();
      const row=await serial(()=>first("select id,token,access_level,requires_confirmation from public.project_invites where project_id=$1 and email=$2 and accepted_at is null and declined_at is null",[otherProject.id,mail]));
      assert(row.requires_confirmation);assert.equal(row.access_level,"full_editor");
      const guest=await open(null,width,"/invite/"+row.token);await guest.p.getByRole("link",{name:"Log in",exact:true}).first().waitFor();await guest.c.close();
      const wrong=await open(recipient,width,"/invite/"+row.token);await wrong.p.getByText("This invite could not be accepted.",{exact:false}).waitFor();await wrong.c.close();
      const confirmed=await open(viewer,width,"/invite/"+row.token);const cp=confirmed.p;
      await cp.getByRole("button",{name:"Accept invitation",exact:true}).waitFor();
      assert.equal((await serial(()=>first("select count(*)::int n from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,viewer]))).n,0);
      if(width===320){await cp.getByRole("button",{name:"Decline",exact:true}).click();await cp.waitForURL(url=>url.pathname==="/projects");await cp.getByText("Invitation declined.",{exact:true}).waitFor();}
      else {await cp.getByRole("button",{name:"Accept invitation",exact:true}).click();await cp.waitForURL(url=>url.pathname==="/projects/unshared-fixture");assert.equal((await serial(()=>first("select access_level from public.project_members where project_id=$1 and user_id=$2",[otherProject.id,viewer]))).access_level,"full_editor");}
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await confirmed.c.close();await received.c.close();await t.c.close();
      await serial(()=>q("delete from public.project_members where project_id=$1 and user_id=any($2::uuid[])",[otherProject.id,[recipient,viewer]]));
      if(width===390)await serial(()=>q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','reply_only') on conflict do nothing",[project.id,recipient]));
      console.log(width,scheme,"username request, private notification/menu, explicit accept, non-enumerating unknown/revoke, email fallback, guest/wrong account and consent PASS");
    }
  }

 }else if(importPreviewFixture){
  await q("update private.project_import_controls set preview_enabled=true,commit_enabled=$1",[importCommitFixture]);
  await q("update auth.users set raw_app_meta_data='{\"drashx_author_pro_until\":\"2999-01-01T00:00:00Z\"}'");
  const verse2=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,2,'Gen.1.2','והארץ') returning id",[chapter.id]);
  await q("insert into public.verse_translations(verse_id,translation_id,body) values($1,$2,'Original fixture translation')",[verse2.id,translation.id]);
  await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited) values($1,$2,'Protected existing translation',$3,$4,true)",[project.id,verse.id,translation.id,recipient]);
  await q("insert into public.project_verse_translation_footnotes(project_id,verse_id,sort_order,body) values($1,$2,1,'Existing footnote')",[project.id,verse.id]);
  const before=(await first("select count(*) n from public.commentaries where project_id=$1",[project.id])).n;
  const commentHeader="book_osis,chapter,verse,end_verse,title,commentary,kind,sort_order,source_id";
  const translationHeader="book_osis,chapter,verse,translation,language,source_id";
  const csv=(text)=>({name:"fixture.csv",mimeType:"text/csv",buffer:Buffer.from(text)});
  const route=base+"/projects/review-fixture/import";
  for(const [width,scheme] of (process.env.DRASHX_IMPORT_WIDTH?[[Number(process.env.DRASHX_IMPORT_WIDTH),"dark"]]:[[320,"light"],[390,"dark"],[768,"dark"],[1280,"light"]])){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});
   await p.goto(base+"/projects/review-fixture?tab=settings");await p.getByRole("link",{name:/Import commentary or translation/}).click();await p.getByRole("heading",{name:"Import preview"}).waitFor();
   const template=await p.request.get(base+"/templates/commentary-v1.csv");assert.equal(await template.text(),await readFile("docs/templates/commentary-v1.csv","utf8"));
   await p.getByLabel("CSV file",{exact:true}).setInputFiles(csv(commentHeader+'\nGen,1,1,,  Fixture commentary  ,A private commentary.,note,,known\nGen,1,2,,New note,"<script>literal</script> אֵל",lemma,,new'));
   if(width<768){
     // Simulate a reader submitting from the lower visible part of a long form.
     // The result must move to the preview before the next action, not remain
     // under the persistent floating navigation.
     await p.getByRole("button",{name:"Review file"}).evaluate(e=>{const r=e.getBoundingClientRect();window.scrollBy(0,r.bottom-(innerHeight-90));});
   }
   await p.getByRole("button",{name:"Review file"}).click();await p.getByText("Preview only. No writing has been changed.",{exact:true}).waitFor();
   await p.waitForFunction(()=>document.activeElement?.id==="import-review-title");
   const focusGeometry=await p.evaluate(()=>{
     const title=document.getElementById("import-review-title"),notice=title.nextElementSibling;
     const header=document.querySelector("header")?.getBoundingClientRect();
     const bar=[...document.querySelectorAll("[data-mobile-workspace-bar]")].find(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;})?.getBoundingClientRect();
     return {top:title.getBoundingClientRect().top,bottom:notice.getBoundingClientRect().bottom,header:header?.bottom??0,limit:bar?.top??innerHeight};
   });
   console.log(width,"import preview focus geometry",JSON.stringify(focusGeometry));
   assert(focusGeometry.top>=focusGeometry.header-1&&focusGeometry.bottom<=focusGeometry.limit+1,"preview heading and preview-only notice must be visible after successful review");await p.getByText("Duplicate — skip",{exact:true}).waitFor();await p.getByText("Ready to append",{exact:true}).waitFor();if(!importCommitFixture)assert.equal(await p.getByRole("button",{name:/^Import 1 row/}).count(),0);await p.getByText("View text",{exact:true}).last().click();await p.getByText("<script>literal</script> אֵל",{exact:true}).waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(importCommitFixture){
     if(width===390){
       const later=(await first("insert into public.commentaries(project_id,verse_id,author_id,sort_order,kind,title,body) values($1,$2,$3,0,'lemma','New note','<script>literal</script> אֵל') returning id",[project.id,verse2.id,recipient])).id;
       await p.getByRole("button",{name:"Import 1 row",exact:true}).click();
       const staleResponse=p.waitForResponse(r=>r.url().includes("/import/apply?")&&r.request().method()==="POST");
       await p.getByRole("button",{name:"Confirm import",exact:true}).click();
       const stale=await staleResponse;assert.equal(stale.status(),409);
       const staleCopy="The file or project changed. Review it again before importing. No new writing was changed.";
       assert.equal((await stale.json()).error,staleCopy);
       // StatusNotice includes a visually hidden "Error:" prefix; assert the
       // real alert by role and copy, not an exact unprefixed text node.
       await p.getByRole("alert").filter({hasText:staleCopy}).waitFor();
       assert.equal(Number((await first("select count(*) n from public.commentaries where project_id=$1",[project.id])).n),Number(before)+1);
       await q("delete from public.commentaries where id=$1",[later]);
       await p.getByRole("button",{name:"Review file"}).click();await p.getByText("Ready to append",{exact:true}).waitFor();
     }
     await p.getByRole("button",{name:"Import 1 row",exact:true}).click();
     await p.getByRole("button",{name:"Confirm import",exact:true}).click();
     await p.getByText("Imported 1 row.",{exact:true}).waitFor();
     const added=await first("select body,author_id from public.commentaries where project_id=$1 and verse_id=$2",[project.id,verse2.id]);assert.equal(added.body,"<script>literal</script> אֵל");assert.equal(added.author_id,owner);await p.reload();
     const past=p.getByRole("region",{name:"Past imports"}).getByRole("listitem").first();await past.getByText("Commentary · 1 row",{exact:true}).waitFor();
     await past.getByRole("button",{name:"Undo import",exact:true}).click();await past.getByText("Undone",{exact:true}).waitFor();assert.equal(await first("select id from public.commentaries where project_id=$1 and verse_id=$2",[project.id,verse2.id]),undefined);
   }
   await p.getByRole("button",{name:"Translation",exact:true}).click();
   await p.getByLabel("CSV, USFM or USX file",{exact:true}).setInputFiles(csv(translationHeader+"\nGen,1,1,Do not replace,en,protected\nGen,1,2,New translation,en,new"));
   await p.getByRole("button",{name:"Review file"}).click();await p.getByText("Protected translation — skip",{exact:true}).waitFor();await p.getByText("Ready for a new edit",{exact:true}).waitFor();
   if(importCommitFixture){
     await p.getByRole("button",{name:"Import 1 row",exact:true}).click();await p.getByRole("button",{name:"Confirm import",exact:true}).click();await p.getByText("Imported 1 row.",{exact:true}).waitFor();
     assert.equal((await first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse2.id])).body,"New translation");
     await p.getByRole("button",{name:"Undo import",exact:true}).click();await p.getByText("Undid 1 row.",{exact:true}).waitFor();
     assert.equal(await first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse2.id]),undefined);
   }
   await p.getByLabel("CSV, USFM or USX file",{exact:true}).setInputFiles(csv(translationHeader+"\nGen,1,999,Missing verse,en,bad"));
   await p.getByRole("button",{name:"Review file"}).click();await p.getByText("Line 2 · Needs correction",{exact:true}).waitFor();const download=p.waitForEvent("download");await p.getByRole("button",{name:"Error report"}).click();assert.equal((await download).suggestedFilename(),"drashx-import-errors.csv");
   assert.equal(Number((await first("select count(*) n from public.commentaries where project_id=$1",[project.id])).n),Number(before));assert.equal((await first("select body from public.project_verse_translations where project_id=$1 and verse_id=$2",[project.id,verse.id])).body,"Protected existing translation");
   await c.close();console.log(width,scheme,importCommitFixture?"project import atomic append/create, protected rows, Undo, literal HTML and errors PASS":"project import upload/read-only review, duplicates, protected existing text, literal HTML, errors/download PASS");
  }
  const vc=await make(viewer,390),vp=await vc.newPage();await vp.goto(base+"/projects/review-fixture?tab=settings");assert.equal(await vp.getByRole("link",{name:/Import commentary or translation/}).count(),0);const denied=await vp.request.post(route+"/preview?kind=commentary&numbering=hebrew",{data:commentHeader+"\nGen,1,1,,,body,lemma,,forged",headers:{"Content-Type":"application/octet-stream"}});assert.equal(denied.status(),403);if(importCommitFixture){const deniedWrite=await vp.request.post(route+"/apply?kind=commentary&numbering=hebrew",{data:commentHeader+"\nGen,1,1,,,body,lemma,,forged",headers:{"Content-Type":"application/octet-stream","x-import-request":"00000000-0000-4000-8000-000000000001","x-import-review":"a".repeat(64)}});assert.equal(deniedWrite.status(),403);}await vc.close();

 }else if(publicProjectFixture){
  const ownerRoute=base+"/projects/review-fixture";
  const open=async(id,width,scheme,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});await p.goto(href);return{c,p};};
  const hidden=t=>t.p.getByRole("heading",{name:"This project is private.",exact:true});
    const before=await open(owner,390,"light",ownerRoute);assert.equal(await before.p.getByRole("heading",{name:/Project visibility:/}).count(),0);await before.c.close();const preview=await open(null,390,"light",base+"/published-projects/private");await hidden(preview).waitFor();await preview.c.close();
    await q("update private.project_publication_controls set enabled=true");
    await q("update private.project_support_controls set enabled=true");
    if(publicScopeFixture){
      await q("update private.project_public_scope_controls set enabled=true");
      await q("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,2,'Gen.1.2','fixture')",[chapter.id]);
      const nt=await first("select id,work_id from public.books where slug='matthew'"),ntCh=await first("insert into public.chapters(book_id,number) values($1,1) returning id",[nt.id]);
      await q("insert into public.verses(chapter_id,number,osis_id,original_text) select $1,n,'Matt.1.'||n,'fixture' from generate_series(1,4)n",[ntCh.id]);
      await q("insert into private.project_named_translation_editions(project_id,work_id,display_name,base_edition) values($1,$2,'Private Hebrew label','standard'),($1,$3,'Private Greek label','standard')",[project.id,book.work_id,nt.work_id]);await q("update private.named_translation_controls set enabled=true");
    }
    await q("update public.project_members set role='editor',access_level='full_editor' where project_id=$1 and user_id=$2",[project.id,recipient]);
    let originalId;
    const settings=await open(owner,390,"light",ownerRoute+"?tab=settings");await settings.p.getByRole("button",{name:"Edit project support link"}).click();await settings.p.getByRole("textbox",{name:"Support URL"}).fill("https://support.example.org/fixture");await settings.p.getByRole("button",{name:"Save link",exact:true}).click();await settings.p.getByRole("dialog").getByRole("button",{name:"Save link",exact:true}).click();await settings.p.getByText("https://support.example.org/fixture",{exact:true}).waitFor();await settings.c.close();
    for(const [width,scheme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"dark"]]){
      const title="Public fixture "+width,about="Approved About "+width+" <script>not executable</script>";
      await q("update public.projects set title=$1,description=$2 where id=$3",[title,about,project.id]);
      const t=await open(owner,width,scheme,ownerRoute),p=t.p;const section=p.getByRole("region",{name:"Project visibility: Private",exact:true});await section.waitFor();
      // The panel stays closed until someone opens it, and closes again after a save.
      const openVisibility=async()=>{const panel=p.locator("#project-publication > details").filter({visible:true});await panel.waitFor();await sleep(700);if(!await panel.evaluate(node=>node.open))await panel.locator("summary").first().click();};await openVisibility();
      const publish=section.getByRole("button",{name:"Make public",exact:true});await publish.waitFor();
      assert.equal(await section.getByRole("checkbox",{name:/I approve making these reviewed details public/}).count(),0);assert.equal(await section.getByRole("checkbox",{name:/Show project progress/}).isChecked(),false);assert.equal(await section.getByRole("checkbox",{name:/Show separately approved/}).isChecked(),false);assert.equal((await serial(()=>first("select coalesce((select published from private.project_publications where project_id=$1),false) published",[project.id]))).published,false);
      if(width===390){await publish.evaluate(b=>b.form.requestSubmit());await p.waitForURL(/publicationError=1/);assert.equal((await serial(()=>first("select coalesce((select published from private.project_publications where project_id=$1),false) published",[project.id]))).published,false);await openVisibility();await section.getByRole("checkbox",{name:/Show project progress/}).check();}
      if(publicScopeFixture){const scope=section.getByRole("group",{name:"Public scope and completion"});if(width!==768)await scope.getByRole("checkbox",{name:"Show selected collections and books"}).check();if(width!==1280)await scope.getByRole("checkbox",{name:"Show completion percentage"}).check();
      await scope.locator("summary").filter({hasText:"Tanakh"}).first().click();await scope.getByRole("button",{name:"Select Tanakh",exact:true}).click();assert.equal(await scope.getByRole("button",{name:"Select Torah",exact:true}).count(),0);
      await scope.locator("summary").filter({hasText:"New Testament"}).first().click();await scope.locator("summary").filter({hasText:"Gospels"}).first().click();await scope.getByRole("button",{name:"Select Matthew",exact:true}).click();
      if(width===390)await scope.getByRole("checkbox",{name:"Show approved translation names"}).check();
      if(width!==1280)await scope.getByText("16.6% complete",{exact:true}).first().waitFor();else assert.equal(await scope.getByRole("progressbar").count(),0);}
      await publish.click();await p.getByRole("heading",{name:"Project visibility: Public",exact:true}).waitFor();
      const data=await serial(()=>first("select public_id,title,about,badge,start_date,collaborator_count,progress,show_public_works from private.project_publications where project_id=$1",[project.id]));
      if(originalId)assert.equal(data.public_id,originalId);else originalId=data.public_id;
      const path="/published-projects/"+data.public_id,href=base+path;
      const publicSection=p.getByRole("region",{name:"Project visibility: Public",exact:true});
      await openVisibility();
      assert.equal(await publicSection.getByRole("link",{name:/published-projects/}).count(),0);assert.equal(await p.getByRole("link",{name:"View public page",exact:true}).getAttribute("href"),path);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await p.evaluate(()=>{Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async value=>{window.__publicClipboard=value;}}});Object.defineProperty(navigator,"share",{configurable:true,value:async value=>{window.__publicShare=value;}});});
      await publicSection.getByRole("button",{name:"Copy link",exact:true}).click();await p.locator("[data-action-toast]").getByText("Public link copied.").waitFor();
      assert((await p.evaluate(()=>window.__publicClipboard)).endsWith(path));await publicSection.getByRole("button",{name:"Share",exact:true}).click();assert.equal((await p.evaluate(()=>window.__publicShare)).title,title);
      const guest=await open(null,width,scheme,href);await guest.p.getByRole("heading",{name:title,exact:true}).waitFor();await guest.p.getByText(about,{exact:true}).waitFor();await guest.p.getByText("Started",{exact:true}).waitFor();await guest.p.getByText("Collaborators",{exact:true}).waitFor();assert.equal(data.collaborator_count,2);assert.equal(data.show_public_works,false);if(width===390){await guest.p.getByRole("heading",{name:"Project progress"}).waitFor();assert.deepEqual(data.progress,{verses:1,commentary:1,articles:0});}else assert.equal(await guest.p.getByRole("heading",{name:"Project progress"}).count(),0);assert.equal(await guest.p.locator('script').filter({hasText:"not executable"}).count()===0||await guest.p.evaluate(()=>document.querySelector("main script")===null),true);
      if(publicScopeFixture){const publishedScope=guest.p.getByRole("region",{name:"Project scope and completion"});if(width!==1280)await publishedScope.getByText("16.6% complete",{exact:true}).waitFor();else assert.equal(await publishedScope.getByRole("progressbar").count(),0);if(width!==768){await publishedScope.getByRole("button",{name:/project scope breakdown/i}).click();await publishedScope.getByRole("heading",{name:"Tanakh",exact:true}).waitFor();await publishedScope.getByRole("heading",{name:"Matthew",exact:true}).waitFor();}else{assert.equal(await publishedScope.getByRole("heading",{name:"Tanakh",exact:true}).count(),0);assert.equal(await publishedScope.getByRole("heading",{name:"Matthew",exact:true}).count(),0);}assert.equal(await publishedScope.getByText("Translation: Private Hebrew label",{exact:true}).count(),width===390?1:0);assert.equal(await publishedScope.getByText("Translation: Private Greek label",{exact:true}).count(),width===390?1:0);}
      const donation=guest.p.getByRole("link",{name:/Support project/});assert.equal(await donation.getAttribute("href"),"https://support.example.org/fixture");assert.match(await donation.getAttribute("rel"),/noopener noreferrer/);const card=await fetch(href+"/card.png");assert.equal(card.status,200);assert.match(card.headers.get("content-type"),/image\/png/);assert.match(card.headers.get("cache-control"),/no-store/);if(width===390){const {writeFile}=await import("node:fs/promises");await writeFile("/tmp/drashx-project-preview.png",Buffer.from(await card.arrayBuffer()));}
      const response=await fetch(href,{headers:{"User-Agent":"Twitterbot"}}),html=await response.text();assert.equal(response.status,200);assert.match(response.headers.get("cache-control")??"",/no-store/);assert(html.includes("og:title")&&html.includes(title)&&html.includes("Approved About"));assert(html.includes("card.png"));assert(!html.match(/<meta[^>]*support\.example\.org[^>]*>/));assert(!html.includes("A private commentary.")&&!html.includes("fixture-0@example.test"));
      const e=await open(recipient,width,scheme,ownerRoute);assert.equal(await e.p.getByRole("heading",{name:/Project visibility:/}).count(),0);await e.c.close();
      const v=await open(viewer,width,scheme,ownerRoute);assert.equal(await v.p.getByRole("heading",{name:/Project visibility:/}).count(),0);await v.c.close();
      await q("update public.projects set description='UNPUBLISHED PRIVATE EDIT' where id=$1",[project.id]);await guest.p.reload();await guest.p.getByText(about,{exact:true}).waitFor();assert.equal(await guest.p.getByText("UNPUBLISHED PRIVATE EDIT",{exact:true}).count(),0);
      // An edit saved on the project page reaches the public page; one written straight to the table did not.
      await p.reload();await p.getByRole("button",{name:/^Edit .*(description|about)/i}).filter({visible:true}).click();const aboutField=p.locator("[data-project-identity-fields] textarea");await aboutField.fill("Saved public edit "+width);await aboutField.press("Control+Enter");await sleep(300);if(await aboutField.count())await p.locator("[data-project-identity-fields]").getByRole("button",{name:/^(Done|Save)/}).click();await aboutField.waitFor({state:"detached"});
      await guest.p.reload();await guest.p.getByText("Saved public edit "+width,{exact:true}).waitFor();
      await openVisibility();await p.getByRole("button",{name:"Make private",exact:true}).click();await p.getByRole("heading",{name:"Project visibility: Private",exact:true}).waitFor();assert.equal(await p.getByRole("link",{name:/published-projects/}).count(),0);
      await guest.p.reload();await hidden(guest).waitFor();assert.equal(await guest.p.getByText(about,{exact:true}).count(),0);
      if(width===390){const unknown=await open(null,width,scheme,base+"/published-projects/00000000-0000-4000-8000-000000000000");await hidden(unknown).waitFor();assert.equal(await unknown.p.locator("main").innerText(),await guest.p.locator("main").innerText());await unknown.c.close();}
      assert(await guest.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));

      assert.equal(await guest.p.getByRole("link",{name:/Support project/}).count(),0);if(publicScopeFixture)assert.equal(await guest.p.getByRole("region",{name:"Project scope and completion"}).count(),0);const blocked=await fetch(href+"/card.png");assert.equal(blocked.status,404);assert.match(blocked.headers.get("cache-control"),/no-store/);
      const invisible=await fetch(href,{headers:{"User-Agent":"Twitterbot"}}),body=await invisible.text();
      assert([404,200].includes(invisible.status));assert.match(body,/noindex/);assert(!body.includes(title)&&!body.includes("Approved About")&&!body.includes("UNPUBLISHED PRIVATE EDIT"));
      await guest.c.close();await t.c.close();console.log(width,scheme,"owner-only publication consent, anon public snapshot/metadata, copy/share, private edits and hide/republish ID PASS");
    }

 }else if(wordContributionFixture){
  const dormant=await make(owner,390),dp=await dormant.newPage();await dp.goto(base+"/projects/review-fixture?tab=people");await dp.getByRole("heading",{name:"People",exact:true}).waitFor();assert.equal(await dp.getByRole("region",{name:"Project word contributions"}).count(),0);await dormant.close();
  await q("update private.project_word_contribution_controls set enabled=true");
  await q("update public.commentaries set title='One',body='Two three',body_doc=null where id=$1",[commentary.id]);
  await q("update public.profiles set collaboration_name='Owner Writer' where id=$1",[owner]);
  await q("update public.profiles set collaboration_name='Member Writer' where id=$1",[recipient]);
  await q("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Four','five six'),($1,'project','Legacy','words')",[project.id]);
  await q("insert into public.project_verse_translations(project_id,verse_id,body,base_translation_id,updated_by,is_edited) values($1,$2,'In the beginning God made.',$3,$4,true)",[project.id,verse.id,translation.id,owner]);
  for(const [width,scheme] of [[320,"light"],[390,"dark"],[768,"light"],[1280,"light"]]){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});await p.goto(base+"/projects/review-fixture?tab=people");
   const legend=p.getByRole("region",{name:"Project word contributions"});await legend.getByText(/8 words in current saved/).waitFor();await legend.getByText("Unassigned writing").waitFor();
   const ownerRow=p.locator("#project-people > ul > li").filter({has:p.getByText("Owner Writer",{exact:true})}),memberRow=p.locator("#project-people > ul > li").filter({has:p.getByText("Member Writer",{exact:true})});
   await ownerRow.getByText("Writing 38%",{exact:false}).waitFor();await memberRow.getByText("Writing no recorded words",{exact:false}).waitFor();
   await ownerRow.getByText(/Translation changes 100%/).waitFor();await ownerRow.getByText("Contribution breakdown",{exact:true}).click();
   await ownerRow.getByRole("list",{name:"Word contribution breakdown"}).getByText("3 / 3 · 100%").waitFor();await ownerRow.getByText("Not attributed",{exact:true}).waitFor();await ownerRow.getByRole("list",{name:"Contribution counts"}).waitFor();
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await c.close();console.log(width,scheme,"word shares, unknown author, separate translation and expandable breakdown PASS");
  }
  const c=await make(recipient,390),p=await c.newPage();await p.goto(base+"/projects/review-fixture?tab=people");await p.getByRole("region",{name:"Project word contributions"}).waitFor();await c.close();
 }else if(identityCardFixture){
  await q("update public.profiles set collaboration_name='Chosen Writer' where id=$1",[owner]);
  await q("update private.reply_thread_controls set enabled=true");
  const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,'Identity article','Fixture text') returning id",[project.id,chapter.id]);
  await q("insert into public.chapter_intro_notes(article_id,author_id,body) values($1,$2,'Fixture article discussion')",[article.id,owner]);
  await q("update public.profiles set collaboration_name='Chosen Reviewer' where id=$1",[recipient]);
  const recipientHandle=(await first("select handle from private.usernames where user_id=$1",[recipient])).handle;
  const reply=await first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Identity review fixture') returning id",[commentary.id,recipient]);
  const handle=(await first("select handle from private.usernames where user_id=$1",[owner])).handle;
  await q("update public.chapter_intro_notes set body=$1 where article_id=$2",["Fixture discussion @"+recipientHandle,article.id]);
  // The server-side gate must deny even known handles before opt-in. Restore
  // only in this isolated fixture; never alter a hosted capability.
  await q("update private.identity_card_controls set enabled=false");
  assert.equal((await actor(recipient,()=>first("select public.read_identity_card($1) data",[handle]))).data,null);
  await q("update private.identity_card_controls set enabled=true");
  assert.equal((await actor(null,()=>first("select public.read_identity_card($1) data",[handle]))).data,null);
  await q("insert into public.public_profile_drafts(user_id,handle,status,show_status_public) values($1,$2,'PRIVATE status proof',false) on conflict(user_id) do update set status=excluded.status,show_status_public=false",[owner,handle]);
  assert.equal((await first("select status from public.public_profile_drafts where user_id=$1",[owner])).status,"PRIVATE status proof");
  const privateCard=(await actor(recipient,()=>first("select public.read_identity_card($1) data",[handle]))).data;
  assert.equal(privateCard.status,"");
  assert.equal(privateCard.profile_accessible,false);

  for(const [width,scheme] of (process.env.DRASHX_IDENTITY_CARD_SEARCH_ONLY==="1"?[]:process.env.DRASHX_IDENTITY_CARD_MENTION_ONLY==="1"?[[390,"dark"]]:[[320,"light"],[390,"dark"],[768,"light"],[1280,"light"]])){
   const c=await make(recipient,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});
   await p.goto(base+"/projects/review-fixture?tab=people");
   const trigger=p.getByRole("button",{name:"Open profile card for @"+handle,exact:true});await trigger.waitFor();if(width<768)await trigger.tap();else await trigger.press("Enter");
   const card=p.getByRole("dialog",{name:"Profile card"});await card.getByText("Chosen Writer",{exact:true}).waitFor();await card.getByText("1 shared project",{exact:true}).waitFor();
   assert.equal(await card.getByText(names[0],{exact:true}).count(),0);assert.equal(await card.getByRole("link",{name:"View profile"}).count(),0);
   const rect=await card.boundingBox();assert(rect.x>=0&&rect.x+rect.width<=width+1&&rect.y>=0&&rect.y+rect.height<=861);
   await card.getByRole("button",{name:"Follow",exact:true}).click();await card.getByRole("button",{name:"Unfollow",exact:true}).waitFor();await card.getByRole("button",{name:"Unfollow",exact:true}).click();await card.getByRole("button",{name:"Follow",exact:true}).waitFor();
   await card.getByRole("button",{name:"More profile actions"}).click();await card.getByRole("button",{name:"Block",exact:true}).click();const confirmation=p.getByRole("dialog",{name:"Block @"+handle+"?"});await confirmation.waitFor();await p.keyboard.press("Escape");await confirmation.waitFor({state:"hidden"});assert(await card.isVisible());assert(await card.getByRole("button",{name:"Block",exact:true}).evaluate(el=>el===document.activeElement));await p.keyboard.press("Escape");await card.waitFor({state:"hidden"});assert(await trigger.evaluate(el=>el===document.activeElement));
   await trigger.click();await card.getByText("Chosen Writer",{exact:true}).waitFor();await p.mouse.click(2,2);await card.waitFor({state:"hidden"});
   if(width===390){await trigger.click();await card.getByRole("button",{name:"More profile actions"}).click();await card.getByRole("button",{name:"Block",exact:true}).click();await confirmation.getByRole("button",{name:"Block account",exact:true}).click();await card.getByText("Blocked",{exact:true}).waitFor();await card.getByRole("button",{name:"More profile actions"}).click();await card.getByRole("button",{name:"Unblock",exact:true}).click();await card.getByRole("button",{name:"Follow",exact:true}).waitFor();await card.getByRole("button",{name:"Close profile card"}).click();}
   await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");
   const panel=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});if(!(await panel.isVisible()))await p.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();
   const commentaryAuthor=panel.locator("#commentary-"+commentary.id).getByRole("button",{name:"Open profile card for @"+handle,exact:true}).first();
   await commentaryAuthor.waitFor();if(width<768)await commentaryAuthor.tap();else await commentaryAuthor.press("Enter");
   await card.getByText("Chosen Writer",{exact:true}).waitFor();assert.equal(await card.getByText("PRIVATE status proof",{exact:true}).count(),0);await p.keyboard.press("Escape");await card.waitFor({state:"hidden"});assert(await panel.isVisible());assert(await commentaryAuthor.evaluate(el=>el===document.activeElement));

   await p.goto(base+"/projects/review-fixture/commentary/genesis/1/introductions/"+article.id);await p.getByRole("button",{name:"Open profile card for @"+handle,exact:true}).first().click();await card.getByText("Chosen Writer",{exact:true}).waitFor();await card.getByRole("button",{name:"Close profile card"}).click();
   const inlineMention=p.getByRole("button",{name:"Open profile card for @"+recipientHandle,exact:true});await inlineMention.click();await card.getByText("Chosen Reviewer",{exact:true}).waitFor();await card.getByRole("button",{name:"Close profile card"}).click();
   await c.close();const rc=await make(owner,width),rp=await rc.newPage();await rp.goto(base+"/review?project=review-fixture");await rp.locator("#notification-commentary-"+reply.id).getByText(/Chosen Reviewer/).waitFor();
   await rp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1&commentary="+commentary.id+"&reply="+reply.id);
   const ownerPanel=width<768?rp.getByRole("dialog",{name:"Commentary"}):rp.getByRole("complementary",{name:"Commentary panel"});await ownerPanel.waitFor({state:"visible"});
   const thread=ownerPanel.locator("#commentary-"+commentary.id+" [data-commentary-thread]");
   const replyAuthor=ownerPanel.locator("[data-commentary-reply='"+reply.id+"']").getByRole("button",{name:"Open profile card for @"+recipientHandle,exact:true});
   await replyAuthor.waitFor({state:"attached"}).catch(async error=>{console.log("Reply target diagnostic",width,await ownerPanel.innerText());throw error;});
   // The deep-linked reader also opens the reply thread after hydration.
   // Wait briefly for that actual user-visible effect; click the real summary
   // only if the native details is still closed.
   await replyAuthor.waitFor({state:"visible",timeout:2200}).catch(async()=>{
     if(!(await thread.evaluate(el=>el.open)))await thread.locator('button[aria-controls$="-open"]').click();
   });
   await replyAuthor.waitFor({state:"visible"}).catch(async error=>{console.log("Reply visibility diagnostic",width,await thread.evaluate(el=>({open:el.open,text:el.innerText})));throw error;});
   if(width<768)await replyAuthor.tap();else await replyAuthor.press("Enter");
   const replyCard=rp.getByRole("dialog",{name:"Profile card"});await replyCard.getByText("Chosen Reviewer",{exact:true}).waitFor();await replyCard.getByText("1 shared project",{exact:true}).waitFor();
   assert.equal(await replyCard.getByRole("link",{name:"View profile"}).count(),0);assert.equal(await replyCard.getByText(names[1],{exact:true}).count(),0);
   const replyRect=await replyCard.boundingBox();assert(replyRect.x>=0&&replyRect.x+replyRect.width<=width+1&&replyRect.y>=0&&replyRect.y+replyRect.height<=861);
   await rp.keyboard.press("Escape");await replyCard.waitFor({state:"hidden"});assert(await ownerPanel.isVisible());assert(await replyAuthor.evaluate(el=>el===document.activeElement));
   console.log(width,scheme,"commentary and reply author name, tap/Enter, focus restored and privacy PASS");
   if(width===390){await rp.goto(base+"/projects/review-fixture?tab=people");const manage=rp.getByRole("button",{name:"Manage access for Chosen Reviewer",exact:true});await manage.waitFor();assert.equal(await manage.getAttribute("aria-expanded"),"false");await rp.getByRole("button",{name:"Open profile card for @"+recipientHandle,exact:true}).click();await rp.getByRole("dialog",{name:"Profile card"}).getByText("Chosen Reviewer",{exact:true}).waitFor();assert.equal(await manage.getAttribute("aria-expanded"),"false");await rp.getByRole("button",{name:"Close profile card"}).click();await manage.click();assert.equal(await manage.getAttribute("aria-expanded"),"true");}
   await rc.close();console.log(width,scheme,"identity card People, Commentary, Article, Review, follow/unfollow, block confirmation cancellation, focus and viewport PASS");
  }
  // A formerly authorized member loses access immediately upon removal;
  // guessing the exact private handle cannot recover the projection.
  await q("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,viewer]);
  assert.equal((await actor(viewer,()=>first("select public.read_identity_card($1) data",[handle]))).data,null);
  assert.equal((await actor(viewer,()=>first("select public.read_identity_card($1) data",[recipientHandle]))).data,null);
  console.log("Default-off gate, guest-private and removed-member private card isolation PASS");
  const privacyVersion=(await first("select version from public.legal_documents where slug='privacy' and requires_acceptance order by published_at desc,version desc limit 1")).version;
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict(version) do nothing",[privacyVersion]);
  await actor(owner,()=>q("insert into public.public_profile_drafts(user_id,handle,public_name,published,publication_consent_at,publication_privacy_version,search_discoverable) values($1,$2,'Published Writer',true,now(),$3,true) on conflict(user_id) do update set public_name=excluded.public_name,published=true,publication_consent_at=excluded.publication_consent_at,publication_privacy_version=excluded.publication_privacy_version,search_discoverable=true",[owner,handle,privacyVersion]));
  assert.equal((await actor(null,()=>first("select public_name from public.search_public_profiles($1)",[handle]))).public_name,"Published Writer");
  const guest=await make(null,1280),gp=await guest.newPage();await gp.goto(base+"/");const search=gp.getByRole("combobox",{name:"Search DrashX"});await search.fill("@"+handle);await gp.getByRole("option").filter({hasText:"Published Writer"}).waitFor();await gp.getByRole("option").filter({hasText:"Published Writer"}).click();const guestCard=gp.getByRole("dialog",{name:"Profile card"});await guestCard.getByText("Published Writer",{exact:true}).waitFor();assert.equal(await guestCard.getByRole("button",{name:"Follow",exact:true}).count(),0);assert.equal(await guestCard.getByText(/shared project/).count(),0);await guestCard.getByRole("link",{name:"View profile"}).click();await gp.waitForURL("**/people/"+handle);await gp.getByRole("heading",{name:"Published Writer",exact:true}).waitFor();await guest.close();console.log("Public search to identity card and public profile link PASS");
 }else if(identityFixture){
  for(const [width,scheme] of (process.env.DRASHX_IDENTITY_QUICK==="1"?[[320,"dark"]]:[[320,"dark"],[390,"light"],[768,"dark"],[1280,"dark"]])){
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});await p.goto(base+"/profile");
   const field=p.getByRole("textbox",{name:"Name",exact:true}),saveProfile=p.getByRole("button",{name:"Save changes",exact:true});await field.waitFor();
   const chosen="Chosen Writer "+width,identity=()=>serial(()=>first("select coalesce(d.public_name,'') public_name,p.collaboration_name,p.collaboration_revision::int revision,d.name_revision from public.profiles p left join public.public_profile_drafts d on d.user_id=p.id where p.id=$1",[owner]));
   assert.equal(await p.getByText("Collaboration name",{exact:true}).count(),0);assert.equal(await p.getByRole("textbox",{name:/name/i}).filter({visible:true}).evaluateAll(all=>all.filter(e=>e.name==="public_name"||e.name==="collaboration_name").length),1);
   // One Name, saved once, for the profile and for collaborators.
   const older=await c.newPage();older.setDefaultTimeout(20000);await older.goto(base+"/profile");await older.getByRole("textbox",{name:"Name",exact:true}).waitFor();
   await field.fill("  Chosen   Writer "+width);await saveProfile.click();await p.waitForURL(u=>u.pathname==="/profile/view");
   let now=await identity();assert.equal(now.public_name,chosen);assert.equal(now.collaboration_name,chosen);assert.equal(now.name_revision,null);
   // An older tab changes neither, and keeps what was typed.
   await older.getByRole("textbox",{name:"Name",exact:true}).fill("Older tab");await older.getByRole("button",{name:"Save changes",exact:true}).click();await older.getByRole("alert").filter({hasText:"Your profile changed elsewhere"}).waitFor();
   assert.equal(await older.getByRole("textbox",{name:"Name",exact:true}).inputValue(),"Older tab");assert.deepEqual(await identity(),now);await older.close();
   // The collaborator name changed after this page opened: the save is refused whole.
   await p.goto(base+"/profile");await field.fill("Half saved");await serial(()=>q("update public.profiles set collaboration_name='Someone' where id=$1",[owner]));await saveProfile.click();await p.getByRole("alert").filter({hasText:"changed elsewhere"}).waitFor();
   now=await identity();assert.equal(now.public_name,chosen);assert.equal(now.collaboration_name,"Someone");
   // Names that already differ stay so through other edits, until their owner asks for one.
   await p.goto(base+"/profile");const one=p.getByRole("switch",{name:"Collaborators see “Someone”. Use this name instead",exact:true});assert.equal(await field.inputValue(),chosen);assert(!await one.isChecked());
   await p.getByLabel("Bio",{exact:true}).fill("Unrelated edit "+width);await saveProfile.click();await p.waitForURL(u=>u.pathname==="/profile/view");now=await identity();assert.equal(now.public_name,chosen);assert.equal(now.collaboration_name,"Someone");
   await p.goto(base+"/profile");await one.check();if(process.env.DRASHX_IDENTITY_SHOTS){await saveProfile.waitFor();await p.screenshot({path:process.env.DRASHX_IDENTITY_SHOTS+`/differ-${width}.png`});}await saveProfile.click();await p.waitForURL(u=>u.pathname==="/profile/view");now=await identity();assert.equal(now.public_name,chosen);assert.equal(now.collaboration_name,chosen);
   await p.goto(base+"/profile");await field.waitFor();assert.equal(await one.count(),0);assert.equal(await p.getByRole("switch",{name:/collaborators/i}).filter({hasText:"name"}).count(),0);
   if(process.env.DRASHX_IDENTITY_SHOTS)await p.screenshot({path:process.env.DRASHX_IDENTITY_SHOTS+`/name-${width}.png`});
   assert.equal((await serial(()=>first("select full_name from public.profiles where id=$1",[owner]))).full_name,names[0]);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const username=p.getByRole("textbox",{name:"Username",exact:true});await username.waitFor();
   if(width===320){
    assert.equal(await username.getAttribute("readonly"),null);
    await username.fill("chosen-fixture-writer");
    await p.getByRole("button",{name:"Edit avatar",exact:true}).click();const builder=p.getByRole("dialog",{name:"Avatar",exact:true});await builder.getByRole("tab",{name:"Hair",exact:true}).click();await builder.getByRole("radio",{name:"Braid",exact:true}).check({force:true});await builder.getByRole("button",{name:"Save avatar",exact:true}).click();await builder.waitFor({state:"hidden"});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.getByRole("button",{name:"Save changes",exact:true}).click();await p.waitForURL(u=>u.pathname==="/profile/view");
    const saved=await serial(()=>first("select d.handle,d.avatar_look,d.published from public.public_profile_drafts d where d.user_id=$1",[owner]));
    assert.equal(saved.handle,"chosen-fixture-writer");assert.equal(saved.avatar_look.hair,"braid");assert(!saved.published);
    await p.goto(base+"/profile");await username.waitFor();assert.equal(await username.inputValue(),"chosen-fixture-writer");assert.equal(await username.getAttribute("readonly"),"");
    await p.goto(base+"/people/chosen-fixture-writer");await p.waitForURL(u=>u.pathname==="/profile/view");
    const guest=await make(null,width),guestPage=await guest.newPage();await guestPage.goto(base+"/people/chosen-fixture-writer");await guestPage.getByText("Page not found",{exact:true}).waitFor();assert.equal(await guestPage.getByText(chosen,{exact:true}).count(),0);await guest.close();
   }else{assert.equal(await username.inputValue(),"chosen-fixture-writer");assert.equal(await username.getAttribute("readonly"),"");}
   await c.close();
   const cc=await make(recipient,width),cp=await cc.newPage();cp.setDefaultTimeout(20000);
   await cp.goto(base+"/projects/review-fixture?tab=people");await cp.getByText(chosen,{exact:true}).waitFor();assert.equal(await cp.getByText(names[0],{exact:true}).count(),0);
   const handle="@"+(await serial(()=>first("select handle from private.usernames where user_id=$1",[owner]))).handle;
   const row=cp.locator("li").filter({has:cp.getByText(chosen,{exact:true})});await row.getByText(handle,{exact:true}).waitFor();assert.equal(await row.getByRole("link").count(),0,"private account must not produce a public profile link");assert(await cp.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await cp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");
   const panel=width<768?cp.getByRole("dialog",{name:"Commentary"}):cp.getByRole("complementary",{name:"Commentary panel"});
   if(!(await panel.isVisible()))await cp.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();await panel.waitFor();
   const card=panel.locator(`#commentary-${commentary.id}`);await card.getByText(chosen,{exact:true}).first().waitFor();
   const thread=card.locator("[data-commentary-thread]");await thread.locator('button[aria-controls$="-open"]').click();const reply=thread.getByRole("textbox",{name:"Write a reply"});await reply.fill("@Chosen");
   const choice=thread.getByRole("listbox",{name:"Mention project member"}).getByRole("option").filter({hasText:chosen});await choice.waitFor();await choice.getByText(handle,{exact:true}).waitFor();await choice.click();
   assert((await reply.inputValue()).includes(handle));assert.deepEqual(JSON.parse(await thread.locator('input[name="mentionTargets"]').inputValue()),[{user_id:owner,label:handle}]);assert.equal(await panel.getByText(names[0],{exact:true}).count(),0);await cc.close();
   console.log(width,scheme,"one Name for profile and collaborators, older tab refused, differing names kept until chosen, private account preservation, People identity and exact @mention insertion PASS");
  }
 }else if(branchFixture){
  if(process.env.DRASHX_REPLY_REFRESH==="1"){await replyRefresh(make);
  }else if(process.env.DRASHX_SCROLLED_REPLY==="1"){await scrolledReply(make);
  }else if(process.env.DRASHX_STAGED_NOTIFICATIONS==="1"){await stagedNotifications(make);
  }else
  for(const [width,scheme] of (process.env.DRASHX_BRANCH_WIDTHS??"390,1280").split(",").map((w,i)=>[Number(w),i%2?"dark":"light"])){
   const root=await actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,recipient,"Branch root "+width]));
   const child=await actor(owner,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,$3,$4) returning id",[commentary.id,owner,"Branch child "+width,root.id]));
   const grand=await actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,$3,$4) returning id",[commentary.id,recipient,"Branch grandchild "+width,child.id]));
   const sibling=await actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,recipient,"Independent reply "+width]));
   const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,$3,'Article text') returning id",[project.id,chapter.id,"Resolution article "+width]);
   const ar=await actor(owner,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,$2) returning id",[article.id,"Article root "+width]));
   const ac=await actor(recipient,()=>first("insert into public.chapter_intro_notes(article_id,parent_id,body) values($1,$2,$3) returning id",[article.id,ar.id,"Article child "+width]));
   const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(20000);await p.emulateMedia({colorScheme:scheme});
   await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1&commentary="+commentary.id+"&reply="+root.id);
   const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});
   const rootRow=pane.locator(`[data-commentary-reply="${root.id}"]`),grandRow=pane.locator(`[data-commentary-reply="${grand.id}"]`),siblingRow=pane.locator(`[data-commentary-reply="${sibling.id}"]`);
   await rootRow.waitFor();await grandRow.waitFor();
   if(width<768){assert.equal(await pane.getAttribute("aria-label"),"Commentary");await p.waitForFunction(()=>{const sheet=document.querySelector("dialog.studio-commentary-sheet[open]"),back=sheet?.querySelector('[aria-label="Back to reader"],[aria-label="Return to review queue"]'),context=sheet?.querySelector("[data-studio-project-context]");if(!back||!context)return false;const a=back.getBoundingClientRect(),b=context.getBoundingClientRect();return a.height>=44&&b.height>=44&&Math.abs(a.y+a.height/2-b.y-b.height/2)<9;});await pane.getByRole("button",{name:/Project menu, current:/}).click();const projectMenu=p.getByRole("dialog",{name:"Projects",exact:true});await projectMenu.getByRole("heading",{name:"Current project"}).waitFor();await p.keyboard.press("Escape");await projectMenu.waitFor({state:"hidden"});assert(await pane.isVisible());}
   // One subreply resolved: it leaves alone, says what it answered, and comes back when reopened.
   {const childRow=pane.locator(`[data-commentary-reply="${child.id}"]`),one=pane.getByRole("button",{name:"1 resolved reply",exact:true}),before=Number(await pane.locator('button[aria-controls$="-open"]').first().innerText());
    if(width>=768)await grandRow.hover();await grandRow.getByRole("button",{name:"Resolve reply",exact:true}).click();await one.waitFor();await grandRow.waitFor({state:"hidden"});
    assert.equal(await rootRow.isVisible()&&await childRow.isVisible()&&await siblingRow.isVisible(),true,"parent and siblings stay");assert.equal(Number(await pane.locator('button[aria-controls$="-open"]').first().innerText()),before-1);
    assert.equal(await one.evaluate(el=>document.activeElement===el||document.activeElement?.closest("[data-reply-sections]")!==null),true,"keyboard stays with the replies");
    await one.click();await grandRow.waitFor();await pane.locator("[data-reply-context]").getByText("Branch child "+width,{exact:true}).waitFor();assert.equal(await childRow.isVisible(),false);assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.DRASHX_RESOLVED_SHOTS)await p.screenshot({path:process.env.DRASHX_RESOLVED_SHOTS+"/one-"+width+".png"});
    await reopenReply(grandRow);await one.waitFor({state:"detached"});await grandRow.waitFor();await childRow.waitFor();}
   if(width>=768)await rootRow.hover();
   if(process.env.DRASHX_RESOLVED_SHOTS)await p.screenshot({path:process.env.DRASHX_RESOLVED_SHOTS+"/open-"+width+".png"});
   await rootRow.getByRole("button",{name:"Resolve reply",exact:true}).click();
   const archive=pane.locator(`[data-resolved-reply-branch="${root.id}"]`),settled=pane.getByRole("button",{name:/^\d+ resolved repl(y|ies)$/});await settled.waitFor();assert.equal(await settled.getAttribute("aria-expanded"),"false");assert.equal(await archive.isVisible(),false);assert.equal(await settled.innerText(),"3");
   await settled.click();await archive.waitFor();await grandRow.waitFor();assert.equal(await siblingRow.isVisible(),false,"one list at a time");assert.equal(await archive.getByRole("button",{name:/^Reply to/}).count(),0);assert.equal(await archive.getByRole("button",{name:/mark as unresolved/}).count(),1);
   for(const row of [rootRow,grandRow]){if(width>=768)await row.hover();const more=row.getByRole("button",{name:"Reply options"});if(await more.count()){await more.click();const menu=p.getByRole("dialog",{name:"Reply actions"});await menu.waitFor();assert.equal(await menu.getByRole("button",{name:"Edit reply"}).count(),0,"resolved replies are read-only");await p.keyboard.press("Escape");await menu.waitFor({state:"detached"});}}
   if(process.env.DRASHX_RESOLVED_SHOTS)await p.screenshot({path:process.env.DRASHX_RESOLVED_SHOTS+"/resolved-"+width+".png"});await settled.click();await pane.locator('button[aria-controls$="-open"]').first().click();assert.equal(await grandRow.isVisible(),false);await siblingRow.waitFor();
   await p.goto(base+"/review?project=review-fixture");const list=p.getByRole("list",{name:"Notifications",exact:true});await p.goto(base+"/review?project=review-fixture&attention=1");await list.locator(`#notification-commentary-${root.id}`).waitFor({state:"detached"});assert.equal(await list.locator(`#notification-commentary-${grand.id}`).count(),0);await list.locator(`#notification-commentary-${sibling.id}`).waitFor();
   await p.goto(base+"/review?project=review-fixture");const archived=list.locator(`#notification-commentary-${root.id}`);await archived.waitFor();assert.equal(await list.locator(`#notification-commentary-${grand.id}`).count(),0);
   await archived.getByRole("button").click();await p.waitForURL(url=>url.searchParams.get("reply")===String(root.id));await rootRow.waitFor();assert.equal(await settled.getAttribute("aria-expanded"),"true");await reopenReply(rootRow);await archive.waitFor({state:"detached"});await grandRow.waitFor();
   await p.goto(base+"/projects/review-fixture/commentary/genesis/1/introductions/"+article.id);const articleRootRow=p.locator(`[data-article-note="${ar.id}"]`),articleChildRow=p.locator(`[data-article-note="${ac.id}"]`);await articleRootRow.waitFor();await articleRootRow.getByRole("button",{name:"Resolve reply",exact:true}).click();
   const articleArchive=p.locator(`[data-resolved-reply-branch="${ar.id}"]`),settledNotes=p.getByRole("button",{name:/^\d+ resolved notes?$/});await settledNotes.waitFor();assert.equal(await articleArchive.isVisible(),false);assert.equal(await articleChildRow.isVisible(),false);
   await p.goto(base+"/review?project=review-fixture");await p.getByRole("list",{name:"Notifications",exact:true}).waitFor();assert.equal(await p.locator(`#notification-article-${ac.id}`).count(),0);
   // Branches, then nested replies, switched off afterwards: what was resolved stays settled and keeps its shape, with nothing offered that the database refuses.
   for(const table of ["reply_branch_controls","reply_thread_controls"]){
    await q("update private."+table+" set enabled=false");
    await p.goto(base+"/projects/review-fixture/commentary/genesis/1/introductions/"+article.id);await settledNotes.click();await articleChildRow.waitFor();
    assert.equal(await settledNotes.innerText(),"2");assert.equal(await articleArchive.getByText("Resolved",{exact:true}).count(),1);assert.equal(await articleArchive.getByRole("button",{name:/unresolved|^Reply to|Resolve/}).count(),0);
   }
   await actor(owner,()=>q("update public.project_commentary_discussions set resolved_at=now() where id=$1",[root.id]));
   await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1&commentary="+commentary.id+"&reply="+root.id);await rootRow.waitFor();await grandRow.waitFor();assert.equal(await settled.innerText(),"3");
   await actor(owner,()=>q("update public.project_commentary_discussions set resolved_at=null where id=$1",[root.id]));await q("update private.reply_thread_controls set enabled=true");await q("update private.reply_branch_controls set enabled=true");
   await p.goto(base+"/projects/review-fixture/commentary/genesis/1/introductions/"+article.id);await settledNotes.click();await articleArchive.waitFor();assert.equal(await articleArchive.getByRole("button",{name:/^Reply to/}).count(),0);if(process.env.DRASHX_RESOLVED_SHOTS)await p.screenshot({path:process.env.DRASHX_RESOLVED_SHOTS+"/article-"+width+".png"});await reopenReply(articleRootRow);await articleArchive.waitFor({state:"detached"});await articleChildRow.waitFor();
   await p.goto(base+"/review?project=review-fixture");await p.locator(`#notification-article-${ac.id}`).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await c.close();
   console.log(width,scheme,"resolved commentary and article branch collapse, active notifications suppressed, explicit history deep link and reopen PASS");
  }
 }else if(notificationsFixture){
  await q("insert into public.project_members(project_id,user_id,role,access_level) values($1,$2,'viewer','reply_only')",[otherProject.id,recipient]);
  await q("update public.profiles set collaboration_name='Ezra Halevi' where id=$1",[recipient]);await q("update private.custom_avatar_controls set enabled=true");
  await actor(recipient,()=>q("insert into public.public_profile_drafts(user_id,avatar_look) values($1,$2::jsonb) on conflict(user_id) do update set avatar_look=excluded.avatar_look",[recipient,JSON.stringify({"face":"broad","skin":"warm","marks":"none","age":"0","blush":"3","noseSize":"3","hair":"tousled","hairColor":"brown","beard":"none","mustache":"none","sidelocks":"none","brows":"natural","browHeight":"3","eyes":"open","eyeSize":"3","mouth":"gentle","mouthSize":"3","glasses":"none","hat":"none","hatColor":"ink","outfit":"sweater","outfitColor":"blue","necklace":"none","ears":"none","extra":"none","background":"gray"})]));
  const otherNote=await first("select id from public.commentaries where project_id=$1",[otherProject.id]);
  const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,'Notification article with a long name that cannot fit on one line','Fixture text') returning id",[project.id,chapter.id]);
  const articleRoot=await actor(owner,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Article target') returning id",[article.id]));
  const reply=(id,body,parent=null,note=commentary.id)=>actor(id,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,$3,$4) returning id",[note,id,body,parent]));
  const at=(table,id,minute)=>q("update "+table+" set created_at=$1 where id=$2",[new Date(Date.UTC(2026,11,20,12,minute)).toISOString(),id]);
  const D="public.project_commentary_discussions";
  for(let i=0;i<18;i++)await at(D,(await reply(recipient,"Older reply "+i)).id,0);
  const open=await reply(recipient,"Open question about the first word"),done=await reply(recipient,"Settled question"),under=await reply(recipient,"Under a settled question",done.id),elsewhere=await reply(recipient,"Reply in the other project",null,otherNote.id);
  const articleReply=await actor(recipient,()=>first("insert into public.chapter_intro_notes(article_id,parent_id,body) values($1,$2,'Reply on the article') returning id",[article.id,articleRoot.id]));
  await actor(owner,()=>q("update public.project_commentary_discussions set resolved_at=now() where id=$1",[done.id]));
  await at(D,open.id,10);await at(D,done.id,20);await at(D,under.id,21);await at("public.chapter_intro_notes",articleReply.id,30);await at(D,elsewhere.id,40);
  await q("insert into private.project_publications(project_id,published,revision,title,about,consented_by,consented_at) values($1,true,1,'Public title','Public description',$2,now())",[project.id,owner]);
  const publicId=(await first("select public_id from private.project_publications where project_id=$1",[project.id])).public_id;
  assert.equal((await actor(owner,()=>first("select public.set_project_announcement($1,null,0,'publish','A new chapter is out','Public body') data",[project.id]))).data,true);
  const post=await first("select id from private.project_announcements where project_id=$1",[project.id]);
  assert.equal((await actor(recipient,()=>first("select public.set_project_announcement_comment($1,$2,$3,0,'create','Good news',true) data",[publicId,post.id,crypto.randomUUID()]))).data,true);
  const total=22;
  // The same staging check with project updates on and other projects in the list, as staging has.
  if(process.env.DRASHX_STAGED_NOTIFICATIONS==="1")await stagedNotifications(make);
  const widths=process.env.DRASHX_STAGED_NOTIFICATIONS==="1"?[]:process.env.DRASHX_FILTER_WIDTH?[Number(process.env.DRASHX_FILTER_WIDTH)]:[320,390,768,1280];
  for(const width of widths)for(const scheme of ["light","dark"]){
   await serial(async()=>{for(const t of ["public.review_reply_receipts","private.article_activity_receipts","private.project_community_event_reads"])await q("delete from "+t+" where user_id=$1",[owner]);});
   const c=await make(owner,width),p=await c.newPage(),errors=[];p.setDefaultTimeout(18000);p.on("pageerror",e=>errors.push(e.message));await p.emulateMedia({colorScheme:scheme});
   const list=p.getByRole("list",{name:"Notifications",exact:true}),scope=p.getByRole("navigation",{name:"Notification type"}),current=p.getByRole("switch",{name:"Current project only",exact:true}),sw=p.getByRole("switch",{name:"Needs attention",exact:true}),tab=(name,n)=>scope.getByRole("link",{name:n?`${name} (${n})`:name,exact:true}),more=p.getByRole("link",{name:"1 more in other projects",exact:true});
   const keys=()=>list.getByRole("listitem").evaluateAll(els=>els.map(el=>el.id)),row=key=>p.locator("#notification-"+key);
   const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const badge=async n=>{const nav=p.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});await nav.locator("[data-review-badge]").filter({hasText:new RegExp("^"+n+"$")}).first().waitFor();};
   // Project opens on the current project, and says what waits elsewhere instead of hiding it (#727).
   await p.goto(base+"/review?project=review-fixture");await list.waitFor();assert.equal(await tab("Project",total-1).getAttribute("aria-current"),"page");await tab("Social",1).waitFor();await badge(total);await fits();
   assert(await current.isChecked());assert.equal(await row("commentary-"+elsewhere.id).count(),0);await row("commentary-"+done.id).waitFor();assert.equal(await list.locator("[data-project-badge]").count(),0,"one project needs no icon");
   {const box=await more.boundingBox();assert(box&&box.height>=44);}if(process.env.DRASHX_NOTIFICATIONS_SHOTS)await p.screenshot({path:process.env.DRASHX_NOTIFICATIONS_SHOTS+"/project-"+width+"-"+scheme+".png"});
   await more.click();await p.waitForURL(url=>url.searchParams.get("scope")==="all");await row("commentary-"+elsewhere.id).waitFor();assert(!await current.isChecked());assert.equal(await more.count(),0);
   // Every project, newest first, replies only.
   let shown=await keys();assert.equal(shown.length,20);
   const expected=["notification-commentary-"+elsewhere.id,"notification-article-"+articleReply.id,"notification-commentary-"+done.id,"notification-commentary-"+open.id];assert.deepEqual(shown.slice(0,expected.length),expected);
   assert(!shown.includes("notification-commentary-"+under.id),"a reply under a resolved one is settled with it");
   await row("commentary-"+done.id).getByText("Resolved").waitFor();await row("commentary-"+elsewhere.id).getByText("Unshared fixture",{exact:true}).waitFor();
   assert.equal(await p.locator("main").getByRole("combobox").count(),0);assert.equal(await p.getByText("Project updates",{exact:true}).count(),0);
   for(const target of [current.locator("xpath=ancestor::label"),scope.getByRole("link").first(),row("commentary-"+open.id).getByRole("button")]){const box=await target.boundingBox();assert(box&&box.height>=(width<1024?44:32),JSON.stringify(box));}
   if(process.env.DRASHX_NOTIFICATIONS_SHOTS)await p.screenshot({path:process.env.DRASHX_NOTIFICATIONS_SHOTS+"/notifications-"+width+"-"+scheme+".png"});
   // Who, what kind, which project and how long ago.
   const other=row("commentary-"+elsewhere.id);await other.getByText("Ezra Halevi replied",{exact:true}).waitFor();await other.locator('img[data-avatar="custom"]').waitFor();assert.equal(await other.locator("[data-notification-type] svg").count(),1);
   const [icon,face]=[await other.locator("[data-project-badge]").boundingBox(),await other.locator("img[data-avatar]").boundingBox()];assert(icon&&face&&icon.x+icon.width<=face.x,"the project icon is first");
   assert.match(await row("commentary-"+open.id).locator("time").innerText(),/^(\d+ (min|hr|day|weeks?) ago|last \w+day|\w+ \d+, \d{4})$/);
   const named=row("article-"+articleReply.id).getByText("Article: Notification article with a long name that cannot fit on one line",{exact:true});await named.waitFor();if(width<768)assert(await named.evaluate(el=>el.scrollWidth>el.clientWidth),"a long article name is shortened");
   {const project=row("article-"+articleReply.id).getByText("Review fixture",{exact:true});assert(await project.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"the project name stays whole");}
   // Older page, no repeats.
   await p.getByRole("link",{name:"Older",exact:true}).click();await p.getByRole("link",{name:"Newest",exact:true}).waitFor();const rest=await keys();assert.equal(rest.length,total-20);assert.equal(new Set([...shown,...rest]).size,total);assert.equal(await p.getByRole("link",{name:"Older",exact:true}).count(),0);
   await p.getByRole("link",{name:"Newest",exact:true}).click();await p.getByRole("link",{name:"Older",exact:true}).waitFor();
   // Filters: each choice shows at once, survives a reload, and clears.
   const filterButton=p.getByRole("button",{name:/^Filter notifications/}),sheet=p.getByRole("dialog",{name:"Filter",exact:true}),pick=async(name,option)=>{await sheet.getByRole("combobox",{name,exact:true}).click();await p.getByRole("option",{name:option,exact:true}).click();};
   const fb=await filterButton.boundingBox();assert(fb&&fb.height>=44&&fb.width>=44);await filterButton.click();await sheet.waitFor();
   await pick("Project","Unshared fixture");await p.waitForURL(url=>url.searchParams.get("only")===String(otherProject.id));await p.waitForFunction(()=>document.querySelectorAll('ul[aria-label="Notifications"] > li').length===1);await sheet.getByRole("combobox",{name:"Project",exact:true}).filter({hasText:"Unshared fixture"}).waitFor();
   if(process.env.DRASHX_NOTIFICATIONS_SHOTS)await p.screenshot({path:process.env.DRASHX_NOTIFICATIONS_SHOTS+"/filter-"+width+"-"+scheme+".png"});
   await pick("Person","Ezra Halevi");await p.waitForURL(url=>url.searchParams.has("person"));await pick("Project","All projects");await p.waitForURL(url=>!url.searchParams.has("only"));
   await pick("Person","Everyone");await p.waitForURL(url=>!url.searchParams.has("person"));
   await sheet.getByRole("combobox",{name:"Type",exact:true}).click();assert.deepEqual(await p.getByRole("option").allInnerTexts(),["All types","Replies","Mentions"]);await p.keyboard.press("Escape");
   await pick("Type","Mentions");await p.getByText("Nothing matches these filters.",{exact:true}).waitFor();
   await sheet.getByRole("button",{name:"Clear filters",exact:true}).click();await p.waitForURL(url=>!url.searchParams.has("type"));await sheet.getByRole("switch",{name:"Unread only",exact:true}).click();await p.waitForURL(url=>url.searchParams.get("unread")==="1");await row("commentary-"+done.id).waitFor({state:"detached"});
   await p.keyboard.press("Escape");await sheet.waitFor({state:"detached"});await p.getByRole("button",{name:"Filter notifications, 1 on",exact:true}).waitFor();await p.reload();await list.waitFor();assert.equal(await row("commentary-"+done.id).count(),0);await fits();
   await filterButton.click();await sheet.getByRole("button",{name:"Clear filters",exact:true}).click();await p.waitForURL(url=>!url.searchParams.has("unread"));await sheet.getByRole("button",{name:"Close",exact:true}).click();await row("commentary-"+done.id).waitFor();
   // Social: updates and their comments, from every project, with its own switch and types.
   await tab("Social",1).focus();await p.keyboard.press("Enter");await p.waitForURL(url=>url.searchParams.get("tab")==="social");await p.waitForFunction(()=>{const rows=document.querySelectorAll('ul[aria-label="Notifications"] > li');return rows.length===1&&rows[0].dataset.notification==="comment";});
   await list.getByRole("listitem").filter({hasText:"New comment"}).waitFor();assert.match(await list.locator("time").first().innerText(),/^(just now|\d+ min ago)$/);assert.equal(await list.locator("[data-notification-project] [data-notification-type]").count(),1);assert.equal(await current.count(),0);await fits();if(process.env.DRASHX_NOTIFICATIONS_SHOTS)await p.screenshot({path:process.env.DRASHX_NOTIFICATIONS_SHOTS+"/social-"+width+"-"+scheme+".png"});
   await filterButton.click();await sheet.getByRole("combobox",{name:"Type",exact:true}).click();assert.deepEqual(await p.getByRole("option").allInnerTexts(),["All types","Project updates","Comments"],"statuses are off here");await p.getByRole("option",{name:"Project updates",exact:true}).click();await p.getByText("Nothing matches these filters.",{exact:true}).waitFor();assert.equal(await sw.count(),0);await p.keyboard.press("Escape");await sheet.waitFor({state:"detached"});
   // Back on Project, the switch is on again; it turns with the keyboard, at once.
   await tab("Project",total-1).click();await p.waitForURL(url=>!url.searchParams.has("tab")&&!url.searchParams.has("scope")&&!url.searchParams.has("type"));await list.waitFor();
   notificationsDelay=700;await current.focus();await p.keyboard.press("Space");await p.waitForFunction(()=>document.querySelector('[role="switch"]')?.checked===false,{},{timeout:600});await p.waitForURL(url=>url.searchParams.get("scope")==="all");notificationsDelay=0;await row("commentary-"+elsewhere.id).waitFor();
   assert.equal(await current.evaluate(el=>document.activeElement===el),true);await p.keyboard.press("Space");await p.waitForURL(url=>!url.searchParams.has("scope"));await row("commentary-"+elsewhere.id).waitFor({state:"detached"});
   // Resolved only, and it gives way to Needs attention.
   await filterButton.click();const settled=sheet.getByRole("switch",{name:"Resolved only",exact:true});await settled.click();await p.waitForURL(url=>url.searchParams.get("resolved")==="1");await row("commentary-"+open.id).waitFor({state:"detached"});await row("commentary-"+done.id).waitFor();
   if(process.env.DRASHX_NOTIFICATIONS_SHOTS)await p.screenshot({path:process.env.DRASHX_NOTIFICATIONS_SHOTS+"/resolved-"+width+"-"+scheme+".png"});
   await sw.click();await p.waitForURL(url=>url.searchParams.get("attention")==="1"&&!url.searchParams.has("resolved"));await sw.click();await p.waitForURL(url=>!url.searchParams.has("attention"));await p.keyboard.press("Escape");await sheet.waitFor({state:"detached"});
   // Needs attention: unresolved replies only.
   await filterButton.click();await sw.click();await p.waitForURL(url=>url.searchParams.get("attention")==="1");await row("commentary-"+done.id).waitFor({state:"detached"});await p.keyboard.press("Escape");await sheet.waitFor({state:"detached"});await p.getByRole("button",{name:"Filter notifications, 1 on",exact:true}).waitFor();
   assert.equal((await keys())[0],"notification-article-"+articleReply.id);await fits();
   // A reply opens at the exact place, is marked read, and comes back to the same view.
   await row("commentary-"+open.id).getByRole("button").click();await p.waitForURL(url=>url.pathname==="/projects/review-fixture/commentary/genesis/1"&&url.searchParams.get("reply")===String(open.id));
   const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});await p.waitForFunction(id=>document.activeElement?.getAttribute("data-commentary-reply")===String(id),open.id);
   // A resolved reply, and anything under it, takes no new replies.
   const canReplyTo=id=>pane.locator('[data-commentary-reply="'+id+'"]').first().locator('button[aria-label^="Reply to"]').count();
   assert.equal(await canReplyTo(open.id),1);assert.equal(await canReplyTo(done.id),0);assert.equal(await canReplyTo(under.id),0);assert.equal(await pane.locator('[data-commentary-reply="'+under.id+'"] button[aria-label="Resolved, mark as unresolved"]').count(),0,"one pill, on the reply that was resolved");
   await pane.getByRole("link",{name:"Return to review queue"}).click();await p.waitForURL(url=>url.pathname==="/review"&&!url.searchParams.has("scope")&&url.searchParams.get("attention")==="1"&&url.hash==="#notification-commentary-"+open.id);
   await row("commentary-"+open.id).waitFor();assert.equal(await row("commentary-"+open.id).getByLabel("Unread").count(),0);
   await row("article-"+articleReply.id).getByRole("button").click();await p.waitForURL(url=>url.searchParams.get("note")===String(articleReply.id));await p.waitForFunction(id=>document.activeElement?.getAttribute("data-article-note")===String(id),articleReply.id);
   await p.getByRole("link",{name:"Return to review queue",exact:true}).click();await p.waitForURL(url=>url.hash==="#notification-article-"+articleReply.id);
   // A reply from another project returns to every project.
   await filterButton.click();await sheet.getByRole("button",{name:"Clear filters",exact:true}).click();await p.waitForURL(url=>!url.searchParams.has("attention"));await p.keyboard.press("Escape");await sheet.waitFor({state:"detached"});await current.click();await row("commentary-"+elsewhere.id).getByRole("button").click();await p.waitForURL(url=>url.pathname.startsWith("/projects/unshared-fixture/"));
   await pane.getByRole("link",{name:"Return to review queue"}).click();await p.waitForURL(url=>url.pathname==="/review"&&url.searchParams.get("scope")==="all");await badge(total-1);
   // Reading the project update clears it from the count.
   await tab("Social",1).click();await list.getByRole("button",{name:/New comment/}).click();await p.waitForURL(url=>url.searchParams.get("discussion")===post.id);await p.goto(base+"/review/project-updates");await p.waitForURL(url=>url.pathname==="/review");await badge(total-2);
   // Failure is never an empty list, and can be retried.
   notificationsFailure=true;await p.goto(base+"/review?project=review-fixture");await p.getByText("Notifications could not be loaded.").waitFor();assert.equal(await p.getByText("No notifications yet.").count(),0);await p.getByRole("button",{name:"Try again",exact:true}).click();await list.waitFor();
   // A row that no longer exists says so.
   const gone=await serial(()=>reply(recipient,"Deleted before it is opened"));await p.goto(base+"/review?project=review-fixture");await row("commentary-"+gone.id).waitFor();await serial(()=>q("delete from public.project_commentary_discussions where id=$1",[gone.id]));
   await row("commentary-"+gone.id).getByRole("button").click();await p.waitForURL(url=>url.searchParams.get("notice")==="unavailable");await p.getByText("That notification is no longer available.").waitFor();assert.equal(await row("commentary-"+gone.id).count(),0);
   assert.deepEqual(errors,[]);await c.close();console.log(width,scheme,notificationsFlat?"branches off:":"","two tabs, current project, needs attention, filters, exact place and return, updates, paging, retry PASS");
  }
 }else if(followFixture||followGateOffFixture){
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict do nothing",[privacy.version]);
  const handles=new Map([[owner,"fixture-owner"],[recipient,"fixture-recipient"],[viewer,"fixture-viewer"]]);
  for(const [id,handle] of handles)await serial(()=>actor(id,()=>q("insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version,search_discoverable) values($1,$2,$2,true,now(),$3,true)",[id,handle,privacy.version])));
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return {c,p};};
  const recipientProfile="/people/fixture-recipient",ownerProfile="/people/fixture-owner";
  if(followGateOffFixture){
    const t=await open(owner,390,recipientProfile);
    await t.p.getByRole("button",{name:"Block",exact:true}).waitFor();
    assert.equal(await t.p.getByRole("button",{name:"Follow @fixture-recipient",exact:true}).count(),0);
    await t.p.goto(base+"/settings?section=account");await t.p.getByRole("heading",{name:"Your account",exact:true}).waitFor();
    assert.equal(await t.p.getByRole("heading",{name:"Your connections",exact:true}).count(),0);
    await t.c.close();console.log("Follow creation gate off: block control intact, no dormant follow UI PASS");
  }else{
    const guest=await open(null,390,recipientProfile);await guest.p.getByRole("heading",{name:"fixture-recipient",exact:true}).waitFor();
    assert.equal(await guest.p.getByRole("button",{name:/^Follow @/}).count(),0);assert.equal(await guest.p.getByText("Followers",{exact:true}).count(),0);await guest.c.close();
    for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
      const author=await open(owner,width,recipientProfile),other=await open(recipient,width,ownerProfile);
      await author.p.emulateMedia({colorScheme:scheme});await other.p.emulateMedia({colorScheme:scheme});
      const aFollow=()=>author.p.getByRole("button",{name:"Follow @fixture-recipient",exact:true}),aUnfollow=()=>author.p.getByRole("button",{name:"Unfollow @fixture-recipient",exact:true});
      const bFollow=()=>other.p.getByRole("button",{name:"Follow @fixture-owner",exact:true}),bUnfollow=()=>other.p.getByRole("button",{name:"Unfollow @fixture-owner",exact:true});
      await aFollow().waitFor();assert((await aFollow().boundingBox()).height>=44);await aFollow().click();await aUnfollow().waitFor();
      assert.equal(await author.p.getByText("Mutual follow",{exact:true}).count(),0);assert.equal(await author.p.getByText("Followers",{exact:true}).count(),0);
      await other.p.reload();await bFollow().waitFor();assert.equal(await other.p.getByText("Mutual follow",{exact:true}).count(),0);
      await bFollow().click();await bUnfollow().waitFor();await other.p.getByText("Mutual follow",{exact:true}).waitFor();
      await author.p.reload();await author.p.getByText("Mutual follow",{exact:true}).waitFor();
      await author.p.goto(base+"/settings?section=account");const connectionHeading=author.p.getByRole("heading",{name:"Your connections",exact:true});await connectionHeading.waitFor();
      const section=author.p.locator("section").filter({has:connectionHeading}).last();
      await section.getByText("1 follower · 1 following",{exact:true}).waitFor();
      await author.p.goto(base+recipientProfile);await aUnfollow().waitFor();
      // Block and Unblock sit in the profile's More menu, and only Block asks first.
      const more=async(q,name)=>{await q.getByRole("button",{name:"More profile actions",exact:true}).filter({visible:true}).click();const item=q.getByRole("button",{name,exact:true}).filter({visible:true});await item.waitFor();return item;};
      await (await more(author.p,"Block")).click();await author.p.getByRole("dialog",{name:"Block @fixture-recipient?"}).getByRole("button",{name:"Block account",exact:true}).click();
      await author.p.getByText("Account blocked.",{exact:true}).waitFor();await aUnfollow().waitFor({state:"detached"});
      assert.equal((await serial(()=>q("select * from private.user_follows"))).length,0);
      await other.p.reload();await more(other.p,"Block");assert.equal(await bFollow().count()+await bUnfollow().count(),0);
      await (await more(author.p,"Unblock")).click();await aFollow().waitFor();
      await other.p.reload();await bFollow().waitFor();assert.equal(await other.p.getByText("Mutual follow",{exact:true}).count(),0);
      await aFollow().click();await aUnfollow().waitFor();
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[recipient])));
      await author.p.goto(base+"/settings?section=account");await connectionHeading.waitFor();await author.p.getByText("Followed account",{exact:true}).waitFor();
      await author.p.getByRole("button",{name:/^Unfollow account followed /}).click();await author.p.getByText("You aren’t following anyone yet.",{exact:true}).waitFor();
      assert.equal((await serial(()=>q("select * from private.user_follows"))).length,0);
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=true,publication_consent_at=now(),publication_privacy_version=$2 where user_id=$1",[recipient,privacy.version])));
      assert(await author.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await other.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await author.c.close();await other.c.close();console.log(width,scheme,"follow, mutual, private counts, block removal both ways, no restoration, hidden-profile unfollow PASS");
    }
  }
 }else if(blockFixture||blockGateOffFixture){
  // Only the isolated fixture registry receives this synthetic reviewed
  // publication notice, matching the fixture's legal acceptance version.
  await q("insert into private.profile_publication_policies(version,reviewed_published_at,reviewed_title,reviewed_body_sha256) select version,published_at,title,encode(sha256(convert_to(body,'UTF8')),'hex') from public.legal_documents where slug='privacy' and version=$1 on conflict do nothing",[privacy.version]);
  const handles=new Map([[owner,"fixture-owner"],[recipient,"fixture-recipient"],[viewer,"fixture-viewer"]]);
  for(const [id,handle] of handles)await serial(()=>actor(id,()=>q("insert into public.public_profile_drafts(user_id,public_name,handle,published,publication_consent_at,publication_privacy_version,search_discoverable) values($1,$2,$2,true,now(),$3,true)",[id,handle,privacy.version])));
  const open=async(id,width,href)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(18000);await p.goto(base+href);return{c,p};};
  const recipientProfile="/people/fixture-recipient",ownerProfile="/people/fixture-owner";
  if(blockGateOffFixture){
    const profile=await open(owner,390,recipientProfile);await profile.p.getByRole("heading",{name:"fixture-recipient",exact:true}).waitFor();
    assert.equal(await profile.p.getByRole("button",{name:"Block",exact:true}).count(),0);
    await profile.p.goto(base+"/settings?section=security");await profile.p.getByRole("heading",{name:"Security and password",exact:true}).waitFor();assert.equal(await profile.p.getByRole("heading",{name:"Blocked accounts",exact:true}).count(),0);
    await profile.c.close();console.log("Block gate off: no dormant public or Settings controls PASS");
  }else{
    const guest=await open(null,390,recipientProfile);await guest.p.getByRole("heading",{name:"fixture-recipient",exact:true}).waitFor();assert.equal(await guest.p.getByRole("button",{name:"Block",exact:true}).count(),0);await guest.c.close();
    const root=await serial(()=>actor(owner,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,'Owner discussion root') returning id",[commentary.id,owner])));
    const preexisting=await serial(()=>actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body,reply_to_id) values($1,$2,'Earlier reply',$3) returning id",[commentary.id,recipient,root.id])));
    const article=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Shared article','Article content') returning id",[project.id]);
    const rootNote=await serial(()=>actor(owner,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Owner article note') returning id",[article.id])));
    const editorHref="/projects/review-fixture/commentary/genesis/1?v=1",articleHref=`/projects/review-fixture/commentary/genesis/1/introductions/${article.id}`;
    for(const [width,scheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
      const author=await open(owner,width,recipientProfile),collaborator=await open(recipient,width,ownerProfile);
      await author.p.emulateMedia({colorScheme:scheme});await collaborator.p.emulateMedia({colorScheme:scheme});
      const block=author.p.getByRole("button",{name:"Block",exact:true});await block.waitFor();
      assert((await block.boundingBox()).height>=44);
      author.p.once("dialog",dialog=>dialog.dismiss());await block.click();
      assert.equal((await serial(()=>q("select * from private.user_blocks"))).length,0);
      author.p.once("dialog",dialog=>dialog.accept());await block.click();await author.p.getByRole("button",{name:"Unblock",exact:true}).waitFor();
      assert.equal((await serial(()=>q("select * from private.user_blocks"))).length,1);
      await collaborator.p.reload();await collaborator.p.getByRole("button",{name:"Block",exact:true}).waitFor(); // incoming block not exposed
      await author.p.goto(base+"/review?project=review-fixture");await author.p.getByText("No notifications yet.",{exact:true}).waitFor();
      await collaborator.p.goto(base+editorHref);await collaborator.p.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();
      const pane=width<768?collaborator.p.getByRole("dialog",{name:"Commentary"}):collaborator.p.getByRole("complementary",{name:"Commentary panel"});
      await pane.getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();
      const thread=pane.locator("[data-commentary-thread]").first();await thread.locator('button[aria-controls$="-open"]').click();
      await thread.getByText("Owner discussion root",{exact:true}).waitFor();
      await thread.getByText("Earlier reply",{exact:true}).waitFor();
      assert.equal(await thread.locator(`[data-commentary-reply="${root.id}"]`).getByRole("button",{name:/^Reply to /}).count(),0);
      assert.equal(await thread.getByRole("textbox",{name:"Write a reply",exact:true}).filter({visible:true}).count(),0);
      const self=thread.locator(`[data-commentary-reply="${preexisting.id}"]`).getByRole("button",{name:/^Reply to /});
      await self.waitFor({state:"attached"});if(width>=768)await thread.locator(`[data-commentary-reply="${preexisting.id}"]`).hover();await self.click();const draft=thread.getByRole("textbox",{name:"Write a reply",exact:true});await draft.waitFor();await draft.fill("Draft before cancellation");
      await thread.getByRole("button",{name:"Cancel reply target",exact:true}).click();await draft.waitFor({state:"hidden"});await collaborator.p.waitForFunction(id=>document.activeElement?.closest("[data-commentary-reply]")?.getAttribute("data-commentary-reply")===String(id),preexisting.id);
      await self.click();await draft.waitFor();assert.equal(await draft.inputValue(),"Draft before cancellation");
      await collaborator.p.goto(base+articleHref);const notes=collaborator.p.getByRole("complementary",{name:"Project discussion"});await notes.getByText("Owner article note",{exact:true}).waitFor();assert.equal(await notes.locator(`[data-article-note="${rootNote.id}"]`).getByRole("button",{name:/^Reply to /}).count(),0);
      await author.p.goto(base+"/settings?section=security");const list=author.p.getByRole("heading",{name:"Blocked accounts",exact:true});await list.waitFor();
      await author.p.getByRole("button",{name:"Unblock @fixture-recipient",exact:true}).waitFor();
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=false,publication_consent_at=null where user_id=$1",[recipient])));
      await author.p.reload();await list.waitFor();await author.p.getByText("Blocked account",{exact:true}).waitFor();
      await author.p.getByRole("button",{name:/^Unblock account blocked /}).click();await author.p.getByText("No blocked accounts.",{exact:true}).waitFor();
      assert.equal((await serial(()=>q("select * from private.user_blocks"))).length,0);
      await serial(()=>actor(recipient,()=>q("update public.public_profile_drafts set published=true,publication_consent_at=now(),publication_privacy_version=$2 where user_id=$1",[recipient,privacy.version])));
      await collaborator.p.reload();await notes.locator(`[data-article-note="${rootNote.id}"]`).getByRole("button",{name:"Reply to @fixture-owner",exact:true}).waitFor();
      assert(await author.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert(await collaborator.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await author.c.close();await collaborator.c.close();console.log(width,scheme,"profile block confirm/cancel, private direction, Review hide, shared reads, reply control, hidden-profile unblock PASS");
    }
  }
 }else if(articleMentionFixture||articleMentionLegacyFixture||articleMentionGateOffFixture){
  const labels=await serial(()=>actor(owner,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));
  const recipientLabel=labels.find(x=>x.user_id===recipient).label,viewerLabel=labels.find(x=>x.user_id===viewer).label,ownerLabel=labels.find(x=>x.user_id===owner).label;
  for(const [width,scheme] of ((articleMentionLegacyFixture||articleMentionGateOffFixture)?[[390,"light"]]:[[320,"dark"],[390,"light"],[1280,"dark"]])){
   const article=await first("insert into public.chapter_intro_articles(project_id,scope,chapter_id,title,body) values($1,'chapter',$2,$3,'A fixture article') returning id",[project.id,chapter.id,"Article mention "+width]);
   const root=await actor(recipient,()=>first("insert into public.chapter_intro_notes(article_id,body) values($1,'Article reply target') returning id",[article.id]));
   const author=await make(owner,width),p=await author.newPage();p.setDefaultTimeout(18000);await p.emulateMedia({colorScheme:scheme});await p.goto(base+`/projects/review-fixture/commentary/genesis/1/introductions/${article.id}`);
   const pane=p.getByRole("complementary",{name:"Project discussion"});await pane.waitFor();
   const target=pane.locator(`[data-article-note="${root.id}"]`);await target.getByRole("button",{name:"Reply to "+recipientLabel,exact:true}).click();
   const textarea=pane.getByRole("textbox",{name:"Reply",exact:true});await textarea.waitFor();
   assert.match(await textarea.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby"))?.textContent??""),/Visible to project members.*Never included in book exports/);
   await textarea.fill("@");
   const picker=pane.getByRole("listbox",{name:"Mention project member"});
   if(articleMentionLegacyFixture||articleMentionGateOffFixture){
    assert.equal(await picker.count(),0);
    await textarea.fill("Legacy draft");await pane.getByRole("button",{name:"Cancel article reply target"}).click();assert.equal(await pane.getByRole("textbox",{name:"Discussion note",exact:true}).inputValue(),"Legacy draft");
    await target.getByRole("button",{name:"Reply to "+recipientLabel,exact:true}).click();await pane.getByRole("button",{name:"Post reply",exact:true}).click();await pane.getByText("Legacy draft",{exact:true}).waitFor();
    console.log(articleMentionGateOffFixture?"Article mention gate off (thread gate on): no picker, reply and draft PASS":"Missing article mention capability: nested reply works, no picker and retained draft PASS");await author.close();continue;
   }
   await picker.waitFor();assert.equal(await picker.getByRole("option",{name:ownerLabel,exact:true}).count(),0);
   assert(await picker.getByRole("option").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
   await picker.getByRole("option",{name:recipientLabel,exact:true}).click();
   await textarea.press("End");await textarea.press("@");await picker.getByRole("option",{name:viewerLabel,exact:true}).waitFor();
   if(width>=768){await textarea.fill(recipientLabel+" @"+viewerLabel.slice(1));await textarea.press("End");await picker.getByRole("option",{name:viewerLabel,exact:true}).waitFor();await textarea.press("Enter");}
   else await picker.getByRole("option",{name:viewerLabel,exact:true}).click();
   await textarea.press("End");await textarea.type("article reply "+width);const draft=await textarea.inputValue();
   await pane.getByText("2 tagged members",{exact:true}).waitFor();
   await pane.getByRole("button",{name:"Cancel article reply target",exact:true}).click();assert.equal(await pane.getByRole("textbox",{name:"Discussion note",exact:true}).inputValue(),draft);
   assert.equal(await pane.getByText("2 tagged members",{exact:true}).count(),0);
   await target.getByRole("button",{name:"Reply to "+recipientLabel,exact:true}).click();await pane.getByText("2 tagged members",{exact:true}).waitFor();
   assert.equal(await textarea.inputValue(),draft);
   await pane.getByRole("button",{name:"Post reply",exact:true}).click();
   let saved;for(let i=0;i<40&&!saved;i++){saved=await serial(()=>first("select id,mention_targets from public.chapter_intro_notes where article_id=$1 and body=$2",[article.id,draft.trim()]));if(!saved)await sleep(250);}
   if(!saved)console.log("article mention save diagnostic",await pane.innerText());assert(saved);assert.deepEqual(saved.mention_targets.map(x=>x.user_id).sort(),[recipient,viewer].sort());
   await pane.locator(`[data-article-note="${saved.id}"]`).waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   for(const id of [recipient,viewer]){
    const context=await make(id,width),review=await context.newPage();review.setDefaultTimeout(18000);await review.goto(base+"/review?project=review-fixture");
    const item=review.locator(`#notification-article-${saved.id}`);await item.waitFor();assert.equal(await item.count(),1);
    await item.getByText(id===viewer?/mentioned you$/:/replied to you$/).waitFor();assert.equal(await item.getByLabel("Unread").count(),1);
    await item.getByRole("button").click();await review.waitForURL(url=>url.searchParams.get("note")===String(saved.id)&&url.pathname.endsWith("/introductions/"+article.id));
    await review.waitForFunction(n=>document.activeElement?.getAttribute("data-article-note")===String(n),saved.id);
    await review.getByRole("link",{name:"Return to review queue",exact:true}).click();await review.waitForURL(url=>url.hash===`#notification-article-${saved.id}`);await item.waitFor();assert.equal(await item.getByLabel("Unread").count(),0);
    await context.close();
   }
   await author.close();console.log(width,scheme,"article selected mentions, direct overlap, mention-only exact Review focus/read, cancel draft, and keyboard/touch PASS");
  }
 }else if(articleThreadFixture){
  const labels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));
  const ownerLabel=labels.find(x=>x.user_id===owner).label,recipientLabel=labels.find(x=>x.user_id===recipient).label;
  const article=await first("insert into public.chapter_intro_articles(project_id,scope,title,body) values($1,'project','Threaded article','A selected passage for the fixture.') returning id",[project.id]);
  const href=base+`/projects/review-fixture/commentary/genesis/1/introductions/${article.id}`;
  for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
   const root=await first("insert into public.chapter_intro_notes(article_id,author_id,body,quote) values($1,$2,$3,'Existing quote') returning id",[article.id,owner,"Article root "+width]);
   const other=await first("insert into public.chapter_intro_notes(article_id,author_id,body) values($1,$2,$3) returning id",[article.id,owner,"Separate article root "+width]);
   const open=async(id)=>{const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(15000);await p.emulateMedia({colorScheme});await p.goto(href);const pane=p.getByRole("complementary",{name:"Project discussion"});await pane.waitFor();return {c,p,pane};};
   const author=await open(owner),collaborator=await open(recipient);
   const row=(t,id)=>t.pane.locator(`[data-article-note="${id}"]`);
   const text=t=>t.pane.locator('textarea[name="body"]');
   const choose=async(t,id,label)=>{await row(t,id).getByRole("button",{name:"Reply to "+label,exact:true}).click();await t.pane.getByText("Replying to "+label,{exact:true}).waitFor();
    // #571: one form, inside the note being answered, focused and in view.
    await row(t,id).locator("[data-reply-slot] textarea[name=body]").waitFor();assert.equal(await text(t).count(),1);
    await t.p.waitForFunction(()=>document.activeElement?.getAttribute("name")==="body"&&(b=>b.top>=0&&b.bottom<=innerHeight)(document.activeElement.form.getBoundingClientRect()));};
   const post=async(t,body)=>{await text(t).fill(body);await t.pane.getByRole("button",{name:"Post reply",exact:true}).click();let saved;
      for(let i=0;i<30&&!saved;i++){saved=await serial(()=>first("select id,parent_id,thread_root_id from public.chapter_intro_notes where body=$1",[body]));if(!saved)await sleep(300);}assert(saved);await row(t,saved.id).waitFor();return saved;};
   await row(collaborator,root.id).getByText("Existing quote",{exact:true}).waitFor();
   await choose(collaborator,root.id,ownerLabel);
   assert.equal(await text(collaborator).count(),1);await text(collaborator).fill("Article draft");
   await collaborator.pane.getByRole("button",{name:"Cancel article reply target",exact:true}).click();
   assert.equal(await text(collaborator).inputValue(),"Article draft");
   assert.equal(await collaborator.pane.locator('input[name="parent"]').count(),0);
   await collaborator.p.waitForFunction(id=>document.activeElement?.closest("[data-article-note]")?.getAttribute("data-article-note")===String(id),root.id);
   assert.equal(await collaborator.pane.locator("[data-reply-slot] textarea").count(),0);
   await choose(collaborator,other.id,ownerLabel);assert.equal(await text(collaborator).inputValue(),"Article draft");
   await collaborator.p.evaluate(()=>{document.documentElement.dir="rtl";});assert(await collaborator.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const place=await Promise.all([row(collaborator,other.id).boundingBox(),text(collaborator).boundingBox()]);assert(place[1].x>=place[0].x-1&&place[1].x+place[1].width<=place[0].x+place[0].width+1,JSON.stringify(place));
   if(process.env.DRASHX_REPLY_SHOTS)await collaborator.p.screenshot({path:`${process.env.DRASHX_REPLY_SHOTS}/article-rtl-${width}.png`});
   await collaborator.p.evaluate(()=>{document.documentElement.dir="ltr";});
   await choose(collaborator,root.id,ownerLabel);
   const child=await post(collaborator,"Article child "+width);assert.equal(child.parent_id,root.id);assert.equal(child.thread_root_id,root.id);
   await author.p.reload();await row(author,child.id).waitFor();await choose(author,child.id,recipientLabel);
   const grandchild=await post(author,"Article grandchild "+width);assert.equal(grandchild.parent_id,child.id);assert.equal(grandchild.thread_root_id,root.id);
   await row(author,grandchild.id).getByText("Reply to "+recipientLabel,{exact:true}).waitFor();
   const group=author.pane.locator(`[data-article-thread-root="${root.id}"]`);
   assert.deepEqual(await group.locator("[data-article-note]").evaluateAll(els=>els.map(el=>Number(el.getAttribute("data-article-note")))),[root.id,child.id,grandchild.id]);
   assert.equal(await group.locator('[data-nested-note="true"]').count(),2);
   assert.equal(await author.pane.locator(`[data-article-thread-root="${other.id}"] [data-article-note]`).count(),1);
   const viewerPage=await open(viewer);assert.equal(await viewerPage.pane.getByRole("button",{name:/^Reply to /}).count(),0);assert.equal(await viewerPage.pane.getByRole("button",{name:"New note",exact:true}).count(),0);await viewerPage.c.close();
   // Root-note selection remains available independently of reply targeting.
   const passage=author.p.getByRole("article").getByText("A selected passage for the fixture.",{exact:true});
   await passage.evaluate(el=>{const r=document.createRange();r.selectNodeContents(el);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(r);});
   await author.pane.getByRole("button",{name:"New note",exact:true}).click();
   await author.pane.locator('input[name="quote"]').waitFor({state:"attached"});
   assert.equal(await author.pane.locator('input[name="quote"]').inputValue(),"A selected passage for the fixture.");
   await text(author).fill("Quoted new note "+width);await author.pane.getByRole("button",{name:"Add note",exact:true}).click();
   await author.pane.getByText("Quoted new note "+width,{exact:true}).waitFor();
   const quote=await serial(()=>first("select quote,parent_id from public.chapter_intro_notes where body=$1",["Quoted new note "+width]));assert.equal(quote?.quote,"A selected passage for the fixture.");assert.equal(quote?.parent_id,null);
   // No new destructive article-note rights. Privileged fixture removes one
   // root to prove surviving group remains visible with neutral attribution.
   await serial(()=>q("delete from public.chapter_intro_notes where id=$1",[root.id]));
   await author.p.reload();await group.getByText("Original note unavailable",{exact:true}).waitFor();
   await row(author,child.id).getByText("Reply to unavailable reply",{exact:true}).waitFor();
   assert.equal(await group.locator("[data-article-note]").count(),2);
   assert(await author.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await collaborator.c.close();await author.c.close();console.log(width,colorScheme,"article nested reply, cancel retains draft, quote preserved, one group, readonly and removed-root display PASS");
  }
  oldThreadSchema=true;const c=await make(recipient,390),p=await c.newPage();await p.goto(href);const pane=p.getByRole("complementary",{name:"Project discussion"});await pane.getByRole("button",{name:"New note",exact:true}).waitFor();assert.equal(await pane.locator('[data-nested-note="true"]').getByRole("button",{name:/^Reply to /}).count(),0);await c.close();console.log("Missing article thread column preserves legacy note UI PASS");
 }else if(nestedFixture){
  const labels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));
  const ownerLabel=labels.find(x=>x.user_id===owner).label,recipientLabel=labels.find(x=>x.user_id===recipient).label;
  for(const width of [320,390,1280]){
   const root=await first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,owner,"Root fixture "+width]);
   const other=await first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[commentary.id,owner,"Separate root "+width]);
   const open=async(id)=>{
    const c=await make(id,width),p=await c.newPage();p.setDefaultTimeout(15000);
    if(width===390)await p.emulateMedia({colorScheme:"dark"});
    await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1&commentary="+commentary.id);
    const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"});
    await pane.waitFor();
    const thread=pane.locator("[data-commentary-thread]").first();await thread.waitFor();if(await thread.locator('button[aria-controls$="-open"]').getAttribute("aria-expanded")==="false")await thread.locator('button[aria-controls$="-open"]').click();
    return {c,p,pane,thread};
   };
   const author=await open(owner),collaborator=await open(recipient);
   const row=(t,id)=>t.thread.locator(`[data-commentary-reply="${id}"]`);
   const choose=async(t,id,label)=>{const item=row(t,id);await item.waitFor();if(width>=768)await item.hover();await item.getByRole("button",{name:"Reply to "+label,exact:true}).click();await t.thread.getByText("Replying to "+label,{exact:true}).waitFor();await under(t,item);};
   // #571: the one form sits right under the reply being answered, inside the thread's width, and in view.
   const under=async(t,item)=>{await item.locator("[data-reply-slot]").getByRole("textbox",{name:"Write a reply",exact:true}).waitFor();assert.equal(await composer(t).count(),1);
    const [text,form]=await Promise.all([item.locator("p").filter({visible:true}).last().boundingBox(),composer(t).boundingBox()]);const all=await item.boundingBox();assert(form.y>=all.y&&form.y+form.height<=all.y+all.height+1&&form.x>=all.x&&form.x+form.width<=width,JSON.stringify({text,form,all}));assert(form.y>=0&&form.y+form.height<=860,"form in view");};
   const composer=t=>t.thread.getByRole("textbox",{name:"Write a reply",exact:true});
   const post=async(t,body)=>{await composer(t).fill(body);await t.thread.getByRole("button",{name:"Send reply",exact:true}).click();let saved;for(let i=0;i<30&&!saved;i++){saved=await serial(()=>first("select id,reply_to_id,thread_root_id from public.project_commentary_discussions where body=$1",[body]));if(!saved)await sleep(300);}assert(saved,"reply stored");await row(t,saved.id).waitFor();return saved;};
   assert.equal(await composer(collaborator).count(),1);
   await composer(collaborator).fill("Retain my draft");
   await choose(collaborator,root.id,ownerLabel);
   assert.equal(await composer(collaborator).inputValue(),"Retain my draft");
   await collaborator.thread.getByRole("button",{name:"Cancel reply target",exact:true}).click();
   assert.equal(await composer(collaborator).inputValue(),"Retain my draft");
   assert.equal(await collaborator.thread.locator('input[name="replyTo"]').count(),0);
   // Cancel goes back to the control that opened it; the form returns to the end of the thread.
   await collaborator.p.waitForFunction(id=>document.activeElement?.closest("[data-commentary-reply]")?.getAttribute("data-commentary-reply")===String(id)&&document.activeElement.getAttribute("aria-label")?.startsWith("Reply to "),root.id);
   assert.equal(await collaborator.thread.locator("[data-reply-slot] textarea").count(),0);
   await choose(collaborator,other.id,ownerLabel);assert.equal(await composer(collaborator).inputValue(),"Retain my draft");
   assert.equal(await row(collaborator,root.id).locator("textarea").count(),0);
   if(process.env.DRASHX_REPLY_SHOTS)await collaborator.p.screenshot({path:`${process.env.DRASHX_REPLY_SHOTS}/reply-${width}.png`});
   await choose(collaborator,root.id,ownerLabel);
   await collaborator.p.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Write a reply");
   const child=await post(collaborator,"Child fixture "+width);
   assert.equal(child.reply_to_id,root.id);assert.equal(child.thread_root_id,root.id);
   // Open a new UI read after the other person's write, then reply to the child.
   await author.c.close();const fresh=await open(owner);
   await choose(fresh,child.id,recipientLabel);
   const grandchild=await post(fresh,"Grandchild fixture "+width);
   assert.equal(grandchild.reply_to_id,child.id);assert.equal(grandchild.thread_root_id,root.id);
   await row(fresh,grandchild.id).getByText("Reply to "+recipientLabel,{exact:true}).waitFor();
   const group=fresh.thread.locator(`[data-reply-thread-root="${root.id}"]`);
   assert.deepEqual(await group.locator("[data-commentary-reply]").evaluateAll(els=>els.map(el=>Number(el.getAttribute("data-commentary-reply")))),[root.id,child.id,grandchild.id]);
   assert.equal(await group.locator('[data-nested-reply="true"]').count(),2);
   assert.equal(await fresh.thread.locator(`[data-reply-thread-root="${other.id}"] [data-commentary-reply]`).count(),1);
   assert.equal(await composer(fresh).count(),1);
   assert(await fresh.p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const readOnly=await open(viewer);assert.equal(await composer(readOnly).count(),0);
   assert.equal(await readOnly.thread.getByRole("button",{name:/^Reply to /}).count(),0);
   await readOnly.c.close();
   // Original author's deletion leaves both replies as one grouped thread.
   const rootRow=row(fresh,root.id);if(width>=768)await rootRow.hover();
   await rootRow.getByRole("button",{name:"Reply options",exact:true}).click();
   await fresh.p.getByRole("button",{name:"Delete reply",exact:true}).click();await fresh.p.getByRole("dialog",{name:"Delete this reply?"}).getByRole("button",{name:"Delete reply",exact:true}).click();await rootRow.waitFor({state:"hidden"});
   await group.getByText("Original reply unavailable",{exact:true}).waitFor();
   assert.deepEqual(await group.locator("[data-commentary-reply]").evaluateAll(els=>els.map(el=>Number(el.getAttribute("data-commentary-reply")))),[child.id,grandchild.id]);
   await row(fresh,child.id).getByText("Reply to unavailable reply",{exact:true}).waitFor();
   assert.equal((await first("select thread_root_id from public.project_commentary_discussions where id=$1",[grandchild.id])).thread_root_id,root.id);
   await collaborator.c.close();await fresh.c.close();
   console.log(width,"single composer, cancel retains draft, child/grandchild groups, actual parent IDs, private alias, permissions, deleted root PASS");
  }
  oldThreadSchema=true;
  const c=await make(recipient,390),p=await c.newPage();await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1&commentary="+commentary.id);
  const thread=p.getByRole("dialog",{name:"Commentary"}).locator("[data-commentary-thread]").first();await thread.waitFor();if(await thread.locator('button[aria-controls$="-open"]').getAttribute("aria-expanded")==="false")await thread.locator('button[aria-controls$="-open"]').click();
  await thread.getByRole("textbox",{name:"Write a reply",exact:true}).waitFor();assert.equal(await thread.getByRole("button",{name:/^Reply to /}).count(),0);
  await c.close();console.log("Missing thread fields: legacy flat reply UI remains available PASS");
 }else if(process.env.DRASHX_REVIEW_BADGE_ONLY==="1"){
  for(const width of [390,1280]){
   const ctx=await make(owner,width),page=await ctx.newPage();page.setDefaultTimeout(10000);
   for(const count of [0,1,12,125]){
    reviewBadgeTestCount=count;
    await page.goto(base+"/review?project=review-fixture");
    const nav=page.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
    const link=nav.getByRole("link",{name:count?`Review, ${count} items need review`:"Review",exact:true});
    await link.waitFor();
    const marker=link.locator("[data-review-badge]");
    if(!count){assert.equal(await marker.count(),0);continue;}
    if(width>=1280){
      await link.locator('[data-review-badge="icon"]').waitFor();
    }
    const anchor=link.locator("[data-review-icon]"),badge=await marker.boundingBox(),icon=await anchor.boundingBox(),tile=await link.boundingBox();
    assert(badge&&icon&&tile);assert.equal(await marker.innerText(),count>99?"99+":String(count));
    assert(badge.y<icon.y&&badge.y+badge.height>icon.y,"badge overlaps the icon's top corner");
    assert(badge.x+badge.width<=tile.x+tile.width+1,JSON.stringify({width,count,badge,icon,tile}));
    if(width<768)assert.equal(await marker.getAttribute("data-review-badge"),"icon");
    assert.equal(await marker.getAttribute("aria-hidden"),"true");
    if(count===125){
      await page.evaluate(()=>{document.documentElement.dir="rtl";});
      const mirrored=await marker.boundingBox(),rtlIcon=await anchor.boundingBox();
      assert(mirrored&&rtlIcon&&mirrored.x<rtlIcon.x+rtlIcon.width/2,"badge mirrors in RTL");
    }
    if(count===125)await page.evaluate(()=>{document.documentElement.dir="ltr";});
    if(width>=1280){
      await page.getByRole("button",{name:"Expand sidebar",exact:true}).click();
      await link.locator('[data-review-badge="label"]').waitFor();
      const label=link.locator(".dx-nav-label"),lb=await label.boundingBox(),bb=await marker.boundingBox();
      assert(lb&&bb&&Math.abs(lb.y+lb.height/2-bb.y-bb.height/2)<4&&bb.x>=lb.x+lb.width-1,"expanded badge beside label");
      await page.getByRole("button",{name:"Collapse sidebar",exact:true}).click();
    }
   }
   console.log(width,"0/1/12/99+, icon overlap, accessible full count, RTL PASS");await ctx.close();
  }
 }else if(process.env.DRASHX_READER_WIDTH_ONLY==="1"){
  for(const width of [320,390,960,1280,1440,1600,1920]){
   const context=await make(owner,width);
   const page=await context.newPage();page.setDefaultTimeout(15000);
   await page.addInitScript(()=>localStorage.setItem("drashx-reader-prefs",JSON.stringify({theme:"system",layout:"stacked",show:"both",fontStep:1,originalFontStep:null,vowels:true,cantillation:true})));
   await page.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");
   const reader=page.locator('[data-reader-content][data-reader-layout="stacked"]');
   const pane=page.getByRole("region",{name:"Scripture reader",exact:true});
   await reader.waitFor();
   const measure=async()=>{const r=await reader.boundingBox(),p=await pane.boundingBox();assert(r&&p);return {reader:Math.round(r.width),pane:Math.round(p.width),gutter:Math.round(r.x-p.x)};};
   const initial=await measure();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(width>=768){
    assert(initial.reader>=initial.pane*0.9,"use available stacked workspace");
    await page.getByRole("button",{name:/^Collapse commentary$/i}).click();
    await page.locator('[data-reader-workspace]:not([data-project-panel-open])').waitFor();
    const focused=await measure();assert(focused.reader<=850,"focused reading preserves comfortable measure");
    await page.getByRole("button",{name:/^Expand commentary$/i}).click();
    await page.locator('[data-reader-workspace][data-project-panel-open]').waitFor();
    assert.deepEqual(await measure(),initial,"reopening restores the same layout");
    await page.getByRole("button",{name:"Reader options",exact:true}).click();
    const options=page.getByRole("dialog",{name:"Reader options"});
    await options.getByRole("button",{name:"Side by side",exact:true}).click();
    await options.getByRole("button",{name:"Close options"}).click();
    await page.locator('[data-reader-content][data-reader-layout="parallel"]').waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }else{assert.equal(initial.reader,initial.pane);}
   console.log(width,"reader width PASS",initial);
   await context.close();
  }
 }else if(coverageOnly){
  const source=base+"/projects/review-fixture/commentary/genesis/1";
  const row=(page,number)=>page.locator('[id="Gen.1.'+number+'"]');
  const line=(page,number,lane)=>row(page,number).locator('[data-verse-coverage="'+lane+'"]');
  const openSettings=async(page,width)=>{
   const overflow=page.getByRole("button",{name:"Page options",exact:true});
   if(width<768&&await overflow.isVisible())await overflow.click();
   await page.getByRole("button",{name:"Reader options",exact:true}).click();
   return page.getByRole("dialog",{name:"Reader options",exact:true});
  };
  for(const width of process.env.DRASHX_REVIEW_WIDTH?[Number(process.env.DRASHX_REVIEW_WIDTH)]:[320,390,768,1280]){
   if(coveragePaletteOnly&&width===390){
    const {DEFAULT_READER_PREFS}=await import("../lib/reader-prefs.ts");
    await q("update public.profiles set reader_prefs=$1::jsonb where id=$2",[JSON.stringify({...DEFAULT_READER_PREFS,coverage:{showCommentary:true,showTranslation:true,commentaryColor:"cyan",translationColor:"teal"}}),owner]);
   }
   const context=await make(owner,width),page=await context.newPage();
   await page.goto(source);
   const c1=line(page,1,"commentary"),c2=line(page,2,"commentary"),c4=line(page,4,"commentary"),t2=line(page,2,"translation"),t3=line(page,3,"translation");
   await c1.waitFor();
   if(coveragePaletteOnly&&width===390){
    await page.waitForFunction(()=>document.querySelector('[id="Gen.1.2"] [data-verse-coverage="translation"]')?.getAttribute("data-coverage-color")==="teal");
    assert.equal(await c1.getAttribute("data-coverage-color"),"blue","legacy collision migrates only cyan to pastel blue");
   }
   const [b1,b2,b4,tb2,tb3]=await Promise.all([c1,c2,c4,t2,t3].map(l=>l.boundingBox()));
   assert(b1&&b2&&b4&&tb2&&tb3);
   assert.equal(b1.width,2);assert.equal(tb2.width,2);
   assert(Math.abs(b1.y+b1.height-b2.y)<1,"commentary coverage joins");
   assert(Math.abs(tb2.y+tb2.height-tb3.y)<1,"translation coverage joins");
   assert(b4.y>b2.y+b2.height+10,"a verse without commentary breaks the line");
   assert(b1.x>=0&&tb2.x>=b2.x+b2.width+2,"lanes fit without overlap");
   assert.equal(await line(page,3,"commentary").count(),0);
   assert.equal(await line(page,1,"translation").count(),0);
   assert(await row(page,1).locator('p[lang="he"]').innerText().then(s=>s.length>25&&/[ְ-ּ]/.test(s)),"full pointed Hebrew remains");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const options=await openSettings(page,width);
   await options.getByRole("button",{name:"Light",exact:true}).click();
   await page.waitForFunction(()=>!document.documentElement.classList.contains("dark"));
   const palette=options.locator('[data-coverage-palette="commentary"]');
   const translationPalette=options.locator('[data-coverage-palette="translation"]');
   assert.equal(await palette.getByRole("button",{name:/^Commentary color: /}).count(),13);
   const expectedGroups=[...Array(5).fill("bright"),...Array(5).fill("pastel"),...Array(3).fill("gray")];
   for(const lane of [palette,translationPalette]){
    assert.deepEqual(await lane.locator("button[data-coverage-group]").evaluateAll(els=>els.map(e=>e.dataset.coverageGroup)),expectedGroups);
    assert.equal(await lane.locator(".dx-coverage-swatch").count(),13);
    assert(await lane.locator(".dx-coverage-swatch").evaluateAll(els=>els.every(e=>getComputedStyle(e).borderTopWidth==="1px")));
   }

   const selectedSwatch=palette.locator('button[aria-pressed="true"] [data-coverage-color]');
   assert.equal(await selectedSwatch.getAttribute("data-coverage-color"),await c1.getAttribute("data-coverage-color"));
   await page.waitForFunction(()=>{const el=document.querySelector('[data-coverage-palette="commentary"] button[aria-pressed="true"]');if(!el)return false;const a=el.getBoundingClientRect(),b=el.parentElement.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1;});
   await palette.getByRole("button",{name:"Commentary color: Pastel blue",exact:true}).click();
   await translationPalette.getByRole("button",{name:"Translation color: Medium gray",exact:true}).click();
   assert.equal(await palette.getByRole("button",{name:"Commentary color: Pastel blue",exact:true}).getAttribute("aria-pressed"),"true");
   const defaultBlue=await c1.evaluate(e=>getComputedStyle(e).backgroundColor);
   if(process.env.DRASHX_COVERAGE_SHOT_DIR){
    const paletteBlock=options.locator("fieldset").filter({has:page.getByRole("switch",{name:"Commentary coverage"})});
    await paletteBlock.screenshot({path:process.env.DRASHX_COVERAGE_SHOT_DIR+"/coverage-"+width+".png"});
   }
   assert.equal(await palette.getByRole("button",{name:"Commentary color: Default",exact:true}).count(),0);
   assert.equal(await palette.getByText(/Commentary color ·/).count(),0);
   const next=palette.getByRole("button",{name:"Next commentary color choices",exact:true});
   await next.waitFor();const track=palette.locator('[class*="overflow-x-auto"]').first();
   const beforeScroll=await track.evaluate(e=>e.scrollLeft);await next.click();
   await track.evaluate(e=>new Promise(r=>requestAnimationFrame(()=>r(null))));
   assert.notEqual(await track.evaluate(e=>e.scrollLeft),beforeScroll,"palette scrolls horizontally");
   await palette.getByRole("button",{name:"Commentary color: Magenta",exact:true}).click();
   assert.equal(await c1.getAttribute("data-coverage-color"),"magenta");
   assert.equal(await palette.getByRole("button",{name:"Commentary color: Magenta",exact:true}).getAttribute("aria-pressed"),"true");
   assert.equal(await translationPalette.getByRole("button",{name:/^Translation color: /}).count(),13);
   assert.equal(await translationPalette.getByRole("button",{name:"Translation color: Medium gray",exact:true}).getAttribute("aria-pressed"),"true");
   await translationPalette.getByRole("button",{name:"Translation color: Magenta",exact:true}).click();
   assert.equal(await t2.getAttribute("data-coverage-color"),"magenta");
   assert.equal(await c1.getAttribute("data-coverage-color"),"slate");
   await palette.getByRole("button",{name:"Commentary color: Pastel blue",exact:true}).click();
   await translationPalette.getByRole("button",{name:"Translation color: Medium gray",exact:true}).click();
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await options.getByRole("button",{name:"Dark",exact:true}).click();
   await page.locator("html.dark").waitFor();
   assert.notEqual(await c1.evaluate(e=>getComputedStyle(e).backgroundColor),defaultBlue);
   await options.getByRole("button",{name:"Commentary color: Pastel mint",exact:true}).click();
   assert.equal(await c1.getAttribute("data-coverage-color"),"teal");
   await options.getByRole("switch",{name:"Edited translation coverage"}).click();
   await t2.waitFor({state:"detached"});assert.equal(await c1.count(),1);
   await options.getByRole("switch",{name:"Edited translation coverage"}).click();await t2.waitFor();
   await options.getByRole("button",{name:"Commentary color: Pastel blue",exact:true}).click();
   assert.equal(await c1.getAttribute("data-coverage-color"),"blue");
   await options.getByRole("button",{name:"Light",exact:true}).click();
   if(coveragePaletteOnly){
    await palette.getByRole("button",{name:"Commentary color: Light gray",exact:true}).click();
    await translationPalette.getByRole("button",{name:"Translation color: Dark gray",exact:true}).click();
    assert.equal(await c1.getAttribute("data-coverage-color"),"light-gray");
    assert.equal(await t2.getAttribute("data-coverage-color"),"dark-gray");
    let prefs;
    for(let i=0;i<30;i++){
     prefs=(await serial(()=>first("select reader_prefs from public.profiles where id=$1",[owner])))?.reader_prefs?.coverage;
     if(prefs?.commentaryColor==="light-gray"&&prefs?.translationColor==="dark-gray")break;
     await sleep(200);
    }
    assert.deepEqual(prefs,{showCommentary:true,showTranslation:true,commentaryColor:"light-gray",translationColor:"dark-gray"});
    await options.getByRole("button",{name:"Close options"}).click();await page.goto(source);
    await c1.waitFor();await page.waitForFunction(()=>document.querySelector('[id="Gen.1.1"] [data-verse-coverage="commentary"]')?.getAttribute("data-coverage-color")==="light-gray");
    assert.equal(await t2.getAttribute("data-coverage-color"),"dark-gray");
    const restored=await openSettings(page,width);
    assert.equal(await restored.getByRole("button",{name:"Commentary color: Light gray",exact:true}).getAttribute("aria-pressed"),"true");
    assert.equal(await restored.getByRole("button",{name:"Translation color: Dark gray",exact:true}).getAttribute("aria-pressed"),"true");
    await restored.getByRole("button",{name:"Commentary color: Pastel blue",exact:true}).click();
    await restored.getByRole("button",{name:"Translation color: Medium gray",exact:true}).click();
    await restored.getByRole("button",{name:"Close options"}).click();
   }else await options.getByRole("button",{name:"Close options"}).click();
   if(width===1280&&!coveragePaletteOnly){
    const r=row(page,3),edit=r.getByRole("button",{name:"Edit translation for Genesis 1:3",exact:true});
    await r.hover();await edit.click();
    const reset=page.getByRole("button",{name:"Reset to base English",exact:true});
    await reset.waitFor();await reset.click();await page.getByRole("dialog",{name:/Reset this verse to the base English translation/}).getByRole("button",{name:"Reset translation",exact:true}).click();
    try{await t3.waitFor({state:"hidden",timeout:7000});}catch(error){console.log("RESET DIAGNOSTIC",await page.locator('[role="alert"],[data-action-toast]').allTextContents(),await q("select verse_id,is_edited from public.project_verse_translations where project_id=$1",[project.id]));throw error;}
    const persisted=()=>serial(()=>first("select is_edited from public.project_verse_translations t join public.verses v on v.id=t.verse_id where t.project_id=$1 and v.osis_id='Gen.1.3'",[project.id]));
    assert.equal((await persisted()).is_edited,false);
    await page.locator('[data-action-toast][role="status"]').getByText("Translation reset to base English.",{exact:true}).waitFor();
    await page.goto(source);
    await r.hover();await edit.click();
    await page.getByRole("textbox",{name:"English translation",exact:true}).fill("A new saved fixture translation.");
    assert.equal(await t3.count(),0,"the draft does not add coverage");
    if(process.env.DRASHX_TRANSLATION_DRAFT_COMPATIBILITY_ASSERT==="1"){
     assert.equal(await page.getByRole("button",{name:"Recover draft",exact:true}).count(),0);
     assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).filter(key=>key.startsWith("drashx:translation-draft:v1:")).length),0);
    }
    await page.getByRole("button",{name:"Save translation",exact:true}).click();await t3.waitFor();
    assert.equal((await persisted()).is_edited,true);
    if(process.env.DRASHX_TRANSLATION_DRAFT_COMPATIBILITY_ASSERT==="1"){assert.equal(checkedTranslationWrites,0);assert.equal(legacyTranslationWrites,2);}
    await page.locator('[data-action-toast][role="status"]').getByText("Translation saved.",{exact:true}).waitFor();
    const uncovered=row(page,5),newLine=line(page,5,"commentary");
    const panel=page.getByRole("complementary",{name:"Commentary panel"});
    await uncovered.getByRole("button",{name:/Open commentary for .*1:5/}).click();
    await panel.getByRole("button",{name:"Add commentary",exact:true}).click();
    await panel.getByRole("textbox",{name:"Commentary",exact:true}).fill("A new coverage fixture commentary.");
    assert.equal(await newLine.count(),0,"a draft note does not add coverage");
    await panel.getByRole("button",{name:"Save commentary",exact:true}).click();
    await newLine.waitFor();
    const saved=await serial(()=>first("select id from public.commentaries where project_id=$1 and body=$2",[project.id,"A new coverage fixture commentary."]));
    assert(saved,"commentary saved through SQL");
    await panel.getByText("A new coverage fixture commentary.",{exact:true}).first().hover();
    await panel.getByRole("button",{name:"Commentary options",exact:true}).click();
    await page.getByRole("button",{name:"Delete commentary",exact:true}).click();
    await page.getByRole("dialog",{name:"Delete commentary?"}).getByRole("button",{name:"Delete commentary",exact:true}).click();
    await newLine.waitFor({state:"hidden"});
    assert.equal(await serial(()=>first("select id from public.commentaries where id=$1",[saved.id])),undefined);
    await page.goto(base+"/projects/unshared-fixture/commentary/genesis/1");
    await line(page,1,"commentary").waitFor();
    assert.equal(await page.locator('[data-verse-coverage="translation"]').count(),0);
   }
   await context.close();console.log(width,"coverage geometry, full Hebrew, default theme, independent settings PASS");
  }
  const guest=await make(null,1280),p=await guest.newPage();await p.goto(base+"/read/genesis/1");
  await row(p,1).waitFor();assert.equal(await p.locator("[data-verse-coverage]").count(),0);
  const options=await openSettings(p,1280);assert.equal(await options.getByText("Project coverage",{exact:true}).count(),0);await guest.close();
  console.log("Public reader has no project coverage or controls PASS");
 }else{
 for(const width of process.env.DRASHX_REVIEW_WIDTH?[Number(process.env.DRASHX_REVIEW_WIDTH)]:[390,1280]){
  const author=await make(owner,width),collaborator=await make(recipient,width),tagged=await make(viewer,width);const ap=await author.newPage(),cp=await collaborator.newPage(),tp=await tagged.newPage();const errors=[];for(const p of [ap,cp,tp]){p.setDefaultTimeout(15000);p.on("pageerror",e=>{errors.push(e.message);console.error("Review browser page error",p.url(),e.message);});}
  const targetLabels=await serial(()=>actor(recipient,()=>rows("select * from public.review_mention_candidates($1)",[project.id])));const ownerLabel=targetLabels.find(x=>x.user_id===owner).label;const viewerLabel=targetLabels.find(x=>x.user_id===viewer).label;
  await cp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");const verseButton=cp.getByRole("button",{name:/Open commentary for .*1:1/}).first();await verseButton.waitFor();await verseButton.click();
  const pane=width<768?cp.getByRole("dialog",{name:"Commentary"}):cp.getByRole("complementary",{name:"Commentary panel"});await pane.waitFor();
  await pane.getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();const thread=pane.locator("[data-commentary-thread]").first();await thread.locator('button[aria-controls$="-open"]').click();
  if(gateDisabledFixture)assert.equal(await thread.getByRole("button",{name:/^Reply to /}).count(),0);
  const reply=thread.getByRole("textbox",{name:"Write a reply"});await reply.fill("@");const picker=thread.getByRole("listbox",{name:"Mention project member"});await picker.waitFor();await picker.getByRole("option",{name:ownerLabel,exact:true}).click();await reply.press("End");await reply.press("@");await picker.getByRole("option",{name:viewerLabel,exact:true}).click();await reply.press("End");await reply.type("Please review fixture "+width);await thread.getByRole("button",{name:"Send reply",exact:true}).click();
  let saved;for(let attempt=0;attempt<30&&!saved;attempt++){saved=await serial(()=>first("select id,mention_targets,body from public.project_commentary_discussions where body like $1 order by id desc limit 1",["%Please review fixture "+width+"%"]));if(!saved)await sleep(300);}if(!saved){console.log("SAVE DIAGNOSTIC",await cp.locator("body").innerText(),await q("select id,body,mention_targets from public.project_commentary_discussions"));}assert(saved,"actual reply saved");assert.deepEqual(saved.mention_targets.map(x=>x.user_id).sort(),[owner,viewer].sort());await thread.locator(`[data-commentary-reply="${saved.id}"]`).waitFor();
  await ap.goto(base+"/review?project=review-fixture");await ap.getByRole("heading",{name:"Notifications",exact:true}).waitFor();await ap.getByRole("navigation",{name:"Footer",exact:true}).waitFor({state:"hidden"});const reviewNav=ap.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});await reviewNav.getByRole("link",{name:/^(Review|Notifications)/}).waitFor();assert(await ap.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));if(width<768){assert.equal(await reviewNav.locator("a,button").count(),5);assert(await reviewNav.locator("a,button").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().width>=44&&e.getBoundingClientRect().height>=44)));}const row=ap.getByRole("button",{name:new RegExp("Please review fixture "+width)});await row.waitFor();if(process.env.DRASHX_REVIEW_SHOTS)await ap.screenshot({path:process.env.DRASHX_REVIEW_SHOTS+`/review-${width}.png`});
  assert.equal(await ap.locator("main").getByRole("combobox").count(),0);
  const mainSelector=ap.locator("[data-project-context]:visible").getByRole("button",{name:/Project menu, current:/});
  const switchProject=async(title,slug)=>{await mainSelector.click();const dialog=ap.getByRole("dialog",{name:"Projects",exact:true});await dialog.waitFor();const link=dialog.getByRole("link").filter({hasText:title}).filter({hasNotText:"View details"});assert.equal(await link.count(),1);if(slug==="review-fixture"){const expected=await serial(()=>actor(owner,()=>first("select attention from public.personal_review_project_attention() where project_id=$1",[project.id])));const count=Number(expected?.attention??0);assert(count>0);assert.equal(await link.locator("[data-review-attention]").getAttribute("data-review-attention"),String(count));}await link.click();await ap.waitForURL(url=>url.pathname==="/review"&&url.searchParams.get("project")===slug);};
  await switchProject("Unshared fixture","unshared-fixture");await ap.getByText("No notifications yet.",{exact:true}).waitFor();assert.equal(await row.count(),0);await ap.reload();await ap.getByText("No notifications yet.",{exact:true}).waitFor();
  await switchProject("Review fixture","review-fixture");await row.waitFor();await ap.goto(base+"/review");await row.waitFor();await row.click();await ap.waitForURL(url=>url.searchParams.get("reply")===String(saved.id)&&url.pathname.endsWith("/genesis/1"));
  const authorPane=width<768?ap.getByRole("dialog",{name:"Commentary"}):ap.getByRole("complementary",{name:"Commentary panel"});const target=authorPane.locator(`[data-commentary-reply="${saved.id}"]`);await target.waitFor();assert(await target.isVisible());
  await ap.waitForFunction(id=>document.activeElement?.getAttribute("data-commentary-reply")===String(id),saved.id);
  if(width>=768)await target.hover();await target.getByRole("button",{name:"Resolve reply"}).click();await target.getByRole("button",{name:"Resolved, mark as unresolved"}).waitFor();await authorPane.getByRole("link",{name:"Return to review queue"}).click();await ap.waitForURL(url=>url.pathname==="/review");await ap.getByRole("button",{name:new RegExp("Please review fixture "+width)}).getByText("Resolved").waitFor();await mainSelector.click();const afterResolve=ap.getByRole("dialog",{name:"Projects",exact:true});await afterResolve.waitFor();const expectedAfter=await serial(()=>actor(owner,()=>first("select attention from public.personal_review_project_attention() where project_id=$1",[project.id])));const countAfter=Number(expectedAfter?.attention??0);const badgeAfter=afterResolve.locator('[data-current-project="review-fixture"] [data-review-attention]').or(afterResolve.getByRole("link").filter({hasText:"Review fixture"}).locator("[data-review-attention]"));assert.equal(await badgeAfter.count(),countAfter?1:0);if(countAfter)assert.equal(await badgeAfter.getAttribute("data-review-attention"),String(countAfter));await afterResolve.getByRole("button",{name:"Close projects"}).click();
  await ap.keyboard.press("Escape");await ap.goto(base+"/review?project=review-fixture&attention=1");await row.waitFor({state:"detached"});
  await tp.goto(base+"/review?project=review-fixture");await tp.getByRole("button",{name:new RegExp("Please review fixture "+width)}).click();await tp.waitForURL(url=>url.searchParams.get("reply")===String(saved.id));const taggedPane=width<768?tp.getByRole("dialog",{name:"Commentary"}):tp.getByRole("complementary",{name:"Commentary panel"});const taggedReply=taggedPane.locator(`[data-commentary-reply="${saved.id}"]`);await taggedReply.waitFor();assert.equal(await taggedReply.getByRole("button",{name:/Resolve reply|mark as unresolved/}).count(),0);if(width<768){const identity=taggedPane.locator("[data-studio-project-context]");await identity.locator('button[aria-haspopup="dialog"] [data-project-badge]:not([data-automatic-badge])').waitFor();assert.equal(await identity.locator("span").filter({hasText:"Review fixture"}).count()>0,true);}else await tp.locator('[data-project-context]:visible button[aria-haspopup="dialog"] [data-badge-fill="teal"]').waitFor();
  const counts=await serial(()=>actor(viewer,()=>first("select * from public.personal_review_summary()")));assert.equal(Number(counts.unresolved),0);assert.equal(Number(counts.unread),0);
  const ownReply=thread.locator(`[data-commentary-reply="${saved.id}"]`);if(width>=768)await ownReply.hover();await ownReply.getByRole("button",{name:"Reply options",exact:true}).click();await cp.getByRole("button",{name:"Edit reply",exact:true}).click();const editor=ownReply.getByRole("textbox",{name:"Reply text"});await editor.fill(ownerLabel+" revised fixture "+width);await ownReply.getByRole("button",{name:"Save reply",exact:true}).click();await ownReply.getByText("revised fixture "+width,{exact:false}).first().waitFor();
  let updated;for(let attempt=0;attempt<30;attempt++){updated=await serial(()=>first("select body,mention_targets from public.project_commentary_discussions where id=$1",[saved.id]));if(updated.body.includes("revised fixture"))break;await sleep(300);}assert(updated.body.includes("revised fixture"));assert.deepEqual(updated.mention_targets.map(x=>x.user_id),[owner]);await tp.goto(base+"/review?project=review-fixture");await tp.getByText("No notifications yet.",{exact:true}).waitFor();
  assert.deepEqual(errors,[]);await author.close();await collaborator.close();await tagged.close();console.log(width,"selected account mentions, personal queue, exact reply focus/return, resolution and tagged viewer permission PASS");
 }
 await serial(()=>db.query("delete from public.project_members where project_id=$1 and user_id=$2",[project.id,viewer]));const removed=await make(viewer,390);const rp=await removed.newPage();await rp.goto(base+"/review");await rp.getByText("No notifications yet.",{exact:true}).waitFor();assert.equal(await rp.getByText("Unshared fixture",{exact:false}).count(),0);await removed.close();
 oldSchema=true;const legacyContext=await make(owner,320);const lp=await legacyContext.newPage();await lp.goto(base+"/review?project=review-fixture");await lp.getByText("Notifications could not be loaded.").waitFor();assert.equal(await lp.getByRole("navigation",{name:"Workspace navigation"}).getByRole("link",{name:/^Review/}).count(),0);await lp.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1");await lp.getByRole("button",{name:/Open commentary for .*1:1/}).first().click();await lp.getByRole("dialog",{name:"Commentary"}).getByRole("heading",{name:"Fixture commentary",exact:true}).waitFor();await legacyContext.close();oldSchema=false;console.log("Legacy schema: existing commentary remains accessible and Review absent PASS");
 const guest=await make(null,390);const gp=await guest.newPage();await gp.goto(base+"/review");await gp.waitForURL(/\/login\?next=/);await guest.close();console.log("Revoked member and signed-out queue access PASS");
 }
}finally{await browser?.close();app.kill();api.close();await db.close();}
// The staging check itself, against its own seed, as on the live site (branches off) and then with branches on.
async function stagedNotifications(make){
 const {verifyStagedNotifications}=await import("./staging-notifications-qa.mjs"),seed=(await readFile(new URL("./staging-notifications-fixture.sql",import.meta.url),"utf8")).replace(/select id into (writer|friend) from auth\.users where email='[^']+';/g,(_,who)=>who+":='"+(who==="writer"?owner:recipient)+"';");
 for(const branches of [false,true]){await q("update private.reply_branch_controls set enabled=$1",[true]);await db.exec(seed);await q("update private.reply_branch_controls set enabled=$1",[branches]);
  for(const width of [390,1280]){const c=await make(owner,width),p=await c.newPage();p.setDefaultTimeout(16000);let step="";try{await verifyStagedNotifications(p,base,width,part=>{step=part;});}catch(error){console.log("stopped at:",step);throw error;}
   // A count the database cannot give is not replaced by the older, smaller one.
   if(!branches){const badge=p.locator('nav a[aria-label*="need review"]:visible');await p.goto(base+"/review");await badge.first().waitFor();
    failThreadCounts=true;await p.goto(base+"/review");await p.getByRole("list",{name:"Notifications",exact:true}).waitFor();await p.waitForLoadState("networkidle");assert.equal(await badge.count(),0,"a fallback count is shown");failThreadCounts=false;console.log(width+": no badge number when the exact count fails PASS");}
   await c.close();}}
}
// What a saved reply loads again: nothing extra in the chapter the page opened on, one panel in a chapter added by
// scrolling, and a message with Reload, never the earlier state in silence, when that panel cannot be read. (#700)
async function replyRefresh(make){
 await q("update private.reply_branch_controls set enabled=true",[]);
 const next=await first("insert into public.chapters(book_id,number) values($1,2) returning id",[book.id]),two=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,1,'Gen.2.1','ויכלו') returning id",[next.id]);
 await q("insert into public.verse_translations(verse_id,translation_id,body) select $1,translation_id,'And the heaven and the earth were finished' from public.verse_translations where verse_id=$2",[two.id,verse.id]);
 const note=await first("insert into public.commentaries(project_id,verse_id,author_id,kind,body,sort_order) values($1,$2,$3,'note','Second chapter note',0) returning id",[project.id,two.id,owner]);
 for(const width of [390,1280]){
  const reply=(id,body)=>actor(recipient,()=>first("insert into public.project_commentary_discussions(commentary_id,author_id,body) values($1,$2,$3) returning id",[id,recipient,body]));
  const near=await reply(commentary.id,"Near reply "+width),far=await reply(note.id,"Far reply "+width),lost=await reply(note.id,"Lost reply "+width);
  const c=await make(owner,width),p=await c.newPage(),actions=[];p.setDefaultTimeout(20000);p.on("request",r=>{if(r.method()==="POST"&&r.headers()["next-action"])actions.push(r.headers()["next-action"]);});
  const pane=width<768?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"}),row=id=>pane.locator(`[data-commentary-reply="${id}"]`);
  const resolve=async id=>{await row(id).waitFor();if(width>=768)await row(id).hover();actions.length=0;await row(id).getByRole("button",{name:"Resolve reply",exact:true}).click();};
  await p.goto(base+"/projects/review-fixture/commentary/genesis/1?v=1&commentary="+commentary.id+"&reply="+near.id);
  await resolve(near.id);await row(near.id).waitFor({state:"hidden"});await p.waitForTimeout(600);assert.equal(actions.length,1,"a reply loaded its chapter twice");
  if(width<768)await pane.getByRole("button",{name:"Back to reader",exact:true}).click();
  const verseTwo=p.getByRole("button",{name:"Open commentary for Genesis 2:1",exact:true});for(let i=0;i<30&&!await verseTwo.count();i++){await p.mouse.move(200,400);await p.mouse.wheel(0,900);await p.waitForTimeout(250);}
  await verseTwo.click();await pane.locator('button[aria-controls$="-open"]:visible').first().click();
  await resolve(far.id);await row(far.id).waitFor({state:"hidden"});assert.equal(actions.length,2,"an added chapter was not refreshed");await row(lost.id).waitFor();
  hideVerses={chapter:next.id};await resolve(lost.id);await p.getByText("Saved. Reload this page to refresh the commentary.",{exact:true}).waitFor();assert(await row(lost.id).isVisible(),"the open panel was replaced by a failed read");hideVerses=null;
  assert((await first("select resolved_at from public.project_commentary_discussions where id=$1",[lost.id])).resolved_at);
  await c.close();console.log(width+": a reply loads once in the opened chapter, once more in an added one, and says so when that fails PASS");
 }
}
// #708: replying after scrolling into another chapter must keep the panel, and no page may be left blocked.
async function scrolledReply(make){
 await q("update private.reply_branch_controls set enabled=true",[]);
 const next=await first("insert into public.chapters(book_id,number) values($1,2) returning id",[book.id]);
 for(let n=1;n<=12;n++){const row=await first("insert into public.verses(chapter_id,number,osis_id,original_text) values($1,$2::int,'Gen.2.'||$2::int,'ויכלו') returning id",[next.id,n]);
  await q("insert into public.verse_translations(verse_id,translation_id,body) select $1,translation_id,'And the heaven and the earth were finished' from public.verse_translations where verse_id=$2",[row.id,verse.id]);
  if(n===6)await q("insert into public.commentaries(project_id,verse_id,author_id,kind,body,sort_order) values($1,$2,$3,'note','Second chapter note',0)",[project.id,row.id,owner]);}
 const opened="/projects/review-fixture/commentary/genesis/1",far="/projects/review-fixture/commentary/genesis/2";
 for(const width of [320,390,1280])for(const scrolled of [false,true]){
  const phone=width<768,c=await make(owner,width),p=await c.newPage(),text=`Reply ${width} ${scrolled}`;p.setDefaultTimeout(20000);
  const pane=phone?p.getByRole("dialog",{name:"Commentary"}):p.getByRole("complementary",{name:"Commentary panel"}),trigger=at=>p.getByRole("button",{name:"Open commentary for Genesis "+at,exact:true});
  const saved=async()=>Number((await first("select count(*) n from public.project_commentary_discussions where body=$1",[text])).n);
  const free=async when=>assert.equal(await p.evaluate(()=>[...document.querySelectorAll("dialog")].filter(d=>d.matches(":modal")&&!d.checkVisibility()).length),0,`${width} ${when}: a hidden sheet blocks the page`);
  await p.goto(base+opened);await trigger("1:1").waitFor();
  if(scrolled){for(let i=0;i<60&&!p.url().endsWith(far);i++){await p.mouse.move(width/2,400);await p.mouse.wheel(0,300);await p.waitForTimeout(120);}assert(p.url().endsWith(far),"the address did not follow the scroll");}
  await trigger(scrolled?"2:6":"1:1").click({trial:true});await p.waitForTimeout(400);const url=p.url(),y=await p.evaluate(()=>scrollY);await trigger(scrolled?"2:6":"1:1").click();await pane.waitFor();
  const gaps=await p.locator("[data-studio-verse-card]:visible").evaluateAll(cards=>cards.flatMap(card=>[...card.querySelectorAll(".scripture-he,.scripture-en")].map(line=>card.getBoundingClientRect().right-line.getBoundingClientRect().right)));assert(gaps.length&&gaps.every(gap=>gap>=12),"the text touches the edge of its card: "+gaps);
  if(process.env.DRASHX_SHOTS&&phone&&!scrolled){await p.waitForTimeout(500);await p.screenshot({path:`${process.env.DRASHX_SHOTS}/project-sheet-${width}.png`});}
  await pane.locator('button[aria-controls$="-open"]:visible').first().click();
  const box=pane.locator("[data-commentary-thread] textarea:visible"),send=box.locator("xpath=ancestor::form").getByRole("button",{name:/Post|Send/});await box.fill(text);
  const drop=r=>r.request().method()==="POST"?r.fulfill({status:500,contentType:"text/plain",body:"Unavailable"}):r.fallback();await p.route("**/commentary/**",drop);await send.click();
  await pane.getByText("The change could not be saved. Try again.").waitFor();assert.equal(await box.inputValue(),text,"a failed reply lost its text");assert.equal(await saved(),0);await p.unroute("**/commentary/**",drop);
  await p.evaluate(()=>{window.blinks=0;const page=document.querySelector("[data-reader-workspace]");const watch=()=>{if(!page.getClientRects().length)window.blinks++;window.watching=requestAnimationFrame(watch);};watch();});
  await send.click();await p.getByText("Reply posted.",{exact:true}).waitFor();const row=pane.locator("[data-commentary-reply]").filter({hasText:text});await row.waitFor();await p.waitForTimeout(800);
  assert(await pane.isVisible(),"the panel closed after a reply");assert.equal(await row.count(),1);assert.equal(await saved(),1);assert.equal(await box.inputValue(),"");assert.equal(p.url(),url);await free("after a reply");assert.equal(await p.evaluate(()=>{cancelAnimationFrame(window.watching);return window.blinks;}),0,"the page blinked away after a reply");
  if(!phone)await row.hover();await row.getByRole("button",{name:"Resolve reply",exact:true}).click();await row.waitFor({state:"hidden"});assert(await pane.isVisible());await free("after resolving");
  if(phone){await pane.getByRole("button",{name:"Back to reader",exact:true}).click();await pane.waitFor({state:"hidden"});await p.waitForTimeout(300);assert(Math.abs(await p.evaluate(()=>scrollY)-y)<=1,"the reader lost its place");}
  await trigger(scrolled?"2:5":"1:1").click();await pane.waitFor();
  // Leaving with the panel open must leave the next page usable.
  await p.evaluate(()=>window.next.router.push("/review"));await p.getByRole("heading",{name:"Notifications",exact:true}).waitFor();await p.waitForTimeout(300);await free("on the next page");
  await p.getByRole("button",{name:/filter/i}).first().click({trial:true});
  await p.goBack();await trigger(scrolled?"2:5":"1:1").click();await pane.waitFor();await free("after going back");
  await c.close();console.log(width+": reply from "+(scrolled?"a scrolled-to":"the opened")+" chapter: failed send kept, retried once, panel and place kept, resolve, leave and return PASS");
 }
}
