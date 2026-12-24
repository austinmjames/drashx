# DrashX v2.6 component and route redesign audit (source evidence)

Audited source: commit `af3fb77524cde46a0a99550a53106241cfdb4cdf` (baseline source inspection). Reference: owner-provided Gemini UI/UX & Interaction Design Spec and Components Library Spec Sheet, both v2.6 updated Dec 23. Owner's later direct changes supersede conflicting older spec.

## Coverage and interpretation

- 137 unique component rows, all manually cross-referenced against 393 app .ts/.tsx/.css files; 62 page templates accounted for.
- Conservative baseline classification: 12 shared, 32 specialized, 56 partial, 4 missing, 32 deferred, 1 superseded. This is a reconstructed classification rather than a comparison of old and new counts; changes are not implied by different classification totals.
- The four missing non-deferred spec components are RES-03, ART-05, CMD-01 and CMD-02. Missing feature does not mean authorized to ship a fake control or unimplemented promise; prioritize only supported, approved behavior.
- Raw JSX text census: 415 button tags, 315 input tags, 24 dialog tags, 53 details and 53 summary tags, 21 AddAction/AddActionLink tags. These are not AST/runtime counts or necessarily defects; they expose consolidation candidates.
- Component crosswalk route lists are **static import reachability**, including inherited layouts and conditional dependencies. They do not assert that a component is actually rendered on each path or that its interactions passed. Related evidence is distinct from exact implementation. Route inventory is **source inspection**, not a live browser test or isolated visual regression. No build, deployment, database changes, authentication or browser run was performed for this reconstruction.

## Files

- `component-crosswalk.tsv`: every exact spec row in sheet order, source evidence, static reachable routes, semantic gap and next action.
- `route-audit.tsv`: every page template with purpose/hierarchy and actionable design review.
- `library-additions.tsv`: 23 proposed shared patterns/variants, including one extension of existing UI-09 instead of duplicate registration. Draft proposals, not new implemented components or a claim of spec parity.

## Redesign priorities

1. Component registry first: migrate feature-owned duplicate action patterns to shared compact buttons, icon buttons, AddAction, pending feedback and shared identity. Do not blindly replace native widgets, tiny content-specific elements or artwork with large generic buttons. Any missing reusable pattern should have a single tokenized implementation and documented variants/states.
2. Simplify navigation: a single project icon switch beside mobile search (instead of second redundant row); contextual project-detail Export, Import and publication management; one consistent back action. Keep focus, project scope and pending feedback through navigation.
3. Fix visual order: project identity/primary action first; latest activity follows identity on phones, with core scope/progress before secondary management, split desktop where beneficial, mobile linear with no huge blank cards. Export preview ahead of advanced controls; map viewport ahead of ancillary controls. Settings and profile use shared identity icons that reflect saved data.
4. Interaction audit follows registry: test each actionable route with guest/editor/admin/viewer where allowed, keyboard, touch, pressed/pending/success/error/undo, empty/loading/draft and permission states, 320/390/768/1280 px, Light/Dark/Sepia where supported, RTL. Use 44px accessible target without oversized visual chrome. Keep one primary action and the rest contextual.
5. Builders: unchanged layout/preview size and direct selection, no end arrows/fades; visual test across all face/hair/hat/beard/neckwear combinations (including collars/foreground/background layering, natural peyot, correct fades and hat coverage), not merely SVG validity. Keep user's latest larger portrait without stretching and omit Gender.
6. Track browser evidence separately per actual environment and build; do not label source-only coverage as full design or UX signoff. Retired skeletons and hydration flashes can only be signed off by cold-load visual walkthrough.

No implementation or hosted component library edits were made; Claude-owned registry work remains separate. Commit the three TSVs and this README as source-audit evidence, then continue the actual redesign and staging QA in scoped slices.
