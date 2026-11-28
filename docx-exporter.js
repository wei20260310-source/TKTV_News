(function (root) {
  "use strict";

  const encoder = new TextEncoder();

  // Precompute standard CRC32 table for STORE ZIP entries
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function escapeXml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function dateToDos(date) {
    const d = date instanceof Date ? date : new Date();
    const year = Math.max(1980, d.getFullYear());
    const dosTime =
      ((d.getHours() & 0x1f) << 11) |
      ((d.getMinutes() & 0x3f) << 5) |
      ((d.getSeconds() >> 1) & 0x1f);
    const dosDate =
      (((year - 1980) & 0x7f) << 9) |
      (((d.getMonth() + 1) & 0x0f) << 5) |
      (d.getDate() & 0x1f);
    return { dosTime, dosDate };
  }

  /**
   * Pure JS ZIP builder using STORE (method 0) with UTF-8 flag (0x0800).
   * All lengths and offsets strictly use UTF-8 byteLength.
   */
  function buildZipBytes(entries) {
    const { dosTime, dosDate } = dateToDos(new Date());
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const entry of entries) {
      const nameBytes = encoder.encode(entry.name);
      const dataBytes = typeof entry.content === "string"
        ? encoder.encode(entry.content)
        : entry.content;
      const crc = crc32(dataBytes);
      const size = dataBytes.byteLength;

      const localHeader = new Uint8Array(30 + nameBytes.byteLength);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.byteLength, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localChunks.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.byteLength);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.byteLength, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralChunks.push(centralHeader);
      offset += localHeader.byteLength + dataBytes.byteLength;
    }

    let centralSize = 0;
    for (const chunk of centralChunks) {
      centralSize += chunk.byteLength;
    }

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalSize = offset + centralSize + eocd.byteLength;
    const result = new Uint8Array(totalSize);
    let pos = 0;
    for (const chunk of localChunks) {
      result.set(chunk, pos);
      pos += chunk.byteLength;
    }
    for (const chunk of centralChunks) {
      result.set(chunk, pos);
      pos += chunk.byteLength;
    }
    result.set(eocd, pos);
    return result;
  }

  function makeRun(text, options) {
    const opts = options || {};
    const rPrParts = [];
    if (opts.bold) {
      rPrParts.push("<w:b/><w:bCs/>");
    }
    if (opts.size) {
      rPrParts.push(`<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>`);
    }
    if (opts.color) {
      rPrParts.push(`<w:color w:val="${opts.color}"/>`);
    }
    const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join("")}</w:rPr>` : "";
    return `<w:r>${rPr}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
  }

  function computeLineTwips(lineSpacing) {
    const val = Math.max(0.8, Math.min(3.0, Number(lineSpacing) || 1.0));
    return Math.round(val * 240);
  }

  function makeParagraph(runs, options) {
    const opts = options || {};
    const lineTwips = opts.lineTwips || 240;
    const pPrParts = [];
    if (opts.align) {
      pPrParts.push(`<w:jc w:val="${opts.align}"/>`);
    }
    if (opts.bottomBorder) {
      pPrParts.push(
        `<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="6" w:color="666666"/></w:pBdr>`
      );
    }
    if (opts.topBorder) {
      pPrParts.push(
        `<w:pBdr><w:top w:val="single" w:sz="8" w:space="8" w:color="999999"/></w:pBdr>`
      );
    }
    if (opts.spacingBefore != null || opts.spacingAfter != null) {
      const before = opts.spacingBefore != null ? ` w:before="${opts.spacingBefore}"` : "";
      const after = opts.spacingAfter != null ? ` w:after="${opts.spacingAfter}"` : "";
      pPrParts.push(`<w:spacing${before}${after} w:line="${lineTwips}" w:lineRule="auto"/>`);
    }
    const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join("")}</w:pPr>` : "";
    const content = Array.isArray(runs) ? runs.join("") : runs || "";
    return `<w:p>${pPr}${content}</w:p>`;
  }

  function splitLines(text) {
    const normalized = String(text == null ? "" : text).replace(/\r\n/g, "\n");
    return normalized.split("\n");
  }

  function buildContentTypesXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' +
      "</Types>"
    );
  }

  function buildRootRelsXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      "</Relationships>"
    );
  }

  function buildDocumentRelsXml() {
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      "</Relationships>"
    );
  }

  function buildStylesXml(lineSpacing) {
    const lineTwips = computeLineTwips(lineSpacing);
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      "<w:docDefaults>" +
      "<w:rPrDefault><w:rPr>" +
      '<w:rFonts w:ascii="Microsoft JhengHei" w:hAnsi="Microsoft JhengHei" w:eastAsia="微軟正黑體" w:cs="Microsoft JhengHei"/>' +
      '<w:sz w:val="24"/><w:szCs w:val="24"/>' +
      "</w:rPr></w:rPrDefault>" +
      "<w:pPrDefault><w:pPr>" +
      `<w:spacing w:before="0" w:after="60" w:line="${lineTwips}" w:lineRule="auto"/>` +
      "</w:pPr></w:pPrDefault>" +
      "</w:docDefaults>" +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal">' +
      '<w:name w:val="Normal"/>' +
      "<w:qFormat/>" +
      "</w:style>" +
      "</w:styles>"
    );
  }

  function buildHeaderXml(stationHeader) {
    const headerText = stationHeader || "【港都新聞】新聞稿單";
    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      makeParagraph(
        [makeRun(headerText, { bold: true, size: 28, color: "222222" })],
        { align: "right", bottomBorder: true, spacingBefore: 0, spacingAfter: 120 }
      ) +
      "</w:hdr>"
    );
  }

  function buildDocumentXml(model) {
    const paragraphs = [];
    const bullet = model.bullet || "■";
    const lineTwips = computeLineTwips(model.wordLineSpacing);

    const addFieldLine = (label, value) => {
      paragraphs.push(
        makeParagraph(
          [
            makeRun(label, { bold: true }),
            makeRun(value || "", { bold: false })
          ],
          { spacingBefore: 0, spacingAfter: 40, lineTwips }
        )
      );
    };

    addFieldLine("【採訪日期】", model.dateRoc);
    addFieldLine("【採訪記者】", model.reporter);
    addFieldLine("【小標】", model.subTitle);
    addFieldLine("【地名標】", model.district);

    if (model.showShopInfo) {
      if (model.shopName) {
        addFieldLine("【店名】", model.shopName);
      }
      if (model.shopAddress) {
        addFieldLine("【地址】", model.shopAddress);
      }
    }

    // 【新聞標題】
    paragraphs.push(
      makeParagraph([makeRun("【新聞標題】", { bold: true })], {
        spacingBefore: 80,
        spacingAfter: 40,
        lineTwips
      })
    );
    paragraphs.push(
      makeParagraph([makeRun("▓字數0：１２３４５６７８９ １２３４５６７８９", { bold: false })], {
        spacingBefore: 0,
        spacingAfter: 40,
        lineTwips
      })
    );
    (model.segments || []).forEach((seg, idx) => {
      paragraphs.push(
        makeParagraph(
          [makeRun(`${bullet}標題${idx + 1}：${seg.title || ""}`, { bold: true })],
          { spacingBefore: 0, spacingAfter: 40, lineTwips }
        )
      );
    });

    // 【主播稿頭】
    paragraphs.push(
      makeParagraph([makeRun("【主播稿頭】", { bold: true })], {
        spacingBefore: 100,
        spacingAfter: 40,
        lineTwips
      })
    );
    splitLines(model.anchorLead).forEach((line) => {
      paragraphs.push(
        makeParagraph([makeRun(line, { bold: false })], {
          spacingBefore: 0,
          spacingAfter: 40,
          lineTwips
        })
      );
    });

    // 【內文】
    paragraphs.push(
      makeParagraph([makeRun("【內文】", { bold: true })], {
        spacingBefore: 120,
        spacingAfter: 40,
        lineTwips
      })
    );

    (model.segments || []).forEach((seg, idx) => {
      // 【內文】固定僅輸出「■標題N：」不重複標題文字
      paragraphs.push(
        makeParagraph(
          [makeRun(`${bullet}標題${idx + 1}：`, { bold: true })],
          { spacingBefore: idx === 0 ? 40 : 140, spacingAfter: 40, lineTwips }
        )
      );

      (seg.blocks || []).forEach((block) => {
        if (block.type === "os") {
          splitLines(block.text).forEach((line) => {
            paragraphs.push(
              makeParagraph([makeRun(line, { bold: false })], {
                spacingBefore: 0,
                spacingAfter: 40,
                lineTwips
              })
            );
          });
        } else if (block.type === "super") {
          const superBody = [block.title, block.name]
            .map((s) => String(s || "").trim())
            .filter(Boolean)
            .join(" ");
          const superLine = superBody ? `SUPER ${superBody}` : "SUPER ";
          paragraphs.push(
            makeParagraph([makeRun(superLine, { bold: true })], {
              spacingBefore: 20,
              spacingAfter: 40,
              lineTwips
            })
          );
        } else if (block.type === "ns") {
          const nsText = String(block.text || "").trim();
          const nsLine = nsText ? `NS ${nsText}` : "NS";
          paragraphs.push(
            makeParagraph([makeRun(nsLine, { bold: false })], {
              spacingBefore: 20,
              spacingAfter: 40,
              lineTwips
            })
          );
        }
      });
    });

    // 台呼
    paragraphs.push(
      makeParagraph(
        [
          makeRun(model.signoffPrefix || "", { bold: true }),
          makeRun(model.signoffText || "", { bold: true })
        ],
        { spacingBefore: 180, spacingAfter: 80, lineTwips }
      )
    );

    // YouTube / 社群區塊（僅當 enableYt 為 true 時輸出）
    if (model.enableYt) {
      paragraphs.push(
        makeParagraph(
          [
            makeRun("【YT標題】：", { bold: true }),
            makeRun(model.ytTitle || "", { bold: false })
          ],
          {
            topBorder: true,
            spacingBefore: 200,
            spacingAfter: 60,
            lineTwips
          }
        )
      );

      paragraphs.push(
        makeParagraph([makeRun("【YT說明】", { bold: true })], {
          spacingBefore: 60,
          spacingAfter: 40,
          lineTwips
        })
      );

      if (model.ytDescription) {
        splitLines(model.ytDescription).forEach((line) => {
          paragraphs.push(
            makeParagraph([makeRun(line, { bold: false })], {
              spacingBefore: 0,
              spacingAfter: 20,
              lineTwips
            })
          );
        });
        if (model.ytHashtags && model.ytHashtags.length) {
          paragraphs.push(
            makeParagraph([makeRun("", { bold: false })], {
              spacingBefore: 0,
              spacingAfter: 20,
              lineTwips
            })
          );
        }
      }

      (model.ytHashtags || []).forEach((tag) => {
        paragraphs.push(
          makeParagraph([makeRun(`#${tag}`, { bold: false })], {
            spacingBefore: 0,
            spacingAfter: 20,
            lineTwips
          })
        );
      });

      if (model.ytCommaTags && model.ytCommaTags.length) {
        paragraphs.push(
          makeParagraph([makeRun("", { bold: false })], {
            spacingBefore: 40,
            spacingAfter: 20,
            lineTwips
          })
        );
        model.ytCommaTags.forEach((tag) => {
          paragraphs.push(
            makeParagraph([makeRun(`,${tag}`, { bold: false })], {
              spacingBefore: 0,
              spacingAfter: 20,
              lineTwips
            })
          );
        });
      }
    }

    return (
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      "<w:body>" +
      paragraphs.join("") +
      "<w:sectPr>" +
      '<w:headerReference w:type="default" r:id="rId1"/>' +
      '<w:pgSz w:w="11906" w:h="16838"/>' +
      '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/>' +
      "</w:sectPr>" +
      "</w:body>" +
      "</w:document>"
    );
  }

  function buildDocxUint8Array(model) {
    const entries = [
      { name: "[Content_Types].xml", content: buildContentTypesXml() },
      { name: "_rels/.rels", content: buildRootRelsXml() },
      { name: "word/_rels/document.xml.rels", content: buildDocumentRelsXml() },
      { name: "word/styles.xml", content: buildStylesXml(model.wordLineSpacing) },
      { name: "word/header1.xml", content: buildHeaderXml(model.stationHeader) },
      { name: "word/document.xml", content: buildDocumentXml(model) }
    ];
    return buildZipBytes(entries);
  }

  function buildDocxBlob(model) {
    const bytes = buildDocxUint8Array(model);
    return new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    });
  }

  function downloadDocx(model, filename) {
    const blob = buildDocxBlob(model);
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "新聞稿單.docx";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const api = {
    buildDocxUint8Array,
    buildDocxBlob,
    downloadDocx,
    escapeXml
  };

  root.DocxExporter = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
