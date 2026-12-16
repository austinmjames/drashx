#!/bin/sh
# One-time owner-approved exception: suppress the linked preview for this
# branch so staging cannot connect to production. Never skip production here.
if [ "${VERCEL_ENV:-}" != "production" ] &&
   [ "${VERCEL_GIT_COMMIT_REF:-}" = "release/v0.4-20261216" ]; then
  exit 0
fi
[ -z "$VERCEL_GIT_PREVIOUS_SHA" ] && exit 1
git diff --quiet "$VERCEL_GIT_PREVIOUS_SHA" HEAD -- . ':(exclude)docs' && exit 0
exit 1
