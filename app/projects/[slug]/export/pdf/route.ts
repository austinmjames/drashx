import {loadResearchExportPicker,researchAppendicesUnchanged} from "@/lib/project-research-export-server";
import {loadProjectCredits} from "@/lib/publication-credit-data";
import {resolveCurrentCredits,restoreContributorCredits,sameCreditChoices} from "@/lib/publication-credits";
import {defaultsForExport} from "@/lib/project-export-options";
import { readProjectBrowseTradition } from "@/lib/project-browse-tradition-server";
import { projectExportNaming } from "@/lib/project-browse-tradition";
import { loadAccountShell } from "@/lib/account-shell";
import { displayExportBook } from "@/lib/export-book-picker";
import { isJsonRequest, readSmallJson, RequestBodyTooLarge } from "@/lib/request-json";
import { loadExportData, loadExportProject } from "@/lib/project-export-data";
import { hasPrintableChapter, parseExportOptions } from "@/lib/project-export-options";
import { sectionsForPrint } from "@/lib/project-export-content";
import { exportOutline } from "@/lib/export-outline";
import { contentPreflight, describePreflight, encodeNotices, exportPreflight, overflowProblem, pageNotices, pagePlace, problemPlaces, selectedBookIds } from "@/lib/export-preflight";
import { ExportProblem } from "@/lib/export-problem";
import { bibliographyNotice, withBookApparatus } from "@/lib/book-apparatus";
import { heldSourceNames } from "@/lib/citation-records";
import { readProjectDocument } from "@/lib/project-tools-server";
import { composeProjectEpub } from "@/lib/epub-export";
import { composeProjectWord } from "@/lib/word-export";
import { ExchangeWriteError, writeScriptureExchange } from "@/lib/scripture-exchange";
import { writeZip } from "@/lib/zip-writer";
import { composeProjectPdf, ExportCapacityError, type PageFinding } from "@/lib/project-export-pdf";
import { freePdfOptions, pdfAllowanceText, withFreePdfCredit } from "@/lib/pdf-export-limit";
import { countedPdfExport, loadPdfAllowance, PdfBuildsBusy, PdfLimitReached } from "@/lib/pdf-export-limit-server";

export const maxDuration = 60;

const privateHeaders = {"Cache-Control":"private, no-store", "X-Content-Type-Options":"nosniff"};
function reply(body: Record<string,unknown>, status = 200) {
  return Response.json(body,{status, headers:privateHeaders});
}

