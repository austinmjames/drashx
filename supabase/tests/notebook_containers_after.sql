do $$begin
 if (select count(*) from private.research_notebooks)<>3 then raise exception 'expected General and general for one account, General for the other';end if;
 if (select count(*) from private.notebook_containers_was w join private.research_notebook_notes n using(user_id,id,title,reference,body,revision,updated_at)
   left join private.research_notebooks b on b.user_id=n.user_id and b.id=n.notebook_id where w.notebook=coalesce(b.title,'My notes') and n.source='')<>5 then raise exception 'a note changed or lost its notebook';end if;
end $$;
drop table private.notebook_containers_was;
delete from auth.users where id in('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002');
do $$begin if exists(select 1 from private.research_notebooks) or exists(select 1 from private.research_notebook_notes) then raise exception 'fixture left behind';end if;end $$;
