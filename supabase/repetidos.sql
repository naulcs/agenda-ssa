-- Agenda SSA: trava contra eventos repetidos.
-- Rode depois do schema.sql: SQL Editor > New query > colar tudo > Run.
--
-- Recusa um evento ou sugestão nova com o mesmo nome (sem contar acentos, maiúsculas e
-- pontuação), nas mesmas datas e no mesmo local (ou sem local) de um evento já publicado.
-- Também recusa uma sugestão igual a outra que ainda espera moderação.
-- Nomes parecidos não são travados aqui: o site avisa e você decide.
-- Para desligar:
--   drop trigger barrar_repetido on public.eventos;
--   drop trigger barrar_repetido on public.sugestoes;

create schema if not exists interno;
revoke all on schema interno from public;

-- Mesma regra do site (textKey em agenda-core.js).
create or replace function interno.chave(t text)
returns text
language sql immutable set search_path = ''
as $$
  select trim(regexp_replace(
    replace(translate(lower(coalesce(t, '')), 'áàâãäåéèêëíìîïóòôõöúùûüçñý', 'aaaaaaeeeeiiiiooooouuuucny'), 'y', 'i'),
    '[^a-z0-9]+', ' ', 'g'));
$$;

create or replace function interno.barrar_repetido()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  achado record;
begin
  select e.titulo, e.data into achado
  from public.eventos e
  where e.data <= coalesce(new.data_fim, new.data)
    and coalesce(e.data_fim, e.data) >= new.data
    and interno.chave(e.titulo) = interno.chave(new.titulo)
    and (interno.chave(new.local) = '' or interno.chave(e.local) = '' or interno.chave(e.local) = interno.chave(new.local))
  limit 1;
  if found then
    raise exception 'evento_repetido: % em %', achado.titulo, to_char(achado.data, 'DD/MM/YYYY');
  end if;

  if tg_table_name = 'sugestoes' then
    perform 1
    from public.sugestoes s
    where s.status = 'pendente'
      and s.data <= coalesce(new.data_fim, new.data)
      and coalesce(s.data_fim, s.data) >= new.data
      and interno.chave(s.titulo) = interno.chave(new.titulo)
      and (interno.chave(new.local) = '' or interno.chave(s.local) = '' or interno.chave(s.local) = interno.chave(new.local));
    if found then
      raise exception 'evento_repetido: já sugerido';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists barrar_repetido on public.eventos;
create trigger barrar_repetido
  before insert on public.eventos
  for each row execute function interno.barrar_repetido();

drop trigger if exists barrar_repetido on public.sugestoes;
create trigger barrar_repetido
  before insert on public.sugestoes
  for each row execute function interno.barrar_repetido();
