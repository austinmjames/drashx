# DrashX component list

Generated from the code by `npm run components:registry`. Do not edit by hand. Design rules: [STYLE-GUIDE.md](STYLE-GUIDE.md) (v2.6) and [DESIGN.md](DESIGN.md).

This lists what is in the code. [COMPONENT-CROSSWALK.md](COMPONENT-CROSSWALK.md) compares it with the 137 rows of the Components Library sheet in Google Drive.

## Use these first

| Need | Use | File |
| --- | --- | --- |
| Buttons | `actionButtonClass`, `AddAction` | `app/components/action-button.tsx` |
| Save, send or search | `IconAction` | `app/components/icon-action.tsx` |
| Any text editor | `editorCardClass`, `EditorToolbar`, `EditorFooter` | `app/components/editor-chrome.tsx` |
| A row that scrolls sideways | `Carousel`, `CarouselArrow` | `app/components/carousel.tsx` |
| Any search box | `SearchField` (`live` when results change while typing) | `app/components/search-field.tsx` |
| Form fields | `Field`, `inputClass`, `fieldClass` | `app/components/form-field.tsx` |
| On/off switch | `Switch`, `SwitchTrack` | `app/components/switch.tsx` |
| One of 2–4 options | `Segmented` | `app/components/segmented.tsx` |
| Choices that are links, tabs or radio buttons | `segmentTrackClass`, `segmentClass` | `app/components/segment-class.ts` |
| Expand or collapse a rail, pane or section | `ExpandCollapse` | `app/components/expand-collapse.tsx` |
| Menus and selects (`quiet` for filters and sorting) | `SelectMenu`, `FormSelectMenu` | `app/components/select-menu.tsx` |
| Dialog or bottom sheet | `ModalDialog` | `app/components/modal-dialog.tsx` |
| Confirm an action | `useActionConfirmation` | `app/components/action-confirmation.tsx` |
| Notices on the page | `StatusNotice` | `app/components/status-notice.tsx` |
| One line about a small action | `StatusLine` | `app/components/status-line.tsx` |
| Progress inside a worded button | `ButtonProgress`, `PendingSubmitButton` | `app/components/button-progress.tsx` |
| Brief messages | `showActionToast` | `app/components/action-toast.tsx` |
| Help | `HelpPopover` | `app/components/help-popover.tsx` |
| Labels and pills | `infoPillClass` | `app/components/neutral-pill.ts` |
| Commentary cards | `commentaryFrameClass` | `app/components/commentary-card-frame.ts` |
| Loading | `PageLoading`, `ProjectLoading`, `Skeleton` | `app/components/page-loading.tsx` |
| Page width and spacing | `pageFrame` | `app/components/page-frame.ts` |
| An empty list or result | `EmptyState` | `app/components/empty-state.tsx` |
| Fold-out section | `DisclosureSummary` | `app/components/disclosure-summary.tsx` |
| Avatar or project icon builder | `LookBuilder` | `app/components/look-builder.tsx` |
| Page title, back, status and actions | `PageHeader` | `app/components/page-header.tsx` |
| Icons with a fixed meaning | `semanticIcons` | `app/components/semantic-icons.ts` |

## Still to move onto the shared parts

In priority order. Move one screen at a time and check its focus, Escape and phone layout.

### 1. Dialogs with their own surface (1 of 16)

Swap the hand-written `<dialog>` for `ModalDialog`, as in `articles/article-actions.tsx`: render it only while open, and pass `title`, `footer`, `busy` and `onClose`. Menus anchored to a button can stay as they are.

- `app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx`

### 2. Text boxes with their own classes (2)

- `app/admin/overview.tsx`
- `app/components/personal-reading-marks.tsx`

### 3. Shared files nothing imports (0)

Check for dynamic use before deleting.

None.

## Every shared component (163)

"Used by" counts files that import it directly. Routes include indirect use.

