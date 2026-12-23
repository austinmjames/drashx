import type {LanguageAvailability} from "@/lib/language-availability";
export function LanguageAvailabilityBadge({availability}:{availability:LanguageAvailability|null}){
 if(!availability)return null;
 if(availability.badge)return <span title={availability.badge.label} className="inline-flex shrink-0 items-center rounded-full bg-md-secondary-container px-2 py-0.5 text-xs font-medium text-md-on-secondary-container"><span aria-hidden="true">{availability.badge.text}</span><span className="sr-only">{availability.badge.label}</span></span>;
 if(availability.english==="partial")return <span className="inline-flex shrink-0 rounded-full bg-md-surface-high px-2 py-0.5 text-xs text-fg-secondary">English partial</span>;
 return null;
}
export function LanguageAvailabilityDetails({availability}:{availability:LanguageAvailability|null}){
 if(!availability||availability.english==="unknown")return null;
 return <p className="text-sm text-fg-secondary">{availability.languages.map(language=>language.name).join(", ")}{availability.english==="none"?" · No English translation available":availability.english==="partial"?` · English in ${availability.englishUnits} of ${availability.readableUnits} sections`:""}</p>;
}
