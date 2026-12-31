-- Synthetic notes as they were before 20261231060000. notebook_containers_after.sql checks and removes them.
insert into auth.users(id) values('30000000-0000-4000-8000-000000000001'),('30000000-0000-4000-8000-000000000002');
insert into private.research_notebook_notes(user_id,id,notebook,title,reference,body,revision,updated_at) values
 ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000011','General','One','Job 1:1','First',1,'2026-12-29 10:00Z'),
 ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000012','General','Two','Graetz, volume 6','Second',4,'2026-12-30 10:00Z'),
 ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000013','general','Three','','Third',1,'2026-12-30 11:00Z'),
 ('30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000014','My notes','Four','','Fourth',1,'2026-12-30 12:00Z'),
 ('30000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000011','General','Other account','Gen 1:1','Fifth',1,'2026-12-30 13:00Z');
create table private.notebook_containers_was as select * from private.research_notebook_notes;
