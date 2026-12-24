# DrashX component list

Generated from the code by `npm run components:registry`. Do not edit by hand. Design rules: [STYLE-GUIDE.md](STYLE-GUIDE.md) (v2.6) and [DESIGN.md](DESIGN.md).

This lists what is in the code. It has not been compared with the 137 rows of the Components Library sheet, which is kept in Google Drive.

## Use these first

| Need | Use | File |
| --- | --- | --- |
| Buttons | `actionButtonClass`, `AddAction` | `app/components/action-button.tsx` |
| Form fields | `Field`, `inputClass`, `fieldClass` | `app/components/form-field.tsx` |
| Menus and selects | `SelectMenu`, `FormSelectMenu` | `app/components/select-menu.tsx` |
| Dialog or bottom sheet | `ModalDialog` | `app/components/modal-dialog.tsx` |
| Confirm an action | `useActionConfirmation` | `app/components/action-confirmation.tsx` |
| Notices on the page | `StatusNotice` | `app/components/status-notice.tsx` |
| Brief messages | `showActionToast` | `app/components/action-toast.tsx` |
| Help | `HelpPopover` | `app/components/help-popover.tsx` |
| Labels and pills | `infoPillClass` | `app/components/neutral-pill.ts` |
| Commentary cards | `commentaryFrameClass` | `app/components/commentary-card-frame.ts` |
| Loading | `PageLoading`, `ProjectLoading`, `Skeleton` | `app/components/page-loading.tsx` |
| Page title, back, status and actions | `PageHeader` | `app/components/page-header.tsx` |
| Icons with a fixed meaning | `semanticIcons` | `app/components/semantic-icons.ts` |

## Still to move onto the shared parts

In priority order. Move one screen at a time and check its focus, Escape and phone layout.

### 1. Dialogs with their own surface (15 of 21)

Swap the hand-written `<dialog>` for `ModalDialog`, as in `articles/article-actions.tsx`: render it only while open, and pass `title`, `footer`, `busy` and `onClose`. Menus anchored to a button can stay as they are.

- `app/components/analytics-preferences.tsx`
- `app/components/identity-card-provider.tsx`
- `app/components/mobile-workspace-navigation.tsx`
- `app/components/published-work-share.tsx`
- `app/components/referral-reminder.tsx`
- `app/components/scripture-search-dialog.tsx`
- `app/components/sticky-chapter-header.tsx`
- `app/components/workspace-project-context.tsx`
- `app/profile/custom-avatar-builder.tsx`
- `app/projects/[slug]/project-badge-settings.tsx`
- `app/projects/[slug]/commentary/[book]/[chapter]/commentary-card.tsx`
- `app/projects/[slug]/commentary/[book]/[chapter]/commentary-reply.tsx`
- `app/projects/[slug]/commentary/[book]/[chapter]/other-author-edit-dialog.tsx`
- `app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx`
- `app/projects/[slug]/commentary/[book]/[chapter]/translation-lock-dialog.tsx`

### 2. Text boxes with their own classes (8)

- `app/profile/page.tsx`
- `app/projects/book-picker.tsx`
- `app/browse/[[...path]]/page.tsx`
- `app/research/maps-timelines/workspace.tsx`
- `app/projects/[slug]/export/layout-templates.tsx`
- `app/projects/[slug]/export/studio.tsx`
- `app/projects/[slug]/maps/map-editor.tsx`
- `app/projects/[slug]/tools/alignment-tool.tsx`

### 3. Shared files nothing imports (9)

Check for dynamic use before deleting.

- `app/components/citation-picker.tsx`
- `app/components/custom-avatar-art.tsx`
- `app/components/home-book-covers.tsx`
- `app/components/home-book-preview.tsx`
- `app/components/home-manual-gallery.tsx`
- `app/components/library-reset.tsx`
- `app/components/library-toggle.tsx`
- `app/components/project-passage-picker.tsx`
- `app/components/writing-goal.tsx`

## Every shared component (117)

