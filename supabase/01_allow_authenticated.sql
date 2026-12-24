-- 第一段：先讓已登入帳號能讀寫報價表。
-- 這段可以在舊網頁還在線上時執行，因為舊的 anon 政策先留著。
-- 在 Supabase SQL Editor 整份執行。

DO $$
DECLARE
  t text;
  tables text[] := ARRAY[
    'iphone_prices',
    'daily_run_stats',
    'sender_daily_stats',
    'pending_quotes',
    'quote_ticks',
    'product_msrp',
    'buy_demand_ticks',
    'buy_demand_pending',
    'device_types',
    'brands',
    'classification_overrides',
    'tick_exclusion_rules',
    'wholesale_quotes',
    'wholesale_run_log',
    'supply_signals'
  ];
BEGIN
  FOREACH t IN ARRAY tables LOOP
    IF to_regclass('public.' || t) IS NULL THEN
      RAISE NOTICE '略過不存在的表 %', t;
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS quote_authenticated_all ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY quote_authenticated_all ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)',
      t
    );
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
      t
    );
  END LOOP;
END $$;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
