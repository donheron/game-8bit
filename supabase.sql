-- Banco do ranking geral. Cole tudo no SQL Editor do Supabase e clique em Run.
-- Pode rodar de novo sem perder os dados.

create table if not exists public.partidas (
  id        uuid primary key,
  jogador   uuid not null,
  nome      text not null check (char_length(nome) between 1 and 12),
  fases     smallint not null,
  tempo     numeric(8,2) not null,
  moedas    smallint not null,
  criada    timestamptz not null default now(),
  mudou     timestamptz not null default now()
);
create index if not exists partidas_jogador on public.partidas (jogador);

-- Ninguém lê nem grava direto na tabela: o site só usa as duas funções abaixo.
alter table public.partidas enable row level security;
revoke all on public.partidas from anon, authenticated;

-- Grava o avanço de uma partida, recusando resultados impossíveis.
create or replace function public.registrar_partida(
  p_id uuid, p_jogador uuid, p_nome text, p_fases int, p_tempo numeric, p_moedas int
) returns boolean   -- false = veio cedo demais, tente de novo em alguns segundos
language plpgsql security definer set search_path = '' as $$
declare
  v_nome text := left(btrim(regexp_replace(coalesce(p_nome,''), '[[:cntrl:]]', '', 'g')), 12);
  -- moedas que existem até o fim de cada fase
  v_max int[] := array[9,18,31,45,56,61,67,77,85,93,97,102,107,111,116,130,143,157,169,169];
begin
  if p_id is null or p_jogador is null or v_nome = ''
     or p_fases is null or p_fases not between 1 and array_length(v_max, 1)
     or p_tempo is null or p_tempo not between 6 * p_fases and 99999   -- atravessar uma fase leva mais de 6 s
     or p_moedas is null or p_moedas not between 0 and v_max[p_fases] then
    raise exception 'resultado inválido' using errcode = '22023';
  end if;

  if exists (select 1 from public.partidas x where x.id = p_id and x.jogador = p_jogador
             and p_fases > x.fases and now() - x.mudou <= interval '4 seconds') then
    return false;
  end if;

  insert into public.partidas as x (id, jogador, nome, fases, tempo, moedas)
  values (p_id, p_jogador, v_nome, p_fases, p_tempo, p_moedas)
  on conflict (id) do update
    set nome = excluded.nome, fases = excluded.fases, tempo = excluded.tempo,
        moedas = excluded.moedas, mudou = now()
    where x.jogador = excluded.jogador and excluded.fases > x.fases
      and excluded.tempo > x.tempo and excluded.moedas >= x.moedas;
  return true;
end $$;

-- Melhor partida de cada jogador: os 20 primeiros e a posição de quem pergunta.
create or replace function public.ranking_geral(p_ordem text, p_jogador uuid default null)
returns table (posicao bigint, nome text, fases int, tempo numeric, moedas int, voce boolean)
language sql stable security definer set search_path = '' as $$
  with melhor as (
    select distinct on (p.jogador) p.*
    from public.partidas p
    order by p.jogador,
      case when p_ordem = 'moedas' then p.moedas else p.fases end desc, p.tempo, p.criada
  ), lista as (
    select row_number() over (order by
      case when p_ordem = 'moedas' then m.moedas else m.fases end desc, m.tempo, m.criada) as pos, m.*
    from melhor m
  )
  select l.pos, l.nome, l.fases::int, l.tempo, l.moedas::int, coalesce(l.jogador = p_jogador, false)
  from lista l
  where l.pos <= 20 or l.jogador = p_jogador
  order by l.pos
$$;

revoke all on function public.registrar_partida(uuid,uuid,text,int,numeric,int) from public;
revoke all on function public.ranking_geral(text,uuid) from public;
grant execute on function public.registrar_partida(uuid,uuid,text,int,numeric,int) to anon, authenticated;
grant execute on function public.ranking_geral(text,uuid) to anon, authenticated;
