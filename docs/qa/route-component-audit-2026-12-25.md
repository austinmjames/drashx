# Static route/component usage audit
Exact source 43e95b14caadc6936785da6b8e69342a715ffa1b. Import graph only, not a rendered task-flow or visual pass. Includes nested shared paths; root layout dependencies are reported separately. Local native controls without a recognized shared style are review candidates, **not confirmed violations**: semantic hidden data, editor/reader controls and specialized fields may legitimately need exceptions. Dynamic imports or runtime branches may escape the static graph.

**79 route templates | 136 shared files | 240 distinct route-local native control candidates.**

## Highest-density local modules
| File | Review candidates |
| --- | ---: |
| `app/profile/page.tsx` | 16 |
| `app/profile/custom-avatar-builder.tsx` | 10 |
| `app/projects/[slug]/find-replace/find-replace-client.tsx` | 10 |
| `app/projects/[slug]/export/studio.tsx` | 9 |
| `app/projects/[slug]/maps/map-editor.tsx` | 9 |
| `app/projects/[slug]/timelines/timeline-editor.tsx` | 8 |
| `app/profile/credits/credit-manager.tsx` | 7 |
| `app/projects/[slug]/commentary/[book]/[chapter]/introductions/intro-panel.tsx` | 6 |
| `app/research/maps-timelines/workspace.tsx` | 6 |
| `app/projects/[slug]/commentary/[book]/[chapter]/introductions/intro-article.tsx` | 5 |
| `app/projects/[slug]/commentary/[book]/[chapter]/chapter-content.tsx` | 5 |
| `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx` | 5 |
| `app/projects/[slug]/export/book-selection.tsx` | 5 |
| `app/projects/[slug]/inline-project-detail.tsx` | 5 |
| `app/settings/inline-account-name.tsx` | 5 |
| `app/profile/tradition-fields.tsx` | 4 |
| `app/projects/[slug]/commentary/[book]/[chapter]/commentary-card.tsx` | 4 |
| `app/projects/[slug]/export/article-selection.tsx` | 4 |
| `app/projects/[slug]/export/credits-fields.tsx` | 4 |
| `app/projects/import/import-planner.tsx` | 4 |