export async function POST(request: Request, {params}: {params: Promise<{slug: string}>}) {
  const {slug} = await params;
  if (request.headers.get("sec-fetch-site") === "cross-site" || !isJsonRequest(request)) {
    return reply({error:"Use the export studio to request a preview."},415);
  }
  let body: {intent?: unknown; options?: unknown};
  try {
    body = await readSmallJson(request,96000) as typeof body;
    if (!body || typeof body !== "object" || !["save","preview","pdf","outline","docx","epub","usfm","usx"].includes(String(body.intent))) throw new Error();
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) return reply({error:"Export settings are too large."},413);
    return reply({error:"Choose valid export settings."},400);
  }
  try {
    const access = await loadExportProject(slug);
    if (access.kind !== "ok") return reply({error:access.kind === "auth" ? "Sign in to export this project." : "Project not found."},access.kind === "auth" ? 401 : 404);
    const requested = parseExportOptions(body.options,access.books,false,access.numbering);
    if (typeof requested === "string") return reply({error:requested},400);
    // Older or direct requests without a naming snapshot use the member-only project preference.
    const defaultNaming = async () => {
      const [project,account]=await Promise.all([readProjectBrowseTradition(access.supabase,access.project.id),loadAccountShell()]);
      return projectExportNaming(project.value,account.readerNaming);
    };
    // Translation tools take the verse text and its footnotes only, one book in each file. No credits are printed in them.
    if (body.intent === "usfm" || body.intent === "usx") {
      const exchange = body.intent, content = {...requested, original:false, translation:true, commentary:false, annotatedOnly:false, front:false, back:false, researchArtifacts:undefined};
      const naming = requested.bookNaming ?? await defaultNaming();
      const project = await loadExportData(access.supabase,access.project,access.books.map(book=>({...book,title:displayExportBook(book,naming)})),content,requested.numbering === "project" || !requested.numbering ? access.numbering : requested.numbering);
      const books = Map.groupBy(project.chapters.filter(chapter => chapter.verses.some(verse => verse.translation.trim())), chapter => chapter.book.id);
      if (!books.size) return reply({error:"No translation matches this range."},422);
      const files = [...books.values()].map(chapters => writeScriptureExchange(chapters, exchange, project.title));
      const name = slug.replace(/[^a-z0-9-]/giu,"").slice(0,120) || "drashx", one = files.length === 1;
      const data = one ? new TextEncoder().encode(files[0].text) : new Uint8Array(writeZip(files.map(file => ({path:`${file.code}.${exchange}`,data:file.text}))));
      if (data.byteLength > 4_250_000) return reply({error:"This file is too large for one download. Export a smaller range."},413);
      return new Response(data,{headers:{
        ...privateHeaders, "Content-Type":one ? exchange === "usx" ? "application/xml; charset=utf-8" : "text/plain; charset=utf-8" : "application/zip",
        "Content-Disposition":`attachment; filename="${name}-${one ? `${files[0].code.toLowerCase()}.${exchange}` : `${exchange}.zip`}"`,
      }});
    }
    let options = requested;
    const catalog=await loadProjectCredits(access.supabase,access.project.id);
    if(catalog?.unavailable)return reply({error:"Contributor credits could not be checked. Try again before exporting."},503);
    const stored=access.project.export_settings;
    const parsed= parseExportOptions(stored&&typeof stored==="object"&&!Array.isArray(stored)?{bookIds:access.legacyIds,...stored}:stored,access.books,true,access.numbering);
    const baseDefaults=typeof parsed==="string"?defaultsForExport(access.project.title,access.legacyIds):parsed;
    const effectiveDefaults=restoreContributorCredits(baseDefaults,catalog);
    // A legacy caller without an explicit credit selection gets the same
    // current auto-inclusion as the studio, never a silent omission.
    if(catalog?.enabled&&options.credits===undefined&&options.creditExclusions===undefined)
      options=restoreContributorCredits(options,catalog);
    if(!access.isOwner&&(catalog?.enabled||effectiveDefaults.credits?.some(c=>c.contributorId)||options.credits?.some(c=>c.contributorId))&&!sameCreditChoices(options,effectiveDefaults))return reply({error:"Only the project owner can change contributor credit choices."},403);
    if (body.intent === "save") {
      if (!access.canEdit) return reply({error:"Only project editors can save default export settings."},403);
      const resolved=resolveCurrentCredits(options,catalog,false);
      if(typeof resolved==="string")return reply({error:resolved},409);
      options=resolved;
      // An editor saving unrelated layout settings must not persist automatic
      // defaults or modify owner-linked choices.
      if(!access.isOwner&&(catalog?.enabled||baseDefaults.credits?.some(c=>c.contributorId))){
        options={...options,credits:baseDefaults.credits,creditExclusions:baseDefaults.creditExclusions};
      }
      if(options.researchArtifacts?.length){const available=await loadResearchExportPicker(access.supabase,access.project.id);if(options.researchArtifacts.some(key=>!available.some(item=>item.key===key)))return reply({error:"A selected research artifact is unavailable. Choose it again."},409);}
      const {data,error} = await access.supabase.from("projects").update({export_settings:options}).eq("id",access.project.id).select("id").maybeSingle();
      return error || !data ? reply({error:"Defaults could not be saved."},409) : reply({saved:true});
    }
    // Validate selected links now and again after data loading, before any PDF
    // assembly. Consent withdrawal/name change never silently changes a proof.
    const resolved=resolveCurrentCredits(options,catalog,true);
    if(typeof resolved==="string")return reply({error:resolved},409);
    options=resolved;
    // #806: null unless the Free limit is switched on and applies here. Word, EPUB, USFM and USX are never limited.
    const allowance = ["preview","pdf","outline"].includes(String(body.intent)) ? await loadPdfAllowance(access.supabase,access.project.id) : null;
    if (allowance) options = freePdfOptions(options);
    // An e-reader page is never turned on its side.
    if(body.intent==="epub"&&options.researchMapSize==="sideways")options={...options,researchMapSize:"page"};
    const naming = options.bookNaming ?? await defaultNaming();
    const books = access.books.map(book=>({...book,title:displayExportBook(book,naming)}));
    const project = await loadExportData(access.supabase,access.project,books,options,options.numbering === "project" || !options.numbering ? access.numbering : options.numbering);
    // Warnings are for the preview only; they never enter the PDF or its notices.
    const numbering = options.numbering === "project" || !options.numbering ? access.numbering : options.numbering;
    const advice = describePreflight(exportPreflight(project, options), selectedBookIds(options).map(id => books.find(book => book.id === id)?.title));
    project.chapters = project.chapters.filter(chapter => hasPrintableChapter(chapter, options));
    if (!project.chapters.length) return reply({error:advice.blocking ?? "No printable verses or notes match this range and selection."},422);
    const context = {slug, numbering, options};
    const contentWarnings = body.intent === "outline" ? [] : contentPreflight(project, context, access.books);
    // A chosen bibliography that cannot be read stops the export; it is never left out quietly.
    const saved = options.bibliography ? await readProjectDocument(access.supabase,access.project.id,"sources") : null;
    if (options.bibliography && !saved) return reply({error:"Your saved sources could not be loaded. Try again, or turn off the bibliography."},503);
    const sources = saved?.body ?? [];
    if (saved?.held) contentWarnings.push({text:"Saved sources that can’t be read, so they are not in the bibliography:",places:heldSourceNames(saved.held).slice(0,5).map(label=>({label})),...(saved.held.length>5?{more:saved.held.length-5}:{})});
    if (body.intent === "outline") return reply(exportOutline({...project,sources}, options));
    if(options.credits?.some(c=>c.contributorId)){
      const latest=resolveCurrentCredits(options,await loadProjectCredits(access.supabase,access.project.id),true);
      if(typeof latest==="string")return reply({error:latest},409);
      options=latest;
    }
    const file = slug.replace(/[^a-z0-9-]/giu,"").slice(0,120) || "drashx";
    if (body.intent === "docx" || body.intent === "epub") {
      // Reflowable files have no facing pages, so each verse keeps its languages together.
      const flowing = {...options, verseLayout:undefined, verseColumns:1 as const,drashxColophon:false};
      const written = sectionsForPrint(project,flowing), unlisted = bibliographyNotice(written,options,sources);
      const sections = withBookApparatus(written,options,sources);
      // The page checks need a laid-out page. Everything about the writing itself applies here too (#200).
      const checks = [...advice.warnings, ...contentWarnings, ...[...project.notices, ...(unlisted ? [unlisted] : [])].map(text => ({text}))];
      const book = body.intent === "docx" ? await composeProjectWord(sections,options,project.title) : composeProjectEpub(sections,options,project.title);
      if(project.researchAppendices?.length&&!await researchAppendicesUnchanged(access.supabase,access.project.id,project.researchAppendices))return reply({error:"A selected research artifact changed during export. Try again."},409);
      if (book.byteLength > 4_250_000) return reply({error:"This file is too large for one download. Export a smaller range."},413);
      return new Response(new Uint8Array(book),{headers:{
        ...privateHeaders, "Content-Type":body.intent === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/epub+zip",
        "Content-Disposition":`attachment; filename="${file}.${body.intent}"`,
        "X-DrashX-Export-Warnings":encodeNotices(checks),
      }});
    }
    const printed = sectionsForPrint(project,options), listed = bibliographyNotice(printed,options,sources);
    if (listed) project.notices.push(listed);
    const sections = withBookApparatus(allowance ? withFreePdfCredit(printed) : printed,options,sources);
    const finished = async (marked: boolean) => {
      const result = await composeProjectPdf(sections,options,true,marked);
      if(project.researchAppendices?.length&&!await researchAppendicesUnchanged(access.supabase,access.project.id,project.researchAppendices))return reply({error:"A selected research artifact changed during preview. Build the preview again."},409);
      const placeOf = (finding: PageFinding) => pagePlace(finding, project, context);
      const overflow = overflowProblem(result.findings, placeOf);
      if (overflow) throw overflow;
      const warnings = [...advice.warnings, ...contentWarnings, ...pageNotices(result.findings, placeOf)];
      if (!result.pdf) return reply({pageCount:result.pageCount,warning:result.warning,notices:project.notices,warnings});
      if (result.pdf.byteLength > 4_250_000) return reply({error:"The PDF is too large for one download. Export a smaller range.",pageCount:result.pageCount},413);
      return new Response(new Uint8Array(result.pdf),{headers:{
        ...privateHeaders, "Content-Type":"application/pdf", "Content-Disposition":`inline; filename="${file}-${result.warning ? "print" : "kdp"}.pdf"`,
        "X-DrashX-Pages":String(result.pageCount),
        ...(result.warning ? {"X-DrashX-KDP-Warning":encodeURIComponent(result.warning)} : {}),
        "X-DrashX-Export-Notices":encodeURIComponent(JSON.stringify(project.notices)),
        "X-DrashX-Export-Warnings":encodeNotices(warnings),
      }});
    };
    // A Free preview is marked and never counted. The finished file counts once it is ready to send.
    return allowance && body.intent === "pdf" ? await countedPdfExport(access.supabase,access.project.id,sections,options,()=>finished(false)) : await finished(!!allowance);
  } catch(error) {
    if (error instanceof ExchangeWriteError) return reply({error:error.message},422);
    if (error instanceof ExportProblem) {
      const places = error.details.places?.map(place => ({...place,...(place.href && !place.href.startsWith("/") ? {href:`/projects/${encodeURIComponent(slug)}/${place.href}`} : {})}));
      return reply({error:error.message,...problemPlaces(places),...(error.details.unavailable ? {unavailable:error.details.unavailable} : {})},error.details.status ?? 422);
    }
    if (error instanceof PdfLimitReached) return reply({error:pdfAllowanceText(error.allowance),allowance:error.allowance},403);
    if (error instanceof ExportCapacityError || error instanceof PdfBuildsBusy) return reply({error:error.message},429);
    if (error instanceof Error && /^(?:A book page reference|A selected book page)/.test(error.message)) return reply({error:error.message},422);
    return reply({error:"The export could not be built. Try a smaller range or try again later."},500);
  }
}
