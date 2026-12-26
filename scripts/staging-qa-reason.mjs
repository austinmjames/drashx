// Says why a staging check stopped without repeating anything a browser or network error may carry, such as headers,
// addresses or page text. Only fixed words written in the test itself, and known error codes, get through. (#707)
const codes=/\b(?:net::ERR_[A-Z_]{2,40}|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EPIPE|EAI_AGAIN|ENOTFOUND|UND_ERR_[A-Z_]{2,30}|socket hang up)\b/;

export function transportCode(error) {
 const text=String(error?.message??"");
 return codes.exec(text)?.[0]??(error?.name==="TimeoutError"||/Timeout \d+ms exceeded/.test(text)?"timed out":"unknown reason");
}
export function safeReason(error) {
 // generatedMessage is true when Node wrote the text itself, from the values compared. It also adds them below our own words.
 if(error?.code==="ERR_ASSERTION")return error.generatedMessage?"a check without its own words did not match":String(error.message).split("\n")[0].slice(0,160);
 const code=transportCode(error);
 if(code!=="unknown reason")return code;
 return /strict mode violation/.test(String(error?.message))?"more than one matching control":/has been closed/.test(String(error?.message))?"the page closed":/interrupted by another navigation/.test(String(error?.message))?"another navigation interrupted the page":"unknown reason";
}
