#!/bin/sh
# Linked previews inherit the live database. Validate release/* separately
# on isolated staging. Vercel treats exit 0 as skip and exit 1 as build.
if [ "${VERCEL_ENV:-}" != "production" ]; then
  case "${VERCEL_GIT_COMMIT_REF:-}" in
    release/*) exit 0 ;;
  esac
fi
[ -z "$VERCEL_GIT_PREVIOUS_SHA" ] && exit 1
git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- . ':(exclude)docs' && exit 0
exit 1
