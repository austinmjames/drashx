'use server';

import { currentUser } from '@/lib/supabase/server';
import { guestReaderDraftsEnabled } from '@/lib/guest-reader-feature';
import { decodeGuestDraft, decodeGuestImportReceipt, guestImportRpcParams, type GuestImportReceipt } from '@/lib/guest-reader-drafts';

type ImportResult = { ok: true; receipt: GuestImportReceipt } | { ok: false; reason: 'unavailable' | 'invalid' | 'conflict' | 'unconfirmed' };

/** A real logged-in account explicitly chooses this project. The RPC checks
 * ownership, publication state, anonymous/confirmation status and permissions. */
export async function canImportGuestDrafts(projectId: number): Promise<boolean> {
  if (!guestReaderDraftsEnabled() || !Number.isSafeInteger(projectId) || projectId < 1) return false;
  try {
    const { supabase, user } = await currentUser();
    if (!supabase || !user || user.is_anonymous) return false;
    const { data, error } = await supabase.rpc('guest_reader_import_available', { p_project: projectId });
    return !error && data === true;
  } catch { return false; }
}

/** One atomic write/receipt per note; partial import must leave every other
 * draft intact. Never include raw drafts or provider errors in analytics/logs. */
export async function importGuestDraftAction(input: unknown): Promise<ImportResult> {
  if (!guestReaderDraftsEnabled()) return { ok: false, reason: 'unavailable' };
  const draft = decodeGuestDraft(input);
  if (!draft?.claim) return { ok: false, reason: 'invalid' };
  try {
    const { supabase, user } = await currentUser();
    if (!supabase || !user || user.is_anonymous) return { ok: false, reason: 'unavailable' };
    const params = guestImportRpcParams(draft, user.id, draft.claim.projectId);
    if (!params) return { ok: false, reason: 'invalid' };
    const { data, error } = await supabase.rpc('import_guest_reader_draft', params).retry(false);
    if (error) {
      if (error.code === '42501' || error.code === 'PGRST202' || error.code === '42883') return { ok: false, reason: 'unavailable' };
      if (error.code === '22023') return { ok: false, reason: 'invalid' };
      if (error.code === '40001') return { ok: false, reason: 'conflict' };
      return { ok: false, reason: 'unconfirmed' };
    }
    const receipt = decodeGuestImportReceipt(draft, data);
    return receipt ? { ok: true, receipt } : { ok: false, reason: 'unconfirmed' };
  } catch { return { ok: false, reason: 'unconfirmed' }; }
}
