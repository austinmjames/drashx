# DrashX design rollout

DrashX uses [Material Design 3](https://m3.material.io/) for the application. The former iOS direction is superseded. The standalone marketing homepage keeps its current design and screenshots until all other listed work is finished.

## Roles and interaction

- Use the blue **Primary / On primary** roles for the most important action and **Secondary container / On secondary container** for quieter actions. Draw large reading surfaces from the neutral roles. See [Material color roles](https://m3.material.io/styles/color/the-color-system/) and [button variants](https://m3.material.io/components/buttons/).
- Use the [Material app bar](https://m3.material.io/components/app-bars/guidelines) with DX, search, project menu, and desktop Profile. Compact navigation uses an active indicator behind the icon; destination labels stay visible on touch screens.
- Standard icons can stand without visible text when they are familiar. Give every icon a programmatic label and a hover hint. Keep clear text for task-changing or unfamiliar actions and in the bottom navigation. Use 48px targets where practical and never below 44px for primary touch targets.
- Keep scripture typography and Hebrew/Greek direction attributes. A selected verse gets only a neutral gray background; the stream has no decorative verse dividers, cards, or outlines.
- Private replies stay private and out of exports. Use flat rows with an avatar, timestamp, body, and familiar edit/delete/resolve icons. Keep commentary editing/deletion in the top-right overflow. Add 2nd Opinion there only after it is implemented and the project is eligible.

## Route review

| Family | Routes and checks |
| --- | --- |
| Authentication and account | Login, registration, account, profile details, settings, and invitation entry. Verify form labels and validation, keyboard focus, and touch targets. |
| Text discovery | Catalog roots, subcategories, book and chapter paths, section index and section reader. Verify loaded texts remain accessible; empty and missing states remain accurate. |
| Reader and projects | Old passage links, single reader, new project, no-project CTA, project list/detail, viewer and editorial controls, commentary sheet, translation, and word study. Verify project context and scope. |
| Shared public pages | Pricing, legal and acceptance, help guide, global shell and footer. Preserve copy, prices, consent, and access. |
| Export and unpublished pages | Apply the same components when ready; verify export selection and editing permissions. |
| Marketing homepage | Last. Keep the existing copy, layout and captures until all other listed work is finished. Then capture real Material 3 fixtures again. |

Before shipping, compare 320/375/390px, tablet, and desktop in light and dark. Check zoom, no horizontal overflow, proper script direction, accessible names, 4.5:1 text contrast, keyboard focus/restoration, and reduced motion. Keep per-PR verification; run the broader QA/design review after every 20 merges to main.


## Simplification pass

For every audited route, start with the job the person came to do. Check for:

- More than one destination to perform the same action, avoidable steps, or buttons that cannot do anything in the current state.
- Competing primary actions. Use one clear filled action, quieter tonal actions, and overflow for less frequent actions; prefer fewer unnecessary labels, not fewer accessible names.
- Tooltips, borders, or help text that merely repeat what the page already makes clear. Keep guidance when it helps a first-time reader or prevents a mistake.
- A proposed removal that would make a feature harder to find on phones, or lose keyboard access, a safe undo, a direct link, or a permission boundary.

Record a before-and-after check for each change and test real behavior, not just whether the page fits. Defer the marketing homepage until the other listed work is complete.
