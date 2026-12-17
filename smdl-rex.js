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
 * SMDL 其余站点未包含，原因见仓库说明/报告：网盘站与网盘搜索站需要
 * 夸克/百度/115 等账号 Cookie + 网盘转存/直链驱动（且 Rex 无本地代理）；
 * 瓜子/橘枳/皮库/小鹿/小鸡/咕噜等是加密 App 协议（RSA/ECDH/AES/
 * protobuf 会话），纯 JS 复刻成本高且未验证；Bili 播放是 DASH 音视频
 * 分离需本地代理合并；直播需本地代理转封装。
 *
 * 仅供个人实测学习，请勿公开分发或商用。
 */

WidgetMetadata = {
  id: "catvod.smdl.rex",
  title: "SMDL 神秘猫源",
  description: "SMDL 可转换影视站 Rex 版：爱看 / 金牌 / 热播 / 懂片帝 / 豆瓣推荐 / CMS 采集，点进模块可设置全局参数。仅供个人实测。",
  author: "Darklessing (SMDL) / Rex 转换",
  site: "https://github.com/Darklessing/catvod",
  version: "1.1.0",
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
      ],
    },
    {
      name: "aggregateSearch",
      title: "是否启用聚合搜索",
      type: "enumeration",
      description: "启用时搜索同时查爱看、金牌、热播、懂片帝、豆瓣、CMS 并合并结果；关闭时只查默认站点",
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
  var keys = ["qualityLabel", "manualDomain", "customCmsApi", "defaultSite", "aggregateSearch", "prefetchCount"];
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
    var keys = ["qualityLabel", "manualDomain", "customCmsApi", "defaultSite", "aggregateSearch", "prefetchCount"];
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

async function search(params) {
  params = params || {};
  smdlSaveSettings(params);
  var settings = smdlSettings(params);
  var keyword = smdlStr(params.keyword || params.query).trim();
  if (!keyword) return [];
  if (settings.aggregateSearch !== "enable") {
    if (settings.defaultSite === "jinpai") return jinpaiSearch(keyword);
    if (settings.defaultSite === "rebo") return reboSearch(keyword);
    if (settings.defaultSite === "dongpiandi") return dongpiandiSearch(keyword);
    if (settings.defaultSite === "douban") return doubanSearch(keyword);
    if (settings.defaultSite === "cms") return cmsSearch(settings, keyword);
    return ikanbotSearch(settings, keyword);
  }
  var jobs = [
    ikanbotSearch(settings, keyword).catch(function () { return []; }),
    cmsSearch(settings, keyword).catch(function () { return []; }),
    jinpaiSearch(keyword).catch(function () { return []; }),
    reboSearch(keyword).catch(function () { return []; }),
    dongpiandiSearch(keyword).catch(function () { return []; }),
    doubanSearch(keyword).catch(function () { return []; }),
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
  if ((m = /^smdl:\/\/cms\/([^/?#]+)(?:\?api=([^&]+))?$/.exec(raw))) {
    var linkApi = m[2] ? decodeURIComponent(m[2]) : "";
    return cmsDetail(settings, decodeURIComponent(m[1]), linkApi);
  }
  return null;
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
  var url = smdlStr(params.videoUrl) || (/^https?:\/\//.test(link) ? link : "");
  if (url) return [{ name: "直链", url: url }];
  return [];
}
