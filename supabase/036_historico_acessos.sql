-- ═══════════════════════════════════════════════════════════════════
-- Nexla Academy — histórico de acessos da conta (rodar depois do 035). Pode rodar de novo sem erro.
--
-- Cada vez que alguém entra na conta, fica registrado: aparelho (ex.: "Chrome · Windows"),
-- local aproximado (cidade/estado, pela internet), endereço IP e data/hora.
-- O aluno vê os últimos acessos em Meu perfil para saber se foi ele mesmo.
--
--   • Guarda só os 20 acessos mais recentes de cada conta (os mais antigos são apagados sozinhos).
--   • Ninguém lê a tabela direto: só a função academy_meus_acessos, que devolve apenas os da própria conta.
--   • Excluir a conta (ou os dados da Academy) apaga o histórico junto.
-- ═══════════════════════════════════════════════════════════════════

create table if not exists public.academy_acessos (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  dispositivo text,                              -- identificador do navegador (nunca é mostrado)
  descricao   text,                              -- ex.: "Chrome · Windows"
  local       text,                              -- ex.: "Porto Velho, RO" (aproximado)
  ip          text,
  criado_em   timestamptz not null default now()
);
create index if not exists academy_acessos_user_idx on public.academy_acessos (user_id, criado_em desc);
alter table public.academy_acessos enable row level security;
-- Sem políticas: só as funções abaixo (security definer) leem e gravam.

-- Endereço IP de quem fez a chamada (o primeiro do x-forwarded-for)
create or replace function public.academy_ip_atual()
returns text language sql stable as $$
  select nullif(left(btrim(split_part(coalesce(
    (coalesce(current_setting('request.headers', true), '{}')::json->>'x-forwarded-for'),
    (coalesce(current_setting('request.headers', true), '{}')::json->>'x-real-ip'), ''), ',', 1)), 45), '');
$$;

-- Este dispositivo passa a ser o da conta (chamado logo após o login) e o acesso entra no histórico.
-- Troca a versão do 017 (que só tinha p_descricao).
drop function if exists public.academy_assumir_sessao(text);
create or replace function public.academy_assumir_sessao(p_descricao text default null, p_local text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_disp text := public.academy_dispositivo_atual();
begin
  if auth.uid() is null then raise exception 'Não logado'; end if;
  if v_disp is null or length(v_disp) > 80 then raise exception 'Dispositivo inválido'; end if;
  insert into academy_sessoes (user_id, dispositivo, descricao, atualizado_em)
  values (auth.uid(), v_disp, left(p_descricao, 120), now())
  on conflict (user_id) do update set dispositivo = excluded.dispositivo, descricao = excluded.descricao, atualizado_em = now();

  -- Histórico: um problema aqui nunca impede o login
  begin
    insert into academy_acessos (user_id, dispositivo, descricao, local, ip)
    values (auth.uid(), v_disp, left(p_descricao, 120), nullif(left(btrim(p_local), 80), ''), public.academy_ip_atual());
    delete from academy_acessos
    where user_id = auth.uid()
      and id not in (select id from academy_acessos where user_id = auth.uid() order by criado_em desc limit 20);
  exception when others then null;
  end;
end $$;

-- Últimos acessos da própria conta. "este_aparelho" diz se foi o navegador que está perguntando
-- (o identificador em si não sai do banco).
create or replace function public.academy_meus_acessos()
returns table (id bigint, descricao text, local text, ip text, criado_em timestamptz, este_aparelho boolean)
language sql stable security definer set search_path = public as $$
  select a.id, a.descricao, a.local, a.ip, a.criado_em,
         coalesce(a.dispositivo = public.academy_dispositivo_atual(), false)
  from academy_acessos a
  where a.user_id = auth.uid()
  order by a.criado_em desc
  limit 20;
$$;

-- Excluir os dados da Academy de uma pessoa (perfil) leva o histórico junto,
-- mesmo quando o login continua por ser usado pelo outro sistema.
create or replace function public.academy_apagar_acessos_do_perfil()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from academy_acessos where user_id = old.id;
  return old;
end $$;
drop trigger if exists academy_profiles_apagar_acessos on public.academy_profiles;
create trigger academy_profiles_apagar_acessos after delete on public.academy_profiles
  for each row execute function public.academy_apagar_acessos_do_perfil();

revoke execute on function public.academy_assumir_sessao(text, text) from public, anon;
revoke execute on function public.academy_meus_acessos()            from public, anon;
grant  execute on function public.academy_assumir_sessao(text, text) to authenticated;
grant  execute on function public.academy_meus_acessos()            to authenticated;
