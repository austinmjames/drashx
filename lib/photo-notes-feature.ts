/** Off until AUS-275 is approved. Saving also needs both project import switches. */
export const photoNotesEnabled=()=>process.env.DRASHX_PHOTO_NOTES_ENABLED==="1"&&process.env.DRASHX_PROJECT_IMPORT_PREVIEW_ENABLED==="1"&&process.env.DRASHX_PROJECT_IMPORT_COMMIT_ENABLED==="1";
