create table public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete restrict,
  symbol text not null check (symbol ~ '^[^[:space:]]+USDT$'),
  side text not null check (side in ('LONG', 'SHORT')),
  initial_margin_usdt numeric(28,8) not null
    check (initial_margin_usdt > 0 and initial_margin_usdt <> 'NaN'::numeric),
  -- INTEGER and NUMERIC(p,0) round fractional input before constraints run.
  leverage numeric not null constraint trades_leverage_integer check (
    leverage between 1 and 2147483647 and leverage = trunc(leverage)
  ),
  entry_price numeric(38,18) not null check (entry_price > 0 and entry_price <> 'NaN'::numeric),
  exit_price numeric(38,18) check (exit_price > 0 and exit_price <> 'NaN'::numeric),
  stop_loss numeric(38,18) check (stop_loss > 0 and stop_loss <> 'NaN'::numeric),
  take_profit numeric(38,18) check (take_profit > 0 and take_profit <> 'NaN'::numeric),
  status text not null default 'OPEN' check (status in ('OPEN', 'CLOSED')),
  opened_at timestamptz(3) not null check (isfinite(opened_at)),
  closed_at timestamptz(3) check (isfinite(closed_at)),
  strategy text,
  notes text,
  created_at timestamptz not null default statement_timestamp(),
  updated_at timestamptz not null default statement_timestamp(),
  constraint trades_close_state check (
    (status = 'OPEN' and exit_price is null and closed_at is null)
    or (status = 'CLOSED' and exit_price is not null and closed_at is not null
        and closed_at >= opened_at)
  )
);

-- Remove Supabase default privileges, including operations outside RLS.
alter table public.trades enable row level security;
revoke all on table public.trades from public, anon, authenticated, service_role;

create index trades_user_opened_idx on public.trades (user_id, opened_at desc);
create index trades_user_closed_idx on public.trades (user_id, closed_at desc)
  where closed_at is not null;
create index trades_user_status_idx on public.trades (user_id, status);

create function public.trades_before_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status = 'CLOSED' and new.status = 'OPEN' then
    raise exception 'Closed trades cannot be reopened' using errcode = '23514';
  end if;
  new.created_at := old.created_at;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

revoke all on function public.trades_before_update() from public, anon, authenticated, service_role;

create trigger trades_before_update
before update on public.trades
for each row execute function public.trades_before_update();
