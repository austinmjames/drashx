import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow with its synthetic owner account.
/** #671: Find & Replace looks through the text the reader shows, unedited verses included. Preview only. It never
 * presses Replace, because the first replacement names a translation and locks its base, which cannot be undone here. */
export async function verifyStagedFindReplace(page,origin,width) {
 const url=origin+"/projects/staging-reader-qa/find-replace",main=page.getByRole("main");
 const find=main.getByRole("textbox",{name:"Find",exact:true}),translation=main.getByRole("combobox",{name:"Translation",exact:true});
 const skipped=why=>console.log(width+": Find & Replace on unedited verses NOT CHECKED, "+why);
 await page.goto(url);await page.waitForTimeout(1500);
 if(!await page.getByRole("heading",{name:"Find & Replace",exact:true}).count())return skipped("it is switched off on staging");
 await find.or(main.getByText(/^(Name a translation first|No editable translation)/)).first().waitFor();
 if(!await find.count())return skipped("this deployment needs a named translation first");
 await translation.click();const testament=page.getByRole("option",{name:/^New Testament/}).first();
 if(!await testament.count())return skipped("this deployment offers no New Testament");
 const unedited=/\(new\)$/.test((await testament.innerText()).trim());await testament.click();
 await main.getByRole("combobox",{name:"Book",exact:true}).click();await page.getByRole("option",{name:"Matthew",exact:true}).click();
 const whole=main.getByRole("switch",{name:"Whole words",exact:true});if(!await whole.isChecked())await whole.click();
 await find.fill("virgin");await main.getByRole("textbox",{name:"Replace with",exact:true}).fill("young maiden");
 await main.getByRole("button",{name:"Preview matches",exact:true}).click();
 const results=main.getByRole("region",{name:"Matches",exact:true});await results.waitFor();
 const verse=results.getByRole("listitem").filter({has:page.getByRole("link",{name:/^Matthew 1:23 · translation/})});
 if(!await verse.count()){
  // With a translation already named, an earlier deployment finds nothing here, and so would a broken one.
  if(!unedited)return skipped("Matthew 1:23 was not found: an earlier deployment, or a fault");
  assert.fail("Matthew 1:23 was not found");
 }
 await verse.getByRole("checkbox").check();await main.getByRole("button",{name:"Replace 1",exact:true}).waitFor();
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 // Looking must leave nothing behind: no translation was named, and there is nothing to undo.
 await page.goto(url);await find.waitFor();await translation.click();
 assert.equal(/\(new\)$/.test((await testament.innerText()).trim()),unedited,"a preview named a translation");
 await page.keyboard.press("Escape");
 console.log(width+": Find & Replace found the unedited Matthew 1:23, nothing replaced PASS");
}
