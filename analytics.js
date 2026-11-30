/* 匿名访问统计
 *
 * 默认关闭：data.js 里 ANALYTICS.provider 是 "none" 时，本文件不注入任何脚本、不发任何请求。
 * 用户在「怎么用 → 数据与统计」里勾选「不参与统计」后，立即停止上报。
 *
 * 只上报操作名称和少量枚举值（页面、工具 id、复制类型），
 * 不上报提示词正文、项目名、组合内容等任何用户输入。
 */
const LS_OPT_OUT = "rf:noTrack";

let cfg = { provider: "none", id: "", host: "" };
let active = false;
let pending = []; // 脚本还没加载完时先攒着
let flushTimer = null;

const dnt = () =>
  navigator.doNotTrack === "1" || window.doNotTrack === "1" || navigator.msDoNotTrack === "1";

export function isOptedOut() {
  try {
    return localStorage.getItem(LS_OPT_OUT) === "1";
  } catch {
    return false;
  }
}

export function setOptOut(v) {
  try {
    localStorage.setItem(LS_OPT_OUT, v ? "1" : "0");
  } catch {}
  if (v) {
    active = false; // 关闭：立刻停发
    pending = [];
  } else if (cfg.provider !== "none" && cfg.id) {
    location.reload(); // 打开：重新加载一次，确保脚本注入
  }
}

/* 各家脚本还没就绪时，先占位一个可用的全局对象，事件不会丢 */
function stubGlobals() {
  if (cfg.provider === "baidu" && !window._hmt) window._hmt = [];
  if (cfg.provider === "ga4") {
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) window.gtag = function () { window.dataLayer.push(arguments); };
  }
  if (cfg.provider === "clarity" && !window.clarity) {
    window.clarity = function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
  }
}

function inject() {
  const { provider, id, host } = cfg;
  const add = (src, extra) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    if (extra) extra(s);
    document.head.appendChild(s);
  };

  if (provider === "baidu") {
    stubGlobals();
    add(`https://hm.baidu.com/hm.js?${encodeURIComponent(id)}`);
  } else if (provider === "umami") {
    const src = `${String(host || "").replace(/\/+$/, "")}/script.js`;
    add(src, (s) => {
      s.defer = true;
      s.dataset.websiteId = id;
    });
    // 每 800ms 尝试冲一次，最多 15 秒
    let tries = 0;
    flushTimer = setInterval(() => {
      if (flushUmami()) clearInterval(flushTimer);
      if (++tries > 19) clearInterval(flushTimer);
    }, 800);
  } else if (provider === "ga4") {
    stubGlobals();
    add(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
    window.gtag("js", new Date());
    window.gtag("config", id, { anonymize_ip: true });
  } else if (provider === "clarity") {
    stubGlobals();
    add(`https://www.clarity.ms/tag/${encodeURIComponent(id)}`);
  } else if (provider === "cloudflare") {
    // Cloudflare Web Analytics 的脚本由 CF 自动注入，这里不发自定义事件
  }
}

function flushUmami() {
  if (window.umami && typeof window.umami.track === "function" && window.umami.q === undefined) {
    pending.forEach(([e, p]) => {
      try { window.umami.track(e, p); } catch {}
    });
    pending = [];
    return true;
  }
  return false;
}

export function initAnalytics(config = {}) {
  cfg = { ...cfg, ...config };
  if (isOptedOut() || dnt() || cfg.provider === "none" || !cfg.id) {
    active = false;
    if (cfg.provider !== "none" && !cfg.id) console.info("[统计] 已开启 provider 但没填 id，暂不上报");
    return;
  }
  active = true;
  inject();
}

export function track(event, props = {}) {
  if (!active) return;
  try {
    const { provider } = cfg;
    if (provider === "baidu") {
      (window._hmt = window._hmt || []).push(["_trackEvent", "render-fast", event, JSON.stringify(props)]);
    } else if (provider === "umami") {
      if (!flushUmami()) pending.push([event, props]);
    } else if (provider === "ga4") {
      window.gtag && window.gtag("event", event, props);
    } else if (provider === "clarity") {
      window.clarity && window.clarity("event", event);
    }
  } catch {}
}

export function trackPage(route) {
  track("page_view", { route });
}
