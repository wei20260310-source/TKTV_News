(function (root) {
  "use strict";

  // 1. 台灣新聞常見易錯字／成語誤寫詞典（[錯字, 正字, 說明]）
  const TW_NEWS_TYPO_RULES = [
    ["迫不急待", "迫不及待", "成語誤字：應為「迫不及待」"],
    ["不徑而走", "不脛而走", "成語誤字：應為「不脛而走」"],
    ["穿流不息", "川流不息", "成語誤字：應為「川流不息」"],
    ["名符其實", "名副其實", "成語誤字：應為「名副其實」"],
    ["再接再勵", "再接再厲", "成語誤字：應為「再接再厲」"],
    ["美侖美奐", "美輪美奐", "成語誤字：應為「美輪美奐」"],
    ["金壁輝煌", "金碧輝煌", "成語誤字：應為「金碧輝煌」"],
    ["莫明其妙", "莫名其妙", "成語誤字：應為「莫名其妙」"],
    ["無微不致", "無微不至", "成語誤字：應為「無微不至」"],
    ["得不嘗失", "得不償失", "成語誤字：應為「得不償失」"],
    ["一愁莫展", "一籌莫展", "成語誤字：應為「一籌莫展」"],
    ["相輔相承", "相輔相成", "成語誤字：應為「相輔相成」"],
    ["按步就班", "按部就班", "成語誤字：應為「按部就班」"],
    ["變本加利", "變本加厲", "成語誤字：應為「變本加厲」"],
    ["如火如茶", "如火如荼", "成語誤字：應為「如火如荼」"],
    ["趨之若騖", "趨之若鶩", "成語誤字：應為「趨之若鶩」"],
    ["破斧沉舟", "破釜沉舟", "成語誤字：應為「破釜沉舟」"],
    ["耳儒目染", "耳濡目染", "成語誤字：應為「耳濡目染」"],
    ["試目以待", "拭目以待", "成語誤字：應為「拭目以待」"],
    ["不移餘力", "不遺餘力", "成語誤字：應為「不遺餘力」"],
    ["名列前矛", "名列前茅", "成語誤字：應為「名列前茅」"],
    ["首當其沖", "首當其衝", "成語誤字：應為「首當其衝」"],
    ["當誤之急", "當務之急", "成語誤字：應為「當務之急」"],
    ["責無旁待", "責無旁貸", "成語誤字：應為「責無旁貸」"],
    ["刻不容還", "刻不容緩", "成語誤字：應為「刻不容緩」"],
    ["循序漸近", "循序漸進", "成語誤字：應為「循序漸進」"],
    ["層出不穹", "層出不窮", "成語誤字：應為「層出不窮」"],
    ["引人入聖", "引人入勝", "成語誤字：應為「引人入勝」"],
    ["別出新裁", "別出心裁", "成語誤字：應為「別出心裁」"],
    ["大相徑庭", "大相逕庭", "習慣用字：台灣標準多用「大相逕庭」"],
    ["走頭無路", "走投無路", "成語誤字：應為「走投無路」"],
    ["迫在眉捷", "迫在眉睫", "成語誤字：應為「迫在眉睫」"],
    ["前撲後繼", "前仆後繼", "成語誤字：應為「前仆後繼」"],
    ["鬼釜神工", "鬼斧神工", "成語誤字：應為「鬼斧神工」"],
    ["如屢薄冰", "如履薄冰", "成語誤字：應為「如履薄冰」"],
    ["濫芋充數", "濫竽充數", "成語誤字：應為「濫竽充數」"],
    ["斧底抽薪", "釜底抽薪", "成語誤字：應為「釜底抽薪」"],
    ["實至名規", "實至名歸", "成語誤字：應為「實至名歸」"],
    ["相得益張", "相得益彰", "成語誤字：應為「相得益彰」"],
    ["令人乍舌", "令人咋舌", "成語誤字：應為「令人咋舌」"],
    ["換然一新", "煥然一新", "成語誤字：應為「煥然一新」"],
    ["歷久瀰新", "歷久彌新", "成語誤字：應為「歷久彌新」"],
    ["履見不鮮", "屢見不鮮", "成語誤字：應為「屢見不鮮」"],
    ["未雨綢謬", "未雨綢繆", "成語誤字：應為「未雨綢繆」"],
    ["錯手不及", "措手不及", "成語誤字：應為「措手不及」"],
    ["獨擋一面", "獨當一面", "成語誤字：應為「獨當一面」"],
    ["一獗不振", "一蹶不振", "成語誤字：應為「一蹶不振」"],
    ["孤註一擲", "孤注一擲", "成語誤字：應為「孤注一擲」"],
    ["水泄不通", "水洩不通", "新聞常用：建議作「水洩不通」"],
    ["不勝美舉", "不勝枚舉", "成語誤字：應為「不勝枚舉」"],
    ["如願以嘗", "如願以償", "成語誤字：應為「如願以償」"],
    ["義無返顧", "義無反顧", "成語誤字：應為「義無反顧」"],
    ["無容置疑", "無庸置疑", "成語誤字：應為「無庸置疑」"],
    ["不可思議", "不可思議", "SKIP"],
    ["震憾", "震撼", "常見錯字：應為「震撼」"],
    ["按耐", "按捺", "常見錯字：應為「按捺」"],
    ["一昧", "一味", "常見錯字：應為「一味」"],
    ["倍受", "備受", "常見錯字：應為「備受」"],
    ["因該", "應該", "常見錯字：應為「應該」"],
    ["以經", "已經", "常見錯字：應為「已經」"],
    ["在度", "再度", "同音誤字：應為「再度」"],
    ["在次", "再次", "同音誤字：應為「再次」"],
    ["既使", "即使", "同音誤字：應為「即使」"],
    ["即然", "既然", "同音誤字：應為「既然」"],
    ["由其", "尤其", "同音誤字：應為「尤其」"],
    ["什至", "甚至", "常見錯字：應為「甚至」"],
    ["參予", "參與", "常見錯字：應為「參與」"],
    ["呼喻", "呼籲", "常見錯字：應為「呼籲」"],
    ["漫延", "蔓延", "常見錯字：疫情／火勢多用「蔓延」"],
    ["流覽", "瀏覽", "常見錯字：應為「瀏覽」"],
    ["冒然", "貿然", "常見錯字：應為「貿然」"],
    ["渡假", "度假", "常見錯字：應為「度假」"],
    ["佈置", "布置", "標準用字：建議為「布置」"],
    ["佔用", "占用", "標準用字：建議為「占用」"],
    ["交通擁塞", "交通壅塞", "標準用字：建議為「交通壅塞」"],
    ["一窩蜂", "一窩蜂", "SKIP"],
    ["一乾二淨", "一乾二淨", "SKIP"],
    ["一踏糊塗", "一塌糊塗", "成語誤字：應為「一塌糊塗」"],
    ["大肆宣揚", "大肆宣揚", "SKIP"],
    ["不遺餘力", "不遺餘力", "SKIP"],
    ["不可勝數", "不可勝數", "SKIP"],
    ["以身作責", "以身作則", "成語誤字：應為「以身作則」"],
    ["出類拔粹", "出類拔萃", "成語誤字：應為「出類拔萃」"],
    ["功虧一潰", "功虧一簣", "成語誤字：應為「功虧一簣」"],
    ["甘拜下風", "甘拜下風", "SKIP"],
    ["半途而費", "半途而廢", "成語誤字：應為「半途而廢」"],
    ["司空見慣", "司空見慣", "SKIP"],
    ["各行其事", "各行其是", "成語誤字：應為「各行其是」"],
    ["同仇敵慨", "同仇敵愾", "成語誤字：應為「同仇敵愾」"],
    ["因咽廢食", "因噎廢食", "成語誤字：應為「因噎廢食」"],
    ["安份守己", "安分守己", "成語誤字：應為「安分守己」"],
    ["好高騖遠", "好高鶩遠", "成語誤字：應為「好高鶩遠」"],
    ["投機取巧", "投機取巧", "SKIP"],
    ["克盡職守", "恪盡職守", "成語誤字：應為「恪盡職守」"],
    ["戒慎恐懼", "戒慎恐懼", "SKIP"],
    ["每況愈下", "每況愈下", "SKIP"],
    ["事倍功半", "事倍功半", "SKIP"],
    ["拭目以待", "拭目以待", "SKIP"],
    ["怨天由人", "怨天尤人", "成語誤字：應為「怨天尤人」"],
    ["指日可待", "指日可待", "SKIP"],
    ["流連忘返", "流連忘返", "SKIP"],
    ["消遙法外", "逍遙法外", "成語誤字：應為「逍遙法外」"],
    ["破涕為笑", "破涕為笑", "SKIP"],
    ["草菅人命", "草菅人命", "SKIP"],
    ["竭澤而漁", "竭澤而漁", "SKIP"],
    ["融匯貫通", "融會貫通", "成語誤字：應為「融會貫通」"],
    ["墨守成規", "墨守成規", "SKIP"],
    ["默然置之", "漠然置之", "成語誤字：應為「漠然置之」"],
    ["聲名大燥", "聲名大噪", "成語誤字：應為「聲名大噪」"],
    ["禮尚往來", "禮尚往來", "SKIP"],
    ["趨吉避凶", "趨吉避凶", "SKIP"],
    ["罄竹難書", "罄竹難書", "SKIP"],
    ["顧名思意", "顧名思義", "成語誤字：應為「顧名思義」"],
    ["體無完膚", "體無完膚", "SKIP"],
    ["高潮迭起", "高潮迭起", "SKIP"],
    ["高潮疊起", "高潮迭起", "成語誤字：應為「高潮迭起」"],
    ["無動於中", "無動於衷", "成語誤字：應為「無動於衷」"],
    ["不記其數", "不計其數", "成語誤字：應為「不計其數」"],
    ["不言而喻", "不言而喻", "SKIP"],
    ["不寒而栗", "不寒而慄", "成語誤字：應為「不寒而慄」"],
    ["世外桃園", "世外桃源", "成語誤字：應為「世外桃源」"],
    ["以簡御繁", "以簡馭繁", "成語誤字：應為「以簡馭繁」"],
    ["令人髮指", "令人髮指", "SKIP"],
    ["甘之如飴", "甘之如飴", "SKIP"],
    ["全神貫注", "全神貫注", "SKIP"],
    ["如釋重負", "如釋重負", "SKIP"],
    ["百折不撓", "百折不撓", "SKIP"],
    ["自暴自棄", "自暴自棄", "SKIP"],
    ["言簡意賅", "言簡意賅", "SKIP"],
    ["言簡意駭", "言簡意賅", "成語誤字：應為「言簡意賅」"],
    ["事必躬親", "事必躬親", "SKIP"],
    ["和藹可親", "和藹可親", "SKIP"],
    ["委曲求全", "委曲求全", "SKIP"],
    ["直截了當", "直截了當", "SKIP"],
    ["直接了當", "直截了當", "成語誤字：應為「直截了當」"],
    ["風塵僕僕", "風塵僕僕", "SKIP"],
    ["挺而走險", "鋌而走險", "成語誤字：應為「鋌而走險」"],
    ["消聲匿跡", "銷聲匿跡", "成語誤字：應為「銷聲匿跡」"],
    ["真知酌見", "真知灼見", "成語誤字：應為「真知灼見」"],
    ["紛至沓來", "紛至沓來", "SKIP"],
    ["循規蹈矩", "循規蹈矩", "SKIP"],
    ["無所事事", "無所事事", "SKIP"],
    ["精益求精", "精益求精", "SKIP"],
    ["興高采烈", "興高采烈", "SKIP"],
    ["興高彩烈", "興高采烈", "成語誤字：應為「興高采烈」"],
    ["舉一反三", "舉一反三", "SKIP"],
    ["鞠躬盡瘁", "鞠躬盡瘁", "SKIP"],
    ["斷章取義", "斷章取義", "SKIP"],
    ["顯而易見", "顯而易見", "SKIP"],
    ["高風險", "高風險", "SKIP"],
    // 高雄在地常見地名／設施易錯字
    ["南梓", "楠梓", "高雄地名誤字：應為「楠梓」"],
    ["鈴雅", "苓雅", "高雄地名誤字：應為「苓雅」"],
    ["小剛區", "小港區", "高雄地名誤字：應為「小港區」"],
    ["鳳山區區", "鳳山區", "重複字元：應為「鳳山區」"],
    ["清軌", "輕軌", "交通專有名詞誤字：應為「輕軌」"],
    ["為武營", "衛武營", "高雄地標誤字：應為「衛武營」"],
    ["衛武贏", "衛武營", "高雄地標誤字：應為「衛武營」"],
    ["播二", "駁二", "高雄地標誤字：應為「駁二」"],
    ["亞州新灣區", "亞洲新灣區", "高雄地標誤字：應為「亞洲新灣區」"],
    ["美濃區濃", "美濃區", "重複字元"],
    ["採放", "採訪", "新聞用語誤字：應為「採訪」"],
    ["報到記者", "報導記者", "請確認是否應為「報導」"],
    ["高雄報到", "高雄報導", "台呼常用錯字：應為「高雄報導」"],
    ["採訪報到", "採訪報導", "台呼常用錯字：應為「採訪報導」"],
    ["收視眾", "收視群眾", "語詞確認：建議為「收視群眾」或「觀眾」"],
    ["身分證字號", "身分證字號", "SKIP"],
    ["身份證", "身分證", "標準用字：建議使用「身分證」"],
    ["部份", "部分", "標準用字：建議使用「部分」"],
    ["計劃", "計畫", "標準用字：名詞多作「計畫」（動詞可用計劃）"]
  ].filter((r) => r[2] !== "SKIP");

  // 2. 常見簡體字殘留對應（[簡體, 繁體]）
  const SIMPLIFIED_PAIRS = [
    ["体", "體"], ["国", "國"], ["会", "會"], ["说", "說"], ["这", "這"],
    ["个", "個"], ["为", "為"], ["发", "發"], ["时", "時"], ["产", "產"],
    ["区", "區"], ["关", "關"], ["经", "經"], ["济", "濟"], ["动", "動"],
    ["车", "車"], ["长", "長"], ["开", "開"], ["门", "門"], ["电", "電"],
    ["机", "機"], ["场", "場"], ["万", "萬"], ["与", "與"], ["专", "專"],
    ["业", "業"], ["东", "東"], ["两", "兩"], ["实", "實"], ["对", "對"],
    ["导", "導"], ["将", "將"], ["应", "應"], ["报", "報"], ["据", "據"],
    ["数", "數"], ["断", "斷"], ["无", "無"], ["旧", "舊"], ["来", "來"],
    ["标", "標"], ["树", "樹"], ["样", "樣"], ["桥", "橋"], ["检", "檢"],
    ["欢", "歡"], ["湾", "灣"], ["满", "滿"], ["灯", "燈"], ["点", "點"],
    ["热", "熱"], ["营", "營"], ["爱", "愛"], ["现", "現"], ["画", "畫"],
    ["监", "監"], ["确", "確"], ["礼", "禮"], ["种", "種"], ["稳", "穩"],
    ["简", "簡"], ["紧", "緊"], ["红", "紅"], ["级", "級"], ["线", "線"],
    ["组", "組"], ["细", "細"], ["终", "終"], ["结", "結"], ["给", "給"],
    ["统", "統"], ["继", "繼"], ["续", "續"], ["维", "維"], ["绿", "綠"],
    ["编", "編"], ["网", "網"], ["联", "聯"], ["声", "聲"], ["职", "職"],
    ["胜", "勝"], ["节", "節"], ["苏", "蘇"], ["劳", "勞"], ["荣", "榮"],
    ["获", "獲"], ["蓝", "藍"], ["处", "處"], ["号", "號"], ["装", "裝"],
    ["见", "見"], ["观", "觀"], ["规", "規"], ["视", "視"], ["觉", "覺"],
    ["计", "計"], ["认", "認"], ["让", "讓"], ["议", "議"], ["讯", "訊"],
    ["记", "記"], ["讲", "講"], ["许", "許"], ["论", "論"], ["设", "設"],
    ["访", "訪"], ["证", "證"], ["评", "評"], ["识", "識"], ["词", "詞"],
    ["试", "試"], ["话", "話"], ["该", "該"], ["语", "語"], ["误", "誤"],
    ["请", "請"], ["读", "讀"], ["调", "調"], ["谈", "談"], ["谢", "謝"],
    ["财", "財"], ["责", "責"], ["货", "貨"], ["质", "質"], ["购", "購"],
    ["贵", "貴"], ["贸", "貿"], ["费", "費"], ["资", "資"], ["赏", "賞"],
    ["赞", "贊"], ["趋", "趨"], ["轨", "軌"], ["转", "轉"], ["轮", "輪"],
    ["轻", "輕"], ["较", "較"], ["辆", "輛"], ["辉", "輝"], ["输", "輸"],
    ["边", "邊"], ["达", "達"], ["过", "過"], ["运", "運"], ["还", "還"],
    ["进", "進"], ["远", "遠"], ["连", "連"], ["选", "選"], ["遗", "遺"],
    ["郑", "鄭"], ["邻", "鄰"], ["邮", "郵"], ["钱", "錢"], ["铁", "鐵"],
    ["错", "錯"], ["镇", "鎮"], ["问", "問"], ["间", "間"], ["闹", "鬧"],
    ["闻", "聞"], ["阅", "閱"], ["队", "隊"], ["阳", "陽"], ["阴", "陰"],
    ["陈", "陳"], ["险", "險"], ["随", "隨"], ["难", "難"], ["韩", "韓"],
    ["页", "頁"], ["顶", "頂"], ["项", "項"], ["顺", "順"], ["须", "須"],
    ["顾", "顧"], ["预", "預"], ["领", "領"], ["频", "頻"], ["颗", "顆"],
    ["题", "題"], ["颜", "顏"], ["风", "風"], ["飞", "飛"], ["饭", "飯"],
    ["饮", "飲"], ["馆", "館"], ["马", "馬"], ["验", "驗"], ["鱼", "魚"],
    ["鲜", "鮮"], ["鸟", "鳥"], ["龙", "龍"]
  ];

  const SIMPLIFIED_MAP = new Map(SIMPLIFIED_PAIRS);

  function parseCustomRules(raw) {
    const rules = [];
    String(raw || "")
      .split(/\r?\n/)
      .forEach((line) => {
        const clean = line.trim();
        if (!clean || clean.startsWith("#")) return;
        const m = clean.match(/^(.+?)\s*(?:=>|->|=|→)\s*(.+)$/);
        if (m && m[1].trim() && m[2].trim() && m[1].trim() !== m[2].trim()) {
          rules.push([m[1].trim(), m[2].trim(), "自訂錯字規則"]);
        }
      });
    return rules;
  }

  function makeSnippet(text, startIdx, length) {
    const preStart = Math.max(0, startIdx - 10);
    const postEnd = Math.min(text.length, startIdx + length + 10);
    return {
      before: (preStart > 0 ? "…" : "") + text.slice(preStart, startIdx),
      match: text.slice(startIdx, startIdx + length),
      after: text.slice(startIdx + length, postEnd) + (postEnd < text.length ? "…" : "")
    };
  }

  function collectDraftFields(draft) {
    const fields = [];
    fields.push({
      id: "subTitle",
      label: "【小標】",
      text: String(draft.subTitle || ""),
      getText: (d) => String(d.subTitle || ""),
      setText: (d, val) => {
        d.subTitle = val;
      }
    });
    fields.push({
      id: "district",
      label: "【地名標】",
      text: String(draft.district || ""),
      getText: (d) => String(d.district || ""),
      setText: (d, val) => {
        d.district = val;
      }
    });
    if (draft.showShopInfo) {
      fields.push({
        id: "shopName",
        label: "【店名】",
        text: String(draft.shopName || ""),
        getText: (d) => String(d.shopName || ""),
        setText: (d, val) => {
          d.shopName = val;
        }
      });
    }
    (draft.segments || []).forEach((seg, sIdx) => {
      fields.push({
        id: `seg_${sIdx}_title`,
        label: `【新聞標題 ${sIdx + 1}】`,
        text: String(seg.title || ""),
        getText: (d) => String(d.segments[sIdx] ? d.segments[sIdx].title || "" : ""),
        setText: (d, val) => {
          if (d.segments[sIdx]) d.segments[sIdx].title = val;
        }
      });
    });
    fields.push({
      id: "anchorLead",
      label: "【主播稿頭】",
      text: String(draft.anchorLead || ""),
      getText: (d) => String(d.anchorLead || ""),
      setText: (d, val) => {
        d.anchorLead = val;
      }
    });
    (draft.segments || []).forEach((seg, sIdx) => {
      (seg.blocks || []).forEach((block, bIdx) => {
        if (block.type === "os") {
          fields.push({
            id: `seg_${sIdx}_block_${bIdx}_os`,
            label: `【內文破口 ${sIdx + 1} - OS】`,
            text: String(block.text || ""),
            getText: (d) => String(d.segments[sIdx]?.blocks[bIdx]?.text || ""),
            setText: (d, val) => {
              if (d.segments[sIdx]?.blocks[bIdx]) d.segments[sIdx].blocks[bIdx].text = val;
            }
          });
        } else if (block.type === "super") {
          fields.push({
            id: `seg_${sIdx}_block_${bIdx}_super_title`,
            label: `【內文破口 ${sIdx + 1} - SUPER 頭銜】`,
            text: String(block.title || ""),
            getText: (d) => String(d.segments[sIdx]?.blocks[bIdx]?.title || ""),
            setText: (d, val) => {
              if (d.segments[sIdx]?.blocks[bIdx]) d.segments[sIdx].blocks[bIdx].title = val;
            }
          });
          fields.push({
            id: `seg_${sIdx}_block_${bIdx}_super_name`,
            label: `【內文破口 ${sIdx + 1} - SUPER 姓名】`,
            text: String(block.name || ""),
            getText: (d) => String(d.segments[sIdx]?.blocks[bIdx]?.name || ""),
            setText: (d, val) => {
              if (d.segments[sIdx]?.blocks[bIdx]) d.segments[sIdx].blocks[bIdx].name = val;
            }
          });
        } else if (block.type === "ns") {
          fields.push({
            id: `seg_${sIdx}_block_${bIdx}_ns`,
            label: `【內文破口 ${sIdx + 1} - NS】`,
            text: String(block.text || ""),
            getText: (d) => String(d.segments[sIdx]?.blocks[bIdx]?.text || ""),
            setText: (d, val) => {
              if (d.segments[sIdx]?.blocks[bIdx]) d.segments[sIdx].blocks[bIdx].text = val;
            }
          });
        }
      });
    });

    if (draft.enableYt) {
      if (!draft.autoYtTitle && draft.ytTitleCustom) {
        fields.push({
          id: "ytTitleCustom",
          label: "【YT標題】",
          text: String(draft.ytTitleCustom || ""),
          getText: (d) => String(d.ytTitleCustom || ""),
          setText: (d, val) => {
            d.ytTitleCustom = val;
          }
        });
      }
      if (!draft.autoYtDesc && draft.ytDescCustom) {
        fields.push({
          id: "ytDescCustom",
          label: "【YT說明】",
          text: String(draft.ytDescCustom || ""),
          getText: (d) => String(d.ytDescCustom || ""),
          setText: (d, val) => {
            d.ytDescCustom = val;
          }
        });
      }
    }

    return fields;
  }

  function runOfflineSpellCheck(draft, options) {
    const opts = options || {};
    const fields = collectDraftFields(draft);
    const customRules = parseCustomRules(opts.customTypoRules);
    const allTypoRules = [...customRules, ...TW_NEWS_TYPO_RULES];
    const officials = Array.isArray(opts.officials) ? opts.officials : [];
    const officialNames = Array.from(
      new Set(
        officials
          .map((o) => String(o && o.name ? o.name : "").trim())
          .filter((n) => /^[\u4e00-\u9fff]{3}$/.test(n))
      )
    );

    const issues = [];
    let issueSeq = 0;

    fields.forEach((field) => {
      const text = field.text;
      if (!text.trim()) return;
      const seenRanges = new Set();

      const pushIssue = (startIdx, wrong, suggestion, reason, category) => {
        const rangeKey = `${startIdx}:${wrong}`;
        if (seenRanges.has(rangeKey)) return;
        seenRanges.add(rangeKey);
        issueSeq += 1;
        issues.push({
          id: `issue_${issueSeq}`,
          fieldId: field.id,
          fieldLabel: field.label,
          index: startIdx,
          wrong,
          suggestion,
          reason,
          category,
          snippet: makeSnippet(text, startIdx, wrong.length),
          status: "pending" // "pending" | "applied" | "manual" | "ignored"
        });
      };

      // A. Custom & TW News Typo Dictionary
      for (const [wrong, right, reason] of allTypoRules) {
        let pos = 0;
        while ((pos = text.indexOf(wrong, pos)) !== -1) {
          pushIssue(pos, wrong, right, reason, "易錯字詞");
          pos += wrong.length;
        }
      }

      // B. Simplified Chinese character residual scan
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (SIMPLIFIED_MAP.has(ch)) {
          pushIssue(
            i,
            ch,
            SIMPLIFIED_MAP.get(ch),
            `疑似簡體字殘留：「${ch}」應為繁體「${SIMPLIFIED_MAP.get(ch)}」`,
            "簡體字殘留"
          );
        }
      }

      // C. Duplicate punctuation or repeated particles
      const dupRegex = /([，。、！？的在是了和與也都])\1/g;
      let m;
      while ((m = dupRegex.exec(text)) !== null) {
        pushIssue(
          m.index,
          m[0],
          m[1],
          `重複字元或標點：「${m[0]}」建議改為單一「${m[1]}」`,
          "重複字元"
        );
      }

      // D. Half-width punctuation directly adjacent to CJK characters (excluding URLs)
      const lines = text.split("\n");
      let lineOffset = 0;
      for (const line of lines) {
        if (!/https?:\/\//i.test(line)) {
          const halfRegex = /([\u4e00-\u9fff])([,?!;:])/g;
          let hm;
          while ((hm = halfRegex.exec(line)) !== null) {
            const fullMap = { ",": "，", "?": "？", "!": "！", ";": "；", ":": "：" };
            const full = fullMap[hm[2]] || hm[2];
            pushIssue(
              lineOffset + hm.index + 1,
              hm[2],
              full,
              `中文句內夾雜半形標點「${hm[2]}」，建議改為全形「${full}」`,
              "標點格式"
            );
          }
        }
        lineOffset += line.length + 1;
      }

      // E. Kaohsiung official 3-char name near-match typo detection (same first 2 chars, different 3rd char)
      for (const officialName of officialNames) {
        const prefix2 = officialName.slice(0, 2);
        let p = 0;
        while ((p = text.indexOf(prefix2, p)) !== -1) {
          const candidate = text.slice(p, p + 3);
          if (
            candidate.length === 3 &&
            candidate !== officialName &&
            /^[\u4e00-\u9fff]{3}$/.test(candidate)
          ) {
            // Avoid false positives when the 3rd char is common Chinese structural particle
            const third = candidate[2];
            if (!"的了與及和在是對向表示稱說指".includes(third)) {
              pushIssue(
                p,
                candidate,
                officialName,
                `疑似高雄市府首長／人事姓名筆誤（參考名錄：${officialName}）`,
                "人事姓名疑義"
              );
            }
          }
          p += 2;
        }
      }
    });

    return { issues, fields };
  }

  function applyIssueFix(draft, fieldDef, wrongText, replacementText, occurrenceIndex) {
    if (!fieldDef) return false;
    const current = fieldDef.getText(draft);
    if (!wrongText) return false;

    // Prefer exact position if still matching, otherwise replace first occurrence of wrongText
    if (
      typeof occurrenceIndex === "number" &&
      occurrenceIndex >= 0 &&
      current.slice(occurrenceIndex, occurrenceIndex + wrongText.length) === wrongText
    ) {
      const next =
        current.slice(0, occurrenceIndex) +
        replacementText +
        current.slice(occurrenceIndex + wrongText.length);
      fieldDef.setText(draft, next);
      return true;
    }

    const idx = current.indexOf(wrongText);
    if (idx !== -1) {
      const next =
        current.slice(0, idx) + replacementText + current.slice(idx + wrongText.length);
      fieldDef.setText(draft, next);
      return true;
    }
    return false;
  }

  const workingModelCache = new Map();
  const STATIC_GEMINI_FALLBACKS = [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ];

  function pickBestGeminiModels(modelsArray) {
    if (!Array.isArray(modelsArray)) return [];
    const excludeRe = /embedding|imagen|veo|tts|audio|live|robotics|computer-use|aqa|bisect|gemma|deep-research/i;

    const scoreModel = (id) => {
      const vm = id.match(/^gemini-(\d+)(?:\.(\d+))?/i);
      const major = vm ? parseInt(vm[1], 10) : 0;
      const minor = vm && vm[2] ? parseInt(vm[2], 10) : 0;
      let score = major * 1000 + minor * 100;
      if (/flash-lite/i.test(id)) score += 40;
      else if (/flash/i.test(id)) score += 60;
      else if (/pro/i.test(id)) score += 30;
      else score += 10;
      if (/(?:preview|exp|experimental)/i.test(id)) score -= 5;
      return score;
    };

    const candidates = [];
    const seen = new Set();
    for (const m of modelsArray) {
      if (!m || typeof m !== "object") continue;
      const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
      if (!methods.includes("generateContent")) continue;
      const id = String(m.name || "").replace(/^models\//, "").trim();
      if (!id || !/^gemini-/i.test(id) || excludeRe.test(id)) continue;
      if (seen.has(id)) continue;
      seen.add(id);
      candidates.push({ id, score: scoreModel(id) });
    }

    candidates.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
    return candidates.map((c) => c.id);
  }

  async function resolveGeminiCandidateModels(cleanKey, emitProgress) {
    const ordered = [];
    const pushUnique = (id) => {
      if (id && !ordered.includes(id)) ordered.push(id);
    };

    const cached = workingModelCache.get(cleanKey);
    if (cached) pushUnique(cached);

    if (typeof emitProgress === "function") {
      emitProgress(25, "步驟 2/4：連線 Gemini API 查詢可用模型...", "檢查金鑰權限與最新文字模型");
    }

    try {
      const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`;
      const listResp = await fetch(listUrl);
      if (listResp.status === 400 || listResp.status === 401 || listResp.status === 403) {
        const errText = await listResp.text();
        let detail = errText.slice(0, 140);
        try {
          const ej = JSON.parse(errText);
          if (ej?.error?.message) detail = ej.error.message;
        } catch (e) {
          // ignore
        }
        throw new Error(`Gemini API Key 無效或權限不足 (${listResp.status})：${detail}`);
      }
      if (listResp.ok) {
        const listJson = await listResp.json();
        pickBestGeminiModels(listJson && listJson.models).forEach(pushUnique);
      }
    } catch (err) {
      if (err && /無效或權限不足/.test(err.message)) throw err;
    }

    STATIC_GEMINI_FALLBACKS.forEach(pushUnique);
    return ordered;
  }

  async function runAiSpellCheck(draft, apiKey, onProgress) {
    const cleanKey = String(apiKey || "").trim();
    if (!cleanKey) {
      throw new Error("尚未設定 Gemini API Key，請先至「個人設定」填入 API Key，或直接使用內建離線錯字偵測。");
    }

    const emitProgress = (percent, stage, detail) => {
      if (typeof onProgress === "function") {
        onProgress({ percent, stage, detail });
      }
    };

    const fields = collectDraftFields(draft);
    const activeFields = fields.filter((f) => f.text.trim());
    const payloadText = activeFields
      .map((f) => `[${f.id}] ${f.label}\n${f.text}`)
      .join("\n---\n");

    if (!payloadText.trim()) {
      emitProgress(100, "掃描完成", "稿單目前沒有可校對的文字內容");
      return { issues: [], fields, modelUsed: "" };
    }

    const previewLabels = activeFields.slice(0, 4).map((f) => f.label).join("、");
    emitProgress(
      10,
      "步驟 1/4：整理待檢核稿單區段...",
      `共 ${activeFields.length} 個非空白區段（${previewLabels}${activeFields.length > 4 ? " 等" : ""}）`
    );

    const prompt = [
      "你是台灣電視台新聞（港都新聞）的資深文字編輯。請檢查以下新聞稿單各欄位的繁體中文錯別字、簡體字殘留、成語誤寫、地名或人名疑似筆誤、漏字或明顯標點錯誤。",
      "請只針對真正有問題的地方回傳 JSON 陣列（不要回傳完全沒問題的項目），每筆物件格式為：",
      '{"fieldId":"欄位方括號內的ID","wrong":"原文中有誤的精確片段","suggestion":"建議修正文字","reason":"簡短說明錯在哪裡"}',
      "注意：wrong 必須是該欄位原文中找得到的精確子字串。若全篇完全正確請回傳 []。",
      "",
      payloadText
    ].join("\n");

    const candidates = await resolveGeminiCandidateModels(cleanKey, emitProgress);
    const toTry = candidates.slice(0, 4);
    let data = null;
    let modelUsed = "";
    let lastError = null;

    for (let aIdx = 0; aIdx < toTry.length; aIdx++) {
      const model = toTry[aIdx];
      const attemptPct = Math.min(72, 40 + aIdx * 8);
      emitProgress(
        attemptPct,
        `步驟 3/4：AI 深度校對中（模型：${model}）`,
        `正在送出全篇共 ${activeFields.length} 個區段進行語意與錯字分析...`
      );

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cleanKey)}`;
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json"
          }
        })
      });

      if (resp.ok) {
        data = await resp.json();
        modelUsed = model;
        workingModelCache.set(cleanKey, model);
        break;
      }

      const errText = await resp.text();
      let detail = errText.slice(0, 140);
      try {
        const ej = JSON.parse(errText);
        if (ej?.error?.message) detail = ej.error.message;
      } catch (e) {
        // ignore
      }

      if (resp.status === 401 || resp.status === 403) {
        throw new Error(`Gemini API Key 無效或權限不足 (${resp.status})：${detail}`);
      }

      lastError = new Error(`AI 校對 API 呼叫失敗 (${resp.status}, ${model})：${detail}`);
      if (resp.status === 404 || resp.status === 400 || resp.status === 429 || resp.status === 503) {
        if (aIdx < toTry.length - 1) {
          emitProgress(
            attemptPct + 5,
            `模型 ${model} 暫不可用 (${resp.status})，自動切換備援模型...`,
            detail
          );
        }
        continue;
      }
      throw lastError;
    }

    if (!data) {
      throw lastError || new Error("AI 校對 API 呼叫失敗：目前沒有可用的 Gemini 模型");
    }

    emitProgress(
      92,
      "步驟 4/4：正在解析 AI 回傳結果並逐段標註錯字位置...",
      `已完成 ${modelUsed} 校對，比對原文位置中`
    );

    const rawText =
      data &&
      data.candidates &&
      data.candidates[0] &&
      data.candidates[0].content &&
      data.candidates[0].content.parts &&
      data.candidates[0].content.parts[0] &&
      data.candidates[0].content.parts[0].text;

    let cleanedJson = String(rawText || "[]").trim();
    cleanedJson = cleanedJson.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

    let parsed = [];
    try {
      parsed = JSON.parse(cleanedJson || "[]");
    } catch (e) {
      const arrMatch = cleanedJson.match(/\[[\s\S]*\]/);
      if (arrMatch) {
        try {
          parsed = JSON.parse(arrMatch[0]);
        } catch (e2) {
          throw new Error("AI 回傳格式無法解析為 JSON");
        }
      } else {
        throw new Error("AI 回傳格式無法解析為 JSON");
      }
    }

    const fieldMap = new Map(fields.map((f) => [f.id, f]));
    const issues = [];
    let seq = 0;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (!item || !item.fieldId || !item.wrong || item.wrong === item.suggestion) continue;
        const field = fieldMap.get(item.fieldId);
        if (!field) continue;
        const idx = field.text.indexOf(item.wrong);
        if (idx === -1) continue;
        seq += 1;
        issues.push({
          id: `ai_issue_${seq}`,
          fieldId: field.id,
          fieldLabel: field.label,
          index: idx,
          wrong: String(item.wrong),
          suggestion: String(item.suggestion || ""),
          reason: String(item.reason || "AI 建議修正"),
          category: "AI 語意校對",
          snippet: makeSnippet(field.text, idx, String(item.wrong).length),
          status: "pending"
        });
      }
    }

    emitProgress(100, "校對完成", `共檢出 ${issues.length} 處疑似問題`);
    return { issues, fields, modelUsed };
  }

  // 3. 新聞關鍵字自動萃取詞庫與停用詞
  const NEWS_DOMAIN_KEYWORDS = [
    "衛武營", "萬聖節", "大南瓜", "燈光秀", "垃圾車", "親子活動", "星光大道", "打卡區",
    "輕軌", "高捷", "捷運", "黃線", "紅線", "小港林園線", "國道七號", "國道7號", "貨櫃車專用道",
    "沿海路", "駁二", "愛河", "亞灣", "亞洲新灣區", "巨蛋", "高雄車站", "紅鯉魚", "美麗島站",
    "公共鋼琴", "蓮池潭", "壽山", "旗津", "西子灣", "美濃", "運動中心", "溫水泳池", "健身房",
    "SPA池", "體適能", "規律運動", "敬老優惠", "公益時段", "數位牙醫", "口腔掃描", "3D建模",
    "植牙", "智慧醫療", "醫療照護", "長照", "消基會", "消保官", "消費權益", "食品安全",
    "AI消費", "團體訴訟", "標線型人行道", "道路標線", "道路邊界線", "違規停車", "紅線違規",
    "行人安全", "交通局", "演唱會經濟", "菱角", "拷潭菱角季", "青蛙裝", "地方創生",
    "客家文化", "跨世代", "西式餐盒", "餐盒", "美食", "夜市", "商圈", "老街", "觀光",
    "旅遊", "公園", "社區", "廟埕", "防災", "防汛", "登革熱", "空污", "環保", "青年創業",
    "高齡友善", "銀髮族", "無障礙", "通行動線", "都市更新", "重劃區", "開幕", "揭牌", "免費體驗"
  ];

  const KEYWORD_STOP_WORDS = new Set([
    "新聞", "高雄", "高雄市", "台灣", "南台灣", "記者", "報導", "採訪", "採訪報導",
    "今天", "今日", "今年", "去年", "明年", "近日", "日前", "目前", "未來", "過去",
    "表示", "指出", "強調", "呼籲", "希望", "期盼", "直呼", "認為", "發現", "顯示",
    "透過", "結合", "打造", "提供", "吸引", "帶動", "成為", "造成", "影響", "進行",
    "現場", "活動", "民眾", "市民", "大家", "我們", "他們", "自己", "其中", "部分",
    "相關", "問題", "方式", "環境", "空間", "時間", "地方", "單位", "人員", "工作",
    "不過", "但是", "因此", "所以", "而且", "同時", "此外", "另外", "如果", "雖然",
    "已經", "許多", "不少", "各種", "各類", "非常", "十分", "相當", "越來越多", "重要",
    "一起", "關心", "最新消息", "港都新聞", "高雄都會台"
  ]);

  function extractNewsKeywords(draft, options) {
    const opts = options || {};
    const officials = Array.isArray(opts.officials) ? opts.officials : [];
    const districts = Array.isArray(opts.districts) ? opts.districts : [];
    const reporters = Array.isArray(opts.reporters) ? opts.reporters : [];
    const fixedTags = new Set(
      (Array.isArray(opts.fixedHashtags) ? opts.fixedHashtags : ["港都新聞", "高雄都會台"])
        .map((t) => String(t || "").replace(/^#+/, "").trim())
        .filter(Boolean)
    );

    const titlesText = (draft.segments || []).map((s) => String(s.title || "")).join(" ");
    const leadText = String(draft.anchorLead || "");
    const osTexts = [];
    (draft.segments || []).forEach((seg) => {
      (seg.blocks || []).forEach((b) => {
        if (b.type === "os" && b.text) osTexts.push(String(b.text));
      });
    });
    const osFullText = osTexts.join("\n");
    const combinedText = `${draft.subTitle || ""} ${draft.district || ""} ${titlesText} ${leadText} ${osFullText}`;

    // 建立嚴格人名排除清單：機關名錄人名、SUPER 受訪者姓名、記者姓名、以及文中職稱後接之人名
    const excludedNames = new Set();
    const addExcludedName = (n) => {
      const clean = String(n || "").trim();
      if (clean.length >= 2 && clean.length <= 5) {
        excludedNames.add(clean);
      }
    };
    officials.forEach((o) => {
      if (o && o.name) addExcludedName(o.name);
    });
    reporters.forEach(addExcludedName);
    (draft.segments || []).forEach((seg) => {
      (seg.blocks || []).forEach((b) => {
        if (b.type === "super" && b.name) addExcludedName(b.name);
      });
    });
    const titleNameRegex =
      /(?:高雄市長|副市長|市長|代理局長|局長|秘書長|副秘書長|處長|主委|主任委員|議長|副議長|市議員|議員|立法委員|立委|里長|理事長|理事|院長|校長|總監|經理|記者|老師|教授|律師|醫師|消保官|老闆|主廚|發言人|主席|候選人)\s*([\u4e00-\u9fff]{2,3})/g;
    let tnm;
    while ((tnm = titleNameRegex.exec(combinedText)) !== null) {
      const candidate = tnm[1];
      if (!/^(表示|指出|強調|呼籲|化身|親自|也|更|則|將|在|與|及|和|的)/.test(candidate)) {
        addExcludedName(candidate);
      }
    }

    const containsPersonName = (term) => {
      if (excludedNames.has(term)) return true;
      for (const person of excludedNames) {
        if (person.length >= 2 && term.includes(person)) return true;
      }
      return false;
    };

    const scores = new Map();
    const addScore = (term, pts) => {
      const clean = String(term || "").replace(/[「」『』《》〈〉（）()【】\s，。、！？：；,.!?:;"'~～]/g, "").trim();
      if (!clean || clean.length < 2 || clean.length > 12) return;
      if (/^\d+$/.test(clean)) return;
      if (KEYWORD_STOP_WORDS.has(clean) || fixedTags.has(clean)) return;
      if (containsPersonName(clean)) return;
      scores.set(clean, (scores.get(clean) || 0) + pts);
    };

    // 1. 地名標與簡短小標
    if (draft.district) addScore(draft.district, 22);
    if (draft.subTitle && String(draft.subTitle).trim().length <= 6) {
      addScore(draft.subTitle, 9);
    }

    // 2. 行政區掃描
    districts.forEach((d) => {
      if (d && combinedText.includes(d)) addScore(d, 14);
    });

    // 3. 若內文出現高雄市府機關名稱（排除高雄市政府泛稱），可計分但不加入人名
    officials.forEach((o) => {
      if (o && o.agency && o.agency !== "高雄市政府" && !o.agency.startsWith("高雄市議會") && combinedText.includes(o.agency)) {
        addScore(o.agency, 10);
      }
    });

    // 4. 引號內專有名詞（「...」「『...』」，同樣過濾人名）
    const quoteRegex = /[「『]([^」』]{2,8})[」』]/g;
    let qm;
    while ((qm = quoteRegex.exec(combinedText)) !== null) {
      addScore(qm[1], 13);
    }

    // 5. 新聞領域高頻關鍵字詞庫比對（依出現區域與次數加權）
    const countOcc = (txt, word) => {
      if (!txt || !word) return 0;
      let c = 0;
      let p = 0;
      while ((p = txt.indexOf(word, p)) !== -1) {
        c += 1;
        p += word.length;
      }
      return c;
    };
    NEWS_DOMAIN_KEYWORDS.forEach((kw) => {
      let pts = 0;
      const tCnt = countOcc(titlesText, kw);
      const lCnt = countOcc(leadText, kw);
      const oCnt = countOcc(osFullText, kw);
      if (tCnt > 0) pts += 14 + Math.min(2, tCnt - 1) * 4;
      if (lCnt > 0) pts += 11 + Math.min(2, lCnt - 1) * 3;
      if (oCnt > 0) pts += 7 + Math.min(3, oCnt - 1) * 3;
      if (pts > 0) addScore(kw, pts);
    });

    // 7. 切詞補齊：從標題與內文抽取重複出現的 2~4 字實詞片語
    const weightedSources = [
      { text: titlesText, w: 3 },
      { text: leadText, w: 2 },
      { text: osFullText, w: 1 }
    ];
    const chunkWeightedFreq = new Map();
    const stopSplitRegex = /[\s，。、！？：；「」『』（）(),.!?\n\r的了著過在是有和與及並也都就將把被讓從向對為以於因由或但而卻更最很太]+/;
    weightedSources.forEach(({ text, w }) => {
      String(text || "")
        .split(stopSplitRegex)
        .map((seg) => seg.trim())
        .filter((seg) => /^[\u4e00-\u9fff]{2,5}$/.test(seg))
        .forEach((seg) => {
          if (!KEYWORD_STOP_WORDS.has(seg)) {
            chunkWeightedFreq.set(seg, (chunkWeightedFreq.get(seg) || 0) + w);
          }
        });
    });
    for (const [chunk, wf] of chunkWeightedFreq.entries()) {
      if (wf >= 3) {
        addScore(chunk, Math.min(18, wf * 2));
      }
    }

    // 8. 排序與子字串去重（取前 10 個）
    const ranked = Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([term]) => term);

    const selected = [];
    for (const term of ranked) {
      const hasOverlap = selected.some(
        (existing) => existing.includes(term) || term.includes(existing)
      );
      if (!hasOverlap) {
        selected.push(term);
      }
      if (selected.length >= 10) break;
    }

    return selected;
  }

  const api = {
    collectDraftFields,
    runOfflineSpellCheck,
    runAiSpellCheck,
    pickBestGeminiModels,
    applyIssueFix,
    parseCustomRules,
    extractNewsKeywords
  };

  root.NewsSpellChecker = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
