/** Separate build gate for guest UI. The database import is independently
 * default-off, so a code-only release cannot enable server writes. */
export const guestReaderDraftsEnabled = () => process.env.DRASHX_GUEST_READER_DRAFTS_ENABLED === '1';
