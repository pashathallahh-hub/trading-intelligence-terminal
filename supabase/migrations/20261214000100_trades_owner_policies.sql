-- Stage 4A enabled RLS and revoked the default API grants.
grant usage on schema public to authenticated;
grant select, delete on public.trades to authenticated;
grant insert (
  user_id, symbol, side, initial_margin_usdt, leverage, entry_price, exit_price,
  stop_loss, take_profit, status, opened_at, closed_at, strategy, notes
) on public.trades to authenticated;
grant update (
  symbol, side, initial_margin_usdt, leverage, entry_price, exit_price,
  stop_loss, take_profit, status, opened_at, closed_at, strategy, notes
) on public.trades to authenticated;

create policy trades_select_owner on public.trades
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy trades_insert_owner on public.trades
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy trades_update_owner on public.trades
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy trades_delete_owner on public.trades
  for delete to authenticated
  using ((select auth.uid()) = user_id);
