import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { decodePdfAllowance, decodePdfClaim, pdfAllowanceHeader, type PdfAllowance, type PdfClaim } from "./pdf-export-limit";
import type { PrintSection } from "./project-export-content";
import type { ExportOptions } from "./project-export-options";

export async function loadPdfAllowance(db: SupabaseClient, project: number): Promise<PdfAllowance | null> {
  const { data, error } = await db.rpc("my_pdf_exports", { p_project: project });
  return error ? null : decodePdfAllowance(data);
}

export class PdfLimitReached extends Error {
  constructor(readonly allowance: PdfAllowance) { super("This month’s PDF exports are used."); }
}

/** Too many copies of one account's books are being built at the same moment. */
export class PdfBuildsBusy extends Error {}

/** Holds a place while a PDF is built, and counts it only once the finished file is ready to send. */
export async function countedPdfExport(db: SupabaseClient, project: number, sections: PrintSection[], options: ExportOptions, build: () => Promise<Response>): Promise<Response> {
  const digest = createHash("sha256").update(JSON.stringify([project, options, sections])).digest("hex");
  const claim = async (step: "start" | "finish" | "release", attempt: string | null): Promise<PdfClaim> => {
    const { data, error } = await db.rpc("claim_pdf_export", { p_project: project, p_digest: digest, p_step: step, p_attempt: attempt });
    return decodePdfClaim(error ? null : data);
  };
  const started = await claim("start", null);
  if (started.busy) throw new PdfBuildsBusy("Other PDFs are still being built. Try again in a minute.");
  if (!started.allowed && started.allowance) throw new PdfLimitReached(started.allowance);
  const attempt = started.attempt;
  let response: Response | undefined;
  try { response = await build(); } finally {
    if (attempt && (!response?.ok || response.headers.get("Content-Type") !== "application/pdf")) await claim("release", attempt);
  }
  if (!attempt || !response.ok || response.headers.get("Content-Type") !== "application/pdf") return response;
  const finished = await claim("finish", attempt);
  if (!finished.allowed && finished.allowance) throw new PdfLimitReached(finished.allowance);
  if (finished.allowance) response.headers.set(pdfAllowanceHeader, JSON.stringify(finished.allowance));
  return response;
}
