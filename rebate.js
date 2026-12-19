/* 2026-12 各平台回饋。首刷、新戶加碼不算。登錄禮只進「還沒領過」那一列。 */
(function (root) {
  const RULES_MONTH = "2026-12";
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

  function floorPct(amount, rate, cap) {
    const raw = Math.floor(amount * rate);
    return cap == null ? raw : Math.min(raw, cap);
  }

  function part(label, amount, kind, capText, capped) {
    return { label, amount, kind, capText: capText || "", capped: Boolean(capped) };
  }

  function bestTier(amount, tiers) {
    let best = 0;
    for (const [min, value] of tiers) {
      if (amount >= min) best = Math.max(best, value);
    }
    return best;
  }

  function plan(card, amount, parts, notes, registers) {
    const kept = parts.filter((row) => row.amount > 0);
    const discount = kept.filter((row) => row.kind === "discount").reduce((sum, row) => sum + row.amount, 0);
    const rebate = kept.filter((row) => row.kind !== "discount").reduce((sum, row) => sum + row.amount, 0);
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

  function unicardAddon(upSelect) {
    return upSelect
      ? { rate: 0.035, cap: 5000, capText: "UP選百大加碼月上限 5,000 點" }
      : { rate: 0.02, cap: 1000, capText: "簡單選百大加碼月上限 1,000 點" };
  }

  function unicardParts(amount, installment, upSelect) {
    const addon = unicardAddon(upSelect);
    const rows = [];
    if (!installment) {
      rows.push(part("Unicard 基本 1%", pct(amount, 0.01), "epoint", "基本 1% 無上限，要帳單 e 化加自動扣繳", false));
    }
    rows.push(part(
      installment ? "Unicard 分期百大加碼" : "Unicard 百大加碼",
      pct(amount, addon.rate, addon.cap),
      "epoint",
      installment ? `${addon.capText}；分期沒有基本 1%` : addon.capText,
      amount * addon.rate > addon.cap,
    ));
    return rows;
  }

  function cubeRate(installment, level) {
    if (installment) return 0.003;
    if (level === 3) return 0.033;
    if (level === 1) return 0.02;
    return 0.03;
  }

  function cubePart(amount, installment, level, creditLimit) {
    const rate = cubeRate(installment, level);
    const limit = Number(creditLimit) || 0;
    if (installment) {
      return part("分期只剩一般消費", pct(amount, rate), "tree", "分期不算玩數位，只剩 0.3%，這 0.3% 無上限", false);
    }
    const capSpend = limit > 0 ? limit + 500000 : 0;
    const capText = limit > 0
      ? `指定消費月上限是額度 ${limit.toLocaleString("zh-TW")} 加 50 萬，超過只剩 0.3%`
      : "指定消費月上限是當日額度加 50 萬，超過只剩 0.3%。沒填額度，這筆先用完整趴數";
    if (!capSpend || amount <= capSpend) {
      return part("玩數位小樹點", pct(amount, rate), "tree", capText, false);
    }
    const reward = pct(capSpend, rate) + pct(amount - capSpend, 0.003);
    return part("玩數位小樹點", reward, "tree", capText, true);
  }

  function taishinPart(amount, installment, debit, creditLimit) {
    if (installment) {
      return part("0 利率分期不回饋", 0, "taishin", "0 利率分期不回饋", false);
    }
    const rate = debit ? 0.033 : 0.013;
    const limit = Number(creditLimit) || 0;
    const capSpend = limit > 0 ? limit + 300000 : 0;
    const capText = limit > 0
      ? `加碼消費每期上限是永久額度 ${limit.toLocaleString("zh-TW")} 加 30 萬，超過只剩 0.3%`
      : "加碼消費每期上限是永久額度加 30 萬，超過只剩 0.3%。沒填額度，這筆先用完整趴數";
    if (!capSpend || amount <= capSpend) {
      return part("數趣刷台新 Point", floorPct(amount, rate), "taishin", capText, false);
    }
    const reward = floorPct(capSpend, rate) + floorPct(amount - capSpend, 0.003);
    return part("數趣刷台新 Point", reward, "taishin", capText, true);
  }

  function momoPlans(input) {
    const { amount, installment, upSelect, cubeLevel, cubeLimit, today, includeRegister } = input;
    const plans = [];

    const momoParts = [];
    const momoNotes = ["mo幣 1 點 = 1 元，momo 結帳可全額抵。2026 年 10 月到 2027 年 1 月帳單，每期上限 2,000，同帳單多台共用。"];
    const momoRegs = [];
    if (!installment) {
      const coin = pct(amount, 0.03, 2000);
      momoParts.push(part("站內 mo幣 3%", coin, "momo", "每期帳單上限 2,000 mo幣，約刷滿 66,667 就到頂", amount * 0.03 > 2000));
    } else {
      momoNotes.push("分期沒有這 3% mo幣。");
      if (includeRegister && inRange(today, "2026-12-10", MONTH_END)) {
        const bonus = bestTier(amount, [[10000, 700], [25000, 1800]]);
        if (bonus) {
          momoParts.push(part("分期滿額刷卡金", bonus, "cash", "每戶一次，兩檻擇一", false));
          momoRegs.push("12/23 15:00 起登錄，限 200 名，兩檻擇一，每戶一次");
        }
      }
    }
    plans.push(plan("富邦 momo 卡", amount, momoParts, momoNotes, momoRegs));

    const esunParts = unicardParts(amount, installment, upSelect);
    const esunNotes = ["玉山 e point 1 點 = 1 元。折未出帳最高 30%，拿去消費最高可折 100%。"];
    const esunRegs = [];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      const bonusCoin = pct(amount, 0.06, 500);
      esunParts.push(part("全月 6% mo幣", bonusCoin, "momo", "整戶上限 500 mo幣", amount * 0.06 > 500));
      esunRegs.push("6% mo幣：12/30 10:00 登錄，限 3,000 名，整戶上限 500");
    }
    if (includeRegister && installment && inRange(today, "2026-12-16", MONTH_END) && amount >= 20000) {
      esunParts.push(part("桃金日分期滿額", 1500, "epoint", "每戶一次，上限 1,500 點", false));
      esunRegs.push("桃金日：12/29 17:00 登錄，限 1,000 名，每戶一次");
    }
    plans.push(plan("玉山 Unicard", amount, esunParts, esunNotes, esunRegs));

    const cubeParts = [cubePart(amount, installment, cubeLevel, cubeLimit)];
    const cubeRegs = [];
    if (includeRegister && inRange(today, "2026-12-16", MONTH_END)) {
      const bonus = installment && amount >= 25000 ? 1500 : (amount >= 5000 ? 150 : 0);
      if (bonus) {
        cubeParts.push(part("刷卡優惠小樹點", bonus, "tree", "每戶一次，兩檻擇一", false));
        cubeRegs.push("12/30 16:00 登錄，限 3,000 名，兩檻擇一");
      }
    }
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元，國泰指定通路折抵，不能換現金。玩數位要一次付清。",
    ], cubeRegs));
    plans.push(plan("台新 Richart 數趣刷", amount, [taishinPart(amount, installment, input.taishinDebit, input.taishinLimit)], [
      "台新 Point 兩年效期，不能折現。沒設帳戶扣繳只有 1.3%。",
    ], []));
    return plans;
  }

  function pchomePlans(input) {
    const { amount, installment, cubeLevel, cubeLimit, taishinDebit, taishinLimit, today, includeRegister } = input;
    const plans = [];

    const cubeParts = [cubePart(amount, installment, cubeLevel, cubeLimit)];
    const cubeRegs = [];
    if (includeRegister && inRange(today, "2026-12-16", MONTH_END)) {
      const bonus = installment && amount >= 25000 ? 1500 : (amount >= 5000 ? 150 : 0);
      if (bonus) {
        cubeParts.push(part("刷卡優惠小樹點", bonus, "tree", "每戶一次，兩檻擇一", false));
        cubeRegs.push("12/30 16:00 登錄，限 2,000 名，兩檻擇一");
      }
    }
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元。購物車裡有儲值或電子票券，整筆只剩 0.3%。",
    ], cubeRegs));

    const esunParts = [];
    const esunRegs = [];
    const esunNotes = ["PChome 不在 Unicard 百大電商名單，這裡用 U Bear 網購回饋。刷卡金是帳單折抵。"];
    if (!installment) {
      esunParts.push(part("U Bear 基本刷卡金 1%", floorPct(amount, 0.01), "cash", "基本 1% 無上限，要電子帳單加自動扣繳", false));
      const addon = floorPct(amount, 0.02, 150);
      esunParts.push(part("U Bear 網路加碼 2%", addon, "cash", "加碼 2% 每期上限 150，約刷滿 7,500 就到頂", amount * 0.02 > 150));
    } else {
      const addon = floorPct(amount, 0.02, 150);
      esunParts.push(part("U Bear 分期網路加碼 2%", addon, "cash", "分期沒有基本 1%；加碼每期上限 150", amount * 0.02 > 150));
    }
    if (includeRegister && inRange(today, "2026-12-14", MONTH_END)) {
      const bonus = installment
        ? bestTier(amount, [[12000, 900], [30000, 2000]])
        : bestTier(amount, [[12000, 900]]);
      if (bonus) {
        esunParts.push(part("24 力會員日", bonus, "epoint", "每戶擇優一次", false));
        esunRegs.push("24 力：12/29 14:00 登錄，限 1,000 名，每戶擇優一次");
      }
    }
    if (includeRegister && installment && amount >= 60000 && inRange(today, "2026-12-01", MONTH_END)) {
      esunParts.push(part("全月累積分期", 2000, "epoint", "每戶一次，上限 2,000 點", false));
      esunRegs.push("累積分期滿 6 萬：只能 12/31 14:00–23:59 登錄，限 300 名。這一筆自己就要滿 6 萬才算進去");
    }
    plans.push(plan("玉山 U Bear", amount, esunParts, esunNotes, esunRegs));

    plans.push(plan("台新 Richart 數趣刷", amount, [taishinPart(amount, installment, taishinDebit, taishinLimit)], [
      "台新 Point 兩年效期，到 Richart Life 兌換，不能折現。沒設帳戶扣繳只有 1.3%。",
    ], []));
    return plans;
  }

  function coupangPlans(input) {
    const { amount, installment, upSelect, cubeLevel, cubeLimit, taishinDebit, taishinLimit, today, includeRegister } = input;
    const plans = [];
    const rocket = "只算火箭速配。火箭跨境、酷澎商城不算，跨境還會另收國外交易服務費。";

    const esunParts = unicardParts(amount, installment, upSelect);
    const esunRegs = [];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      if (amount >= 10000) {
        esunParts.push(part("全月累積 6%", pct(amount, 0.06, 1200), "epoint", "滿 1 萬這檔上限 1,200 點", amount * 0.06 > 1200));
        esunRegs.push("全月累積：12/24 與 12/28 各開一波登錄。這一筆自己滿 1 萬才用 6%");
      } else if (amount >= 4000) {
        esunParts.push(part("全月累積 4%", pct(amount, 0.04, 300), "epoint", "滿 4,000 這檔上限 300 點", amount * 0.04 > 300));
        esunRegs.push("全月累積：12/24 與 12/28 各開一波登錄。這一筆自己滿 4,000 才用 4%");
      }
    }
    if (includeRegister && installment && inRange(today, "2026-12-14", MONTH_END) && amount >= 38000) {
      esunParts.push(part("年末分期滿額", 1600, "epoint", "每戶一次，上限 1,600 點", false));
      esunRegs.push("分期滿 3.8 萬：12/29 13:00 登錄，限 500 名");
    }
    plans.push(plan("玉山 Unicard", amount, esunParts, [
      "玉山 e point 1 點 = 1 元。折未出帳最高 30%，拿去消費最高可折 100%。",
      rocket,
    ], esunRegs));

    const cubeParts = [cubePart(amount, installment, cubeLevel, cubeLimit)];
    const cubeRegs = [];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      const bonus = installment && amount >= 20000 ? 1100 : (amount >= 5000 ? 150 : 0);
      if (bonus) {
        cubeParts.push(part("全月滿額小樹點", bonus, "tree", "每戶一次，兩檻擇一", false));
        cubeRegs.push("12/23 16:00 登錄，限 4,500 名，兩檻擇一");
      }
    }
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元。玩數位要一次付清。",
      rocket,
    ], cubeRegs));

    plans.push(plan("台新 Richart 數趣刷", amount, [taishinPart(amount, installment, taishinDebit, taishinLimit)], [
      "台新 Point 兩年效期，不能折現。",
      rocket,
    ], []));
    return plans;
  }

  function shopeePlans(input) {
    const { amount, installment, upSelect, cubeLevel, cubeLimit, taishinDebit, taishinLimit, directShop, today, includeRegister } = input;
    const plans = [];

    const esunParts = [];
    const esunRegs = [];
    let discountBase = amount;
    if (includeRegister && directShop && amount >= 999 && inRange(today, "2026-12-01", MONTH_END)) {
      esunParts.push(part("直營滿 999 現折", 100, "discount", "每戶一次，全月限量 10,000 名", false));
      esunRegs.push("直營現折：每戶一次，全月限量，結帳當下要有折到");
      discountBase = amount - 100;
    }
    esunParts.push(...unicardParts(discountBase, installment, upSelect));
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END) && discountBase >= 5000) {
      esunParts.push(part("全月滿額", 300, "epoint", "每戶一次，上限 300 點", false));
      esunRegs.push("全月滿 5,000：12/30 17:00 登錄，限 2,000 名");
    }
    if (includeRegister && installment && inRange(today, "2026-12-16", MONTH_END)) {
      const bonus = bestTier(amount, [[15000, 800], [30000, 1800]]);
      if (bonus) {
        esunParts.push(part("狂購日分期滿額", bonus, "epoint", "每戶一次，兩檻擇一", false));
        esunRegs.push("狂購日：12/31 17:00 登錄，限 1,200 名，兩檻擇一");
      }
    }
    plans.push(plan("玉山 Unicard", amount, esunParts, [
      "玉山 e point 1 點 = 1 元。折未出帳最高 30%，拿去消費最高可折 100%。",
    ], esunRegs));

    const mallRate = amount >= 3000 ? 0.04 : 0.03;
    const coParts = [part(
      mallRate === 0.04 ? "聯名卡蝦幣，商城最高" : "聯名卡蝦幣，商城未滿 3,000",
      pct(amount, mallRate),
      "shopee",
      "國泰全站加碼帳單年度上限 20,000 蝦幣；當月累積未滿 3,000 時國泰只給 1%",
      false,
    )];
    const coRegs = [];
    const coNotes = ["蝦幣只能在蝦皮折抵，大約 3 個月，不能當現金。4% 是商城、且當月累積滿 3,000 的最高值。"];
    if (includeRegister && inRange(today, "2026-12-01", MONTH_END)) {
      const coin = installment && amount >= 15000 ? 2700 : (amount >= 6500 ? 650 : 0);
      const cathayOnce = inRange(today, "2026-12-16", MONTH_END)
        ? (installment && amount >= 20000 ? 1500 : (amount >= 5000 ? 200 : 0))
        : 0;
      if (coin >= cathayOnce && coin > 0) {
        coParts.push(part("全月加碼蝦幣", coin, "shopee", "每戶一次，上限 2,700 蝦幣", false));
        coRegs.push("全月加碼登錄只開 12/18 16:00–23:59。沒登到就沒有。與全卡友滿額擇優");
      } else if (cathayOnce > 0) {
        coParts.push(part("狂購盛典刷卡金", cathayOnce, "cash", "每戶一次，兩檻擇一", false));
        coRegs.push("狂購盛典：12/28 16:00 登錄，限 3,000 名。與聯名卡全月加碼擇優");
      }
    }
    plans.push(plan("國泰蝦皮聯名卡", amount, coParts, coNotes, coRegs));

    const cubeParts = [cubePart(amount, installment, cubeLevel, cubeLimit)];
    const cubeRegs = [];
    if (includeRegister && inRange(today, "2026-12-16", MONTH_END)) {
      const bonus = installment && amount >= 20000 ? 1500 : (amount >= 5000 ? 200 : 0);
      if (bonus) {
        cubeParts.push(part("狂購盛典小樹點", bonus, "tree", "每戶一次，兩檻擇一", false));
        cubeRegs.push("12/28 16:00 登錄，限 3,000 名。一次付清才能跟玩數位疊加");
      }
    }
    plans.push(plan("國泰 CUBE", amount, cubeParts, [
      "小樹點 1 點 = 1 元。玩數位要一次付清；分期只剩 0.3%，滿額小樹點仍可另外登錄。",
    ], cubeRegs));

    plans.push(plan("台新 Richart 數趣刷", amount, [taishinPart(amount, installment, taishinDebit, taishinLimit)], [
      "台新 Point 兩年效期，不能折現。",
    ], []));
    return plans;
  }

  function membershipRows(amount, net) {
    const vip = pct(amount, 0.04, 600);
    return [
      { id: "none", label: "沒會員", extra: 0, net, note: "只有信用卡回饋" },
      { id: "mopro", label: "moPro", extra: 0, net, note: "這筆不加趴。每月固定 50 mo點，不跟這一筆走" },
      { id: "vip", label: "moPro VIP", extra: vip, net: net - vip, note: vip < amount * 0.04 ? "4% mo幣，這筆已碰到月上限 600" : "4% mo幣，月上限 600、年上限 7,200" },
    ];
  }

  function taipeiWeekday(today) {
    return new Date(`${today}T12:00:00+08:00`).getDay();
  }

  function giftOpen(gift, today) {
    if (gift.spendStart && today < gift.spendStart) return false;
    if (gift.spendEnd && today > gift.spendEnd) return false;
    if (gift.registerEnd && today > gift.registerEnd) return false;
    if (gift.dates && !gift.dates.includes(today)) return false;
    if (gift.weekday != null && taipeiWeekday(today) !== gift.weekday) return false;
    return true;
  }

  function giftValue(gift, amount, installment) {
    if (gift.installment && !installment) return 0;
    if (gift.lumpOnly && installment) return 0;
    if (amount < (gift.min || 0)) return 0;
    if (gift.rate) return gift.floor ? floorPct(amount, gift.rate, gift.cap) : pct(amount, gift.rate, gift.cap);
    if (gift.tiers) return bestTier(amount, gift.tiers);
    return gift.amount || 0;
  }

  const EXTRA_GIFTS = [
    { platform: "momo", bank: "永豐", name: "全月分期滿額", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[5000, 250], [20000, 1200], [50000, 4000]], group: "best" },
    { platform: "momo", bank: "永豐", name: "桃金日", installment: true, spendStart: "2026-12-19", spendEnd: "2026-12-22", registerEnd: "2026-12-31", min: 100000, amount: 10000, group: "best" },
    { platform: "momo", bank: "聯邦", name: "單筆滿額", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-23", min: 3000, amount: 250, group: "best" },
    { platform: "momo", bank: "聯邦", name: "桃金日前累積", spendStart: "2026-12-19", spendEnd: "2026-12-22", registerEnd: "2026-12-29", min: 6000, amount: 300, group: "best" },
    { platform: "momo", bank: "聯邦", name: "分期累積加碼", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-28", min: 50000, rate: 0.01, cap: 1000, group: "stack", stackCap: 4000 },
    { platform: "momo", bank: "第一", name: "全月回饋", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, rate: 0.10, cap: 500, floor: true, group: "stack" },
    { platform: "momo", bank: "第一", name: "全月分期加碼", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 10000, rate: 0.02, cap: 1500, floor: true, group: "stack" },
    { platform: "momo", bank: "合庫", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[5000, 300], [16000, 1000]], group: "best" },
    { platform: "momo", bank: "星展", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[8000, 500], [20000, 1212]], group: "best" },
    { platform: "momo", bank: "星展", name: "週二分期", installment: true, weekday: 2, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 6000, amount: 600, group: "best" },
    { platform: "momo", bank: "兆豐", name: "全月累積", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, amount: 200, group: "best" },
    { platform: "momo", bank: "兆豐", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 40000, amount: 2500, group: "best" },
    { platform: "momo", bank: "兆豐", name: "檔期分期", installment: true, spendStart: "2026-12-19", spendEnd: "2026-12-22", registerEnd: "2026-12-31", min: 8000, amount: 600, group: "best" },
    { platform: "momo", bank: "華南", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 20000, amount: 1200, group: "best" },
    { platform: "momo", bank: "凱基", name: "全月 1.5%", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, rate: 0.015, cap: 500, group: "best" },
    { platform: "momo", bank: "遠東", name: "指定日滿額", dates: ["2026-12-02", "2026-12-12", "2026-12-22"], registerEnd: "2026-12-23", min: 12121, amount: 1212, group: "best" },
    { platform: "momo", bank: "遠東", name: "快樂卡 5%", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", rate: 0.05, cap: 300, group: "best" },
    { platform: "momo", bank: "滙豐", name: "分期刷刷樂", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[66000, 1500], [220000, 5500], [550000, 15000]], group: "stack" },

    { platform: "pchome", bank: "富邦", name: "第四季分期滿額", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[6000, 600], [15000, 1500], [30000, 4500]], group: "best" },
    { platform: "pchome", bank: "永豐", name: "全月分期滿額", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[5000, 200], [15000, 750], [25000, 1500]], group: "best" },
    { platform: "pchome", bank: "永豐", name: "24 力", installment: true, spendStart: "2026-12-16", spendEnd: "2026-12-24", registerEnd: "2026-12-31", tiers: [[14000, 1100], [28000, 2800]], group: "best" },
    { platform: "pchome", bank: "聯邦", name: "全月累積", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-29", min: 5000, amount: 250, group: "best" },
    { platform: "pchome", bank: "第一", name: "常態滿額", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 1000, rate: 0.03, cap: 1000, floor: true, group: "stack" },
    { platform: "pchome", bank: "第一", name: "分期加碼", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 10000, rate: 0.02, cap: 1500, floor: true, group: "stack" },
    { platform: "pchome", bank: "合庫", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[5000, 300], [16000, 1000]], group: "best" },
    { platform: "pchome", bank: "星展", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[7000, 600], [50000, 4000]], group: "best" },
    { platform: "pchome", bank: "星展", name: "週日星展日", installment: true, weekday: 0, spendStart: "2026-12-06", spendEnd: "2026-12-27", registerEnd: "2026-12-31", min: 5000, amount: 500, group: "best" },
    { platform: "pchome", bank: "兆豐", name: "全月累積", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, amount: 200, group: "best" },
    { platform: "pchome", bank: "兆豐", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 40000, amount: 2500, group: "best" },
    { platform: "pchome", bank: "兆豐", name: "檔期分期", installment: true, spendStart: "2026-12-18", spendEnd: "2026-12-25", registerEnd: "2026-12-31", min: 8000, amount: 600, group: "best" },
    { platform: "pchome", bank: "凱基", name: "全月 1.5%", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, rate: 0.015, cap: 500, group: "best" },
    { platform: "pchome", bank: "中信", name: "結帳現折", spendStart: "2026-12-01", spendEnd: "2026-12-31", min: 2000, amount: 100, kind: "discount", group: "stack" },
    { platform: "pchome", bank: "遠東", name: "指定日滿額", dates: ["2026-12-02", "2026-12-12", "2026-12-22"], registerEnd: "2026-12-23", min: 12121, amount: 1212, group: "best" },
    { platform: "pchome", bank: "滙豐", name: "分期刷刷樂", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[66000, 1500], [220000, 5500], [550000, 15000]], group: "stack" },

    { platform: "coupang", bank: "富邦", name: "第四季滿額", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[6000, 600], [15000, 1500], [30000, 4500]], group: "best" },
    { platform: "coupang", bank: "永豐", name: "全月分期滿額", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[5000, 300], [15000, 1100]], group: "best" },
    { platform: "coupang", bank: "聯邦", name: "單筆滿額", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-23", min: 1200, amount: 100, group: "best" },
    { platform: "coupang", bank: "聯邦", name: "全月 95 折", spendStart: "2026-12-01", spendEnd: "2026-12-31", min: 3000, rate: 0.05, cap: 1000, kind: "discount", group: "stack" },
    { platform: "coupang", bank: "第一", name: "全月回饋", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, rate: 0.10, cap: 500, floor: true, group: "stack" },
    { platform: "coupang", bank: "第一", name: "全月分期加碼", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 10000, rate: 0.02, cap: 1500, floor: true, group: "stack" },
    { platform: "coupang", bank: "兆豐", name: "全月累積", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, amount: 200, group: "best" },
    { platform: "coupang", bank: "兆豐", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 40000, amount: 2500, group: "best" },
    { platform: "coupang", bank: "兆豐", name: "檔期分期", installment: true, spendStart: "2026-12-18", spendEnd: "2026-12-25", registerEnd: "2026-12-31", min: 8000, amount: 600, group: "best" },
    { platform: "coupang", bank: "遠東", name: "指定日滿額", dates: ["2026-12-02", "2026-12-12", "2026-12-22"], registerEnd: "2026-12-23", min: 12121, amount: 1212, group: "best" },
    { platform: "coupang", bank: "遠東", name: "快樂卡 5%", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", rate: 0.05, cap: 300, group: "best" },
    { platform: "coupang", bank: "滙豐", name: "分期刷刷樂", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[66000, 1500], [220000, 5500], [550000, 15000]], group: "stack" },

    { platform: "shopee", bank: "富邦", name: "第四季分期滿額", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[6000, 600], [15000, 1500], [30000, 4500]], group: "best" },
    { platform: "shopee", bank: "永豐", name: "全月分期滿額", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[3000, 150], [13000, 700], [24000, 1500]], group: "best" },
    { platform: "shopee", bank: "永豐", name: "商城狂購日", installment: true, spendStart: "2026-12-18", spendEnd: "2026-12-25", registerEnd: "2026-12-31", tiers: [[15000, 1200], [30000, 3000]], group: "best" },
    { platform: "shopee", bank: "聯邦", name: "單筆滿額", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-23", min: 1200, amount: 100, group: "best" },
    { platform: "shopee", bank: "聯邦", name: "全月累積", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-29", min: 6000, amount: 300, group: "best" },
    { platform: "shopee", bank: "聯邦", name: "商城狂購", spendStart: "2026-12-18", spendEnd: "2026-12-25", registerEnd: "2027-01-04", min: 15000, amount: 800, group: "best" },
    { platform: "shopee", bank: "第一", name: "全月回饋", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, rate: 0.10, cap: 500, floor: true, group: "stack" },
    { platform: "shopee", bank: "第一", name: "全月分期加碼", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 10000, rate: 0.02, cap: 1500, floor: true, group: "stack" },
    { platform: "shopee", bank: "星展", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[6000, 500], [36000, 3000]], group: "best" },
    { platform: "shopee", bank: "星展", name: "商城狂歡日", installment: true, spendStart: "2026-12-18", spendEnd: "2026-12-25", registerEnd: "2026-12-31", min: 25000, amount: 2500, group: "best" },
    { platform: "shopee", bank: "星展", name: "商城折扣碼", spendStart: "2026-12-01", spendEnd: "2026-12-31", min: 3000, amount: 220, kind: "discount", group: "stack" },
    { platform: "shopee", bank: "兆豐", name: "全月累積", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, amount: 200, group: "best" },
    { platform: "shopee", bank: "兆豐", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 40000, amount: 2500, group: "best" },
    { platform: "shopee", bank: "兆豐", name: "檔期分期", installment: true, spendStart: "2026-12-18", spendEnd: "2026-12-25", registerEnd: "2026-12-31", min: 8000, amount: 600, group: "best" },
    { platform: "shopee", bank: "華南", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 6000, amount: 300, group: "best" },
    { platform: "shopee", bank: "凱基", name: "全月 1.5%", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 5000, rate: 0.015, cap: 500, group: "best" },
    { platform: "shopee", bank: "遠東", name: "全月分期", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[30000, 600], [60000, 2000]], group: "best" },
    { platform: "shopee", bank: "遠東", name: "週二分期", installment: true, weekday: 2, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", min: 20000, amount: 2000, group: "best" },
    { platform: "shopee", bank: "遠東", name: "指定日滿額", dates: ["2026-12-02", "2026-12-12", "2026-12-22"], registerEnd: "2026-12-23", min: 12121, amount: 1212, group: "best" },
    { platform: "shopee", bank: "遠東", name: "快樂卡 5%", spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", rate: 0.05, cap: 300, group: "best" },
    { platform: "shopee", bank: "滙豐", name: "分期刷刷樂", installment: true, spendStart: "2026-12-01", spendEnd: "2026-12-31", registerEnd: "2026-12-31", tiers: [[66000, 1500], [220000, 5500], [550000, 15000]], group: "stack" },
  ];

  function extraBankPlans(input, rules) {
    if (!rules || !rules.banks) return [];
    const shown = new Set(
      ({ momo: ["富邦", "玉山", "國泰", "台新"], pchome: ["玉山", "國泰", "台新"], coupang: ["玉山", "國泰", "台新"], shopee: ["玉山", "國泰", "台新"] })[input.platform] || [],
    );
    return rules.banks.filter((bank) => !shown.has(bank)).map((bank) => {
      const parts = [];
      const registers = [];
      const notes = ["這張卡只算這筆看得到的滿額禮和結帳現折。常態刷卡趴數這次沒有另外加總。累積門檻要這一筆自己就達到才算進去。"];
      if (input.includeRegister) {
        const hits = EXTRA_GIFTS.filter((gift) => gift.platform === input.platform && gift.bank === bank && giftOpen(gift, input.today))
          .map((gift) => ({ gift, value: giftValue(gift, input.amount, input.installment) }))
          .filter((row) => row.value > 0);
        const best = hits.filter((row) => row.gift.group === "best").sort((a, b) => b.value - a.value)[0];
        const stacked = hits.filter((row) => row.gift.group === "stack");
        const chosen = stacked.concat(best ? [best] : []);
        const caps = chosen.map((row) => row.gift.stackCap).filter((cap) => cap > 0);
        let stackLeft = caps.length ? Math.min(...caps) : Infinity;
        for (const row of chosen) {
          const value = Math.min(row.value, stackLeft);
          if (value <= 0) continue;
          parts.push(part(row.gift.name, value, row.gift.kind || "cash", row.gift.name, row.gift.cap != null && row.value >= row.gift.cap));
          registers.push(`${row.gift.name}：${row.gift.registerEnd ? `${row.gift.registerEnd} 前可登錄` : "結帳當下使用"}`);
          if (Number.isFinite(stackLeft)) stackLeft -= value;
        }
      }
      if (!parts.length) notes.push(input.includeRegister ? "今天這筆金額還沒碰到可算的滿額禮。" : "登錄禮已領過時，這張卡這次沒有另外加總的常態回饋。");
      return plan(bank, input.amount, parts, notes, registers);
    });
  }

  function quotePlans(input) {
    const amount = Math.round(Number(input.amount) || 0);
    if (amount <= 0) return [];
    const today = input.today || taipeiToday();
    const rulesMonth = input.rulesMonth || RULES_MONTH;
    if (today.slice(0, 7) !== rulesMonth) return [];
    const payload = { ...input, amount, today };
    const builders = { momo: momoPlans, pchome: pchomePlans, coupang: coupangPlans, shopee: shopeePlans };
    const build = builders[input.platform];
    if (!build) return [];
    let plans = build(payload).concat(extraBankPlans(payload, input.rules));
    if (input.platform === "momo") {
      const membership = input.membership || "none";
      plans = plans.map((item) => {
        const rows = membershipRows(amount, item.net);
        const chosen = rows.find((row) => row.id === membership) || rows[0];
        const vipPart = chosen.extra
          ? [part("moPro VIP 4% mo幣", chosen.extra, "momo", "月上限 600、年上限 7,200", amount * 0.04 > 600)]
          : [];
        return {
          ...item,
          rebate: item.rebate + chosen.extra,
          net: chosen.net,
          parts: item.parts.concat(vipPart),
          memberships: rows,
        };
      });
    }
    return plans.sort((a, b) => a.net - b.net || b.rebate - a.rebate);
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
      const parts = item.parts.map((row) => {
        const cap = row.capText ? `，上限：${row.capText}${row.capped ? "，這筆已碰到上限" : ""}` : "";
        return `<li>${row.label}：${row.amount.toLocaleString("zh-TW")}（${KIND_LABEL[row.kind] || row.kind}${cap}）</li>`;
      }).join("");
      const members = (item.memberships || []).map((row) =>
        `<li>${row.label}：實付後約 ${row.net.toLocaleString("zh-TW")}。${row.note}</li>`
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
        ${members ? `<p class="rebate-reg">會員價</p><ul>${members}</ul>` : ""}
        ${regs ? `<p class="rebate-reg">要登錄</p><ul>${regs}</ul>` : ""}
        <ul class="rebate-notes">${notes}</ul>
      </article>`;
    }).join("");
  }

  function registerStatus(row, today) {
    if (row.status) return row.status;
    if (row.spendStart && today < row.spendStart) return "消費日還沒到";
    if (row.registerEnd && today > row.registerEnd) return "登錄已截止";
    if (row.spendEnd && today > row.spendEnd) return "消費日已過，只適用已刷的單";
    if (row.registerStart && today < row.registerStart) return "登錄還沒開";
    if (!row.registerStart && !row.registerEnd) return "免登錄";
    return "現在可以登錄";
  }

  function bind() {
    const amountInput = document.getElementById("amountInput");
    const openList = document.getElementById("openList");
    const standingList = document.getElementById("standingList");
    const resultCard = document.getElementById("resultCard");
    const directWrap = document.getElementById("directWrap");
    const memberWrap = document.getElementById("memberWrap");
    let platform = "momo";
    let registerPlatform = "momo";
    let rules = null;

    function current() {
      return {
        platform,
        amount: amountInput.value,
        installment: document.querySelector('input[name="pay"]:checked').value === "installment",
        upSelect: document.getElementById("upSelect").checked,
        taishinDebit: document.getElementById("taishinDebit").checked,
        directShop: document.getElementById("directShop").checked,
        cubeLevel: Number(document.getElementById("cubeLevel").value),
        cubeLimit: document.getElementById("cubeLimit").value,
        taishinLimit: document.getElementById("taishinLimit").value,
        membership: document.getElementById("membership").value,
        today: taipeiToday(),
        rulesMonth: rules ? rules.month : "",
      };
    }

    function rulesStale(today) {
      return !rules || rules.month !== today.slice(0, 7);
    }

    function renderRegisters() {
      const box = document.getElementById("registerList");
      if (!rules) {
        box.innerHTML = '<p class="muted">登錄資料還沒載入。</p>';
        return;
      }
      const today = taipeiToday();
      const labels = { momo: "momo", pchome: "PChome", coupang: "酷澎", shopee: "蝦皮" };
      const rows = (rules.registrations || []).filter((row) => row.platform === registerPlatform);
      const banks = rules.banks && rules.banks.length ? rules.banks : [...new Set(rows.map((row) => row.bank))];
      box.innerHTML = `<h2 class="rebate-result-title">${labels[registerPlatform] || registerPlatform}</h2>` + banks.map((bank) => {
        const items = rows.filter((row) => row.bank === bank);
        if (!items.length) return "";
        return `<section class="rebate-bank"><h3>${bank}</h3>` + items.map((row) => `<article class="rebate-plan">
          <header><strong>${row.name}</strong><span>${registerStatus(row, today)}</span></header>
          <ul>
            <li>消費：${row.spend}</li>
            <li>登錄：${row.register}</li>
            <li>名額：${row.quota}</li>
            <li>條件：${row.condition}</li>
          </ul>
        </article>`).join("") + `</section>`;
      }).join("");
    }

    function renderBest(plans, base) {
      const box = document.getElementById("bestRebate");
      const best = plans[0];
      if (!best) {
        box.textContent = "";
        return;
      }
      const lines = [`登錄後最多回饋：${best.card}，回饋 ${best.rebate.toLocaleString("zh-TW")}，實付後約 ${best.net.toLocaleString("zh-TW")}`];
      if (base.platform === "momo" && best.memberships) {
        lines.push(best.memberships.map((row) => `${row.label}實付後約 ${row.net.toLocaleString("zh-TW")}`).join("　"));
      }
      box.innerHTML = lines.map((line) => `<div>${line}</div>`).join("");
    }

    function run() {
      const base = current();
      resultCard.hidden = false;
      if (!rules) {
        openList.innerHTML = "";
        standingList.innerHTML = "";
        document.getElementById("bestRebate").textContent = "";
        document.getElementById("resultFoot").textContent = "規則檔還沒載入，先重新整理。";
        return;
      }
      if (rulesStale(base.today)) {
        openList.innerHTML = "";
        standingList.innerHTML = "";
        document.getElementById("bestRebate").textContent = "";
        document.getElementById("resultFoot").textContent =
          `${base.today} 的規則還沒更新。每月 1 號會檢查規則檔，沒換成當月之前不算上個月的滿額。`;
        return;
      }
      const openPlans = quotePlans({ ...base, includeRegister: true, rules });
      renderList(openList, openPlans);
      renderList(standingList, quotePlans({ ...base, includeRegister: false, rules }));
      renderBest(openPlans, base);
      document.getElementById("resultFoot").textContent =
        `${base.today} 的規則，規則檔 ${rules.month}，整理日 ${rules.updated}。登錄禮一個活動只能領一次。上限已算進回饋，碰到的會標出來。商品頁登記送的 mo點要過鑑賞期才入帳，當下不能折抵，所以沒有算進這次實付。`;
    }

    document.getElementById("viewTabs").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-view]");
      if (!btn) return;
      const view = btn.dataset.view;
      document.querySelectorAll("#viewTabs .tab").forEach((el) => el.classList.toggle("active", el === btn));
      document.getElementById("calcView").hidden = view !== "calc";
      document.getElementById("registerView").hidden = view !== "register";
      resultCard.hidden = view !== "calc" || resultCard.dataset.ready !== "1";
      if (view === "register") renderRegisters();
    });

    document.getElementById("registerPlatformTabs").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-register-platform]");
      if (!btn) return;
      registerPlatform = btn.dataset.registerPlatform;
      document.querySelectorAll("#registerPlatformTabs .tab").forEach((el) => el.classList.toggle("active", el === btn));
      renderRegisters();
    });

    function applySharedQuery() {
      const query = new URLSearchParams(location.search);
      const amount = query.get("amount");
      if (!amount) return false;
      platform = query.get("platform") || "momo";
      amountInput.value = amount;
      document.querySelectorAll("#platformTabs .tab").forEach((el) => {
        el.classList.toggle("active", el.dataset.platform === platform);
      });
      directWrap.hidden = platform !== "shopee";
      memberWrap.hidden = platform !== "momo";
      const pay = query.get("pay") === "installment" ? "installment" : "lump";
      document.querySelector(`input[name="pay"][value="${pay}"]`).checked = true;
      if (query.get("membership")) document.getElementById("membership").value = query.get("membership");
      return query.get("autorun") === "1";
    }

    const sharedAutorun = applySharedQuery();

        fetch("rebate-rules.json?v=4")
      .then((res) => res.json())
      .then((data) => {
        rules = data;
        renderRegisters();
        if (sharedAutorun) {
          resultCard.dataset.ready = "1";
          run();
        }
      })
      .catch(() => {
        rules = null;
      });

    document.getElementById("platformTabs").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-platform]");
      if (!btn) return;
      platform = btn.dataset.platform;
      document.querySelectorAll("#platformTabs .tab").forEach((el) => el.classList.toggle("active", el === btn));
      directWrap.hidden = platform !== "shopee";
      memberWrap.hidden = platform !== "momo";
      if (!resultCard.hidden) run();
    });
    document.getElementById("runBtn").addEventListener("click", () => {
      resultCard.dataset.ready = "1";
      run();
    });
    amountInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        resultCard.dataset.ready = "1";
        run();
      }
    });
  }

  root.quotePlans = quotePlans;
  root.taipeiToday = taipeiToday;
  function shortcutText(amount, rules, today) {
    const day = today || taipeiToday();
    const base = {
      platform: "momo",
      amount,
      upSelect: true,
      taishinDebit: true,
      cubeLevel: 2,
      membership: "none",
      today: day,
      rulesMonth: rules && rules.month,
      rules,
    };
    if (!rules || day.slice(0, 7) !== rules.month) {
      return `${day} 的回饋規則還沒換成當月，先不算上個月的滿額。`;
    }
    const lines = [`momo 促銷價 ${Math.round(Number(amount) || 0).toLocaleString("zh-TW")}`];
    for (const [label, installment] of [["一次付清", false], ["分期", true]]) {
      const open = quotePlans({ ...base, installment, includeRegister: true })[0];
      const standing = quotePlans({ ...base, installment, includeRegister: false })[0];
      if (!open) continue;
      lines.push(`${label}最優惠：${open.card}，實付後約 ${open.net.toLocaleString("zh-TW")}`);
      if (open.memberships) {
        lines.push(open.memberships.map((row) => `${row.label} ${row.net.toLocaleString("zh-TW")}`).join("　"));
      }
      if (standing) lines.push(`${label}若登錄禮已領過：${standing.card}，實付後約 ${standing.net.toLocaleString("zh-TW")}`);
    }
    lines.push("上限已算進回饋。商品頁登記送的 mo點沒有算進這次實付。");
    return lines.join("\n");
  }

  function parseMomoPrice(text) {
    const source = String(text || "");
    const patterns = [
      /"formContent"\s*:\s*"([\d,]+)元"/,
      /"formPriceContent"\s*:\s*\{[\s\S]{0,180}?"price"\s*:\s*"([\d,]+)"/,
      /促銷價[\s\S]{0,220}?\$\s*(?:<!--\s*-->)?\s*([\d,]{3,})/,
      /"(?:promoPrice|salePrice|goodsPrice)"\s*:\s*"?([\d,]+)/,
    ];
    for (const pattern of patterns) {
      const match = source.match(pattern);
      const amount = match ? Number(match[1].replace(/,/g, "")) : 0;
      if (amount >= 100) return amount;
    }
    return 0;
  }

  root.shortcutText = shortcutText;
  root.parseMomoPrice = parseMomoPrice;
  if (typeof module !== "undefined" && module.exports) module.exports = { quotePlans, taipeiToday, shortcutText, parseMomoPrice };
  if (typeof document !== "undefined" && document.getElementById("runBtn")) bind();
})(typeof window !== "undefined" ? window : globalThis);
