#!/bin/sh
# The named release branches are validated in an isolated environment. Their
# linked Vercel previews inherit the live database and must not be built.
# Production merges still use the regular change detection below.
if [ "${VERCEL_ENV:-}" != "production" ]; then
  case "${VERCEL_GIT_COMMIT_REF:-}" in
    release/avatar-referral-20261223|release/historical-corpora-20261223|release/project-community-research-20261223|release/project-support-20261223|release/urgent-combined-20261223|release/avatar-expanded-20261223|release/project-hotfix-20261223|release/profile-hotfix-20261223|release/frozen-core-20261223-am|release/rich-preview-20261222|release/qa-runner-20261222|release/frozen-a-20261222|release/v0.4-20261216|release/reader-hotfix-20261216|release/article-panel-taps-20261216|release/admin-confirm-verse-posts-20261216|release/late-reader-20261216|release/late-rss-20261217|release/late-access-20261217|release/homepage-20261217|release/weekly-rss-20261217|release/reader-workspace-20261217|release/mobile-commentary-polish-20261218|release/marketing-rss-authoring-20261219|release/articles-accessibility-support-20261219|release/pdf-preview-trace-20261219|release/writing-goals-20261219|release/nav-templates-20261219|release/project-estimate-20261219|release/commentary-actions-20261219|release/commentary-menu-20261219|release/home-tour-editor-20261219|release/footnotes-20261219|release/export-studio-20261219|release/book-layout-20261219|release/core-compact-20261219|release/project-sidebar-20261219|release/export-articles-rail-20261219|release/compact-back-links-20261219|release/project-nav-dedup-20261220|release/word-references-20261220|release/chapter-heading-controls-20261220|release/clean-search-and-ux-qa-20261220|release/chapter-prefetch-20261220|release/mobile-project-refresh-20261220|release/translation-footnotes-atomic-20261220|release/mobile-commentary-viewport-20261220|release/dormant-analytics-20261220|release/analytics-privacy-20261220) exit 0 ;;
  esac
fi
# Compare against Vercel's last successful deployment of this project/branch,
# not HEAD^ (which could be an ignored or failed build). When the previous
# commit is unavailable in the shallow checkout, build rather than guess.
previous=${VERCEL_GIT_PREVIOUS_SHA:-}
[ -n "$previous" ] || exit 1
case "$previous" in
  *[!0-9a-fA-F]*) exit 1 ;;
esac
[ "${#previous}" -eq 40 ] || exit 1
git cat-file -e "$previous^{commit}" 2>/dev/null || exit 1
git merge-base --is-ancestor "$previous" HEAD || exit 1
# New protected-preview builds must run for the exact requested candidate,
# even if the previous staging build used the same source tree.
[ "${VERCEL_ENV:-}" = production ] || exit 1
[ "${VERCEL_GIT_COMMIT_REF:-}" = main ] || exit 1
# These exact scripts are CI-only and not used by the application or build.
# Do not ignore the whole scripts tree: catalog.ts is imported at runtime.
# Never ignore package.json, migrations, data, public assets, build config,
# release-security.yml, or the ignored-build command itself.
git diff --quiet "$previous" HEAD -- . \
  ':(exclude)docs' \
  ':(exclude)scripts/verify-unattended-staging.mjs' \
  ':(exclude)scripts/staging-qa-layout.mjs' \
  ':(exclude)scripts/staging-dec29-qa.mjs' \
  ':(exclude)scripts/staging-dec29-rest-qa.mjs' \
  ':(exclude)scripts/staging-dec29-fixture.sql' \
  ':(exclude)scripts/staging-dec29-cleanup.sql' \
  ':(exclude).github/workflows/staging-qa.yml' && exit 0
exit 1
