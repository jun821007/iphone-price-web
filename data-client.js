// 登入後才查報價資料。查詢帶 access token，資料庫 RLS 只允許 authenticated。
// 頁面要先 await window.authGate.whenReady()，確認登入後再建立 client。
(function () {
  window.createPriceDataClient = function createPriceDataClient() {
    if (!window.supabase?.createClient || !window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) {
      throw new Error("請設定 config.js");
    }
    if (window.SUPABASE_URL.includes("你的專案") || window.SUPABASE_ANON_KEY.includes("你的anon")) {
      throw new Error("config.js 還是範例文字");
    }
    return window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "ipw-data-auth",
      },
      accessToken: async () => {
        if (!window.authGate?.getAccessToken) return null;
        const token = await window.authGate.getAccessToken(false);
        if (token) return token;
        return window.authGate.getAccessToken(true);
      },
    });
  };

  window.requirePriceLogin = async function requirePriceLogin() {
    if (window.authGate?.whenReady) await window.authGate.whenReady();
    const token = await window.authGate?.getAccessToken?.();
    if (!token) throw new Error("請先登入");
    return token;
  };
})();
