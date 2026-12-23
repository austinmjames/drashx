/** A user-provided external bookselling or author catalogue destination.
 * HTTP(S) only, no credentials, invisible whitespace or backslashes. Never
 * fetch the URL server-side; it is only a deliberate external link. */
export function bookstoreLink(input:string):string|null{
  if(input==="")return "";
  if(input.length>300||!/^https?:\/\//i.test(input)||/[\u0000-\u0020\u007f\\]/u.test(input))return null;
  try{
    const url=new URL(input);
    if(!["http:","https:"].includes(url.protocol)||!url.hostname||url.username||url.password||url.href.length>300)return null;
    return url.href;
  }catch{return null;}
}
