-- =====================================================================
-- C2C Control Tower: uploaded reports and their history
--
-- Every timesheet and invoice report is kept forever:
--   * the original Excel file (in the private "reports" storage bucket)
--   * one report_uploads row per file, with a version number per month
--   * every parsed line, which can never be changed or deleted
-- Uploading the same month again creates version 2; version 1 is kept.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Who may use the app: signed-in people with an @xforia.com email.
-- ---------------------------------------------------------------------
create schema if not exists app;
grant usage on schema app to authenticated;

create or replace function app.is_xforia_user()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(lower(auth.jwt() ->> 'email') like '%@xforia.com', false)
$$;

grant execute on function app.is_xforia_user() to authenticated;

-- Lines are history: block any change or removal after they are saved.
create or replace function app.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% rows are history and cannot be changed or deleted', tg_table_name
    using errcode = '42501';
end;
$$;

-- ---------------------------------------------------------------------
-- Accounts (Ford now, more clients later)
-- ---------------------------------------------------------------------
create table public.accounts (
  id         uuid primary key default gen_random_uuid(),
  code       text not null unique check (code ~ '^[A-Z0-9_]+$'),
  name       text not null,
  created_at timestamptz not null default now()
);

insert into public.accounts (code, name) values ('FORD', 'Ford');

-- ---------------------------------------------------------------------
-- Uploaded files, versioned per account, report type and month
-- ---------------------------------------------------------------------
create table public.report_uploads (
  id                uuid primary key default gen_random_uuid(),
  account_id        uuid not null references public.accounts (id),
  report_type       text not null check (report_type in ('timesheet', 'invoice')),
  period_month      date not null check (period_month = date_trunc('month', period_month)::date),
  version           integer not null check (version >= 1),
  is_active         boolean not null default false,
  file_name         text not null check (length(file_name) between 1 and 255),
  file_path         text not null,
  file_sha256       text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  row_count         integer not null check (row_count > 0),
  uploaded_by       uuid default auth.uid(),
  uploaded_by_email text default (auth.jwt() ->> 'email'),
  uploaded_at       timestamptz not null default now(),
  unique (account_id, report_type, period_month, version),
  unique (account_id, report_type, period_month, file_sha256)
);

comment on column public.report_uploads.period_month is 'First day of the reporting month, e.g. 2026-11-01 for November 2026';
comment on column public.report_uploads.is_active is 'The version used for this month; older versions stay for history';

-- Only one active version per account, report type and month.
create unique index report_uploads_one_active
  on public.report_uploads (account_id, report_type, period_month)
  where is_active;

-- ---------------------------------------------------------------------
-- Contractors, identified by the ID in the reports (File Id / Contractor ID)
-- ---------------------------------------------------------------------
create table public.workers (
  id          uuid primary key default gen_random_uuid(),
  account_id  uuid not null references public.accounts (id),
  external_id text not null,
  full_name   text not null,
  cdsid       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (account_id, external_id)
);

-- ---------------------------------------------------------------------
-- Parsed timesheet lines: one per contractor per week, per upload
-- ---------------------------------------------------------------------
create table public.timesheet_lines (
  id                  uuid primary key default gen_random_uuid(),
  upload_id           uuid not null references public.report_uploads (id),
  account_id          uuid not null references public.accounts (id),
  worker_id           uuid not null references public.workers (id),
  source_row          integer not null check (source_row >= 2),
  candidate_name      text not null,
  po_number           text not null,
  po_revision         text,
  title               text not null,
  week_ending         date not null,
  status              text not null check (status in ('MISSING', 'PENDING', 'REJECTED', 'APPROVED', 'PARTIAL', 'PAID')),
  approver_name       text,
  approver_date       date,
  rate_regular        numeric(12, 2) not null check (rate_regular >= 0),
  rate_premium        numeric(12, 2) not null check (rate_premium >= 0),
  hours_regular       numeric(7, 2) not null check (hours_regular >= 0),
  hours_premium       numeric(7, 2) not null check (hours_premium >= 0),
  hours_non_billable  numeric(7, 2) not null check (hours_non_billable >= 0),
  unique (upload_id, worker_id, week_ending)
);

create index timesheet_lines_worker_week on public.timesheet_lines (worker_id, week_ending);

create trigger timesheet_lines_are_history
  before update or delete on public.timesheet_lines
  for each row execute function app.forbid_change();

