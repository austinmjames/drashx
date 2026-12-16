/** Read a small JSON request without buffering more than the route's byte budget. */
export class RequestBodyTooLarge extends Error {}

export function isJsonRequest(request: Request) {
  return request.headers.get("content-type")?.split(";",1)[0].trim().toLowerCase() === "application/json";
}

export async function readSmallJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = request.headers.get("content-length");
  if (declared && /^\d+$/.test(declared) && Number(declared) > maxBytes) throw new RequestBodyTooLarge();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("Expected JSON request");
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let count = 0;
  let raw = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > maxBytes) throw new RequestBodyTooLarge();
      raw += decoder.decode(value, {stream:true});
    }
    return JSON.parse(raw + decoder.decode());
  } catch (error) {
    // Don't wait on a request producer to acknowledge cancellation.
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
}
