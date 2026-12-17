/**
 * SMDL 神秘猫源 Rex 版（ForwardWidget 模块）
 *
 * 数据来自 SMDL（Darklessing/catvod）上游站点中可转换的影视站：
 *   - 爱看 ikanbot [影视]：网页列表/搜索/详情，详情接口返回直链分集
 *   - 金牌 jinpai [影视]：匿名签名 API（sign = SHA1(MD5(参数+key+t))），
 *     本文件内含纯 JS 的 MD5/SHA1 实现，不依赖宿主 crypto
 *   - CMS 采集接口：SMDL 本身的 cms.list 是用户自填、默认为空，
 *     这里按 SMDL 内置 CMS 工厂的协议（ac=videolist/list/detail）实现，
 *     默认填一个示例采集站，可在全局参数里换成自己的接口地址
 *
 * v1.1.0 新增（同样拆自 SMDL index.js 对应站点）：
 *   - 热播 rebo [影视]：v.rbotv.cn 签名表单 API（sign=MD5(secret+timestamp)），
 *     列表/搜索/详情，播放经线路解析接口。未真机验证。
 *   - 懂片帝 dongpiandi [影视]：dongpiandi.ai HMAC-SHA256 签名 API，
 *     列表/搜索/详情，播放经 resolve 票据或 m3u8 直链。未真机验证。
 *   - 豆瓣推荐 douban [推荐]：豆瓣公开榜单/搜索接口（实测返回），
 *     只有榜单信息、没有播放地址，详情页会说明。
 *
 * v1.2.0 新增网盘站：
 *   - 木偶 muou / 玩偶 wogg [网盘]：站点列表/搜索/详情，详情提取
 *     网盘分享链接，模块内夸克/百度/115 驱动列文件、转存、取直链。
 *     需要在全局参数填对应网盘 Cookie，未真机验证。
 *
 * v1.3.3 详情页资源：Rex/Forward 详情页按 TMDB 上下文聚合各模块
 *   loadResource（params 带 title/seriesName/tmdbId/type/season/episode），
 *   之前只处理自家 smdl:// 播放 link，详情页聚合时返回空，所以播放资源
 *   里没有木偶/玩偶/TG。现在按片名并行搜这三站，网盘链接经驱动解析
 *   成直链返回；没填 Cookie/站点被拦时抛可读原因，不再静默。
 *
 * SMDL 其余站点未包含：瓜子/橘枳/皮库/小鹿/小鸡/咕噜等是加密 App
 * 协议（RSA/ECDH/AES/protobuf 会话），纯 JS 复刻成本高且未验证；
 * Bili 播放是 DASH 音视频分离需本地代理合并；直播需本地代理转封装；
 * UC/阿里/123 等网盘链接暂只提示不支持。
 *
 * 仅供个人实测学习，请勿公开分发或商用。
 */