-- ---------------------------------------------------------------------
-- Parsed invoice lines: per contractor, week and earnings code, per upload.
-- line_seq numbers legitimate repeats (1, 2, ...) instead of dropping them.
-- ---------------------------------------------------------------------
create table public.invoice_lines (
  id              uuid primary key default gen_random_uuid(),
  upload_id       uuid not null references public.report_uploads (id),
  account_id      uuid not null references public.accounts (id),
  worker_id       uuid not null references public.workers (id),
  source_row      integer not null check (source_row >= 2),
  contractor_name text not null,
  cdsid           text,
  po_number       text not null,
  week_ending     date not null,
  earnings_code   text not null check (earnings_code in ('REGULAR', 'PREMIUM')),
  line_seq        integer not null default 1 check (line_seq >= 1),
  shift           text,
  title           text,
  manager         text,
  hours           numeric(7, 2) not null check (hours >= 0),
  rate            numeric(12, 2) not null check (rate >= 0),
  amount_billed   numeric(14, 2) not null check (amount_billed >= 0),
  unique (upload_id, worker_id, week_ending, earnings_code, line_seq)
);

create index invoice_lines_worker_week on public.invoice_lines (worker_id, week_ending);

create trigger invoice_lines_are_history
  before update or delete on public.invoice_lines
  for each row execute function app.forbid_change();

-- ---------------------------------------------------------------------
-- Audit log: who did what, and when
-- ---------------------------------------------------------------------
create table public.audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  record_id   uuid,
  action      text not null,
  changed_by  uuid default auth.uid(),
  changed_by_email text default (auth.jwt() ->> 'email'),
  changed_at  timestamptz not null default now(),
  old_data    jsonb,
  new_data    jsonb
);

