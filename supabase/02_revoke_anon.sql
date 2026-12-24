-- 第二段：拿掉 anon 對報價表的權限。
-- 必須等下面都完成後再執行，否則線上網頁、Win11 比價、手機寫入會一起讀寫失敗：
-- 1. 已執行 01_allow_authenticated.sql
-- 2. 已部署會帶登入 token 的報價網頁
-- 3. Win11 的 SUPABASE_SERVICE_ROLE_KEY 已設定，且比價／貨源腳本已改用它
-- 4. 手機抓價、盤商抓價等寫入端已改用 service role（service role 不受 RLS 限制）
--
-- 在 Supabase SQL Editor 整份執行。

DO $$
DECLARE
  t text;
  pol record;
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

    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = t
        AND policyname <> 'quote_authenticated_all'
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
    END LOOP;

    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', t);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', t);
    EXECUTE format(
      'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated',
      t
    );
  END LOOP;
END $$;