## Per-route cross-reference
| Route | Shared dependencies (excluding common shell) | Local controls to inspect |
| --- | --- | ---: |
| `/account/details` | form-lock, legal-form-error, not-configured, page-back-link, page-header, pending-submit-button | 0 |
| `/account` | None detected beyond shell | 0 |
| `/admin` | page-back-link, page-header, page-loading | 0 |
| `/browse/[[...path]]` | json-ld, page-back-link, page-header, pending-route-link, public-breadcrumbs | 0 |
| `/browse/verse-of-the-day/[date]` | daily-verse-share, information-page-heading, page-back-link, page-header | 0 |
| `/browse/verse-of-the-day` | daily-verse-share, information-page-heading, page-back-link, page-header | 0 |
| `/changelog` | information-page-heading, page-back-link, page-header | 0 |
| `/community-intent` | None detected beyond shell | 0 |
| `/for/authors` | commentary-card-frame | 0 |
| `/for/readers` | commentary-card-frame | 0 |
| `/for/translators` | commentary-card-frame | 0 |
| `/help/data-deletion` | page-back-link, page-header | 0 |
| `/help/import-guide` | page-back-link, page-header | 0 |
| `/help/keyboard-shortcuts` | information-page-heading, page-back-link, page-header | 0 |
| `/help/user-guide` | information-page-heading, page-back-link, page-header | 0 |
| `/invite/[token]` | invite-credit-fields, not-configured, page-back-link, page-header, pending-submit-button, project-invitation-response, project-loading | 0 |
| `/join` | invite-credit-fields, page-back-link, page-header | 1 |
| `/legal/[slug]` | information-page-heading, legal-document-sections, legal-prose, page-back-link, page-header | 0 |
| `/legal/accept` | legal-agreement, legal-form-error, not-configured, page-back-link, page-header | 0 |
| `/library` | page-back-link, page-header | 0 |
| `/login` | legal-form-error, not-configured, page-back-link, page-header, social-auth-options | 0 |
| `/messages/[id]` | form-field, icon-action, page-back-link, page-header, page-loading | 0 |
| `/messages/new` | form-field, icon-action, page-back-link, page-header, page-loading | 0 |
| `/messages` | page-back-link, page-header, page-loading | 0 |
| `/` | json-ld, landing-referral-reminder, not-configured, referral-reminder | 1 |
| `/people/[handle]` | community-intent-button, form-lock, pending-submit-button, profile-portfolio, project-announcement-discussion, project-community-controls | 2 |
| `/pricing` | landing-referral-reminder, referral-reminder | 0 |
| `/profile/credits` | form-lock, help-popover, icon-action, page-back-link, page-header, page-loading, pending-submit-button | 12 |
| `/profile` | carousel, form-lock, icon-action, page-back-link, page-header, pending-submit-button, use-carousel-edges | 37 |
| `/profile/publications` | page-back-link, page-header, page-loading, pending-submit-button, profile-portfolio | 2 |
| `/profile/shares` | page-back-link, page-header, page-loading, pending-submit-button | 0 |
| `/profile/view` | page-back-link, page-header | 0 |
| `/projects/[slug]/articles/import` | footnote-text, form-field, page-back-link, page-header, page-loading, pro-only | 1 |
| `/projects/[slug]/articles` | footnote-text, page-back-link, page-header, page-loading | 5 |
| `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]` | carousel, citation-insert, citation-picker, editor-chrome, footnote-text, icon-action, manuscript-footnote-controls, manuscript-footnote-node, page-back-link, page-header, published-work-share, use-carousel-edges, writing-word-count | 9 |
| `/projects/[slug]/commentary/[book]/[chapter]` | carousel, citation-insert, citation-picker, commentary-card-frame, editor-chrome, footnote-text, form-field, icon-action, manuscript-footnote-controls, manuscript-footnote-node, mobile-studio-modal, page-back-link, published-work-share, quran-section-reader, reader-skeleton, remember-project, sticky-chapter-header, studio-project-title, use-carousel-edges, word-study-tabs, word-study, writing-word-count | 38 |
| `/projects/[slug]/english/[book]/[chapter]` | reader-skeleton | 0 |
| `/projects/[slug]/export` | form-field, help-popover, icon-action, page-back-link, page-header, page-loading, section-export-button | 30 |
| `/projects/[slug]/find-replace` | page-back-link, page-header, project-loading | 12 |
| `/projects/[slug]/import` | page-back-link, page-header, pro-only, project-loading | 2 |
| `/projects/[slug]/link-share/[kind]/[sourceId]` | footnote-text, page-back-link, page-header, page-loading, pending-submit-button, public-work-reading, published-work-share | 2 |
| `/projects/[slug]/link-share` | page-back-link, page-header, page-loading | 0 |
| `/projects/[slug]/maps` | form-field, form-lock, icon-action, page-back-link, page-header, project-loading, world-map | 16 |
| `/projects/[slug]` | carousel, community-intent-button, copy-link, form-lock, help-popover, icon-action, not-configured, page-back-link, page-header, pending-route-link, pending-submit-button, project-announcement-discussion, project-community-controls, project-community, project-icon/ProjectIconBuilder, project-loading, project-public-scope, project-research-links, project-support-manager, project-support-settings, use-carousel-edges | 32 |
| `/projects/[slug]/publication/[kind]/[sourceId]` | footnote-text, page-back-link, page-header, page-loading, pending-submit-button, public-work-reading, published-work-share | 2 |
| `/projects/[slug]/publication` | icon-action, page-back-link, page-header, page-loading, pending-submit-button | 1 |
| `/projects/[slug]/research-publication/[kind]/[id]` | page-back-link, page-header, project-loading, research-publication-view | 0 |
| `/projects/[slug]/sections/[work]/[[...segments]]` | carousel, editor-chrome, icon-action, language-availability, page-back-link, page-header, remember-project, section-display-registration, section-export-button, use-carousel-edges | 1 |
| `/projects/[slug]/timelines` | form-lock, icon-action, page-back-link, page-header, project-loading | 12 |
| `/projects/[slug]/tools/[tool]` | form-field, form-lock, icon-action, outline-editor, page-back-link, page-header, project-loading | 6 |
| `/projects/[slug]/tools` | page-back-link, page-header, project-loading | 0 |
| `/projects/import` | form-field, page-back-link, page-header, pro-only, project-loading | 4 |
| `/projects/new` | form-lock, legal-form-error, not-configured, page-back-link, page-header, pending-submit-button, project-loading | 0 |
| `/projects` | invite-credit-fields, landing-referral-reminder, not-configured, page-back-link, page-header, pending-submit-button, project-invitation-response, project-loading, referral-reminder | 0 |
| `/published-projects/[publicId]` | commentary-card-frame, community-intent-button, form-lock, pending-route-link, pending-submit-button, preview-work, project-announcement-discussion, project-community-controls, project-community, project-public-scope, public-research-list, public-work-list | 0 |
| `/published-research/[publicId]` | page-back-link, page-header, research-publication-view | 0 |
| `/published-works/[publicId]` | footnote-text, public-work-reading, published-work-share | 0 |
| `/read/[book]/[chapter]/[verse]` | json-ld, public-breadcrumbs | 0 |
| `/read/[book]/[chapter]` | carousel, citation-insert, citation-picker, commentary-card-frame, editor-chrome, footnote-text, form-field, icon-action, json-ld, manuscript-footnote-controls, manuscript-footnote-node, mobile-studio-modal, page-back-link, public-breadcrumbs, published-work-share, quran-section-reader, reader-skeleton, sticky-chapter-header, studio-project-title, use-carousel-edges, word-study-tabs, word-study, writing-word-count | 38 |
| `/read` | reader-skeleton | 0 |
| `/read/sections/[work]/[[...segments]]` | language-availability, page-back-link, page-header, quran-section-reader, section-display-registration | 0 |
| `/read/sections` | language-availability, page-back-link, page-header | 0 |
| `/register/check-email` | page-back-link, page-header | 1 |
| `/register` | carousel, form-lock, icon-action, legal-agreement, legal-form-error, not-configured, page-back-link, page-header, social-auth-options, use-carousel-edges | 14 |
| `/research/hadith/[[...id]]` | information-page-heading, page-back-link, page-header | 1 |
| `/research/maps-timelines` | page-back-link, page-header, world-map | 9 |
| `/research/panels` | form-field, page-back-link, page-header, quran-section-reader | 1 |
| `/research/passages` | page-back-link, page-header | 0 |
| `/research/people-places/[entityId]` | page-back-link, page-header | 2 |
| `/research/people-places` | page-back-link, page-header | 3 |
| `/research/resources` | page-back-link, page-header, project-research-links | 0 |
| `/research/topics/[id]` | page-back-link, page-header | 0 |
| `/research/topics` | page-back-link, page-header | 0 |
| `/research/words` | form-field, information-page-heading, page-back-link, page-header | 2 |
| `/review` | page-back-link, page-header, page-loading, pending-route-link, pending-submit-button | 2 |
| `/review/project-updates` | page-back-link, page-header, pending-submit-button | 0 |
| `/search/concordance` | page-back-link, page-header | 4 |
| `/settings` | legal-form-error, not-configured, page-back-link, page-header, pending-submit-button, referral-reminder | 9 |
| `/shared-works/[publicId]` | footnote-text, public-work-reading, published-work-share | 0 |

