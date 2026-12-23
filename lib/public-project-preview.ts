import {clipShareText} from './public-work-sharing';
export const PUBLIC_PROJECT_FALLBACK='Follow this biblical research and writing project on DrashX.';
export function publicProjectPreview(title:string,about:string){return {title:clipShareText(title,100)||'Public project',description:clipShareText(about,180)||PUBLIC_PROJECT_FALLBACK};}
