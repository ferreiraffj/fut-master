begin;

alter table public.sheets
  alter column draft drop not null,
  add column archived_at timestamptz,
  add constraint sheets_archive_state check (
    (archived_at is null and draft is not null)
    or (archived_at is not null and draft is null and publication is null)
  );

-- O histórico pequeno permanece na tabela original para preservar auditoria e
-- idempotência. O rascunho e as projeções volumosas vão juntos para o TOAST.
create table public.sheet_archive (
  sheet_id uuid primary key references public.sheets,
  draft jsonb compression pglz not null,
  publications jsonb compression pglz not null
);
alter table public.sheet_archive enable row level security;
revoke all on public.sheet_archive from public, anon, authenticated;
grant select, insert, delete on public.sheet_archive to service_role;

create index sheets_retention_candidates on public.sheets (updated_at, id)
  where archived_at is null and draft->>'status' in ('Encerrado', 'W.O.');
create index sheet_history_sheet on public.sheet_history (sheet_id);

create function public.archive_expired_sheets(
  retention_days integer default 180,
  batch_size integer default 100
) returns integer language plpgsql set search_path = '' as $$
declare
  candidate public.sheets;
  archived_count integer := 0;
begin
  if retention_days is null or retention_days < 1 or
     batch_size is null or batch_size not between 1 and 1000 then
    raise exception 'Prazo ou tamanho do lote inválido.';
  end if;

  for candidate in
    select * from public.sheets
    where archived_at is null
      and updated_at <= now() - make_interval(days => retention_days)
      and draft->>'status' in ('Encerrado', 'W.O.')
      and draft#>>'{timer,started}' is null
      and (publication is null or publication->>'status' in ('Encerrado', 'W.O.'))
      and publication#>>'{timer,started}' is null
    order by updated_at, id
    limit batch_size
    for update skip locked
  loop
    insert into public.sheet_archive(sheet_id, draft, publications)
    select candidate.id, candidate.draft, coalesce(jsonb_object_agg(id, publication), '{}'::jsonb)
    from public.sheet_history
    where sheet_id = candidate.id and publication is not null;

    update public.sheet_history set publication = null
    where sheet_id = candidate.id and publication is not null;

    update public.sheets
    set draft = null, publication = null, archived_at = now(), version = version + 1
    where id = candidate.id;
    archived_count := archived_count + 1;
  end loop;

  return archived_count;
end $$;

create function public.restore_sheet(sheet uuid)
returns integer language plpgsql set search_path = '' as $$
declare
  saved public.sheet_archive;
  new_version integer;
begin
  -- Mesma ordem de bloqueios da gravação: primeiro a partida, depois o histórico.
  select version into new_version from public.sheets
  where id = sheet and archived_at is not null for update;
  if not found then
    raise exception 'Partida arquivada não encontrada.';
  end if;
  select * into strict saved from public.sheet_archive where sheet_id = sheet;

  update public.sheet_history
  set publication = saved.publications->(id::text)
  where sheet_id = sheet and saved.publications ? (id::text);

  -- Restaurar não equivale a republicar. O endereço e as revisões são mantidos.
  update public.sheets
  set draft = saved.draft, archived_at = null, updated_at = now(), version = version + 1
  where id = sheet returning version into new_version;

  delete from public.sheet_archive where sheet_id = sheet;
  return new_version;
end $$;

revoke all on function public.archive_expired_sheets(integer, integer),
  public.restore_sheet(uuid) from public, anon, authenticated;
grant execute on function public.archive_expired_sheets(integer, integer),
  public.restore_sheet(uuid) to service_role;

commit;
