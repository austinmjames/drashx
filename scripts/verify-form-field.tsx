import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Field, inputClass } from "../app/components/form-field";

// A shared field ties its box to the line under it, and only an error marks the box (#497).
const html = (props: Partial<Parameters<typeof Field>[0]>) => renderToStaticMarkup(<Field label="Name" {...props}>{props.children ?? <input className={inputClass} />}</Field>);
const link = (text: string) => { const id = text.match(/aria-describedby="([^"]+)"/u)?.[1]; assert(id && text.includes(`<p id="${id}"`), "the box names its line"); return id; };
assert.doesNotMatch(html({}), /aria-(?:invalid=|describedby)/u);
link(html({ help: "Optional." })); assert.doesNotMatch(html({ help: "Optional." }), /aria-invalid=/u);
const wrong = html({ help: "Optional.", error: "Too long." });
link(wrong); assert.match(wrong, /<input[^>]*aria-invalid="true"/u); assert.doesNotMatch(wrong, /Optional/u);
assert.equal(link(html({ error: "Too long.", helpId: "given" })), "given");
const described = html({error:"Too long.",helpId:"given",children:<input aria-describedby="extra given" />});
assert.match(described,/aria-describedby="extra given"/u);assert.match(described,/<p id="given"/u);
assert.match(html({help:"Optional.",children:<input aria-invalid="true" />}),/aria-invalid="true"/u);
assert.match(html({ error: "Too long.", children: <textarea /> }), /<textarea[^>]*aria-invalid="true"/u);
assert(inputClass.split(" ").includes("aria-invalid:border-status-error") && inputClass.split(" ").includes("min-h-11"));
console.log("Shared fields: label, help, error, one outline and 44px passed.");
