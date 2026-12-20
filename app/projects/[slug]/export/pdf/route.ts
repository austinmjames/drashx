import { loadAccountShell } from "@/lib/account-shell";
import { displayExportBook } from "@/lib/export-book-picker";
import { isJsonRequest, readSmallJson, RequestBodyTooLarge } from "@/lib/request-json";
import { loadExportData, loadExportProject } from "@/lib/project-export-data";
import { hasPrintableChapter, parseExportOptions } from "@/lib/project-export-options";
import { sectionsForPrint } from "@/lib/project-export-content";
import { composeProjectPdf, ExportCapacityError } from "@/lib/project-export-pdf";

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
    body = await readSmallJson(request,48000) as typeof body;
    if (!body || typeof body !== "object" || !["save","preview"].includes(String(body.intent))) throw new Error();
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) return reply({error:"Export settings are too large."},413);
    return reply({error:"Choose valid export settings."},400);
  }
  try {
    const access = await loadExportProject(slug);
    if (access.kind !== "ok") return reply({error:access.kind === "auth" ? "Sign in to export this project." : "Project not found."},access.kind === "auth" ? 401 : 404);
    const options = parseExportOptions(body.options,access.books,false,access.numbering);
    if (typeof options === "string") return reply({error:options},400);
    if (body.intent === "save") {
      if (!access.canEdit) return reply({error:"Only project editors can save default export settings."},403);
      const {data,error} = await access.supabase.from("projects").update({export_settings:options}).eq("id",access.project.id).select("id").maybeSingle();
      return error || !data ? reply({error:"Defaults could not be saved."},409) : reply({saved:true});
    }
    const naming = options.bookNaming ?? (await loadAccountShell()).readerNaming;
    const books = access.books.map(book=>({...book,title:displayExportBook(book,naming)}));
    const project = await loadExportData(access.supabase,access.project,books,options,options.numbering === "project" || !options.numbering ? access.numbering : options.numbering);
    project.chapters = project.chapters.filter(chapter => hasPrintableChapter(chapter, options));
    if (!project.chapters.length) return reply({error:"No printable verses or notes match this range and selection."},422);
    const result = await composeProjectPdf(sectionsForPrint(project,options),options,true);
    if (!result.pdf) return reply({pageCount:result.pageCount,warning:result.warning,notices:project.notices});
    const file = slug.replace(/[^a-z0-9-]/giu,"").slice(0,120) || "drashx";
    if (result.pdf.byteLength > 4_250_000) return reply({error:"The PDF is too large for one download. Export a smaller range.",pageCount:result.pageCount},413);
    return new Response(new Uint8Array(result.pdf),{headers:{
      ...privateHeaders, "Content-Type":"application/pdf", "Content-Disposition":`inline; filename="${file}-${result.warning ? "print" : "kdp"}.pdf"`,
      "X-DrashX-Pages":String(result.pageCount),
      ...(result.warning ? {"X-DrashX-KDP-Warning":encodeURIComponent(result.warning)} : {}),
      "X-DrashX-Export-Notices":encodeURIComponent(JSON.stringify(project.notices)),
    }});
  } catch(error) {
    if (error instanceof ExportCapacityError) return reply({error:error.message},429);
    if (error instanceof Error && /^(?:A book page reference|A selected book page|A paragraph or its footnotes|This export is more than|The preview could not)/.test(error.message)) return reply({error:error.message},422);
    return reply({error:"The PDF could not be built. Try a smaller range or try again later."},500);
  }
}
