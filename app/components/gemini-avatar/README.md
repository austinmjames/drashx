# Gemini avatar appearance renderer

Derived from the final user-provided DrashX Avatar Studio handoff (December 24, 2026, final Drive ZIP). The standalone preview contained the complete shaded portrait rig; its React package had TypeScript and missing-layer defects, so this renderer ports the actual standalone artwork into typed, local code and repairs the native style aliases and layers. It has no external rendering service or asset requests.

The existing DrashX custom avatar version 1/2 recipe allowlists, authorization, database RPCs, registration metadata and profile visibility rules remain the only persistence contract. `../gemini-avatar-art.tsx` validates the native recipe before mapping to the Gemini art catalog; alternate raw SVG or arbitrary URLs are never accepted. The catalog is a display projection, not a new durable user-controlled schema. React's instance IDs scope SVG gradients and clip paths; names and other private profile attributes are not used to construct markup.

The studio keeps the user's final 4:3-inspired stage and compact corner controls, iconless scrollable categories and isolated option art, using site tokens for controls and layout. Short viewports cap the stage to keep options reachable. The native modal owns cancel/discard, save, validation, and privacy; no stubbed Gemini persistence, import, or duplicated site chrome is included.

Run `npm test` (includes the Gemini native recipe projection and SVG safety assertions), then the optimized synthetic browser checks:
- `node --import tsx scripts/verify-avatar-gemini-browser.mjs`
- `node --import tsx scripts/verify-signup-gemini-browser.mjs`

These local fixtures never write live account data. The legacy renderer retains separate unit regression coverage but is not used by the current profile or studio UI.
