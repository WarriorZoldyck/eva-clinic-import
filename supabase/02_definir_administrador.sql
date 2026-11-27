-- Execute somente depois de criar a conta do Dr. Renato em Authentication > Users.
-- Troque o e-mail abaixo pelo e-mail real usado no cadastro.
update public.profiles p
set role='admin', status='active', is_owner=true, updated_at=now()
from auth.users u
where p.id=u.id and lower(u.email)=lower('COLOQUE_O_EMAIL_DO_DR_RENATO_AQUI');

-- Confirme que exatamente uma linha foi marcada como proprietária.
select p.full_name,u.email,p.role,p.status,p.is_owner
from public.profiles p join auth.users u on u.id=p.id
where p.is_owner=true;