## Shared root shell

- app/components/account-fields.tsx
- app/components/account-prefs-sync.tsx
- app/components/action-button.tsx
- app/components/action-confirmation.tsx
- app/components/action-toast.tsx
- app/components/analytics-preferences.tsx
- app/components/button-progress.tsx
- app/components/dialog-surface.ts
- app/components/dx-monogram.tsx
- app/components/edition-texts.ts
- app/components/expand-collapse.tsx
- app/components/gemini-avatar-art.tsx
- app/components/gemini-avatar/AvatarSvg.tsx
- app/components/gemini-avatar/catalog.ts
- app/components/gemini-avatar/types.ts
- app/components/global-navigation-client.tsx
- app/components/global-navigation.tsx
- app/components/guarded-workspace-link.tsx
- app/components/identity-card-provider.tsx
- app/components/mobile-header-actions.tsx
- app/components/mobile-workspace-navigation.tsx
- app/components/modal-dialog.tsx
- app/components/neutral-pill.ts
- app/components/page-scrollbar.tsx
- app/components/pending-indicator.tsx
- app/components/profile-avatar.tsx
- app/components/profile-menu.tsx
- app/components/project-badge.tsx
- app/components/project-icon/ProjectIconSvg.tsx
- app/components/project-icon/catalog.ts
- app/components/project-icon/types.ts
- app/components/public-original-source.tsx
- app/components/public-translation-choice.tsx
- app/components/reader-browser.tsx
- app/components/reader-display-options.ts
- app/components/reader-options.tsx
- app/components/reader-prefs-account-sync.tsx
- app/components/reader-prefs-sync.tsx
- app/components/reference-search.tsx
- app/components/retry-button.tsx
- app/components/review-count-badge.tsx
- app/components/route-feedback.tsx
- app/components/scripture-search-dialog.tsx
- app/components/search-field.tsx
- app/components/segment-class.ts
- app/components/segmented.tsx
- app/components/select-menu.tsx
- app/components/semantic-icons.ts
- app/components/site-footer.tsx
- app/components/site-header-frame.tsx
- app/components/site-header-placeholder.tsx
- app/components/site-header-size.tsx
- app/components/site-header.tsx
- app/components/skeleton.tsx
- app/components/skip-to-main.tsx
- app/components/status-line.tsx
- app/components/status-notice.tsx
- app/components/switch.tsx
- app/components/use-interlinear.ts
- app/components/use-overlay-scroll.ts
- app/components/use-reader-prefs.ts
- app/components/workspace-footer.tsx
- app/components/workspace-project-context.tsx

## No static page import path

- app/components/custom-avatar-art.tsx
- app/components/home-book-covers.tsx
- app/components/home-book-preview.tsx
- app/components/home-manual-gallery.tsx
- app/components/library-reset.tsx
- app/components/library-toggle.tsx
- app/components/project-passage-picker.tsx
- app/components/writing-goal.tsx

Do not delete files based on this report. Check dynamic and non-page use. Next: consolidate common patterns/actual visual states, inspect highest-density modules in context, and verify each route with real responsive interaction evidence.
