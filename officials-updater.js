(function (root) {
  "use strict";

  const KCG_MANAGER2_INDEX_URL = "https://kpdforum.kcg.gov.tw/Manager2/";
  const KCG_PERSONNEL_URL = "https://kpdforum.kcg.gov.tw/Manager2/Gov_Manager_Info.aspx";

  const KCG_PHONE_AGENCY_MAP = {
    "07-5813600": "運動發展局"
  };

  const AGENCY_ALIAS_MAP = {
    "行國處": "行政暨國際處",
    "經發局": "經濟發展局",
    "環保局": "環境保護局",
    "捷運局": "捷運工程局",
    "運發局": "運動發展局",
    "毒防局": "毒品防制局",
    "都發局": "都市發展局",
    "研考會": "研究發展考核委員會",
    "客委會": "客家事務委員會",
    "原民會": "原住民事務委員會"
  };

  const VARIANT_CHAR_MAP = {
    "啓": "啟",
    "臺": "台",
    "峯": "峰",
    "羣": "群",
    "裏": "裡",
    "温": "溫",
    "衞": "衛",
    "黄": "黃",
    "巿": "市",
    "勲": "勳"
  };

  function normalizeVariant(str) {
    return String(str || "")
      .replace(/[啓臺峯羣裏温衞黄巿勲]/g, (ch) => VARIANT_CHAR_MAP[ch] || ch)
      .replace(/\s+/g, "")
      .trim();
  }

  function cleanText(raw) {
    return String(raw || "")
      .replace(/\[[^\]]*\]/g, "")
      .replace(/（[^）]*註[^）]*）/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function stripHtmlTags(html) {
    return cleanText(
      String(html || "")
        .replace(/<sup[\s\S]*?<\/sup>/gi, "")
        .replace(/<style[\s\S]*?<\/style>/gi, "")
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&lt;/gi, "<")
        .replace(/&gt;/gi, ">")
    );
  }

  function normalizeAgency(agency) {
    let s = normalizeVariant(
      cleanText(agency)
        .replace(/^(高雄市政府|高市府|高雄市(?!立))/, "")
        .replace(/[（(][^）)]*[）)]/g, "")
    );
    if (AGENCY_ALIAS_MAP[s]) s = AGENCY_ALIAS_MAP[s];
    return s;
  }

  function normalizePersonName(name) {
    const text = cleanText(name);
    const latest = /→|->|➡/.test(text)
      ? text.split(/→|->|➡/).map((s) => s.trim()).filter(Boolean).pop() || text
      : text;
    return latest
      .replace(/[（(].*?[）)]/g, "")
      .replace(/\s+/g, "");
  }

  /**
   * 展開 HTML 表格中的 rowspan 與 colspan，並記錄表格所屬章節標題，回傳每個 <table> 的物件
   */
  function extractTablesWithRowspan(html) {
    const rawTables = [];
    const cleanHeadingText = (raw) =>
      cleanText(String(raw || "").replace(/\[編輯\]/g, ""));

    if (typeof DOMParser !== "undefined") {
      const parser = new DOMParser();
      const doc = parser.parseFromString(String(html || ""), "text/html");
      let currentHeading = "";
      doc.querySelectorAll("h1, h2, h3, h4, .mw-heading, table").forEach((el) => {
        const tag = el.tagName ? el.tagName.toLowerCase() : "";
        if (tag !== "table") {
          const clone = el.cloneNode(true);
          clone
            .querySelectorAll(".mw-editsection, sup, .reference, style, script")
            .forEach((node) => node.remove());
          const hText = cleanHeadingText(clone.textContent || "");
          if (hText) currentHeading = hText;
          return;
        }

        let captionText = "";
        const captionEl = el.querySelector("caption");
        if (captionEl) {
          const cClone = captionEl.cloneNode(true);
          cClone
            .querySelectorAll(".mw-editsection, sup, .reference, style, script")
            .forEach((node) => node.remove());
          captionText = cleanHeadingText(cClone.textContent || "");
        }

        const trs = [];
        el.querySelectorAll("tr").forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll("th, td")).map((td) => {
            const clone = td.cloneNode(true);
            clone.querySelectorAll("sup, .reference, style, script").forEach((node) => node.remove());
            return {
              text: cleanText(clone.textContent || ""),
              isHeader: td.tagName.toLowerCase() === "th",
              rowspan: Math.max(1, parseInt(td.getAttribute("rowspan") || "1", 10) || 1),
              colspan: Math.max(1, parseInt(td.getAttribute("colspan") || "1", 10) || 1)
            };
          });
          if (cells.length) trs.push(cells);
        });
        if (trs.length) {
          rawTables.push({
            heading: cleanText([currentHeading, captionText].filter(Boolean).join(" ")),
            trs
          });
        }
      });
    } else {
      // Node.js regex fallback: scan headings & tables sequentially to preserve section headings
      const blockRegex = /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>|<table[^>]*>([\s\S]*?)<\/table>/gi;
      let currentHeading = "";
      let blkMatch;
      while ((blkMatch = blockRegex.exec(String(html || ""))) !== null) {
        if (blkMatch[1] !== undefined) {
          const hRaw = blkMatch[1].replace(/<span[^>]*mw-editsection[^>]*>[\s\S]*?<\/span>/gi, "");
          const hText = cleanHeadingText(stripHtmlTags(hRaw));
          if (hText) currentHeading = hText;
          continue;
        }

        const tableHtml = blkMatch[2] || "";
        let captionText = "";
        const capMatch = tableHtml.match(/<caption[^>]*>([\s\S]*?)<\/caption>/i);
        if (capMatch) {
          captionText = cleanHeadingText(stripHtmlTags(capMatch[1]));
        }

        const trs = [];
        const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
        let tm;
        while ((tm = trRegex.exec(tableHtml)) !== null) {
          const cells = [];
          const cellRegex = /<(t[hd])([^>]*)>([\s\S]*?)<\/t[hd]>/gi;
          let cm;
          while ((cm = cellRegex.exec(tm[1])) !== null) {
            const tag = cm[1].toLowerCase();
            const attrs = cm[2] || "";
            const rsMatch = attrs.match(/rowspan\s*=\s*["']?(\d+)/i);
            const csMatch = attrs.match(/colspan\s*=\s*["']?(\d+)/i);
            cells.push({
              text: stripHtmlTags(cm[3]),
              isHeader: tag === "th",
              rowspan: rsMatch ? Math.max(1, parseInt(rsMatch[1], 10) || 1) : 1,
              colspan: csMatch ? Math.max(1, parseInt(csMatch[1], 10) || 1) : 1
            });
          }
          if (cells.length) trs.push(cells);
        }
        if (trs.length) {
          rawTables.push({
            heading: cleanText([currentHeading, captionText].filter(Boolean).join(" ")),
            trs
          });
        }
      }
    }

    return rawTables.map(({ heading, trs }) => {
      const grid = [];
      const rowHeaders = [];
      for (let r = 0; r < trs.length; r++) {
        if (!grid[r]) grid[r] = [];
        rowHeaders[r] = trs[r].every((c) => c.isHeader);
        let col = 0;
        for (const cell of trs[r]) {
          while (grid[r][col] !== undefined) col++;
          for (let dr = 0; dr < cell.rowspan; dr++) {
            for (let dc = 0; dc < cell.colspan; dc++) {
              const rr = r + dr;
              if (!grid[rr]) grid[rr] = [];
              grid[rr][col + dc] = cell.text;
            }
          }
          col += cell.colspan;
        }
      }
      return { heading: heading || "", grid, rowHeaders };
    });
  }

  function buildAgencyTitle(agency, rawName, roleHint) {
    const cleanAgency = cleanText(agency);
    const isProxy = /代理/.test(String(rawName || "")) || /代理/.test(String(roleHint || ""));

    if (cleanAgency === "高雄市政府" || /^(市長|副市長|秘書長|副秘書長)/.test(String(roleHint || ""))) {
      const r = cleanText(roleHint);
      if (r === "市長") return "高雄市長";
      if (r === "副市長") return "高雄市副市長";
      if (r === "秘書長") return "高市府秘書長";
      if (r === "副秘書長") return "高市府副秘書長";
    }

    if (/校長/.test(String(roleHint || "")) || cleanAgency.startsWith("高雄市立")) {
      return isProxy ? `${cleanAgency}代理校長` : `${cleanAgency}校長`;
    }

    let shortAgency = cleanAgency
      .replace("行政暨國際處", "行國處")
      .replace("經濟發展局", "經發局")
      .replace("環境保護局", "環保局")
      .replace("運動發展局", "運發局")
      .replace("毒品防制局", "毒防局")
      .replace("都市發展局", "都發局")
      .replace("研究發展考核委員會", "研考會")
      .replace("客家事務委員會", "客委會")
      .replace("原住民事務委員會", "原民會");

    if (shortAgency.endsWith("局")) {
      return isProxy ? `高市府${shortAgency}代理局長` : `高市府${shortAgency}長`;
    }
    if (shortAgency.endsWith("處")) {
      return isProxy ? `高市府${shortAgency}代理處長` : `高市府${shortAgency}長`;
    }
    if (shortAgency.endsWith("會")) {
      return isProxy ? `高市府${shortAgency}代理主委` : `高市府${shortAgency}主委`;
    }
    return `高市府${shortAgency}`;
  }

  function getMergedHeaderCols(grid, rowHeaders) {
    const headerCols = [];
    const maxScan = Math.min(3, grid.length);
    for (let r = 0; r < maxScan; r++) {
      const row = grid[r] || [];
      const rowText = row.join(" ");
      const looksLikeHeader =
        Boolean(rowHeaders[r]) ||
        (r <= 2 && /(?:^|\s)(職務|職稱|頭銜|機關|姓名|人名|任期|就任|離任|卸任|繼任)/.test(rowText));
      if (!looksLikeHeader) continue;
      for (let c = 0; c < row.length; c++) {
        const val = cleanText(row[c]);
        if (val) {
          headerCols[c] = headerCols[c] ? `${headerCols[c]} ${val}` : val;
        }
      }
    }
    return headerCols;
  }

  function isHistoricalTable(heading, grid, rowHeaders) {
    if (/異動|離任|卸任|歷任|前任|改組|離職|辭職|去職/.test(String(heading || ""))) {
      return true;
    }
    const headerCols = getMergedHeaderCols(grid, rowHeaders);
    const headerText = headerCols.join(" ");
    if (/繼任|離任日期|卸任日期|離任|卸任|原任|前任|去向|異動原因/.test(headerText)) {
      return true;
    }
    return false;
  }

  function isDepartedRow(cells, headerCols) {
    const h = Array.isArray(headerCols) ? headerCols : [];
    const depColIdx = h.findIndex((t) => /卸任|離任|結束/.test(String(t || "")));
    const sucColIdx = h.findIndex((t) => /繼任|接任/.test(String(t || "")));
    const termColIdx = h.findIndex((t) => /任期|在任/.test(String(t || "")));
    const datePattern = /\d{4}[年./-]\d{1,2}|1\d{2}年\d{1,2}月/;

    if (depColIdx >= 0 && cells[depColIdx]) {
      const val = cleanText(cells[depColIdx]);
      if (datePattern.test(val) && !/現任|迄今|至今/.test(val)) {
        return true;
      }
    }

    if (sucColIdx >= 0 && cells[sucColIdx]) {
      const val = cleanText(cells[sucColIdx]);
      if (val && !/^[-—–－無]+$/.test(val) && !/現任|迄今|至今/.test(val)) {
        return true;
      }
    }

    if (termColIdx >= 0 && cells[termColIdx]) {
      const val = cleanText(cells[termColIdx]);
      // e.g. "2020年8月24日－2024年7月15日" or "2020.08－2024.07"
      if (/[－—–~-]\s*(?:\d{4}[年./-]\d{1,2}|1\d{2}年\d{1,2}月)/.test(val) && !/現任|迄今|至今/.test(val)) {
        return true;
      }
    }

    // Also inspect any cell explicitly containing a completed date range or departed marker
    for (let i = 2; i < cells.length; i++) {
      const val = cleanText(cells[i]);
      if (/[－—–~-]\s*(?:\d{4}[年./-]\d{1,2}|1\d{2}年\d{1,2}月)/.test(val) && !/現任|迄今|至今/.test(val)) {
        return true;
      }
      if (/前任|已卸任|已離任/.test(val)) {
        return true;
      }
    }
    return false;
  }

  function extractLatestHandoverName(rawText) {
    const text = cleanText(rawText);
    if (!text) return "";
    if (/→|->|➡/.test(text)) {
      const parts = text.split(/→|->|➡/).map((s) => s.trim()).filter(Boolean);
      return parts.length ? parts[parts.length - 1] : text;
    }
    return text;
  }

  function parseWikipediaCabinetHtml(html) {
    const tables = extractTablesWithRowspan(html);
    const singleHeadMap = new Map();
    const multiSlotList = [];
    const multiSeen = new Set();

    const validAgencies = [
      "民政局", "財政局", "教育局", "經濟發展局", "經發局", "工務局", "水利局",
      "農業局", "海洋局", "觀光局", "勞工局", "環境保護局", "環保局", "社會局",
      "衛生局", "文化局", "交通局", "捷運工程局", "捷運局", "消防局", "警察局", "新聞局",
      "青年局", "運動發展局", "運發局", "毒品防制局", "毒防局", "法制局",
      "都市發展局", "都發局", "地政局", "行政暨國際處", "行國處",
      "人事處", "主計處", "政風處",
      "研究發展考核委員會", "研考會", "客家事務委員會", "客委會", "原住民事務委員會", "原民會"
    ];

    tables.forEach(({ heading, grid, rowHeaders }) => {
      if (isHistoricalTable(heading, grid, rowHeaders)) return;

      const headerCols = getMergedHeaderCols(grid, rowHeaders);
      const tableSingleHeadMap = new Map();

      const recordItem = (category, agency, title, rawName, note, isMultiSlot) => {
        const latestSegment = extractLatestHandoverName(rawName);
        const name = normalizePersonName(latestSegment);
        if (!name || name.length < 2 || name.length > 6 || /空缺|懸缺|待補|暫缺|未定/.test(name)) return;
        const item = {
          category,
          agency: cleanText(agency),
          title: cleanText(title),
          name,
          keywords: "",
          note: cleanText(note || (/代理/.test(String(latestSegment || "")) ? "代理" : ""))
        };
        if (isMultiSlot) {
          const k = `${item.title}|${normalizeVariant(item.name)}`;
          if (!multiSeen.has(k)) {
            multiSeen.add(k);
            multiSlotList.push(item);
          }
        } else {
          // Within the same table, keep the bottom-most non-departed row per single-head agency
          const k = `${item.category}|${normalizeAgency(item.agency)}|${item.title}`;
          tableSingleHeadMap.set(k, item);
        }
      };

      for (let r = 0; r < grid.length; r++) {
        if (rowHeaders[r]) continue;
        const cells = grid[r];
        if (!cells || cells.length < 2) continue;
        if (isDepartedRow(cells, headerCols)) continue;

        for (let i = 0; i < cells.length - 1; i++) {
          const left = cleanText(cells[i]);
          const right = cleanText(cells[i + 1]);
          if (!left || !right) continue;

          if (/^(市長|副市長|秘書長|副秘書長)$/.test(left)) {
            const isMulti = left === "副市長" || left === "副秘書長";
            const names = right.split(/[、,，/]/).map((s) => s.trim()).filter(Boolean);
            names.forEach((nm) => {
              recordItem(
                "市府高層",
                "高雄市政府",
                buildAgencyTitle("高雄市政府", nm, left),
                nm,
                left,
                isMulti
              );
            });
            break;
          }

          const matchedAgency = validAgencies.find(
            (ag) => left === ag || left.replace(/局長|處長|主委|主任委員/, "") === ag
          );
          if (matchedAgency) {
            const fullAgency = AGENCY_ALIAS_MAP[matchedAgency] || matchedAgency;
            const cat = fullAgency.endsWith("委員會") ? "委員會與其他" : "局處首長";
            const latestRight = extractLatestHandoverName(right);
            const isProxy = /代理/.test(latestRight) || /代理/.test(left);
            const title = buildAgencyTitle(fullAgency, isProxy ? "代理" : "", "");
            const note = isProxy
              ? fullAgency.endsWith("會") ? "代理主委" : fullAgency.endsWith("處") ? "代理處長" : "代理局長"
              : fullAgency.endsWith("會") ? "主委" : fullAgency.endsWith("處") ? "處長" : "局長";
            recordItem(cat, fullAgency, title, latestRight, note, false);
            break;
          }
        }
      }

      // Cross-table protection: earlier current-cabinet tables must NOT be overwritten by lower tables
      for (const [k, item] of tableSingleHeadMap.entries()) {
        if (!singleHeadMap.has(k)) {
          singleHeadMap.set(k, item);
        }
      }
    });

    return [...singleHeadMap.values(), ...multiSlotList];
  }

  function parseWikipediaCouncilHtml(html) {
    const tables = extractTablesWithRowspan(html);
    const results = [];
    const seen = new Set();

    tables.forEach(({ grid }) => {
      grid.forEach((cells) => {
        if (!cells || cells.length < 2) return;
        const c0 = cleanText(cells[0]);
        const c1 = cleanText(cells[1]);
        if (/^現任議長$|^議長$/.test(c0) && c1 && c1.length <= 8) {
          const name = normalizePersonName(c1);
          if (name && !seen.has(`議長:${name}`)) {
            seen.add(`議長:${name}`);
            results.push({
              category: "市議員",
              agency: "高雄市議會",
              title: "高雄市議會議長",
              name,
              keywords: "議長 議員",
              note: "議長"
            });
          }
        } else if (/^現任副議長$|^副議長$/.test(c0) && c1 && c1.length <= 8) {
          const name = normalizePersonName(c1);
          if (name && !seen.has(`副議長:${name}`)) {
            seen.add(`副議長:${name}`);
            results.push({
              category: "市議員",
              agency: "高雄市議會",
              title: "高雄市議會副議長",
              name,
              keywords: "副議長 議員",
              note: "副議長"
            });
          }
        }
      });
    });

    return results;
  }

  /**
   * 解析高雄市政府人事處官方首長名錄（支援原始網頁 HTML 或全選複製純文字）
   */
  function parseKcgPersonnelHtml(htmlOrText) {
    const raw = String(htmlOrText || "");
    if (!raw.trim()) return [];

    const rows = [];
    if (/<tr\b/i.test(raw)) {
      const tables = extractTablesWithRowspan(raw);
      tables.forEach(({ grid }) => {
        grid.forEach((cells) => {
          if (Array.isArray(cells) && cells.length >= 2) {
            rows.push(cells);
          }
        });
      });
    } else {
      raw.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const cols = trimmed.includes("\t")
          ? trimmed.split("\t").map((c) => cleanText(c))
          : trimmed.split(/\s{2,}/).map((c) => cleanText(c));
        if (cols.length >= 2) {
          rows.push(cols);
        }
      });
    }

    const singleHeadMap = new Map();
    const multiSlotList = [];
    const multiSeen = new Set();

    const recordKcgItem = (category, agency, title, name, note, isMultiSlot) => {
      const item = {
        category,
        agency: cleanText(agency),
        title: cleanText(title),
        name,
        keywords: "",
        note: cleanText(note)
      };
      if (isMultiSlot) {
        const k = `${item.title}|${normalizeVariant(item.name)}`;
        if (!multiSeen.has(k)) {
          multiSeen.add(k);
          multiSlotList.push(item);
        }
      } else {
        const k = `${item.category}|${normalizeAgency(item.agency)}|${item.title}`;
        singleHeadMap.set(k, item);
      }
    };

    rows.forEach((cells) => {
      const unitTitle = normalizeVariant(cleanText(cells[0] || ""));
      if (!unitTitle || /^(單位職稱|職稱|職務)$/.test(unitTitle)) return;

      const name = normalizePersonName(cells[1] || "");
      if (!name || name.length < 2 || name.length > 6 || /空缺|懸缺|待補|暫缺|未定|姓名/.test(name)) {
        return;
      }

      const phone = cleanText(cells[2] || "");

      if (/^(市長|副市長|秘書長|副秘書長)$/.test(unitTitle)) {
        const isMulti = unitTitle === "副市長" || unitTitle === "副秘書長";
        const note = unitTitle === "市長" ? "現任市長" : unitTitle;
        recordKcgItem(
          "市府高層",
          "高雄市政府",
          buildAgencyTitle("高雄市政府", name, unitTitle),
          name,
          note,
          isMulti
        );
        return;
      }

      const bareChiefMatch = unitTitle.match(/^(代理)?局長$/);
      if (bareChiefMatch) {
        const phoneKey = phone.replace(/\s+/g, "");
        let mappedAgency = KCG_PHONE_AGENCY_MAP[phoneKey] || "";
        if (!mappedAgency && name === "侯尊堯") {
          mappedAgency = "運動發展局";
        }
        if (mappedAgency) {
          const isProxy = Boolean(bareChiefMatch[1]);
          const title = buildAgencyTitle(mappedAgency, isProxy ? "代理" : "", "局長");
          recordKcgItem(
            "局處首長",
            mappedAgency,
            title,
            name,
            isProxy ? "代理局長" : "局長",
            false
          );
        }
        return;
      }

      const roleMatch = unitTitle.match(/^(.+?)(代理)?(局長|處長|主任委員|主委|校長)$/);
      if (roleMatch) {
        const agencyRaw = normalizeVariant(roleMatch[1]).trim();
        const fullAgency = AGENCY_ALIAS_MAP[agencyRaw] || agencyRaw;
        if (!fullAgency) return;
        const isProxy = Boolean(roleMatch[2]);
        const roleBase = roleMatch[3] === "主任委員" ? "主委" : roleMatch[3];
        const category =
          fullAgency.endsWith("委員會") || roleBase === "校長" ? "委員會與其他" : "局處首長";
        const title = buildAgencyTitle(fullAgency, isProxy ? "代理" : "", roleBase);
        const note = isProxy ? `代理${roleBase}` : roleBase;
        recordKcgItem(category, fullAgency, title, name, note, false);
      }
    });

    return [...singleHeadMap.values(), ...multiSlotList];
  }

  async function fetchFromKcgPersonnel() {
    const fetchWithTimeout = async (url, timeoutMs) => {
      if (typeof AbortController !== "undefined" && timeoutMs > 0) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        try {
          return await fetch(url, { cache: "no-store", signal: ctrl.signal });
        } finally {
          clearTimeout(timer);
        }
      }
      return await fetch(url, { cache: "no-store" });
    };

    const proxyCandidates = [];
    if (typeof location !== "undefined" && /^https?:$/i.test(location.protocol)) {
      proxyCandidates.push("/api/kcg-kpd");
    }
    proxyCandidates.push("http://127.0.0.1:8787/api/kcg-kpd");

    for (const proxyUrl of proxyCandidates) {
      try {
        const proxyResp = await fetchWithTimeout(proxyUrl, proxyUrl.startsWith("/") ? 8000 : 2000);
        if (proxyResp.ok) {
          const html = await proxyResp.text();
          const list = parseKcgPersonnelHtml(html);
          if (list.length) return list;
        }
      } catch (e) {
        // Try next candidate
      }
    }

    try {
      const resp = await fetchWithTimeout(KCG_PERSONNEL_URL, 6000);
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }
      const html = await resp.text();
      const list = parseKcgPersonnelHtml(html);
      if (!list.length) {
        throw new Error("未從高市府人事處網頁解析出首長名單");
      }
      return list;
    } catch (err) {
      const corsErr = new Error(
        "因高市府人事處網頁未開放瀏覽器跨域存取 (CORS)，無法直接於 file:// 背景讀取；請使用「啟動系統(支援一鍵抓取高市府人事處).bat」一鍵抓取，或於下方貼上複製的表格內容。"
      );
      corsErr.code = "KCG_CORS_BLOCKED";
      corsErr.cause = err;
      throw corsErr;
    }
  }

  function normalizeExternalJsonRecords(raw) {
    let arr = raw;
    if (raw && !Array.isArray(raw) && typeof raw === "object") {
      arr = raw.data || raw.records || raw.result || raw.items || raw.officials || [];
    }
    if (!Array.isArray(arr)) {
      throw new Error("回傳資料不是有效的 JSON 陣列");
    }

    const out = [];
    for (const row of arr) {
      if (!row || typeof row !== "object") continue;

      // 1. 本系統標準格式
      if (row.title && row.name && row.agency) {
        out.push({
          category: String(row.category || "機關人員").trim(),
          agency: cleanText(row.agency),
          title: cleanText(row.title),
          name: normalizePersonName(row.name),
          keywords: cleanText(row.keywords || ""),
          note: cleanText(row.note || "")
        });
        continue;
      }

      // 2. 高雄市資料開放平台里長格式（區別/行政區 + 里別/里名 + 里長姓名/姓名）
      const dist = cleanText(row.區別 || row.行政區 || row.district || row.District || "");
      const village = cleanText(row.里別 || row.里名 || row.village || row.Village || "");
      const chiefName = normalizePersonName(row.里長姓名 || row.里長 || row.姓名 || row.name || row.Name || "");
      if (dist && village && chiefName) {
        const vNorm = village.endsWith("里") ? village : `${village}里`;
        const dNorm = dist.endsWith("區") ? dist : `${dist}區`;
        out.push({
          category: "里長",
          agency: `${dNorm}${vNorm}`,
          title: `高雄市${dNorm}${vNorm}長`,
          name: chiefName,
          keywords: `里長 ${dNorm} ${vNorm}`,
          note: dNorm
        });
        continue;
      }

      // 3. 一般中文機關首長 JSON 格式
      const ag = cleanText(row.機關名稱 || row.機關 || row.局處 || row.agency || "");
      const person = normalizePersonName(row.首長姓名 || row.姓名 || row.name || "");
      const role = cleanText(row.職稱 || row.title || "");
      if (ag && person) {
        out.push({
          category: cleanText(row.分類 || row.category || "局處首長"),
          agency: ag,
          title: role || buildAgencyTitle(ag, person, role),
          name: person,
          keywords: cleanText(row.關鍵字 || row.keywords || ""),
          note: cleanText(row.備註 || row.note || role)
        });
      }
    }
    return out;
  }

  async function fetchWikiPageHtml(pageTitle) {
    const url =
      `https://zh.wikipedia.org/w/api.php?action=parse&page=${encodeURIComponent(pageTitle)}` +
      "&prop=text&format=json&origin=*&redirects=1&variant=zh-tw";
    const resp = await fetch(url);
    if (!resp.ok) {
      throw new Error(`維基百科連線失敗 (${resp.status})`);
    }
    const json = await resp.json();
    if (json.error) {
      throw new Error(`維基百科查詢失敗：${json.error.info || pageTitle}`);
    }
    return json.parse && json.parse.text ? json.parse.text["*"] || "" : "";
  }

  async function fetchFromWikipedia() {
    const [cabinetHtml, councilHtml] = await Promise.all([
      fetchWikiPageHtml("陳其邁市府"),
      fetchWikiPageHtml("高雄市議會").catch(() => "")
    ]);
    const cabinet = parseWikipediaCabinetHtml(cabinetHtml);
    const council = councilHtml ? parseWikipediaCouncilHtml(councilHtml) : [];
    const combined = [...cabinet, ...council];
    if (!combined.length) {
      throw new Error("無法從維基百科解析出高雄市府首長表格，建議改用自訂 JSON 網址或 AI 搜尋校對");
    }
    return combined;
  }

  async function fetchFromCustomJsonUrl(url) {
    const cleanUrl = String(url || "").trim();
    if (!cleanUrl) {
      throw new Error("請先輸入開放資料或遠端 JSON 網址");
    }
    const resp = await fetch(cleanUrl);
    if (!resp.ok) {
      throw new Error(`遠端 JSON 載入失敗 (${resp.status})`);
    }
    const data = await resp.json();
    const list = normalizeExternalJsonRecords(data);
    if (!list.length) {
      throw new Error("該 JSON 網址未包含可辨識的機關首長、議員或里長欄位");
    }
    return list;
  }

  async function fetchFromGeminiSearch(apiKey) {
    const cleanKey = String(apiKey || "").trim();
    if (!cleanKey) {
      throw new Error("尚未設定 Gemini API Key，請先至「個人設定」填入 API Key，或改用「維基百科即時比對」。");
    }

    const prompt = [
      "請透過網路搜尋查詢「目前最新」高雄市政府市長、三位副市長、秘書長、副秘書長、所有一級局處首長（局長、處長、主委）以及高雄市議會議長、副議長名單。",
      "請僅回傳純 JSON 陣列（不要其他說明文字），每筆格式為：",
      '{"category":"市府高層|局處首長|委員會與其他|市議員","agency":"機關全名如教育局","title":"播報用標準頭銜如高市府教育局長或高市府環保局代理局長","name":"首長姓名","note":"局長|代理局長|處長|主委|議長|副議長"}',
      "注意：若為代理局長／代理處長，請務必於 title 與 note 註明代理。"
    ].join("\n");

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
        generationConfig: { temperature: 0.1 }
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Gemini 搜尋呼叫失敗 (${resp.status})：${errText.slice(0, 120)}`);
    }

    const data = await resp.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.map((p) => p.text || "").join("\n").trim();
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error("AI 回傳內容未包含標準 JSON 陣列");
    }
    const parsed = JSON.parse(jsonMatch[0]);
    return normalizeExternalJsonRecords(parsed);
  }

  function diffOfficialsLists(currentList, fetchedList) {
    const current = Array.isArray(currentList) ? currentList : [];
    const fetched = Array.isArray(fetchedList) ? fetchedList : [];

    const changed = [];
    const added = [];
    let unchangedCount = 0;
    const seenTargetIds = new Set();

    const multiSlotRoles = ["高雄市副市長", "高市府副秘書長", "高雄市議員"];

    fetched.forEach((remote, idx) => {
      const remoteName = normalizePersonName(remote.name);
      const remoteAgNorm = normalizeAgency(remote.agency);
      if (!remoteName) return;

      let match = null;

      if (remote.category === "里長") {
        match = current.find(
          (c) => c.category === "里長" && normalizeAgency(c.agency) === remoteAgNorm
        );
      } else if (multiSlotRoles.includes(remote.title) || remote.category === "市議員") {
        match = current.find((c) => normalizeVariant(normalizePersonName(c.name)) === normalizeVariant(remoteName));
        if (!match && (remote.title === "高雄市議會議長" || remote.title === "高雄市議會副議長")) {
          match = current.find((c) => c.title === remote.title);
        }
      } else {
        match = current.find((c) => {
          if (c.category === "市議員" || c.category === "里長") return false;
          if (remoteAgNorm === "市政府" || remoteAgNorm === "") {
            return normalizeVariant(c.title) === normalizeVariant(remote.title);
          }
          return normalizeAgency(c.agency) === remoteAgNorm;
        });
      }

      if (match) {
        if (seenTargetIds.has(match.id)) return;
        seenTargetIds.add(match.id);

        const curNameNorm = normalizeVariant(normalizePersonName(match.name));
        const remNameNorm = normalizeVariant(remoteName);
        const curTitleNorm = normalizeVariant(cleanText(match.title));
        const remTitleNorm = normalizeVariant(cleanText(remote.title));

        const nameChanged = curNameNorm !== remNameNorm;
        const titleChanged = Boolean(remTitleNorm) && curTitleNorm !== remTitleNorm;

        if (nameChanged || titleChanged) {
          changed.push({
            diffId: `diff_chg_${idx}`,
            type: "changed",
            targetId: match.id,
            before: { ...match },
            after: {
              ...match,
              title: cleanText(remote.title) || match.title,
              name: remoteName,
              note: cleanText(remote.note) || match.note
            }
          });
        } else {
          unchangedCount += 1;
        }
      } else {
        added.push({
          diffId: `diff_add_${idx}`,
          type: "added",
          targetId: null,
          before: null,
          after: {
            id: `sync_${Date.now()}_${idx}`,
            category: remote.category || "機關人員",
            agency: cleanText(remote.agency),
            title: cleanText(remote.title),
            name: remoteName,
            keywords: cleanText(remote.keywords || ""),
            note: cleanText(remote.note || "")
          }
        });
      }
    });

    return {
      changed,
      added,
      unchangedCount,
      fetchedTotal: fetched.length
    };
  }

  function applyOfficialDiffs(currentList, selectedDiffs) {
    const nextList = (Array.isArray(currentList) ? currentList : []).map((o) => ({ ...o }));
    const logEntries = [];

    (selectedDiffs || []).forEach((diff) => {
      if (diff.type === "changed" && diff.targetId) {
        const idx = nextList.findIndex((o) => o.id === diff.targetId);
        if (idx >= 0) {
          const prev = nextList[idx];
          nextList[idx] = { ...prev, ...diff.after };
          logEntries.push({
            action: "線上更新覆蓋",
            target: `${nextList[idx].agency} ${nextList[idx].name}`,
            detail: `異動前：[${prev.title} ${prev.name}] → 異動後：[${nextList[idx].title} ${nextList[idx].name}]`
          });
        }
      } else if (diff.type === "added" && diff.after) {
        nextList.unshift({ ...diff.after });
        logEntries.push({
          action: "線上更新新增",
          target: `${diff.after.agency} ${diff.after.name}`,
          detail: `新增：[${diff.after.category}｜${diff.after.title} ${diff.after.name}]`
        });
      }
    });

    return { nextList, logEntries };
  }

  const api = {
    KCG_MANAGER2_INDEX_URL,
    KCG_PERSONNEL_URL,
    parseWikipediaCabinetHtml,
    parseWikipediaCouncilHtml,
    parseKcgPersonnelHtml,
    normalizeExternalJsonRecords,
    normalizePersonName,
    normalizeVariant,
    buildAgencyTitle,
    fetchFromKcgPersonnel,
    fetchFromWikipedia,
    fetchFromCustomJsonUrl,
    fetchFromGeminiSearch,
    diffOfficialsLists,
    applyOfficialDiffs
  };

  root.OfficialsUpdater = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