WidgetMetadata = {
  id: "catvod.smdl.rex",
  title: "SMDL 神秘猫源",
  description: "SMDL Rex 版：爱看 / 金牌 / 热播 / 懂片帝 / 豆瓣推荐 / CMS 采集 / 木偶 / 玩偶（网盘），点进模块可设置全局参数和网盘 Cookie。仅供个人实测。",
  author: "Darklessing (SMDL) / Rex 转换",
  site: "https://github.com/Darklessing/catvod",
  version: "1.3.3",
  requiredVersion: "0.0.1",
  detailCacheDuration: 60,
  globalParams: [
    {
      name: "qualityLabel",
      title: "清晰度标签",
      type: "input",
      description: "留空自动选线路；填了会优先选名称含此标签的线路/清晰度，如 4K、1080P、HD（对 CMS 线路名和金牌清晰度生效）",
      value: "",
      placeholders: [
        { title: "自动", value: "" },
        { title: "4K", value: "4K" },
        { title: "1080P", value: "1080P" },
        { title: "HD", value: "HD" },
      ],
    },
    {
      name: "manualDomain",
      title: "手动域名（爱看）",
      type: "input",
      description: "留空自动使用 www1.ikanbot.com；爱看域名被墙时填备用域名，如 https://www.ikanbot.com",
      value: "",
      placeholders: [
        { title: "自动获取", value: "" },
        { title: "www.ikanbot.com", value: "https://www.ikanbot.com" },
      ],
    },
    {
      name: "customCmsApi",
      title: "自定义 CMS 接口",
      type: "input",
      description: "留空用内置示例采集站；填自己的苹果 CMS 采集接口地址，如 https://example.com/api.php/provide/vod/",
      value: "",
      placeholders: [
        { title: "内置示例采集站", value: "" },
        { title: "百度资源示例", value: "https://api.apibdzy.com/api.php/provide/vod/" },
      ],
    },
    {
      name: "defaultSite",
      title: "默认站点",
      type: "enumeration",
      description: "「默认站点」列表模块和关闭聚合搜索时使用的站点",
      value: "ikanbot",
      enumOptions: [
        { title: "爱看 [影视]", value: "ikanbot" },
        { title: "金牌 [影视]", value: "jinpai" },
        { title: "热播 [影视]", value: "rebo" },
        { title: "懂片帝 [影视]", value: "dongpiandi" },
        { title: "豆瓣推荐", value: "douban" },
        { title: "CMS 采集", value: "cms" },
        { title: "木偶 [网盘]", value: "muou" },
        { title: "玩偶 [网盘]", value: "wogg" },
        { title: "TG搜 [网盘]", value: "tgsou" },
        { title: "TG频道 [网盘]", value: "tgchannel" },
      ],
    },
    {
      name: "aggregateSearch",
      title: "是否启用聚合搜索",
      type: "enumeration",
      description: "启用时搜索同时查爱看、金牌、热播、懂片帝、豆瓣、CMS、木偶、玩偶、TG搜并合并结果；关闭时只查默认站点",
      value: "enable",
      enumOptions: [
        { title: "启用", value: "enable" },
        { title: "关闭", value: "disable" },
      ],
    },
    {
      name: "prefetchCount",
      title: "详情页预取播放数量",
      type: "enumeration",
      description: "金牌详情页预先解析前几集播放地址（其余集点播时再解析）；爱看/CMS 是直链不受影响",
      value: "3",
      enumOptions: [
        { title: "不预取", value: "0" },
        { title: "1 个", value: "1" },
        { title: "3 个", value: "3" },
        { title: "5 个", value: "5" },
        { title: "10 个", value: "10" },
      ],
    },
    {
      name: "quarkCookie",
      title: "夸克 Cookie",
      type: "input",
      description: "木偶/玩偶播夸克链接要用。浏览器登录 pan.quark.cn 后复制整段 Cookie（要含 __puus）粘进来；不填则夸克分集列不出来",
      value: "",
      placeholders: [{ title: "未填写", value: "" }],
    },
    {
      name: "baiduCookie",
      title: "百度 Cookie",
      type: "input",
      description: "木偶/玩偶播百度链接要用。浏览器登录 pan.baidu.com 后复制整段 Cookie（要含 BDUSS）粘进来；不填则百度分集列不出来",
      value: "",
      placeholders: [{ title: "未填写", value: "" }],
    },
    {
      name: "pan115Cookie",
      title: "115 Cookie",
      type: "input",
      description: "木偶/玩偶播 115 链接要用。浏览器登录 115.com 后复制整段 Cookie（要含 UID/CID/SEID）粘进来；不填则 115 分集列不出来",
      value: "",
      placeholders: [{ title: "未填写", value: "" }],
    },
    {
      name: "tgChannels",
      title: "TG 频道",
      type: "input",
      description: "填你自己的 TG 频道用户名（t.me/ 后面那串，如 Quark_Movies），多个用逗号或空格分开，最多取前 10 个；也可直接粘 https://t.me/频道名 或 @频道名。留空用预置频道。填了之后：TG频道入口选「我的频道」会合并拉这些频道的最新资源，TG搜和聚合搜索也优先搜这些频道",
      value: "",
      placeholders: [
        { title: "预置频道", value: "" },
        { title: "示例：两个频道", value: "Quark_Movies,NewQuark" },
        { title: "示例：粘链接", value: "https://t.me/Quark_Movies" },
      ],
    },
  ],
  modules: [
    {
      id: "loadDefaultList",
      title: "默认站点",
      description: "按全局参数「默认站点」拉列表",
      functionName: "loadDefaultList",
      cacheDuration: 1800,
      params: [{ name: "page", title: "页码", type: "page" }],
    },
    {
      id: "loadIkanbotList",
      title: "爱看 [影视]",
      description: "爱看机器人热门列表",
      functionName: "loadIkanbotList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "movie",
          enumOptions: [
            { title: "电影", value: "movie" },
            { title: "剧集", value: "tv" },
            { title: "短剧", value: "short" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadJinpaiList",
      title: "金牌 [影视]",
      description: "金牌影视（签名 API，未在真机验证）",
      functionName: "loadJinpaiList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "home",
          enumOptions: [
            { title: "首页推荐", value: "home" },
            { title: "分类 1", value: "1" },
            { title: "分类 2", value: "2" },
            { title: "分类 3", value: "3" },
            { title: "分类 4", value: "4" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadCmsList",
      title: "CMS 采集",
      description: "苹果 CMS 采集接口最新列表，接口地址在全局参数里改",
      functionName: "loadCmsList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "",
          enumOptions: [
            { title: "全部最新", value: "" },
            { title: "电影", value: "1" },
            { title: "电视剧", value: "2" },
            { title: "综艺", value: "3" },
            { title: "动漫", value: "4" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadReboList",
      title: "热播 [影视]",
      description: "热播推荐列表（签名 API，未在真机验证）",
      functionName: "loadReboList",
      cacheDuration: 1800,
      params: [{ name: "page", title: "页码", type: "page" }],
    },
    {
      id: "loadDongpiandiList",
      title: "懂片帝 [影视]",
      description: "懂片帝目录（HMAC 签名 API，未在真机验证）",
      functionName: "loadDongpiandiList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "",
          enumOptions: [
            { title: "全部", value: "" },
            { title: "电影", value: "movie" },
            { title: "剧集", value: "series" },
            { title: "短剧", value: "short_drama" },
            { title: "动漫", value: "anime" },
            { title: "综艺", value: "variety" },
            { title: "纪录片", value: "documentary" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadDoubanList",
      title: "豆瓣推荐",
      description: "豆瓣热门榜单（只有信息，无播放地址）",
      functionName: "loadDoubanList",
      cacheDuration: 3600,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "movie",
          enumOptions: [
            { title: "热门电影", value: "movie" },
            { title: "热门剧集", value: "tv" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadMuouList",
      title: "木偶 [网盘]",
      description: "木偶网盘站列表，播放需在全局参数填网盘 Cookie（未真机验证）",
      functionName: "loadMuouList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "1",
          enumOptions: [
            { title: "电影", value: "1" },
            { title: "电视剧", value: "2" },
            { title: "综艺", value: "3" },
            { title: "动漫", value: "4" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadWoggList",
      title: "玩偶 [网盘]",
      description: "玩偶网盘站列表，播放需在全局参数填网盘 Cookie（未真机验证）",
      functionName: "loadWoggList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "1",
          enumOptions: [
            { title: "电影", value: "1" },
            { title: "电视剧", value: "2" },
            { title: "综艺", value: "3" },
            { title: "动漫", value: "4" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadTgsouList",
      title: "TG搜 [网盘]",
      description: "TG 频道聚合搜索网盘资源，播放需在全局参数填网盘 Cookie（未真机验证）",
      functionName: "loadTgsouList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "分类",
          type: "enumeration",
          value: "电影",
          enumOptions: [
            { title: "电影", value: "电影" },
            { title: "电视剧", value: "电视剧" },
            { title: "动漫", value: "动漫" },
            { title: "综艺", value: "综艺" },
            { title: "4K", value: "4K" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadTgChannelList",
      title: "TG频道 [网盘]",
      description: "TG 公开频道最新网盘资源；选「我的频道」用全局参数「TG 频道」里填的频道（没填则用 Quark_Movies），播放需填网盘 Cookie（未真机验证）",
      functionName: "loadTgChannelList",
      cacheDuration: 1800,
      params: [
        {
          name: "category",
          title: "频道",
          type: "enumeration",
          value: "__custom__",
          enumOptions: [
            { title: "我的频道（参数里填的）", value: "__custom__" },
            { title: "Quark_Movies", value: "Quark_Movies" },
            { title: "NewQuark", value: "NewQuark" },
            { title: "alyp_1", value: "alyp_1" },
            { title: "dianyingshare", value: "dianyingshare" },
            { title: "leoziyuan", value: "leoziyuan" },
            { title: "PanjClub", value: "PanjClub" },
            { title: "yunpanqk", value: "yunpanqk" },
            { title: "alyp_4K_Movies", value: "alyp_4K_Movies" },
            { title: "alyp_TV", value: "alyp_TV" },
            { title: "alyp_Animation", value: "alyp_Animation" },
          ],
        },
        { name: "page", title: "页码", type: "page" },
      ],
    },
    {
      id: "loadResource",
      title: "加载资源",
      functionName: "loadResource",
      type: "stream",
      cacheDuration: 0,
      params: [],
    },
  ],
  search: {
    title: "SMDL 搜索",
    functionName: "search",
    params: [
      {
        name: "keyword",
        title: "搜索关键词",
        type: "input",
        description: "输入片名搜索",
        placeholders: [
          { title: "流浪地球", value: "流浪地球" },
          { title: "庆余年", value: "庆余年" },
        ],
      },
    ],
  },
};

/* ---------------- 通用工具 ---------------- */

var SMDL_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.61 Safari/537.36";
var SMDL_SETTINGS_KEY = "smdl-rex-settings";
var SMDL_DEFAULT_CMS_API = "https://api.apibdzy.com/api.php/provide/vod/";

function smdlStr(v) {
  return v == null ? "" : String(v);
}

function smdlParseData(response) {
  var data = response ? response.data : null;
  if (typeof data === "string") {
    var text = data.trim();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (e) {
      return data;
    }
  }
  return data;
}

function smdlStripTags(html) {
  return smdlStr(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function smdlNormalizeBase(url, fallback) {
  var u = smdlStr(url).trim();
  if (!u) return fallback;
  if (!/^https?:\/\//i.test(u)) u = "https://" + u;
  return u.replace(/\/+$/, "");
}

/* 全局参数：handler 的 params 里带 globalParams，存一份到 storage，
   因为 loadDetail 只拿到 link 字符串，拿不到全局参数。 */
function smdlSaveSettings(params) {
  if (!params || typeof params !== "object") return;
  var keys = ["qualityLabel", "manualDomain", "customCmsApi", "defaultSite", "aggregateSearch", "prefetchCount", "quarkCookie", "baiduCookie", "pan115Cookie", "tgChannels"];
  var picked = {};
  var has = false;
  for (var i = 0; i < keys.length; i++) {
    if (params[keys[i]] != null) {
      picked[keys[i]] = smdlStr(params[keys[i]]);
      has = true;
    }
  }
  if (!has) return;
  try {
    if (typeof Widget !== "undefined" && Widget.storage && typeof Widget.storage.set === "function") {
      Widget.storage.set(SMDL_SETTINGS_KEY, JSON.stringify(picked));
    }
  } catch (e) {}
}

function smdlSettings(params) {
  var s = {
    qualityLabel: "",
    manualDomain: "",
    customCmsApi: "",
    defaultSite: "ikanbot",
    aggregateSearch: "enable",
    prefetchCount: "3",
    quarkCookie: "",
    baiduCookie: "",
    pan115Cookie: "",
    tgChannels: "",
  };
  try {
    if (typeof Widget !== "undefined" && Widget.storage && typeof Widget.storage.get === "function") {
      var raw = Widget.storage.get(SMDL_SETTINGS_KEY);
      if (raw) {
        var saved = typeof raw === "string" ? JSON.parse(raw) : raw;
        for (var k in saved) s[k] = smdlStr(saved[k]);
      }
    }
  } catch (e) {}
  if (params && typeof params === "object") {
    var keys = ["qualityLabel", "manualDomain", "customCmsApi", "defaultSite", "aggregateSearch", "prefetchCount", "quarkCookie", "baiduCookie", "pan115Cookie", "tgChannels"];
    for (var i = 0; i < keys.length; i++) {
      if (params[keys[i]] != null) s[keys[i]] = smdlStr(params[keys[i]]);
    }
  }
  return s;
}

function smdlPeoples(actor, director) {
  var out = [];
  var seen = {};
  function add(names, role) {
    smdlStr(names)
      .split(/[,，、\/]/)
      .forEach(function (n) {
        n = n.trim();
        if (n && !seen[n] && out.length < 12) {
          seen[n] = 1;
          out.push({ id: n, title: n, role: role });
        }
      });
  }
  add(director, "导演");
  add(actor, "主演");
  return out;
}

function smdlEpisodeItems(episodes, idPrefix) {
  return episodes.map(function (ep, idx) {
    var item = {
      id: idPrefix + "-" + (idx + 1),
      type: "url",
      title: ep.name || "第" + (idx + 1) + "集",
      episode: idx + 1,
      link: ep.link || ep.url || "",
    };
    if (ep.url) item.videoUrl = ep.url;
    return item;
  });
}

/* 按清晰度标签选线路：标签命中线路名优先，其次 m3u8 线路，最后第一条 */
function smdlPickLine(lines, qualityLabel) {
  if (!lines.length) return null;
  var label = smdlStr(qualityLabel).trim().toLowerCase();
  if (label) {
    for (var i = 0; i < lines.length; i++) {
      if (smdlStr(lines[i].name).toLowerCase().indexOf(label) >= 0) return lines[i];
    }
  }
  for (var j = 0; j < lines.length; j++) {
    var eps = lines[j].episodes || [];
    if (/m3u8/i.test(lines[j].name) || (eps[0] && /\.m3u8(\?|$)/i.test(eps[0].url || ""))) return lines[j];
  }
  return lines[0];
}

/* ---------------- 纯 JS MD5 / SHA1（金牌签名用） ---------------- */

function smdlUtf8Bytes(str) {
  var bytes = [];
  var s = unescape(encodeURIComponent(smdlStr(str)));
  for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 0xff);
  return bytes;
}

function smdlMd5(input) {
  var bytes = smdlUtf8Bytes(input);
  var origLen = bytes.length;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  var bitLenLo = (origLen << 3) >>> 0;
  var bitLenHi = Math.floor(origLen / 0x20000000) >>> 0;
  for (var i = 0; i < 4; i++) bytes.push((bitLenLo >>> (8 * i)) & 0xff);
  for (var j = 0; j < 4; j++) bytes.push((bitLenHi >>> (8 * j)) & 0xff);

  var S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  var K = [];
  for (var n = 0; n < 64; n++) K[n] = Math.floor(Math.abs(Math.sin(n + 1)) * 4294967296) >>> 0;

  var a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  function rotl(x, c) { return ((x << c) | (x >>> (32 - c))) >>> 0; }

  for (var block = 0; block < bytes.length; block += 64) {
    var M = [];
    for (var w = 0; w < 16; w++) {
      var o = block + w * 4;
      M[w] = (bytes[o] | (bytes[o + 1] << 8) | (bytes[o + 2] << 16) | (bytes[o + 3] << 24)) >>> 0;
    }
    var A = a0, B = b0, C = c0, D = d0;
    for (var t = 0; t < 64; t++) {
      var F, g;
      if (t < 16) { F = (B & C) | (~B & D); g = t; }
      else if (t < 32) { F = (D & B) | (~D & C); g = (5 * t + 1) % 16; }
      else if (t < 48) { F = B ^ C ^ D; g = (3 * t + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * t) % 16; }
      F = (F + A + K[t] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + rotl(F, S[t])) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  function hexLE(x) {
    var out = "";
    for (var i = 0; i < 4; i++) out += ("0" + ((x >>> (8 * i)) & 0xff).toString(16)).slice(-2);
    return out;
  }
  return hexLE(a0) + hexLE(b0) + hexLE(c0) + hexLE(d0);
}

function smdlSha1(input) {
  var bytes = smdlUtf8Bytes(input);
  var origLen = bytes.length;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  var bitLenHi = Math.floor(origLen / 0x20000000) >>> 0;
  var bitLenLo = (origLen << 3) >>> 0;
  for (var i = 3; i >= 0; i--) bytes.push((bitLenHi >>> (8 * i)) & 0xff);
  for (var j = 3; j >= 0; j--) bytes.push((bitLenLo >>> (8 * j)) & 0xff);

  var h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  function rotl(x, c) { return ((x << c) | (x >>> (32 - c))) >>> 0; }

  for (var block = 0; block < bytes.length; block += 64) {
    var W = [];
    for (var w = 0; w < 16; w++) {
      var o = block + w * 4;
      W[w] = ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
    }
    for (var t = 16; t < 80; t++) W[t] = rotl(W[t - 3] ^ W[t - 8] ^ W[t - 14] ^ W[t - 16], 1);
    var A = h0, B = h1, C = h2, D = h3, E = h4;
    for (var s = 0; s < 80; s++) {
      var F, K;
      if (s < 20) { F = (B & C) | (~B & D); K = 0x5a827999; }
      else if (s < 40) { F = B ^ C ^ D; K = 0x6ed9eba1; }
      else if (s < 60) { F = (B & C) | (B & D) | (C & D); K = 0x8f1bbcdc; }
      else { F = B ^ C ^ D; K = 0xca62c1d6; }
      var tmp = (rotl(A, 5) + F + E + K + W[s]) >>> 0;
      E = D; D = C; C = rotl(B, 30); B = A; A = tmp;
    }
    h0 = (h0 + A) >>> 0; h1 = (h1 + B) >>> 0; h2 = (h2 + C) >>> 0; h3 = (h3 + D) >>> 0; h4 = (h4 + E) >>> 0;
  }
  function hex(x) { return ("00000000" + x.toString(16)).slice(-8); }
  return hex(h0) + hex(h1) + hex(h2) + hex(h3) + hex(h4);
}

/* ---------------- 爱看 ikanbot ---------------- */

function ikanbotBase(settings) {
  return smdlNormalizeBase(settings.manualDomain, "https://www1.ikanbot.com");
}

function ikanbotHeaders(base) {
  return {
    "User-Agent": SMDL_UA,
    Referer: base + "/",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
  };
}

function ikanbotAttr(tag, attr) {
  var m = new RegExp(attr + '="([^"]+)"').exec(tag || "");
  return m ? m[1] : "";
}

function ikanbotParseList(html, genreTitle) {
  var items = [];
  var seen = {};
  var re = /<a[^>]+href="\/play\/([^"]+)"[^>]*>[\s\S]*?(<img[^>]+>)[\s\S]*?<p[^>]*>([^<]+)<\/p>/g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var id = m[1];
    if (seen[id]) continue;
    seen[id] = 1;
    var pic = ikanbotAttr(m[2], "data-src") || ikanbotAttr(m[2], "src");
    items.push({
      id: "ikanbot-" + id,
      type: "url",
      title: smdlStripTags(m[3]),
      coverUrl: pic,
      posterPath: pic,
      genreTitle: genreTitle,
      link: "smdl://ikanbot/" + id,
    });
  }
  return items;
}

async function ikanbotList(settings, category, page) {
  var base = ikanbotBase(settings);
  var cat = category || "movie";
  var url;
  if (cat === "short") {
    url = page > 1 ? base + "/category/?p=" + page : base + "/category/";
  } else {
    var hot = encodeURIComponent("热门");
    url =
      page > 1
        ? base + "/hot/index-" + cat + "-" + hot + "-p-" + page + ".html"
        : base + "/hot/index-" + cat + "-" + hot + ".html";
  }
  var resp = await Widget.http.get(url, { headers: ikanbotHeaders(base) });
  var html = smdlStr(smdlParseData(resp));
  var genre = "爱看·" + (cat === "tv" ? "剧集" : cat === "short" ? "短剧" : "电影");
  var items = ikanbotParseList(html, genre);
  items.forEach(function (it) {
    it.mediaType = cat === "movie" ? "movie" : "tv";
  });
  return items;
}

async function ikanbotSearch(settings, keyword) {
  var base = ikanbotBase(settings);
  var url = base + "/search?q=" + encodeURIComponent(keyword);
  var resp = await Widget.http.get(url, { headers: ikanbotHeaders(base) });
  var html = smdlStr(smdlParseData(resp));
  var items = [];
  var seen = {};
  var re = /<a[^>]+href="\/play\/([^"]+)"[^>]*>[\s\S]*?(<img[^>]+>)[\s\S]*?(?:<h5|<p)[^>]*>([\s\S]*?)<\/(?:h5|p)>/g;
  var m;
  while ((m = re.exec(html)) !== null) {
    var id = m[1];
    if (seen[id]) continue;
    seen[id] = 1;
    var pic = ikanbotAttr(m[2], "data-src") || ikanbotAttr(m[2], "src");
    var title = smdlStripTags(m[3]);
    if (!title) continue;
    items.push({
      id: "ikanbot-" + id,
      type: "url",
      title: title,
      coverUrl: pic,
      posterPath: pic,
      genreTitle: "爱看",
      link: "smdl://ikanbot/" + id,
    });
  }
  if (!items.length) {
    var re2 = /class="media"[\s\S]*?<a[^>]+href="\/play\/([^"]+)"[^>]*>[\s\S]*?(<img[^>]+>)[\s\S]*?<h5[^>]*>\s*<a[^>]*>([^<]+)<\/a>/g;
    while ((m = re2.exec(html)) !== null) {
      if (seen[m[1]]) continue;
      seen[m[1]] = 1;
      var pic2 = ikanbotAttr(m[2], "data-src") || ikanbotAttr(m[2], "src");
      items.push({
        id: "ikanbot-" + m[1],
        type: "url",
        title: smdlStripTags(m[3]),
        coverUrl: pic2,
        posterPath: pic2,
        genreTitle: "爱看",
        link: "smdl://ikanbot/" + m[1],
      });
    }
  }
  return items;
}

/* 上游 mAn：由 current_id 末 4 位数字从 e_token 里切片拼 token */
function ikanbotToken(currentId, eToken) {
  try {
    var id = smdlStr(currentId);
    var token = smdlStr(eToken);
    if (id.length < 4) return "";
    var tail = id.substring(id.length - 4);
    var out = "";
    for (var i = 0; i < tail.length; i++) {
      var digit = parseInt(tail.charAt(i), 10);
      if (isNaN(digit)) return "";
      var x = (digit % 3) + 1;
      if (token.length <= x) {
        token = "";
        continue;
      }
      var end = Math.min(x + 8, token.length);
      out += token.substring(x, end);
      token = token.substring(end);
    }
    return out;
  } catch (e) {
    return "";
  }
}

function ikanbotField(html, id) {
  var re = new RegExp('<[^>]+id="' + id + '"[^>]*>|<[^>]*id="' + id + '"[^>]+>');
  var m = re.exec(html);
  return m ? ikanbotAttr(m[0], "value") : "";
}

async function ikanbotDetail(settings, vodId) {
  var base = ikanbotBase(settings);
  var resp = await Widget.http.get(base + "/play/" + vodId, { headers: ikanbotHeaders(base) });
  var html = smdlStr(smdlParseData(resp));
  var currentId = ikanbotField(html, "current_id");
  var eToken = ikanbotField(html, "e_token");
  var mtype = ikanbotField(html, "mtype");

  var title = "";
  var tm = /class="title"[^>]*>([^<]+)</.exec(html) || /id="video_title"[^>]*>([^<]+)</.exec(html);
  if (tm) title = tm[1].trim();
  var pic = "";
  var pm = /property="og:image"\s+content="([^"]+)"/.exec(html);
  if (pm) pic = pm[1];
  var metas = [];
  var metaRe = /class="meta"[^>]*>([^<]+)<\/h3>/g;
  var mm;
  while ((mm = metaRe.exec(html)) !== null) metas.push(mm[1].trim());

  var lines = [];
  if (currentId) {
    var token = ikanbotToken(currentId, eToken);
    var api =
      base + "/api/getResN?videoId=" + encodeURIComponent(currentId) +
      "&mtype=" + encodeURIComponent(mtype) +
      "&token=" + encodeURIComponent(token);
    var apiResp = await Widget.http.get(api, { headers: ikanbotHeaders(base) });
    var data = smdlParseData(apiResp);
    if (data && data.state === 1 && data.data && Array.isArray(data.data.list)) {
      for (var k = 1; k < data.data.list.length; k++) {
        var entry = data.data.list[k] || {};
        var resData = entry.resData || "";
        if (!resData) continue;
        var parsed = [];
        try {
          parsed = JSON.parse(resData);
        } catch (e) {
          parsed = [];
        }
        var episodes = [];
        (Array.isArray(parsed) ? parsed : []).forEach(function (row) {
          var urlField = (row && row.url) || "";
          urlField.split("#").forEach(function (part) {
            var seg = part.split("$");
            if (seg.length >= 2 && seg[1]) episodes.push({ name: seg[0], url: seg[1] });
            else if (/^https?:\/\//.test(part)) episodes.push({ name: "播放", url: part });
          });
        });
        if (episodes.length) lines.push({ name: "线路" + (k + 1), episodes: episodes });
      }
    }
  }
  if (!lines.length) throw new Error("爱看未返回播放线路，可能该片暂无资源或域名被墙，可在全局参数换手动域名");
  var line = smdlPickLine(lines, settings.qualityLabel);
  return {
    id: "ikanbot-" + vodId,
    type: "url",
    title: title || "爱看详情",
    coverUrl: pic,
    posterPath: pic,
    releaseDate: metas[1] || "",
    genreTitle: "爱看·" + line.name,
    description: metas.join(" / "),
    mediaType: line.episodes.length > 1 ? "tv" : "movie",
    link: "smdl://ikanbot/" + vodId,
    episodeItems: smdlEpisodeItems(line.episodes, "ikanbot-" + vodId),
  };
}

/* ---------------- 金牌 jinpai（签名 API） ---------------- */

var JINPAI_DOMAINS = [
  "https://www.ksnnhbj.com",
  "https://m.hkybqufgh.com",
  "https://m.sizhengxt.com",
  "https://m.9zhoukj.com",
  "https://m.jiabaide.cn",
];
var JINPAI_KEY = "cb808529bae6b6be45ecfab29a4889bc";
var jinpaiDomainCache = "";

function jinpaiUuid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    var r = (Math.random() * 16) | 0;
    var v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/* 与上游一致：参数按传入顺序拼 k=v（不编码），末尾加 key、t，
   sign = SHA1(MD5(拼串))，请求 URL 里的参数才做 encodeURIComponent */
function jinpaiSignHeaders(params) {
  var t = String(Date.now());
  var parts = [];
  Object.keys(params).forEach(function (k) {
    parts.push(k + "=" + (params[k] == null ? "" : String(params[k])));
  });
  parts.push("key=" + JINPAI_KEY);
  parts.push("t=" + t);
  return {
    "User-Agent": SMDL_UA,
    Accept: "application/json, text/plain, */*",
    t: t,
    sign: smdlSha1(smdlMd5(parts.join("&"))),
    deviceid: jinpaiUuid(),
  };
}

function jinpaiQuery(params) {
  return Object.keys(params)
    .map(function (k) {
      return k + "=" + encodeURIComponent(params[k] == null ? "" : String(params[k]));
    })
    .join("&");
}

async function jinpaiRawGet(domain, path, params) {
  var qs = jinpaiQuery(params);
  var resp = await Widget.http.get(domain + path + (qs ? "?" + qs : ""), {
    headers: jinpaiSignHeaders(params),
  });
  return smdlParseData(resp);
}

async function jinpaiDomain() {
  if (jinpaiDomainCache) return jinpaiDomainCache;
  try {
    if (typeof Widget !== "undefined" && Widget.storage && typeof Widget.storage.get === "function") {
      var saved = Widget.storage.get("smdl-jinpai-domain");
      if (saved) {
        jinpaiDomainCache = smdlStr(saved);
        return jinpaiDomainCache;
      }
    }
  } catch (e) {}
  for (var i = 0; i < JINPAI_DOMAINS.length; i++) {
    try {
      var data = await jinpaiRawGet(JINPAI_DOMAINS[i], "/api/mw-movie/anonymous/get/filer/type", {});
      if (data && data.code !== 122012 && data.data) {
        jinpaiDomainCache = JINPAI_DOMAINS[i];
        try {
          if (typeof Widget !== "undefined" && Widget.storage && typeof Widget.storage.set === "function") {
            Widget.storage.set("smdl-jinpai-domain", jinpaiDomainCache);
          }
        } catch (e2) {}
        return jinpaiDomainCache;
      }
    } catch (e3) {}
  }
  jinpaiDomainCache = JINPAI_DOMAINS[0];
  return jinpaiDomainCache;
}

async function jinpaiGet(path, params) {
  var domain = await jinpaiDomain();
  var data = await jinpaiRawGet(domain, path, params || {});
  if (!data || typeof data !== "object") throw new Error("金牌接口无返回（域名可能失效）");
  if (data.code === 122012) throw new Error("金牌签名被拒（code 122012），上游可能已换 key");
  return data;
}

function jinpaiItem(raw) {
  var id = smdlStr(raw.vodId != null ? raw.vodId : raw.vod_id);
  var pic = smdlStr(raw.vodPic || raw.vod_pic);
  var year = smdlStr(raw.vodYear || raw.vod_year);
  return {
    id: "jinpai-" + id,
    type: "url",
    title: smdlStr(raw.vodName || raw.vod_name),
    coverUrl: pic,
    posterPath: pic,
    releaseDate: year,
    genreTitle: "金牌" + (raw.typeName || raw.type_name ? "·" + (raw.typeName || raw.type_name) : ""),
    description: smdlStr(raw.vodRemarks || raw.vod_remarks || raw.vodContent || raw.vod_content),
    link: "smdl://jinpai/" + id,
  };
}

async function jinpaiList(category, page) {
  if (!category || category === "home") {
    if (page > 1) return [];
    var home = await jinpaiGet("/api/mw-movie/anonymous/v1/home/all/list", {});
    var rawItems = [];
    if (home.data && typeof home.data === "object") {
      Object.keys(home.data).forEach(function (k) {
        var section = home.data[k];
        if (section && Array.isArray(section.list)) rawItems = rawItems.concat(section.list);
      });
    }
    try {
      var hot = await jinpaiGet("/api/mw-movie/anonymous/home/hotSearch", {});
      if (Array.isArray(hot.data)) rawItems = rawItems.concat(hot.data);
    } catch (e) {}
    var seen = {};
    var items = [];
    rawItems.forEach(function (raw) {
      var it = jinpaiItem(raw || {});
      if (it.title && !seen[it.id]) {
        seen[it.id] = 1;
        items.push(it);
      }
    });
    return items;
  }
  var data = await jinpaiGet("/api/mw-movie/anonymous/video/list", {
    area: "",
    filterStatus: "1",
    lang: "",
    pageNum: String(page),
    pageSize: "30",
    sort: "1",
    sortBy: "1",
    type: "",
    type1: category,
    v_class: "",
    year: "",
  });
  var list = data.data && Array.isArray(data.data.list) ? data.data.list : [];
  return list.map(jinpaiItem).filter(function (it) { return it.title; });
}

async function jinpaiSearch(keyword) {
  var data = await jinpaiGet("/api/mw-movie/anonymous/video/searchByWord", {
    keyword: keyword,
    pageNum: "1",
    pageSize: "8",
    sourceCode: "1",
  });
  var list =
    data.data && data.data.result && Array.isArray(data.data.result.list) ? data.data.result.list : [];
  return list.map(jinpaiItem).filter(function (it) { return it.title; });
}

async function jinpaiEpisodeResources(settings, vodId, nid) {
  var domain = await jinpaiDomain();
  var data = await jinpaiGet("/api/mw-movie/anonymous/v2/video/episode/url", {
    clientType: "1",
    id: vodId,
    nid: nid,
  });
  var list = data.data && Array.isArray(data.data.list) ? data.data.list : [];
  var label = smdlStr(settings.qualityLabel).trim().toLowerCase();
  var resources = list
    .filter(function (row) { return row && row.url; })
    .map(function (row) {
      return {
        name: "金牌·" + (smdlStr(row.resolutionName) || "播放"),
        description: smdlStr(row.resolutionName),
        url: smdlStr(row.url),
        customHeaders: {
          "User-Agent": SMDL_UA,
          Origin: domain,
          Referer: domain + "/",
        },
      };
    });
  if (label) {
    resources.sort(function (a, b) {
      var am = a.name.toLowerCase().indexOf(label) >= 0 ? 0 : 1;
      var bm = b.name.toLowerCase().indexOf(label) >= 0 ? 0 : 1;
      return am - bm;
    });
  }
  return resources;
}

async function jinpaiDetail(settings, vodId) {
  var data = await jinpaiGet("/api/mw-movie/anonymous/video/detail", { id: vodId });
  var raw = data.data && typeof data.data === "object" ? data.data : null;
  if (!raw) throw new Error("金牌详情无数据");
  var base = jinpaiItem(raw);
  var episodeList = Array.isArray(raw.episodeList) ? raw.episodeList : [];
  var episodes = episodeList.map(function (ep, idx) {
    return {
      name: smdlStr(ep.name) || "第" + (idx + 1) + "集",
      url: "",
      link: "smdl://jinpai-play/" + vodId + "/" + smdlStr(ep.nid),
      nid: smdlStr(ep.nid),
    };
  });
  var prefetch = Math.max(0, parseInt(settings.prefetchCount, 10) || 0);
  for (var i = 0; i < Math.min(prefetch, episodes.length); i++) {
    try {
      var resources = await jinpaiEpisodeResources(settings, vodId, episodes[i].nid);
      if (resources.length) episodes[i].url = resources[0].url;
    } catch (e) {}
  }
  base.description = smdlStripTags(raw.vodContent || raw.vod_content || base.description);
  base.peoples = smdlPeoples(raw.vodActor || raw.vod_actor, raw.vodDirector || raw.vod_director);
  base.mediaType = episodes.length > 1 ? "tv" : "movie";
  base.episodeItems = smdlEpisodeItems(episodes, "jinpai-" + vodId);
  if (episodes.length === 1 && episodes[0].url) base.videoUrl = episodes[0].url;
  return base;
}

/* ---------------- CMS 采集 ---------------- */

function cmsApiBase(settings, linkApi) {
  var api = smdlStr(linkApi || settings.customCmsApi).trim();
  return api || SMDL_DEFAULT_CMS_API;
}

function cmsUrl(api, params) {
  var sep = api.indexOf("?") >= 0 ? (/[?&]$/.test(api) ? "" : "&") : "?";
  var qs = Object.keys(params)
    .filter(function (k) { return params[k] !== "" && params[k] != null; })
    .map(function (k) { return k + "=" + encodeURIComponent(String(params[k])); })
    .join("&");
  return api + sep + qs;
}

async function cmsGet(settings, params, linkApi) {
  var api = cmsApiBase(settings, linkApi);
  var resp = await Widget.http.get(cmsUrl(api, params), {
    headers: { "User-Agent": SMDL_UA, Accept: "application/json, text/plain, */*" },
  });
  var data = smdlParseData(resp);
  if (!data || typeof data !== "object" || !Array.isArray(data.list)) {
    throw new Error("CMS 接口无返回，请检查全局参数里的自定义 CMS 接口地址");
  }
  return { api: api, data: data };
}

function cmsItem(raw, api, settings) {
  var id = smdlStr(raw.vod_id);
  var pic = smdlStr(raw.vod_pic);
  var isCustom = api && api !== SMDL_DEFAULT_CMS_API;
  var item = {
    id: "cms-" + id,
    type: "url",
    title: smdlStr(raw.vod_name),
    coverUrl: pic,
    posterPath: pic,
    releaseDate: smdlStr(raw.vod_year),
    genreTitle: "CMS" + (raw.type_name ? "·" + raw.type_name : ""),
    description: smdlStr(raw.vod_remarks),
    link: "smdl://cms/" + id + (isCustom ? "?api=" + encodeURIComponent(api) : ""),
  };
  var score = parseFloat(raw.vod_douban_score || raw.vod_score);
  if (score > 0) item.rating = score;
  return item;
}

async function cmsList(settings, category, page) {
  var result = await cmsGet(settings, { ac: "videolist", pg: page, t: category || "" });
  return result.data.list
    .map(function (raw) { return cmsItem(raw, result.api, settings); })
    .filter(function (it) { return it.title; });
}

async function cmsSearch(settings, keyword) {
  var result = await cmsGet(settings, { ac: "list", wd: keyword, pg: 1 });
  return result.data.list
    .map(function (raw) { return cmsItem(raw, result.api, settings); })
    .filter(function (it) { return it.title; });
}

function cmsParseLines(raw) {
  var froms = smdlStr(raw.vod_play_from).split("$$$");
  var urls = smdlStr(raw.vod_play_url).split("$$$");
  var lines = [];
  urls.forEach(function (group, gi) {
    var episodes = [];
    group.split("#").forEach(function (part) {
      if (!part) return;
      var idx = part.indexOf("$");
      if (idx > 0) episodes.push({ name: part.slice(0, idx), url: part.slice(idx + 1) });
      else if (/^https?:\/\//.test(part)) episodes.push({ name: "播放", url: part });
    });
    if (episodes.length) lines.push({ name: froms[gi] || "线路" + (gi + 1), episodes: episodes });
  });
  return lines;
}

async function cmsDetail(settings, vodId, linkApi) {
  var result = await cmsGet(settings, { ac: "detail", ids: vodId }, linkApi);
  var raw = result.data.list[0];
  if (!raw) throw new Error("CMS 详情无数据");
  var base = cmsItem(raw, result.api, settings);
  var lines = cmsParseLines(raw);
  if (!lines.length) throw new Error("CMS 该条目没有播放地址");
  var line = smdlPickLine(lines, settings.qualityLabel);
  base.genreTitle = "CMS·" + (raw.type_name ? raw.type_name + "·" : "") + line.name;
  base.description = smdlStripTags(raw.vod_content || raw.vod_blurb || base.description);
  base.peoples = smdlPeoples(raw.vod_actor, raw.vod_director);
  base.mediaType =
    smdlStr(raw.type_id_1) === "1" ? "movie" : line.episodes.length > 1 ? "tv" : "movie";
  base.episodeItems = smdlEpisodeItems(line.episodes, "cms-" + vodId);
  if (line.episodes.length === 1) base.videoUrl = line.episodes[0].url;
  return base;
}

/* ---------------- 纯 JS SHA256 / HMAC（懂片帝签名用） ---------------- */

function smdlSha256Bytes(inputBytes) {
  var K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  var bytes = inputBytes.slice();
  var origLen = bytes.length;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  var bitHi = Math.floor(origLen / 0x20000000) >>> 0;
  var bitLo = (origLen << 3) >>> 0;
  for (var i = 3; i >= 0; i--) bytes.push((bitHi >>> (8 * i)) & 0xff);
  for (var j = 3; j >= 0; j--) bytes.push((bitLo >>> (8 * j)) & 0xff);
  function rotr(x, n) { return ((x >>> n) | (x << (32 - n))) >>> 0; }
  for (var block = 0; block < bytes.length; block += 64) {
    var W = [];
    for (var w = 0; w < 16; w++) {
      var o = block + w * 4;
      W[w] = ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
    }
    for (var t = 16; t < 64; t++) {
      var s0 = (rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3)) >>> 0;
      var s1 = (rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10)) >>> 0;
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (var s = 0; s < 64; s++) {
      var S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
      var ch = ((e & f) ^ (~e & g)) >>> 0;
      var temp1 = (h + S1 + ch + K[s] + W[s]) >>> 0;
      var S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
      var maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      var temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  var out = [];
  H.forEach(function (x) {
    for (var i = 3; i >= 0; i--) out.push((x >>> (8 * i)) & 0xff);
  });
  return out;
}

function smdlBytesToHex(bytes) {
  return bytes.map(function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
}

function smdlSha256(input) {
  return smdlBytesToHex(smdlSha256Bytes(smdlUtf8Bytes(input)));
}

function smdlHmacSha256Hex(key, message) {
  var keyBytes = smdlUtf8Bytes(key);
  if (keyBytes.length > 64) keyBytes = smdlSha256Bytes(keyBytes);
  while (keyBytes.length < 64) keyBytes.push(0);
  var ipad = keyBytes.map(function (b) { return b ^ 0x36; });
  var opad = keyBytes.map(function (b) { return b ^ 0x5c; });
  var inner = smdlSha256Bytes(ipad.concat(smdlUtf8Bytes(message)));
  return smdlBytesToHex(smdlSha256Bytes(opad.concat(inner)));
}

/* ---------------- 热播 rebo（签名表单 API，未真机验证） ---------------- */

var REBO_BASE = "http://v.rbotv.cn";
var REBO_BOUNDARY = "18a7affc-a82a-4dc2-a848-7b0658d7665c";
var REBO_SECRET = "7gp0bnd2sr85ydii2j32pcypscoc4w6c7g5spl";

async function reboPost(path, params) {
  var fields = {};
  Object.keys(params || {}).forEach(function (k) { fields[k] = params[k]; });
  var ts = String(Math.floor(Date.now() / 1000));
  fields.sign = smdlMd5(REBO_SECRET + ts);
  fields.timestamp = ts;
  var body = "";
  Object.keys(fields).forEach(function (k) {
    body += "--" + REBO_BOUNDARY + "\r\n";
    body += 'Content-Disposition: form-data; name="' + k + '"\r\n\r\n';
    body += smdlStr(fields[k]) + "\r\n";
  });
  body += "--" + REBO_BOUNDARY + "--\r\n";
  var resp = await Widget.http.post(REBO_BASE + path, body, {
    headers: {
      "User-Agent": "okhttp-okgo/jeasonlzy",
      "Accept-Language": "zh-CN,zh;q=0.8",
      Referer: REBO_BASE,
      "Content-Type": "multipart/form-data; boundary=" + REBO_BOUNDARY,
    },
  });
  var data = smdlParseData(resp);
  if (!data || typeof data !== "object") throw new Error("热播接口无返回（域名或签名可能已失效）");
  return data;
}

function reboItem(raw) {
  var id = smdlStr(raw.vod_id);
  var pic = smdlStr(raw.vod_pic || raw.vod_pic_thumb);
  return {
    id: "rebo-" + id,
    type: "url",
    title: smdlStr(raw.vod_name),
    coverUrl: pic,
    posterPath: pic,
    genreTitle: "热播",
    description: smdlStr(raw.vod_remarks),
    link: "smdl://rebo/" + id,
  };
}

async function reboList(page) {
  var data;
  if (page > 1) {
    data = await reboPost("/v3/home/type_search", { type_id: "1", limit: "12", page: String(page) });
  } else {
    data = await reboPost("/v3/type/tj_vod", { "": "" });
  }
  var list = (data.data && (data.data.list || data.data.cai)) || [];
  return list
    .filter(function (raw) { return smdlStr(raw.vod_id) !== "0"; })
    .map(reboItem)
    .filter(function (it) { return it.title; });
}

async function reboSearch(keyword) {
  var data = await reboPost("/v3/home/search", { limit: "12", page: "1", keyword: keyword });
  var list = (data.data && data.data.list) || [];
  return list
    .filter(function (raw) { return smdlStr(raw.vod_id) !== "0"; })
    .map(reboItem)
    .filter(function (it) { return it.title; });
}

async function reboDetail(settings, vodId) {
  var data = await reboPost("/v3/home/vod_details", { vod_id: vodId });
  var raw = data.data;
  if (!raw) throw new Error("热播详情无数据");
  var lines = [];
  (raw.vod_play_list || []).forEach(function (group, gi) {
    var episodes = [];
    (group.urls || []).forEach(function (ep, idx) {
      if (!ep.url) return;
      var payload = { url: ep.url, p: group.parse_urls || [], r: group.referer || "", u: group.ua || "" };
      episodes.push({
        name: ep.name || "第" + (idx + 1) + "集",
        url: "",
        link: "smdl://rebo-play/" + encodeURIComponent(JSON.stringify(payload)),
      });
    });
    if (episodes.length) {
      lines.push({ name: "线路" + (gi + 1) + (group.flag ? "(" + group.flag + ")" : ""), episodes: episodes });
    }
  });
  if (!lines.length) throw new Error("热播该条目没有播放线路");
  var line = smdlPickLine(lines, settings.qualityLabel);
  var pic = smdlStr(raw.vod_pic);
  return {
    id: "rebo-" + vodId,
    type: "url",
    title: smdlStr(raw.vod_name) || "热播详情",
    coverUrl: pic,
    posterPath: pic,
    releaseDate: smdlStr(raw.vod_year),
    genreTitle: "热播·" + line.name,
    description: smdlStripTags(raw.vod_content || raw.vod_remarks),
    peoples: smdlPeoples(raw.vod_actor, raw.vod_director),
    mediaType: line.episodes.length > 1 ? "tv" : "movie",
    link: "smdl://rebo/" + vodId,
    episodeItems: smdlEpisodeItems(line.episodes, "rebo-" + vodId),
  };
}

async function reboResolve(payloadJson) {
  var payload = JSON.parse(payloadJson);
  var headers = {};
  if (payload.r) headers.Referer = payload.r;
  if (payload.u) headers["User-Agent"] = payload.u;
  var parseUrls = Array.isArray(payload.p) ? payload.p : [];
  if (parseUrls.length) {
    try {
      var resp = await Widget.http.get(parseUrls[0] + encodeURIComponent(payload.url), {
        headers: { "User-Agent": "okhttp-okgo/jeasonlzy", Referer: REBO_BASE },
      });
      var data = smdlParseData(resp);
      var url = (data && (data.url || (data.data && data.data.url))) || "";
      if (url) return [{ name: "热播", url: url, customHeaders: headers }];
    } catch (e) {}
    throw new Error("热播线路解析失败");
  }
  if (!payload.url) throw new Error("热播播放地址为空");
  return [{ name: "热播", url: payload.url, customHeaders: headers }];
}

/* ---------------- 懂片帝 dongpiandi（HMAC 签名 API，未真机验证） ---------------- */

var DONGPIANDI_BASE = "https://dongpiandi.ai";
var DONGPIANDI_KEY = "8b9a908a05eac640e1ee06f52acaa741bfe4ba9e004eeffdbeb635e532e06666";
var DONGPIANDI_UA =
  "Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/115.0.0.0 Mobile Safari/537.36";

function dongpiandiHeaders(method, pathWithQuery) {
  var ts = String(Date.now());
  var nonce = "";
  for (var i = 0; i < 16; i++) nonce += "0123456789abcdef".charAt(Math.floor(Math.random() * 16));
  var signText = method + "\n" + pathWithQuery + "\n" + ts + "\n" + nonce;
  return {
    "x-ai-movie-timestamp": ts,
    "x-ai-movie-nonce": nonce,
    "x-ai-movie-signature": smdlHmacSha256Hex(DONGPIANDI_KEY, signText),
    "User-Agent": DONGPIANDI_UA,
    Accept: "application/json",
  };
}

function dongpiandiPath(path, params) {
  var keys = Object.keys(params || {}).sort();
  if (!keys.length) return path;
  var qs = keys
    .map(function (k) { return k + "=" + encodeURIComponent(smdlStr(params[k])); })
    .join("&");
  return path + "?" + qs;
}

async function dongpiandiGet(path, params) {
  var full = dongpiandiPath(path, params);
  var resp = await Widget.http.get(DONGPIANDI_BASE + full, {
    headers: dongpiandiHeaders("GET", full),
  });
  var data = smdlParseData(resp);
  if (!data || typeof data !== "object") throw new Error("懂片帝接口无返回（签名或域名可能已失效）");
  return data;
}

async function dongpiandiPost(path, params, bodyObj) {
  var full = dongpiandiPath(path, params);
  var headers = dongpiandiHeaders("POST", full);
  headers["Content-Type"] = "application/json";
  var resp = await Widget.http.post(DONGPIANDI_BASE + full, JSON.stringify(bodyObj || {}), {
    headers: headers,
  });
  var data = smdlParseData(resp);
  if (!data || typeof data !== "object") throw new Error("懂片帝接口无返回（签名或域名可能已失效）");
  return data;
}

function dongpiandiItem(raw) {
  var id = smdlStr(raw.id);
  var pic = smdlStr(raw.poster_url);
  var item = {
    id: "dongpiandi-" + id,
    type: "url",
    title: smdlStr(raw.title || raw.normalized_title),
    coverUrl: pic,
    posterPath: pic,
    releaseDate: raw.year ? String(raw.year) : "",
    genreTitle: "懂片帝",
    description: smdlStr(raw.remarks),
    link: "smdl://dongpiandi/" + id,
  };
  return item;
}

async function dongpiandiList(category, page) {
  var params = { page: page, limit: 20, intent: "latest_catalog" };
  if (category) params.kind = category;
  var data = await dongpiandiGet("/v1/browse/catalog", params);
  var cards = Array.isArray(data.cards) ? data.cards : [];
  return cards.map(dongpiandiItem).filter(function (it) { return it.title; });
}

async function dongpiandiSearch(keyword) {
  var data = await dongpiandiGet("/v1/browse/catalog", {
    page: 1, limit: 20, intent: "catalog_search", q: keyword,
  });
  var cards = Array.isArray(data.cards) ? data.cards : [];
  return cards.map(dongpiandiItem).filter(function (it) { return it.title; });
}

function dongpiandiLineOptions(data) {
  var options = (data && data.line_options) || [];
  var tickets = options.filter(function (o) { return o && o.url_kind === "resolve_ticket"; });
  tickets.sort(function (a, b) {
    var a4 = /4k/i.test(smdlStr(a.label)) ? 0 : 1;
    var b4 = /4k/i.test(smdlStr(b.label)) ? 0 : 1;
    return a4 - b4;
  });
  var labels = {};
  tickets.forEach(function (o) { labels[smdlStr(o.label).trim()] = 1; });
  var direct = options.filter(function (o) {
    return o && o.url_kind === "m3u8" && /^https?:\/\//.test(smdlStr(o.url)) && !labels[smdlStr(o.label).trim()];
  });
  return tickets.concat(direct);
}

async function dongpiandiDetail(settings, vodId) {
  var raw = await dongpiandiGet("/v1/catalog/" + encodeURIComponent(vodId), {});
  var episodesRaw = Array.isArray(raw.episodes) ? raw.episodes : [];
  if (!episodesRaw.length) throw new Error("懂片帝详情没有分集");
  var lineCount = 0;
  var firstToken = episodesRaw[0] && episodesRaw[0].token;
  if (firstToken) {
    try {
      var resolved = await dongpiandiGet(
        "/v1/playback/resolve/" + encodeURIComponent(firstToken), { view: "compact" }
      );
      lineCount = dongpiandiLineOptions(resolved).length;
    } catch (e) {}
  }
  var episodes = episodesRaw.map(function (ep, idx) {
    var token = smdlStr(ep.token);
    return {
      name: ep.title || "第" + (ep.number != null ? ep.number : idx + 1) + "集",
      url: "",
      link: "smdl://dongpiandi-play/0/" + encodeURIComponent(token),
    };
  });
  var pic = smdlStr(raw.poster_url);
  return {
    id: "dongpiandi-" + vodId,
    type: "url",
    title: smdlStr(raw.title || raw.normalized_title) || "懂片帝详情",
    coverUrl: pic,
    posterPath: pic,
    releaseDate: raw.year ? String(raw.year) : "",
    genreTitle: "懂片帝" + (lineCount ? "·" + lineCount + "条线路" : ""),
    description: smdlStripTags(raw.description || raw.remarks),
    peoples: smdlPeoples(
      Array.isArray(raw.actors) ? raw.actors.join(",") : "",
      Array.isArray(raw.directors) ? raw.directors.join(",") : ""
    ),
    mediaType: episodes.length > 1 ? "tv" : "movie",
    link: "smdl://dongpiandi/" + vodId,
    episodeItems: smdlEpisodeItems(episodes, "dongpiandi-" + vodId),
  };
}

async function dongpiandiResolve(lineIndex, token) {
  var data = await dongpiandiGet(
    "/v1/playback/resolve/" + encodeURIComponent(token), { view: "compact" }
  );
  var options = dongpiandiLineOptions(data);
  var headers = { Referer: DONGPIANDI_BASE + "/", "User-Agent": DONGPIANDI_UA };
  var resources = [];
  for (var i = 0; i < options.length; i++) {
    var opt = options[i];
    var url = smdlStr(opt.url);
    if (opt.url_kind === "resolve_ticket" && /^resolve:\/\//.test(url)) {
      try {
        var ticket = url.replace(/^resolve:\/\//, "");
        var lineData = await dongpiandiPost("/v1/playback/resolve-line", { view: "compact" }, { ticket: ticket });
        var lineUrl = lineData && lineData.line && lineData.line.url;
        if (lineUrl && /^https?:\/\//.test(lineUrl)) {
          resources.push({ name: "懂片帝·" + (opt.label || "线路"), url: lineUrl, customHeaders: headers });
        }
      } catch (e) {}
    } else if (/^https?:\/\//.test(url)) {
      resources.push({ name: "懂片帝·" + (opt.label || "线路"), url: url, customHeaders: headers });
    }
  }
  if (!resources.length) throw new Error("懂片帝未返回可用播放线路");
  var idx = parseInt(lineIndex, 10) || 0;
  if (idx > 0 && idx < resources.length) {
    var picked = resources.splice(idx, 1)[0];
    resources.unshift(picked);
  }
  return resources;
}

/* ---------------- 豆瓣推荐 douban（榜单，无播放地址） ---------------- */

var DOUBAN_HEADERS = {
  "User-Agent": SMDL_UA,
  Referer: "https://movie.douban.com/",
  Accept: "application/json, text/plain, */*",
};

function doubanItem(raw) {
  var id = smdlStr(raw.id);
  var pic = smdlStr(raw.cover || raw.img);
  var item = {
    id: "douban-" + id,
    type: "url",
    title: smdlStr(raw.title),
    coverUrl: pic,
    posterPath: pic,
    releaseDate: smdlStr(raw.year),
    genreTitle: "豆瓣推荐",
    description: smdlStr(raw.episodes_info || raw.sub_title),
    link: "smdl://douban/" + id + "?title=" + encodeURIComponent(smdlStr(raw.title)),
  };
  var rate = parseFloat(raw.rate);
  if (rate > 0) item.rating = rate;
  return item;
}

async function doubanList(category, page) {
  var type = category === "tv" ? "tv" : "movie";
  var start = (page - 1) * 20;
  var url =
    "https://movie.douban.com/j/search_subjects?type=" + type +
    "&tag=" + encodeURIComponent("热门") +
    "&page_limit=20&page_start=" + start;
  var resp = await Widget.http.get(url, { headers: DOUBAN_HEADERS });
  var data = smdlParseData(resp);
  var subjects = data && Array.isArray(data.subjects) ? data.subjects : [];
  return subjects.map(doubanItem).filter(function (it) { return it.title; });
}

async function doubanSearch(keyword) {
  var url = "https://movie.douban.com/j/subject_suggest?q=" + encodeURIComponent(keyword);
  var resp = await Widget.http.get(url, { headers: DOUBAN_HEADERS });
  var data = smdlParseData(resp);
  var list = Array.isArray(data) ? data : [];
  return list.map(doubanItem).filter(function (it) { return it.title; });
}

function doubanDetail(vodId, title) {
  return {
    id: "douban-" + vodId,
    type: "url",
    title: title || "豆瓣条目",
    genreTitle: "豆瓣推荐",
    description:
      "豆瓣推荐只有榜单信息，没有播放地址。用片名在爱看/金牌/热播/懂片帝/CMS 里搜索播放。豆瓣页：https://movie.douban.com/subject/" +
      vodId + "/",
    link: "smdl://douban/" + vodId,
    episodeItems: [],
  };
}

/* ---------------- 网盘站 木偶 muou / 玩偶 wogg + 网盘驱动 ----------------
 * 站点抓取与驱动逻辑拆自 SMDL index.js 的 muou/wogg 站点及内置
 * 夸克/百度/115 驱动后重写。播放链路需要用户自己的网盘 Cookie
 * （全局参数里填），无真实 Cookie 未真机验证：站点域名、详情页
 * 链接提取、转存/直链接口是最可能要按报错修的环节。
 * Cookie 会随全局参数存进 Widget.storage（明文），仅供个人使用。 */

var MUOU_BASES = [
  "https://mogg.top",
  "http://www.muoua.top",
  "http://333.333291.xyz",
  "https://666.666291.xyz",
  "https://mo.666291.xyz",
  "https://mo.muouso.fun",
];
var WOGG_BASES = [
  "https://www.wogg.net",
  "https://www.wogg.com",
  "https://www.wogg.link",
  "https://wogg.xxooo.cf",
  "https://wogg.333232.xyz",
  "https://woggpan.333232.xyz",
  "https://wogg.heshiheng.top",
  "https://www.wogg.one",
  "https://www.wogg.lol",
];
var PAN_SITE_HEADERS = {
  "User-Agent": SMDL_UA,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
};
var panBaseCache = {};

async function panSiteFetch(siteKey, bases, path) {
  var paths = Array.isArray(path) ? path : [path];
  var order = bases.slice();
  if (panBaseCache[siteKey]) {
    order = [panBaseCache[siteKey]].concat(
      bases.filter(function (b) { return b !== panBaseCache[siteKey]; })
    );
  }
  var lastErr = null;
  var cfBlocked = false;
  for (var i = 0; i < order.length; i++) {
    for (var j = 0; j < paths.length; j++) {
      try {
        var resp = await Widget.http.get(order[i] + paths[j], {
          headers: Object.assign({}, PAN_SITE_HEADERS, { Referer: order[i] + "/" }),
        });
        var html = smdlStr(smdlParseData(resp));
        if (/just a moment|attention required|cloudflare/i.test(html) && html.length < 20000) {
          cfBlocked = true;
          lastErr = new Error("被站点防护拦截（Cloudflare）");
          continue;
        }
        if (html && /module-(item|search-item|row-info)|page-title|voddetail\/|vod\/detail\/id\//.test(html)) {
          panBaseCache[siteKey] = order[i];
          return { base: order[i], html: html };
        }
        lastErr = new Error("页面无内容");
      } catch (e) {
        lastErr = e;
        if (/403/.test(smdlStr(e && e.message))) cfBlocked = true;
      }
    }
  }
  throw new Error(
    (siteKey === "muou" ? "木偶" : "玩偶") +
      (cfBlocked ? "站点被防护拦截/域名打不开" : "站点域名都打不开（可能域名已换）") +
      "：" + (lastErr ? lastErr.message : "")
  );
}

function panSiteAbsUrl(base, url) {
  var u = smdlStr(url).trim();
  if (!u) return "";
  if (u.indexOf("/img.php?url=") === 0) return decodeURIComponent(u.slice(13));
  if (/^https?:\/\//i.test(u)) return u;
  if (u.indexOf("//") === 0) return "https:" + u;
  return base + (u.charAt(0) === "/" ? u : "/" + u);
}

function panSiteParseItems(siteKey, base, html) {
  var siteName = siteKey === "muou" ? "木偶" : "玩偶";
  var items = [];
  var seen = {};
  var chunks = html.split(/module-(?:search-)?item(?=["\s>])/);
  for (var i = 1; i < chunks.length; i++) {
    var chunk = chunks[i].slice(0, 4000);
    var hrefM =
      /href="([^"]*(?:voddetail\/|vod\/detail\/id\/)[^"]*)"/.exec(chunk) ||
      /href="(\/[^"]*\.html)"/.exec(chunk);
    if (!hrefM) continue;
    var href = hrefM[1];
    var idM = /voddetail\/([^".]+)\.html/.exec(href) || /vod\/detail\/id\/(\d+)/.exec(href);
    var vodId = idM ? idM[1] : href;
    if (seen[vodId]) continue;
    var titleM =
      /class="video-serial"[^>]*title="([^"]+)"/.exec(chunk) ||
      /<h3[^>]*>\s*<a[^>]*title="([^"]+)"/.exec(chunk) ||
      /<img[^>]*alt="([^"]+)"/.exec(chunk) ||
      /title="([^"]+)"/.exec(chunk);
    var title = titleM ? smdlStripTags(titleM[1]) : "";
    if (!title) continue;
    var picM = /<img[^>]*(?:data-src|src)="([^"]+)"/.exec(chunk);
    var remarkM =
      /class="module-item-text"[^>]*>([^<]*)</.exec(chunk) ||
      /class="video-serial"[^>]*>([^<]*)</.exec(chunk);
    seen[vodId] = 1;
    var pic = panSiteAbsUrl(base, picM ? picM[1] : "");
    items.push({
      id: siteKey + "-" + vodId,
      type: "url",
      title: title,
      coverUrl: pic,
      posterPath: pic,
      genreTitle: siteName + " [网盘]",
      description: remarkM ? smdlStripTags(remarkM[1]) : "",
      link: "smdl://" + siteKey + "/" + encodeURIComponent(vodId),
    });
  }
  if (!items.length) {
    var linkRe = /href="([^"]*(?:voddetail\/|vod\/detail\/id\/)[^"]*)"[^>]*>([\s\S]{0,300}?)<\/a>/g;
    var lm;
    while ((lm = linkRe.exec(html))) {
      var idM2 = /voddetail\/([^".]+)\.html/.exec(lm[1]) || /vod\/detail\/id\/(\d+)/.exec(lm[1]);
      var vid = idM2 ? idM2[1] : lm[1];
      if (seen[vid]) continue;
      var t = smdlStripTags(lm[2]);
      if (!t || t.length < 2) continue;
      seen[vid] = 1;
      items.push({
        id: siteKey + "-" + vid, type: "url", title: t.slice(0, 80),
        coverUrl: "", posterPath: "", genreTitle: siteName + " [网盘]",
        description: "", link: "smdl://" + siteKey + "/" + encodeURIComponent(vid),
      });
    }
  }
  return items;
}

async function muouList(category, page) {
  var id = category || "1";
  var r = await panSiteFetch(
    "muou", MUOU_BASES,
    "/index.php/vod/show/id/" + id + "/page/" + page + ".html"
  );
  return panSiteParseItems("muou", r.base, r.html);
}

async function muouSearch(keyword) {
  var kw = encodeURIComponent(keyword);
  var r = await panSiteFetch("muou", MUOU_BASES, [
    "/index.php/vod/search.html?wd=" + kw,
    "/index.php/vod/search/wd/" + kw + ".html",
    "/vodsearch/-------------.html?wd=" + kw,
  ]);
  return panSiteParseItems("muou", r.base, r.html);
}

async function woggList(category, page) {
  var id = category || "1";
  var parts = [id, "", "", "", "", "", "", "", page, "", "", ""];
  var r = await panSiteFetch(
    "wogg", WOGG_BASES,
    "/index.php/vodshow/" + parts.join("-") + ".html"
  );
  return panSiteParseItems("wogg", r.base, r.html);
}

async function woggSearch(keyword) {
  var kw = encodeURIComponent(keyword);
  var r = await panSiteFetch("wogg", WOGG_BASES, [
    "/vodsearch/-------------.html?wd=" + kw,
    "/index.php/vodsearch/-------------.html?wd=" + kw,
    "/index.php/vod/search.html?wd=" + kw,
  ]);
  return panSiteParseItems("wogg", r.base, r.html);
}

/* 从详情页 HTML 提取网盘分享链接（含提取码） */
function panParseLinks(html) {
  var text = smdlStr(html).replace(/&amp;/g, "&");
  var patterns = [
    { pan: "quark", name: "夸克", re: /https:\/\/pan\.quark\.cn\/s\/[A-Za-z0-9_-]+(?:\?[^"'<>\s]*)?/g },
    { pan: "baidu", name: "百度", re: /https:\/\/pan\.baidu\.com\/(?:s\/[A-Za-z0-9_-]+|share\/init\?surl=[A-Za-z0-9_-]+)(?:[?&][^"'<>\s]*)?/g },
    { pan: "115", name: "115", re: /https:\/\/(?:115|anxia|115cdn)\.com\/s\/[A-Za-z0-9]+(?:\?[^"'<>\s]*)?/g },
    { pan: "uc", name: "UC", re: /https:\/\/drive\.uc\.cn\/s\/[A-Za-z0-9_-]+(?:\?[^"'<>\s]*)?/g },
    { pan: "ali", name: "阿里云盘", re: /https:\/\/(?:www\.)?(?:aliyundrive|alipan)\.com\/s\/[A-Za-z0-9_-]+(?:\?[^"'<>\s]*)?/g },
    { pan: "123", name: "123网盘", re: /https:\/\/(?:www\.)?123(?:pan|684|865|912|pan\.cn)\.[a-z]+\/s\/[A-Za-z0-9_-]+(?:\?[^"'<>\s]*)?/g },
    { pan: "xunlei", name: "迅雷", re: /https:\/\/pan\.xunlei\.com\/s\/[A-Za-z0-9_-]+(?:\?[^"'<>\s]*)?/g },
  ];
  var out = [];
  var seen = {};
  patterns.forEach(function (p) {
    var m;
    p.re.lastIndex = 0;
    while ((m = p.re.exec(text))) {
      var url = m[0].replace(/[，。；、）)]+$/, "");
      var key = p.pan + "|" + url.split("?")[0];
      if (seen[key]) continue;
      seen[key] = 1;
      var pwd = "";
      var pwdM = /[?&](?:pwd|password)=([A-Za-z0-9]{4,8})/.exec(url);
      if (pwdM) pwd = pwdM[1];
      if (!pwd) {
        var tail = text.slice(m.index + m[0].length, m.index + m[0].length + 120);
        var tailM = /(?:提取码|访问码|密码|pwd)[：:\s]*([A-Za-z0-9]{4,8})/i.exec(tail);
        if (tailM) pwd = tailM[1];
      }
      out.push({ pan: p.pan, name: p.name, url: url, pwd: pwd });
    }
  });
  return out;
}

function panCookieFor(settings, pan) {
  if (pan === "quark") return smdlStr(settings.quarkCookie).trim();
  if (pan === "baidu") return smdlStr(settings.baiduCookie).trim();
  if (pan === "115") return smdlStr(settings.pan115Cookie).trim();
  return "";
}

function panPlayLink(payload) {
  return "smdl://pan-play/" + encodeURIComponent(JSON.stringify(payload));
}

function panEpisodeName(fileName, idx) {
  var name = smdlStr(fileName).replace(/\.[A-Za-z0-9]{2,5}$/, "").trim();
  return name || "第" + (idx + 1) + "集";
}

/* ---------------- 夸克驱动 ---------------- */

var QUARK_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) quark-cloud-drive/2.5.20 Chrome/100.0.4896.160 Electron/18.3.5.4-b478491100 Safari/537.36 Channel/pckk_other_ch";
var QUARK_API = "https://drive.quark.cn/1/clouddrive/";
var QUARK_QS = "pr=ucpro&fr=pc";

function quarkHeaders(cookie) {
  return { "User-Agent": QUARK_UA, Referer: "https://pan.quark.cn", Cookie: cookie };
}

async function quarkPost(cookie, path, body) {
  var resp = await Widget.http.post(QUARK_API + path, JSON.stringify(body || {}), {
    headers: Object.assign(quarkHeaders(cookie), { "Content-Type": "application/json" }),
  });
  return smdlParseData(resp) || {};
}

async function quarkGet(cookie, url) {
  var resp = await Widget.http.get(url, { headers: quarkHeaders(cookie) });
  return smdlParseData(resp) || {};
}

async function quarkShareFiles(cookie, link) {
  var idM = /pan\.quark\.cn\/s\/([^|#/?]+)/.exec(link.url);
  if (!idM) throw new Error("夸克分享链接无法识别");
  var shareId = idM[1];
  var tokenData = await quarkPost(cookie, "share/sharepage/token?" + QUARK_QS, {
    pwd_id: shareId,
    passcode: link.pwd || "",
  });
  var stoken = tokenData.data && tokenData.data.stoken;
  if (!stoken) {
    throw new Error("夸克分享 token 获取失败（Cookie 过期或提取码不对）：" +
      smdlStr(tokenData.message || tokenData.code));
  }
  var files = [];
  async function walk(pdirFid, folder) {
    var page = 1;
    var dirs = [];
    for (;;) {
      var url = QUARK_API + "share/sharepage/detail?" + QUARK_QS +
        "&pwd_id=" + shareId +
        "&stoken=" + encodeURIComponent(stoken) +
        "&pdir_fid=" + pdirFid +
        "&force=0&_page=" + page + "&_size=100&_sort=file_type:asc,file_name:asc";
      var data = await quarkGet(cookie, url);
      var list = data.data && data.data.list;
      if (!Array.isArray(list) || !list.length) break;
      list.forEach(function (f) {
        if (f.dir) dirs.push(f);
        else if (f.file && (f.obj_category === "video" || /\.iso$/i.test(f.file_name || ""))) {
          if ((f.size || 0) < 5 * 1024 * 1024) return;
          files.push({
            pan: "quark",
            name: (folder ? folder + "/" : "") + f.file_name,
            shareId: shareId,
            stoken: stoken,
            fid: f.fid,
            fidToken: f.share_fid_token || "",
          });
        }
      });
      var total = (data.metadata && data.metadata._total) || list.length;
      if (page * 100 >= total) break;
      page++;
    }
    for (var i = 0; i < dirs.length; i++) {
      await walk(dirs[i].fid, folder ? folder + "/" + dirs[i].file_name : dirs[i].file_name);
    }
  }
  await walk("0", "");
  return files;
}

async function quarkSaveFolder(cookie) {
  var folderName = "SMDL-Rex";
  var listUrl = QUARK_API + "file/sort?" + QUARK_QS +
    "&pdir_fid=0&_page=1&_size=200&_sort=file_type:asc,updated_at:desc";
  var data = await quarkGet(cookie, listUrl);
  var list = (data.data && data.data.list) || [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].file_name === folderName) return list[i].fid;
  }
  var created = await quarkPost(cookie, "file?" + QUARK_QS, {
    pdir_fid: "0", file_name: folderName, dir_path: "", dir_init_lock: false,
  });
  if (created.data && created.data.fid) return created.data.fid;
  throw new Error("夸克转存文件夹创建失败（Cookie 可能过期）");
}

async function quarkPlay(settings, payload) {
  var cookie = panCookieFor(settings, "quark");
  if (!cookie) throw new Error("请先在模块全局参数里填夸克 Cookie");
  var folderId = await quarkSaveFolder(cookie);
  var save = await quarkPost(cookie, "share/sharepage/save?" + QUARK_QS, {
    fid_list: [payload.fid],
    fid_token_list: [payload.fidToken || ""],
    to_pdir_fid: folderId,
    pwd_id: payload.shareId,
    stoken: payload.stoken || "",
    pdir_fid: "0",
    scene: "link",
  });
  var savedFid = "";
  if (save.data && save.data.task_id) {
    for (var i = 0; i < 6 && !savedFid; i++) {
      var task = await quarkGet(
        cookie,
        QUARK_API + "task?" + QUARK_QS + "&task_id=" + save.data.task_id + "&retry_index=" + i
      );
      var tops = task.data && task.data.save_as && task.data.save_as.save_as_top_fids;
      if (tops && tops.length) savedFid = tops[0];
      else await new Promise(function (r) { setTimeout(r, 1000); });
    }
  }
  if (!savedFid) throw new Error("夸克转存失败（空间不足或 Cookie 过期）");
  var headers = quarkHeaders(cookie);
  var resources = [];
  try {
    var dl = await quarkPost(cookie, "file/download?" + QUARK_QS, { fids: [savedFid] });
    var dlUrl = dl.data && dl.data[0] && dl.data[0].download_url;
    if (dlUrl) resources.push({ name: "夸克原画", url: dlUrl, customHeaders: headers });
  } catch (e) {}
  try {
    var play = await quarkPost(cookie, "file/v2/play?" + QUARK_QS, {
      fid: savedFid,
      resolutions: "normal,low,high,super,2k,4k",
      supports: "fmp4",
    });
    var vlist = (play.data && play.data.video_list) || [];
    var labels = { "4k": "夸克超清", "2k": "夸克蓝光", super: "夸克高清", high: "夸克标清", low: "夸克普画", normal: "夸克极速" };
    vlist.forEach(function (v) {
      if (v.accessable && v.video_info && v.video_info.url) {
        resources.push({
          name: labels[smdlStr(v.resolution).toLowerCase()] || "夸克转码",
          url: v.video_info.url,
          customHeaders: headers,
        });
      }
    });
  } catch (e) {}
  if (!resources.length) throw new Error("夸克未返回播放地址（转存成功但取链失败）");
  return resources;
}

/* ---------------- 百度驱动 ---------------- */

var BAIDU_WEB_UA = SMDL_UA;
var BAIDU_APP_UA = "netdisk;P2SP;2.2.91.136;android-android;";
var BAIDU_MEDIA_UA =
  "netdisk;1.4.2;22021211RC;android-android;12;JSbridge4.4.0;jointBridge;1.1.0;";

function baiduParseShare(link) {
  var m = /pan\.baidu\.com\/(?:s\/([^?&#]+)|share\/init\?surl=([^&]+))/.exec(link.url);
  if (!m) return null;
  var surl = m[1] || m[2];
  return {
    surl: surl,
    shorturl: surl.charAt(0) === "1" && surl.length > 1 ? surl.slice(1) : surl,
    pwd: link.pwd || "",
    url: link.url,
  };
}

function baiduCookieWithBdclnd(cookie, bdclnd) {
  if (!bdclnd) return cookie;
  var pair = "BDCLND=" + bdclnd;
  if (!cookie) return pair;
  if (/BDCLND=/.test(cookie)) return cookie.replace(/BDCLND=[^;]*/, pair);
  return cookie + "; " + pair;
}

async function baiduRandsk(cookie, share) {
  if (!share.pwd) return "";
  var body = "pwd=" + encodeURIComponent(share.pwd) + "&vcode=&vcode_str=";
  var resp = await Widget.http.post(
    "https://pan.baidu.com/share/verify?surl=" + share.shorturl +
      "&pwd=" + encodeURIComponent(share.pwd),
    body,
    {
      headers: {
        "User-Agent": BAIDU_WEB_UA,
        Referer: share.url,
        Cookie: cookie,
        "Content-Type": "application/x-www-form-urlencoded",
      },
    }
  );
  var data = smdlParseData(resp) || {};
  return data.randsk || "";
}

async function baiduSharePage(cookie, share, bdclnd, url) {
  var resp = await Widget.http.get(url, {
    headers: {
      "User-Agent": BAIDU_WEB_UA,
      Referer: "https://pan.baidu.com",
      Cookie: baiduCookieWithBdclnd(cookie, bdclnd),
    },
  });
  return smdlParseData(resp) || {};
}

async function baiduShareFiles(cookie, link) {
  var share = baiduParseShare(link);
  if (!share) throw new Error("百度分享链接无法识别");
  var bdclnd = await baiduRandsk(cookie, share);
  var files = [];
  var uk = "";
  var shareid = "";
  async function collect(url, folder) {
    var dirs = [];
    for (var page = 1; ; page++) {
      var pageUrl = url.replace(/([?&]page=)\d+/, "$1" + page);
      var data = await baiduSharePage(cookie, share, bdclnd, pageUrl);
      if (data.errno !== 0 || !Array.isArray(data.list)) {
        throw new Error("百度分享目录获取失败 errno=" + smdlStr(data.errno) +
          "（Cookie 过期或提取码不对）");
      }
      if (data.uk) uk = data.uk;
      if (data.share_id) shareid = data.share_id;
      data.list.forEach(function (f) {
        var cat = String(f.category);
        if (cat === "6") dirs.push(f);
        else if (cat === "1") {
          files.push({
            pan: "baidu",
            name: (folder ? folder + "/" : "") + (f.server_filename || smdlStr(f.path).split("/").pop()),
            path: f.path,
            uk: uk,
            shareid: shareid,
            fsid: f.fs_id || f.fsid,
            surl: share.surl,
            pwd: share.pwd,
          });
        }
      });
      if (data.list.length < 100) break;
    }
    for (var i = 0; i < dirs.length; i++) {
      var dirName = smdlStr(dirs[i].path).split("/").filter(Boolean).pop() || "";
      var subUrl = "https://pan.baidu.com/share/list?is_from_web=true&uk=" + uk +
        "&shareid=" + shareid +
        "&order=name&desc=0&showempty=0&view_mode=1&page=1&num=100&dir=" +
        encodeURIComponent(dirs[i].path) +
        "&channel=chunlei&web=1&app_id=250528";
      await collect(subUrl, folder ? folder + "/" + dirName : dirName);
    }
  }
  await collect(
    "https://pan.baidu.com/share/list?web=5&app_id=250528&desc=1&showempty=0&page=1&num=100&order=time&shorturl=" +
      share.shorturl + "&root=1&view_mode=1&channel=chunlei&web=1&clienttype=0",
    ""
  );
  files.forEach(function (f) { f.uk = uk; f.shareid = shareid; });
  return files;
}

async function baiduUid(cookie) {
  var resp = await Widget.http.get(
    "https://mbd.baidu.com/userx/v1/info/get?appname=baiduboxapp&fields=%5B%22uid%22%5D&tpl=netdisk",
    { headers: { "User-Agent": BAIDU_WEB_UA, Cookie: cookie } }
  );
  var data = smdlParseData(resp) || {};
  var uid = data.data && data.data.fields && data.data.fields.uid;
  if (!uid) throw new Error("百度 UID 获取失败（Cookie 里需要 BDUSS）");
  return uid;
}

async function baiduPlay(settings, payload) {
  var cookie = panCookieFor(settings, "baidu");
  if (!cookie) throw new Error("请先在模块全局参数里填百度 Cookie");
  var share = { surl: payload.surl, shorturl: payload.surl && payload.surl.charAt(0) === "1" ? payload.surl.slice(1) : payload.surl, pwd: payload.pwd || "", url: "https://pan.baidu.com/s/" + payload.surl };
  var headers = { "User-Agent": BAIDU_APP_UA, Referer: "https://pan.baidu.com/", Cookie: cookie };
  /* 先试 App 分享直链（不转存） */
  try {
    var randsk = await baiduRandsk(cookie, share);
    var uid = await baiduUid(cookie);
    var devuid = "73CED981D0F186D12BC18CAE1684FFD5|VSRCQTF6W";
    var time = String(Date.now());
    var bdussM = /BDUSS=([^;]+)/.exec(cookie);
    var bduss = bdussM ? bdussM[1] : "";
    var rand = smdlSha1(
      smdlSha1(bduss) + uid + "ebrcUYiuxaZv2XGu7KIYKxUrqfnOfpDF" + time + devuid +
        "11.30.2ae5821440fab5e1a61a025f014bd8972"
    );
    var url = "https://pan.baidu.com/share/list?shareid=" + payload.shareid +
      "&uk=" + payload.uk + "&fid=" + payload.fsid +
      "&sekey=" + encodeURIComponent(randsk) +
      "&origin=dlna&devuid=" + encodeURIComponent(devuid) +
      "&clienttype=1&channel=android_12_zhao_bd-netdisk_1024266h&version=11.30.2&time=" +
      time + "&rand=" + rand;
    var resp = await Widget.http.get(url, {
      headers: { "User-Agent": BAIDU_APP_UA, Cookie: baiduCookieWithBdclnd(cookie, randsk) },
    });
    var data = smdlParseData(resp) || {};
    if (data.errno === 0 && data.list && data.list[0] && data.list[0].dlink) {
      return [{ name: "百度原画", url: data.list[0].dlink, customHeaders: headers }];
    }
  } catch (e) {}
  /* 兜底：转存到自己网盘根目录后取 mediainfo 直链 */
  var bdclnd = await baiduRandsk(cookie, share);
  var transferBody =
    "from=" + encodeURIComponent(payload.uk) +
    "&shareid=" + encodeURIComponent(payload.shareid) +
    "&ondup=newcopy&path=%2F&fsidlist=" + encodeURIComponent("[" + payload.fsid + "]");
  var savedPath = "";
  for (var i = 0; i < 10 && !savedPath; i++) {
    var tresp = await Widget.http.post("https://pan.baidu.com/share/transfer", transferBody, {
      headers: {
        "User-Agent": "Android",
        Referer: "https://pan.baidu.com",
        Cookie: baiduCookieWithBdclnd(cookie, bdclnd),
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });
    var tdata = smdlParseData(tresp) || {};
    if (tdata.errno === 0 && tdata.extra && tdata.extra.list && tdata.extra.list[0]) {
      savedPath = tdata.extra.list[0].to || "";
    } else {
      await new Promise(function (r) { setTimeout(r, 1000); });
    }
  }
  if (!savedPath) throw new Error("百度转存失败（空间不足或 Cookie 过期）");
  var mresp = await Widget.http.get(
    "https://pan.baidu.com/api/mediainfo?type=M3U8_FLV_264_480&path=" +
      encodeURIComponent(savedPath.charAt(0) === "/" ? savedPath : "/" + savedPath) +
      "&clienttype=80&origin=dlna",
    {
      headers: {
        "User-Agent": BAIDU_MEDIA_UA,
        Referer: "https://pan.baidu.com",
        Cookie: baiduCookieWithBdclnd(cookie, bdclnd),
      },
    }
  );
  var mdata = smdlParseData(mresp) || {};
  var dlink = (mdata.info && mdata.info.dlink) || mdata.dlink;
  if (!dlink) throw new Error("百度转存成功但未取到播放直链");
  return [{ name: "百度原画", url: dlink, customHeaders: headers }];
}

/* ---------------- 115 驱动 ---------------- */

var PAN115_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 115Browser/36.0.0 Chromium/125.0";
var PAN115_VIDEO_EXT = ["mp4", "webm", "avi", "wmv", "flv", "mov", "mkv", "mpeg", "3gp", "ts", "m2ts", "iso", "rmvb", "m4v"];

function pan115ParseShare(link) {
  var m = /https:\/\/(?:115|anxia|115cdn)\.com\/s\/([A-Za-z0-9]+)(?:\?(?:password|pwd)=([A-Za-z0-9]+))?/.exec(link.url);
  if (!m) return null;
  return { shareCode: m[1], receiveCode: m[2] || link.pwd || "" };
}

async function pan115ShareFiles(cookie, link) {
  var share = pan115ParseShare(link);
  if (!share) throw new Error("115 分享链接无法识别");
  var files = [];
  var seenDir = {};
  async function walk(cid, folder) {
    if (seenDir[String(cid)]) return;
    seenDir[String(cid)] = 1;
    var dirs = [];
    var offset = 0;
    for (;;) {
      var url = "https://webapi.115.com/share/snap?share_code=" + share.shareCode +
        "&receive_code=" + encodeURIComponent(share.receiveCode) +
        "&cid=" + cid + "&limit=100&offset=" + offset;
      var resp = await Widget.http.get(url, {
        headers: { "User-Agent": PAN115_UA, Cookie: cookie, Referer: "https://115.com/" },
      });
      var data = smdlParseData(resp) || {};
      var snap = data.data || {};
      var list = snap.list;
      if (!Array.isArray(list) || !list.length) break;
      list.forEach(function (f) {
        if (Number(f.fc) === 0) dirs.push(f);
        else if (Number(f.fc) === 1) {
          var ext = smdlStr(f.n).split(".").pop().toLowerCase();
          if (PAN115_VIDEO_EXT.indexOf(ext) < 0) return;
          files.push({
            pan: "115",
            name: (folder ? folder + "/" : "") + f.n,
            shareCode: share.shareCode,
            receiveCode: share.receiveCode,
            fileId: f.fid,
          });
        }
      });
      offset += list.length;
      if (snap.count && offset >= Number(snap.count)) break;
      if (list.length < 100) break;
    }
    for (var i = 0; i < dirs.length; i++) {
      await walk(dirs[i].cid, folder ? folder + "/" + dirs[i].n : dirs[i].n);
    }
  }
  await walk("", "");
  return files;
}

/* 115 downurl 的 RSA + XOR 编解码（算法常量与上游一致，代码重写） */
var PAN115_KEY_TABLE = [240,229,105,174,191,220,191,138,26,69,232,190,125,166,115,184,222,143,231,196,69,218,134,196,155,100,139,20,106,180,241,170,56,1,53,158,38,105,44,134,0,107,79,165,54,52,98,166,42,150,104,24,242,74,253,189,107,151,143,77,143,137,19,183,108,142,147,237,14,13,72,62,215,47,136,216,254,254,126,134,80,149,79,209,235,131,38,52,219,102,123,156,126,157,122,129,50,234,182,51,222,58,169,89,52,102,59,170,186,129,96,72,185,213,129,156,248,108,132,119,255,84,120,38,95,190,232,30,54,159,52,128,92,69,44,155,118,213,27,143,204,195,184,245];
var PAN115_RSA_N =
  0x8686980c0f5a24c4b9d43020cd2c22703ff3f450756529058b1cf88f09b8602136477198a6e2683149659bd122c33592fdb5ad47944ad1ea4d36c6b172aad6338c3bb6ac6227502d010993ac967d1aef00f0c8e038de2e4d3bc2ec368af2e9f10a6f1eda4f7262f136420c07c331b871bf139f74f3010e3c4fe57df3afb71683n;
var PAN115_RSA_E = 0x10001n;
var PAN115_XOR_A = [141, 165, 165, 141];
var PAN115_XOR_B = [120, 6, 173, 76, 51, 134, 93, 24, 76, 1, 63, 70];

/* 与上游一致的异或对齐：先处理 length&3 的余数段，其余按 key 长度分块 */
function pan115Xor(bytes, key) {
  var out = new Uint8Array(bytes.length);
  var head = bytes.length & 3;
  for (var i = 0; i < bytes.length; i++) {
    var k = i < head ? i : (i - head) % key.length;
    out[i] = bytes[i] ^ key[k];
  }
  return out;
}
function pan115BytesToBig(bytes) {
  var v = 0n;
  for (var i = 0; i < bytes.length; i++) v = (v << 8n) | BigInt(bytes[i]);
  return v;
}
function pan115BigToBytes(v, len) {
  var out = new Uint8Array(len);
  for (var i = len - 1; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}
function pan115ModPow(base, exp, mod) {
  var result = 1n;
  base %= mod;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return result;
}
function pan115B64Encode(bytes) {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var out = "";
  for (var i = 0; i < bytes.length; i += 3) {
    var a = bytes[i];
    var b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    var c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += chars[a >> 2] + chars[((a & 3) << 4) | (b >> 4)];
    out += i + 1 < bytes.length ? chars[((b & 15) << 2) | (c >> 6)] : "=";
    out += i + 2 < bytes.length ? chars[c & 63] : "=";
  }
  return out;
}
function pan115B64Decode(text) {
  var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var clean = smdlStr(text).replace(/[^A-Za-z0-9+/=]/g, "");
  var out = [];
  for (var i = 0; i < clean.length; i += 4) {
    var a = chars.indexOf(clean[i]);
    var b = chars.indexOf(clean[i + 1]);
    var c = clean[i + 2] === "=" ? -1 : chars.indexOf(clean[i + 2]);
    var d = clean[i + 3] === "=" ? -1 : chars.indexOf(clean[i + 3]);
    out.push(((a << 2) | (b >> 4)) & 0xff);
    if (c >= 0) out.push((((b & 15) << 4) | (c >> 2)) & 0xff);
    if (d >= 0) out.push((((c & 3) << 6) | d) & 0xff);
  }
  return new Uint8Array(out);
}
function pan115EncodeData(jsonText) {
  var plain = new Uint8Array(smdlUtf8Bytes(jsonText));
  var padded = new Uint8Array(16 + plain.length);
  var xored = pan115Xor(pan115Xor(plain, PAN115_XOR_A).slice().reverse(), PAN115_XOR_B);
  padded.set(xored, 16);
  var out = new Uint8Array(Math.ceil(padded.length / 117) * 128);
  for (var i = 0, n = 0; i < padded.length; i += 117, n += 128) {
    var chunk = padded.subarray(i, Math.min(i + 117, padded.length));
    var block = new Uint8Array(128);
    block[0] = 0;
    block.fill(2, 1, 127 - chunk.length);
    block.set(chunk, 128 - chunk.length);
    var enc = pan115ModPow(pan115BytesToBig(block), PAN115_RSA_E, PAN115_RSA_N);
    out.set(pan115BigToBytes(enc, 128), n);
  }
  return pan115B64Encode(out);
}
function pan115DecodeData(b64) {
  var cipher = pan115B64Decode(b64);
  var plain = [];
  for (var i = 0; i < cipher.length; i += 128) {
    var chunk = cipher.subarray(i, Math.min(i + 128, cipher.length));
    var dec = pan115BigToBytes(
      pan115ModPow(pan115BytesToBig(chunk), PAN115_RSA_E, PAN115_RSA_N), 128
    );
    var start = dec.indexOf(0, 1);
    for (var j = start + 1; j < dec.length; j++) plain.push(dec[j]);
  }
  var bytes = new Uint8Array(plain);
  var key = new Uint8Array(12);
  var n = 12 * 11;
  for (var k = 0; k < 12; k++) {
    var s = bytes[k] + PAN115_KEY_TABLE[k * 12];
    key[k] = PAN115_KEY_TABLE[n] ^ (s & 0xff);
    n -= 12;
  }
  var body = pan115Xor(bytes.subarray(16), key).slice().reverse();
  var decoded = pan115Xor(body, PAN115_XOR_A);
  var text = "";
  for (var t = 0; t < decoded.length; t++) text += String.fromCharCode(decoded[t]);
  return decodeURIComponent(escape(text));
}

async function pan115Play(settings, payload) {
  var cookie = panCookieFor(settings, "115");
  if (!cookie) throw new Error("请先在模块全局参数里填 115 Cookie");
  var body = "data=" + encodeURIComponent(pan115EncodeData(JSON.stringify({
    share_code: payload.shareCode,
    receive_code: payload.receiveCode || "",
    file_id: String(payload.fileId),
  })));
  var resp = await Widget.http.post("https://pro.api.115.com/app/share/downurl", body, {
    headers: {
      "User-Agent": PAN115_UA,
      Referer: "https://115.com/",
      Origin: "https://115.com",
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookie,
    },
  });
  var data = smdlParseData(resp) || {};
  if (data.error && /登录/.test(data.error)) throw new Error("115 Cookie 已过期，请重新填");
  if (!data.data) throw new Error("115 未返回直链：" + smdlStr(data.error || data.state));
  var parsed = JSON.parse(pan115DecodeData(data.data));
  var url = parsed && parsed.url && parsed.url.url;
  if (!url) throw new Error("115 直链解析失败");
  return [{ name: "115原画", url: url, customHeaders: { "User-Agent": PAN115_UA, Cookie: cookie } }];
}

/* ---------------- 网盘站详情组装 ---------------- */

async function panShareFiles(settings, link) {
  var cookie = panCookieFor(settings, link.pan);
  if (link.pan === "quark") return quarkShareFiles(cookie, link);
  if (link.pan === "baidu") return baiduShareFiles(cookie, link);
  if (link.pan === "115") return pan115ShareFiles(cookie, link);
  return [];
}

async function panSiteDetail(settings, siteKey, vodId) {
  var siteName = siteKey === "muou" ? "木偶" : "玩偶";
  var path = siteKey === "muou"
    ? (/^\//.test(vodId) ? vodId : "/index.php/vod/detail/id/" + vodId + ".html")
    : "/index.php/voddetail/" + vodId + ".html";
  var r = await panSiteFetch(siteKey, siteKey === "muou" ? MUOU_BASES : WOGG_BASES, path);
  var html = r.html;
  var titleM = /class="page-title"[^>]*>([^<]+)/.exec(html) ||
    /<title>([^<]+)<\/title>/.exec(html);
  var title = titleM ? smdlStripTags(titleM[1]).replace(/[-_].*$/, "").trim() : siteName + "详情";
  var picM = /class="[^"]*lazyload[^"]*"[^>]*(?:data-src|src)="([^"]+)"/.exec(html) ||
    /property="og:image" content="([^"]+)"/.exec(html);
  var pic = panSiteAbsUrl(r.base, picM ? picM[1] : "");
  var descM = /class="video-info-content"[^>]*>([\s\S]*?)<\/div>/.exec(html) ||
    /剧情[：:]?\s*<\/[^>]+>\s*<[^>]+>([\s\S]*?)<\//.exec(html);
  var description = descM ? smdlStripTags(descM[1]) : "";
  var links = panParseLinks(html);
  return panLinksDetail(settings, {
    id: siteKey + "-" + vodId,
    title: title,
    pic: pic,
    description: description,
    genreTitle: siteName + " [网盘]",
    link: "smdl://" + siteKey + "/" + encodeURIComponent(vodId),
  }, links);
}

/* 网盘链接 -> 分集（木偶/玩偶/TG 共用）：没填 Cookie 给提示，填了列文件 */
async function panLinksDetail(settings, meta, links) {
  var episodes = [];
  var notes = [];
  if (!links.length) notes.push("没提取到网盘链接（页面结构可能变了）");
  for (var i = 0; i < links.length; i++) {
    var link = links[i];
    if (["quark", "baidu", "115"].indexOf(link.pan) < 0) {
      notes.push(link.name + "链接暂不支持播放：" + link.url);
      continue;
    }
    if (!panCookieFor(settings, link.pan)) {
      episodes.push({
        name: link.name + "：请先填 Cookie",
        link: "smdl://pan-notice/" + link.pan,
      });
      notes.push("在模块全局参数里填" + link.name + " Cookie 后重新打开详情，就能列出分集播放。");
      continue;
    }
    try {
      var files = await panShareFiles(settings, link);
      if (!files.length) {
        notes.push(link.name + "分享里没找到视频文件");
        continue;
      }
      files.forEach(function (f, idx) {
        episodes.push({
          name: link.name + "·" + panEpisodeName(f.name, idx),
          link: panPlayLink(f),
        });
      });
    } catch (e) {
      notes.push(link.name + "列文件失败：" + e.message);
      episodes.push({
        name: link.name + "：列文件失败，点看原因",
        link: "smdl://pan-notice/" + link.pan + "?msg=" + encodeURIComponent(e.message),
      });
    }
  }
  return {
    id: meta.id,
    type: "url",
    title: meta.title,
    coverUrl: meta.pic || "",
    posterPath: meta.pic || "",
    genreTitle: meta.genreTitle,
    description: [meta.description].concat(notes).filter(Boolean).join("\n"),
    mediaType: episodes.length > 1 ? "tv" : "movie",
    link: meta.link,
    episodeItems: smdlEpisodeItems(episodes, meta.id),
  };
}

async function panPlay(settings, payload) {
  if (payload.pan === "quark") return quarkPlay(settings, payload);
  if (payload.pan === "baidu") return baiduPlay(settings, payload);
  if (payload.pan === "115") return pan115Play(settings, payload);
  throw new Error("不支持的网盘类型：" + smdlStr(payload.pan));
}



/* ---------------- TG搜 / TG频道 ----------------
   tg搜：优先 tgsou 聚合搜索服务（SMDL tgsou 配置的 url/channelUsername
   思路，默认服务 tgsou.252035.xyz，返回 results 字符串数组），
   服务打不开时直连 t.me/s/<频道>?q=关键词 兜底。
   tg频道：直连 t.me/s/<频道> 公开预览页解析消息里的网盘链接。
   播放复用夸克/百度/115 驱动。未真机验证：tgsou 服务与 t.me
   在 Rex 网络下能否打开、频道是否仍活跃，都要实测。 */

var TG_CHANNELS = [
  "Quark_Movies", "NewQuark", "alyp_1", "clouddriveresources",
  "dianyingshare", "hdhhd21", "jdjdn1111", "leoziyuan", "PanjClub",
  "xiangxiunb", "yunpanchat", "yunpanqk", "alyp_4K_Movies",
  "alyp_Animation", "alyp_TV", "alyp_JLP",
];
var TGSOU_SERVICE = "https://tgsou.252035.xyz/";

/* 清洗用户填的 TG 频道：去掉 @、t.me 链接前缀、空白和重复，
   只留合法频道用户名（字母/数字/下划线） */
function tgParseChannelsInput(raw) {
  var out = [];
  var seen = {};
  smdlStr(raw).split(/[\s,，;；、|]+/).forEach(function (part) {
    var ch = part.trim()
      .replace(/^https?:\/\/(?:t\.me|telegram\.me)\//i, "")
      .replace(/^(?:t\.me|telegram\.me)\//i, "")
      .replace(/^@+/, "")
      .split(/[/?#]/)[0]
      .trim();
    if (!/^[A-Za-z0-9_]{3,64}$/.test(ch)) return;
    var key = ch.toLowerCase();
    if (seen[key]) return;
    seen[key] = 1;
    out.push(ch);
  });
  return out;
}

function tgUserChannels(settings) {
  return tgParseChannelsInput(settings && settings.tgChannels);
}

/* 用户填了用用户的，没填用预置 */
function tgEffectiveChannels(settings) {
  var user = tgUserChannels(settings);
  return user.length ? user : TG_CHANNELS.slice();
}

function tgItem(payload, genreTitle) {
  return {
    id: payload.id,
    type: "url",
    title: payload.title,
    coverUrl: payload.pic || "",
    posterPath: payload.pic || "",
    genreTitle: genreTitle,
    description: payload.description || "",
    link: "smdl://tg/" + encodeURIComponent(JSON.stringify(payload)),
  };
}

async function tgFetchHtml(url) {
  var resp = await Widget.http.get(url, {
    headers: { "User-Agent": SMDL_UA, "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8" },
  });
  var html = smdlStr(smdlParseData(resp));
  if (!html || (html.indexOf("tgme_widget_message") < 0 && html.indexOf("tgme_channel_info") < 0)) {
    throw new Error("TG 页面无内容（频道不存在或 t.me 打不开）");
  }
  return html;
}

/* 解析 t.me/s 频道页：只保留带网盘链接的消息 */
function tgParseMessages(html, channel, genreTitle) {
  var items = [];
  var seen = {};
  var chunks = smdlStr(html).split(/tgme_widget_message(?=[\s"])/);
  for (var i = 1; i < chunks.length; i++) {
    var chunk = chunks[i].slice(0, 12000);
    var postM = /data-post="([^"]+)"/.exec(chunk);
    var postId = postM ? postM[1].split("/").pop() : String(i);
    var links = panParseLinks(chunk.replace(/&amp;/g, "&"));
    if (!links.length) continue;
    var textM = /tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/.exec(chunk);
    var text = textM
      ? textM[1].split(/<br\s*\/?>/i).map(function (line) { return smdlStripTags(line); }).filter(Boolean).join("\n")
      : "";
    var title = (text.split("\n").filter(Boolean)[0] || ("TG 资源 " + postId)).slice(0, 80);
    var picM = /background-image:url\(['"]([^'"]+)['"]\)/.exec(chunk);
    var key = channel + "/" + postId;
    if (seen[key]) continue;
    seen[key] = 1;
    items.push(tgItem({
      id: "tg-" + channel + "-" + postId,
      title: title,
      pic: picM ? picM[1] : "",
      description: text.slice(0, 500),
      links: links,
    }, genreTitle));
  }
  return items;
}

function tgMinPostId(html) {
  var ids = [];
  var re = /data-post="[^"/]+\/(\d+)"/g;
  var m;
  while ((m = re.exec(html))) ids.push(parseInt(m[1], 10));
  return ids.length ? Math.min.apply(null, ids) : 0;
}

async function tgChannelList(channel, page, genreTitle) {
  var ch = smdlStr(channel).trim() || "Quark_Movies";
  var html = await tgFetchHtml("https://t.me/s/" + encodeURIComponent(ch));
  var p = Math.max(1, page || 1);
  while (p > 1) {
    var before = tgMinPostId(html);
    if (!before) break;
    html = await tgFetchHtml(
      "https://t.me/s/" + encodeURIComponent(ch) + "?before=" + before
    );
    p--;
  }
  return tgParseMessages(html, ch, genreTitle || "TG频道 [网盘]");
}

/* 「我的频道」：合并拉用户填的频道（最多 10 个）最新资源；
   没填则退回预置的 Quark_Movies */
async function tgCustomChannelList(settings, page) {
  var user = tgUserChannels(settings).slice(0, 10);
  if (!user.length) return tgChannelList("Quark_Movies", page);
  var jobs = user.map(function (ch) {
    return tgChannelList(ch, page, "TG频道 · " + ch)
      .catch(function (e) { return { __tgError: e }; });
  });
  var results = await Promise.all(jobs);
  var merged = [];
  var seen = {};
  var firstError = null;
  results.forEach(function (list) {
    if (list && list.__tgError) {
      if (!firstError) firstError = list.__tgError;
      return;
    }
    (list || []).forEach(function (it) {
      if (it && it.link && !seen[it.link]) {
        seen[it.link] = 1;
        merged.push(it);
      }
    });
  });
  if (!merged.length && firstError) throw firstError;
  return merged;
}

async function tgDirectSearch(keyword, genreTitle, settings) {
  var user = tgUserChannels(settings);
  var channels = user.length ? user.slice(0, 10) : TG_CHANNELS.slice(0, 8);
  var jobs = channels.map(function (ch) {
    return tgFetchHtml(
      "https://t.me/s/" + encodeURIComponent(ch) + "?q=" + encodeURIComponent(keyword)
    ).then(function (html) {
      return tgParseMessages(html, ch, genreTitle);
    }).catch(function () { return []; });
  });
  var results = await Promise.all(jobs);
  var merged = [];
  var seen = {};
  results.forEach(function (list) {
    list.forEach(function (it) {
      var key = it.title;
      if (!seen[key]) { seen[key] = 1; merged.push(it); }
    });
  });
  return merged;
}

/* tgsou 服务返回 {results:["...$$$id@pic$$name##id@pic$$name", ...]} */
function tgsouParseResults(data) {
  var items = [];
  var results = data && Array.isArray(data.results) ? data.results : [];
  results.forEach(function (entry) {
    var parts = smdlStr(entry).split("$$$");
    if (parts.length < 2 || !parts[1]) return;
    parts[1].split("##").forEach(function (seg) {
      var at = seg.indexOf("@");
      if (at < 0) return;
      var id = seg.slice(0, at);
      var rest = seg.slice(at + 1).split("$$");
      var pic = rest[0] || "";
      var name = smdlStripTags(rest.slice(1).join("$$") || "TG 资源");
      var links = panParseLinks(id + " " + name);
      if (!links.length) return;
      items.push(tgItem({
        id: "tgsou-" + items.length + "-" + links[0].url.split("/").pop(),
        title: name.slice(0, 80),
        pic: /^https?:\/\//.test(pic) ? pic : "",
        description: "",
        links: links,
      }, "TG搜 [网盘]"));
    });
  });
  return items;
}

async function tgsouSearch(keyword, settings) {
  var direct = await tgDirectSearch(keyword, "TG搜 [网盘]", settings);
  if (direct.length) return direct;
  try {
    var url = TGSOU_SERVICE + "?channelUsername=" + tgEffectiveChannels(settings).join(",") +
      "&pic=true&keyword=" + encodeURIComponent(keyword);
    var resp = await Widget.http.get(url, { headers: { "User-Agent": SMDL_UA } });
    var items = tgsouParseResults(smdlParseData(resp));
    if (items.length) return items;
  } catch (e) {}
  throw new Error("TG搜没搜到：t.me 直连无结果且聚合服务打不开（可能 t.me 被墙）");
}

async function tgDetail(settings, payload) {
  return panLinksDetail(settings, {
    id: payload.id || "tg-detail",
    title: payload.title || "TG 资源",
    pic: payload.pic || "",
    description: payload.description || "",
    genreTitle: "TG [网盘]",
    link: "smdl://tg/" + encodeURIComponent(JSON.stringify(payload)),
  }, payload.links || []);
}

/* ---------------- Rex 入口函数 ---------------- */

async function loadDefaultList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  if (settings.defaultSite === "jinpai") return jinpaiList("home", page);
  if (settings.defaultSite === "rebo") return reboList(page);
  if (settings.defaultSite === "dongpiandi") return dongpiandiList("", page);
  if (settings.defaultSite === "douban") return doubanList("movie", page);
  if (settings.defaultSite === "cms") return cmsList(settings, "", page);
  if (settings.defaultSite === "muou") return muouList("1", page);
  if (settings.defaultSite === "wogg") return woggList("1", page);
  if (settings.defaultSite === "tgsou") return tgsouSearch("电影", settings);
  if (settings.defaultSite === "tgchannel") return tgCustomChannelList(settings, page);
  return ikanbotList(settings, "movie", page);
}

async function loadIkanbotList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return ikanbotList(settings, smdlStr(params.category) || "movie", page);
}

async function loadJinpaiList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return jinpaiList(smdlStr(params.category) || "home", page);
}

async function loadCmsList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return cmsList(settings, smdlStr(params.category), page);
}

async function loadReboList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return reboList(page);
}

async function loadDongpiandiList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return dongpiandiList(smdlStr(params.category), page);
}

async function loadDoubanList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return doubanList(smdlStr(params.category) || "movie", page);
}

async function loadMuouList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return muouList(smdlStr(params.category) || "1", page);
}

async function loadWoggList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  return woggList(smdlStr(params.category) || "1", page);
}

async function loadTgsouList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  return tgsouSearch(smdlStr(params.category) || "电影", settings);
}

async function loadTgChannelList(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var page = Math.max(1, parseInt(params.page, 10) || 1);
  var category = smdlStr(params.category);
  if (!category || category === "__custom__") {
    return tgCustomChannelList(settings, page);
  }
  return tgChannelList(category, page);
}

function smdlSearchErrorItem(siteName, e) {
  return {
    id: "smdl-error-" + siteName,
    type: "url",
    title: siteName + "搜索失败：" + smdlStr(e && e.message).slice(0, 60),
    coverUrl: "", posterPath: "",
    genreTitle: siteName + " [网盘]",
    description: smdlStr(e && e.message),
    link: "smdl://error/" + encodeURIComponent(siteName),
  };
}

async function search(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var keyword = smdlStr(params.keyword || params.query).trim();
  if (!keyword) return [];
  try {
    if (typeof Widget !== "undefined" && Widget.storage && typeof Widget.storage.set === "function") {
      Widget.storage.set("smdl-rex-last-search", JSON.stringify({ keyword: keyword, ts: Date.now() }));
    }
  } catch (e) {}
  if (settings.aggregateSearch !== "enable") {
    if (settings.defaultSite === "jinpai") return jinpaiSearch(keyword);
    if (settings.defaultSite === "rebo") return reboSearch(keyword);
    if (settings.defaultSite === "dongpiandi") return dongpiandiSearch(keyword);
    if (settings.defaultSite === "douban") return doubanSearch(keyword);
    if (settings.defaultSite === "cms") return cmsSearch(settings, keyword);
    if (settings.defaultSite === "muou") return muouSearch(keyword);
    if (settings.defaultSite === "wogg") return woggSearch(keyword);
    if (settings.defaultSite === "tgsou") return tgsouSearch(keyword, settings);
    if (settings.defaultSite === "tgchannel") return tgDirectSearch(keyword, "TG频道 [网盘]", settings);
    return ikanbotSearch(settings, keyword);
  }
  var jobs = [
    ikanbotSearch(settings, keyword).catch(function () { return []; }),
    cmsSearch(settings, keyword).catch(function () { return []; }),
    jinpaiSearch(keyword).catch(function () { return []; }),
    reboSearch(keyword).catch(function () { return []; }),
    dongpiandiSearch(keyword).catch(function () { return []; }),
    doubanSearch(keyword).catch(function () { return []; }),
    muouSearch(keyword).catch(function (e) { return [smdlSearchErrorItem("木偶", e)]; }),
    woggSearch(keyword).catch(function (e) { return [smdlSearchErrorItem("玩偶", e)]; }),
    tgsouSearch(keyword, settings).catch(function (e) { return [smdlSearchErrorItem("TG搜", e)]; }),
  ];
  var results = await Promise.all(jobs);
  var merged = [];
  var seen = {};
  results.forEach(function (list) {
    (list || []).forEach(function (it) {
      if (it && it.link && !seen[it.link]) {
        seen[it.link] = 1;
        merged.push(it);
      }
    });
  });
  return merged;
}

async function loadDetail(link) {
  var settings = smdlSettings(null);
  var raw = smdlStr(link);
  var m;
  if ((m = /^smdl:\/\/ikanbot\/(.+)$/.exec(raw))) {
    return ikanbotDetail(settings, decodeURIComponent(m[1]));
  }
  if ((m = /^smdl:\/\/jinpai\/([^/?#]+)$/.exec(raw))) {
    return jinpaiDetail(settings, decodeURIComponent(m[1]));
  }
  if ((m = /^smdl:\/\/rebo\/([^/?#]+)$/.exec(raw))) {
    return reboDetail(settings, decodeURIComponent(m[1]));
  }
  if ((m = /^smdl:\/\/dongpiandi\/([^/?#]+)$/.exec(raw))) {
    return dongpiandiDetail(settings, decodeURIComponent(m[1]));
  }
  if ((m = /^smdl:\/\/douban\/([^/?#]+)(?:\?title=([^&]+))?$/.exec(raw))) {
    return doubanDetail(decodeURIComponent(m[1]), m[2] ? decodeURIComponent(m[2]) : "");
  }
  if ((m = /^smdl:\/\/(muou|wogg)\/(.+)$/.exec(raw))) {
    return panSiteDetail(settings, m[1], decodeURIComponent(m[2]));
  }
  if ((m = /^smdl:\/\/tg\/(.+)$/.exec(raw))) {
    return tgDetail(settings, JSON.parse(decodeURIComponent(m[1])));
  }
  if ((m = /^smdl:\/\/cms\/([^/?#]+)(?:\?api=([^&]+))?$/.exec(raw))) {
    var linkApi = m[2] ? decodeURIComponent(m[2]) : "";
    return cmsDetail(settings, decodeURIComponent(m[1]), linkApi);
  }
  return null;
}

/* ---------------- 详情页资源聚合（TMDB 上下文） ----------------
   Rex/Forward 详情页会把 tmdbId/type/season/episode（及 title/seriesName
   等片名字段，视客户端而定）传给每个 stream 模块的 loadResource 聚合
   「播放资源」。这里按片名搜木偶/玩偶/TG，网盘分享链接经夸克/百度/115
   驱动解析成最终直链返回（VideoResource 的 url 必须是可播地址）。 */

function smdlLastSearchKeyword() {
  try {
    if (typeof Widget !== "undefined" && Widget.storage && typeof Widget.storage.get === "function") {
      var raw = Widget.storage.get("smdl-rex-last-search");
      var saved = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (saved && saved.keyword && Date.now() - (saved.ts || 0) < 2 * 3600 * 1000) {
        return smdlStr(saved.keyword).trim();
      }
    }
  } catch (e) {}
  return "";
}

function smdlDetailTitle(params) {
  var fields = ["title", "seriesName", "name", "originalTitle", "originalName", "keyword", "query"];
  for (var i = 0; i < fields.length; i++) {
    var v = smdlStr(params[fields[i]]).trim();
    if (v) return v;
  }
  return smdlLastSearchKeyword();
}

/* 从搜索条目拿网盘分享链接：TG 条目 link 里就带，木偶/玩偶要抓详情页 */
async function smdlItemPanLinks(item) {
  var link = smdlStr(item && item.link);
  var m = /^smdl:\/\/tg\/(.+)$/.exec(link);
  if (m) {
    try { return JSON.parse(decodeURIComponent(m[1])).links || []; } catch (e) { return []; }
  }
  var m2 = /^smdl:\/\/(muou|wogg)\/(.+)$/.exec(link);
  if (m2) {
    var vodId = decodeURIComponent(m2[2]);
    var path = m2[1] === "muou"
      ? (/^\//.test(vodId) ? vodId : "/index.php/vod/detail/id/" + vodId + ".html")
      : "/index.php/voddetail/" + vodId + ".html";
    var r = await panSiteFetch(m2[1], m2[1] === "muou" ? MUOU_BASES : WOGG_BASES, path);
    return panParseLinks(r.html);
  }
  return [];
}

/* 按集号挑文件：匹配 E##/第#集/EP##，电影或匹配不到取第一个 */
function smdlPickPanFile(files, episode) {
  if (!files.length) return null;
  var ep = parseInt(episode, 10) || 0;
  if (ep > 0 && files.length > 1) {
    var pats = [
      new RegExp("[Ee][Pp]?0*" + ep + "(?![0-9])"),
      new RegExp("第0*" + ep + "[集话話]"),
      new RegExp("(?<![0-9])0*" + ep + "(?![0-9])"),
    ];
    for (var p = 0; p < pats.length; p++) {
      for (var i = 0; i < files.length; i++) {
        if (pats[p].test(smdlStr(files[i].name))) return files[i];
      }
    }
    if (ep <= files.length) return files[ep - 1];
  }
  return files[0];
}

async function smdlDetailResources(settings, params) {
  var title = smdlDetailTitle(params);
  if (!title) return [];
  var episode = params.episode != null ? params.episode : params.episodeNumber;
  var siteJobs = [
    { name: "木偶", job: muouSearch(title) },
    { name: "玩偶", job: woggSearch(title) },
    { name: "TG", job: tgsouSearch(title, settings) },
  ];
  var settled = await Promise.all(siteJobs.map(function (s) {
    return s.job.then(
      function (items) { return { name: s.name, items: items || [] }; },
      function (e) { return { name: s.name, items: [], error: smdlStr(e && e.message) }; }
    );
  }));
  var candidates = [];
  var seenShare = {};
  var siteNotes = [];
  for (var i = 0; i < settled.length; i++) {
    var site = settled[i];
    if (site.error) { siteNotes.push(site.name + "：" + site.error.slice(0, 50)); continue; }
    var top = site.items.slice(0, 2);
    for (var j = 0; j < top.length; j++) {
      var links = [];
      try { links = await smdlItemPanLinks(top[j]); }
      catch (e) { siteNotes.push(site.name + "详情：" + smdlStr(e.message).slice(0, 50)); continue; }
      links.forEach(function (link) {
        if (["quark", "baidu", "115"].indexOf(link.pan) < 0) return;
        var key = link.pan + "|" + link.url.split("?")[0];
        if (seenShare[key]) return;
        seenShare[key] = 1;
        candidates.push({ source: site.name, itemTitle: top[j].title || title, link: link });
      });
    }
  }
  if (!candidates.length) {
    throw new Error("SMDL 网盘/TG 没搜到「" + title + "」" +
      (siteNotes.length ? "（" + siteNotes.join("；") + "）" : ""));
  }
  /* 有 Cookie 的先解析，最多试 6 条，避免详情页等太久 */
  candidates.sort(function (a, b) {
    return (panCookieFor(settings, b.link.pan) ? 1 : 0) - (panCookieFor(settings, a.link.pan) ? 1 : 0);
  });
  var resources = [];
  var failNotes = [];
  var tried = candidates.slice(0, 6);
  var results = await Promise.all(tried.map(function (c) {
    if (!panCookieFor(settings, c.link.pan)) {
      return Promise.resolve({ note: c.source + "·" + c.link.name + "：请先填" + c.link.name + " Cookie" });
    }
    return panShareFiles(settings, c.link).then(function (files) {
      var file = smdlPickPanFile(files, episode);
      if (!file) return { note: c.source + "·" + c.link.name + "：分享里没视频文件" };
      return panPlay(settings, file).then(function (res) {
        return {
          resources: (res || []).map(function (r) {
            return {
              name: c.source + "·" + r.name + "·" + panEpisodeName(file.name, 0).slice(0, 40),
              description: c.itemTitle,
              url: r.url,
              customHeaders: r.customHeaders || r.headers,
            };
          }),
        };
      });
    }).catch(function (e) {
      return { note: c.source + "·" + c.link.name + "：" + smdlStr(e.message).slice(0, 60) };
    });
  }));
  results.forEach(function (r) {
    if (r.resources) resources = resources.concat(r.resources);
    else if (r.note) failNotes.push(r.note);
  });
  if (!resources.length) {
    throw new Error("SMDL 搜到 " + candidates.length + " 条网盘资源但播不了：" +
      failNotes.slice(0, 3).join("；"));
  }
  return resources;
}

async function loadResource(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var link = smdlStr(params.link);
  var m = /^smdl:\/\/jinpai-play\/([^/]+)\/(.+)$/.exec(link);
  if (m) {
    var resources = await jinpaiEpisodeResources(
      settings,
      decodeURIComponent(m[1]),
      decodeURIComponent(m[2])
    );
    if (resources.length) return resources;
    throw new Error("金牌未返回播放地址");
  }
  var m2 = /^smdl:\/\/rebo-play\/(.+)$/.exec(link);
  if (m2) return reboResolve(decodeURIComponent(m2[1]));
  var m3 = /^smdl:\/\/dongpiandi-play\/([^/]+)\/(.+)$/.exec(link);
  if (m3) return dongpiandiResolve(m3[1], decodeURIComponent(m3[2]));
  var m4 = /^smdl:\/\/pan-play\/(.+)$/.exec(link);
  if (m4) return panPlay(settings, JSON.parse(decodeURIComponent(m4[1])));
  var m5 = /^smdl:\/\/pan-notice\/([^/?#]+)(?:\?msg=([^&]+))?$/.exec(link);
  if (m5) {
    var panNames = { quark: "夸克", baidu: "百度", "115": "115" };
    throw new Error(
      m5[2]
        ? decodeURIComponent(m5[2])
        : "请先在模块全局参数里填" + (panNames[m5[1]] || m5[1]) + " Cookie，再重新打开详情"
    );
  }
  var isDetailContext = params.tmdbId != null || params.imdbId != null ||
    params.title || params.seriesName || params.season != null || params.episode != null ||
    params.seasonNumber != null || params.episodeNumber != null;
  if (isDetailContext) return smdlDetailResources(settings, params);
  var url = smdlStr(params.videoUrl) || (/^https?:\/\//.test(link) ? link : "");
  if (url) return [{ name: "直链", url: url }];
  return [];
}
