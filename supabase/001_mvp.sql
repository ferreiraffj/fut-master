begin;
create table public.staff (
 id uuid primary key references auth.users on delete cascade,
 email text not null, role text not null default 'visitante' check(role in ('visitante','operador','admin'))
);
create table public.sheets (
 id uuid primary key, draft jsonb not null, operator_id uuid references public.staff on delete set null,
 version integer not null default 1, revision integer not null default 0, slug text unique,
 publication jsonb, updated_at timestamptz not null default now()
);
create table public.sheet_history (
 id bigint generated always as identity primary key, sheet_id uuid not null references public.sheets,
 actor uuid not null, request_id uuid not null, action text not null, reason text not null,
 version integer not null, revision integer not null, publication jsonb, created_at timestamptz not null default now(),
 unique(actor,request_id)
);
alter table public.staff enable row level security;
alter table public.sheets enable row level security;
alter table public.sheet_history enable row level security;
revoke all on public.staff, public.sheets, public.sheet_history from anon, authenticated;
grant all on public.staff, public.sheets, public.sheet_history to service_role;
grant usage,select on sequence public.sheet_history_id_seq to service_role;

create function public.apply_sheet(actor_id uuid, sheet uuid, expected integer, operation text, payload jsonb,
 assignee uuid, public_data jsonb, address text, reason_text text, request_key uuid)
returns integer language plpgsql set search_path='' as $$
declare r public.sheets; rights text; prior integer;
begin
 select role into rights from public.staff where id=actor_id for share;
 if rights is null or rights='visitante' then raise exception 'Acesso negado.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(sheet::text,0));
 select version into prior from public.sheet_history where actor=actor_id and request_id=request_key and sheet_id=sheet;
 if found then return prior; end if;
 select * into r from public.sheets where id=sheet for update;
 if rights<>'admin' and (r.id is null or r.operator_id is distinct from actor_id or operation<>'save' or assignee is distinct from r.operator_id) then raise exception 'Acesso negado.'; end if;
 if expected<>coalesce(r.version,0) then raise exception 'Conflito de versão. Reabra a partida antes de editar.'; end if;
 if operation not in ('save','publish','withdraw') then raise exception 'Operação inválida.'; end if;
 if operation<>'save' and r.revision>0 and trim(reason_text)='' then raise exception 'Informe o motivo da revisão.'; end if;
 if assignee is not null and not exists(select 1 from public.staff where id=assignee and role in ('admin','operador')) then raise exception 'Operador inválido.'; end if;
 insert into public.sheets(id,draft,operator_id) values(sheet,payload,assignee)
 on conflict(id) do update set draft=excluded.draft, operator_id=excluded.operator_id,version=public.sheets.version+1,updated_at=now();
 if operation='publish' then
 update public.sheets set publication=public_data,slug=coalesce(slug,address),revision=revision+1 where id=sheet;
 elsif operation='withdraw' then update public.sheets set publication=null where id=sheet;
 end if;
 select * into r from public.sheets where id=sheet;
 insert into public.sheet_history(sheet_id,actor,request_id,action,reason,version,revision,publication)
 values(sheet,actor_id,request_key,operation,reason_text,r.version,r.revision,case when operation='publish' then r.publication end);
 return r.version;
end $$;
revoke all on function public.apply_sheet(uuid,uuid,integer,text,jsonb,uuid,jsonb,text,text,uuid) from public,anon,authenticated;
grant execute on function public.apply_sheet(uuid,uuid,integer,text,jsonb,uuid,jsonb,text,text,uuid) to service_role;
commit;
