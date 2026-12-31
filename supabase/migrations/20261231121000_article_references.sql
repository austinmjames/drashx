-- Claude: AUS-334 (#285). Articles can refer to other articles, as commentary already does. The words shown count as article text,
-- so the text check, find and replace, publishing and copying to another project all read the same sentence.
-- Only what a stored document may contain changes; grants, triggers and existing articles stay as they are.
-- Follows 20261231100000_article_tables.sql, whose table rules it keeps word for word.
begin;
create or replace function private.article_doc_text(p_node jsonb,p_parent text,p_depth integer) returns text
language plpgsql immutable set search_path='' as $$
declare k text; children jsonb; result text; columns integer;
begin
 if jsonb_typeof(p_node) is distinct from 'object' or p_depth>10 then raise exception 'Invalid article document' using errcode='22023';end if;
 k:=p_node->>'type'; children:=p_node->'content';
 if not coalesce(case p_parent
  when '' then k='doc'
  when 'doc' then k in ('paragraph','heading','bulletList','orderedList','table')
  when 'orderedList' then k='listItem'
  when 'bulletList' then k='listItem'
  when 'listItem' then k in ('paragraph','orderedList','bulletList')
  when 'table' then k='tableRow'
  when 'tableRow' then k in ('tableHeader','tableCell')
  when 'tableHeader' then k='paragraph'
  when 'tableCell' then k='paragraph'
  else k in ('text','hardBreak','footnoteReference','articleReference')
 end,false) then raise exception 'Invalid article document' using errcode='22023';end if;
 if k in ('text','hardBreak','footnoteReference','articleReference') then
  if children is not null then raise exception 'Invalid article document' using errcode='22023';end if;
  if k='text' then
   if jsonb_typeof(p_node->'text') is distinct from 'string' or p_node->>'text'='' then raise exception 'Invalid article text' using errcode='22023';end if;
   return p_node->>'text';
  end if;
  if k='hardBreak' then return chr(10);end if;
  if k='articleReference' then
   if jsonb_typeof(p_node->'attrs'->'articleId') is distinct from 'number' or (case when (p_node->'attrs'->>'articleId') ~ '^[1-9][0-9]{0,15}$'
     then (p_node->'attrs'->>'articleId')::numeric>9007199254740991 else true end)
    or jsonb_typeof(p_node->'attrs'->'label') is distinct from 'string' or char_length(p_node->'attrs'->>'label')>200
    or private.article_text_trim(p_node->'attrs'->>'label') in ('') then raise exception 'Invalid article reference' using errcode='22023';end if;
   return p_node->'attrs'->>'label';
  end if;
  if jsonb_typeof(p_node->'attrs'->'body') is distinct from 'string' or char_length(private.article_text_trim(p_node->'attrs'->>'body')) not between 1 and 12000 then raise exception 'Invalid article footnote' using errcode='22023';end if;
  return '';
 end if;
 if children is null then children:='[]'::jsonb; end if;
 if jsonb_typeof(children)<>'array' or (k in ('bulletList','orderedList') and jsonb_array_length(children)=0)
  or (k='listItem' and (children->0->>'type') is distinct from 'paragraph') then raise exception 'Invalid article document' using errcode='22023';end if;
 if k in ('tableHeader','tableCell') then
  -- The editor, PDF and renderer support only unit cells. Reject raw REST writes
  -- that bypass app normalization and could inflate ProseMirror's table map.
  if jsonb_array_length(children)=0
   or (p_node->'attrs'->'colspan' is not null and p_node->'attrs'->'colspan'<>'1'::jsonb)
   or (p_node->'attrs'->'rowspan' is not null and p_node->'attrs'->'rowspan'<>'1'::jsonb)
   or (p_node->'attrs'->'colwidth' is not null and p_node->'attrs'->'colwidth'<>'null'::jsonb)
   then raise exception 'Invalid article table cell' using errcode='22023';end if;
 end if;
 if k='table' then
  -- Up to 50 rows of up to 8 cells, every row the same length: lib/article-table.ts.
  columns:=case when jsonb_typeof(children->0->'content')='array' then jsonb_array_length(children->0->'content') else 0 end;
  if jsonb_array_length(children) not between 1 and 50 or columns not between 1 and 8 or exists(
   select 1 from jsonb_array_elements(children) a(line)
   where case when jsonb_typeof(line->'content')='array' then jsonb_array_length(line->'content') else 0 end<>columns
  ) then raise exception 'Invalid article table' using errcode='22023';end if;
 end if;
 select coalesce(string_agg(private.article_doc_text(node,k,p_depth+1),case when k in ('paragraph','heading') then '' else chr(10) end order by ord),'')
 into result from jsonb_array_elements(children) with ordinality as a(node,ord);
 return result;
end $$;
revoke all on function private.article_doc_text(jsonb,text,integer) from public,anon,authenticated,service_role;
commit;
