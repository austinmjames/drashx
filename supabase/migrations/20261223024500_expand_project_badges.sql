-- #415: only allowlisted shapes and palettes, preserving existing badge values.
begin;
alter table public.project_badges
  drop constraint project_badges_shape_check,
  drop constraint project_badges_fill_check,
  drop constraint project_badges_symbol_check,
  drop constraint project_badges_ink_check,
  drop constraint project_badge_single_letter;
alter table public.project_badges add constraint project_badges_shape_check check (shape in ('folder','book','paper','shield','circle','square','diamond','hexagon','triangle','pentagon','scroll','arch','tag'));
alter table public.project_badges add constraint project_badges_fill_check check (fill in ('none','blue','violet','teal','gold','slate','white','black','peach','rose','mint','sky','lavender','butter','coral','sand','pink','red','orange','green','cyan','purple','neon-yellow','neon-green','neon-pink','neon-cyan'));
alter table public.project_badges add constraint project_badges_symbol_check check (symbol in ('none','leaf','flame','scales','star','sparkle','letter','book','scroll','pen','cross','menorah','heart','sun','moon','globe','anchor'));
alter table public.project_badges add constraint project_badges_ink_check check (ink in ('navy','plum','forest','umber','charcoal','black','white','red','blue','teal','purple','orange','pink','cyan','green','slate','gray','pastel-pink','pastel-blue','pastel-mint','pastel-yellow','neon-pink','neon-green','neon-yellow','neon-cyan'));
-- PostgreSQL does not implement Unicode extended-grapheme segmentation.
-- Bound storage, reject controls and bidi/markup, and reject ordinary multi-base
-- text. The server action and every renderer enforce Intl.Segmenter exactly.
alter table public.project_badges add constraint project_badge_single_letter check (
 (symbol <> 'letter' and letter is null) or (
  symbol = 'letter' and letter is not null and char_length(letter) between 1 and 16
  and letter !~ U&'[[:space:][:cntrl:]<>\061C\200B\200E\200F\202A-\202E\2060-\206F\FEFF]'
  and (
    char_length(letter)=1
    or letter ~ U&'^.[\0300-\036F\0483-\0489\0591-\05BD\05BF-\05C7\0610-\061A\064B-\065F\0670\06D6-\06ED\0900-\0903\093A-\094F\0951-\0957\0962-\0963\1AB0-\1AFF\1DC0-\1DFF\20D0-\20FF\FE00-\FE0F\FE20-\FE2F\+01F3FB-\+01F3FF]+$'
    or letter ~ U&'^[\+01F1E6-\+01F1FF]{2}$'
    or letter ~ U&'^[\+01F000-\+01FAFF\2600-\27BF\FE0F\+01F3FB-\+01F3FF]+(\200D[\+01F000-\+01FAFF\2600-\27BF\FE0F\+01F3FB-\+01F3FF]+)+$'
  )
 )
);
commit;
