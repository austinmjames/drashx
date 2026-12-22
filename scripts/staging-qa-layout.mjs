import assert from "node:assert/strict";

/** Wait for the actual native drawer entrance animation to settle, not merely visibility.
 * The first bounding box during a 190ms translateX animation is off-screen. */
export async function verifySettledPhoneCommentary(page, pane, width) {
  await page.waitForFunction(expected => {
    const el=document.querySelector("dialog.studio-commentary-sheet[open]");
    if (!el) return false;
    const rect=el.getBoundingClientRect();
    return Math.abs(rect.x)<1 && rect.width>=expected-1;
  }, width, {timeout:5000});
  const box=await pane.boundingBox();
  assert(box && Math.abs(box.x)<1 && box.width>=width-1,"settled phone commentary is edge to edge");
  assert.equal(await pane.evaluate(el=>getComputedStyle(el).borderTopLeftRadius),"0px","phone commentary radius");
}
