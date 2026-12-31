/** Off until AUS-272 is approved. The database has its own switch, checked on every call. */
export const offlineEditsEnabled=()=>process.env.DRASHX_OFFLINE_EDITS_ENABLED==="1";
