#!/bin/sh
# The named release branches are validated in an isolated environment. Their
# linked Vercel previews inherit the live database and must not be built.
# Production merges still use the regular change detection below.
if [ "${VERCEL_ENV:-}" != "production" ]; then
  case "${VERCEL_GIT_COMMIT_REF:-}" in
    release/avatar-referral-20261223|release/historical-corpora-20261223|release/project-community-research-20261223|release/project-support-20261223|release/urgent-combined-20261223|release/avatar-expanded-20261223|release/project-hotfix-20261223|release/profile-hotfix-20261223|release/frozen-core-20261223-am|release/rich-preview-20261222|release/qa-runner-20261222|release/frozen-a-20261222|release/v0.4-20261216|release/reader-hotfix-20261216|release/article-panel-taps-20261216|release/admin-confirm-verse-posts-20261216|release/late-reader-20261216|release/late-rss-20261217|release/late-access-20261217|release/homepage-20261217|release/weekly-rss-20261217|release/reader-workspace-20261217|release/mobile-commentary-polish-20261218|release/marketing-rss-authoring-20261219|release/articles-accessibility-support-20261219|release/pdf-preview-trace-20261219|release/writing-goals-20261219|release/nav-templates-20261219|release/project-estimate-20261219|release/commentary-actions-20261219|release/commentary-menu-20261219|release/home-tour-editor-20261219|release/footnotes-20261219|release/export-studio-20261219|release/book-layout-20261219|release/core-compact-20261219|release/project-sidebar-20261219|release/export-articles-rail-20261219|release/compact-back-links-20261219|release/project-nav-dedup-20261220|release/word-references-20261220|release/chapter-heading-controls-20261220|release/clean-search-and-ux-qa-20261220|release/chapter-prefetch-20261220|release/mobile-project-refresh-20261220|release/translation-footnotes-atomic-20261220|release/mobile-commentary-viewport-20261220|release/dormant-analytics-20261220|release/analytics-privacy-20261220) exit 0 ;;
  esac
fi
# The separate protected workflow correction must not release the product.
# Its exact prior production source is reachable as the merge's first parent.
# Any runtime/content change outside these QA-only paths builds normally.
qa_only_base=186205edc0bb777ed1a299f89035b2307d126cc5
if [ "${VERCEL_ENV:-}" = production ] && [ "${VERCEL_GIT_COMMIT_REF:-}" = main ] &&
  git cat-file -e "$qa_only_base^{commit}" 2>/dev/null &&
  git diff --quiet "$qa_only_base" HEAD -- . ':(exclude)scripts/verify-unattended-staging.mjs' ':(exclude)scripts/staging-qa-layout.mjs' ':(exclude)scripts/staging-dec29-qa.mjs' ':(exclude)scripts/staging-dec29-rest-qa.mjs' ':(exclude)scripts/staging-dec29-fixture.sql' ':(exclude)scripts/staging-dec29-cleanup.sql' ':(exclude).github/workflows/staging-qa.yml' ':(exclude)scripts/vercel-ignore.sh'; then
  exit 0
fi
[ -z "$VERCEL_GIT_PREVIOUS_SHA" ] && exit 1
git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- . ':(exclude)docs' && exit 0
exit 1
