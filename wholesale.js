(function () {
  "use strict";

  const SOURCES = [
    { id: "yusheng", name: "宇生" },
    { id: "newway", name: "新瑞" },
    { id: "lianhe", name: "聯禾" },
    { id: "xin", name: "永盛" },
    { id: "paopao", name: "有隻手機" },
    { id: "hungcheng", name: "鴻承" },
    { id: "starwei", name: "星葳" },
  ];

  const TABS = [
    { id: "iphone", label: "iPhone", match: (r) => r.brand === "apple" && r.category === "phone" },
    { id: "samsung", label: "三星", match: (r) => r.brand === "samsung" && r.category === "phone" },
    { id: "oppo", label: "OPPO", match: (r) => r.brand === "oppo" && r.category === "phone" },
    { id: "vivo", label: "vivo", match: (r) => r.brand === "vivo" && r.category === "phone" },
    { id: "xiaomi", label: "小米", match: (r) => r.brand === "xiaomi" && r.category === "phone" && !r.model_key.startsWith("xiaomi|redmi") },
    { id: "redmi", label: "紅米", match: (r) => r.brand === "xiaomi" && r.category === "phone" && r.model_key.startsWith("xiaomi|redmi") },
    { id: "poco", label: "POCO", match: (r) => r.brand === "poco" && r.category === "phone" },
    { id: "tablet", label: "平板", match: (r) => r.category === "tablet" },
    { id: "senior", label: "老人機", match: (r) => r.category === "senior" },
    { id: "tvbox", label: "電視盒", match: (r) => r.category === "tvbox" },
    { id: "game", label: "遊戲機", match: (r) => r.category === "game" },
    { id: "appliance", label: "家電／3C", match: (r) => r.category === "appliance" },
    { id: "mac", label: "Mac／筆電", match: (r) => r.category === "mac" },
    { id: "watch", label: "智慧手錶", match: (r) => r.category === "watch" },
    { id: "audio", label: "耳機", match: (r) => r.category === "audio" },
    { id: "accessory", label: "配件", match: (r) => r.category === "accessory" },
  ];

  // 安卓各廠牌各自一個頁籤（有資料才顯示）；沒列在這裡的歸「其他品牌」
  const BRAND_TABS = [
    ["honor", "HONOR"],
    ["google", "Google Pixel"],
    ["sony", "Sony"],
    ["motorola", "Motorola"],
    ["nothing", "Nothing"],
    ["huawei", "華為"],
    ["sharp", "SHARP"],
    ["htc", "HTC"],
    ["asus", "ASUS"],
    ["realme", "realme"],
  ];
  const MAIN_PHONE_BRANDS = ["apple", "samsung", "oppo", "vivo", "xiaomi", "poco"];

  function getTabs() {
    const phoneBrands = new Set(allRows.filter((r) => r.category === "phone").map((r) => r.brand));
    const brandTabs = BRAND_TABS.filter(([b]) => phoneBrands.has(b)).map(([b, label]) => ({
      id: "brand-" + b,
      label,
      match: (r) => r.category === "phone" && r.brand === b,
    }));
    const known = new Set([...MAIN_PHONE_BRANDS, ...BRAND_TABS.map(([b]) => b)]);
    const leftovers = [...phoneBrands].filter((b) => !known.has(b));
    if (leftovers.length) {
      brandTabs.push({ id: "brand-other", label: "其他品牌", match: (r) => r.category === "phone" && leftovers.includes(r.brand) });
    }
    const out = [...TABS];
    const at = out.findIndex((t) => t.id === "poco") + 1;
    out.splice(at, 0, ...brandTabs);
    return out;
  }

  const MAX_MODELS_PER_PAGE = 40;
  const opened = new Set(); // 手機版：使用者點開的型號
  const isMobile = () => window.matchMedia("(max-width: 720px)").matches;
  let lastKeys = [];

  let supabaseClient = null;
  let allRows = [];
  let runLogs = [];
  let activeTab = "iphone";
  let shownModels = MAX_MODELS_PER_PAGE;

  const $ = (id) => document.getElementById(id);

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function initClient() {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) throw new Error("請設定 config.js");
    supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
    });
  }

  async function fetchAll(table, select) {
    const out = [];
    const page = 1000;
    for (let from = 0; ; from += page) {
      const { data, error } = await supabaseClient.from(table).select(select).range(from, from + page - 1);
      if (error) throw error;
      out.push(...data);
      if (data.length < page) break;
    }
    return out;
  }

  // ---------- 排序 ----------
  function storageRank(storage) {
    // "8+256" → 256、"1T" → 1024、"256" → 256
    const s = String(storage || "");
    const rom = s.includes("+") ? s.split("+")[1] : s;
    const m = rom.match(/^(\d+)\s*(T|TB)?$/i);
    if (!m) return 0;
    const n = Number(m[1]);
    return m[2] ? n * 1024 : n;
  }

  function iphoneRank(label) {
    const m = label.match(/iPhone\s+(\d+)?\s*(e|Pro Max|Pro|\+)?/i);
    const gen = m && m[1] ? Number(m[1]) : label.includes("Duo") || label.includes("Air") ? 99 : 0;
    const suffix = (m && m[2]) || "";
    const order = { e: 0, "": 1, "+": 2, Pro: 3, "Pro Max": 4 };
    return { gen, sub: order[suffix] != null ? order[suffix] : 5 };
  }

  function compareModels(tab, a, b) {
    if (tab === "iphone") {
      const ra = iphoneRank(a.label);
      const rb = iphoneRank(b.label);
      // 由舊到新；同一代內由高階（Pro Max）到入門
      if (ra.gen !== rb.gen) return ra.gen - rb.gen;
      return rb.sub - ra.sub;
    }
    return a.label.localeCompare(b.label, "zh-Hant", { numeric: true, sensitivity: "base" });
  }

  // ---------- 資料整理 ----------
  function buildModels(rows) {
    const models = new Map();
    for (const r of rows) {
      let m = models.get(r.model_key);
      if (!m) {
        m = { key: r.model_key, label: r.model_label, lines: new Map() };
        models.set(r.model_key, m);
      }
      const lineKey = [r.storage, r.variant, r.color].join("|");
      let line = m.lines.get(lineKey);
      if (!line) {
        line = { storage: r.storage, variant: r.variant, color: r.color, prices: {} };
        m.lines.set(lineKey, line);
      }
      line.prices[r.source] = { price: r.price, incl: r.price_incl_tax, colorText: r.color_text };
    }
    return [...models.values()];
  }

  function lineStats(line) {
    const vals = SOURCES.map((s) => (line.prices[s.id] ? line.prices[s.id].price : null)).filter((v) => v != null);
    if (!vals.length) return { count: 0, min: null, max: null };
    return { count: vals.length, min: Math.min(...vals), max: Math.max(...vals) };
  }

  function matchesSearch(model, line, terms) {
    if (!terms.length) return true;
    const hay = `${model.label} ${line.storage} ${line.variant} ${line.color}`.toLowerCase().replace(/\s+/g, "");
    return terms.every((t) => hay.includes(t));
  }

  function parseTerms(q) {
    return q
      .toLowerCase()
      .replace(/pro\s*max/g, "promax")
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => t.replace(/g$/, ""));
  }

  function matchesSearchLoose(model, line, terms) {
    if (!terms.length) return true;
    const label = model.label.toLowerCase().replace(/pro max/g, "promax").replace(/\s+/g, "");
    const hay = `${label}${line.storage}${line.variant}${line.color}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  }

  // ---------- 繪製 ----------
  function variantText(v) {
    return String(v)
      .split("+")
      .map((p) => (p === "wifi" ? "Wi-Fi" : p === "cellular" ? "行動網路" : escapeHtml(p)))
      .join(" + ");
  }

  function money(n) {
    return "$" + Number(n).toLocaleString("en-US");
  }

  function renderSources() {
    const byId = new Map(runLogs.map((l) => [l.source, l]));
    const now = Date.now();
    $("wsSources").innerHTML = SOURCES.map((s) => {
      const log = byId.get(s.id);
      if (!log) return `<span class="ws-src ws-src--err"><b>${s.name}</b> 尚無資料</span>`;
      const checked = log.last_checked_at ? new Date(log.last_checked_at) : null;
      const hours = checked ? (now - checked.getTime()) / 3600000 : 999;
      const when = checked
        ? checked.toLocaleString("zh-TW", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false })
        : "—";
      const dateText = String(log.source_date || "").trim().slice(0, 12);
      let cls = "ws-src";
      let tail = `${when} 更新`;
      if (log.status === "error") {
        cls += " ws-src--err";
        tail = `抓取失敗（沿用 ${when} 的資料）`;
      } else if (hours > 30) {
        cls += " ws-src--stale";
        tail = `超過 ${Math.floor(hours)} 小時沒更新`;
      }
      return `<span class="${cls}" title="${escapeHtml(log.error || "")}"><b>${s.name}</b> ${escapeHtml(dateText ? dateText + "・" : "")}${tail}・${log.row_count || 0} 筆</span>`;
    }).join("");
  }

  function renderTabs(tabs, counts) {
    $("wsTabs").innerHTML = tabs.map(
      (t) =>
        `<button type="button" class="ws-tab" role="tab" data-tab="${t.id}" aria-selected="${t.id === activeTab}">${t.label}<small>${counts[t.id] || 0}</small></button>`
    ).join("");
  }

  function currentFilter() {
    return {
      multi: $("wsMulti").checked,
      diff: $("wsDiff").checked,
      terms: parseTerms($("wsSearch").value.trim()),
    };
  }

  function render() {
    const f = currentFilter();
    const searching = f.terms.length > 0;

    // 每個分頁的型號數（顯示在分頁按鈕上）
    const counts = {};
    const tabs = getTabs();
    for (const t of tabs) counts[t.id] = new Set(allRows.filter(t.match).map((r) => r.model_key)).size;
    renderTabs(tabs, counts);

    const tab = tabs.find((t) => t.id === activeTab) || tabs[0];
    const pool = searching ? allRows : allRows.filter(tab.match);
    const models = buildModels(pool);

    const view = [];
    for (const m of models) {
      let lines = [...m.lines.values()].filter((l) => matchesSearchLoose(m, l, f.terms));
      lines = lines.filter((l) => {
        const st = lineStats(l);
        if (f.multi && st.count < 2) return false;
        if (f.diff && !(st.count >= 2 && st.max - st.min >= 300)) return false;
        return true;
      });
      if (!lines.length) continue;
      lines.sort((a, b) => storageRank(a.storage) - storageRank(b.storage) || String(a.variant).localeCompare(String(b.variant)) || a.color.localeCompare(b.color, "zh-Hant"));
      view.push({ model: m, lines });
    }
    view.sort((a, b) => compareModels(searching ? "x" : activeTab, a.model, b.model));

    const total = view.length;
    const shown = view.slice(0, shownModels);
    lastKeys = view.map((v) => v.model.key);
    const autoOpen = !isMobile() || searching;
    const list = $("wsList");
    if (!total) {
      list.innerHTML = `<div class="card ws-empty muted">沒有符合的商品。可以取消「只看 2 家以上」或清掉搜尋字再看看。</div>`;
    } else {
      list.innerHTML =
        shown.map((v) => renderModel(v, autoOpen || opened.has(v.model.key))).join("") +
        (total > shown.length
          ? `<button type="button" class="btn-secondary ws-more" id="wsMore">再顯示更多（還有 ${total - shown.length} 款）</button>`
          : "");
    }
    const lineCount = view.reduce((n, v) => n + v.lines.length, 0);
    $("wsStatus").textContent = searching
      ? `搜尋結果：${total} 款、${lineCount} 列（跨分類）`
      : `${tab.label}：${total} 款、${lineCount} 列`;
  }

  function renderModel(v, open) {
    const head = `<tr><th>規格</th>${SOURCES.map((s) => `<th>${s.name}</th>`).join("")}<th>價差</th></tr>`;
    const body = v.lines
      .map((line) => {
        const st = lineStats(line);
        const specParts = [];
        if (line.storage) specParts.push(escapeHtml(line.storage.replace(/^(\d+)$/, "$1G")));
        if (line.variant) specParts.push(variantText(line.variant));
        let spec = `<td class="ws-spec"><span class="ws-mname">${escapeHtml(v.model.label)}</span><span class="ws-specmain">${specParts.join(" ") || "—"}</span>`;
        if (line.color) spec += ` <small>${escapeHtml(line.color)}</small>`;
        else {
          const ct = SOURCES.map((s) => line.prices[s.id] && line.prices[s.id].colorText).find(Boolean);
          if (ct) spec += ` <small title="各家原始顏色">${escapeHtml(ct)}</small>`;
        }
        spec += "</td>";
        const cells = SOURCES.map((s) => {
          const p = line.prices[s.id];
          if (!p) return `<td class="ws-none" data-label="${s.name}">—</td>`;
          let cls = "";
          if (st.count >= 2 && p.price === st.min) cls = "ws-low";
          else if (st.count >= 2 && p.price === st.max && st.max !== st.min) cls = "ws-high";
          return `<td class="${cls}" data-label="${s.name}" title="${p.incl ? "含稅 " + money(p.incl) : ""}">${money(p.price)}</td>`;
        }).join("");
        const diff = st.count >= 2 ? st.max - st.min : null;
        const diffCell =
          diff == null
            ? `<td class="ws-diff ws-none" data-label="價差">—</td>`
            : `<td class="ws-diff${diff >= 500 ? " ws-big" : ""}" data-label="價差">${diff ? money(diff) : "同價"}</td>`;
        return `<tr>${spec}${cells}${diffCell}</tr>`;
      })
      .join("");
    const lows = v.lines.map((l) => lineStats(l).min).filter((n) => n != null);
    const low = lows.length ? `<span class="ws-range">最低 ${money(Math.min(...lows))} 起</span>` : "";
    return `<details class="card ws-model" data-key="${escapeHtml(v.model.key)}"${open ? " open" : ""}><summary class="ws-model-head"><h2>${escapeHtml(v.model.label)}</h2><span class="muted ws-head-meta">${low}${v.lines.length} 列</span></summary>
      <div class="ws-scroll"><table class="ws-table"><thead>${head}</thead><tbody>${body}</tbody></table></div></details>`;
  }

  // ---------- 啟動 ----------
  async function load() {
    $("wsStatus").textContent = "載入中…";
    try {
      initClient();
      const [rows, logs] = await Promise.all([
        fetchAll(
          "wholesale_quotes",
          "source,row_key,brand,category,model_key,model_label,storage,variant,color,color_text,price,price_incl_tax"
        ),
        fetchAll("wholesale_run_log", "*"),
      ]);
      allRows = rows;
      runLogs = logs;
      renderSources();
      render();
    } catch (err) {
      console.error(err);
      $("wsStatus").textContent = "載入失敗：" + (err.message || err);
    }
  }

  function bind() {
    $("wsTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".ws-tab");
      if (!btn) return;
      activeTab = btn.dataset.tab;
      shownModels = MAX_MODELS_PER_PAGE;
      $("wsSearch").value = "";
      render();
    });
    $("wsList").addEventListener("click", (e) => {
      const sum = e.target.closest("summary.ws-model-head");
      if (sum) {
        const d = sum.parentElement;
        setTimeout(() => {
          if (d.open) opened.add(d.dataset.key);
          else opened.delete(d.dataset.key);
        }, 0);
        return;
      }
      if (e.target.id === "wsMore") {
        shownModels += MAX_MODELS_PER_PAGE;
        render();
      }
    });
    $("wsExpandAll").addEventListener("click", () => {
      lastKeys.forEach((k) => opened.add(k));
      render();
    });
    $("wsCollapseAll").addEventListener("click", () => {
      opened.clear();
      render();
    });
    let timer = null;
    $("wsSearch").addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        shownModels = MAX_MODELS_PER_PAGE;
        render();
      }, 150);
    });
    for (const id of ["wsMulti", "wsDiff"]) {
      $(id).addEventListener("change", () => {
        shownModels = MAX_MODELS_PER_PAGE;
        render();
      });
    }
  }

  function bindTop() {
    const btn = $("wsTop");
    if (!btn) return;
    window.addEventListener("scroll", () => { btn.hidden = window.scrollY < 500; }, { passive: true });
    btn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  bind();
  bindTop();
  load();
})();