"Used by" counts files that import it directly. Routes include indirect use.

| File | Exports | Used by | Routes |
| --- | --- | --- | --- |
| `account-fields.tsx` | `accountControlClass`, `accountButtonClass`, `accountSecondaryButtonClass`, `authenticationButtonClass`, `ProfileInitials` | 88 | every page |
| `account-prefs-sync.tsx` | `AccountPrefsSync` | 1 | every page |
| `action-button.tsx` | `actionButtonClass`, `AddAction`, `AddActionLink` | 59 | every page |
| `action-confirmation.tsx` | `useActionConfirmation` | 25 | every page |
| `action-toast.tsx` | `captureToastReturnFocus`, `findDialogFocusFallback`, `resolveToastDurationMs`, `getActionToastSnapshot`, `getActionToastHoldState`, `dismissActionToast`, `dismissActionToastFromEscape`, `pauseActionToastTimer`, `resumeActionToastTimer`, `setActionToastHovered`, `setActionToastFocused`, `triggerActionToastAction`, `showActionToast`, `ActionToastViewport`, `RedirectSuccessToast`, `RedirectErrorToast` | 40 | every page |
| `analytics-preferences.tsx` | `AnalyticsConsent`, `AnalyticsPreferences` | 3 | every page |
| `citation-picker.tsx` | `CitationPicker` | 0 | none |
| `commentary-card-frame.ts` | `commentaryFrameClass`, `commentaryAuthorClass`, `commentaryTextClass`, `commentaryMoreClass` | 5 | `/for/authors`, `/for/readers`, `/for/translators` and 3 more |
| `community-intent-button.tsx` | `CommunityIntentButton` | 2 | `/people/[handle]`, `/projects/[slug]`, `/published-projects/[publicId]` |
| `copy-link.tsx` | `CopyLink` | 1 | `/projects/[slug]` |
| `custom-avatar-art.tsx` | `CustomAvatarArt` | 0 | none |
| `daily-verse-share.tsx` | `DailyVerseShare` | 1 | `/browse/verse-of-the-day`, `/browse/verse-of-the-day/[date]` |
| `dialog-surface.ts` | `dialogSurfaceClass` | 6 | every page |
| `dx-monogram.tsx` | `DX_PATH`, `DxMonogram` | 6 | every page |
| `edition-texts.ts` | `useEditionTexts` | 1 | every page |
| `footnote-text.tsx` | `FootnoteText` | 5 | `/projects/[slug]/articles`, `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]` and 5 more |
| `form-field.tsx` | `inputClass`, `fieldClass`, `Field` | 9 | `/messages/[id]`, `/messages/new`, `/projects/[slug]/export` and 5 more |
| `gemini-avatar-art.tsx` | `geminiAvatarConfig`, `GeminiAvatarArt`, `GeminiAvatarOptionArt` | 2 | every page |
| `global-navigation-client.tsx` | `showGlobalNavigation`, `GlobalNavigationPlaceholder`, `GlobalNavigationClient` | 2 | every page |
| `global-navigation.tsx` | `GlobalNavigation` | 1 | every page |
| `guarded-workspace-link.tsx` | `WorkspaceConfirmationProvider`, `useWorkspaceNavigation`, `GuardedWorkspaceLink` | 20 | every page |
| `help-popover.tsx` | `HelpPopover` | 5 | `/profile/credits`, `/projects/[slug]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/projects/[slug]/export` |
| `home-book-covers.tsx` | `HomeBookCovers` | 0 | none |
| `home-book-preview.tsx` | `HomeBookPreview` | 0 | none |
| `home-manual-gallery.tsx` | `HomeManualGallery` | 0 | none |
| `identity-card-provider.tsx` | `useIdentityCard`, `IdentityCardTrigger`, `IdentityMentionText`, `IdentityCardProvider` | 13 | every page |
| `information-page-heading.tsx` | `InformationPageHeading`, `informationLinkClass` | 8 | `/browse/verse-of-the-day`, `/browse/verse-of-the-day/[date]`, `/changelog` and 5 more |
| `invite-credit-fields.tsx` | `InviteCreditFields` | 2 | `/invite/[token]`, `/join`, `/projects` |
| `json-ld.tsx` | `JsonLd` | 4 | `/`, `/browse/[[...path]]`, `/read/[book]/[chapter]`, `/read/[book]/[chapter]/[verse]` |
| `landing-referral-reminder.tsx` | `LandingReferralReminder` | 3 | `/`, `/pricing`, `/projects` |
| `language-availability.tsx` | `LanguageAvailabilityBadge`, `LanguageAvailabilityDetails` | 3 | `/projects/[slug]/sections/[work]/[[...segments]]`, `/read/sections`, `/read/sections/[work]/[[...segments]]` |
| `legal-agreement.tsx` | `LegalAgreement` | 2 | `/legal/accept`, `/register` |
| `legal-document-sections.tsx` | `LegalDocumentSections` | 1 | `/legal/[slug]` |
| `legal-form-error.tsx` | `LegalFormError` | 8 | `/account/details`, `/legal/accept`, `/login` and 3 more |
| `legal-prose.tsx` | `LegalProse` | 1 | `/legal/[slug]` |
| `library-reset.tsx` | `LibraryReset` | 0 | none |
| `library-toggle.tsx` | `LibraryToggle` | 0 | none |
| `manuscript-footnote-controls.tsx` | `ManuscriptFootnoteControls` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]` |
| `manuscript-footnote-node.ts` | `replaceFootnoteDocument`, `newFootnoteKey`, `footnoteEntries`, `copyFootnoteSlice`, `FootnoteReference` | 3 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]` |
| `mobile-header-actions.tsx` | `restoreHeaderControlFocus` | 2 | every page |
| `mobile-studio-modal.ts` | `bindMobileStudioModal` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `mobile-workspace-navigation.tsx` | `MobileWorkspaceNavigation`, `GuestMobileWorkspaceNavigation` | 2 | every page |
| `modal-dialog.tsx` | `ModalDialog` | 3 | `/messages/[id]`, `/projects/[slug]`, `/projects/[slug]/articles` |
| `neutral-pill.ts` | `neutralControlSurfaceClass`, `neutralPillSurfaceClass`, `infoPillClass` | 15 | every page |
| `not-configured.tsx` | `NotConfigured` | 11 | `/`, `/account/details`, `/invite/[token]` and 7 more |
| `outline-editor.tsx` | `OutlineEditor` | 1 | `/projects/[slug]/tools/[tool]` |
| `page-back-link.tsx` | `pageBackControlClass`, `pageBackTitleRowClass`, `pageTitleRowClass`, `PageBackChevron`, `PageBackLink` | 12 | `/account/details`, `/browse/[[...path]]`, `/browse/verse-of-the-day` and 58 more |
| `page-header.tsx` | `pageTitleClass`, `PageHeader` | 55 | `/account/details`, `/browse/[[...path]]`, `/browse/verse-of-the-day` and 56 more |
| `page-loading.tsx` | `PageLoading` | 13 | `/messages`, `/messages/[id]`, `/messages/new` and 10 more |
| `page-scrollbar.tsx` | `PageScrollbar` | 1 | every page |
| `pending-indicator.tsx` | `PendingIndicator` | 2 | every page |
| `pending-route-link.tsx` | `PendingRouteLink` | 5 | `/browse/[[...path]]`, `/projects/[slug]`, `/published-projects/[publicId]`, `/review` |
| `pending-submit-button.tsx` | `PendingSubmitButton` | 24 | `/account/details`, `/invite/[token]`, `/people/[handle]` and 14 more |
| `preview-work.tsx` | `PreviewWork` | 1 | `/published-projects/[publicId]` |
| `profile-avatar.tsx` | `ProfileAvatar` | 14 | every page |
| `profile-menu.tsx` | `ProfileMenu` | 1 | every page |
| `profile-portfolio.tsx` | `PrivateContributionTotals`, `PublicPortfolio` | 3 | `/people/[handle]`, `/profile/publications` |
| `project-announcement-discussion.tsx` | `ProjectAnnouncementDiscussion` | 1 | `/people/[handle]`, `/projects/[slug]`, `/published-projects/[publicId]` |
| `project-badge.tsx` | `projectBadgeShapePaths`, `projectBadgeSymbolIcons`, `ProjectBadge` | 7 | every page |
| `project-community-controls.tsx` | `FollowProject`, `AnnouncementList`, `ProjectUpdateManagementLink`, `ManageAnnouncements` | 2 | `/people/[handle]`, `/projects/[slug]`, `/published-projects/[publicId]` |
| `project-community.tsx` | `PublicProjectFollow`, `ProjectCommunity`, `ProjectLatestUpdate`, `ProjectAnnouncementManager` | 2 | `/projects/[slug]`, `/published-projects/[publicId]` |
| `project-invitation-response.tsx` | `ProjectInvitationResponse` | 2 | `/invite/[token]`, `/projects` |
| `project-loading.tsx` | `ProjectLoading` | 16 | `/invite/[token]`, `/projects`, `/projects/[slug]` and 9 more |
| `project-passage-picker.tsx` | `ProjectPassagePicker` | 0 | none |
| `project-public-scope.tsx` | `PublishedProjectScope`, `ProjectPublicScopePicker` | 2 | `/projects/[slug]`, `/published-projects/[publicId]` |
| `project-research-links.tsx` | `ProjectResearchLinks`, `ActiveProjectResearchLinks` | 2 | `/projects/[slug]`, `/research/resources` |
| `project-support-manager.tsx` | `ProjectSupportManager` | 1 | `/projects/[slug]` |
| `project-support-settings.tsx` | `ProjectSupportSettings` | 1 | `/projects/[slug]` |
| `public-breadcrumbs.tsx` | `PublicBreadcrumbs` | 3 | `/browse/[[...path]]`, `/read/[book]/[chapter]`, `/read/[book]/[chapter]/[verse]` |
| `public-original-source.tsx` | `useOriginalSource`, `OriginalSourceScope`, `originalDefaultTitle`, `OriginalSourceSelector`, `OriginalSourceLabel`, `OriginalSourceVerse` | 2 | every page |
| `public-research-list.tsx` | `PublicResearchList` | 1 | `/published-projects/[publicId]` |
| `public-translation-choice.tsx` | `usePublicTranslation`, `PublicVerseTranslation`, `PublicTranslationSelector` | 3 | every page |
| `public-work-list.tsx` | `PublicWorkList` | 1 | `/published-projects/[publicId]` |
| `public-work-reading.tsx` | `WorkReading` | 4 | `/projects/[slug]/link-share/[kind]/[sourceId]`, `/projects/[slug]/publication/[kind]/[sourceId]`, `/published-works/[publicId]`, `/shared-works/[publicId]` |
| `published-work-share.tsx` | `PublishedWorkShareDialog`, `PublishedWorkShareButton` | 6 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/projects/[slug]/link-share/[kind]/[sourceId]` and 4 more |
| `quran-section-reader.tsx` | `QuranSourceLine`, `QuranAttribution`, `QuranAyahList` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/read/sections/[work]/[[...segments]]` |
| `reader-browser.tsx` | `browserChoice`, `ReaderBrowser` | 2 | every page |
| `reader-display-options.ts` | `useChapterDisplayOptions`, `chapterDisplayOptions`, `registerChapterDisplayOptions`, `useSectionDisplayOptions`, `registerSectionDisplayOptions` | 3 | every page |
| `reader-options.tsx` | `ReaderHeaderOptions`, `ReaderPaneOptions` | 2 | every page |
| `reader-prefs-account-sync.tsx` | `ReaderPrefsAccountSync` | 1 | every page |
| `reader-prefs-sync.tsx` | `ReaderPrefsSync` | 1 | every page |
| `reader-skeleton.tsx` | `ReaderSkeleton` | 5 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/english/[book]/[chapter]`, `/read`, `/read/[book]/[chapter]` |
| `reference-search.tsx` | `ReferenceSearch` | 1 | every page |
| `referral-reminder.tsx` | `ReferralReminder` | 2 | `/`, `/pricing`, `/projects`, `/settings` |
| `remember-project.tsx` | `RememberProject` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/sections/[work]/[[...segments]]` |
| `research-publication-view.tsx` | `ResearchPublicationView` | 2 | `/projects/[slug]/research-publication/[kind]/[id]`, `/published-research/[publicId]` |
| `research-search-action.tsx` | `ResearchSearchAction` | 4 | `/research/passages`, `/research/people-places`, `/research/topics`, `/search/concordance` |
| `review-count-badge.tsx` | `ReviewCountBadge` | 2 | every page |
| `route-feedback.tsx` | `RouteFeedbackProvider`, `useRouteFeedback` | 4 | every page |
| `scripture-search-dialog.tsx` | `ScriptureSearchDialog` | 1 | every page |
| `section-display-registration.tsx` | `SectionDisplayRegistration` | 2 | `/projects/[slug]/sections/[work]/[[...segments]]`, `/read/sections/[work]/[[...segments]]` |
| `section-export-button.tsx` | `SectionExportButton` | 2 | `/projects/[slug]/export`, `/projects/[slug]/sections/[work]/[[...segments]]` |
| `select-menu.tsx` | `SelectMenu`, `FormSelectMenu` | 30 | every page |
| `semantic-icons.ts` | `semanticIcons`, `projectDestinationIcons` | 9 | every page |
| `sidebar-edge-toggle.tsx` | `SidebarEdgeToggle` | 2 | every page |
| `site-footer.tsx` | `SiteFooter` | 1 | every page |
| `site-header-frame.tsx` | `SiteHeaderFrame` | 1 | every page |
| `site-header-placeholder.tsx` | `SiteHeaderPlaceholder` | 1 | every page |
| `site-header-size.tsx` | `SiteHeaderSize` | 1 | every page |
| `site-header.tsx` | `SiteHeader` | 1 | every page |
| `skeleton.tsx` | `Skeleton` | 56 | every page |
| `skip-to-main.tsx` | `SkipToMain` | 1 | every page |
| `social-auth-options.tsx` | `SocialAuthOptions` | 2 | `/login`, `/register` |
| `status-notice.tsx` | `StatusNotice` | 70 | every page |
| `sticky-chapter-header.tsx` | `StickyChapterHeader` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `studio-project-title.tsx` | `StudioProjectTitle`, `StudioProjectSwitcher` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `use-carousel-edges.ts` | `useCarouselEdges` | 2 | `/profile`, `/projects/[slug]`, `/register` |
| `use-interlinear.ts` | `useInterlinear`, `setInterlinear` | 2 | every page |
| `use-overlay-scroll.ts` | `bindOverlayScroll`, `useOverlayScroll` | 6 | every page |
| `use-reader-prefs.ts` | `useReaderPrefs` | 4 | every page |
| `word-study-tabs.tsx` | `WordStudyTabs` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `word-study.tsx` | `WordStudy`, `OriginalWords` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `workspace-footer.tsx` | `WorkspaceFooter` | 1 | every page |
| `workspace-project-context.tsx` | `readWorkspaceStorage`, `writeWorkspaceStorage`, `subscribeWorkspaceStorage`, `emptyWorkspaceStorage`, `useWorkspaceProject`, `ProjectContextControl`, `WorkspaceProjectHeader` | 5 | every page |
| `world-map.tsx` | `useWorldViewport`, `WorldMapSvg`, `WorldMapControls` | 2 | `/projects/[slug]/maps`, `/research/maps-timelines` |
| `writing-goal.tsx` | `WritingGoal` | 0 | none |
| `writing-word-count.tsx` | `WritingWordCount` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]` |
