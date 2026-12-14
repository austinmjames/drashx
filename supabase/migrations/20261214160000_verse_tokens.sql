-- One row per word of a verse, in reader order.
-- The popover reads this table. Morphology is decoded by the loader, not the browser.
-- Readable by anyone, like verses. Writes are the service role only.

create table public.verse_tokens (
  id bigint generated always as identity primary key,
  verse_id bigint not null references public.verses (id) on delete cascade,
  position integer not null,
  surface text not null,
  lemma text,
  root text,
  prefixes text,
  suffixes text,
  part_of_speech text,
  gender text,
  number text,
  person text,
  tense_or_stem text,
  gloss text,
  lexicon_id text,
  morph_code text,
  constraint verse_tokens_position_check check (position >= 0),
  constraint verse_tokens_surface_check check (char_length(surface) > 0),
  constraint verse_tokens_lemma_check check (lemma is null or char_length(lemma) > 0),
  constraint verse_tokens_root_check check (root is null or char_length(root) > 0),
  constraint verse_tokens_prefixes_check check (prefixes is null or char_length(prefixes) > 0),
  constraint verse_tokens_suffixes_check check (suffixes is null or char_length(suffixes) > 0),
  constraint verse_tokens_part_of_speech_check check (
    part_of_speech is null or char_length(part_of_speech) > 0
  ),
  constraint verse_tokens_gender_check check (gender is null or char_length(gender) > 0),
  constraint verse_tokens_number_check check (number is null or char_length(number) > 0),
  constraint verse_tokens_person_check check (person is null or char_length(person) > 0),
  constraint verse_tokens_tense_or_stem_check check (
    tense_or_stem is null or char_length(tense_or_stem) > 0
  ),
  constraint verse_tokens_gloss_check check (gloss is null or char_length(gloss) > 0),
  constraint verse_tokens_lexicon_id_check check (lexicon_id is null or char_length(lexicon_id) > 0),
  constraint verse_tokens_morph_code_check check (morph_code is null or char_length(morph_code) > 0)
);

create unique index verse_tokens_verse_id_position_idx
  on public.verse_tokens (verse_id, position);

revoke all on table public.verse_tokens from public, anon, authenticated;
grant select on table public.verse_tokens to anon, authenticated;
grant all on table public.verse_tokens to service_role;

revoke all on sequence public.verse_tokens_id_seq from public, anon, authenticated;
grant usage, select on sequence public.verse_tokens_id_seq to service_role;

alter table public.verse_tokens enable row level security;
alter table public.verse_tokens force row level security;

create policy verse_tokens_select on public.verse_tokens
  for select to anon, authenticated
  using (true);
