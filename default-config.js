(function (root) {
  "use strict";

  const DEFAULT_NEWS_CONFIG = {
    stationHeader: "【港都新聞】新聞稿單",
    stationTag: "【港都新聞】",
    defaultReporter: "",
    reporterList: [
      "張世明",
      "蘇煥鈞",
      "李政道",
      "洪俊傑",
      "李品蓉",
      "王逸群",
      "劉瑋婷",
      "吳佩珊",
      "陳翊軒"
    ],
    signoffPrefix: "■台呼：",
    signoffTemplate: "記者 {reporter} 高雄報導",
    bulletSymbol: "■",
    districts: [
      "鳳山區",
      "三民區",
      "左營區",
      "小港區",
      "新興區",
      "楠梓區",
      "前鎮區",
      "鼓山區",
      "苓雅區",
      "前金區",
      "鹽埕區",
      "旗津區",
      "大寮區",
      "仁武區",
      "鳥松區",
      "大樹區",
      "大社區",
      "林園區",
      "岡山區",
      "橋頭區",
      "燕巢區",
      "路竹區",
      "湖內區",
      "茄萣區",
      "永安區",
      "彌陀區",
      "梓官區",
      "阿蓮區",
      "田寮區",
      "旗山區",
      "美濃區",
      "六龜區",
      "甲仙區",
      "杉林區",
      "內門區",
      "茂林區",
      "桃源區",
      "那瑪夏區"
    ],
    titleMaxChars: 20,
    subTitleMaxChars: 6,
    speechRateCharsPerSec: 4.0,
    defaultSegmentCount: 3,
    wordLineSpacing: 1.0,
    osBoxAutoResize: true,
    osBoxRows: 5,
    customTypoRules: "",
    geminiApiKey: "",
    ytChannelPromo: [
      "一起來關心高雄最新消息喔",
      "快來訂閱高雄都會台YT按小鈴鐺!",
      "https://www.youtube.com/channel/UC3EXlNYqWlli5IjgWHMbQRA",
      "",
      "更多精彩的新聞請見：",
      "中嘉新聞網(高雄)",
      "https://news.homeplus.net.tw/localnews/13",
      "",
      "高雄都會台ch4-FB",
      "https://www.facebook.com/ch4TKTV",
      "",
      "或是晚間6點敬請鎖定高雄都會台第4頻道~",
      "DISCLAIMER: This is NOT a sponsored video! Some of the links are affiliated."
    ].join("\n"),
    ytFixedHashtags: ["港都新聞", "高雄都會台"],
    ytIncludeDateTag: false
  };

  root.DEFAULT_NEWS_CONFIG = DEFAULT_NEWS_CONFIG;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = DEFAULT_NEWS_CONFIG;
  }
})(typeof window !== "undefined" ? window : globalThis);
