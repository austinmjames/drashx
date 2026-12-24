export const PUBLIC_SUPPORT_EMAIL = "support@drashx.com";
export const PUBLIC_SUPPORT_MAILTO = `mailto:${PUBLIC_SUPPORT_EMAIL}`;

export function profileReportMailto(handle:string){
  return PUBLIC_SUPPORT_MAILTO+"?subject="+encodeURIComponent("Report DrashX profile @"+handle)+"&body="+encodeURIComponent("Profile: @"+handle+"\n\nReason for reporting:\n");
}
