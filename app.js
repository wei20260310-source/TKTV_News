(function () {
  "use strict";

  const APP_VERSION = "v261129.1";
  const APP_CHANGELOG = [
    {
      version: "v261129.1",
      date: "2026/11/29（第 1 次修改）",
      items: [
        "【錯字偵測即時進度條】執行離線偵測或 AI 深度校對時，會即時顯示目前步驟、進度百分比、已耗時秒數與正在檢核的稿單區段（例如【新聞標題】、【主播稿頭】、【內文破口 OS】），避免誤以為畫面當機。",
        "【個人設定 API Key 安全提醒與申請指引】在 Gemini API Key 欄位旁加上紅字安全提醒（妥善保管 Key，如有外流疑慮即刻刪除重申），並附上 Google AI Studio 官方申請連結與操作步驟。"
      ]
    },
    {
      version: "v261128.2",
      date: "2026/11/28（第 2 次修改）",
      items: [
        "【版本紀錄視窗】上方版本號改為可點擊按鈕（含滑鼠懸停效果），點擊即可查看各版本詳細修改內容。",
        "【AI 錯字偵測修復】修正舊版寫死 gemini-2.5-flash 導致新金鑰回傳 404 的問題，改為透過 Gemini API 動態查詢可用模型（自動偵測並切換至 gemini-3.8-flash 等可用模型）。"
      ]
    },
    {
      version: "v261128.1",
      date: "2026/11/28（第 1 次修改）",
      items: [
        "網頁頂欄與分頁標題加入版本號顯示（格式：vYYMMDD.當日修改次數）。",
        "機關首長名錄改為單一鎖定「高雄市政府人事處官方名錄（kpdforum.kcg.gov.tw/Manager2/）」，移除下拉選單並自動修復舊快取。"
      ]
    }
  ];
  const CONFIG_STORAGE_KEY = "gangdu_news_config_v1";
  const DRAFT_STORAGE_KEY = "gangdu_news_draft_v1";
  const APPEARANCE_STORAGE_KEY = "gangdu_news_appearance_v1";
  const OFFICIALS_STORAGE_KEY = "gangdu_news_officials_v1";
  const OFFICIALS_LOG_STORAGE_KEY = "gangdu_news_officials_log_v1";
  const ADMIN_PWD_STORAGE_KEY = "gangdu_news_admin_pwd_v1";
  const OFFICIALS_KPD_MIGRATION_KEY = "gangdu_news_officials_kpd_v1";
  const DEFAULT_ADMIN_PWD = "admin1234";

  const DEFAULT_APPEARANCE = {
    mode: "light", // "light" | "dark" | "custom"
    customBgColor: "#eef2f7",
    customNavyColor: "#14213d",
    customAccentColor: "#2563eb",
    customCardOpacity: 92,
    customCardStyle: "light", // "light" | "dark"
    wallpaperDataUrl: "",
    wallpaperOverlayOpacity: 25,
    wallpaperBlur: 0
  };

  const APPEARANCE_PRESETS = {
    classic: {
      customBgColor: "#e8eff8",
      customNavyColor: "#14213d",
      customAccentColor: "#2563eb",
      customCardStyle: "light"
    },
    night: {
      customBgColor: "#0f172a",
      customNavyColor: "#0b1324",
      customAccentColor: "#3b82f6",
      customCardStyle: "dark"
    },
    forest: {
      customBgColor: "#e8f3ec",
      customNavyColor: "#14532d",
      customAccentColor: "#15803d",
      customCardStyle: "light"
    },
    warm: {
      customBgColor: "#f3efe9",
      customNavyColor: "#451a03",
      customAccentColor: "#b45309",
      customCardStyle: "light"
    }
  };

  let config = loadConfig();
  let draft = loadDraft(config);
  let appearance = loadAppearance();
  let officials = loadOfficials();
  let officialsLogs = loadOfficialsLogs();
  let adminSession = { unlocked: false, name: "" };
  let editingOfficialId = null;
  let logFileHandle = null;
  let syncState = { diffs: [], selectedIds: new Set() };
  let spellState = { issues: [], fields: [], sourceLabel: "離線詞庫" };
  let tempAppearance = null;
  let activePreviewTab = "paper"; // "paper" | "plain"
  let toastTimer = null;

  // ---------- Utility Functions ----------

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeConfig(raw) {
    const base = clone(window.DEFAULT_NEWS_CONFIG);
    if (!raw || typeof raw !== "object") {
      return base;
    }
    const merged = Object.assign({}, base, raw);
    if (!Array.isArray(merged.reporterList)) merged.reporterList = base.reporterList;
    if (!Array.isArray(merged.districts)) merged.districts = base.districts;
    if (!Array.isArray(merged.ytFixedHashtags)) merged.ytFixedHashtags = base.ytFixedHashtags;
    merged.titleMaxChars = Math.max(5, Number(merged.titleMaxChars) || base.titleMaxChars);
    merged.subTitleMaxChars = Math.max(2, Number(merged.subTitleMaxChars) || base.subTitleMaxChars);
    merged.speechRateCharsPerSec = Math.max(1, Number(merged.speechRateCharsPerSec) || base.speechRateCharsPerSec);
    merged.defaultSegmentCount = Math.min(12, Math.max(1, Number(merged.defaultSegmentCount) || base.defaultSegmentCount));
    merged.wordLineSpacing = Math.max(0.8, Math.min(3.0, Number(merged.wordLineSpacing) || base.wordLineSpacing || 1.0));
    merged.osBoxAutoResize = merged.osBoxAutoResize !== false;
    merged.osBoxRows = Math.min(20, Math.max(2, Number(merged.osBoxRows) || base.osBoxRows || 5));
    merged.customTypoRules = String(merged.customTypoRules || "");
    merged.geminiApiKey = String(merged.geminiApiKey || "");
    merged.ytIncludeDateTag = Boolean(merged.ytIncludeDateTag);

    // Upgrade legacy default ytChannelPromo that lacked the opening greeting line
    if (
      typeof merged.ytChannelPromo === "string" &&
      merged.ytChannelPromo.startsWith("快來訂閱高雄都會台YT按小鈴鐺!") &&
      !merged.ytChannelPromo.includes("一起來關心高雄最新消息喔")
    ) {
      merged.ytChannelPromo = base.ytChannelPromo;
    }
    return merged;
  }

  function loadConfig() {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        return mergeConfig(JSON.parse(saved));
      }
    } catch (e) {
      // ignore corrupted storage
    }
    return mergeConfig(null);
  }

  function saveConfigToStorage(cfg) {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    } catch (e) {
      // ignore storage quota errors
    }
  }

  function loadAppearance() {
    try {
      const saved = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (saved) {
        return Object.assign({}, DEFAULT_APPEARANCE, JSON.parse(saved));
      }
    } catch (e) {
      // ignore
    }
    return clone(DEFAULT_APPEARANCE);
  }

  function saveAppearanceToStorage(appCfg) {
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(appCfg));
      return true;
    } catch (e) {
      showToast("底圖或外觀儲存空間不足，請換較小的圖片", true);
      return false;
    }
  }

  function darkenHex(hex, amount) {
    const clean = String(hex || "").replace("#", "");
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
    const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
    const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
    const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
    return (
      "#" +
      [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")
    );
  }

  function applyAppearance(appCfg) {
    const root = document.documentElement;
    const mode = appCfg.mode || "light";

    // Reset inline custom overrides first
    [
      "--bg",
      "--navy",
      "--accent",
      "--accent-hover",
      "--card-alpha",
      "--wallpaper-image",
      "--wallpaper-blur",
      "--wallpaper-overlay"
    ].forEach((prop) => root.style.removeProperty(prop));
    root.removeAttribute("data-custom-surface");

    if (mode === "dark") {
      root.setAttribute("data-theme", "dark");
    } else if (mode === "custom") {
      root.setAttribute("data-theme", "custom");
      root.setAttribute("data-custom-surface", appCfg.customCardStyle === "dark" ? "dark" : "light");
      root.style.setProperty("--bg", appCfg.customBgColor || DEFAULT_APPEARANCE.customBgColor);
      root.style.setProperty("--navy", appCfg.customNavyColor || DEFAULT_APPEARANCE.customNavyColor);
      const accent = appCfg.customAccentColor || DEFAULT_APPEARANCE.customAccentColor;
      root.style.setProperty("--accent", accent);
      root.style.setProperty("--accent-hover", darkenHex(accent, 0.14));
      const alpha = Math.min(1, Math.max(0.75, (Number(appCfg.customCardOpacity) || 92) / 100));
      root.style.setProperty("--card-alpha", String(alpha));

      if (appCfg.wallpaperDataUrl) {
        root.style.setProperty("--wallpaper-image", `url("${appCfg.wallpaperDataUrl}")`);
        root.style.setProperty("--wallpaper-blur", `${Number(appCfg.wallpaperBlur) || 0}px`);
        const overlayAlpha = Math.min(0.85, Math.max(0, (Number(appCfg.wallpaperOverlayOpacity) || 0) / 100));
        root.style.setProperty("--wallpaper-overlay", `rgba(10, 15, 28, ${overlayAlpha})`);
      }
    } else {
      root.setAttribute("data-theme", "light");
    }

    if (els.btnThemeLight) {
      els.btnThemeLight.classList.toggle("active", mode === "light");
      els.btnThemeDark.classList.toggle("active", mode === "dark");
      els.btnOpenAppearance.classList.toggle("active", mode === "custom");
    }
  }

  function dateToRoc(date) {
    const d = date instanceof Date ? date : new Date();
    const rocYear = String(d.getFullYear() - 1911).padStart(3, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${rocYear}${month}${day}`;
  }

  function dateToIso(date) {
    const d = date instanceof Date ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function rocToIso(rocStr) {
    const clean = String(rocStr || "").trim();
    if (!/^\d{6,7}$/.test(clean)) return "";
    const day = clean.slice(-2);
    const month = clean.slice(-4, -2);
    const rocYear = parseInt(clean.slice(0, -4), 10);
    if (!rocYear || Number(month) < 1 || Number(month) > 12 || Number(day) < 1 || Number(day) > 31) {
      return "";
    }
    const westernYear = rocYear + 1911;
    return `${String(westernYear).padStart(4, "0")}-${month}-${day}`;
  }

  function isoToRoc(isoStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr || ""))) return "";
    const parts = isoStr.split("-");
    const rocYear = Number(parts[0]) - 1911;
    if (rocYear <= 0) return "";
    return `${String(rocYear).padStart(3, "0")}${parts[1]}${parts[2]}`;
  }

  function countNewsChars(str) {
    return String(str || "").replace(/\r?\n/g, "").trim().length;
  }

  function countBodyChars(str) {
    return String(str || "").replace(/\s+/g, "").length;
  }

  function estimateSeconds(charCount, rate) {
    if (!charCount) return 0;
    return Math.max(1, Math.round(charCount / (rate || 4.0)));
  }

  function formatSignoff(template, reporter) {
    const rep = String(reporter || "").trim();
    return String(template || "記者 {reporter} 高雄報導").replace(/\{reporter\}/g, rep).replace(/\s+/g, " ").trim();
  }

  function composeYtTitle(subTitle, firstTitle) {
    const s = String(subTitle || "").trim();
    const t = String(firstTitle || "").trim();
    if (s && t) return `${s}｜${t}`;
    return s || t || "";
  }

  function composeYtDescription(anchorLead, promo) {
    const lead = String(anchorLead || "").trim();
    const fixed = String(promo || "").trim();
    if (lead && fixed) return `${lead}\n\n${fixed}`;
    return lead || fixed || "";
  }

  function createSegment(title, blocks) {
    return {
      title: title || "",
      blocks: Array.isArray(blocks) && blocks.length
        ? blocks
        : [
            { type: "os", text: "" },
            { type: "super", title: "", name: "" }
          ]
    };
  }

  function createEmptyDraft(cfg) {
    const segCount = cfg.defaultSegmentCount || 3;
    const segments = [];
    for (let i = 0; i < segCount; i++) {
      segments.push(createSegment());
    }
    const reporter = cfg.defaultReporter || "";
    return {
      dateRoc: dateToRoc(new Date()),
      reporter,
      subTitle: "",
      district: "",
      showShopInfo: false,
      shopName: "",
      shopAddress: "",
      anchorLead: "",
      segments,
      autoSignoff: true,
      signoffText: formatSignoff(cfg.signoffTemplate, reporter),
      enableYt: true,
      autoYtTitle: true,
      ytTitleCustom: "",
      autoYtDesc: true,
      ytDescCustom: composeYtDescription("", cfg.ytChannelPromo || ""),
      ytKeywords: "",
      ytIncludeFixed: true,
      ytIncludeDateTag: Boolean(cfg.ytIncludeDateTag)
    };
  }

  function normalizeDraft(raw, cfg) {
    const base = createEmptyDraft(cfg);
    if (!raw || typeof raw !== "object") return base;
    const merged = Object.assign({}, base, raw);
    if (!Array.isArray(merged.segments) || merged.segments.length === 0) {
      merged.segments = base.segments;
    } else {
      merged.segments = merged.segments.map((seg) => ({
        title: String(seg && seg.title ? seg.title : ""),
        blocks: Array.isArray(seg && seg.blocks)
          ? seg.blocks.map((b) => {
              if (b && b.type === "super") {
                return { type: "super", title: String(b.title || ""), name: String(b.name || "") };
              }
              if (b && b.type === "ns") {
                return { type: "ns", text: String(b.text || "") };
              }
              return { type: "os", text: String(b && b.text ? b.text : "") };
            })
          : []
      }));
    }
    merged.showShopInfo = Boolean(merged.showShopInfo);
    merged.autoSignoff = merged.autoSignoff !== false;
    merged.enableYt = true;
    merged.autoYtTitle = merged.autoYtTitle !== false;
    merged.autoYtDesc = merged.autoYtDesc !== false;
    merged.ytIncludeFixed = merged.ytIncludeFixed !== false;
    merged.ytIncludeDateTag = Boolean(merged.ytIncludeDateTag);
    if (merged.autoSignoff) {
      merged.signoffText = formatSignoff(cfg.signoffTemplate, merged.reporter);
    }
    return merged;
  }

  function loadDraft(cfg) {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        return normalizeDraft(JSON.parse(saved), cfg);
      }
    } catch (e) {
      // ignore corrupted storage
    }
    return createEmptyDraft(cfg);
  }

  function persistDraft() {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
      const badge = document.getElementById("autosaveStatus");
      if (badge) {
        const now = new Date();
        const hh = String(now.getHours()).padStart(2, "0");
        const mm = String(now.getMinutes()).padStart(2, "0");
        const ss = String(now.getSeconds()).padStart(2, "0");
        badge.textContent = `已自動暫存 ${hh}:${mm}:${ss}`;
      }
    } catch (e) {
      // ignore
    }
  }

  function parseTagList(str) {
    return String(str || "")
      .split(/[\s,，、\n]+/)
      .map((s) => s.trim().replace(/^#+/, ""))
      .filter(Boolean);
  }

  function uniqueTags(arr) {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      if (item && !seen.has(item)) {
        seen.add(item);
        out.push(item);
      }
    }
    return out;
  }

  function buildOutputModel(currentDraft, cfg) {
    const keywordTags = parseTagList(currentDraft.ytKeywords);
    const hashtagList = [...keywordTags];
    if (currentDraft.ytIncludeDateTag && currentDraft.dateRoc) {
      hashtagList.push(`${currentDraft.dateRoc}港都新聞`);
    }
    if (currentDraft.ytIncludeFixed && Array.isArray(cfg.ytFixedHashtags)) {
      hashtagList.push(...cfg.ytFixedHashtags);
    }
    const dedupedHashtags = uniqueTags(hashtagList);

    const firstTitle = currentDraft.segments && currentDraft.segments[0] ? currentDraft.segments[0].title : "";
    const ytTitle = currentDraft.autoYtTitle
      ? composeYtTitle(currentDraft.subTitle, firstTitle)
      : String(currentDraft.ytTitleCustom || "").trim();

    const ytDescription = currentDraft.autoYtDesc
      ? composeYtDescription(currentDraft.anchorLead, cfg.ytChannelPromo || "")
      : String(currentDraft.ytDescCustom || "");

    return {
      stationHeader: cfg.stationHeader || "【港都新聞】新聞稿單",
      stationTag: cfg.stationTag || "【港都新聞】",
      bullet: cfg.bulletSymbol || "■",
      dateRoc: String(currentDraft.dateRoc || "").trim(),
      reporter: String(currentDraft.reporter || "").trim(),
      subTitle: String(currentDraft.subTitle || "").trim(),
      district: String(currentDraft.district || "").trim(),
      showShopInfo: Boolean(currentDraft.showShopInfo),
      shopName: String(currentDraft.shopName || "").trim(),
      shopAddress: String(currentDraft.shopAddress || "").trim(),
      anchorLead: String(currentDraft.anchorLead || ""),
      segments: (currentDraft.segments || []).map((seg) => ({
        title: String(seg.title || "").trim(),
        blocks: (seg.blocks || []).map((b) => clone(b))
      })),
      signoffPrefix: cfg.signoffPrefix || "■台呼：",
      signoffText: currentDraft.autoSignoff
        ? formatSignoff(cfg.signoffTemplate, currentDraft.reporter)
        : String(currentDraft.signoffText || "").trim(),
      enableYt: true,
      ytTitle,
      ytDescription,
      ytHashtags: dedupedHashtags,
      ytCommaTags: dedupedHashtags,
      wordLineSpacing: Number(cfg.wordLineSpacing) || 1.0
    };
  }

  // ---------- Text Output Formatters ----------

  function buildBroadcastScriptText(model) {
    const lines = [];
    const bullet = model.bullet || "■";

    lines.push(`【採訪日期】${model.dateRoc}`);
    lines.push(`【採訪記者】${model.reporter}`);
    lines.push(`【小標】${model.subTitle}`);
    lines.push(`【地名標】${model.district}`);

    if (model.showShopInfo) {
      if (model.shopName) lines.push(`【店名】${model.shopName}`);
      if (model.shopAddress) lines.push(`【地址】${model.shopAddress}`);
    }

    lines.push("【新聞標題】");
    lines.push("▓字數0：１２３４５６７８９ １２３４５６７８９");
    model.segments.forEach((seg, idx) => {
      lines.push(`${bullet}標題${idx + 1}：${seg.title}`);
    });

    lines.push("【主播稿頭】");
    lines.push(model.anchorLead);

    lines.push("【內文】");
    model.segments.forEach((seg, idx) => {
      if (idx > 0) lines.push("");
      // 【內文】固定僅顯示「■標題N：」不重複標題文字
      lines.push(`${bullet}標題${idx + 1}：`);
      seg.blocks.forEach((b) => {
        if (b.type === "os") {
          lines.push(String(b.text || ""));
        } else if (b.type === "super") {
          const body = [b.title, b.name].map((s) => String(s || "").trim()).filter(Boolean).join(" ");
          lines.push(body ? `SUPER ${body}` : "SUPER ");
        } else if (b.type === "ns") {
          const nsText = String(b.text || "").trim();
          lines.push(nsText ? `NS ${nsText}` : "NS");
        }
      });
    });

    lines.push("");
    lines.push(`${model.signoffPrefix}${model.signoffText}`);
    return lines.join("\n");
  }

  function buildYtDescriptionText(model) {
    const lines = [];
    if (model.ytDescription) {
      lines.push(model.ytDescription);
      if (model.ytHashtags.length) lines.push("");
    }
    model.ytHashtags.forEach((tag) => lines.push(`#${tag}`));
    return lines.join("\n");
  }

  function buildYtFullSectionText(model) {
    const lines = [];
    lines.push(`【YT標題】：${model.ytTitle}`);
    lines.push("【YT說明】");
    if (model.ytDescription) {
      lines.push(model.ytDescription);
      if (model.ytHashtags.length) lines.push("");
    }
    model.ytHashtags.forEach((tag) => lines.push(`#${tag}`));
    return lines.join("\n");
  }

  function buildYtCommaTagsText(model) {
    return model.ytCommaTags.map((tag) => `,${tag}`).join("\n");
  }

  function buildFullPlainText(model) {
    const scriptText = buildBroadcastScriptText(model);
    if (!model.enableYt) return scriptText;
    const ytFull = buildYtFullSectionText(model);
    const ytComma = buildYtCommaTagsText(model);
    const parts = [scriptText, "", ytFull];
    if (ytComma) parts.push("", ytComma);
    return parts.join("\n");
  }

  // ---------- Clipboard & Download Helpers ----------

  async function copyToClipboard(text, successMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(successMsg || "已複製到剪貼簿");
        return;
      }
    } catch (e) {
      // fallback below
    }

    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      const ok = document.execCommand("copy");
      if (ok) {
        showToast(successMsg || "已複製到剪貼簿");
      } else {
        showToast("複製失敗，請手動選取純文字檢視複製", true);
      }
    } catch (err) {
      showToast("複製失敗，請手動選取純文字檢視複製", true);
    } finally {
      document.body.removeChild(ta);
    }
  }

  function downloadJsonFile(obj, filename) {
    const json = JSON.stringify(obj, null, 2);
    const blob = new Blob([json], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function showToast(msg, isError) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.className = `toast show${isError ? " error" : ""}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 2600);
  }

  // ---------- DOM Element References ----------

  const els = {
    btnThemeLight: document.getElementById("btnThemeLight"),
    btnThemeDark: document.getElementById("btnThemeDark"),
    btnOpenAppearance: document.getElementById("btnOpenAppearance"),
    btnOpenOfficials: document.getElementById("btnOpenOfficials"),
    btnOpenSpellCheckTop: document.getElementById("btnOpenSpellCheckTop"),
    appVersionBadge: document.getElementById("appVersionBadge"),
    changelogModal: document.getElementById("changelogModal"),
    btnCloseChangelog: document.getElementById("btnCloseChangelog"),
    btnDoneChangelog: document.getElementById("btnDoneChangelog"),
    changelogList: document.getElementById("changelogList"),
    changelogCurrentVer: document.getElementById("changelogCurrentVer"),

    inputDateRoc: document.getElementById("inputDateRoc"),
    inputDatePicker: document.getElementById("inputDatePicker"),
    btnDateToday: document.getElementById("btnDateToday"),
    btnDateTomorrow: document.getElementById("btnDateTomorrow"),
    inputReporter: document.getElementById("inputReporter"),
    reporterChips: document.getElementById("reporterChips"),
    estDurationDisplay: document.getElementById("estDurationDisplay"),
    inputSubTitle: document.getElementById("inputSubTitle"),
    subTitleCounter: document.getElementById("subTitleCounter"),
    inputDistrict: document.getElementById("inputDistrict"),
    districtDatalist: document.getElementById("districtDatalist"),
    chkShowShopInfo: document.getElementById("chkShowShopInfo"),
    shopInfoBody: document.getElementById("shopInfoBody"),
    inputShopName: document.getElementById("inputShopName"),
    inputShopAddress: document.getElementById("inputShopAddress"),
    inputAnchorLead: document.getElementById("inputAnchorLead"),
    leadStats: document.getElementById("leadStats"),

    titlesSummary: document.getElementById("titlesSummary"),
    titlesContainer: document.getElementById("titlesContainer"),
    btnAddTitleTop: document.getElementById("btnAddTitleTop"),
    btnAddTitleBottom: document.getElementById("btnAddTitleBottom"),

    segmentsSummary: document.getElementById("segmentsSummary"),
    segmentsContainer: document.getElementById("segmentsContainer"),
    btnAddSegmentTop: document.getElementById("btnAddSegmentTop"),
    btnAddSegmentBottom: document.getElementById("btnAddSegmentBottom"),

    chkAutoSignoff: document.getElementById("chkAutoSignoff"),
    signoffBadge: document.getElementById("signoffBadge"),
    signoffPrefixPreview: document.getElementById("signoffPrefixPreview"),
    inputSignoff: document.getElementById("inputSignoff"),

    ytSectionBody: document.getElementById("ytSectionBody"),
    chkAutoYtTitle: document.getElementById("chkAutoYtTitle"),
    ytTitleBadge: document.getElementById("ytTitleBadge"),
    inputYtTitle: document.getElementById("inputYtTitle"),
    chkAutoYtDesc: document.getElementById("chkAutoYtDesc"),
    ytDescBadge: document.getElementById("ytDescBadge"),
    btnResetYtDesc: document.getElementById("btnResetYtDesc"),
    inputYtDescription: document.getElementById("inputYtDescription"),
    inputYtKeywords: document.getElementById("inputYtKeywords"),
    btnAutoGenerateKeywords: document.getElementById("btnAutoGenerateKeywords"),
    ytTagCounter: document.getElementById("ytTagCounter"),
    chkYtIncludeFixed: document.getElementById("chkYtIncludeFixed"),
    chkYtIncludeDateTag: document.getElementById("chkYtIncludeDateTag"),

    tabPaper: document.getElementById("tabPaper"),
    tabPlain: document.getElementById("tabPlain"),
    paperPreview: document.getElementById("paperPreview"),
    plainPreview: document.getElementById("plainPreview"),
    btnCopyScript: document.getElementById("btnCopyScript"),
    btnExportDocx: document.getElementById("btnExportDocx"),
    btnOpenSpellCheckBar: document.getElementById("btnOpenSpellCheckBar"),
    btnCopyYtTitle: document.getElementById("btnCopyYtTitle"),
    btnCopyYtDesc: document.getElementById("btnCopyYtDesc"),
    btnCopyYtTags: document.getElementById("btnCopyYtTags"),
    btnCopyAll: document.getElementById("btnCopyAll"),

    btnNewDraft: document.getElementById("btnNewDraft"),
    btnLoadSample: document.getElementById("btnLoadSample"),
    btnImportDraft: document.getElementById("btnImportDraft"),
    btnExportDraft: document.getElementById("btnExportDraft"),
    fileImportDraft: document.getElementById("fileImportDraft"),

    appearanceModal: document.getElementById("appearanceModal"),
    btnCloseAppearance: document.getElementById("btnCloseAppearance"),
    btnCancelAppearance: document.getElementById("btnCancelAppearance"),
    btnSaveAppearance: document.getElementById("btnSaveAppearance"),
    btnResetAppearance: document.getElementById("btnResetAppearance"),
    appModeLight: document.getElementById("appModeLight"),
    appModeDark: document.getElementById("appModeDark"),
    appModeCustom: document.getElementById("appModeCustom"),
    customAppearancePanel: document.getElementById("customAppearancePanel"),
    appBgColor: document.getElementById("appBgColor"),
    appNavyColor: document.getElementById("appNavyColor"),
    appAccentColor: document.getElementById("appAccentColor"),
    appCardOpacity: document.getElementById("appCardOpacity"),
    appCardOpacityVal: document.getElementById("appCardOpacityVal"),
    appCardStyleLight: document.getElementById("appCardStyleLight"),
    appCardStyleDark: document.getElementById("appCardStyleDark"),
    fileUploadWallpaper: document.getElementById("fileUploadWallpaper"),
    btnUploadWallpaper: document.getElementById("btnUploadWallpaper"),
    btnRemoveWallpaper: document.getElementById("btnRemoveWallpaper"),
    wallpaperStatus: document.getElementById("wallpaperStatus"),
    appOverlayOpacity: document.getElementById("appOverlayOpacity"),
    appOverlayOpacityVal: document.getElementById("appOverlayOpacityVal"),
    appWallpaperBlur: document.getElementById("appWallpaperBlur"),
    appWallpaperBlurVal: document.getElementById("appWallpaperBlurVal"),

    btnOpenSettings: document.getElementById("btnOpenSettings"),
    settingsModal: document.getElementById("settingsModal"),
    btnCloseSettings: document.getElementById("btnCloseSettings"),
    btnCancelSettings: document.getElementById("btnCancelSettings"),
    btnSaveSettings: document.getElementById("btnSaveSettings"),
    btnImportConfig: document.getElementById("btnImportConfig"),
    btnExportConfig: document.getElementById("btnExportConfig"),
    btnResetConfig: document.getElementById("btnResetConfig"),
    fileImportConfig: document.getElementById("fileImportConfig"),

    spellCheckModal: document.getElementById("spellCheckModal"),
    btnCloseSpellCheck: document.getElementById("btnCloseSpellCheck"),
    btnRunOfflineSpell: document.getElementById("btnRunOfflineSpell"),
    btnRunAiSpell: document.getElementById("btnRunAiSpell"),
    btnApplyAllSpell: document.getElementById("btnApplyAllSpell"),
    spellCheckSummary: document.getElementById("spellCheckSummary"),
    spellProgressBox: document.getElementById("spellProgressBox"),
    spellProgressText: document.getElementById("spellProgressText"),
    spellProgressMeta: document.getElementById("spellProgressMeta"),
    spellProgressFill: document.getElementById("spellProgressFill"),
    spellProgressDetail: document.getElementById("spellProgressDetail"),
    spellCheckList: document.getElementById("spellCheckList"),
    btnDoneSpellCheck: document.getElementById("btnDoneSpellCheck"),

    officialsModal: document.getElementById("officialsModal"),
    btnCloseOfficials: document.getElementById("btnCloseOfficials"),
    officialsAuthBadge: document.getElementById("officialsAuthBadge"),
    btnToggleAdminLogin: document.getElementById("btnToggleAdminLogin"),
    btnChangeAdminPwd: document.getElementById("btnChangeAdminPwd"),
    btnLockAdmin: document.getElementById("btnLockAdmin"),
    adminLoginPanel: document.getElementById("adminLoginPanel"),
    inputAdminName: document.getElementById("inputAdminName"),
    inputAdminPassword: document.getElementById("inputAdminPassword"),
    btnConfirmAdminLogin: document.getElementById("btnConfirmAdminLogin"),
    btnCancelAdminLogin: document.getElementById("btnCancelAdminLogin"),
    adminPwdChangePanel: document.getElementById("adminPwdChangePanel"),
    inputOldAdminPwd: document.getElementById("inputOldAdminPwd"),
    inputNewAdminPwd: document.getElementById("inputNewAdminPwd"),
    btnConfirmChangePwd: document.getElementById("btnConfirmChangePwd"),
    btnCancelChangePwd: document.getElementById("btnCancelChangePwd"),
    tabOfficialsDir: document.getElementById("tabOfficialsDir"),
    tabOfficialsLog: document.getElementById("tabOfficialsLog"),
    officialsDirPanel: document.getElementById("officialsDirPanel"),
    officialsLogPanel: document.getElementById("officialsLogPanel"),
    inputOfficialsSearch: document.getElementById("inputOfficialsSearch"),
    selectOfficialsCategory: document.getElementById("selectOfficialsCategory"),
    officialsAdminActions: document.getElementById("officialsAdminActions"),
    btnSyncOfficials: document.getElementById("btnSyncOfficials"),
    officialsSyncPanel: document.getElementById("officialsSyncPanel"),
    btnCloseSyncPanel: document.getElementById("btnCloseSyncPanel"),
    btnRunSyncCheck: document.getElementById("btnRunSyncCheck"),
    kcgKpdHelperBox: document.getElementById("kcgKpdHelperBox"),
    btnKcgPasteClipboard: document.getElementById("btnKcgPasteClipboard"),
    btnKcgImportHtml: document.getElementById("btnKcgImportHtml"),
    fileKcgHtml: document.getElementById("fileKcgHtml"),
    inputKcgPasteText: document.getElementById("inputKcgPasteText"),
    btnKcgParsePasted: document.getElementById("btnKcgParsePasted"),
    officialsSyncStatus: document.getElementById("officialsSyncStatus"),
    officialsSyncDiffList: document.getElementById("officialsSyncDiffList"),
    officialsSyncConfirmBar: document.getElementById("officialsSyncConfirmBar"),
    officialsSyncQuestion: document.getElementById("officialsSyncQuestion"),
    btnConfirmSyncApply: document.getElementById("btnConfirmSyncApply"),
    btnCancelSync: document.getElementById("btnCancelSync"),
    btnShowAddOfficial: document.getElementById("btnShowAddOfficial"),
    btnImportOfficials: document.getElementById("btnImportOfficials"),
    btnExportOfficials: document.getElementById("btnExportOfficials"),
    btnResetOfficials: document.getElementById("btnResetOfficials"),
    fileImportOfficials: document.getElementById("fileImportOfficials"),
    officialFormPanel: document.getElementById("officialFormPanel"),
    officialFormTitle: document.getElementById("officialFormTitle"),
    inputOffCategory: document.getElementById("inputOffCategory"),
    inputOffAgency: document.getElementById("inputOffAgency"),
    inputOffTitle: document.getElementById("inputOffTitle"),
    inputOffName: document.getElementById("inputOffName"),
    inputOffKeywords: document.getElementById("inputOffKeywords"),
    inputOffNote: document.getElementById("inputOffNote"),
    btnSaveOfficial: document.getElementById("btnSaveOfficial"),
    btnCancelOfficialForm: document.getElementById("btnCancelOfficialForm"),
    officialsTableBody: document.getElementById("officialsTableBody"),
    btnBindLogFile: document.getElementById("btnBindLogFile"),
    logFileStatus: document.getElementById("logFileStatus"),
    btnDownloadLogTxt: document.getElementById("btnDownloadLogTxt"),
    btnDownloadLogJson: document.getElementById("btnDownloadLogJson"),
    officialsLogList: document.getElementById("officialsLogList")
  };

  // ---------- Rendering Functions ----------

  function populateDatalists() {
    els.districtDatalist.innerHTML = "";
    (config.districts || []).forEach((dist) => {
      const opt = document.createElement("option");
      opt.value = dist;
      els.districtDatalist.appendChild(opt);
    });
  }

  function renderReporterChips() {
    const currentReporters = String(draft.reporter || "")
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    els.reporterChips.innerHTML = "";
    (config.reporterList || []).forEach((name) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `chip-btn${currentReporters.includes(name) ? " active" : ""}`;
      btn.textContent = name;
      btn.addEventListener("click", () => {
        const list = String(draft.reporter || "")
          .split(/\s+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const idx = list.indexOf(name);
        if (idx >= 0) {
          list.splice(idx, 1);
        } else {
          list.push(name);
        }
        draft.reporter = list.join(" ");
        els.inputReporter.value = draft.reporter;
        syncSignoffFromReporter();
        renderReporterChips();
        updateAllPreviewsAndCounters();
      });
      els.reporterChips.appendChild(btn);
    });
  }

  function syncSignoffFromReporter() {
    if (draft.autoSignoff) {
      draft.signoffText = formatSignoff(config.signoffTemplate, draft.reporter);
      els.inputSignoff.value = draft.signoffText;
    }
    els.inputSignoff.readOnly = Boolean(draft.autoSignoff);
    els.inputSignoff.classList.toggle("is-readonly", Boolean(draft.autoSignoff));
    els.inputSignoff.classList.toggle("input-prominent", !draft.autoSignoff);
    els.signoffBadge.textContent = draft.autoSignoff ? "自動代入" : "填寫";
    els.signoffBadge.className = `role-badge ${draft.autoSignoff ? "badge-auto" : "badge-input"}`;
  }

  function syncYtAutoFields() {
    const firstTitle = draft.segments && draft.segments[0] ? draft.segments[0].title : "";

    if (draft.autoYtTitle) {
      els.inputYtTitle.value = composeYtTitle(draft.subTitle, firstTitle);
    } else {
      els.inputYtTitle.value = draft.ytTitleCustom || "";
    }
    els.inputYtTitle.readOnly = Boolean(draft.autoYtTitle);
    els.inputYtTitle.classList.toggle("is-readonly", Boolean(draft.autoYtTitle));
    els.inputYtTitle.classList.toggle("input-prominent", !draft.autoYtTitle);
    els.ytTitleBadge.textContent = draft.autoYtTitle ? "自動代入" : "填寫";
    els.ytTitleBadge.className = `role-badge ${draft.autoYtTitle ? "badge-auto" : "badge-input"}`;

    if (draft.autoYtDesc) {
      els.inputYtDescription.value = composeYtDescription(draft.anchorLead, config.ytChannelPromo || "");
    } else {
      els.inputYtDescription.value = draft.ytDescCustom || "";
    }
    els.inputYtDescription.readOnly = Boolean(draft.autoYtDesc);
    els.inputYtDescription.classList.toggle("is-readonly", Boolean(draft.autoYtDesc));
    els.inputYtDescription.classList.toggle("input-prominent", !draft.autoYtDesc);
    els.ytDescBadge.textContent = draft.autoYtDesc ? "自動代入" : "填寫";
    els.ytDescBadge.className = `role-badge ${draft.autoYtDesc ? "badge-auto" : "badge-input"}`;
  }

  function segmentHasContent(seg) {
    if (!seg) return false;
    if (String(seg.title || "").trim()) return true;
    return (seg.blocks || []).some((b) => {
      if (b.type === "os") return Boolean(String(b.text || "").trim());
      if (b.type === "super") return Boolean(String(b.title || "").trim() || String(b.name || "").trim());
      if (b.type === "ns") return Boolean(String(b.text || "").trim() && b.text.trim() !== "現場");
      return false;
    });
  }

  function moveSegment(fromIdx, toIdx) {
    if (toIdx < 0 || toIdx >= draft.segments.length) return;
    const tmp = draft.segments[toIdx];
    draft.segments[toIdx] = draft.segments[fromIdx];
    draft.segments[fromIdx] = tmp;
    renderTitles();
    renderSegments();
    updateAllPreviewsAndCounters();
  }

  function deleteSegment(segIdx) {
    if (draft.segments.length <= 1) {
      showToast("至少需保留 1 則標題與破口", true);
      return;
    }
    const target = draft.segments[segIdx];
    if (segmentHasContent(target)) {
      if (!confirm(`確定要刪除「標題${segIdx + 1}」及對應的破口內文嗎？`)) {
        return;
      }
    }
    draft.segments.splice(segIdx, 1);
    renderTitles();
    renderSegments();
    updateAllPreviewsAndCounters();
  }

  function addSegment() {
    draft.segments.push(createSegment());
    renderTitles();
    renderSegments();
    updateAllPreviewsAndCounters();
  }

  function renderTitles() {
    els.titlesContainer.innerHTML = "";
    const bullet = config.bulletSymbol || "■";
    const maxTitle = config.titleMaxChars || 20;

    draft.segments.forEach((seg, segIdx) => {
      const row = document.createElement("div");
      row.className = "title-row-card";

      const header = document.createElement("div");
      header.className = "title-row-header";

      const labelWrap = document.createElement("div");
      labelWrap.className = "label-with-badge";
      const label = document.createElement("label");
      label.setAttribute("for", `titleInput_${segIdx}`);
      label.textContent = `${bullet}標題${segIdx + 1}`;
      const badge = document.createElement("span");
      badge.className = "role-badge badge-input";
      badge.textContent = "填寫";
      const counter = document.createElement("span");
      counter.className = "counter-pill";
      labelWrap.append(label, badge, counter);

      const actions = document.createElement("div");
      actions.className = "segment-actions";

      const btnUp = document.createElement("button");
      btnUp.type = "button";
      btnUp.className = "btn btn-secondary btn-xs";
      btnUp.textContent = "↑";
      btnUp.title = "上移此標題與對應破口";
      btnUp.disabled = segIdx === 0;
      btnUp.addEventListener("click", () => moveSegment(segIdx, segIdx - 1));

      const btnDown = document.createElement("button");
      btnDown.type = "button";
      btnDown.className = "btn btn-secondary btn-xs";
      btnDown.textContent = "↓";
      btnDown.title = "下移此標題與對應破口";
      btnDown.disabled = segIdx === draft.segments.length - 1;
      btnDown.addEventListener("click", () => moveSegment(segIdx, segIdx + 1));

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn btn-danger-outline btn-xs";
      btnDel.textContent = "✕";
      btnDel.title = "刪除此標題與對應破口";
      btnDel.disabled = draft.segments.length <= 1;
      btnDel.addEventListener("click", () => deleteSegment(segIdx));

      actions.append(btnUp, btnDown, btnDel);
      header.append(labelWrap, actions);

      const titleInput = document.createElement("input");
      titleInput.type = "text";
      titleInput.id = `titleInput_${segIdx}`;
      titleInput.className = "input-prominent";
      titleInput.value = seg.title || "";
      titleInput.placeholder = `請輸入新聞標題 ${segIdx + 1}（建議 ${maxTitle} 字內，將自動代入下方破口 ${segIdx + 1}）`;

      const rulerBar = document.createElement("div");
      rulerBar.className = "title-ruler-bar";
      const rulerFill = document.createElement("div");
      rulerFill.className = "title-ruler-fill";
      rulerBar.appendChild(rulerFill);

      const refreshCounter = () => {
        const len = countNewsChars(titleInput.value);
        let stateClass = "";
        let stateHint = "";
        if (len > 0) {
          if (len > maxTitle) {
            stateClass = " over";
            stateHint = " (過長)";
          } else if (len < 12) {
            stateClass = " over";
            stateHint = " (過短)";
          } else if (len < 16) {
            stateClass = " warn";
            stateHint = " (偏短)";
          } else {
            stateClass = " ok";
          }
        }
        counter.textContent = `${len} / ${maxTitle} 字${stateHint}`;
        counter.className = `counter-pill${stateClass}`;
        const pct = Math.min(100, Math.round((len / maxTitle) * 100));
        rulerFill.style.width = `${pct}%`;
        rulerFill.className = `title-ruler-fill${stateClass}`;
      };
      refreshCounter();

      titleInput.addEventListener("input", () => {
        seg.title = titleInput.value;
        refreshCounter();
        // Update readonly reference inside the matching segment card without rebuilding DOM
        const refTextEl = document.getElementById(`segTitleRef_${segIdx}`);
        if (refTextEl) {
          const val = String(seg.title || "").trim();
          refTextEl.textContent = val || "尚未輸入標題，請於上方【新聞標題】填寫";
          refTextEl.classList.toggle("segment-title-ref-empty", !val);
        }
        updateAllPreviewsAndCounters();
      });

      row.append(header, titleInput, rulerBar);
      els.titlesContainer.appendChild(row);
    });
  }

  function applyOsTextareaSizing(ta) {
    if (!ta) return;
    const rows = Math.min(20, Math.max(2, Number(config.osBoxRows) || 5));
    const auto = config.osBoxAutoResize !== false;
    ta.rows = rows;
    ta.classList.toggle("os-textarea-auto", auto);
    ta.classList.toggle("os-textarea-fixed", !auto);
    if (auto) {
      ta.style.height = "auto";
      ta.style.height = `${ta.scrollHeight}px`;
    } else {
      ta.style.height = "";
    }
  }

  function formatDurationText(seconds, osChars) {
    if (seconds >= 60) {
      const mins = Math.floor(seconds / 60);
      const rem = seconds % 60;
      return `約 ${mins} 分 ${rem} 秒（共 ${seconds} 秒 · OS ${osChars} 字）`;
    }
    return `約 ${seconds} 秒（OS ${osChars} 字）`;
  }

  function renderSegments() {
    els.segmentsContainer.innerHTML = "";
    const bullet = config.bulletSymbol || "■";

    draft.segments.forEach((seg, segIdx) => {
      const card = document.createElement("div");
      card.className = "segment-card";

      // Header
      const header = document.createElement("div");
      header.className = "segment-header";

      const badge = document.createElement("div");
      badge.className = "segment-badge";
      badge.textContent = `破口 ${segIdx + 1}（${bullet}標題${segIdx + 1}）`;

      const actions = document.createElement("div");
      actions.className = "segment-actions";

      const btnUp = document.createElement("button");
      btnUp.type = "button";
      btnUp.className = "btn btn-secondary btn-xs";
      btnUp.textContent = "↑ 上移";
      btnUp.disabled = segIdx === 0;
      btnUp.addEventListener("click", () => moveSegment(segIdx, segIdx - 1));

      const btnDown = document.createElement("button");
      btnDown.type = "button";
      btnDown.className = "btn btn-secondary btn-xs";
      btnDown.textContent = "↓ 下移";
      btnDown.disabled = segIdx === draft.segments.length - 1;
      btnDown.addEventListener("click", () => moveSegment(segIdx, segIdx + 1));

      const btnDel = document.createElement("button");
      btnDel.type = "button";
      btnDel.className = "btn btn-danger-outline btn-xs";
      btnDel.textContent = "✕ 刪除";
      btnDel.disabled = draft.segments.length <= 1;
      btnDel.addEventListener("click", () => deleteSegment(segIdx));

      actions.append(btnUp, btnDown, btnDel);
      header.append(badge, actions);

      // Readonly Title Reference (substituted from top 【新聞標題】)
      const titleRef = document.createElement("div");
      titleRef.className = "segment-title-ref";

      const refMain = document.createElement("div");
      refMain.className = "segment-title-ref-main";

      const refBadge = document.createElement("span");
      refBadge.className = "role-badge badge-auto";
      refBadge.textContent = "唯讀代入";

      const refText = document.createElement("span");
      refText.id = `segTitleRef_${segIdx}`;
      const cleanTitle = String(seg.title || "").trim();
      refText.className = `segment-title-ref-text${cleanTitle ? "" : " segment-title-ref-empty"}`;
      refText.textContent = cleanTitle || "尚未輸入標題，請於上方【新聞標題】填寫";

      refMain.append(refBadge, refText);

      const editTitleBtn = document.createElement("button");
      editTitleBtn.type = "button";
      editTitleBtn.className = "btn btn-secondary btn-xs";
      editTitleBtn.textContent = "編輯標題";
      editTitleBtn.addEventListener("click", () => {
        const target = document.getElementById(`titleInput_${segIdx}`);
        if (target) {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => target.focus(), 200);
        }
      });

      titleRef.append(refMain, editTitleBtn);

      // Inner Blocks
      const blocksList = document.createElement("div");
      blocksList.className = "blocks-list";

      (seg.blocks || []).forEach((block, bIdx) => {
        const blockEl = document.createElement("div");
        blockEl.className = `block-item type-${block.type}`;

        const bHeader = document.createElement("div");
        bHeader.className = "block-header";

        const bTag = document.createElement("span");
        bTag.className = `block-tag ${block.type}`;
        if (block.type === "os") bTag.textContent = "OS 內文";
        else if (block.type === "super") bTag.textContent = "SUPER 受訪者";
        else bTag.textContent = "NS 現場音";

        const bRole = document.createElement("span");
        bRole.className = "role-badge badge-input";
        bRole.textContent = "填寫";

        const bLeft = document.createElement("div");
        bLeft.className = "input-inline-group";
        bLeft.append(bTag, bRole);

        let osCounter = null;
        if (block.type === "os") {
          osCounter = document.createElement("span");
          osCounter.className = "help-text";
          bLeft.appendChild(osCounter);
        }

        const bActions = document.createElement("div");
        bActions.className = "segment-actions";

        const bUp = document.createElement("button");
        bUp.type = "button";
        bUp.className = "btn btn-secondary btn-xs";
        bUp.textContent = "↑";
        bUp.title = "上移此區塊";
        bUp.disabled = bIdx === 0;
        bUp.addEventListener("click", () => {
          const tmp = seg.blocks[bIdx - 1];
          seg.blocks[bIdx - 1] = seg.blocks[bIdx];
          seg.blocks[bIdx] = tmp;
          renderSegments();
          updateAllPreviewsAndCounters();
        });

        const bDown = document.createElement("button");
        bDown.type = "button";
        bDown.className = "btn btn-secondary btn-xs";
        bDown.textContent = "↓";
        bDown.title = "下移此區塊";
        bDown.disabled = bIdx === seg.blocks.length - 1;
        bDown.addEventListener("click", () => {
          const tmp = seg.blocks[bIdx + 1];
          seg.blocks[bIdx + 1] = seg.blocks[bIdx];
          seg.blocks[bIdx] = tmp;
          renderSegments();
          updateAllPreviewsAndCounters();
        });

        const bDel = document.createElement("button");
        bDel.type = "button";
        bDel.className = "btn btn-danger-outline btn-xs";
        bDel.textContent = "刪除";
        bDel.addEventListener("click", () => {
          seg.blocks.splice(bIdx, 1);
          renderSegments();
          updateAllPreviewsAndCounters();
        });

        bActions.append(bUp, bDown, bDel);
        bHeader.append(bLeft, bActions);
        blockEl.appendChild(bHeader);

        if (block.type === "os") {
          const ta = document.createElement("textarea");
          ta.className = "input-prominent os-textarea";
          ta.rows = Math.min(20, Math.max(2, Number(config.osBoxRows) || 5));
          ta.value = block.text || "";
          ta.placeholder = "請輸入該段新聞內文 (OS)...";
          const refreshOs = () => {
            const c = countBodyChars(ta.value);
            const sec = estimateSeconds(c, config.speechRateCharsPerSec);
            osCounter.textContent = `${c} 字 · 約 ${sec} 秒`;
          };
          refreshOs();
          ta.addEventListener("input", () => {
            block.text = ta.value;
            applyOsTextareaSizing(ta);
            refreshOs();
            updateAllPreviewsAndCounters();
          });
          blockEl.appendChild(ta);
        } else if (block.type === "super") {
          const wrap = document.createElement("div");
          wrap.className = "super-block-wrap";

          const grid = document.createElement("div");
          grid.className = "super-fields";

          const roleInput = document.createElement("input");
          roleInput.type = "text";
          roleInput.className = "input-prominent";
          roleInput.value = block.title || "";
          roleInput.placeholder = "頭銜／機關／議員／里長關鍵字（如 教育、議員、里長、民眾）";

          const nameInput = document.createElement("input");
          nameInput.type = "text";
          nameInput.className = "input-prominent";
          nameInput.value = block.name || "";
          nameInput.placeholder = "姓名（輸入姓氏亦可聯想市府人員）";

          const citizenBtn = document.createElement("button");
          citizenBtn.type = "button";
          citizenBtn.className = "btn btn-secondary btn-sm";
          citizenBtn.textContent = "民眾";

          const suggestMenu = document.createElement("div");
          suggestMenu.className = "super-suggest-menu hidden";
          let currentMatches = [];
          let activeIdx = -1;

          const closeSuggest = () => {
            suggestMenu.classList.add("hidden");
            suggestMenu.innerHTML = "";
            currentMatches = [];
            activeIdx = -1;
          };

          const selectOfficial = (off) => {
            block.title = off.title;
            block.name = off.name;
            roleInput.value = off.title;
            nameInput.value = off.name;
            closeSuggest();
            updateAllPreviewsAndCounters();
          };

          const renderSuggestMenu = (queryText) => {
            const q = String(queryText || "").trim();
            if (!q) {
              closeSuggest();
              return;
            }
            const matches = searchOfficials(q).slice(0, 8);
            if (!matches.length) {
              closeSuggest();
              return;
            }
            currentMatches = matches;
            activeIdx = 0;
            suggestMenu.innerHTML = "";
            matches.forEach((off, idx) => {
              const itemBtn = document.createElement("button");
              itemBtn.type = "button";
              itemBtn.className = `super-suggest-item${idx === activeIdx ? " active" : ""}`;

              const mainSpan = document.createElement("span");
              mainSpan.className = "super-suggest-main";
              mainSpan.textContent = `${off.title} ${off.name}`;

              const metaSpan = document.createElement("span");
              metaSpan.className = "super-suggest-meta";
              metaSpan.textContent = `${off.agency}${off.note ? " · " + off.note : ""}`;

              itemBtn.append(mainSpan, metaSpan);
              itemBtn.addEventListener("mousedown", (e) => {
                e.preventDefault();
                selectOfficial(off);
              });
              suggestMenu.appendChild(itemBtn);
            });
            suggestMenu.classList.remove("hidden");
          };

          const handleSuggestKeydown = (e) => {
            if (suggestMenu.classList.contains("hidden") || !currentMatches.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              activeIdx = (activeIdx + 1) % currentMatches.length;
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              activeIdx = (activeIdx - 1 + currentMatches.length) % currentMatches.length;
            } else if (e.key === "Enter") {
              if (activeIdx >= 0 && currentMatches[activeIdx]) {
                e.preventDefault();
                selectOfficial(currentMatches[activeIdx]);
              }
              return;
            } else if (e.key === "Escape") {
              closeSuggest();
              return;
            } else {
              return;
            }
            Array.from(suggestMenu.children).forEach((el, i) => {
              el.classList.toggle("active", i === activeIdx);
            });
          };

          citizenBtn.addEventListener("click", () => {
            block.title = "民眾";
            block.name = "";
            roleInput.value = "民眾";
            nameInput.value = "";
            closeSuggest();
            updateAllPreviewsAndCounters();
          });

          roleInput.addEventListener("input", () => {
            block.title = roleInput.value;
            renderSuggestMenu(roleInput.value);
            updateAllPreviewsAndCounters();
          });
          nameInput.addEventListener("input", () => {
            block.name = nameInput.value;
            renderSuggestMenu(nameInput.value);
            updateAllPreviewsAndCounters();
          });
          roleInput.addEventListener("keydown", handleSuggestKeydown);
          nameInput.addEventListener("keydown", handleSuggestKeydown);
          roleInput.addEventListener("blur", () => setTimeout(closeSuggest, 160));
          nameInput.addEventListener("blur", () => setTimeout(closeSuggest, 160));

          grid.append(roleInput, nameInput, citizenBtn);
          wrap.append(grid, suggestMenu);
          blockEl.appendChild(wrap);
        } else if (block.type === "ns") {
          const nsInput = document.createElement("input");
          nsInput.type = "text";
          nsInput.className = "input-prominent";
          nsInput.value = block.text || "";
          nsInput.placeholder = "現場音說明（例如 現場）";
          nsInput.addEventListener("input", () => {
            block.text = nsInput.value;
            updateAllPreviewsAndCounters();
          });
          blockEl.appendChild(nsInput);
        }

        blocksList.appendChild(blockEl);
      });

      // Add block buttons
      const addRow = document.createElement("div");
      addRow.className = "segment-add-blocks";

      const addOsBtn = document.createElement("button");
      addOsBtn.type = "button";
      addOsBtn.className = "btn btn-secondary btn-xs";
      addOsBtn.textContent = "＋ 內文 (OS)";
      addOsBtn.addEventListener("click", () => {
        seg.blocks.push({ type: "os", text: "" });
        renderSegments();
        updateAllPreviewsAndCounters();
      });

      const addSuperBtn = document.createElement("button");
      addSuperBtn.type = "button";
      addSuperBtn.className = "btn btn-secondary btn-xs";
      addSuperBtn.textContent = "＋ 受訪者 (SUPER)";
      addSuperBtn.addEventListener("click", () => {
        seg.blocks.push({ type: "super", title: "", name: "" });
        renderSegments();
        updateAllPreviewsAndCounters();
      });

      const addNsBtn = document.createElement("button");
      addNsBtn.type = "button";
      addNsBtn.className = "btn btn-secondary btn-xs";
      addNsBtn.textContent = "＋ 現場音 (NS)";
      addNsBtn.addEventListener("click", () => {
        seg.blocks.push({ type: "ns", text: "現場" });
        renderSegments();
        updateAllPreviewsAndCounters();
      });

      addRow.append(addOsBtn, addSuperBtn, addNsBtn);

      card.append(header, titleRef, blocksList, addRow);
      els.segmentsContainer.appendChild(card);
    });

    requestAnimationFrame(() => {
      els.segmentsContainer.querySelectorAll("textarea.os-textarea").forEach((ta) => {
        applyOsTextareaSizing(ta);
      });
    });
  }

  function renderPaperPreview(model) {
    const container = els.paperPreview;
    container.innerHTML = "";
    const bullet = model.bullet || "■";

    const headerEl = document.createElement("div");
    headerEl.className = "a4-header";
    headerEl.textContent = model.stationHeader;
    container.appendChild(headerEl);

    const addField = (label, value) => {
      const p = document.createElement("p");
      p.className = "a4-line";
      const b = document.createElement("strong");
      b.textContent = label;
      const span = document.createElement("span");
      span.textContent = value || "";
      p.append(b, span);
      container.appendChild(p);
    };

    addField("【採訪日期】", model.dateRoc);
    addField("【採訪記者】", model.reporter);
    addField("【小標】", model.subTitle);
    addField("【地名標】", model.district);

    if (model.showShopInfo) {
      if (model.shopName) addField("【店名】", model.shopName);
      if (model.shopAddress) addField("【地址】", model.shopAddress);
    }

    const titlesHead = document.createElement("p");
    titlesHead.className = "a4-section-title";
    titlesHead.textContent = "【新聞標題】";
    container.appendChild(titlesHead);

    const rulerLine = document.createElement("p");
    rulerLine.className = "a4-line";
    rulerLine.textContent = "▓字數0：１２３４５６７８９ １２３４５６７８９";
    container.appendChild(rulerLine);

    model.segments.forEach((seg, idx) => {
      const p = document.createElement("p");
      p.className = "a4-line";
      const strong = document.createElement("strong");
      strong.textContent = `${bullet}標題${idx + 1}：${seg.title || ""}`;
      p.appendChild(strong);
      container.appendChild(p);
    });

    const leadHead = document.createElement("p");
    leadHead.className = "a4-section-title";
    leadHead.textContent = "【主播稿頭】";
    container.appendChild(leadHead);

    String(model.anchorLead || "").split(/\r?\n/).forEach((line) => {
      const p = document.createElement("p");
      p.className = "a4-line";
      p.textContent = line || "\u00a0";
      container.appendChild(p);
    });

    const bodyHead = document.createElement("p");
    bodyHead.className = "a4-section-title";
    bodyHead.textContent = "【內文】";
    container.appendChild(bodyHead);

    model.segments.forEach((seg, idx) => {
      const segHead = document.createElement("p");
      segHead.className = "a4-seg-head";
      // 固定只輸出「■標題N：」
      segHead.textContent = `${bullet}標題${idx + 1}：`;
      container.appendChild(segHead);

      seg.blocks.forEach((block) => {
        if (block.type === "os") {
          String(block.text || "").split(/\r?\n/).forEach((line) => {
            const p = document.createElement("p");
            p.className = "a4-line";
            p.textContent = line || "\u00a0";
            container.appendChild(p);
          });
        } else if (block.type === "super") {
          const p = document.createElement("p");
          p.className = "a4-super";
          const body = [block.title, block.name].map((s) => String(s || "").trim()).filter(Boolean).join(" ");
          p.textContent = body ? `SUPER ${body}` : "SUPER ";
          container.appendChild(p);
        } else if (block.type === "ns") {
          const p = document.createElement("p");
          p.className = "a4-ns";
          const nsText = String(block.text || "").trim();
          p.textContent = nsText ? `NS ${nsText}` : "NS";
          container.appendChild(p);
        }
      });
    });

    const signoffEl = document.createElement("p");
    signoffEl.className = "a4-signoff";
    signoffEl.textContent = `${model.signoffPrefix}${model.signoffText}`;
    container.appendChild(signoffEl);

    if (model.enableYt) {
      const ytWrap = document.createElement("div");
      ytWrap.className = "a4-yt-divider";

      const ytTitleP = document.createElement("p");
      ytTitleP.className = "a4-line";
      const ytTitleBold = document.createElement("strong");
      ytTitleBold.textContent = "【YT標題】：";
      const ytTitleSpan = document.createElement("span");
      ytTitleSpan.textContent = model.ytTitle || "";
      ytTitleP.append(ytTitleBold, ytTitleSpan);
      ytWrap.appendChild(ytTitleP);

      const ytDescHead = document.createElement("p");
      ytDescHead.className = "a4-section-title";
      ytDescHead.textContent = "【YT說明】";
      ytWrap.appendChild(ytDescHead);

      if (model.ytDescription) {
        model.ytDescription.split(/\r?\n/).forEach((line) => {
          const p = document.createElement("p");
          p.className = "a4-line";
          p.textContent = line || "\u00a0";
          ytWrap.appendChild(p);
        });
        if (model.ytHashtags.length) {
          const gap = document.createElement("p");
          gap.className = "a4-line";
          gap.textContent = "\u00a0";
          ytWrap.appendChild(gap);
        }
      }

      model.ytHashtags.forEach((tag) => {
        const p = document.createElement("p");
        p.className = "a4-line";
        p.textContent = `#${tag}`;
        ytWrap.appendChild(p);
      });

      if (model.ytCommaTags.length) {
        const spacer = document.createElement("p");
        spacer.className = "a4-line";
        spacer.textContent = "\u00a0";
        ytWrap.appendChild(spacer);

        model.ytCommaTags.forEach((tag) => {
          const p = document.createElement("p");
          p.className = "a4-line";
          p.textContent = `,${tag}`;
          ytWrap.appendChild(p);
        });
      }

      container.appendChild(ytWrap);
    }
  }

  function updateCountersAndSummary(model) {
    const subLen = countNewsChars(draft.subTitle);
    const subMax = config.subTitleMaxChars || 6;
    els.subTitleCounter.textContent = `${subLen} / ${subMax} 字`;
    els.subTitleCounter.className = `counter-pill${subLen > subMax ? " warn" : subLen > 0 ? " ok" : ""}`;

    const leadChars = countBodyChars(draft.anchorLead);
    const leadSec = estimateSeconds(leadChars, config.speechRateCharsPerSec);
    els.leadStats.textContent = `${leadChars} 字 · 約 ${leadSec} 秒`;

    els.titlesSummary.textContent = `共 ${draft.segments.length} 則標題 · 與下方破口自動連動`;

    let totalOsChars = 0;
    draft.segments.forEach((seg) => {
      seg.blocks.forEach((b) => {
        if (b.type === "os") {
          totalOsChars += countBodyChars(b.text);
        }
      });
    });
    const totalOsSec = estimateSeconds(totalOsChars, config.speechRateCharsPerSec);
    els.segmentsSummary.textContent = `共 ${draft.segments.length} 段 · 內文 ${totalOsChars} 字 · 約 ${totalOsSec} 秒`;
    if (els.estDurationDisplay) {
      els.estDurationDisplay.value = formatDurationText(totalOsSec, totalOsChars);
    }

    els.ytTagCounter.textContent = `共 ${model.ytHashtags.length} 個標籤`;
  }

  function updateAllPreviewsAndCounters() {
    syncYtAutoFields();
    const model = buildOutputModel(draft, config);
    updateCountersAndSummary(model);
    renderPaperPreview(model);
    els.plainPreview.textContent = buildFullPlainText(model);
    persistDraft();
  }

  function syncFormFromDraft() {
    els.inputDateRoc.value = draft.dateRoc || "";
    const iso = rocToIso(draft.dateRoc);
    if (iso) els.inputDatePicker.value = iso;

    els.inputReporter.value = draft.reporter || "";
    els.inputSubTitle.value = draft.subTitle || "";
    els.inputDistrict.value = draft.district || "";
    els.chkShowShopInfo.checked = Boolean(draft.showShopInfo);
    els.shopInfoBody.classList.toggle("hidden", !draft.showShopInfo);
    els.inputShopName.value = draft.shopName || "";
    els.inputShopAddress.value = draft.shopAddress || "";
    els.inputAnchorLead.value = draft.anchorLead || "";

    els.chkAutoSignoff.checked = Boolean(draft.autoSignoff);
    els.signoffPrefixPreview.textContent = config.signoffPrefix || "■台呼：";
    els.inputSignoff.value = draft.signoffText || "";
    syncSignoffFromReporter();

    els.chkAutoYtTitle.checked = Boolean(draft.autoYtTitle);
    els.chkAutoYtDesc.checked = Boolean(draft.autoYtDesc);
    els.inputYtKeywords.value = draft.ytKeywords || "";
    els.chkYtIncludeFixed.checked = Boolean(draft.ytIncludeFixed);
    els.chkYtIncludeDateTag.checked = Boolean(draft.ytIncludeDateTag);

    renderReporterChips();
    renderTitles();
    renderSegments();
    updateAllPreviewsAndCounters();
  }

  // ---------- Appearance Modal Logic ----------

  function syncAppearanceModalUI(appCfg) {
    els.appModeLight.classList.toggle("active", appCfg.mode === "light");
    els.appModeDark.classList.toggle("active", appCfg.mode === "dark");
    els.appModeCustom.classList.toggle("active", appCfg.mode === "custom");

    els.customAppearancePanel.classList.toggle("hidden", appCfg.mode !== "custom");
    els.appBgColor.value = appCfg.customBgColor || DEFAULT_APPEARANCE.customBgColor;
    els.appNavyColor.value = appCfg.customNavyColor || DEFAULT_APPEARANCE.customNavyColor;
    els.appAccentColor.value = appCfg.customAccentColor || DEFAULT_APPEARANCE.customAccentColor;
    els.appCardOpacity.value = appCfg.customCardOpacity;
    els.appCardOpacityVal.textContent = `${appCfg.customCardOpacity}%`;

    els.appCardStyleLight.classList.toggle("btn-primary", appCfg.customCardStyle !== "dark");
    els.appCardStyleLight.classList.toggle("btn-secondary", appCfg.customCardStyle === "dark");
    els.appCardStyleDark.classList.toggle("btn-primary", appCfg.customCardStyle === "dark");
    els.appCardStyleDark.classList.toggle("btn-secondary", appCfg.customCardStyle !== "dark");

    els.appOverlayOpacity.value = appCfg.wallpaperOverlayOpacity;
    els.appOverlayOpacityVal.textContent = `${appCfg.wallpaperOverlayOpacity}%`;
    els.appWallpaperBlur.value = appCfg.wallpaperBlur;
    els.appWallpaperBlurVal.textContent = `${appCfg.wallpaperBlur}px`;
    els.wallpaperStatus.textContent = appCfg.wallpaperDataUrl ? "已載入自訂圖片底圖" : "尚未設定圖片底圖";
  }

  function openAppearanceModal() {
    tempAppearance = clone(appearance);
    syncAppearanceModalUI(tempAppearance);
    els.appearanceModal.classList.remove("hidden");
  }

  function closeAppearanceModal(revert) {
    if (revert) {
      applyAppearance(appearance);
    }
    tempAppearance = null;
    els.appearanceModal.classList.add("hidden");
  }

  function compressImageToDataUrl(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w >= h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        callback(dataUrl);
      };
      img.onerror = () => showToast("圖片讀取失敗，請換一張圖片", true);
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  }

  // ---------- Settings Modal ----------

  function openSettingsModal() {
    document.getElementById("cfgStationHeader").value = config.stationHeader || "";
    document.getElementById("cfgStationTag").value = config.stationTag || "";
    document.getElementById("cfgDefaultReporter").value = config.defaultReporter || "";
    document.getElementById("cfgSignoffPrefix").value = config.signoffPrefix || "";
    document.getElementById("cfgSignoffTemplate").value = config.signoffTemplate || "";
    document.getElementById("cfgBullet").value = config.bulletSymbol || "■";
    document.getElementById("cfgTitleMax").value = config.titleMaxChars || 20;
    document.getElementById("cfgSubTitleMax").value = config.subTitleMaxChars || 6;
    document.getElementById("cfgDefaultSegments").value = config.defaultSegmentCount || 3;
    document.getElementById("cfgSpeechRate").value = config.speechRateCharsPerSec || 4.0;
    document.getElementById("cfgOsBoxRows").value = config.osBoxRows || 5;
    document.getElementById("cfgOsBoxAutoResize").checked = config.osBoxAutoResize !== false;
    document.getElementById("cfgGeminiApiKey").value = config.geminiApiKey || "";
    document.getElementById("cfgReporterList").value = (config.reporterList || []).join(", ");
    document.getElementById("cfgCustomTypoRules").value = config.customTypoRules || "";
    document.getElementById("cfgYtFixedTags").value = (config.ytFixedHashtags || []).join(", ");
    document.getElementById("cfgYtPromo").value = config.ytChannelPromo || "";
    els.settingsModal.classList.remove("hidden");
  }

  function closeSettingsModal() {
    els.settingsModal.classList.add("hidden");
  }

  function readSettingsForm() {
    const splitNames = (str) =>
      String(str || "")
        .split(/[,，\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);

    return mergeConfig({
      ...config,
      stationHeader: document.getElementById("cfgStationHeader").value.trim() || "【港都新聞】新聞稿單",
      stationTag: document.getElementById("cfgStationTag").value.trim() || "【港都新聞】",
      defaultReporter: document.getElementById("cfgDefaultReporter").value.trim(),
      signoffPrefix: document.getElementById("cfgSignoffPrefix").value,
      signoffTemplate: document.getElementById("cfgSignoffTemplate").value.trim() || "記者 {reporter} 高雄報導",
      bulletSymbol: document.getElementById("cfgBullet").value.trim() || "■",
      titleMaxChars: Number(document.getElementById("cfgTitleMax").value) || 20,
      subTitleMaxChars: Number(document.getElementById("cfgSubTitleMax").value) || 6,
      defaultSegmentCount: Number(document.getElementById("cfgDefaultSegments").value) || 3,
      speechRateCharsPerSec: Number(document.getElementById("cfgSpeechRate").value) || 4.0,
      osBoxRows: Number(document.getElementById("cfgOsBoxRows").value) || 5,
      osBoxAutoResize: document.getElementById("cfgOsBoxAutoResize").checked,
      geminiApiKey: document.getElementById("cfgGeminiApiKey").value.trim(),
      reporterList: splitNames(document.getElementById("cfgReporterList").value),
      customTypoRules: document.getElementById("cfgCustomTypoRules").value,
      ytFixedHashtags: parseTagList(document.getElementById("cfgYtFixedTags").value),
      ytChannelPromo: document.getElementById("cfgYtPromo").value
    });
  }

  function applyConfigToCurrentDraft(nextConfig) {
    draft.reporter = nextConfig.defaultReporter || draft.reporter;
    if (draft.autoSignoff) {
      draft.signoffText = formatSignoff(nextConfig.signoffTemplate, draft.reporter);
    }
  }

  function buildDocxFilename(model) {
    const datePart = String(model.dateRoc || dateToRoc(new Date())).trim();
    const firstTitle = model.segments && model.segments[0] ? String(model.segments[0].title || "").trim() : "";
    const titlePart = firstTitle || String(model.subTitle || "").trim() || "新聞稿";
    const repPart = model.reporter ? `(${String(model.reporter).trim()})` : "";
    const rawName = `${datePart} ${titlePart}${repPart}`.replace(/[\\/:*?"<>|]/g, "_");
    return `${rawName}.docx`;
  }

  // ---------- Officials Directory, Admin Auth & Change Log ----------

  function loadOfficials() {
    const defaults = clone(window.DEFAULT_KCG_OFFICIALS || []);
    try {
      const saved = localStorage.getItem(OFFICIALS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length) {
          let list = parsed;
          if (localStorage.getItem(OFFICIALS_KPD_MIGRATION_KEY) !== "done") {
            const headCategories = new Set(["市府高層", "局處首長", "委員會與其他"]);
            const authoritativeHeads = defaults.filter((d) => headCategories.has(d.category));
            const nonHeadEntries = list.filter(
              (o) => o && !headCategories.has(o.category) && !(o.id === "kcg-41" && o.name === "康裕成")
            );
            list = [...authoritativeHeads, ...nonHeadEntries];
            saveOfficialsToStorage(list);
            localStorage.setItem(OFFICIALS_KPD_MIGRATION_KEY, "done");
          }
          // 若舊版快取尚未包含議員或里長，自動補齊預設議員與里長並移除舊版重複的 kcg-41 康裕成
          const hasCouncilor = list.some((o) => o && o.category === "市議員");
          const hasVillage = list.some((o) => o && o.category === "里長");
          if (!hasCouncilor || !hasVillage) {
            const cleaned = list.filter((o) => !(o && o.id === "kcg-41" && o.name === "康裕成"));
            const existingIds = new Set(cleaned.map((o) => o && o.id));
            defaults.forEach((d) => {
              if ((d.category === "市議員" || d.category === "里長") && !existingIds.has(d.id)) {
                cleaned.push(d);
              }
            });
            saveOfficialsToStorage(cleaned);
            return cleaned;
          }
          return list;
        }
      }
    } catch (e) {
      // ignore
    }
    try {
      localStorage.setItem(OFFICIALS_KPD_MIGRATION_KEY, "done");
    } catch (e) {
      // ignore
    }
    return defaults;
  }

  function saveOfficialsToStorage(list) {
    try {
      localStorage.setItem(OFFICIALS_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      // ignore
    }
  }

  function loadOfficialsLogs() {
    try {
      const saved = localStorage.getItem(OFFICIALS_LOG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      // ignore
    }
    return [];
  }

  function saveOfficialsLogsToStorage(logs) {
    try {
      localStorage.setItem(OFFICIALS_LOG_STORAGE_KEY, JSON.stringify(logs));
    } catch (e) {
      // ignore
    }
  }

  function getAdminPassword() {
    try {
      return localStorage.getItem(ADMIN_PWD_STORAGE_KEY) || DEFAULT_ADMIN_PWD;
    } catch (e) {
      return DEFAULT_ADMIN_PWD;
    }
  }

  function setAdminPassword(pwd) {
    try {
      localStorage.setItem(ADMIN_PWD_STORAGE_KEY, pwd);
    } catch (e) {
      // ignore
    }
  }

  function formatTimestamp(d) {
    const dt = d instanceof Date ? d : new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}:${pad(dt.getSeconds())}`;
  }

  function formatOfficialsLogsAsText(logs) {
    if (!logs || !logs.length) {
      return "# 【港都新聞】機關首長、人事異動記錄檔\n(尚無異動記錄)\n";
    }
    const header = "# 【港都新聞】高雄市政府機關首長、人事異動記錄檔\n";
    const lines = logs.map(
      (entry) => `[${entry.timestamp}] [管理員:${entry.admin}] [${entry.action}] ${entry.target} | ${entry.detail}`
    );
    return header + lines.join("\n") + "\n";
  }

  async function writeLogToBoundFile(logs) {
    if (!logFileHandle) return;
    try {
      const writable = await logFileHandle.createWritable();
      await writable.write(formatOfficialsLogsAsText(logs));
      await writable.close();
      els.logFileStatus.textContent = `已同步寫入本機檔案：${logFileHandle.name}`;
    } catch (err) {
      showToast("寫入綁定的 .log 檔案失敗，請重新綁定", true);
    }
  }

  function appendOfficialLog(action, target, detail) {
    const entry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: formatTimestamp(new Date()),
      admin: adminSession.name || "管理員",
      action,
      target,
      detail
    };
    officialsLogs.unshift(entry);
    saveOfficialsLogsToStorage(officialsLogs);
    writeLogToBoundFile(officialsLogs);
    renderOfficialsLogs();
  }

  function searchOfficials(query) {
    const q = String(query || "").trim().toLowerCase();
    if (!q) return officials;
    const terms = q.split(/\s+/).filter(Boolean);
    return officials.filter((o) => {
      const hay = `${o.category} ${o.agency} ${o.title} ${o.name} ${o.keywords || ""} ${o.note || ""}`.toLowerCase();
      return terms.every((t) => hay.includes(t));
    });
  }

  function formatOfficialBrief(o) {
    return `${o.category}｜${o.agency}｜${o.title} ${o.name}${o.note ? " (" + o.note + ")" : ""}`;
  }

  function renderOfficialsAuthUI() {
    const isUnlocked = Boolean(adminSession.unlocked);
    els.officialsAuthBadge.textContent = isUnlocked
      ? `管理員編輯模式（操作者：${adminSession.name}）`
      : "一般檢視模式（唯讀）";
    els.officialsAuthBadge.className = `role-badge ${isUnlocked ? "badge-input" : "badge-auto"}`;
    els.btnToggleAdminLogin.classList.toggle("hidden", isUnlocked);
    els.btnChangeAdminPwd.classList.toggle("hidden", !isUnlocked);
    els.btnLockAdmin.classList.toggle("hidden", !isUnlocked);
    els.officialsAdminActions.classList.toggle("hidden", !isUnlocked);
    if (!isUnlocked) {
      els.officialFormPanel.classList.add("hidden");
      els.adminPwdChangePanel.classList.add("hidden");
      els.officialsSyncPanel.classList.add("hidden");
    }
  }

  function renderSyncDiffList() {
    const diffs = syncState.diffs || [];
    els.officialsSyncDiffList.innerHTML = "";
    if (!diffs.length) {
      els.officialsSyncConfirmBar.classList.add("hidden");
      return;
    }

    diffs.forEach((diff) => {
      const row = document.createElement("label");
      row.className = `sync-diff-item${diff.type === "added" ? " is-added" : ""}`;

      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = syncState.selectedIds.has(diff.diffId);
      chk.addEventListener("change", () => {
        if (chk.checked) syncState.selectedIds.add(diff.diffId);
        else syncState.selectedIds.delete(diff.diffId);
        els.officialsSyncQuestion.textContent = `已勾選 ${syncState.selectedIds.size} / ${diffs.length} 筆異動，是否更新覆蓋現有名單？`;
        els.btnConfirmSyncApply.disabled = syncState.selectedIds.size === 0;
      });

      const body = document.createElement("div");
      body.style.flex = "1";

      const head = document.createElement("div");
      head.style.fontWeight = "700";
      head.textContent =
        diff.type === "changed"
          ? `【人員異動】${diff.after.category} · ${diff.after.agency}`
          : `【新增人員】${diff.after.category} · ${diff.after.agency}`;

      const detail = document.createElement("div");
      if (diff.type === "changed" && diff.before) {
        const beforeSpan = document.createElement("span");
        beforeSpan.className = "sync-diff-before";
        beforeSpan.textContent = `${diff.before.title} ${diff.before.name}`;

        const arrow = document.createTextNode("  →  ");

        const afterSpan = document.createElement("span");
        afterSpan.className = "sync-diff-after";
        afterSpan.textContent = `${diff.after.title} ${diff.after.name}`;

        detail.append(beforeSpan, arrow, afterSpan);
      } else {
        const afterSpan = document.createElement("span");
        afterSpan.className = "sync-diff-after";
        afterSpan.textContent = `${diff.after.title} ${diff.after.name}`;
        detail.appendChild(afterSpan);
      }

      body.append(head, detail);
      row.append(chk, body);
      els.officialsSyncDiffList.appendChild(row);
    });

    els.officialsSyncQuestion.textContent = `偵測到 ${diffs.length} 筆人員異動（已勾選 ${syncState.selectedIds.size} 筆），是否更新覆蓋現有名單？`;
    els.btnConfirmSyncApply.disabled = syncState.selectedIds.size === 0;
    els.officialsSyncConfirmBar.classList.remove("hidden");
  }

  function applyFetchedOfficialsForDiff(fetched, sourceLabel) {
    const list = Array.isArray(fetched) ? fetched : [];
    if (!list.length) {
      els.officialsSyncStatus.textContent = `⚠ 未從${sourceLabel || "資料來源"}解析出有效首長名單，請確認內容格式是否正確。`;
      showToast("未解析出有效名單", true);
      return;
    }
    const diffRes = window.OfficialsUpdater.diffOfficialsLists(officials, list);
    const allDiffs = [...diffRes.changed, ...diffRes.added];
    syncState = {
      diffs: allDiffs,
      selectedIds: new Set(allDiffs.map((d) => d.diffId))
    };

    if (!allDiffs.length) {
      els.officialsSyncStatus.textContent = `✓ 比對完成（${sourceLabel || "網路資料"}，共查核 ${diffRes.fetchedTotal} 筆）：目前名錄與最新資料一致，沒有人員異動。`;
      renderSyncDiffList();
      showToast("目前名單與最新資料一致，無異動");
    } else {
      els.officialsSyncStatus.textContent = `（${sourceLabel || "網路資料"}）共查核 ${diffRes.fetchedTotal} 筆資料：發現 ${diffRes.changed.length} 筆人員異動、${diffRes.added.length} 筆新增人員（另有 ${diffRes.unchangedCount} 筆相符）。`;
      renderSyncDiffList();
    }
  }

  async function runOfficialsOnlineSync() {
    if (!window.OfficialsUpdater) {
      showToast("線上比對模組尚未載入", true);
      return;
    }
    syncState = { diffs: [], selectedIds: new Set() };
    els.officialsSyncDiffList.innerHTML = "";
    els.officialsSyncConfirmBar.classList.add("hidden");
    els.btnRunSyncCheck.disabled = true;
    els.officialsSyncStatus.textContent = "正在從高雄市政府人事處網頁抓取最新首長名單並比對中，請稍候...";

    try {
      const fetched = await window.OfficialsUpdater.fetchFromKcgPersonnel();
      els.kcgKpdHelperBox.classList.add("hidden");
      applyFetchedOfficialsForDiff(fetched, "高市府人事處官網");
    } catch (err) {
      if (err && err.code === "KCG_CORS_BLOCKED") {
        els.kcgKpdHelperBox.classList.remove("hidden");
        els.officialsSyncStatus.textContent =
          "ℹ 因瀏覽器安全性限制，直接開啟 index.html (file://) 時無法直接跨網域讀取市府網頁；請依下方方式一（執行 .bat 一鍵抓取）或方式二（Ctrl+A / Ctrl+C 複製貼上）進行比對。";
      } else {
        els.officialsSyncStatus.textContent = `⚠ 線上抓取失敗：${err.message}`;
        showToast(`線上比對失敗：${err.message}`, true);
      }
    } finally {
      els.btnRunSyncCheck.disabled = false;
    }
  }

  function renderOfficialsTable() {
    const q = els.inputOfficialsSearch.value || "";
    const cat = els.selectOfficialsCategory.value || "";
    const filtered = searchOfficials(q).filter((o) => !cat || o.category === cat);
    els.officialsTableBody.innerHTML = "";

    if (!filtered.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.className = "help-text";
      td.style.textAlign = "center";
      td.style.padding = "18px";
      td.textContent = "查無符合的機關首長或人員資料";
      tr.appendChild(td);
      els.officialsTableBody.appendChild(tr);
      return;
    }

    filtered.forEach((off) => {
      const tr = document.createElement("tr");

      const tdCat = document.createElement("td");
      tdCat.textContent = off.category || "";
      const tdAgency = document.createElement("td");
      tdAgency.textContent = off.agency || "";
      const tdTitle = document.createElement("td");
      tdTitle.textContent = off.title || "";
      const tdName = document.createElement("td");
      const strongName = document.createElement("strong");
      strongName.textContent = off.name || "";
      tdName.appendChild(strongName);
      const tdNote = document.createElement("td");
      tdNote.textContent = off.note || "";

      const tdAct = document.createElement("td");
      const actGroup = document.createElement("div");
      actGroup.className = "input-inline-group";

      const btnCopy = document.createElement("button");
      btnCopy.type = "button";
      btnCopy.className = "btn btn-secondary btn-xs";
      btnCopy.textContent = "複製";
      btnCopy.addEventListener("click", () => {
        copyToClipboard(`SUPER ${off.title} ${off.name}`.trim(), `已複製：SUPER ${off.title} ${off.name}`);
      });
      actGroup.appendChild(btnCopy);

      if (adminSession.unlocked) {
        const btnEdit = document.createElement("button");
        btnEdit.type = "button";
        btnEdit.className = "btn btn-primary btn-xs";
        btnEdit.textContent = "改";
        btnEdit.addEventListener("click", () => {
          editingOfficialId = off.id;
          els.officialFormTitle.textContent = `修改資料：${off.agency} ${off.name}`;
          els.inputOffCategory.value = off.category || "局處首長";
          els.inputOffAgency.value = off.agency || "";
          els.inputOffTitle.value = off.title || "";
          els.inputOffName.value = off.name || "";
          els.inputOffKeywords.value = off.keywords || "";
          els.inputOffNote.value = off.note || "";
          els.officialFormPanel.classList.remove("hidden");
          els.inputOffName.focus();
        });

        const btnDel = document.createElement("button");
        btnDel.type = "button";
        btnDel.className = "btn btn-danger-outline btn-xs";
        btnDel.textContent = "刪";
        btnDel.addEventListener("click", () => {
          if (!confirm(`確定要刪除「${off.title} ${off.name}」嗎？`)) return;
          const idx = officials.findIndex((x) => x.id === off.id);
          if (idx >= 0) {
            const removed = officials.splice(idx, 1)[0];
            saveOfficialsToStorage(officials);
            appendOfficialLog("刪除人員", `${removed.agency} ${removed.name}`, `刪除：${formatOfficialBrief(removed)}`);
            renderOfficialsTable();
            showToast("已刪除並寫入異動 Log");
          }
        });

        actGroup.append(btnEdit, btnDel);
      }

      tdAct.appendChild(actGroup);
      tr.append(tdCat, tdAgency, tdTitle, tdName, tdNote, tdAct);
      els.officialsTableBody.appendChild(tr);
    });
  }

  function renderOfficialsLogs() {
    els.officialsLogList.innerHTML = "";
    if (!officialsLogs.length) {
      const empty = document.createElement("p");
      empty.className = "help-text";
      empty.style.textAlign = "center";
      empty.style.padding = "20px";
      empty.textContent = "目前尚無管理員異動記錄";
      els.officialsLogList.appendChild(empty);
      return;
    }
    officialsLogs.forEach((entry) => {
      const item = document.createElement("div");
      item.className = "log-entry-item";

      const meta = document.createElement("div");
      meta.className = "log-entry-meta";
      const left = document.createElement("span");
      left.textContent = `[${entry.action}] ${entry.target}`;
      const right = document.createElement("span");
      right.textContent = `${entry.timestamp} · 操作者：${entry.admin}`;
      meta.append(left, right);

      const detail = document.createElement("div");
      detail.textContent = entry.detail || "";

      item.append(meta, detail);
      els.officialsLogList.appendChild(item);
    });
  }

  function openOfficialsModal() {
    els.adminLoginPanel.classList.add("hidden");
    els.adminPwdChangePanel.classList.add("hidden");
    els.officialFormPanel.classList.add("hidden");
    renderOfficialsAuthUI();
    renderOfficialsTable();
    renderOfficialsLogs();
    els.officialsModal.classList.remove("hidden");
  }

  function closeOfficialsModal() {
    els.officialsModal.classList.add("hidden");
  }

  // ---------- Version Changelog Modal ----------

  function renderChangelogList() {
    if (!els.changelogList) return;
    els.changelogList.innerHTML = "";
    APP_CHANGELOG.forEach((entry, idx) => {
      const card = document.createElement("div");
      card.className = `changelog-item${idx === 0 ? " is-latest" : ""}`;

      const head = document.createElement("div");
      head.className = "changelog-head";

      const verTag = document.createElement("span");
      verTag.className = "changelog-ver-tag";
      verTag.textContent = idx === 0 ? `${entry.version}（目前版本）` : entry.version;

      const dateSpan = document.createElement("span");
      dateSpan.className = "changelog-date";
      dateSpan.textContent = entry.date || "";

      head.append(verTag, dateSpan);

      const ul = document.createElement("ul");
      ul.className = "changelog-bullets";
      (entry.items || []).forEach((line) => {
        const li = document.createElement("li");
        li.textContent = line;
        ul.appendChild(li);
      });

      card.append(head, ul);
      els.changelogList.appendChild(card);
    });
    if (els.changelogCurrentVer) {
      els.changelogCurrentVer.textContent = APP_VERSION;
    }
  }

  function openChangelogModal() {
    renderChangelogList();
    if (els.changelogModal) els.changelogModal.classList.remove("hidden");
  }

  function closeChangelogModal() {
    if (els.changelogModal) els.changelogModal.classList.add("hidden");
  }

  // ---------- Spell Check Modal ----------

  let spellRunToken = 0;
  let spellProgressTimer = null;

  function clearSpellProgressTimer() {
    if (spellProgressTimer) {
      clearInterval(spellProgressTimer);
      spellProgressTimer = null;
    }
  }

  function setSpellButtonsBusy(isBusy) {
    if (els.btnRunOfflineSpell) els.btnRunOfflineSpell.disabled = isBusy;
    if (els.btnRunAiSpell) els.btnRunAiSpell.disabled = isBusy;
    if (isBusy && els.btnApplyAllSpell) els.btnApplyAllSpell.disabled = true;
  }

  function showSpellProgress(percent, stage, detail, elapsedSec) {
    if (!els.spellProgressBox) return;
    const pct = Math.max(0, Math.min(100, Math.round(Number(percent) || 0)));
    els.spellProgressBox.classList.remove("hidden");
    if (els.spellProgressText) els.spellProgressText.textContent = stage || "偵測中...";
    if (els.spellProgressMeta) {
      els.spellProgressMeta.textContent =
        typeof elapsedSec === "number" ? `${pct}% · ${elapsedSec.toFixed(1)}s` : `${pct}%`;
    }
    if (els.spellProgressFill) els.spellProgressFill.style.width = `${pct}%`;
    if (els.spellProgressDetail) els.spellProgressDetail.textContent = detail || "";
  }

  function hideSpellProgress() {
    clearSpellProgressTimer();
    if (els.spellProgressBox) els.spellProgressBox.classList.add("hidden");
  }

  function runAndRenderSpellCheck(useAi) {
    if (!window.NewsSpellChecker) {
      showToast("錯字偵測模組尚未載入", true);
      return;
    }

    const runId = ++spellRunToken;
    clearSpellProgressTimer();
    const activeFields = window.NewsSpellChecker.collectDraftFields(draft).filter((f) => f.text.trim());

    if (useAi) {
      const startAt = Date.now();
      let currentStage = "步驟 1/4：準備進行 AI 深度語意校對...";
      let currentDetail = activeFields.length
        ? `即將檢核共 ${activeFields.length} 個區段：${activeFields[0].label}`
        : "正在檢查稿單內容...";
      let currentPct = 8;
      let cycleIdx = 0;

      setSpellButtonsBusy(true);
      els.spellCheckSummary.textContent = "正在執行 Gemini AI 深度錯字校對（請稍候，切勿重複點擊）...";
      els.spellCheckList.innerHTML = "";
      showSpellProgress(currentPct, currentStage, currentDetail, 0);

      spellProgressTimer = setInterval(() => {
        if (runId !== spellRunToken) {
          clearSpellProgressTimer();
          return;
        }
        const elapsedSec = (Date.now() - startAt) / 1000;
        if (currentPct >= 40 && currentPct < 88) {
          currentPct = Math.min(88, currentPct + 2);
        }
        if (activeFields.length) {
          const f = activeFields[cycleIdx % activeFields.length];
          cycleIdx += 1;
          currentDetail = `正在檢核區段 (${((cycleIdx - 1) % activeFields.length) + 1}/${activeFields.length})：${f.label}（等待 Gemini 回應中）`;
        }
        showSpellProgress(currentPct, currentStage, currentDetail, elapsedSec);
      }, 400);

      window.NewsSpellChecker.runAiSpellCheck(draft, config.geminiApiKey, (prog) => {
        if (runId !== spellRunToken || !prog) return;
        currentPct = Math.max(currentPct, Number(prog.percent) || 0);
        if (prog.stage) currentStage = prog.stage;
        if (prog.detail) currentDetail = prog.detail;
        const elapsedSec = (Date.now() - startAt) / 1000;
        els.spellCheckSummary.textContent = currentStage;
        showSpellProgress(currentPct, currentStage, currentDetail, elapsedSec);
      })
        .then((res) => {
          if (runId !== spellRunToken) return;
          clearSpellProgressTimer();
          setSpellButtonsBusy(false);
          hideSpellProgress();
          spellState = {
            issues: res.issues,
            fields: res.fields,
            sourceLabel: res.modelUsed ? `AI 深度校對 (${res.modelUsed})` : "AI 深度校對"
          };
          renderSpellCheckList();
        })
        .catch((err) => {
          if (runId !== spellRunToken) return;
          clearSpellProgressTimer();
          showToast(err.message, true);
          showSpellProgress(95, "AI 連線異常，改以離線詞庫備援偵測中...", err.message);
          setTimeout(() => {
            if (runId !== spellRunToken) return;
            setSpellButtonsBusy(false);
            hideSpellProgress();
            const offRes = window.NewsSpellChecker.runOfflineSpellCheck(draft, {
              officials,
              customTypoRules: config.customTypoRules
            });
            spellState = { issues: offRes.issues, fields: offRes.fields, sourceLabel: "離線詞庫" };
            renderSpellCheckList();
          }, 260);
        });
      return;
    }

    // Offline spellcheck with visible step-by-step section progress feedback
    setSpellButtonsBusy(true);
    els.spellCheckList.innerHTML = "";
    const totalFields = activeFields.length;
    if (!totalFields) {
      setSpellButtonsBusy(false);
      hideSpellProgress();
      const res = window.NewsSpellChecker.runOfflineSpellCheck(draft, {
        officials,
        customTypoRules: config.customTypoRules
      });
      spellState = { issues: res.issues, fields: res.fields, sourceLabel: "離線詞庫" };
      renderSpellCheckList();
      return;
    }

    els.spellCheckSummary.textContent = `正在以離線詞庫掃描全篇 ${totalFields} 個區段...`;
    let scanIdx = 0;
    const stepMs = Math.max(25, Math.min(60, Math.floor(280 / totalFields)));
    const advanceOfflineProgress = () => {
      if (runId !== spellRunToken) return;
      if (scanIdx < totalFields) {
        const f = activeFields[scanIdx];
        const pct = Math.round(((scanIdx + 1) / totalFields) * 90);
        showSpellProgress(
          pct,
          `正在掃描區段 (${scanIdx + 1}/${totalFields})：${f.label}`,
          "檢查常用錯別字、簡體字殘留、標點符號與高雄首長人名..."
        );
        scanIdx += 1;
        setTimeout(advanceOfflineProgress, stepMs);
        return;
      }
      const res = window.NewsSpellChecker.runOfflineSpellCheck(draft, {
        officials,
        customTypoRules: config.customTypoRules
      });
      showSpellProgress(100, "離線詞庫掃描完成", `共檢核 ${totalFields} 個區段，檢出 ${res.issues.length} 處疑似問題`);
      setTimeout(() => {
        if (runId !== spellRunToken) return;
        setSpellButtonsBusy(false);
        hideSpellProgress();
        spellState = { issues: res.issues, fields: res.fields, sourceLabel: "離線詞庫" };
        renderSpellCheckList();
      }, 120);
    };
    advanceOfflineProgress();
  }

  function renderSpellCheckList() {
    const issues = spellState.issues || [];
    const pendingCount = issues.filter((i) => i.status === "pending").length;

    if (!issues.length) {
      els.spellCheckSummary.textContent = `✓（${spellState.sourceLabel}）掃描完成：未發現錯別字、簡體字殘留或標點異常！`;
      els.spellCheckList.innerHTML =
        '<div class="spell-summary-bar" style="justify-content:center; padding:22px;">全篇稿單目前沒有偵測到疑似錯字 🎉</div>';
      els.btnApplyAllSpell.disabled = true;
      return;
    }

    els.spellCheckSummary.textContent = `（${spellState.sourceLabel}）共偵測到 ${issues.length} 處疑似問題，尚餘 ${pendingCount} 處待確認`;
    els.btnApplyAllSpell.disabled = pendingCount === 0;
    els.spellCheckList.innerHTML = "";

    const fieldMap = new Map((spellState.fields || []).map((f) => [f.id, f]));

    issues.forEach((issue) => {
      const card = document.createElement("div");
      const statusClass =
        issue.status === "applied" || issue.status === "manual"
          ? " resolved"
          : issue.status === "ignored"
          ? " ignored"
          : "";
      card.className = `spell-issue-card${statusClass}`;

      const head = document.createElement("div");
      head.className = "spell-issue-head";

      const titleSpan = document.createElement("span");
      titleSpan.className = "spell-field-tag";
      titleSpan.textContent = `位置：${issue.fieldLabel}（${issue.category}）`;

      const statusBadge = document.createElement("span");
      statusBadge.className = `role-badge ${
        issue.status === "pending" ? "badge-input" : "badge-auto"
      }`;
      if (issue.status === "pending") statusBadge.textContent = "待確認";
      else if (issue.status === "applied") statusBadge.textContent = `已修正為「${issue.suggestion}」`;
      else if (issue.status === "manual") statusBadge.textContent = `已手動改為「${issue.manualValue}」`;
      else statusBadge.textContent = "已略過";

      head.append(titleSpan, statusBadge);

      const snippetEl = document.createElement("div");
      snippetEl.className = "spell-snippet";
      const sBefore = document.createTextNode(issue.snippet.before || "");
      const sWrong = document.createElement("span");
      sWrong.className = "spell-wrong-mark";
      sWrong.textContent = issue.snippet.match || issue.wrong;
      const sAfter = document.createTextNode(issue.snippet.after || "");
      snippetEl.append(sBefore, sWrong, sAfter);

      const reasonRow = document.createElement("div");
      reasonRow.className = "label-row";
      const reasonText = document.createElement("span");
      reasonText.className = "help-text";
      reasonText.textContent = `錯誤說明：${issue.reason}`;

      const suggestWrap = document.createElement("span");
      suggestWrap.className = "input-inline-group";
      suggestWrap.append(document.createTextNode("建議修正為："));
      const suggestPill = document.createElement("span");
      suggestPill.className = "spell-suggest-mark";
      suggestPill.textContent = issue.suggestion;
      suggestWrap.appendChild(suggestPill);

      reasonRow.append(reasonText, suggestWrap);
      card.append(head, snippetEl, reasonRow);

      if (issue.status === "pending") {
        const actions = document.createElement("div");
        actions.className = "input-inline-group";
        actions.style.flexWrap = "wrap";

        const btnApply = document.createElement("button");
        btnApply.type = "button";
        btnApply.className = "btn btn-success btn-xs";
        btnApply.textContent = `✓ 修正為「${issue.suggestion}」`;

        const btnManual = document.createElement("button");
        btnManual.type = "button";
        btnManual.className = "btn btn-secondary btn-xs";
        btnManual.textContent = "✎ 手動更改";

        const btnIgnore = document.createElement("button");
        btnIgnore.type = "button";
        btnIgnore.className = "btn btn-secondary btn-xs";
        btnIgnore.textContent = "略過";

        const manualBox = document.createElement("div");
        manualBox.className = "spell-manual-row hidden";
        const manualInput = document.createElement("input");
        manualInput.type = "text";
        manualInput.value = issue.suggestion || issue.wrong;
        manualInput.placeholder = "請輸入要取代成的文字";
        const manualConfirm = document.createElement("button");
        manualConfirm.type = "button";
        manualConfirm.className = "btn btn-primary btn-xs";
        manualConfirm.textContent = "確認更改";

        btnApply.addEventListener("click", () => {
          const fieldDef = fieldMap.get(issue.fieldId);
          if (window.NewsSpellChecker.applyIssueFix(draft, fieldDef, issue.wrong, issue.suggestion, issue.index)) {
            issue.status = "applied";
            syncFormFromDraft();
            renderSpellCheckList();
            showToast(`已修正為「${issue.suggestion}」`);
          } else {
            showToast("原文內容已變動，請重新偵測", true);
          }
        });

        btnManual.addEventListener("click", () => {
          manualBox.classList.toggle("hidden");
          if (!manualBox.classList.contains("hidden")) {
            manualInput.focus();
            manualInput.select();
          }
        });

        manualConfirm.addEventListener("click", () => {
          const val = manualInput.value;
          const fieldDef = fieldMap.get(issue.fieldId);
          if (window.NewsSpellChecker.applyIssueFix(draft, fieldDef, issue.wrong, val, issue.index)) {
            issue.status = "manual";
            issue.manualValue = val;
            syncFormFromDraft();
            renderSpellCheckList();
            showToast(`已手動更改為「${val}」`);
          } else {
            showToast("原文內容已變動，請重新偵測", true);
          }
        });

        btnIgnore.addEventListener("click", () => {
          issue.status = "ignored";
          renderSpellCheckList();
        });

        manualBox.append(manualInput, manualConfirm);
        actions.append(btnApply, btnManual, btnIgnore);
        card.append(actions, manualBox);
      }

      els.spellCheckList.appendChild(card);
    });
  }

  function openSpellCheckModal() {
    els.spellCheckModal.classList.remove("hidden");
    runAndRenderSpellCheck(false);
  }

  function closeSpellCheckModal() {
    spellRunToken += 1;
    hideSpellProgress();
    setSpellButtonsBusy(false);
    els.spellCheckModal.classList.add("hidden");
  }

  // ---------- Sample Data ----------

  function loadSampleDraft() {
    const todayRoc = dateToRoc(new Date());
    draft = normalizeDraft(
      {
        dateRoc: todayRoc,
        reporter: config.defaultReporter || "張世明",
        subTitle: "南瓜畢業囉",
        district: "鳳山區",
        showShopInfo: false,
        shopName: "",
        shopAddress: "",
        anchorLead:
          "高雄衛武營萬聖節活動登場，今年不僅推出升級版南瓜燈光秀，市長陳其邁更化身垃圾車司機，驚喜現身活動現場，炒熱氣氛。不過陪伴民眾三年的大南瓜，今年也是最後一次展出，讓不少民眾直呼捨不得。",
        segments: [
          createSegment("大南瓜最終章 神秘嘉賓變身垃圾車司機嗨翻", [
            {
              type: "os",
              text: "色彩繽紛的南瓜燈光秀，結合衛武營場館特色，透過全景投影打造視覺震撼效果，讓現場氣氛充滿萬聖節歡樂氣息。沒想到下一刻垃圾車音樂突然響起，市長陳其邁竟然變身，以垃圾車司機造型現身，讓大小朋友又驚又喜。"
            },
            { type: "super", title: "民眾", name: "" },
            { type: "super", title: "高市府教育局長", name: "吳立森" }
          ]),
          createSegment("九大主題打卡區登場 親子裝扮星光大道吸睛", [
            {
              type: "os",
              text: "今年活動規劃九大主題打卡區，還有兩天限定的親子裝扮星光大道，讓大小朋友換上精心準備的鬼怪造型，盡情展現創意。不過時間過得太快，陪伴大家三年的大南瓜，已是最後一次展出，讓眾人意猶未盡，期待明年能有不一樣的萬聖節驚喜。"
            },
            { type: "super", title: "民眾", name: "" }
          ]),
          createSegment("三年回憶最後合影 高雄萬聖節地標即將熄燈", [
            {
              type: "os",
              text: "陪伴高雄市民三年的大南瓜，今年將正式畫下句點。從第一次亮相到如今，成為萬聖節代表性地標，留下許多親子共同回憶。民眾也把握最後機會，用一張張合影，珍藏這段屬於高雄的萬聖節記憶。"
            }
          ])
        ],
        autoSignoff: true,
        enableYt: true,
        autoYtTitle: true,
        autoYtDesc: true,
        ytKeywords: "衛武營 萬聖節 大南瓜 親子活動 鳳山區",
        ytIncludeFixed: true,
        ytIncludeDateTag: Boolean(config.ytIncludeDateTag)
      },
      config
    );
    syncFormFromDraft();
    showToast("已載入範例新聞稿");
  }

  // ---------- Event Bindings ----------

  function bindEvents() {
    // Quick Theme Switcher
    els.btnThemeLight.addEventListener("click", () => {
      appearance.mode = "light";
      applyAppearance(appearance);
      saveAppearanceToStorage(appearance);
    });

    els.btnThemeDark.addEventListener("click", () => {
      appearance.mode = "dark";
      applyAppearance(appearance);
      saveAppearanceToStorage(appearance);
    });

    els.btnOpenAppearance.addEventListener("click", openAppearanceModal);

    // Appearance Modal Events
    els.btnCloseAppearance.addEventListener("click", () => closeAppearanceModal(true));
    els.btnCancelAppearance.addEventListener("click", () => closeAppearanceModal(true));
    els.appearanceModal.addEventListener("click", (e) => {
      if (e.target === els.appearanceModal) closeAppearanceModal(true);
    });

    const setTempMode = (mode) => {
      if (!tempAppearance) return;
      tempAppearance.mode = mode;
      syncAppearanceModalUI(tempAppearance);
      applyAppearance(tempAppearance);
    };
    els.appModeLight.addEventListener("click", () => setTempMode("light"));
    els.appModeDark.addEventListener("click", () => setTempMode("dark"));
    els.appModeCustom.addEventListener("click", () => setTempMode("custom"));

    document.querySelectorAll(".swatch-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!tempAppearance) return;
        const preset = APPEARANCE_PRESETS[btn.dataset.preset];
        if (!preset) return;
        tempAppearance.mode = "custom";
        Object.assign(tempAppearance, preset);
        syncAppearanceModalUI(tempAppearance);
        applyAppearance(tempAppearance);
      });
    });

    els.appBgColor.addEventListener("input", () => {
      if (!tempAppearance) return;
      tempAppearance.customBgColor = els.appBgColor.value;
      applyAppearance(tempAppearance);
    });
    els.appNavyColor.addEventListener("input", () => {
      if (!tempAppearance) return;
      tempAppearance.customNavyColor = els.appNavyColor.value;
      applyAppearance(tempAppearance);
    });
    els.appAccentColor.addEventListener("input", () => {
      if (!tempAppearance) return;
      tempAppearance.customAccentColor = els.appAccentColor.value;
      applyAppearance(tempAppearance);
    });
    els.appCardOpacity.addEventListener("input", () => {
      if (!tempAppearance) return;
      tempAppearance.customCardOpacity = Number(els.appCardOpacity.value);
      els.appCardOpacityVal.textContent = `${tempAppearance.customCardOpacity}%`;
      applyAppearance(tempAppearance);
    });

    els.appCardStyleLight.addEventListener("click", () => {
      if (!tempAppearance) return;
      tempAppearance.customCardStyle = "light";
      syncAppearanceModalUI(tempAppearance);
      applyAppearance(tempAppearance);
    });
    els.appCardStyleDark.addEventListener("click", () => {
      if (!tempAppearance) return;
      tempAppearance.customCardStyle = "dark";
      syncAppearanceModalUI(tempAppearance);
      applyAppearance(tempAppearance);
    });

    els.btnUploadWallpaper.addEventListener("click", () => {
      els.fileUploadWallpaper.value = "";
      els.fileUploadWallpaper.click();
    });
    els.fileUploadWallpaper.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file || !tempAppearance) return;
      compressImageToDataUrl(file, (dataUrl) => {
        tempAppearance.mode = "custom";
        tempAppearance.wallpaperDataUrl = dataUrl;
        syncAppearanceModalUI(tempAppearance);
        applyAppearance(tempAppearance);
        showToast("已套用圖片底圖預覽，請按「套用並儲存」保存");
      });
    });

    els.btnRemoveWallpaper.addEventListener("click", () => {
      if (!tempAppearance) return;
      tempAppearance.wallpaperDataUrl = "";
      syncAppearanceModalUI(tempAppearance);
      applyAppearance(tempAppearance);
    });

    els.appOverlayOpacity.addEventListener("input", () => {
      if (!tempAppearance) return;
      tempAppearance.wallpaperOverlayOpacity = Number(els.appOverlayOpacity.value);
      els.appOverlayOpacityVal.textContent = `${tempAppearance.wallpaperOverlayOpacity}%`;
      applyAppearance(tempAppearance);
    });

    els.appWallpaperBlur.addEventListener("input", () => {
      if (!tempAppearance) return;
      tempAppearance.wallpaperBlur = Number(els.appWallpaperBlur.value);
      els.appWallpaperBlurVal.textContent = `${tempAppearance.wallpaperBlur}px`;
      applyAppearance(tempAppearance);
    });

    els.btnSaveAppearance.addEventListener("click", () => {
      if (!tempAppearance) return;
      const next = clone(tempAppearance);
      if (saveAppearanceToStorage(next)) {
        appearance = next;
        applyAppearance(appearance);
        closeAppearanceModal(false);
        showToast("已儲存外觀設定");
      }
    });

    els.btnResetAppearance.addEventListener("click", () => {
      tempAppearance = clone(DEFAULT_APPEARANCE);
      syncAppearanceModalUI(tempAppearance);
      applyAppearance(tempAppearance);
      showToast("已恢復預設外觀預覽");
    });

    // Basic Info Events
    els.inputDateRoc.addEventListener("input", () => {
      draft.dateRoc = els.inputDateRoc.value;
      const iso = rocToIso(draft.dateRoc);
      if (iso) els.inputDatePicker.value = iso;
      updateAllPreviewsAndCounters();
    });

    els.inputDatePicker.addEventListener("change", () => {
      const roc = isoToRoc(els.inputDatePicker.value);
      if (roc) {
        draft.dateRoc = roc;
        els.inputDateRoc.value = roc;
        updateAllPreviewsAndCounters();
      }
    });

    els.btnDateToday.addEventListener("click", () => {
      const now = new Date();
      draft.dateRoc = dateToRoc(now);
      els.inputDateRoc.value = draft.dateRoc;
      els.inputDatePicker.value = dateToIso(now);
      updateAllPreviewsAndCounters();
    });

    els.btnDateTomorrow.addEventListener("click", () => {
      const tmr = new Date();
      tmr.setDate(tmr.getDate() + 1);
      draft.dateRoc = dateToRoc(tmr);
      els.inputDateRoc.value = draft.dateRoc;
      els.inputDatePicker.value = dateToIso(tmr);
      updateAllPreviewsAndCounters();
    });

    els.inputReporter.addEventListener("input", () => {
      draft.reporter = els.inputReporter.value;
      syncSignoffFromReporter();
      renderReporterChips();
      updateAllPreviewsAndCounters();
    });

    els.inputSubTitle.addEventListener("input", () => {
      draft.subTitle = els.inputSubTitle.value;
      updateAllPreviewsAndCounters();
    });

    els.inputDistrict.addEventListener("input", () => {
      draft.district = els.inputDistrict.value;
      updateAllPreviewsAndCounters();
    });

    els.chkShowShopInfo.addEventListener("change", () => {
      draft.showShopInfo = els.chkShowShopInfo.checked;
      els.shopInfoBody.classList.toggle("hidden", !draft.showShopInfo);
      updateAllPreviewsAndCounters();
    });

    els.inputShopName.addEventListener("input", () => {
      draft.shopName = els.inputShopName.value;
      updateAllPreviewsAndCounters();
    });

    els.inputShopAddress.addEventListener("input", () => {
      draft.shopAddress = els.inputShopAddress.value;
      updateAllPreviewsAndCounters();
    });

    els.inputAnchorLead.addEventListener("input", () => {
      draft.anchorLead = els.inputAnchorLead.value;
      updateAllPreviewsAndCounters();
    });

    // Titles & Segments Add Buttons
    els.btnAddTitleTop.addEventListener("click", addSegment);
    els.btnAddTitleBottom.addEventListener("click", addSegment);
    els.btnAddSegmentTop.addEventListener("click", addSegment);
    els.btnAddSegmentBottom.addEventListener("click", addSegment);

    // Signoff
    els.chkAutoSignoff.addEventListener("change", () => {
      draft.autoSignoff = els.chkAutoSignoff.checked;
      syncSignoffFromReporter();
      updateAllPreviewsAndCounters();
    });

    els.inputSignoff.addEventListener("input", () => {
      if (!draft.autoSignoff) {
        draft.signoffText = els.inputSignoff.value;
        updateAllPreviewsAndCounters();
      }
    });

    // YT Section (always enabled)
    els.chkAutoYtTitle.addEventListener("change", () => {
      draft.autoYtTitle = els.chkAutoYtTitle.checked;
      if (!draft.autoYtTitle && !draft.ytTitleCustom) {
        const firstTitle = draft.segments[0] ? draft.segments[0].title : "";
        draft.ytTitleCustom = composeYtTitle(draft.subTitle, firstTitle);
      }
      updateAllPreviewsAndCounters();
    });

    els.inputYtTitle.addEventListener("input", () => {
      if (!draft.autoYtTitle) {
        draft.ytTitleCustom = els.inputYtTitle.value;
        updateAllPreviewsAndCounters();
      }
    });

    els.chkAutoYtDesc.addEventListener("change", () => {
      draft.autoYtDesc = els.chkAutoYtDesc.checked;
      if (!draft.autoYtDesc && !draft.ytDescCustom) {
        draft.ytDescCustom = composeYtDescription(draft.anchorLead, config.ytChannelPromo || "");
      }
      updateAllPreviewsAndCounters();
    });

    els.inputYtDescription.addEventListener("input", () => {
      if (!draft.autoYtDesc) {
        draft.ytDescCustom = els.inputYtDescription.value;
        updateAllPreviewsAndCounters();
      }
    });

    els.btnResetYtDesc.addEventListener("click", () => {
      draft.autoYtDesc = true;
      els.chkAutoYtDesc.checked = true;
      draft.ytDescCustom = composeYtDescription(draft.anchorLead, config.ytChannelPromo || "");
      updateAllPreviewsAndCounters();
      showToast("已恢復【YT說明】自動代入");
    });

    els.inputYtKeywords.addEventListener("input", () => {
      draft.ytKeywords = els.inputYtKeywords.value;
      updateAllPreviewsAndCounters();
    });

    els.btnAutoGenerateKeywords.addEventListener("click", () => {
      if (!window.NewsSpellChecker || !window.NewsSpellChecker.extractNewsKeywords) {
        showToast("關鍵字萃取模組尚未載入", true);
        return;
      }
      const generated = window.NewsSpellChecker.extractNewsKeywords(draft, {
        officials,
        districts: config.districts,
        reporters: [
          ...(config.reporterList || []),
          ...String(draft.reporter || "").split(/\s+/).filter(Boolean)
        ],
        fixedHashtags: config.ytFixedHashtags
      });
      if (!generated.length) {
        showToast("請先輸入新聞標題、主播稿頭或內文，再執行自動生成", true);
        return;
      }
      draft.ytKeywords = generated.join(" ");
      els.inputYtKeywords.value = draft.ytKeywords;
      updateAllPreviewsAndCounters();
      showToast(`已依新聞內容自動生成 ${generated.length} 個關鍵字`);
    });

    els.chkYtIncludeFixed.addEventListener("change", () => {
      draft.ytIncludeFixed = els.chkYtIncludeFixed.checked;
      updateAllPreviewsAndCounters();
    });

    els.chkYtIncludeDateTag.addEventListener("change", () => {
      draft.ytIncludeDateTag = els.chkYtIncludeDateTag.checked;
      updateAllPreviewsAndCounters();
    });

    // Preview Tabs
    els.tabPaper.addEventListener("click", () => {
      activePreviewTab = "paper";
      els.tabPaper.classList.add("active");
      els.tabPlain.classList.remove("active");
      els.paperPreview.classList.remove("hidden");
      els.plainPreview.classList.add("hidden");
    });

    els.tabPlain.addEventListener("click", () => {
      activePreviewTab = "plain";
      els.tabPlain.classList.add("active");
      els.tabPaper.classList.remove("active");
      els.plainPreview.classList.remove("hidden");
      els.paperPreview.classList.add("hidden");
    });

    // Export & Copy Buttons
    els.btnCopyScript.addEventListener("click", () => {
      const model = buildOutputModel(draft, config);
      copyToClipboard(buildBroadcastScriptText(model), "已複製新聞稿單（純文字）");
    });

    els.btnCopyYtTitle.addEventListener("click", () => {
      const model = buildOutputModel(draft, config);
      copyToClipboard(model.ytTitle || "", "已複製【YT標題】");
    });

    els.btnCopyYtDesc.addEventListener("click", () => {
      const model = buildOutputModel(draft, config);
      copyToClipboard(buildYtDescriptionText(model), "已複製【YT說明】與 #標籤");
    });

    els.btnCopyYtTags.addEventListener("click", () => {
      const model = buildOutputModel(draft, config);
      const tagsText = buildYtCommaTagsText(model);
      if (!tagsText) {
        showToast("目前尚未設定任何 YT 標籤", true);
        return;
      }
      copyToClipboard(tagsText, "已複製 YT 逗號標籤");
    });

    els.btnCopyAll.addEventListener("click", () => {
      const model = buildOutputModel(draft, config);
      copyToClipboard(buildFullPlainText(model), "已複製完整版內容（含 YT）");
    });

    els.btnExportDocx.addEventListener("click", () => {
      const model = buildOutputModel(draft, config);
      const safeName = buildDocxFilename(model);
      try {
        window.DocxExporter.downloadDocx(model, safeName);
        showToast(`已匯出 Word 檔：${safeName}`);
      } catch (err) {
        showToast(`Word 匯出失敗：${err.message}`, true);
      }
    });

    // Spell Check Events
    els.btnOpenSpellCheckTop.addEventListener("click", openSpellCheckModal);
    els.btnOpenSpellCheckBar.addEventListener("click", openSpellCheckModal);
    els.btnCloseSpellCheck.addEventListener("click", closeSpellCheckModal);
    els.btnDoneSpellCheck.addEventListener("click", closeSpellCheckModal);
    els.spellCheckModal.addEventListener("click", (e) => {
      if (e.target === els.spellCheckModal) closeSpellCheckModal();
    });
    els.btnRunOfflineSpell.addEventListener("click", () => runAndRenderSpellCheck(false));
    els.btnRunAiSpell.addEventListener("click", () => runAndRenderSpellCheck(true));
    els.btnApplyAllSpell.addEventListener("click", () => {
      const fieldMap = new Map((spellState.fields || []).map((f) => [f.id, f]));
      let count = 0;
      const pendingDesc = (spellState.issues || [])
        .filter((i) => i.status === "pending")
        .sort((a, b) => (b.index || 0) - (a.index || 0));
      pendingDesc.forEach((issue) => {
        const fieldDef = fieldMap.get(issue.fieldId);
        if (window.NewsSpellChecker.applyIssueFix(draft, fieldDef, issue.wrong, issue.suggestion, issue.index)) {
          issue.status = "applied";
          count += 1;
        }
      });
      syncFormFromDraft();
      renderSpellCheckList();
      showToast(`已一次套用 ${count} 處建議修正`);
    });

    // Officials & Admin Events
    els.btnOpenOfficials.addEventListener("click", openOfficialsModal);
    els.btnCloseOfficials.addEventListener("click", closeOfficialsModal);
    els.officialsModal.addEventListener("click", (e) => {
      if (e.target === els.officialsModal) closeOfficialsModal();
    });

    els.tabOfficialsDir.addEventListener("click", () => {
      els.tabOfficialsDir.classList.add("active");
      els.tabOfficialsLog.classList.remove("active");
      els.officialsDirPanel.classList.remove("hidden");
      els.officialsLogPanel.classList.add("hidden");
    });

    els.tabOfficialsLog.addEventListener("click", () => {
      els.tabOfficialsLog.classList.add("active");
      els.tabOfficialsDir.classList.remove("active");
      els.officialsLogPanel.classList.remove("hidden");
      els.officialsDirPanel.classList.add("hidden");
      renderOfficialsLogs();
    });

    els.inputOfficialsSearch.addEventListener("input", renderOfficialsTable);
    els.selectOfficialsCategory.addEventListener("change", renderOfficialsTable);

    els.btnToggleAdminLogin.addEventListener("click", () => {
      els.adminLoginPanel.classList.toggle("hidden");
      if (!els.adminLoginPanel.classList.contains("hidden")) {
        els.inputAdminName.focus();
      }
    });
    els.btnCancelAdminLogin.addEventListener("click", () => {
      els.adminLoginPanel.classList.add("hidden");
    });

    els.btnConfirmAdminLogin.addEventListener("click", () => {
      const name = els.inputAdminName.value.trim();
      const pwd = els.inputAdminPassword.value;
      if (!name) {
        showToast("請輸入操作管理員姓名（用於寫入異動紀錄）", true);
        return;
      }
      if (pwd !== getAdminPassword()) {
        showToast("管理員密碼錯誤", true);
        return;
      }
      adminSession = { unlocked: true, name };
      els.inputAdminPassword.value = "";
      els.adminLoginPanel.classList.add("hidden");
      renderOfficialsAuthUI();
      renderOfficialsTable();
      showToast(`已解鎖管理員模式（${name}）`);
    });

    els.btnLockAdmin.addEventListener("click", () => {
      adminSession = { unlocked: false, name: "" };
      renderOfficialsAuthUI();
      renderOfficialsTable();
      showToast("已鎖定離開管理員模式");
    });

    els.btnChangeAdminPwd.addEventListener("click", () => {
      els.adminPwdChangePanel.classList.toggle("hidden");
    });
    els.btnCancelChangePwd.addEventListener("click", () => {
      els.adminPwdChangePanel.classList.add("hidden");
    });
    els.btnConfirmChangePwd.addEventListener("click", () => {
      const oldPwd = els.inputOldAdminPwd.value;
      const newPwd = els.inputNewAdminPwd.value;
      if (oldPwd !== getAdminPassword()) {
        showToast("原密碼不正確", true);
        return;
      }
      if (!newPwd || newPwd.length < 4) {
        showToast("新密碼至少需 4 碼", true);
        return;
      }
      setAdminPassword(newPwd);
      els.inputOldAdminPwd.value = "";
      els.inputNewAdminPwd.value = "";
      els.adminPwdChangePanel.classList.add("hidden");
      appendOfficialLog("變更密碼", "管理員密碼", "管理員已更新管理密碼");
      showToast("已變更管理員密碼");
    });

    els.btnShowAddOfficial.addEventListener("click", () => {
      editingOfficialId = null;
      els.officialFormTitle.textContent = "新增機關首長／人員";
      els.inputOffCategory.value = "局處首長";
      els.inputOffAgency.value = "";
      els.inputOffTitle.value = "";
      els.inputOffName.value = "";
      els.inputOffKeywords.value = "";
      els.inputOffNote.value = "";
      els.officialFormPanel.classList.remove("hidden");
      els.inputOffAgency.focus();
    });

    // Online Sync Events (Admin Only) - Locked to KCG Personnel Department (/Manager2/)
    const runKcgPastedParse = (rawText, label) => {
      if (!window.OfficialsUpdater) return;
      const list = window.OfficialsUpdater.parseKcgPersonnelHtml(rawText);
      applyFetchedOfficialsForDiff(list, label);
    };

    els.btnKcgPasteClipboard.addEventListener("click", async () => {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        showToast("目前瀏覽器不支援直接讀取剪貼簿，請手動 Ctrl+V 貼入下方輸入框後按解析", true);
        els.inputKcgPasteText.focus();
        return;
      }
      try {
        const clipText = await navigator.clipboard.readText();
        if (!clipText || !clipText.trim()) {
          showToast("剪貼簿目前沒有文字內容，請先至人事處網頁按 Ctrl+A 再 Ctrl+C", true);
          return;
        }
        els.inputKcgPasteText.value = clipText;
        runKcgPastedParse(clipText, "高市府人事處剪貼簿內容");
      } catch (err) {
        showToast("無法讀取剪貼簿權限，請改用 Ctrl+V 貼至下方文字框再按解析", true);
        els.inputKcgPasteText.focus();
      }
    });

    els.btnKcgParsePasted.addEventListener("click", () => {
      const text = els.inputKcgPasteText.value;
      if (!text || !text.trim()) {
        showToast("請先貼入高市府人事處網頁文字或 HTML 內容", true);
        els.inputKcgPasteText.focus();
        return;
      }
      runKcgPastedParse(text, "手動貼上之高市府人事處內容");
    });

    els.btnKcgImportHtml.addEventListener("click", () => {
      els.fileKcgHtml.value = "";
      els.fileKcgHtml.click();
    });

    els.fileKcgHtml.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        runKcgPastedParse(String(reader.result || ""), `匯入檔案 (${file.name})`);
      };
      reader.readAsText(file, "utf-8");
    });

    els.btnSyncOfficials.addEventListener("click", () => {
      if (!adminSession.unlocked) return;
      els.officialsSyncPanel.classList.remove("hidden");
      runOfficialsOnlineSync();
    });

    els.btnRunSyncCheck.addEventListener("click", runOfficialsOnlineSync);

    els.btnCloseSyncPanel.addEventListener("click", () => {
      els.officialsSyncPanel.classList.add("hidden");
    });

    els.btnCancelSync.addEventListener("click", () => {
      els.officialsSyncPanel.classList.add("hidden");
    });

    els.btnConfirmSyncApply.addEventListener("click", () => {
      if (!adminSession.unlocked || !window.OfficialsUpdater) return;
      const selectedDiffs = (syncState.diffs || []).filter((d) => syncState.selectedIds.has(d.diffId));
      if (!selectedDiffs.length) {
        showToast("請至少勾選一筆要更新的資料", true);
        return;
      }
      const { nextList, logEntries } = window.OfficialsUpdater.applyOfficialDiffs(officials, selectedDiffs);
      officials = nextList;
      saveOfficialsToStorage(officials);
      logEntries.forEach((le) => {
        appendOfficialLog(le.action, le.target, le.detail);
      });
      renderOfficialsTable();
      els.officialsSyncPanel.classList.add("hidden");
      showToast(`已更新覆蓋 ${logEntries.length} 筆人員資料並寫入 Log`);
    });

    els.btnCancelOfficialForm.addEventListener("click", () => {
      els.officialFormPanel.classList.add("hidden");
    });

    els.btnSaveOfficial.addEventListener("click", () => {
      if (!adminSession.unlocked) return;
      const itemData = {
        category: els.inputOffCategory.value,
        agency: els.inputOffAgency.value.trim(),
        title: els.inputOffTitle.value.trim(),
        name: els.inputOffName.value.trim(),
        keywords: els.inputOffKeywords.value.trim(),
        note: els.inputOffNote.value.trim()
      };
      if (!itemData.agency || !itemData.title || !itemData.name) {
        showToast("機關、SUPER 頭銜與姓名為必填欄位", true);
        return;
      }

      if (editingOfficialId) {
        const idx = officials.findIndex((o) => o.id === editingOfficialId);
        if (idx >= 0) {
          const before = formatOfficialBrief(officials[idx]);
          officials[idx] = { ...officials[idx], ...itemData };
          const after = formatOfficialBrief(officials[idx]);
          saveOfficialsToStorage(officials);
          appendOfficialLog("修改人員", `${itemData.agency} ${itemData.name}`, `異動前：[${before}] → 異動後：[${after}]`);
          showToast("已修改並寫入異動 Log");
        }
      } else {
        const newItem = {
          id: `kcg_${Date.now()}`,
          ...itemData
        };
        officials.unshift(newItem);
        saveOfficialsToStorage(officials);
        appendOfficialLog("新增人員", `${newItem.agency} ${newItem.name}`, `新增：${formatOfficialBrief(newItem)}`);
        showToast("已新增並寫入異動 Log");
      }

      els.officialFormPanel.classList.add("hidden");
      renderOfficialsTable();
    });

    els.btnExportOfficials.addEventListener("click", () => {
      downloadJsonFile(officials, `kcg-officials-${dateToRoc(new Date())}.json`);
      showToast("已匯出機關人員名單 (.json)");
    });

    els.btnImportOfficials.addEventListener("click", () => {
      if (!adminSession.unlocked) return;
      els.fileImportOfficials.value = "";
      els.fileImportOfficials.click();
    });

    els.fileImportOfficials.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (!Array.isArray(parsed)) {
            showToast("名單格式不正確，須為 JSON 陣列", true);
            return;
          }
          const prevCount = officials.length;
          officials = parsed.map((o, idx) => ({
            id: o.id || `imp_${Date.now()}_${idx}`,
            category: o.category || "機關人員",
            agency: String(o.agency || ""),
            title: String(o.title || ""),
            name: String(o.name || ""),
            keywords: String(o.keywords || ""),
            note: String(o.note || "")
          }));
          saveOfficialsToStorage(officials);
          appendOfficialLog("匯入名單", file.name, `原 ${prevCount} 筆 → 匯入後 ${officials.length} 筆`);
          renderOfficialsTable();
          showToast(`已匯入 ${officials.length} 筆人事資料並記錄 Log`);
        } catch (err) {
          showToast("JSON 解析失敗", true);
        }
      };
      reader.readAsText(file, "utf-8");
    });

    els.btnResetOfficials.addEventListener("click", () => {
      if (!adminSession.unlocked) return;
      if (!confirm("確定要將機關人事名單恢復為系統內建預設名單嗎？")) return;
      const prevCount = officials.length;
      officials = clone(window.DEFAULT_KCG_OFFICIALS || []);
      saveOfficialsToStorage(officials);
      appendOfficialLog("恢復預設", "系統預設名錄", `原 ${prevCount} 筆 → 恢復預設 ${officials.length} 筆`);
      renderOfficialsTable();
      showToast("已恢復預設名單並記錄 Log");
    });

    els.btnBindLogFile.addEventListener("click", async () => {
      if (!window.showSaveFilePicker) {
        showToast("目前瀏覽器或開啟模式不支援直接寫入硬碟檔案，請改用右方「下載記錄檔 (.log)」", true);
        return;
      }
      try {
        logFileHandle = await window.showSaveFilePicker({
          suggestedName: "gangdu-officials-changes.log",
          types: [
            {
              description: "Log 文字檔",
              accept: { "text/plain": [".log", ".txt"] }
            }
          ]
        });
        await writeLogToBoundFile(officialsLogs);
        showToast(`已綁定記錄檔：${logFileHandle.name}`);
      } catch (err) {
        if (err && err.name !== "AbortError") {
          showToast(`綁定失敗：${err.message}`, true);
        }
      }
    });

    els.btnDownloadLogTxt.addEventListener("click", () => {
      const content = formatOfficialsLogsAsText(officialsLogs);
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `gangdu-officials-changes-${dateToRoc(new Date())}.log`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("已下載異動記錄檔 (.log)");
    });

    els.btnDownloadLogJson.addEventListener("click", () => {
      downloadJsonFile(officialsLogs, `gangdu-officials-changes-${dateToRoc(new Date())}.json`);
      showToast("已下載異動記錄 (.json)");
    });

    // Topbar Draft Actions
    els.btnNewDraft.addEventListener("click", () => {
      if (confirm("確定要清空目前內容並建立空白稿件嗎？")) {
        draft = createEmptyDraft(config);
        syncFormFromDraft();
        showToast("已建立新的空白稿件");
      }
    });

    els.btnLoadSample.addEventListener("click", () => {
      if (confirm("確定載入範例新聞稿？這將會覆蓋目前編輯中的內容。")) {
        loadSampleDraft();
      }
    });

    els.btnExportDraft.addEventListener("click", () => {
      const parts = [
        draft.dateRoc || dateToRoc(new Date()),
        draft.subTitle || "新聞草稿",
        draft.reporter ? draft.reporter.replace(/\s+/g, "_") : ""
      ].filter(Boolean);
      const filename = parts.join("_").replace(/[\\/:*?"<>|]/g, "_") + ".json";
      downloadJsonFile({ type: "gangdu_news_draft", version: 2, draft }, filename);
      showToast(`已儲存草稿：${filename}`);
    });

    els.btnImportDraft.addEventListener("click", () => {
      els.fileImportDraft.value = "";
      els.fileImportDraft.click();
    });

    els.fileImportDraft.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (parsed && parsed.stationHeader && Array.isArray(parsed.reporterList) && !parsed.draft) {
            showToast("您選取的是「個人設定檔」，請改由「⚙ 個人設定 → 匯入設定 (.json)」載入", true);
            return;
          }
          const rawDraft = parsed && parsed.type === "gangdu_news_draft" ? parsed.draft : parsed;
          if (!rawDraft || typeof rawDraft !== "object" || !Array.isArray(rawDraft.segments)) {
            showToast("草稿格式不正確，請確認選擇的 JSON 檔案", true);
            return;
          }
          draft = normalizeDraft(rawDraft, config);
          syncFormFromDraft();
          showToast(`已成功讀取草稿：${file.name}`);
        } catch (err) {
          showToast("JSON 解析失敗，檔案可能已損毀", true);
        }
      };
      reader.readAsText(file, "utf-8");
    });

    // Version Changelog Modal Events
    if (els.appVersionBadge) els.appVersionBadge.addEventListener("click", openChangelogModal);
    if (els.btnCloseChangelog) els.btnCloseChangelog.addEventListener("click", closeChangelogModal);
    if (els.btnDoneChangelog) els.btnDoneChangelog.addEventListener("click", closeChangelogModal);
    if (els.changelogModal) {
      els.changelogModal.addEventListener("click", (e) => {
        if (e.target === els.changelogModal) closeChangelogModal();
      });
    }

    // Settings Modal Events
    els.btnOpenSettings.addEventListener("click", openSettingsModal);
    els.btnCloseSettings.addEventListener("click", closeSettingsModal);
    els.btnCancelSettings.addEventListener("click", closeSettingsModal);
    els.settingsModal.addEventListener("click", (e) => {
      if (e.target === els.settingsModal) closeSettingsModal();
    });

    els.btnSaveSettings.addEventListener("click", () => {
      const nextCfg = readSettingsForm();
      config = nextCfg;
      saveConfigToStorage(config);
      populateDatalists();
      if (document.getElementById("cfgApplyToCurrent").checked) {
        applyConfigToCurrentDraft(config);
      }
      syncFormFromDraft();
      closeSettingsModal();
      showToast("已儲存本機個人設定");
    });

    els.btnExportConfig.addEventListener("click", () => {
      const currentFormCfg = readSettingsForm();
      const repName = currentFormCfg.defaultReporter ? `_${currentFormCfg.defaultReporter}` : "";
      downloadJsonFile(currentFormCfg, `gangdu-config${repName}.json`);
      showToast("已匯出個人設定 JSON 檔");
    });

    els.btnImportConfig.addEventListener("click", () => {
      els.fileImportConfig.value = "";
      els.fileImportConfig.click();
    });

    els.fileImportConfig.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || ""));
          if (parsed && (parsed.type === "gangdu_news_draft" || Array.isArray(parsed.segments))) {
            showToast("您選取的是「新聞草稿檔」，請改由上方「讀取草稿 (.json)」載入", true);
            return;
          }
          config = mergeConfig(parsed);
          saveConfigToStorage(config);
          populateDatalists();
          applyConfigToCurrentDraft(config);
          openSettingsModal();
          syncFormFromDraft();
          showToast(`已匯入設定檔：${file.name}`);
        } catch (err) {
          showToast("設定檔 JSON 解析失敗，請檢查檔案內容", true);
        }
      };
      reader.readAsText(file, "utf-8");
    });

    els.btnResetConfig.addEventListener("click", () => {
      if (confirm("確定要將個人設定恢復為系統預設值嗎？")) {
        config = mergeConfig(null);
        saveConfigToStorage(config);
        populateDatalists();
        openSettingsModal();
        syncFormFromDraft();
        showToast("已恢復預設設定");
      }
    });
  }

  // ---------- Bootstrap ----------

  const versionBadgeEl = document.getElementById("appVersionBadge");
  if (versionBadgeEl) versionBadgeEl.textContent = APP_VERSION;
  document.title = `【港都新聞】主播稿輸出系統 (${APP_VERSION})`;

  applyAppearance(appearance);
  populateDatalists();
  bindEvents();
  syncFormFromDraft();
  void activePreviewTab;
})();
