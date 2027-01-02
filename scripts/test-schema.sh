#!/usr/bin/env bash
# Applies the core migration to a throwaway local database and runs the RLS smoke test.
# Requires PostgreSQL 16 with a "main" cluster (the package default on Debian/Ubuntu).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB="drashx_schema_test"

if command -v pg_ctlcluster >/dev/null 2>&1; then
  # start exits non-zero when the cluster is already up; that is not a failure.
  sudo pg_ctlcluster 16 main start >/dev/null 2>&1 || true
fi

PSQL=(psql -v ON_ERROR_STOP=1)
if ! psql -d postgres -c "select 1" >/dev/null 2>&1; then
  PSQL=(sudo -u postgres psql -v ON_ERROR_STOP=1)
fi

"${PSQL[@]}" -d postgres -c "drop database if exists ${DB};"
# Roles outlive the database, so a second local run would stop where the migration creates these.
"${PSQL[@]}" -d postgres -c "drop role if exists drashx_metrics_budget_owner, drashx_metrics_reserver;"
"${PSQL[@]}" -d postgres -c "create database ${DB};"
# Open trusted SQL files as the runner before sudo changes the effective user.
# psql keeps ON_ERROR_STOP and executes every fixture in the disposable DB.
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/auth_stub.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do
  # AUS-300: notes written before notebooks had a table must all come through the change.
  case "$migration" in *_notebook_containers.sql) "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/notebook_containers_before.sql" ;; *_article_end_placement.sql) "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/article_end_placement_before.sql" ;; esac
  # Reproduce the exact hosted default grants before testing the additive repair.
  case "$migration" in *_reader_text_ranking_grant_hardening.sql) "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/reader_text_ranking_grants_before.sql" ;; esac
  "${PSQL[@]}" -d "$DB" -f - < "$migration"
  case "$migration" in *_notebook_containers.sql) "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/notebook_containers_after.sql" ;; *_article_end_placement.sql) "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/article_end_placement_after.sql" ;; esac
done
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_book_translation_availability.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/rls_smoke.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_english.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/commentary_rls.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/chapter_intro_articles.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/article_title_visibility.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_profile_drafts.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/unified_introduction_scopes.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_progress.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/typed_reader_search.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_commentary_search.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_entry_tags.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_verse_numbering.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_access.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_translation_base.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_translation_base_with_roles.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_progress_article_coverage.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/studio_insert_commentary.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/revoke_collaborator_access.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/direct_project_delete_guard.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/reader_word_reference_page.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/personal_review_queue.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/my_notifications.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_attention_counts.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/reader_commentary_receipts.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/personal_reading_marks.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/followed_status_notifications.sql"
bash "$ROOT/scripts/test-followed-status-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_article_relocation.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_badges.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_icon_builder.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/identity_cards.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_word_contributions.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/individual_link_only_shares.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_work_share_cards.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/related_public_works.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/article_character_limits.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/section_language_availability.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/catalog_library_acl.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_project_details.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_research_publication.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/security_definer_grants.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/translation_draft_checked_save.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/named_project_translation_editions.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/named_translation_metadata.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/collection_translation_editing.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/manuscript_find_replace.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/effective_manuscript_replace.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/find_replace_asv_source.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_support_links.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_timelines.sql"
bash "$ROOT/scripts/test-timeline-event-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_maps.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_tools.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/commentary_suggestions.sql"
bash "$ROOT/scripts/test-commentary-suggestion-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/article_suggestions.sql"
bash "$ROOT/scripts/test-article-suggestion-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/translation_suggestions.sql"
bash "$ROOT/scripts/test-translation-suggestion-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/word_search.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_previews.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/member_cleanup.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/leave_project.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/direct_messages.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/message_report_admin.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/site_admin_overview.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/pro_waitlist.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_milestone_preferences.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/research_notebooks.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/guest_reader_import.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/work_import.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/start_from_translation.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_import_pro.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_import_replace.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/translation_matches.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_work_likes.sql"
bash "$ROOT/scripts/test-work-likes-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/reader_text_rankings.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/article_end_placement.sql"
# The WEB verse-order migration, run twice over the real wording, then once over wording it does not know.
ANCHORS="$ROOT/supabase/migrations/20270101031800_web_verses_beside_their_greek.sql"
cat "$ROOT/supabase/tests/web_greek_anchors_setup.sql" "$ANCHORS" "$ANCHORS" "$ROOT/supabase/tests/web_greek_anchors.sql" | "${PSQL[@]}" -d "$DB" -f -
if { cat "$ROOT/supabase/tests/web_greek_anchors_setup.sql"; echo "update public.verse_translations set body='Other wording' where verse_id=(select id from public.verses where osis_id='Phil.1.16');"; cat "$ANCHORS"; } | "${PSQL[@]}" -d "$DB" -f - >/dev/null 2>&1; then echo "The WEB verse-order migration accepted wording it does not know."; exit 1; fi
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/word_reference_books.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/feature_use_counts.sql"
bash "$ROOT/scripts/test-feature-use-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/profile_invite_projects.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/free_pdf_exports.sql"
bash "$ROOT/scripts/test-pdf-export-concurrency.sh"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_languages.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/back_translations.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_public_scope.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_translation_families.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/avatar_fit_variants.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/avatar_accessory_slots.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/registration_custom_avatar.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_profile_discovery.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/avatar_studio_options.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/avatar_redesign.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/avatar_looks.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_icons.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_project_icons.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/one_name.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/public_headers.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/analytics_choices.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/profile_badges.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/profile_publish_prompt.sql"
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/tests/project_backup.sql"
# Last, because it changes the current policy: the owner-run publishing step, then a second run that must refuse.
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/publish/2026-12-24.1-privacy.sql"
if "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/publish/2026-12-24.1-privacy.sql" >/dev/null 2>&1; then echo "The privacy policy was published twice."; exit 1; fi
"${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/publish/2026-12-26.1-privacy.sql"
if "${PSQL[@]}" -d "$DB" -f - < "$ROOT/supabase/publish/2026-12-26.1-privacy.sql" >/dev/null 2>&1; then echo "The privacy policy was published twice."; exit 1; fi
echo "Schema and RLS smoke test passed."
