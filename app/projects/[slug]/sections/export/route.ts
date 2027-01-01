import {loadExportProject} from "@/lib/project-export-data";
import {loadProjectCredits} from "@/lib/publication-credit-data";
import {restoreContributorCredits,resolveCurrentCredits,sameCreditChoices} from "@/lib/publication-credits";
import {defaultsForExport,parseExportOptions} from "@/lib/project-export-options";
import {decodeSectionExport,sectionExportFontCoverage,sectionTranslationPrint} from "@/lib/section-translation-print";
import {freePdfOptions,pdfAllowanceText,withFreePdfCredit} from "@/lib/pdf-export-limit";
import {countedPdfExport,loadPdfAllowance,PdfBuildsBusy,PdfLimitReached} from "@/lib/pdf-export-limit-server";
import {sameOrigin} from "@/lib/same-origin";
import {composeProjectPdf,ExportCapacityError} from "@/lib/project-export-pdf";

export const maxDuration=60;
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex"};
const fail=(message:string,status:number)=>Response.json({error:message},{status,headers});
type Props={params:Promise<{slug:string}>};
/** Reads only: one section, or a whole work where nothing is counted. */
export async function GET(request:Request,{params}:Props){return exportSections(request,(await params).slug,false);}
/** A whole work on Free uses one of the month's exports, so it needs a deliberate request from this site (#806). */
export async function POST(request:Request,{params}:Props){
 if(!sameOrigin(request))return fail("Use the export button on DrashX to download this work.",403);
 return exportSections(request,(await params).slug,true);
}
async function exportSections(request:Request,slug:string,mayCount:boolean){
 const url=new URL(request.url);
 const work=Number(url.searchParams.get("work")),rawSection=url.searchParams.get("section"),section=rawSection?Number(rawSection):null;
 if(!Number.isSafeInteger(work)||work<1||section!==null&&(!Number.isSafeInteger(section)||section<1))return fail("Choose a valid work or section.",400);
 try{
  const access=await loadExportProject(slug);
  if(access.kind!=="ok")return fail("Project not available.",access.kind==="auth"?401:404);
  const result=await access.supabase.rpc("my_project_section_work_export",{p_project:access.project.id,p_work:work,p_section:section});
  if(result.error)return fail("Section export is unavailable.",503);
  if(result.data?.tooLarge)return fail("Choose a smaller section to export.",413);
  const data=decodeSectionExport(result.data);if(!data?.items.length)return fail("No eligible source text is available to export.",422);
  const stored=access.project.export_settings;
  const parsed=parseExportOptions(stored&&typeof stored==="object"&&!Array.isArray(stored)?{bookIds:access.legacyIds,...stored}:stored,access.books,true,access.numbering);
  const catalog=await loadProjectCredits(access.supabase,access.project.id);
  const initial=typeof parsed==="string"?defaultsForExport(access.project.title):parsed;
  const baseOptions={...initial,original:true,translation:true,commentary:false,verseColumns:1 as const,verseLayout:"stacked" as const,fields:{...initial.fields,title:access.project.title+" — "+data.title}};
  const options=restoreContributorCredits(baseOptions,catalog);
  if(!sameCreditChoices(baseOptions,options))return fail("Contributor credits have changed. Review and save credits in Export settings before building this section PDF.",409);
  const checked=resolveCurrentCredits(options,catalog,true);
  if(typeof checked==="string")return fail(checked,409);
  if(!sectionExportFontCoverage(data,checked))return fail("The print typeface for one of these languages is not yet verified. Your text remains saved.",422);
  // Recheck current credit consent immediately before composition.
  const latest=resolveCurrentCredits(checked,await loadProjectCredits(access.supabase,access.project.id),true);
  if(typeof latest==="string")return fail(latest,409);
  // #806: a whole work is a book PDF and counts toward the Free limit. One section on its own does not.
  const allowance=await loadPdfAllowance(access.supabase,access.project.id),counted=!!allowance&&section===null,printOptions=allowance?freePdfOptions(latest):latest;
  if(counted&&!mayCount)return Response.json({error:"Use the export button to download this whole work."},{status:405,headers:{...headers,Allow:"POST"}});
  const printed=sectionTranslationPrint(data,printOptions),sections=allowance?withFreePdfCredit(printed):printed;
  const build=async()=>{
    const pdf=await composeProjectPdf(sections,printOptions,true);
    if(!pdf.pdf||pdf.pdf.byteLength>4250000)return fail("Choose a smaller range to export.",413);
    return new Response(new Uint8Array(pdf.pdf),{headers:{...headers,"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="${slug.replace(/[^a-z0-9-]/gi,"").slice(0,100)}-sections.pdf"`}});
  };
  return counted?await countedPdfExport(access.supabase,access.project.id,sections,printOptions,build):await build();
 }catch(error){if(error instanceof PdfLimitReached)return fail(pdfAllowanceText(error.allowance),403);return fail(error instanceof ExportCapacityError||error instanceof PdfBuildsBusy?error.message:"Section PDF could not be built. Try a smaller range.",error instanceof ExportCapacityError||error instanceof PdfBuildsBusy?429:500);}
}
