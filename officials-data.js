(function (root) {
  "use strict";

  const DEFAULT_KCG_OFFICIALS = [
    // 市府高層
    { id: "kcg-01", category: "市府高層", agency: "高雄市政府", title: "高雄市長", name: "陳其邁", keywords: "市長 邁邁 高市府", note: "現任市長" },
    { id: "kcg-02", category: "市府高層", agency: "高雄市政府", title: "高雄市副市長", name: "林欽榮", keywords: "副市長 工務 都發 工程", note: "副市長" },
    { id: "kcg-03", category: "市府高層", agency: "高雄市政府", title: "高雄市副市長", name: "羅達生", keywords: "副市長 經發 智慧城市", note: "副市長" },
    { id: "kcg-04", category: "市府高層", agency: "高雄市政府", title: "高雄市副市長", name: "李懷仁", keywords: "副市長 數位 行政", note: "副市長" },
    { id: "kcg-05", category: "市府高層", agency: "高雄市政府", title: "高市府秘書長", name: "王啟川", keywords: "秘書長 王啓川", note: "秘書長" },
    { id: "kcg-06", category: "市府高層", agency: "高雄市政府", title: "高市府副秘書長", name: "王宏榮", keywords: "副秘書長", note: "副秘書長" },
    { id: "kcg-07", category: "市府高層", agency: "高雄市政府", title: "高市府副秘書長", name: "張家興", keywords: "副秘書長", note: "副秘書長" },

    // 一級局處首長
    { id: "kcg-08", category: "局處首長", agency: "民政局", title: "高市府民政局長", name: "閻青智", keywords: "民政 區公所 戶政 宗教", note: "局長" },
    { id: "kcg-09", category: "局處首長", agency: "財政局", title: "高市府財政局長", name: "李瓊慧", keywords: "財政 稅捐 市庫", note: "局長" },
    { id: "kcg-10", category: "局處首長", agency: "教育局", title: "高市府教育局長", name: "吳立森", keywords: "教育 學校 國中小 學生", note: "局長" },
    { id: "kcg-11", category: "局處首長", agency: "經濟發展局", title: "高市府經發局長", name: "廖泰翔", keywords: "經發 經濟 招商 商圈 夜市", note: "局長" },
    { id: "kcg-12", category: "局處首長", agency: "工務局", title: "高市府工務局長", name: "楊欽富", keywords: "工務 道工 公園 建築 養工", note: "局長" },
    { id: "kcg-13", category: "局處首長", agency: "水利局", title: "高市府水利局代理局長", name: "蔡易勳", keywords: "水利 治水 滯洪池 排水 污水 蔡易勲", note: "代理局長" },
    { id: "kcg-14", category: "局處首長", agency: "農業局", title: "高市府農業局長", name: "姚志旺", keywords: "農業 農產 農會 果菜", note: "局長" },
    { id: "kcg-15", category: "局處首長", agency: "海洋局", title: "高市府海洋局代理局長", name: "石慶豐", keywords: "海洋 漁業 漁港 遊艇", note: "代理局長" },
    { id: "kcg-16", category: "局處首長", agency: "觀光局", title: "高市府觀光局長", name: "高閔琳", keywords: "觀光 旅遊 旅宿 景點 燈會", note: "局長" },
    { id: "kcg-17", category: "局處首長", agency: "勞工局", title: "高市府勞工局長", name: "江健興", keywords: "勞工 勞資 就業 工會 職災", note: "局長" },
    { id: "kcg-18", category: "局處首長", agency: "環境保護局", title: "高市府環保局代理局長", name: "張瑞琿", keywords: "環保 空污 垃圾 清潔隊 資源回收", note: "代理局長" },
    { id: "kcg-19", category: "局處首長", agency: "社會局", title: "高市府社會局長", name: "蔡宛芬", keywords: "社會 社福 長照 托育 弱勢", note: "局長" },
    { id: "kcg-20", category: "局處首長", agency: "衛生局", title: "高市府衛生局長", name: "黃志中", keywords: "衛生 醫療 防疫 登革熱 食安", note: "局長" },
    { id: "kcg-21", category: "局處首長", agency: "文化局", title: "高市府文化局代理局長", name: "王文翠", keywords: "文化 藝文 古蹟 圖書館 駁二", note: "代理局長" },
    { id: "kcg-22", category: "局處首長", agency: "交通局", title: "高市府交通局代理局長", name: "張淑娟", keywords: "交通 標線 停車 紅線 公車 號誌", note: "代理局長" },
    { id: "kcg-23", category: "局處首長", agency: "捷運工程局", title: "高市府捷運工程局長", name: "吳嘉昌", keywords: "捷運 輕軌 黃線 紅線 小港林園線", note: "局長" },
    { id: "kcg-24", category: "局處首長", agency: "消防局", title: "高市府消防局長", name: "王志平", keywords: "消防 救災 火警 救護", note: "局長" },
    { id: "kcg-25", category: "局處首長", agency: "警察局", title: "高市府警察局長", name: "趙瑞華", keywords: "警察 治安 刑大 交通大隊 分局", note: "局長" },
    { id: "kcg-26", category: "局處首長", agency: "新聞局", title: "高市府新聞局長", name: "項賓和", keywords: "新聞 發言人 媒體 市政宣傳", note: "局長" },
    { id: "kcg-27", category: "局處首長", agency: "青年局", title: "高市府青年局長", name: "林楷軒", keywords: "青年 青創 創業", note: "局長" },
    { id: "kcg-28", category: "局處首長", agency: "運動發展局", title: "高市府運發局長", name: "侯尊堯", keywords: "運發 運動 體育 運動中心 世運", note: "局長" },
    { id: "kcg-29", category: "局處首長", agency: "毒品防制局", title: "高市府毒防局長", name: "陳盈秀", keywords: "毒防 毒品防制 反毒", note: "局長" },
    { id: "kcg-30", category: "局處首長", agency: "法制局", title: "高市府法制局長", name: "王世芳", keywords: "法制 訴願 法律", note: "局長" },
    { id: "kcg-31", category: "局處首長", agency: "都市發展局", title: "高市府都發局長", name: "吳文彥", keywords: "都發 都市計畫 都更 亞灣", note: "局長" },
    { id: "kcg-32", category: "局處首長", agency: "地政局", title: "高市府地政局長", name: "陳冠福", keywords: "地政 重劃 土地 區段徵收", note: "局長" },
    { id: "kcg-33", category: "局處首長", agency: "行政暨國際處", title: "高市府行國處長", name: "張硯卿", keywords: "行國 行政暨國際處 國際 消保", note: "處長" },
    { id: "kcg-34", category: "局處首長", agency: "人事處", title: "高市府人事處長", name: "康人方", keywords: "人事 公務員", note: "處長" },
    { id: "kcg-35", category: "局處首長", agency: "主計處", title: "高市府主計處長", name: "林順裕", keywords: "主計 預算 總預算", note: "處長" },
    { id: "kcg-36", category: "局處首長", agency: "政風處", title: "高市府政風處長", name: "歐建志", keywords: "政風 廉政", note: "處長" },

    // 委員會與其他機關人員
    { id: "kcg-37", category: "委員會與其他", agency: "研究發展考核委員會", title: "高市府研考會主委", name: "陳博洲", keywords: "研考 1999 民調", note: "主委" },
    { id: "kcg-38", category: "委員會與其他", agency: "客家事務委員會", title: "高市府客委會主委", name: "楊瑞霞", keywords: "客委 客家 美濃", note: "主委" },
    { id: "kcg-39", category: "委員會與其他", agency: "原住民事務委員會", title: "高市府原民會主委", name: "洪羽珊", keywords: "原民 原住民 阿布斯 那瑪夏 桃源 茂林", note: "主委" },
    { id: "kcg-41", category: "委員會與其他", agency: "高雄市立空中大學", title: "高雄市立空中大學校長", name: "陳月端", keywords: "空大 空中大學 校長", note: "校長" },
    { id: "kcg-40", category: "機關人員", agency: "行政暨國際處消保室", title: "高市府行政暨國際處主任消保官", name: "殷茂乾", keywords: "消保官 消保 消費糾紛", note: "主任消保官" },

    // 高雄市議會 第4屆議員（含議長、副議長與第1~15選區現任議員）
    { id: "kcc-01", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議會議長", name: "康裕成", keywords: "議長 議員 三民區 民進黨", note: "議長 · 第7選區" },
    { id: "kcc-02", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議會副議長", name: "曾俊傑", keywords: "副議長 議員 三民區 無黨籍", note: "副議長 · 第7選區" },
    // 第1選區：旗山 美濃 內門 杉林 甲仙 六龜 桃源 那瑪夏 茂林
    { id: "kcc-03", category: "市議員", agency: "高雄市議會（第1選區）", title: "高雄市議員", name: "林富寶", keywords: "議員 旗山 美濃 內門 杉林 甲仙 六龜 桃源 那瑪夏 茂林 民進黨", note: "第1選區" },
    { id: "kcc-04", category: "市議員", agency: "高雄市議會（第1選區）", title: "高雄市議員", name: "林義迪", keywords: "議員 旗山 美濃 內門 杉林 甲仙 六龜 國民黨", note: "第1選區" },
    { id: "kcc-05", category: "市議員", agency: "高雄市議會（第1選區）", title: "高雄市議員", name: "朱信強", keywords: "議員 旗山 美濃 內門 杉林 甲仙 六龜 無盟", note: "第1選區" },
    // 第2選區：茄萣 湖內 路竹 阿蓮 田寮
    { id: "kcc-06", category: "市議員", agency: "高雄市議會（第2選區）", title: "高雄市議員", name: "李亞築", keywords: "議員 茄萣 湖內 路竹 阿蓮 田寮 國民黨", note: "第2選區" },
    { id: "kcc-07", category: "市議員", agency: "高雄市議會（第2選區）", title: "高雄市議員", name: "黃明太", keywords: "議員 茄萣 湖內 路竹 阿蓮 田寮 民進黨", note: "第2選區" },
    { id: "kcc-08", category: "市議員", agency: "高雄市議會（第2選區）", title: "高雄市議員", name: "陳明澤", keywords: "議員 茄萣 湖內 路竹 阿蓮 田寮 民進黨", note: "第2選區" },
    // 第3選區：岡山 橋頭 燕巢 永安 彌陀 梓官
    { id: "kcc-09", category: "市議員", agency: "高雄市議會（第3選區）", title: "高雄市議員", name: "宋立彬", keywords: "議員 岡山 橋頭 燕巢 永安 彌陀 梓官 國民黨", note: "第3選區" },
    { id: "kcc-10", category: "市議員", agency: "高雄市議會（第3選區）", title: "高雄市議員", name: "黃秋媖", keywords: "議員 岡山 橋頭 燕巢 永安 彌陀 梓官 民進黨", note: "第3選區" },
    { id: "kcc-11", category: "市議員", agency: "高雄市議會（第3選區）", title: "高雄市議員", name: "林志誠", keywords: "議員 岡山 橋頭 燕巢 永安 彌陀 梓官 民進黨", note: "第3選區" },
    { id: "kcc-12", category: "市議員", agency: "高雄市議會（第3選區）", title: "高雄市議員", name: "方信淵", keywords: "議員 岡山 橋頭 燕巢 永安 彌陀 梓官 國民黨", note: "第3選區" },
    { id: "kcc-13", category: "市議員", agency: "高雄市議會（第3選區）", title: "高雄市議員", name: "陸淑美", keywords: "議員 岡山 橋頭 燕巢 永安 彌陀 梓官 國民黨", note: "第3選區" },
    // 第4選區：楠梓 左營
    { id: "kcc-14", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "白喬茵", keywords: "議員 左營 楠梓 國民黨", note: "第4選區" },
    { id: "kcc-15", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "陳善慧", keywords: "議員 左營 楠梓 無黨籍", note: "第4選區" },
    { id: "kcc-16", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "陳麗珍", keywords: "議員 左營 楠梓 國民黨", note: "第4選區" },
    { id: "kcc-17", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "黃文志", keywords: "議員 左營 楠梓 民進黨", note: "第4選區" },
    { id: "kcc-18", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "李眉蓁", keywords: "議員 左營 楠梓 國民黨", note: "第4選區" },
    { id: "kcc-19", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "李雅芬", keywords: "議員 左營 楠梓 國民黨", note: "第4選區" },
    { id: "kcc-20", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "李雅慧", keywords: "議員 左營 楠梓 民進黨", note: "第4選區" },
    { id: "kcc-21", category: "市議員", agency: "高雄市議會（第4選區）", title: "高雄市議員", name: "陳玫娟", keywords: "議員 左營 楠梓 國民黨", note: "第4選區" },
    // 第5選區：大社 仁武 鳥松 大樹
    { id: "kcc-22", category: "市議員", agency: "高雄市議會（第5選區）", title: "高雄市議員", name: "江瑞鴻", keywords: "議員 仁武 鳥松 大社 大樹 民進黨", note: "第5選區" },
    { id: "kcc-23", category: "市議員", agency: "高雄市議會（第5選區）", title: "高雄市議員", name: "吳利成", keywords: "議員 仁武 鳥松 大社 大樹 國民黨", note: "第5選區" },
    { id: "kcc-24", category: "市議員", agency: "高雄市議會（第5選區）", title: "高雄市議員", name: "張勝富", keywords: "議員 仁武 鳥松 大社 大樹 民進黨", note: "第5選區" },
    { id: "kcc-25", category: "市議員", agency: "高雄市議會（第5選區）", title: "高雄市議員", name: "邱俊憲", keywords: "議員 仁武 鳥松 大社 大樹 民進黨", note: "第5選區" },
    { id: "kcc-26", category: "市議員", agency: "高雄市議會（第5選區）", title: "高雄市議員", name: "黃飛鳳", keywords: "議員 仁武 鳥松 大社 大樹 民進黨", note: "第5選區" },
    // 第6選區：鼓山 鹽埕 旗津
    { id: "kcc-27", category: "市議員", agency: "高雄市議會（第6選區）", title: "高雄市議員", name: "李喬如", keywords: "議員 鼓山 鹽埕 旗津 民進黨", note: "第6選區" },
    { id: "kcc-28", category: "市議員", agency: "高雄市議會（第6選區）", title: "高雄市議員", name: "陳美雅", keywords: "議員 鼓山 鹽埕 旗津 國民黨", note: "第6選區" },
    { id: "kcc-29", category: "市議員", agency: "高雄市議會（第6選區）", title: "高雄市議員", name: "簡煥宗", keywords: "議員 鼓山 鹽埕 旗津 民進黨", note: "第6選區" },
    { id: "kcc-30", category: "市議員", agency: "高雄市議會（第6選區）", title: "高雄市議員", name: "蔡金晏", keywords: "議員 鼓山 鹽埕 旗津 國民黨", note: "第6選區" },
    // 第7選區：三民
    { id: "kcc-31", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議員", name: "黃柏霖", keywords: "議員 三民區 國民黨", note: "第7選區" },
    { id: "kcc-32", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議員", name: "黃香菽", keywords: "議員 三民區 國民黨", note: "第7選區" },
    { id: "kcc-33", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議員", name: "鄭孟洳", keywords: "議員 三民區 民進黨", note: "第7選區" },
    { id: "kcc-34", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議員", name: "何權峰", keywords: "議員 三民區 民進黨", note: "第7選區" },
    { id: "kcc-35", category: "市議員", agency: "高雄市議會（第7選區）", title: "高雄市議員", name: "張博洋", keywords: "議員 三民區 無黨籍", note: "第7選區" },
    // 第8選區：前金 新興 苓雅
    { id: "kcc-36", category: "市議員", agency: "高雄市議會（第8選區）", title: "高雄市議員", name: "郭建盟", keywords: "議員 前金 新興 苓雅 民進黨", note: "第8選區" },
    { id: "kcc-37", category: "市議員", agency: "高雄市議會（第8選區）", title: "高雄市議員", name: "黃文益", keywords: "議員 前金 新興 苓雅 民進黨", note: "第8選區" },
    { id: "kcc-38", category: "市議員", agency: "高雄市議會（第8選區）", title: "高雄市議員", name: "湯詠瑜", keywords: "議員 前金 新興 苓雅 民進黨", note: "第8選區" },
    { id: "kcc-39", category: "市議員", agency: "高雄市議會（第8選區）", title: "高雄市議員", name: "許采蓁", keywords: "議員 前金 新興 苓雅 國民黨", note: "第8選區" },
    // 第9選區：鳳山
    { id: "kcc-40", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "鍾易仲", keywords: "議員 鳳山區 國民黨", note: "第9選區" },
    { id: "kcc-41", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "李雅靜", keywords: "議員 鳳山區 國民黨", note: "第9選區" },
    { id: "kcc-42", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "劉德林", keywords: "議員 鳳山區 國民黨", note: "第9選區" },
    { id: "kcc-43", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "陳慧文", keywords: "議員 鳳山區 民進黨", note: "第9選區" },
    { id: "kcc-44", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "林智鴻", keywords: "議員 鳳山區 民進黨", note: "第9選區" },
    { id: "kcc-45", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "張漢忠", keywords: "議員 鳳山區 民進黨", note: "第9選區" },
    { id: "kcc-46", category: "市議員", agency: "高雄市議會（第9選區）", title: "高雄市議員", name: "鄭安秝", keywords: "議員 鳳山區 國民黨", note: "第9選區" },
    // 第10選區：前鎮 小港
    { id: "kcc-47", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "鄭光峰", keywords: "議員 前鎮 小港 民進黨", note: "第10選區" },
    { id: "kcc-48", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "陳麗娜", keywords: "議員 前鎮 小港 國民黨", note: "第10選區" },
    { id: "kcc-49", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "曾麗燕", keywords: "議員 前鎮 小港 國民黨", note: "第10選區" },
    { id: "kcc-50", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "蔡武宏", keywords: "議員 前鎮 小港 國民黨", note: "第10選區" },
    { id: "kcc-51", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "李順進", keywords: "議員 前鎮 小港 無盟", note: "第10選區" },
    { id: "kcc-52", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "吳銘賜", keywords: "議員 前鎮 小港 台聯", note: "第10選區" },
    { id: "kcc-53", category: "市議員", agency: "高雄市議會（第10選區）", title: "高雄市議員", name: "黃彥毓", keywords: "議員 前鎮 小港 民進黨", note: "第10選區" },
    // 第11選區：大寮 林園
    { id: "kcc-54", category: "市議員", agency: "高雄市議會（第11選區）", title: "高雄市議員", name: "李雨庭", keywords: "議員 大寮 林園 民進黨", note: "第11選區" },
    { id: "kcc-55", category: "市議員", agency: "高雄市議會（第11選區）", title: "高雄市議員", name: "邱于軒", keywords: "議員 大寮 林園 國民黨", note: "第11選區" },
    { id: "kcc-56", category: "市議員", agency: "高雄市議會（第11選區）", title: "高雄市議員", name: "王耀裕", keywords: "議員 大寮 林園 國民黨", note: "第11選區" },
    { id: "kcc-57", category: "市議員", agency: "高雄市議會（第11選區）", title: "高雄市議員", name: "黃天煌", keywords: "議員 大寮 林園 國民黨", note: "第11選區" },
    // 第12~15選區：原住民選區
    { id: "kcc-58", category: "市議員", agency: "高雄市議會（第12選區）", title: "高雄市議員", name: "王義雄", keywords: "議員 平地原住民 國民黨", note: "第12選區" },
    { id: "kcc-59", category: "市議員", agency: "高雄市議會（第13選區）", title: "高雄市議員", name: "陳幸富", keywords: "議員 山地原住民 無黨籍", note: "第13選區" },
    { id: "kcc-60", category: "市議員", agency: "高雄市議會（第14選區）", title: "高雄市議員", name: "高忠德", keywords: "議員 山地原住民 無黨籍", note: "第14選區" },
    { id: "kcc-61", category: "市議員", agency: "高雄市議會（第15選區）", title: "高雄市議員", name: "范織欽", keywords: "議員 山地原住民 無黨籍", note: "第15選區" },

    // 里長（內建常見里長與範例範本，管理員可登入後持續新增或匯入完整各區里長）
    { id: "vil-01", category: "里長", agency: "小港區店鎮里", title: "高雄市小港區店鎮里長", name: "楊文良", keywords: "里長 小港 店鎮里 沿海路", note: "小港區" },
    { id: "vil-02", category: "里長", agency: "三民區鼎泰里", title: "高雄市三民區鼎泰里長", name: "張吉雄", keywords: "里長 三民 鼎泰里", note: "三民區" },
    { id: "vil-03", category: "里長", agency: "鳳山區忠孝里", title: "高雄市鳳山區忠孝里長", name: "蔡美雪", keywords: "里長 鳳山 忠孝里", note: "鳳山區" },
    { id: "vil-04", category: "里長", agency: "左營區福山里", title: "高雄市左營區福山里長", name: "葉德龍", keywords: "里長 左營 福山里 巨蛋", note: "左營區" },
    { id: "vil-05", category: "里長", agency: "楠梓區清豐里", title: "高雄市楠梓區清豐里長", name: "方世賢", keywords: "里長 楠梓 清豐里", note: "楠梓區" },
    { id: "vil-06", category: "里長", agency: "前鎮區明正里", title: "高雄市前鎮區明正里長", name: "王保安", keywords: "里長 前鎮 明正里", note: "前鎮區" },
    { id: "vil-07", category: "里長", agency: "鼓山區龍水里", title: "高雄市鼓山區龍水里長", name: "初學霖", keywords: "里長 鼓山 龍水里 美術館", note: "鼓山區" },
    { id: "vil-08", category: "里長", agency: "苓雅區林榮里", title: "高雄市苓雅區林榮里長", name: "王文祿", keywords: "里長 苓雅 林榮里", note: "苓雅區" },
    { id: "vil-09", category: "里長", agency: "新興區中東里", title: "高雄市新興區中東里長", name: "林明雄", keywords: "里長 新興 中東里", note: "新興區" },
    { id: "vil-10", category: "里長", agency: "大寮區拷潭里", title: "高雄市大寮區拷潭里長", name: "簡", keywords: "里長 大寮 拷潭 菱角", note: "大寮區（管理員可補全名）" }
  ];

  root.DEFAULT_KCG_OFFICIALS = DEFAULT_KCG_OFFICIALS;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = DEFAULT_KCG_OFFICIALS;
  }
})(typeof window !== "undefined" ? window : globalThis);
