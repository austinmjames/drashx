const localOrigin="https://drashx.invalid";

/** Read only a same-origin relative destination. Preserve search and fragment,
 * including a verse/reply anchor. Never return a path that could turn into a
 * protocol-relative URL when passed to another redirect helper. */
export function safeInternalReturn(value:unknown,max=4096):string|null{
 if(typeof value!=="string"||value.length>max||!value.startsWith("/")||value.startsWith("//")||/[\\\u0000-\u001f\u007f]/u.test(value))return null;
 try{
  const url=new URL(value,localOrigin),decoded=decodeURIComponent(url.pathname);
  if(url.origin!==localOrigin||url.pathname.startsWith("//")||decoded.startsWith("//")||/[\\\u0000-\u001f\u007f]/u.test(decoded))return null;
  return url.pathname+url.search+url.hash;
 }catch{return null;}
}

/** Existing links use next; returnTo is an entry alias only. A present invalid
 * or duplicate next must not silently select a second, conflicting target. */
export function authReturnFromQuery(params:Record<string,unknown>):string{
 const raw=params.next===undefined?params.returnTo:params.next;
 return safeInternalReturn(raw)??"/projects";
}

export function authReturnFromUrl(params:URLSearchParams):string{
 const values=params.getAll("next");
 const selected=values.length?values:params.getAll("returnTo");
 return selected.length===1?safeInternalReturn(selected[0])??"/projects":"/projects";
}

// The email template sends the token only to the configured site. RedirectTo
// carries the original callback URL as data, never as a navigation target.
export function confirmationReturn(url: URL): string {
  const params = url.searchParams;
  if (!params.has("redirect_to")) return authReturnFromUrl(params);
  const values = params.getAll("redirect_to");
  if (values.length !== 1 || params.has("next") || params.has("returnTo")) return "/projects";
  try {
    const callback = new URL(values[0]);
    if (callback.origin === url.origin && callback.pathname === "/auth/confirm") {
      return authReturnFromUrl(callback.searchParams);
    }
  } catch {
    // Malformed destinations cannot change where the user signs in.
  }
  return "/projects";
}
