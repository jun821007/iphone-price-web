# 報價資料改成登入才能讀

登入框本來只擋畫面。這次把報價表改成：沒登入的 anon key 讀不到、寫不進。

## 順序

1. 在 Supabase SQL Editor 執行 [01_allow_authenticated.sql](01_allow_authenticated.sql)。線上舊網頁這時還能用。
2. 部署這個 repo 的新前端。已登入的頁面會帶 access token 查資料。
3. Win11 家目錄 `.env` 確認有 `SUPABASE_SERVICE_ROLE_KEY`，並更新 `tw-ecommerce-arbitrage`，讓盤價、貨源、登入提醒改用這把鑰匙。
4. 手機抓價、盤商抓價、社群券以外的報價寫入，都改用 service role。這把鑰匙只放在手機與 Win11，不要放進網頁。
5. 確認網頁登入後看得到報價、Win11 掃貨讀得到盤價、手機仍寫得進資料後，再執行 [02_revoke_anon.sql](02_revoke_anon.sql)。
6. 用未登入的瀏覽器或只帶 anon key 查 `iphone_prices`，應讀不到資料。登入後應恢復正常。

第 5 步之前不要先跑第 2 段 SQL。
