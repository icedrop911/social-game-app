do $$
declare
  p record;
  stmt text;
  using_expr text;
  check_expr text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and (
        coalesce(qual, '') like '%auth.uid()%'
        or coalesce(with_check, '') like '%auth.uid()%'
      )
  loop
    using_expr := case when p.qual is null then null
      else regexp_replace(p.qual, 'auth\\.uid\\(\\)', '(select auth.uid())', 'g') end;
    check_expr := case when p.with_check is null then null
      else regexp_replace(p.with_check, 'auth\\.uid\\(\\)', '(select auth.uid())', 'g') end;
    stmt := format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
    if using_expr is not null then stmt := stmt || format(' using (%s)', using_expr); end if;
    if check_expr is not null then stmt := stmt || format(' with check (%s)', check_expr); end if;
    execute stmt;
  end loop;
end
$$;
