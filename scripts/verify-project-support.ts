import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {projectSupportUrl,decodeProjectSupportState} from '../lib/project-support';
import {publicProjectPreview,PUBLIC_PROJECT_FALLBACK} from '../lib/public-project-preview';
import {previewBadgeFills,previewBadgeInks} from '../lib/project-badge-preview-colors';
for(const value of ['javascript:alert(1)','data:text/html,x','//example.org','https://user:pass@example.org','https://user@example.org','http://127.0.0.1','https://[::1]','http://host.local','https://a.localhost','https://example.org:99999999999999999','https://example.org:0','https://example.org\\evil','https://a%2eexample.org','https://example.org/\u202epay','https://example.org/\n','https://example.org/a b','https://example.org/'+ 'x'.repeat(1000)])assert.equal(projectSupportUrl(value),null,value);
assert.equal(projectSupportUrl('HTTPS://EXAMPLE.ORG/path?q=one#two'),'https://example.org/path?q=one#two');
assert.equal(projectSupportUrl('http://example.org:8080'),'http://example.org:8080/');
assert.equal(projectSupportUrl(''),'');
assert.equal(decodeProjectSupportState({url:'javascript:alert(1)',revision:1,published:true}),null);
assert.deepEqual(decodeProjectSupportState({url:'',revision:0,published:false}),{url:'',revision:0,published:false});
assert.equal(publicProjectPreview('Project','  ').description,PUBLIC_PROJECT_FALLBACK);
assert(publicProjectPreview('Project','A'.repeat(400)).description.length<=180);
const ui=readFileSync('app/projects/[slug]/project-publication.tsx','utf8'),action=readFileSync('app/actions/projects.ts','utf8');
assert.match(ui,/PendingSubmitButton name="publicationConsent" value="yes"/);assert.doesNotMatch(ui,/name="publicationConsent".*type="checkbox"/);assert.match(action,/form.get\("publicationConsent"\)!=="yes"/);
const css=readFileSync('app/globals.css','utf8');for(const [key,[fill,edge]] of Object.entries(previewBadgeFills)){if(key==='none')continue;assert(css.includes(fill)&&css.includes(edge),key);}
for(const [key,[ink,edge]] of Object.entries(previewBadgeInks))assert(css.includes(ink)&&css.includes(edge),key);
console.log('Project support URLs, public preview fallback, reviewed submit intent and badge palette passed.');
