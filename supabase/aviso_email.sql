-- Agenda SSA: aviso por e-mail quando chega uma sugestão nova.
-- Rode depois do schema.sql: SQL Editor > New query > colar tudo > Run.
--
-- Antes, guarde a chave do Resend no cofre do Supabase, numa consulta separada
-- (nunca coloque a chave neste arquivo, que é público):
--   select vault.create_secret('COLE_A_CHAVE_AQUI', 'resend_api_key');
--
-- O aviso vai para os e-mails da tabela admins. Sem domínio próprio, o Resend só
-- entrega no e-mail da conta do Resend: use o mesmo e-mail nos dois lugares.
-- Se o envio falhar, a sugestão é gravada do mesmo jeito.
-- Para desligar: drop trigger avisar_nova_sugestao on public.sugestoes;

create extension if not exists pg_net with schema extensions;

-- Funções internas: fora do schema public, o site não consegue chamá-las.
create schema if not exists interno;
revoke all on schema interno from public;

create or replace function interno.html(t text)
returns text
language sql immutable set search_path = ''
as $$
  select replace(replace(replace(replace(t, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;

create or replace function interno.avisar_nova_sugestao()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  chave text;
  destinos text[];
  corpo text;
begin
  select decrypted_secret into chave from vault.decrypted_secrets where name = 'resend_api_key' limit 1;
  select array_agg(email) into destinos from public.admins;
  if chave is null or destinos is null then
    return new;
  end if;

  -- trava contra robôs: no máximo 20 avisos por hora e 90 por dia (o Resend grátis manda 100 por dia)
  if (select count(*) from public.sugestoes where criado_em > now() - interval '1 hour') > 20
     or (select count(*) from public.sugestoes where criado_em > now() - interval '1 day') > 90 then
    return new;
  end if;

  corpo := '<p style="font-size:18px"><b>' || interno.html(new.titulo) || '</b></p>'
    || '<p>' || to_char(new.data, 'DD/MM/YYYY')
    || coalesce(' às ' || interno.html(nullif(new.hora, '')), '')
    || '<br>' || interno.html(concat_ws(', ', nullif(new.local, ''), nullif(new.bairro, ''))) || '</p>'
    || coalesce('<p>Contato: ' || interno.html(nullif(new.contato, '')) || '</p>', '')
    || '<p><a href="https://naulcs.github.io/agenda-ssa/#admin">Abrir a moderação</a></p>';

  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || chave, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'Agenda SSA <onboarding@resend.dev>',
      'to', to_jsonb(destinos),
      'subject', 'Nova sugestão: ' || regexp_replace(left(new.titulo, 120), '\s+', ' ', 'g'),
      'html', corpo
    )
  );
  return new;
exception when others then
  raise warning 'Aviso de sugestão não enviado: %', sqlerrm;
  return new;
end;
$$;

drop trigger if exists avisar_nova_sugestao on public.sugestoes;
create trigger avisar_nova_sugestao
  after insert on public.sugestoes
  for each row execute function interno.avisar_nova_sugestao();
