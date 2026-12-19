/* 2026-12 各平台回饋。首刷、新戶加碼不算。登錄禮只進「還沒領過」那一列。 */
(function (root) {
  const MONTH_END = "2026-12-31";

  function taipeiToday() {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }

  function inRange(today, start, end) {
    return today >= start && today <= end;
  }

  function money(n) {
    return Math.round(n);
  }

  function pct(amount, rate, cap) {
    const raw = amount * rate;
    return money(cap == null ? raw : Math.min(raw, cap));
  }

  function bestTier(amount, tiers) {
    let best = 0;
    for (const [min, value] of tiers) {
      if (amount >= min) best = Math.max(best, value);
    }
    return best;
  }

  function plan(card, amount, parts, notes, registers) {
    const kept = parts.filter((part) => part.amount > 0);
    const discount = kept.filter((part) => part.kind === "discount").reduce((sum, part) => sum + part.amount, 0);
    const rebate = kept.filter((part) => part.kind !== "discount").reduce((sum, part) => sum + part.amount, 0);
    return {
      card,
      amount,
      discount,
      rebate,
      net: amount - discount - rebate,
      parts: kept,
      notes: notes || [],
      registers: registers || [],
    };
  }

  function unicardRate(installment, upSelect) {
    if (installment) return upSelect ? 0.035 : 0.02;
    return upSelect ? 0.045 : 0.03;
  }

  function cubeRate(installment, level) {
    if (installment) return 0.003;
    if (level === 3) return 0.033;
    if (level === 1) return 0.02;
    return 0.03;
  }

  function momoPlans(input) {
    const { amount, installment, upSelect, cubeLevel, today, includeRegister } = input;
    const plans = [];

    const momoParts = [];
    const momoNotes = ["mo幣 1 點 = 1 元，momo 結帳可全額抵。每期帳單上限 2,000，同帳單多台共用。"];
    const momoRegs = [];
    if (!installment) {
      momoParts.push({ label: "站內 mo幣 3%", amount: pct(amount, 0.03, 2000), kind: "momo" });
    } else {
      momoNotes.push("分期沒有這 3% mo幣。");
      if (includeRegister && inRange(today, "2026-12-10", MONTH_END)) {
        const bonus = bestTier(amount, [[10000, 700], [25000, 1800]]);
        if (bonus) {
          momoParts.push({ label: "分期滿額刷卡金", amount: bonus, kind: "cash" });
          momoRegs.push("12/23 15:00 起登錄，限 200 名，兩檻擇一，每戶一次");
        }
      }
    }
    plans.push(plan("富邦 momo 卡", amount, momoParts, momoNotes, momoRegs));

    const esunParts = [];
    const esunNotes = ["玉山 e point 1 點 = 1 元。折未出帳最高 30%，拿去消費最高可折 100%。百大回饋月上限 5,000 點。"];
    const esunRegs = [];
    esunParts.push({
      label: installment ? "Unicard 分期回饋" : "Unicard 百大回饋",
      amount: pct(amount, unicardRate(installment, upSelect), 5000),
      kind: "epoint",
    });
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      esunParts.push({ label: "全月 6% mo幣", amount: pct(amount, 0.06, 500), kind: "momo" });
      esunRegs.push("6% mo幣：12/30 10:00 登錄，限 3,000 名，整戶上限 500");
    }
    if (includeRegister && installment && inRange(today, "2026-12-16", MONTH_END) && amount >= 20000) {
      esunParts.push({ label: "桃金日分期滿額", amount: 1500, kind: "epoint" });
      esunRegs.push("桃金日：12/29 17:00 登錄，限 1,000 名，每戶一次");
    }
    plans.push(plan("玉山 Unicard", amount, esunParts, esunNotes, esunRegs));

    const cubeParts = [{
      label: installment ? "分期只剩一般消費" : "玩數位小樹點",
      amount: pct(amount, cubeRate(installment, cubeLevel)),
      kind: "tree",
    }];
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元，國泰指定通路折抵，不能換現金。玩數位要一次付清；分期只剩 0.3%。",
    ], []));
    return plans;
  }

  function pchomePlans(input) {
    const { amount, installment, cubeLevel, taishinDebit, today, includeRegister } = input;
    const plans = [];

    plans.push(plan("國泰 CUBE", amount, [{
      label: installment ? "分期只剩一般消費" : "玩數位小樹點",
      amount: pct(amount, cubeRate(installment, cubeLevel)),
      kind: "tree",
    }], [
      "小樹點 1 點 = 1 元。購物車裡有儲值或電子票券，整筆只剩 0.3%。分期只剩 0.3%。",
    ], []));

    const esunParts = [];
    const esunRegs = [];
    const esunNotes = ["PChome 不在 Unicard 百大電商名單，這裡用 U Bear 網購回饋，不算 4.5%。刷卡金是帳單折抵。"];
    if (!installment) {
      esunParts.push({ label: "U Bear 網購刷卡金 3%", amount: pct(amount, 0.03), kind: "cash" });
    } else {
      esunParts.push({ label: "U Bear 分期網購加碼", amount: pct(amount, 0.02, 150), kind: "cash" });
    }
    if (includeRegister && inRange(today, "2026-12-14", MONTH_END)) {
      const bonus = installment
        ? bestTier(amount, [[12000, 900], [30000, 2000]])
        : bestTier(amount, [[12000, 900]]);
      if (bonus) {
        esunParts.push({ label: "24 力會員日", amount: bonus, kind: "epoint" });
        esunRegs.push("24 力：12/29 14:00 登錄，限 1,000 名，每戶擇優一次");
      }
    }
    if (includeRegister && installment && amount >= 60000 && inRange(today, "2026-12-01", MONTH_END)) {
      esunParts.push({ label: "全月累積分期", amount: 2000, kind: "epoint" });
      esunRegs.push("累積分期滿 6 萬：只能 12/31 14:00–23:59 登錄，限 300 名。這一筆自己就要滿 6 萬才算進去");
    }
    plans.push(plan("玉山 U Bear", amount, esunParts, esunNotes, esunRegs));

    const taishinRate = installment ? 0 : (taishinDebit ? 0.033 : 0.013);
    plans.push(plan("台新 Richart 數趣刷", amount, [{
      label: installment ? "0 利率分期不回饋" : "數趣刷台新 Point",
      amount: pct(amount, taishinRate),
      kind: "taishin",
    }], [
      "台新 Point 兩年效期，到 Richart Life 兌換，不能折現。沒設帳戶扣繳只有 1.3%。",
    ], []));
    return plans;
  }

  function coupangPlans(input) {
    const { amount, installment, upSelect, cubeLevel, taishinDebit, today, includeRegister } = input;
    const plans = [];
    const rocket = "只算火箭速配。火箭跨境、酷澎商城不算，跨境還會另收國外交易服務費。";

    const esunParts = [{
      label: installment ? "Unicard 分期回饋" : "Unicard 百大回饋",
      amount: pct(amount, unicardRate(installment, upSelect), 5000),
      kind: "epoint",
    }];
    const esunRegs = [];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      if (amount >= 10000) {
        esunParts.push({ label: "全月累積 6%", amount: pct(amount, 0.06, 1200), kind: "epoint" });
        esunRegs.push("全月累積：12/24 與 12/28 各開一波登錄。這一筆自己滿 1 萬才用 6%");
      } else if (amount >= 4000) {
        esunParts.push({ label: "全月累積 4%", amount: pct(amount, 0.04, 300), kind: "epoint" });
        esunRegs.push("全月累積：12/24 與 12/28 各開一波登錄。這一筆自己滿 4,000 才用 4%");
      }
    }
    if (includeRegister && installment && inRange(today, "2026-12-14", MONTH_END) && amount >= 38000) {
      esunParts.push({ label: "年末分期滿額", amount: 1600, kind: "epoint" });
      esunRegs.push("分期滿 3.8 萬：12/29 13:00 登錄，限 500 名");
    }
    plans.push(plan("玉山 Unicard", amount, esunParts, [
      "玉山 e point 1 點 = 1 元。折未出帳最高 30%，拿去消費最高可折 100%。",
      rocket,
    ], esunRegs));

    const cubeParts = [{
      label: installment ? "分期只剩一般消費" : "玩數位小樹點",
      amount: pct(amount, cubeRate(installment, cubeLevel)),
      kind: "tree",
    }];
    const cubeRegs = [];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      const bonus = installment && amount >= 20000 ? 1100 : (amount >= 5000 ? 150 : 0);
      if (bonus) {
        cubeParts.push({ label: "全月滿額小樹點", amount: bonus, kind: "tree" });
        cubeRegs.push("12/23 16:00 登錄，限 4,500 名，兩檻擇一");
      }
    }
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元。玩數位要一次付清。",
      rocket,
    ], cubeRegs));

    const taishinRate = installment ? 0 : (taishinDebit ? 0.033 : 0.013);
    plans.push(plan("台新 Richart 數趣刷", amount, [{
      label: installment ? "0 利率分期不回饋" : "數趣刷台新 Point",
      amount: pct(amount, taishinRate),
      kind: "taishin",
    }], ["台新 Point 兩年效期，不能折現。", rocket], []));
    return plans;
  }

  function shopeePlans(input) {
    const { amount, installment, upSelect, cubeLevel, taishinDebit, directShop, today, includeRegister } = input;
    const plans = [];

    const esunParts = [];
    const esunRegs = [];
    let discountBase = amount;
    if (includeRegister && directShop && amount >= 999 && inRange(today, "2026-12-01", MONTH_END)) {
      esunParts.push({ label: "直營滿 999 現折", amount: 100, kind: "discount" });
      esunRegs.push("直營現折：每戶一次，全月限量，結帳當下要有折到");
      discountBase = amount - 100;
    }
    esunParts.push({
      label: installment ? "Unicard 分期回饋" : "Unicard 百大回饋",
      amount: pct(discountBase, unicardRate(installment, upSelect), 5000),
      kind: "epoint",
    });
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END) && discountBase >= 5000) {
      esunParts.push({ label: "全月滿額", amount: 300, kind: "epoint" });
      esunRegs.push("全月滿 5,000：12/30 17:00 登錄，限 2,000 名");
    }
    if (includeRegister && installment && inRange(today, "2026-12-16", MONTH_END)) {
      const bonus = bestTier(amount, [[15000, 800], [30000, 1800]]);
      if (bonus) {
        esunParts.push({ label: "狂購日分期滿額", amount: bonus, kind: "epoint" });
        esunRegs.push("狂購日：12/31 17:00 登錄，限 1,200 名，兩檻擇一");
      }
    }
    plans.push(plan("玉山 Unicard", amount, esunParts, [
      "玉山 e point 1 點 = 1 元。折未出帳最高 30%，拿去消費最高可折 100%。",
    ], esunRegs));

    const coParts = [{
      label: "聯名卡蝦幣，商城最高",
      amount: pct(amount, 0.04),
      kind: "shopee",
    }];
    const coRegs = [];
    const coNotes = ["蝦幣只能在蝦皮折抵，大約 3 個月，不能當現金。4% 是商城最高，依帳戶等級，一般賣場較低。"];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      const coin = installment && amount >= 15000 ? 2700 : (amount >= 6500 ? 650 : 0);
      const cathayOnce = inRange(today, "2026-12-16", MONTH_END)
        ? (installment && amount >= 20000 ? 1500 : (amount >= 5000 ? 200 : 0))
        : 0;
      if (coin >= cathayOnce && coin > 0) {
        coParts.push({ label: "全月加碼蝦幣", amount: coin, kind: "shopee" });
        coRegs.push("全月加碼登錄只開 12/18 16:00–23:59。沒登到就沒有。與全卡友滿額擇優");
      } else if (cathayOnce > 0) {
        coParts.push({ label: "狂購盛典刷卡金", amount: cathayOnce, kind: "cash" });
        coRegs.push("狂購盛典：12/28 16:00 登錄，限 3,000 名。與聯名卡全月加碼擇優");
      }
    }
    plans.push(plan("國泰蝦皮聯名卡", amount, coParts, coNotes, coRegs));

    const cubeParts = [{
      label: installment ? "分期只剩一般消費" : "玩數位小樹點",
      amount: pct(amount, cubeRate(installment, cubeLevel)),
      kind: "tree",
    }];
    const cubeRegs = [];
    if (includeRegister && inRange(today, "2026-12-16", MONTH_END)) {
      const bonus = installment && amount >= 20000 ? 1500 : (amount >= 5000 ? 200 : 0);
      if (bonus) {
        cubeParts.push({ label: "狂購盛典小樹點", amount: bonus, kind: "tree" });
        cubeRegs.push("12/28 16:00 登錄，限 3,000 名。一次付清才能跟玩數位疊加");
      }
    }
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元。玩數位要一次付清；分期只剩 0.3%，滿額小樹點仍可另外登錄。",
    ], cubeRegs));

    const taishinRate = installment ? 0 : (taishinDebit ? 0.033 : 0.013);
    plans.push(plan("台新 Richart 數趣刷", amount, [{
      label: installment ? "0 利率分期不回饋" : "數趣刷台新 Point",
      amount: pct(amount, taishinRate),
      kind: "taishin",
    }], ["台新 Point 兩年效期，不能折現。"], []));
    return plans;
  }

  function quotePlans(input) {
    const amount = Math.round(Number(input.amount) || 0);
    if (amount <= 0) return [];
    const today = input.today || taipeiToday();
    const payload = { ...input, amount, today };
    const builders = { momo: momoPlans, pchome: pchomePlans, coupang: coupangPlans, shopee: shopeePlans };
    const build = builders[input.platform];
    if (!build) return [];
    return build(payload).sort((a, b) => a.net - b.net || b.rebate - a.rebate);
  }

  const KIND_LABEL = {
    discount: "現折",
    cash: "刷卡金",
    epoint: "玉山 e point",
    momo: "mo幣",
    tree: "小樹點",
    taishin: "台新 Point",
    shopee: "蝦幣",
  };

  function renderList(target, plans) {
    if (!plans.length) {
      target.innerHTML = '<p class="muted">先填金額。</p>';
      return;
    }
    target.innerHTML = plans.map((item, index) => {
      const parts = item.parts.map((part) =>
        `<li>${part.label}：${part.amount.toLocaleString("zh-TW")}（${KIND_LABEL[part.kind] || part.kind}）</li>`
      ).join("");
      const regs = item.registers.map((text) => `<li>${text}</li>`).join("");
      const notes = item.notes.map((text) => `<li>${text}</li>`).join("");
      return `<article class="rebate-plan${index === 0 ? " is-best" : ""}">
        <header>
          <strong>${index === 0 ? "最大 · " : ""}${item.card}</strong>
          <span>實付後約 ${item.net.toLocaleString("zh-TW")}</span>
        </header>
        <p>現折 ${item.discount.toLocaleString("zh-TW")}　回饋 ${item.rebate.toLocaleString("zh-TW")}</p>
        <ul>${parts}</ul>
        ${regs ? `<p class="rebate-reg">要登錄</p><ul>${regs}</ul>` : ""}
        <ul class="rebate-notes">${notes}</ul>
      </article>`;
    }).join("");
  }

  function bind() {
    const amountInput = document.getElementById("amountInput");
    const openList = document.getElementById("openList");
    const standingList = document.getElementById("standingList");
    const resultCard = document.getElementById("resultCard");
    const directWrap = document.getElementById("directWrap");
    let platform = "momo";

    function current() {
      return {
        platform,
        amount: amountInput.value,
        installment: document.querySelector('input[name="pay"]:checked').value === "installment",
        upSelect: document.getElementById("upSelect").checked,
        taishinDebit: document.getElementById("taishinDebit").checked,
        directShop: document.getElementById("directShop").checked,
        cubeLevel: Number(document.getElementById("cubeLevel").value),
        today: taipeiToday(),
      };
    }

    function run() {
      const base = current();
      resultCard.hidden = false;
      renderList(openList, quotePlans({ ...base, includeRegister: true }));
      renderList(standingList, quotePlans({ ...base, includeRegister: false }));
      const stale = base.today < "2026-12-01" || base.today > "2026-12-31";
      document.getElementById("resultFoot").textContent = stale
        ? `${base.today} 已不在 2026 年 12 月，這頁的滿額活動不能再用。`
        : `${base.today} 的規則。登錄禮一個活動只能領一次，所以上面那列不能每台都加。蝦幣、台新 Point 有使用範圍，排序仍用面額，旁邊有標種類。`;
    }

    document.getElementById("platformTabs").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-platform]");
      if (!btn) return;
      platform = btn.dataset.platform;
      document.querySelectorAll("#platformTabs .tab").forEach((el) => el.classList.toggle("active", el === btn));
      directWrap.hidden = platform !== "shopee";
      if (!resultCard.hidden) run();
    });
    document.getElementById("runBtn").addEventListener("click", run);
    amountInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") run();
    });
  }

  root.quotePlans = quotePlans;
  root.taipeiToday = taipeiToday;
  if (typeof module !== "undefined" && module.exports) module.exports = { quotePlans, taipeiToday };
  if (typeof document !== "undefined" && document.getElementById("runBtn")) bind();
})(typeof window !== "undefined" ? window : globalThis);
