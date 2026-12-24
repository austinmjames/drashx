"use client";

/** Return focus to the actual visible control that opened a sheet. */
export function restoreHeaderControlFocus(preferred:HTMLElement|null){
  if(preferred?.getClientRects().length)preferred.focus({preventScroll:true});
}