| File | Exports | Used by | Routes |
| --- | --- | --- | --- |
| `account-fields.tsx` | `accountControlClass`, `accountButtonClass`, `accountSecondaryButtonClass`, `authenticationButtonClass`, `ProfileInitials` | 82 | every page |
| `account-prefs-sync.tsx` | `AccountPrefsSync` | 1 | every page |
| `action-button.tsx` | `actionButtonClass`, `AddAction`, `AddActionLink` | 130 | every page |
| `action-confirmation.tsx` | `useActionConfirmation` | 34 | every page |
| `action-toast.tsx` | `captureToastReturnFocus`, `findDialogFocusFallback`, `resolveToastDurationMs`, `getActionToastSnapshot`, `getActionToastHoldState`, `dismissActionToast`, `dismissActionToastFromEscape`, `pauseActionToastTimer`, `resumeActionToastTimer`, `setActionToastHovered`, `setActionToastFocused`, `triggerActionToastAction`, `showActionToast`, `ActionToastViewport`, `RedirectSuccessToast`, `RedirectErrorToast` | 56 | every page |
| `active-project-research-links.tsx` | `ActiveProjectResearchLinksClient` | 1 | `/projects/[slug]`, `/research/resources` |
| `analytics-preferences.tsx` | `AnalyticsConsent`, `AnalyticsPreferences` | 3 | every page |
| `article-reference-node.ts` | `ArticleReferenceNode` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `article-table-menu.tsx` | `ArticleTableMenu` | 1 | `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]` |
| `article-table.ts` | `ArticleTables`, `tableState`, `insertTable`, `tableCommands`, `runTableCommand` | 2 | `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]` |
| `button-progress.tsx` | `ButtonProgress` | 38 | every page |
| `carousel.tsx` | `CarouselArrow`, `Carousel` | 3 | every page |
| `choice-chips.tsx` | `ChoiceChips` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/maps` and 3 more |
| `choice-tree.tsx` | `ChoiceTree` | 1 | `/research/maps`, `/research/maps-timelines`, `/research/timeline` |
| `citation-insert.tsx` | `CitationInsert` | 6 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `citation-picker.tsx` | `CitationPicker` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `commentary-card-frame.ts` | `commentaryFrameClass`, `commentaryAuthorClass`, `commentaryTextClass`, `commentaryMoreClass` | 5 | `/for/authors`, `/for/readers`, `/for/translators` and 4 more |
| `community-intent-button.tsx` | `CommunityIntentButton` | 2 | `/people/[handle]`, `/projects/[slug]`, `/published-projects/[publicId]`, `/published-works/[publicId]` |
| `copy-link.tsx` | `CopyLink` | 1 | `/projects/[slug]` |
| `dialog-surface.ts` | `dialogSurfaceClass`, `sheetSurfaceClass`, `sheetHeaderClass`, `anchoredSurfaceClass` | 16 | every page |
| `disclosure-summary.tsx` | `DisclosureSummary` | 22 | `/`, `/account/notebooks`, `/admin` and 21 more |
| `dx-monogram.tsx` | `DX_PATH`, `DxMonogram` | 7 | every page |
| `edition-texts.ts` | `retryEditionTexts`, `useEditionTexts` | 3 | every page |
| `editor-chrome.tsx` | `editorCardClass`, `editorTextClass`, `editorTitleClass`, `editorToolClass`, `EditorToolbar`, `EditorFooter` | 9 | `/profile`, `/projects/[slug]`, `/projects/[slug]/commentary/[book]/[chapter]` and 5 more |
| `empty-state.tsx` | `EmptyState` | 16 | `/browse/[[...path]]`, `/messages`, `/profile/publications` and 11 more |
| `expand-collapse.tsx` | `ExpandCollapse` | 5 | every page |
| `footnote-text.tsx` | `FootnoteText` | 5 | `/projects/[slug]/articles`, `/projects/[slug]/articles/import`, `/projects/[slug]/commentary/[book]/[chapter]` and 7 more |
| `form-field.tsx` | `inputClass`, `fieldClass`, `Field` | 24 | `/account/notebooks`, `/messages/[id]`, `/messages/new` and 17 more |
| `form-lock.tsx` | `FormLock` | 11 | `/account/details`, `/people/[handle]`, `/profile` and 9 more |
| `global-navigation-client.tsx` | `showGlobalNavigation`, `GlobalNavigationPlaceholder`, `GlobalNavigationClient` | 2 | every page |
| `global-navigation.tsx` | `GlobalNavigation` | 1 | every page |
| `guarded-workspace-link.tsx` | `WorkspaceConfirmationProvider`, `useWorkspaceNavigation`, `GuardedWorkspaceLink` | 25 | every page |
| `guest-draft-row.tsx` | `copyText`, `GuestDraftRow` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/panels` |
| `help-popover.tsx` | `useAnchoredPopover`, `HelpPopover` | 8 | every page |
| `icon-action.tsx` | `IconAction` | 16 | `/messages/[id]`, `/messages/new`, `/profile` and 16 more |
| `identity-card-provider.tsx` | `useIdentityCard`, `IdentityCardTrigger`, `IdentityMentionText`, `IdentityCardProvider` | 12 | every page |
| `information-page-heading.tsx` | `InformationPageHeading`, `informationLinkClass` | 8 | `/changelog`, `/changelog/[version]`, `/help/keyboard-shortcuts` and 4 more |
| `invite-credit-fields.tsx` | `InviteCreditFields` | 2 | `/invite/[token]`, `/join`, `/projects` |
| `json-ld.tsx` | `JsonLd` | 7 | `/`, `/browse/[[...path]]`, `/for/authors` and 6 more |
| `landing-referral-reminder.tsx` | `LandingReferralReminder` | 3 | `/`, `/pricing`, `/projects` |
| `language-availability.tsx` | `LanguageAvailabilityBadge`, `LanguageAvailabilityDetails` | 3 | `/projects/[slug]/sections/[work]/[[...segments]]`, `/read/sections`, `/read/sections/[work]/[[...segments]]` |
| `legal-agreement.tsx` | `LegalAgreement` | 2 | `/legal/accept`, `/register` |
| `legal-document-sections.tsx` | `LegalDocumentSections` | 1 | `/legal/[slug]` |
| `legal-form-error.tsx` | `LegalFormError` | 8 | `/account/details`, `/legal/accept`, `/login` and 3 more |
| `legal-prose.tsx` | `LegalProse` | 1 | `/legal/[slug]` |
| `look-builder.tsx` | `lookName`, `LookBuilder` | 2 | `/profile`, `/projects/[slug]`, `/register` |
| `manuscript-footnote-controls.tsx` | `ManuscriptFootnoteControls` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `manuscript-footnote-node.ts` | `replaceFootnoteDocument`, `newFootnoteKey`, `footnoteEntries`, `copyFootnoteSlice`, `FootnoteReference` | 3 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `map-button.tsx` | `MapButton` | 2 | `/research/maps`, `/research/maps-timelines`, `/research/timeline` |
| `map-layers.tsx` | `MapLayers` | 1 | `/research/maps`, `/research/maps-timelines`, `/research/timeline` |
| `map-terrain.tsx` | `useMapTerrain`, `TerrainCredit`, `TerrainLayer`, `TerrainLabels` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/maps` and 3 more |
| `marketing-study-book.tsx` | `MarketingStudyBook` | 1 | `/` |
| `marketing-workflow.tsx` | `MarketingHeroPhoto`, `MarketingWorkflow`, `MarketingBookSample` | 1 | `/` |
| `mobile-header-actions.tsx` | `restoreHeaderControlFocus` | 1 | every page |
| `mobile-studio-modal.ts` | `bindMobileStudioModal` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/panels` |
| `mobile-workspace-navigation.tsx` | `MobileWorkspaceNavigation`, `GuestMobileWorkspaceNavigation` | 2 | every page |
| `modal-dialog.tsx` | `ModalDialog` | 24 | every page |
| `named-edition-metadata-fields.tsx` | `NamedEditionMetadataFields` | 3 | `/projects/[slug]`, `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/find-replace` and 2 more |
| `neutral-pill.ts` | `neutralControlSurfaceClass`, `neutralPillSurfaceClass`, `infoPillClass` | 19 | `/changelog`, `/for/authors`, `/for/readers` and 18 more |
| `new-project-guidance.tsx` | `NewProjectGuidance` | 2 | `/projects/[slug]`, `/projects/[slug]/commentary/[book]/[chapter]` |
| `not-configured.tsx` | `NotConfigured` | 11 | `/`, `/account/details`, `/invite/[token]` and 7 more |
| `on-demand.tsx` | `onDemand`, `useWarmOnUse` | 4 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/panels` |
| `outline-editor.tsx` | `OutlineEditor` | 1 | `/projects/[slug]/tools/[tool]` |
| `page-back-link.tsx` | `pageBackControlClass`, `pageBackTitleRowClass`, `pageTitleRowClass`, `PageBackChevron`, `PageBackLink` | 10 | every page |
| `page-frame.ts` | `pageFrame` | 91 | every page |
| `page-header.tsx` | `pageTitleClass`, `PageHeader` | 69 | every page |
| `page-loading.tsx` | `PageLoading` | 17 | every page |
| `page-scrollbar.tsx` | `PageScrollbar` | 1 | every page |
| `pane-divider.tsx` | `PaneDivider` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/panels` |
| `paragraph-direction.ts` | `ParagraphDirection` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `pending-indicator.tsx` | `PendingIndicator` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/panels` |
| `pending-route-link.tsx` | `PendingRouteLink` | 6 | `/browse/[[...path]]`, `/projects/[slug]`, `/projects/[slug]/articles` and 3 more |
| `pending-submit-button.tsx` | `PendingSubmitButton` | 19 | `/account/details`, `/invite/[token]`, `/people/[handle]` and 13 more |
| `personal-reading-marks.tsx` | `PersonalReadingScope`, `useVerifiedReadingHighlights`, `paintHighlightText`, `PersonalMarkedText`, `PersonalMarkAction` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `pinned-resources.tsx` | `pinnedResourceIcons`, `usePinnedResources`, `pinResourcesLabel`, `CustomizeSidebar` | 2 | every page |
| `preview-work.tsx` | `PreviewWork` | 1 | `/published-projects/[publicId]` |
| `pro-only.tsx` | `ProOnly` | 3 | `/projects/[slug]/articles/import`, `/projects/[slug]/import`, `/projects/import` |
| `profile-avatar.tsx` | `AvatarImage`, `ProfileAvatar` | 17 | every page |
| `profile-badges.tsx` | `ProfileBadges` | 2 | `/people/[handle]`, `/profile`, `/profile/view` |
| `profile-menu.tsx` | `ProfileMenu` | 1 | every page |
| `profile-portfolio.tsx` | `PrivateContributionTotals`, `PublicPortfolio` | 4 | `/people/[handle]`, `/profile`, `/profile/publications` |
| `project-announcement-discussion.tsx` | `ProjectAnnouncementDiscussion` | 1 | `/people/[handle]`, `/projects/[slug]`, `/published-projects/[publicId]`, `/published-works/[publicId]` |
| `project-badge.tsx` | `badgePaint`, `badgeSvg`, `badgeLetter`, `ProjectBadge` | 9 | every page |
| `project-community-controls.tsx` | `FollowProject`, `AnnouncementList`, `ProjectUpdateManagementLink`, `ManageAnnouncements` | 2 | `/people/[handle]`, `/projects/[slug]`, `/published-projects/[publicId]`, `/published-works/[publicId]` |
| `project-community.tsx` | `PublicProjectFollow`, `PublicProjectWritingPrompt`, `ProjectCommunity`, `ProjectLatestUpdate`, `ProjectAnnouncementManager` | 3 | `/projects/[slug]`, `/published-projects/[publicId]`, `/published-works/[publicId]` |
| `project-invitation-response.tsx` | `ProjectInvitationResponse` | 2 | `/invite/[token]`, `/projects` |
| `project-loading.tsx` | `ProjectLoading` | 18 | every page |
| `project-public-scope.tsx` | `PublishedProjectScope`, `ProjectPublicScopePicker` | 2 | `/projects/[slug]`, `/published-projects/[publicId]` |
| `project-research-availability.ts` | `activeProjectResearchAvailability` | 1 | `/projects/[slug]`, `/research/resources` |
| `project-research-links.tsx` | `ProjectResearchLinks`, `ActiveProjectResearchLinks` | 2 | `/projects/[slug]`, `/research/resources` |
| `project-research-list.tsx` | `ProjectResearchList` | 2 | `/projects/[slug]`, `/research/resources` |
| `project-support-manager.tsx` | `ProjectSupportManager` | 1 | `/projects/[slug]` |
| `project-support-settings.tsx` | `ProjectSupportSettings` | 1 | `/projects/[slug]` |
| `public-breadcrumbs.tsx` | `PublicBreadcrumbs` | 4 | `/browse/[[...path]]`, `/guides/[slug]`, `/read/[book]/[chapter]`, `/read/[book]/[chapter]/[verse]` |
| `public-identity-header.tsx` | `PublicIdentityHeader`, `PublicEditLink` | 2 | `/people/[handle]`, `/published-projects/[publicId]` |
| `public-original-source.tsx` | `useOriginalSource`, `OriginalSourceScope`, `originalDefaultTitle`, `OriginalSourceSelector`, `OriginalSourceLabel`, `OriginalSourceVerse` | 2 | every page |
| `public-research-list.tsx` | `PublicResearchList` | 1 | `/published-projects/[publicId]` |
| `public-share-button.tsx` | `PublicShareButton` | 2 | `/people/[handle]`, `/published-projects/[publicId]` |
| `public-translation-choice.tsx` | `usePublicTranslation`, `PublicVerseTranslation`, `PublicTranslationSelector` | 3 | every page |
| `public-verse-link.tsx` | `PublicVerseLink` | 6 | `/read/[book]/[chapter]`, `/read/[book]/[chapter]/[verse]`, `/research/passages` and 3 more |
| `public-work-list.tsx` | `PublicWorkList` | 1 | `/published-projects/[publicId]` |
| `public-work-reading.tsx` | `WorkReading` | 4 | `/projects/[slug]/link-share/[kind]/[sourceId]`, `/projects/[slug]/publication/[kind]/[sourceId]`, `/published-works/[publicId]`, `/shared-works/[publicId]` |
| `public-work-selector.tsx` | `PublicWorkSelector` | 1 | `/published-works/[publicId]` |
| `public-writing-cta.tsx` | `PublicWritingCTA` | 3 | `/published-works/[publicId]`, `/read/[book]/[chapter]/[verse]`, `/shared-works/[publicId]` |
| `published-work-share.tsx` | `PublishedWorkShareDialog`, `PublishedWorkShareButton` | 6 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/projects/[slug]/link-share/[kind]/[sourceId]` and 5 more |
| `question-list.tsx` | `QuestionList` | 2 | `/for/authors`, `/for/readers`, `/for/translators`, `/guides/[slug]` |
| `quran-section-reader.tsx` | `QuranSourceLine`, `QuranAttribution`, `QuranAyahList` | 4 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/read/sections/[work]/[[...segments]]` and 2 more |
| `quran-surah-browser.tsx` | `QuranSurahBrowser` | 2 | every page |
| `reader-browser.tsx` | `browserChoice`, `ReaderBrowser` | 2 | every page |
| `reader-display-options.ts` | `chapterDisplayOptions`, `registerChapterDisplayOptions`, `useSectionDisplayOptions`, `registerSectionDisplayOptions` | 3 | every page |
| `reader-options.tsx` | `ReaderHeaderOptions`, `ReaderPaneOptions` | 2 | every page |
| `reader-prefs-account-sync.tsx` | `ReaderPrefsAccountSync` | 1 | every page |
| `reader-prefs-sync.tsx` | `ReaderPrefsSync` | 1 | every page |
| `reader-project-base-actions.ts` | `getReaderProjectBase`, `chooseReaderProjectBase` | 1 | every page |
| `reader-project-base.tsx` | `ReaderProjectBaseSelector` | 1 | every page |
| `reader-skeleton.tsx` | `ReaderSkeleton` | 6 | every page |
| `redirect-error.tsx` | `RedirectError` | 3 | `/projects/[slug]`, `/projects/new`, `/settings` |
| `reference-search.tsx` | `ReferenceSearch` | 1 | every page |
| `referral-reminder.tsx` | `ReferralReminder` | 2 | `/`, `/pricing`, `/projects`, `/settings` |
| `remember-project.tsx` | `RememberProject` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/sections/[work]/[[...segments]]` |
| `reply-sections.tsx` | `ReplySections`, `ResolvedPill`, `unresolveConfirmation`, `ReplyContext`, `revealReply` | 4 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `reply-slot.tsx` | `ReplyFormHome`, `ReplySlot` | 3 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
| `research-publication-view.tsx` | `ResearchPublicationView` | 2 | `/projects/[slug]/research-publication/[kind]/[id]`, `/published-research/[publicId]` |
| `retry-button.tsx` | `RetryButton` | 2 | every page |
| `review-count-badge.tsx` | `ReviewCountBadge` | 2 | every page |
| `route-feedback.tsx` | `RouteFeedbackProvider`, `useRouteFeedback` | 5 | every page |
| `route-skeleton.tsx` | `measureSkeletonPlace`, `RouteSkeleton` | 1 | every page |
| `sample-spread.tsx` | `SampleSpread` | 2 | `/for/authors`, `/for/readers`, `/for/translators`, `/guides/[slug]` |
| `save-select.tsx` | `SaveSelect` | 2 | `/projects/[slug]` |
| `screen-tip.tsx` | `ScreenTip` | 3 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/maps` and 2 more |
| `scripture-search-dialog.tsx` | `ScriptureSearchDialog` | 1 | every page |
| `search-field.tsx` | `searchPillClass`, `SearchField` | 22 | every page |
| `section-display-registration.tsx` | `SectionDisplayRegistration` | 2 | `/projects/[slug]/sections/[work]/[[...segments]]`, `/read/sections/[work]/[[...segments]]` |
| `section-export-button.tsx` | `SectionExportButton` | 2 | `/projects/[slug]/export`, `/projects/[slug]/sections/[work]/[[...segments]]` |
| `segment-class.ts` | `segmentTrackClass`, `segmentClass`, `segmentStackedClass` | 18 | every page |
| `segmented.tsx` | `Segmented` | 3 | every page |
| `select-menu.tsx` | `SelectMenu`, `FormSelectMenu` | 42 | every page |
| `semantic-icons.ts` | `semanticIcons`, `projectDestinationIcons` | 23 | every page |
| `site-footer.tsx` | `SiteFooter` | 1 | every page |
| `site-header-frame.tsx` | `SiteHeaderFrame` | 1 | every page |
| `site-header-placeholder.tsx` | `SiteHeaderPlaceholder` | 1 | every page |
| `site-header-size.tsx` | `SiteHeaderSize` | 1 | every page |
| `site-header.tsx` | `SiteHeader` | 1 | every page |
| `skeleton.tsx` | `Skeleton` | 81 | every page |
| `skip-to-main.tsx` | `SkipToMain` | 1 | every page |
| `social-auth-options.tsx` | `SocialAuthOptions` | 2 | `/login`, `/register` |
| `status-line.tsx` | `StatusLine` | 32 | every page |
| `status-notice.tsx` | `StatusNotice` | 113 | every page |
| `sticky-chapter-header.tsx` | `StickyChapterHeader` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `studio-project-title.tsx` | `StudioProjectTitle`, `StudioProjectSwitcher` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]`, `/research/panels` |
| `switch.tsx` | `SwitchTrack`, `Switch` | 15 | every page |
| `use-carousel-edges.ts` | `useCarouselEdges` | 1 | every page |
| `use-focus-landing.ts` | `useFocusLanding` | 2 | `/projects/[slug]/maps`, `/projects/[slug]/timelines` |
| `use-interlinear.ts` | `useInterlinear`, `setInterlinear` | 2 | every page |
| `use-overlay-scroll.ts` | `bindOverlayScroll`, `useOverlayScroll` | 6 | every page |
| `use-reader-prefs.ts` | `useReaderPrefs` | 6 | every page |
| `word-study-tabs.tsx` | `WordStudyTabs` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `word-study.tsx` | `WordStudy`, `OriginalWords` | 1 | `/projects/[slug]/commentary/[book]/[chapter]`, `/read/[book]/[chapter]` |
| `workspace-footer.tsx` | `WorkspaceFooter` | 1 | every page |
| `workspace-project-context.tsx` | `readWorkspaceStorage`, `writeWorkspaceStorage`, `subscribeWorkspaceStorage`, `emptyWorkspaceStorage`, `useWorkspaceProject`, `ProjectContextControl`, `WorkspaceProjectHeader` | 6 | every page |
| `world-map.tsx` | `useWorldViewport`, `WorldMapSvg` | 5 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/maps`, `/read/[book]/[chapter]` and 4 more |
| `writing-scope-notice.tsx` | `writingScopeCopy`, `WritingScopeNotice` | 6 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/projects/[slug]/export` and 2 more |
| `writing-word-count.tsx` | `WritingWordCount` | 2 | `/projects/[slug]/commentary/[book]/[chapter]`, `/projects/[slug]/commentary/[book]/[chapter]/introductions/[article]`, `/read/[book]/[chapter]`, `/research/panels` |