create or replace function app.write_audit_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (table_name, record_id, action, old_data, new_data)
  values (
    tg_table_name,
    coalesce(new.id, old.id),
    lower(tg_op),
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$;

create trigger report_uploads_audit
  after insert or update or delete on public.report_uploads
  for each row execute function app.write_audit_log();

create trigger workers_audit
  after insert or update or delete on public.workers
  for each row execute function app.write_audit_log();

-- Uploads are never deleted; only their active flag may change.
create or replace function app.protect_upload()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Uploads are history and cannot be deleted' using errcode = '42501';
  end if;
  if (to_jsonb(new) - 'is_active') is distinct from (to_jsonb(old) - 'is_active') then
    raise exception 'Only the active flag of an upload can change' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger report_uploads_protected
  before update or delete on public.report_uploads
  for each row execute function app.protect_upload();

-- ---------------------------------------------------------------------
-- Saving a report: one transaction, all lines or nothing
-- ---------------------------------------------------------------------
create or replace function public.import_report(
  p_account_code text,
  p_report_type  text,
  p_period_month date,
  p_file_name    text,
  p_file_path    text,
  p_file_sha256  text,
  p_lines        jsonb
)
returns public.report_uploads
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_account_id uuid;
  v_version    integer;
  v_upload     public.report_uploads;
begin
  if not app.is_xforia_user() then
    raise exception 'Only signed-in Xforia users can upload reports' using errcode = '42501';
  end if;

  select id into v_account_id from public.accounts where code = p_account_code;
  if v_account_id is null then
    raise exception 'Unknown account %', p_account_code using errcode = '22023';
  end if;

  if jsonb_typeof(p_lines) is distinct from 'array' or jsonb_array_length(p_lines) = 0 then
    raise exception 'The report has no rows to save' using errcode = '22023';
  end if;

  -- One import at a time for the same account, report and month.
  perform pg_advisory_xact_lock(hashtext(v_account_id::text || p_report_type || p_period_month::text));

  if exists (
    select 1 from public.report_uploads
    where account_id = v_account_id and report_type = p_report_type
      and period_month = p_period_month and file_sha256 = p_file_sha256
  ) then
    raise exception 'This exact file has already been uploaded for this month' using errcode = '23505';
  end if;

  select coalesce(max(version), 0) + 1 into v_version
  from public.report_uploads
  where account_id = v_account_id and report_type = p_report_type and period_month = p_period_month;

  update public.report_uploads
     set is_active = false
   where account_id = v_account_id and report_type = p_report_type
     and period_month = p_period_month and is_active;

  insert into public.report_uploads
    (account_id, report_type, period_month, version, is_active, file_name, file_path, file_sha256, row_count)
  values
    (v_account_id, p_report_type, p_period_month, v_version, true, p_file_name, p_file_path, p_file_sha256,
     jsonb_array_length(p_lines))
  returning * into v_upload;

  -- New contractors are added; known ones get their latest name and CDSID.
  insert into public.workers as w (account_id, external_id, full_name, cdsid)
  select distinct on (l ->> 'contractorId')
         v_account_id, l ->> 'contractorId', l ->> 'name', nullif(l ->> 'cdsid', '')
  from jsonb_array_elements(p_lines) as l
  order by l ->> 'contractorId', (l ->> 'sourceRow')::integer desc
  on conflict (account_id, external_id) do update
    set full_name  = excluded.full_name,
        cdsid      = coalesce(excluded.cdsid, w.cdsid),
        updated_at = now()
    where w.full_name is distinct from excluded.full_name
       or (excluded.cdsid is not null and w.cdsid is distinct from excluded.cdsid);

  if p_report_type = 'timesheet' then
    insert into public.timesheet_lines (
      upload_id, account_id, worker_id, source_row, candidate_name, po_number, po_revision, title,
      week_ending, status, approver_name, approver_date, rate_regular, rate_premium,
      hours_regular, hours_premium, hours_non_billable)
    select v_upload.id, v_account_id, w.id, r."sourceRow", r.name, r."poNumber", r."poRevision", r.title,
           r."weekEnding", r.status, r."approverName", r."approverDate", r."rateRegular", r."ratePremium",
           r."hoursRegular", r."hoursPremium", r."hoursNonBillable"
    from jsonb_to_recordset(p_lines) as r (
      "sourceRow" integer, "contractorId" text, name text, "poNumber" text, "poRevision" text, title text,
      "weekEnding" date, status text, "approverName" text, "approverDate" date,
      "rateRegular" numeric, "ratePremium" numeric,
      "hoursRegular" numeric, "hoursPremium" numeric, "hoursNonBillable" numeric)
    join public.workers w on w.account_id = v_account_id and w.external_id = r."contractorId";
  elsif p_report_type = 'invoice' then
    insert into public.invoice_lines (
      upload_id, account_id, worker_id, source_row, contractor_name, cdsid, po_number, week_ending,
      earnings_code, line_seq, shift, title, manager, hours, rate, amount_billed)
    select v_upload.id, v_account_id, w.id, r."sourceRow", r.name, r.cdsid, r."poNumber", r."weekEnding",
           r."earningsCode",
           row_number() over (partition by r."contractorId", r."weekEnding", r."earningsCode" order by r."sourceRow"),
           r.shift, r.title, r.manager, r.hours, r.rate, r."amountBilled"
    from jsonb_to_recordset(p_lines) as r (
      "sourceRow" integer, "contractorId" text, name text, cdsid text, "poNumber" text, "weekEnding" date,
      "earningsCode" text, shift text, title text, manager text,
      hours numeric, rate numeric, "amountBilled" numeric)
    join public.workers w on w.account_id = v_account_id and w.external_id = r."contractorId";
  else
    raise exception 'Unknown report type %', p_report_type using errcode = '22023';
  end if;

  return v_upload;
end;
$$;

revoke all on function public.import_report(text, text, date, text, text, text, jsonb) from public, anon;
grant execute on function public.import_report(text, text, date, text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- Reading: Xforia users can read everything; writing only via import_report
-- ---------------------------------------------------------------------
alter table public.accounts        enable row level security;
alter table public.report_uploads  enable row level security;
alter table public.workers         enable row level security;
alter table public.timesheet_lines enable row level security;
alter table public.invoice_lines   enable row level security;
alter table public.audit_log       enable row level security;

revoke all on public.accounts, public.report_uploads, public.workers,
              public.timesheet_lines, public.invoice_lines, public.audit_log from anon, authenticated;
grant select on public.accounts, public.report_uploads, public.workers,
                public.timesheet_lines, public.invoice_lines, public.audit_log to authenticated;

create policy "Xforia users can read accounts" on public.accounts
  for select to authenticated using (app.is_xforia_user());
create policy "Xforia users can read uploads" on public.report_uploads
  for select to authenticated using (app.is_xforia_user());
create policy "Xforia users can read workers" on public.workers
  for select to authenticated using (app.is_xforia_user());
create policy "Xforia users can read timesheet lines" on public.timesheet_lines
  for select to authenticated using (app.is_xforia_user());
create policy "Xforia users can read invoice lines" on public.invoice_lines
  for select to authenticated using (app.is_xforia_user());
create policy "Xforia users can read the audit log" on public.audit_log
  for select to authenticated using (app.is_xforia_user());

-- ---------------------------------------------------------------------
-- Private storage for the original Excel files
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('reports', 'reports', false, 10485760,
        array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do nothing;

create policy "Xforia users can upload report files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'reports' and app.is_xforia_user());

create policy "Xforia users can read report files" on storage.objects
  for select to authenticated
  using (bucket_id = 'reports' and app.is_xforia_user());
