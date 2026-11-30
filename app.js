// 出图加速器 · 单页应用（无构建、无依赖）
import { TOOLS, CHIP_GROUPS, NEGATIVES, PRESETS, FLOW_STEPS, ANALYTICS } from "./data.js";
import { initAnalytics, track, trackPage, isOptedOut, setOptOut } from "./analytics.js";

/* ---------------- 极简模板系统（转义 + 可信标记） ---------------- */
class Safe {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const asHtml = (v) => {
  if (v instanceof Safe) return v.s;
  if (Array.isArray(v)) return v.map((x) => (x instanceof Safe ? x.s : esc(x))).join("");
  return v === null || v === undefined ? "" : esc(v);
};
/** 可信模板：模板本身是 HTML，插值默认转义。返回 Safe。 */
function tpl(strings, ...vals) {
  const out = strings.reduce((acc, s, i) => (i === 0 ? s : acc + asHtml(vals[i - 1]) + s), "");
  return new Safe(out);
}
/** 预构造的 HTML 片段 */
const raw = (s) => new Safe(String(s ?? ""));
const join = (arr) => new Safe(arr.map((x) => (x instanceof Safe ? x.s : esc(x))).join(""));

/* ---------------- 图标 ---------------- */
const ICON = {
  wand: '<path d="M15 4l5 5L8 21H3v-5z"/><path d="M13 6l5 5"/><path d="M5 3v3M3.5 4.5h3M19 15v3M17.5 16.5h3"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  plug: '<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 0 1-12 0z"/><path d="M12 17v4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  book: '<path d="M5 4.5h8a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M19 4.5h-4v15.5h2a2 2 0 0 0 2-2z"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="12" rx="2"/><path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-9a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13.5h9l1-13.5"/>',
  check: '<path d="M4.5 12.5l5 5 10-11"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  menu: '<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
};
const ico = (n, s = 16) => raw(`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ""}</svg>`);

/* ---------------- 状态 ---------------- */
const LS = {
  tools: "rf:tools",
  hist: "rf:history",
  sel: "rf:selection",
  proj: "rf:project",
  lang: "rf:lang",
};
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const state = {
  route: "workbench",
  lang: load(LS.lang, "zh"),
  ratio: "4:5",
  sel: load(LS.sel, { type: "res", style: ["modern"], material: ["paint"], light: "morning", lens: "eye", mood: ["clean"], quality: ["photo", "8k"] }),
  neg: ["text", "watermark", "distort"],
  project: load(LS.proj, { name: "", floors: "", extra: "" }),
  tools: mergeTools(load(LS.tools, {})),
  history: load(LS.hist, []),
  presetTab: "all",
};

function mergeTools(overrides) {
  return TOOLS.map((t) => {
    const merged = { ...t, ...(overrides[t.id] || {}) };
    // 默认有网址、但本地存了个空值时，优先用默认，避免把预置网址弄丢
    if (!merged.url && t.url) merged.url = t.url;
    return merged;
  });
}
function saveTools() {
  const ov = {};
  state.tools.forEach((t) => { ov[t.id] = { url: t.url, name: t.name }; });
  save(LS.tools, ov);
}

/* ---------------- 提示词生成 ---------------- */
const group = (id) => CHIP_GROUPS.find((g) => g.id === id);
const opt = (gid, oid) => group(gid)?.options.find((o) => o.id === oid);
const optsOf = (gid) => (state.sel[gid] || []).map((oid) => opt(gid, oid)).filter(Boolean);

function buildPrompt() {
  if (state.lang === "en") return buildEn();
  return buildZh();
}
function buildZh() {
  const parts = [];
  const t = opt("type", state.sel.type);
  parts.push((t?.zh || "建筑") + "效果图");
  if (state.project.floors) parts.push(`共 ${state.project.floors} 层`);
  const st = optsOf("style").map((o) => o.zh);
  if (st.length) parts.push(st.join("、") + "风格");
  const mt = optsOf("material").map((o) => o.zh);
  if (mt.length) parts.push(mt.join("、"));
  const lt = opt("light", state.sel.light);
  if (lt) parts.push(lt.zh);
  const ln = opt("lens", state.sel.lens);
  if (ln) parts.push(ln.zh);
  const md = optsOf("mood").map((o) => o.zh);
  if (md.length) parts.push(md.join("，"));
  if (state.project.extra.trim()) parts.push(state.project.extra.trim());
  const q = optsOf("quality").map((o) => o.zh);
  if (q.length) parts.push(q.join("，"));
  if (state.ratio) parts.push(`画面比例 ${state.ratio}`);
  return parts.join("，") + "。";
}
function buildEn() {
  const parts = [];
  const t = opt("type", state.sel.type);
  parts.push((t?.en || "architecture") + " rendering");
  if (state.project.floors) parts.push(`${state.project.floors} storeys`);
  const st = optsOf("style").map((o) => o.en);
  if (st.length) parts.push(st.join(", "));
  const mt = optsOf("material").map((o) => o.en);
  if (mt.length) parts.push(mt.join(", "));
  const lt = opt("light", state.sel.light);
  if (lt) parts.push(lt.en);
  const ln = opt("lens", state.sel.lens);
  if (ln) parts.push(ln.en);
  const md = optsOf("mood").map((o) => o.en);
  if (md.length) parts.push(md.join(", "));
  if (state.project.extra.trim()) parts.push(state.project.extra.trim());
  const q = optsOf("quality").map((o) => o.en);
  if (q.length) parts.push(q.join(", "));
  if (state.ratio) parts.push(`aspect ratio ${state.ratio}`);
  return parts.join(", ") + ".";
}
function buildNegative() {
  const list = state.neg.map((id) => NEGATIVES.find((n) => n.id === id)).filter(Boolean);
  if (!list.length) return "";
  return list.map((n) => (state.lang === "en" ? n.en : n.zh)).join(state.lang === "en" ? ", " : "、");
}
function fullText() {
  const p = buildPrompt();
  const n = buildNegative();
  return n ? `${p}\n负面提示词：${n}` : p;
}

/* ---------------- 通用 UI ---------------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const view = $("#view");

function toast(msg, tone = "") {
  const wrap = $("#toasts");
  const el = document.createElement("div");
  el.className = "toast " + tone;
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transition = "opacity .2s"; setTimeout(() => el.remove(), 220); }, 2200);
}

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch { return false; }
  }
}

function pushHistory(label) {
  const item = {
    id: "h" + Date.now(),
    ts: new Date().toISOString(),
    label: label || (opt("type", state.sel.type)?.zh || "组合"),
    zh: buildZh(),
    en: buildEn(),
    neg: buildNegative(),
  };
  state.history.unshift(item);
  state.history = state.history.slice(0, 40);
  save(LS.hist, state.history);
}

function modal({ title, body, footer, onMount }) {
  const bd = $("#backdrop");
  $("#modal-title").textContent = title;
  $("#modal-body").innerHTML = body;
  $("#modal-foot").innerHTML = footer || "";
  bd.hidden = false;
  const close = () => { bd.hidden = true; };
  $("#modal-x").onclick = close;
  bd.onclick = (e) => { if (e.target === bd) close(); };
  $$("#modal-foot [data-close]").forEach((b) => (b.onclick = close));
  if (onMount) onMount($("#modal") || $(".modal"), close);
}

const fmtTime = (iso) => {
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/* ---------------- 页面：工作台 ---------------- */
function pageWorkbench() {
  const t = opt("type", state.sel.type);
  return tpl`
  <div class="toolstrip">
    ${join(state.tools.map((tool) => tpl`
      <div class="tool-card ${tool.url ? "" : "unset"}" data-tool="${tool.id}">
        <div class="nm"><span class="dot"></span>${tool.name}</div>
        <div class="bs">${tool.best}</div>
        <div class="go">${tool.url ? "点击：复制提示词并打开 →" : "点击设置网址 →"}</div>
        <div class="more" data-toolset="${tool.id}">${ico("more", 14)}</div>
      </div>`))}
  </div>

  <div class="wb">
    <div class="card">
      <div class="card-head"><span class="idx">01</span><h3>项目</h3></div>
      <div class="pad" style="display:flex;flex-direction:column;gap:10px">
        <label class="field">项目名（只用于记录，不会写进提示词）
          <input class="input" id="p-name" placeholder="如：合肥师范宿舍" value="${state.project.name}">
        </label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <label class="field">层数
            <input class="input" id="p-floors" placeholder="11" value="${state.project.floors}">
          </label>
          <label class="field">比例
            <select class="select" id="p-ratio">
              ${["4:5", "3:4", "16:9", "4:3", "1:1", "9:16"].map((r) => tpl`<option ${r === state.ratio ? "selected" : ""}>${r}</option>`)}
            </select>
          </label>
        </div>
        <label class="field">补充描述（可选，直接进提示词）
          <textarea class="textarea" id="p-extra" rows="2" placeholder="如：屋顶有设备层，首层架空">${state.project.extra}</textarea>
        </label>
        <hr class="hr">
        <div class="tiny muted" style="line-height:1.7">提示词里不写项目名，避免模型把字画到图上。</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <span class="idx">02</span><h3>拼提示词</h3>
        <span class="sp"></span>
        <div class="tabs lang-tabs">
          <span class="thumb" style="transform:translateX(${state.lang === "en" ? "100%" : "0"})"></span>
          <button class="${state.lang === "zh" ? "on" : ""}" data-lang="zh">中文</button>
          <button class="${state.lang === "en" ? "on" : ""}" data-lang="en">EN</button>
        </div>
      </div>
      <div class="pad">
        ${join(CHIP_GROUPS.map((g) => tpl`
          <div class="grp" data-grp="${g.id}">
            <div class="grp-h"><b>${g.name}</b><span>${g.hint}</span><span class="clr" data-clear="${g.id}">清空</span></div>
            <div class="opts">
              ${join(g.options.map((o) => tpl`<span class="opt" data-g="${g.id}" data-o="${o.id}">${state.lang === "en" ? o.en : o.zh}</span>`))}
            </div>
          </div>`))}
        <div class="grp">
          <div class="grp-h"><b>负面词</b><span>这些内容明确不要</span><span class="clr" data-clear="neg">清空</span></div>
          <div class="opts">
            ${join(NEGATIVES.map((n) => tpl`<span class="opt neg" data-neg="${n.id}">${state.lang === "en" ? n.en : n.zh}</span>`))}
          </div>
        </div>
      </div>
      <div style="padding:0 14px 14px">
        <div class="preview" id="preview"></div>
        <div class="preview-meta">
          <span>比例 <b id="pv-ratio">${state.ratio}</b></span>
          <span>字数 <b id="pv-len">0</b></span>
          <span>在工具里记得选同样的比例</span>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">
          <button class="btn primary" id="copy-all" style="flex:1;min-width:130px">${ico("copy")}复制完整提示词</button>
          <button class="btn" id="copy-zh" style="flex:1;min-width:100px">只复制中文</button>
          <button class="btn" id="copy-en" style="flex:1;min-width:100px">只复制英文</button>
        </div>
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:14px">
      <div class="card">
        <div class="card-head"><span class="idx">03</span><h3>最近</h3><span class="sp"></span><span class="tiny muted" id="hist-count">${state.history.length}</span></div>
        <div class="pad">
          <div class="hist" id="hist"></div>
        </div>
      </div>
      <div class="card pad" style="font-size:12px;color:var(--text2);line-height:1.75">
        <div style="display:flex;gap:7px;align-items:flex-start;margin-bottom:6px"><span style="color:var(--accent2)">${ico("bulb", 15)}</span><b style="color:var(--text)">为什么这样拼</b></div>
        模型对「可数的东西」最敏感：层数、开间、材质名、镜头高度。所以这些必须写成词，而不是形容词。
      </div>
    </div>
  </div>`;
}

function bindWorkbench() {
  // 工具卡：点击 = 复制 + 打开
  $$(".tool-card").forEach((el) => {
    el.onclick = async (e) => {
      if (e.target.closest("[data-toolset]")) return;
      await bridge(el.dataset.tool);
    };
  });
  $$("[data-toolset]").forEach((el) => {
    el.onclick = (e) => { e.stopPropagation(); openToolSettings(el.dataset.toolset); };
  });

  // chips
  $$(".opt[data-g]").forEach((el) => {
    el.onclick = () => toggleChip(el.dataset.g, el.dataset.o);
  });
  $$(".opt[data-neg]").forEach((el) => {
    el.onclick = () => {
      const id = el.dataset.neg;
      const i = state.neg.indexOf(id);
      if (i >= 0) state.neg.splice(i, 1); else state.neg.push(id);
      el.classList.toggle("on", i < 0);
      refreshPreview();
    };
  });
  $$("[data-clear]").forEach((el) => {
    el.onclick = () => {
      const g = el.dataset.clear;
      if (g === "neg") state.neg = [];
      else state.sel[g] = CHIP_GROUPS.find((x) => x.id === g).multi ? [] : null;
      syncChips();
      refreshPreview();
    };
  });

  // 语言
  $$("[data-lang]").forEach((b) => {
    b.onclick = () => {
      state.lang = b.dataset.lang;
      save(LS.lang, state.lang);
      render();
    };
  });

  // 项目输入
  const bindProj = (id, key, num) => {
    const el = $("#" + id);
    if (!el) return;
    el.oninput = () => {
      state.project[key] = num ? el.value.replace(/[^\d]/g, "").slice(0, 3) : el.value;
      save(LS.proj, state.project);
      refreshPreview();
      if (num && el.value !== state.project[key]) el.value = state.project[key];
    };
  };
  bindProj("p-name", "name");
  bindProj("p-floors", "floors", true);
  bindProj("p-extra", "extra");
  $("#p-ratio").onchange = (e) => {
    state.ratio = e.target.value;
    $("#pv-ratio").textContent = state.ratio;
    save(LS.proj, state.project);
  };

  // 复制
  $("#copy-all").onclick = async () => {
    const ok = await copy(fullText());
    if (ok) { track("copy_prompt", { what: "all" }); pushHistory(); renderHistory(); flashDone($("#copy-all")); toast("已复制：提示词 + 负面词", "ok"); }
    else toast("复制失败，请手动选择预览框文字", "bad");
  };
  $("#copy-zh").onclick = async () => {
    const ok = await copy(buildZh());
    if (ok) { track("copy_prompt", { what: "zh" }); pushHistory(); renderHistory(); flashDone($("#copy-zh")); toast("已复制中文提示词", "ok"); }
  };
  $("#copy-en").onclick = async () => {
    const ok = await copy(buildEn());
    if (ok) { track("copy_prompt", { what: "en" }); pushHistory(); renderHistory(); flashDone($("#copy-en")); toast("已复制英文提示词", "ok"); }
  };

  syncChips();
  refreshPreview();
  renderHistory();
}

function toggleChip(gid, oid) {
  const g = group(gid);
  if (!g) return;
  if (g.multi) {
    const arr = state.sel[gid] || (state.sel[gid] = []);
    const i = arr.indexOf(oid);
    if (i >= 0) arr.splice(i, 1);
    else {
      if (gid === "style" && arr.length >= 2) {
        arr.shift();
        toast("风格最多选 2 个，已替换最早的一个");
      }
      if (gid === "mood" && arr.length >= 1) arr.length = 0;
      arr.push(oid);
    }
  } else {
    if (state.sel[gid] === oid) return; // 单选组：再点一次保持选中，避免出现「没有类型/没有光线」
    state.sel[gid] = oid;
  }
  save(LS.sel, state.sel);
  syncChips();
  refreshPreview();
}

function syncChips() {
  $$(".opt[data-g]").forEach((el) => {
    const g = el.dataset.g, o = el.dataset.o;
    const v = state.sel[g];
    const on = Array.isArray(v) ? v.includes(o) : v === o;
    el.classList.toggle("on", on);
  });
  $$(".opt[data-neg]").forEach((el) => {
    el.classList.toggle("on", state.neg.includes(el.dataset.neg));
  });
}

function flashDone(btn) {
  if (!btn) return;
  const old = btn.innerHTML;
  btn.classList.add("done");
  btn.innerHTML = "已复制 ✓";
  setTimeout(() => {
    btn.classList.remove("done");
    btn.innerHTML = old;
  }, 1400);
}

function updateStatusBar() {
  if (state.route === "flow") {
    const a = document.getElementById("st-sel");
    const b = document.getElementById("st-len");
    if (a) a.textContent = String((FLOW.style || []).length + (FLOW.material || []).length + (FLOW.quality || []).length + (FLOW.mood || []).length + 3);
    if (b) b.textContent = String(polishFlow().polished.length);
    return;
  }
  const s = state.sel || {};
  let sel = 0;
  if (s.type) sel += 1;
  if (s.light) sel += 1;
  if (s.lens) sel += 1;
  ["style", "material", "mood", "quality"].forEach((k) => { sel += (s[k] || []).length; });
  sel += (state.neg || []).length;
  const len = (buildPrompt() || "").length;
  const a = document.getElementById("st-sel");
  const b = document.getElementById("st-len");
  const c = document.getElementById("st-ratio");
  if (a) a.textContent = String(sel);
  if (b) b.textContent = String(len);
  if (c) c.textContent = state.ratio;
}

function refreshPreview() {
  const el = $("#preview");
  if (!el) return;
  const p = buildPrompt();
  const n = buildNegative();
  el.textContent = p;
  if (n) {
    const span = document.createElement("span");
    span.className = "neg";
    span.textContent = `\n负面提示词：${n}`;
    el.appendChild(span);
  }
  const len = $("#pv-len");
  if (len) len.textContent = String(p.length);
  updateStatusBar();
}

function renderHistory() {
  const box = $("#hist");
  if (!box) return;
  const cnt = $("#hist-count");
  if (cnt) cnt.textContent = String(state.history.length);
  if (!state.history.length) {
    box.innerHTML = String(tpl`<div class="tiny muted" style="padding:8px 2px">还没有记录。复制一条就会存到这里。</div>`);
    return;
  }
  box.innerHTML = String(join(state.history.slice(0, 12).map((h) => tpl`
    <div class="hist-item">
      <div style="min-width:0">
        <div class="t">${h.zh}</div>
        <div class="m">${h.label} · ${fmtTime(h.ts)}</div>
      </div>
      <button class="btn xs" data-hcopy="${h.id}">复制</button>
    </div>`)));
  $$("[data-hcopy]").forEach((b) => {
    b.onclick = async () => {
      const h = state.history.find((x) => x.id === b.dataset.hcopy);
      if (!h) return;
      const ok = await copy(h.neg ? `${h.zh}\n负面提示词：${h.neg}` : h.zh);
      toast(ok ? "已复制这条" : "复制失败", ok ? "ok" : "bad");
    };
  });
}

/* ---------------- 桥接：复制 + 打开 ---------------- */
async function bridge(toolId) {
  const tool = state.tools.find((t) => t.id === toolId);
  if (!tool) return;
  if (!tool.url) { openToolSettings(toolId); return; }
  // 先开窗口（同步，避免被拦截），再写剪贴板
  const win = window.open(tool.url, "_blank");
  const ok = await copy(fullText());
  track("open_tool", { tool: tool.id });
  pushHistory(tool.name);
  renderHistory();
  if (ok) {
    toast(`已复制提示词，切到 ${tool.name} 按 Ctrl+V 粘贴`, "ok");
  } else {
    toast(`已打开 ${tool.name}，但复制失败，请手动复制`, "bad");
  }
  if (!win) toast("浏览器拦截了新窗口，请允许弹窗后重试", "bad");
}

function openToolSettings(id) {
  const tool = state.tools.find((t) => t.id === id);
  if (!tool) return;
  modal({
    title: `${tool.name} · 设置`,
    body: String(tpl`
      <div style="display:flex;flex-direction:column;gap:12px">
        <label class="field">显示名称
          <input class="input" id="ts-name" value="${tool.name}">
        </label>
        <label class="field">网址（打开哪个站点就填哪个）
          <input class="input" id="ts-url" placeholder="https://..." value="${tool.url}">
        </label>
        <label class="field">一句话说明
          <input class="input" id="ts-best" value="${tool.best}">
        </label>
        <div class="tiny muted" style="line-height:1.7">网址都已预置好；如果哪天站点换域名了，在这里改一次即可，会记住。</div>
      </div>`),
    footer: String(tpl`<button class="btn ghost" data-close>取消</button><button class="btn primary" id="ts-save">保存</button>`),
    onMount(root, close) {
      $("#ts-save", root).onclick = () => {
        tool.name = $("#ts-name", root).value.trim() || tool.name;
        tool.url = $("#ts-url", root).value.trim();
        tool.best = $("#ts-best", root).value.trim() || tool.best;
        saveTools();
        close();
        render();
        toast("已保存", "ok");
      };
    },
  });
}

/* ---------------- 页面：模板 ---------------- */
function pagePresets() {
  const tabs = [["all", "全部"], ["res", "住宅"], ["com", "商业"], ["office", "办公"], ["res-int", "室内"], ["landscape", "景观"], ["aerial", "鸟瞰"]];
  const list = PRESETS.filter((p) => state.presetTab === "all" || (p.type || "").startsWith(state.presetTab));
  return tpl`
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap">
      <h2 style="font-size:17px">常用组合</h2>
      <span class="tiny muted">点「用这个」直接填进工作台</span>
      <span class="sp"></span>
      <div class="tabs">${join(tabs.map(([id, name]) => tpl`<button class="${state.presetTab === id ? "on" : ""}" data-ptab="${id}">${name}</button>`))}</div>
    </div>
    <div class="preset-grid">
      ${join(list.map((p) => {
        const tag = PRESETS.find((x) => x.id === p.id)?.tag;
        const typeName = opt("type", p.type)?.zh || "";
        const styleName = (p.style || []).map((s) => opt("style", s)?.zh).filter(Boolean).join(" + ");
        const matName = (p.material || []).map((m) => opt("material", m)?.zh).filter(Boolean).join(" + ");
        return tpl`
        <div class="preset">
          <div class="h"><b>${p.name}</b><span class="chip amber">${tag}</span></div>
          <div class="d">${p.desc}</div>
          <div class="tags">
            <span class="chip">${typeName}</span>
            ${styleName ? tpl`<span class="chip">${styleName}</span>` : ""}
            ${matName ? tpl`<span class="chip">${matName}</span>` : ""}
            <span class="chip">${p.ratio}</span>
          </div>
          <div class="f">
            <button class="btn sm primary" data-use="${p.id}">用这个</button>
            <button class="btn sm" data-pv="${p.id}">看提示词</button>
          </div>
        </div>`;
      }))}
    </div>`;
}

function bindPresets() {
  $$("[data-ptab]").forEach((b) => {
    b.onclick = () => { state.presetTab = b.dataset.ptab; render(); };
  });
  $$("[data-use]").forEach((b) => {
    b.onclick = () => {
      const p = PRESETS.find((x) => x.id === b.dataset.use);
      applyPreset(p);
    };
  });
  $$("[data-pv]").forEach((b) => {
    b.onclick = () => {
      const p = PRESETS.find((x) => x.id === b.dataset.pv);
      const old = JSON.parse(JSON.stringify({ sel: state.sel, ratio: state.ratio }));
      applyPreset(p, true);
      const text = buildPrompt();
      Object.assign(state, old);
      save(LS.sel, state.sel);
      modal({
        title: p.name,
        body: String(tpl`<div class="preview" style="min-height:auto">${text}</div>
          <div class="tiny muted" style="margin-top:8px">比例 ${p.ratio} · 这是这个组合生成出来的句子</div>`),
        footer: String(tpl`<button class="btn ghost" data-close>关闭</button><button class="btn primary" id="pv-use">用这个组合</button>`),
        onMount(root, close) {
          $("#pv-use", root).onclick = () => { close(); applyPreset(p); };
        },
      });
    };
  });
}

function applyPreset(p, silent) {
  track("apply_preset", { preset: p.id });
  state.sel = {
    type: p.type,
    style: [...(p.style || [])],
    material: [...(p.material || [])],
    light: p.light,
    lens: p.lens,
    mood: [...(p.mood || [])],
    quality: [...(p.quality || [])],
  };
  state.ratio = p.ratio;
  save(LS.sel, state.sel);
  if (!silent) {
    state.route = "workbench";
    location.hash = "#/workbench";
    render();
    toast(`已套用「${p.name}」`, "ok");
  }
}

/* ---------------- 页面：工具 ---------------- */
function pageTools() {
  return tpl`
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap">
      <h2 style="font-size:17px">外接工具</h2>
      <span class="tiny muted">点卡片直接「复制提示词 + 打开网站」</span>
    </div>
    <div class="callout" style="margin-bottom:14px">
      <b>说明：</b>这些站点不允许被嵌进别人的页面（安全策略会拦），所以这里做的是「一键复制 + 跳转」。切过去按 Ctrl+V 就能用，比手动切网站、再想一遍提示词快得多。
    </div>
    <div class="preset-grid">
      ${join(state.tools.map((t) => tpl`
        <div class="preset">
          <div class="h"><span class="dot" style="width:8px;height:8px;border-radius:50%;background:${t.color}"></span><b>${t.name}</b><span class="chip">${t.vendor}</span></div>
          <div class="d">${t.best}<br><span class="tiny" style="color:var(--text3)">${t.tip}</span></div>
          <div class="tags"><span class="chip">建议比例 ${t.ratio}</span>${t.url ? tpl`<span class="chip ok">已配置</span>` : tpl`<span class="chip" style="color:var(--warn);border-color:#e8cf9e;background:var(--warn-soft)">未配置网址</span>`}</div>
          <div class="mono tiny muted" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${t.url || "—"}</div>
          <div class="f">
            <button class="btn sm primary" data-use-tool="${t.id}">复制并打开</button>
            <button class="btn sm" data-cfg="${t.id}">设置</button>
          </div>
        </div>`))}
      <div class="preset" style="border-style:dashed;align-items:center;justify-content:center;min-height:180px;cursor:pointer" data-add-tool>
        <div style="text-align:center">
          <div style="color:var(--accent2);margin-bottom:6px">${ico("plus", 22)}</div>
          <b style="font-size:13px">加一个工具</b>
          <div class="tiny muted" style="margin-top:3px">比如你们院自己的出图平台</div>
        </div>
      </div>
    </div>`;
}

function bindTools() {
  $$("[data-use-tool]").forEach((b) => (b.onclick = () => bridge(b.dataset.useTool)));
  $$("[data-cfg]").forEach((b) => (b.onclick = () => openToolSettings(b.dataset.cfg)));
  const add = $("[data-add-tool]");
  if (add) add.onclick = () => {
    modal({
      title: "添加工具",
      body: String(tpl`
        <div style="display:flex;flex-direction:column;gap:12px">
          <label class="field">名称<input class="input" id="at-name" placeholder="如：院里的出图平台"></label>
          <label class="field">网址<input class="input" id="at-url" placeholder="https://..."></label>
          <label class="field">一句话说明<input class="input" id="at-best" placeholder="如：出图最稳，适合定稿"></label>
        </div>`),
      footer: String(tpl`<button class="btn ghost" data-close>取消</button><button class="btn primary" id="at-save">添加</button>`),
      onMount(root, close) {
        $("#at-save", root).onclick = () => {
          const name = $("#at-name", root).value.trim();
          const url = $("#at-url", root).value.trim();
          if (!name) return toast("先填个名字", "bad");
          state.tools.push({ id: "c" + Date.now(), name, url, best: $("#at-best", root).value.trim() || "自定义工具", color: "#64748b", vendor: "自定义", ratio: "4:5", tip: "自定义工具" });
          saveTools();
          close();
          render();
          toast("已添加", "ok");
        };
      },
    });
  };
}

/* ---------------- 页面：历史 ---------------- */
function pageHistory() {
  const tasks = load("rf:tasks", []);
  return tpl`
    ${tasks.length ? tpl`
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap">
        <h2 style="font-size:17px">任务卡</h2>
        <span class="tiny muted">工作流里「存进历史」的任务，最多 20 条</span>
        <span class="sp"></span>
        <button class="btn sm ghost" id="clear-tasks">清空任务</button>
      </div>
      ${join(tasks.map((t) => tpl`
        <div class="card" style="margin-bottom:10px">
          <div class="card-head" style="padding:10px 14px">
            <span class="chip amber">${t.name}</span>
            <span class="tiny muted">${fmtTime(t.ts)}</span>
            <span class="sp"></span>
            <button class="btn xs" data-tc="${t.id}">复制</button>
            <button class="btn xs ghost" data-tdel="${t.id}">删除</button>
          </div>
          <div class="pad" style="padding-top:10px">
            ${t.thumbs && t.thumbs.length ? tpl`<div class="task-thumbs">${join(t.thumbs.map((src) => tpl`<img src="${src}">`))}</div>` : ""}
            <div class="preview" style="min-height:auto;white-space:pre-wrap">${t.text}</div>
          </div>
        </div>`))}
      <div style="height:18px"></div>` : ""}
    <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;flex-wrap:wrap">
      <h2 style="font-size:17px">提示词历史</h2>
      <span class="tiny muted">每次复制都会自动存一条，最多 40 条</span>
      <span class="sp"></span>
      <button class="btn sm" id="clear-hist">清空历史</button>
    </div>
    ${state.history.length ? join(state.history.map((h) => tpl`
      <div class="card" style="margin-bottom:10px">
        <div class="card-head" style="padding:10px 14px">
          <span class="chip amber">${h.label}</span>
          <span class="tiny muted">${fmtTime(h.ts)}</span>
          <span class="sp"></span>
          <button class="btn xs" data-c="${h.id}">复制</button>
          <button class="btn xs ghost" data-del="${h.id}">删除</button>
        </div>
        <div class="pad" style="padding-top:10px">
          <div class="preview" style="min-height:auto">${h.zh}</div>
          ${h.neg ? tpl`<div class="tiny" style="color:#b4453b;margin-top:6px">负面：${h.neg}</div>` : ""}
        </div>
      </div>`)) : tpl`
      <div class="card empty">
        <h4>还没有历史</h4>
        <p>去工作台拼一条提示词，点「复制」就会自动记录在这里。</p>
        <button class="btn sm primary" onclick="location.hash='#/workbench'">去工作台</button>
      </div>`}`;
}

function bindHistory() {
  $$("[data-tc]").forEach((b) => (b.onclick = async () => {
    const t = load("rf:tasks", []).find((x) => x.id === b.dataset.tc);
    if (!t) return;
    const ok = await copy(t.text);
    toast(ok ? "任务卡已复制" : "复制失败", ok ? "ok" : "bad");
  }));
  $$("[data-tdel]").forEach((b) => (b.onclick = () => {
    save("rf:tasks", load("rf:tasks", []).filter((x) => x.id !== b.dataset.tdel));
    render();
  }));
  const ct = $("#clear-tasks");
  if (ct) ct.onclick = () => { save("rf:tasks", []); render(); toast("任务已清空"); };
  $$("[data-c]").forEach((b) => {
    b.onclick = async () => {
      const h = state.history.find((x) => x.id === b.dataset.c);
      const ok = await copy(h.neg ? `${h.zh}\n负面提示词：${h.neg}` : h.zh);
      toast(ok ? "已复制" : "复制失败", ok ? "ok" : "bad");
    };
  });
  $$("[data-del]").forEach((b) => {
    b.onclick = () => {
      state.history = state.history.filter((x) => x.id !== b.dataset.del);
      save(LS.hist, state.history);
      render();
    };
  });
  const c = $("#clear-hist");
  if (c) c.onclick = () => {
    state.history = [];
    save(LS.hist, []);
    render();
    toast("已清空");
  };
}

/* ---------------- 页面：说明 ---------------- */
function pageGuide() {
  return tpl`
    <h2 style="font-size:17px;margin-bottom:4px">怎么用</h2>
    <p class="tiny muted" style="margin-bottom:16px">四步，目标是把你「切网站 + 想词」的时间压到 10 秒以内。</p>
    <div class="steps" style="margin-bottom:20px">
      ${join(FLOW_STEPS.map((s) => tpl`
        <div class="step"><div class="n">${s.n}</div><b>${s.t}</b><p>${s.d}</p></div>`))}
    </div>

    <h2 style="font-size:17px;margin:24px 0 4px">外接能力的三个层级</h2>
    <p class="tiny muted" style="margin-bottom:12px">现在做到第 1 层，后面两层是留给你继续深化的路线。</p>
    <div class="road">
      <div class="c now">
        <h4>① 一键复制 + 跳转<span class="tag">已实现</span></h4>
        <p>点工具卡：提示词进剪贴板，目标网站自动打开。切过去 Ctrl+V 即可。稳定、不用装任何东西。</p>
      </div>
      <div class="c">
        <h4>② 浏览器侧边栏插件<span class="tag">下一步</span></h4>
        <p>装一个扩展，在即梦页面右侧浮出提示词面板，点一下直接注入输入框，连粘贴都省了。需要写 Chrome/Edge 扩展。</p>
      </div>
      <div class="c">
        <h4>③ 官方 API 全自动<span class="tag">进阶</span></h4>
        <p>即梦/万相都有付费 API，可以把「提示词 → 出图 → 下载」全自动跑完，还能批量。需要 API Key 和一点后端。</p>
      </div>
    </div>

    <h2 style="font-size:17px;margin:24px 0 8px">几个提高命中率的习惯</h2>
    <div class="card pad" style="font-size:12.5px;color:var(--text2);line-height:1.9">
      <p>1. <b style="color:var(--text)">先选「建筑类型」</b>，它决定整句话的主语，别的词都跟着它走。</p>
      <p>2. <b style="color:var(--text)">材质写具体名</b>：「米白色真石漆」比「高级的外墙」有用十倍。</p>
      <p>3. <b style="color:var(--text)">镜头只选一个</b>，别同时要平视和鸟瞰。</p>
      <p>4. <b style="color:var(--text)">负面词常备</b>：文字、水印、透视畸变，这三条能救很多废图。</p>
      <p>5. <b style="color:var(--text)">同一句话跑 3 次</b>再判断好坏，单张好看不代表稳定。</p>
    </div>

    <h2 style="font-size:17px;margin:24px 0 8px">数据与统计</h2>
    <div class="card pad" style="font-size:12.5px;color:var(--text2);line-height:1.8">
      <p>你选的项目、组合、历史，全部存在这台电脑的浏览器里（localStorage），不会上传。</p>
      <p style="margin-top:8px">为了知道有没有人真的在用，页面会记录<b style="color:var(--text)">匿名</b>的访问与点击（哪个页面、点了哪个工具、复制了几次）；<b style="color:var(--text)">不记录提示词内容、项目名等任何你输入的文字</b>。</p>
      <label style="display:flex;align-items:flex-start;gap:8px;margin-top:12px;cursor:pointer">
        <input type="checkbox" id="optout" style="margin-top:2px">
        <span>不参与匿名统计（不影响任何功能）</span>
      </label>
    </div>`;
}

/* ---------------- 说明页：统计开关 ---------------- */
function bindGuide() {
  const cb = $("#optout");
  if (!cb) return;
  cb.checked = isOptedOut() || navigator.doNotTrack === "1";
  cb.onchange = () => setOptOut(cb.checked);
}

/* ---------------- 路由 ---------------- */
const PAGES = {
  flow: { title: "工作流", fn: pageFlow, bind: bindFlow },
  workbench: { title: "工作台", fn: pageWorkbench, bind: bindWorkbench },
  presets: { title: "常用组合", fn: pagePresets, bind: bindPresets },
  tools: { title: "外接工具", fn: pageTools, bind: bindTools },
  history: { title: "历史", fn: pageHistory, bind: bindHistory },
  guide: { title: "怎么用", fn: pageGuide, bind: bindGuide },
};

const TIPS = [
  "先选建筑类型，再选风格。顺序反了会一直改。",
  "材质写具体名：米白真石漆 > 高级外墙。",
  "镜头只选一个，别同时要平视和鸟瞰。",
  "负面词常备：文字、水印、透视畸变。",
  "同一句话跑 3 次，再判断好坏。",
  "夜景比白天容易出氛围，但更容易穿帮。",
  "即梦图生图的参考权重 0.6–0.7 最稳。",
  "比例先定好，出完再裁会损失构图。",
];


/* ================= 工作流：草模 → 参考 → 描述 → 任务卡 ================= */
const FLOW = {
  step: 1,
  model: null,
  refs: [],
  type: "住宅立面",
  style: ["现代简约"],
  material: ["米白色真石漆"],
  light: "上午侧光",
  lens: "人视平视",
  mood: ["干净克制"],
  quality: ["写实摄影", "8K 高清"],
  neg: ["text", "watermark", "people", "distort"],
  ratio: "4:5",
  extra: "",
  name: "",
  floors: "11",
  variant: "natural",
};
const FLOW_TYPES = ["住宅立面", "商业立面", "办公塔楼", "文化建筑", "学校建筑", "景观节点"];
const FLOW_QUALITY = ["写实摄影", "8K 高清", "材质细节清晰", "电影感", "自然景深"];

function dedupe(arr) {
  return [...new Set(arr.filter(Boolean))];
}

/* 规则化润色：把堆叠词重排成一句人话，并记录改了什么 */
function polishFlow(f = FLOW) {
  const notes = [];
  const rawStyle = (f.style || []).slice();
  const styles = dedupe(rawStyle).slice(0, 2);
  if (rawStyle.length > styles.length) notes.push(`风格只保留前 2 个（避免互相打架）`);
  const rawMat = dedupe(f.material || []);
  const mats = rawMat.slice(0, 3);
  if (rawMat.length > mats.length) notes.push(`主材最多写 3 个，多的去掉了`);
  const quality = dedupe(f.quality || []);
  const negs = dedupe((f.neg || []).map((id) => (NEGATIVES.find((n) => n.id === id) || {}).zh).filter(Boolean));
  const extra = (f.extra || "").trim().replace(/\s+/g, "").replace(/[。；;，,]+$/, "");

  const styleText = styles.length ? styles.join("、") : "";
  const matText = mats.join("、");
  const light = f.light || "";
  const lens = f.lens || "人视平视";
  const mood = dedupe(f.mood || []).slice(0, 1);
  const qText = quality.join("、");

  if ((f.style || []).length !== dedupe(f.style || []).length) notes.push("去掉了重复的风格词");

  const natural = [
    `${f.type}效果图。`,
    styleText ? `整体采用${styleText}风格${matText ? `，主材为${matText}` : ""}。` : matText ? `主材为${matText}。` : "",
    light || qText ? `光线为${light || "自然光"}，视角为${lens}${mood.length ? `，氛围${mood[0]}` : ""}${qText ? `；画面为${qText}` : ""}${f.ratio ? `，比例 ${f.ratio}` : ""}。` : "",
    extra ? `补充：${extra}。` : "",
  ].filter(Boolean).join("");

  const compact = [
    `${f.type}效果图`,
    styleText ? `${styleText}风格` : "",
    matText,
    light,
    lens,
    ...mood,
    qText,
    f.ratio ? `比例 ${f.ratio}` : "",
  ].filter(Boolean).join("，") + "。";

  const polished = f.variant === "compact" ? compact : natural;
  const stacked = [
    f.type,
    ...styles,
    ...mats,
    light,
    lens,
    ...mood,
    ...quality,
    f.ratio ? "比例 " + f.ratio : "",
    extra,
  ].filter(Boolean).join("，");

  if (styleText && matText) notes.push("把风格和主材拆成两句，模型不容易漏");
  notes.push("重排为短句，补了「整体 / 主材 / 光线 / 画面」这类连接词，不再是词的堆叠");
  notes.push(f.variant === "compact" ? "当前是紧凑版：一行到底，适合直接粘" : "另提供紧凑版：一行到底，适合直接粘");
  if (f.ratio) notes.push(`把画面比例 ${f.ratio} 写进了提示词（工具里也要选同样的比例）`);
  if (!extra) notes.push("没有补充描述时，只保留结构 + 风格信息");

  return { polished, compact, stacked, natural: polished === natural ? natural : natural, notes, neg: negs };
}

function flowNegativeText() {
  const r = polishFlow();
  return r.neg.length ? `负面提示词：${r.neg.join("、")}` : "";
}

function flowTaskText() {
  const r = polishFlow();
  const neg = flowNegativeText();
  return [
    `【任务】${FLOW.name || FLOW.type} · ${FLOW.ratio}`,
    ``,
    `提示词（润色版）：`,
    r.polished,
    neg ? `` : "",
    neg || "",
    ``,
    `在工具里回填：`,
    `1. 选「图生图 / 参考图」`,
    `2. 草模作为结构参考`,
    `3. 参考图作为风格参考，强度 0.6–0.7`,
    `4. 比例 ${FLOW.ratio}`,
    `5. 负面词粘进「排除」框`,
  ].filter((x) => x !== "").join("\n");
}

function fileToThumb(file, max = 760) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
    img.src = url;
  });
}

function flowChips(group, items, selected) {
  return tpl`<div class="opts">${join(items.map((name) => tpl`<span class="opt ${selected.includes(name) ? "on" : ""}" data-fg="${group}" data-fv="${name}">${name}</span>`))}</div>`;
}

function pageFlow() {
  const r = polishFlow();
  const pickChunks = (gid) => group(gid).options;
  return tpl`
  <div class="flow-stepper">
    ${[1, 2, 3].map((n) => tpl`<div class="fstep ${FLOW.step === n ? "on" : ""} ${FLOW.step > n ? "done" : ""}" data-fstep="${n}"><span class="no">0${n}</span><span class="t">${["放图", "写描述", "任务卡"][n - 1]}</span></div>`).reduce((a, b, i) => i ? raw(String(a) + `<div class="fline ${FLOW.step > i ? "done" : ""}"></div>` + String(b)) : b, raw(""))}
  </div>

  <div class="flow-grid">
    <div class="card">
      ${FLOW.step === 1 ? tpl`
      <div class="card-head"><span class="idx">01</span><h3>放图</h3><span class="sp"></span><span class="tiny muted">草模定结构 · 参考定风格 · 都只在本机</span></div>
      <div class="pad flow-pair">
        <div class="pair-col">
          <div class="pair-h"><b>草模</b><span>决定结构，必放</span></div>
          <div class="drop ${FLOW.model ? "has" : ""}" id="flowDropModel">
            <div class="ic">${ico("plus", 16)}</div>
            <b>${FLOW.model ? "已放 1 张，可换一张" : "拖入草模截图，或点击选择"}</b>
            <span>正投影或两点透视，别带文字标注</span>
          </div>
          <input type="file" id="flowFileModel" accept="image/*" hidden>
          <div class="thumbs" id="flowModelThumbs">${FLOW.model ? tpl`<span class="upthumb"><img src="${FLOW.model}"><span class="x" data-flow-rm="model">×</span></span>` : ""}</div>
          <label class="ck on" data-ck><span class="box">✓</span><span><b>视角正、不变形</b><span>正投影最稳；斜拍会带强透视</span></span></label>
          <label class="ck on" data-ck><span class="box">✓</span><span><b>没有文字标注</b><span>尺寸、轴号会被画进图里</span></span></label>
          <label class="ck" data-ck><span class="box"></span><span><b>层数清楚</b><span>不清时在描述里补「共 ${FLOW.floors || 11} 层」</span></span></label>
        </div>
        <div class="pair-col">
          <div class="pair-h"><b>风格参考</b><span>决定「像不像」，可选 1–3 张</span></div>
          <div class="drop ${FLOW.refs.length ? "has" : ""}" id="flowDropRef">
            <div class="ic">${ico("plus", 16)}</div>
            <b>${FLOW.refs.length ? `已放 ${FLOW.refs.length} 张，可继续加` : "拖入参考图，或点击选择"}</b>
            <span>照片、效果图都行；只在本机预览</span>
          </div>
          <input type="file" id="flowFileRef" accept="image/*" multiple hidden>
          <div class="thumbs" id="flowRefThumbs">${join(FLOW.refs.map((src, i) => tpl`<span class="upthumb"><img src="${src}"><span class="x" data-flow-rm="ref" data-i="${i}">×</span></span>`))}</div>
          <div class="grp"><div class="grp-h"><b>风格</b><span>最多 2 个</span></div>${flowChips("style", pickChunks("style").map((o) => o.zh), FLOW.style)}</div>
          <div class="grp"><div class="grp-h"><b>主材</b><span>具体材质名</span></div>${flowChips("material", pickChunks("material").map((o) => o.zh), FLOW.material)}</div>
          <div class="grp"><div class="grp-h"><b>光线</b><span>只选一个</span></div>${flowChips("light", pickChunks("light").map((o) => o.zh), [FLOW.light])}</div>
        </div>
      </div>` : ""}

      ${FLOW.step === 2 ? tpl`
      <div class="card-head"><span class="idx">02</span><h3>写描述</h3><span class="sp"></span><span class="tiny muted">只补模型看不出来的</span></div>
      <div class="pad" style="display:flex;flex-direction:column;gap:12px">
        <div style="display:grid;grid-template-columns:1fr 120px;gap:10px">
          <label class="field">建筑类型<select class="select" id="flowType">${join(group("type").options.map((o) => tpl`<option ${o.zh === FLOW.type ? "selected" : ""}>${o.zh}</option>`))}</select></label>
          <label class="field">比例<select class="select" id="flowRatio">${join(["4:5", "3:4", "16:9", "4:3", "1:1", "9:16"].map((t) => tpl`<option ${t === FLOW.ratio ? "selected" : ""}>${t}</option>`))}</select></label>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <label class="field">层数<input class="input" id="flowFloors" value="${FLOW.floors}"></label>
          <label class="field">项目名（仅记录）<input class="input" id="flowName" value="${FLOW.name}" placeholder="合肥师范宿舍"></label>
        </div>
        <label class="field">补充描述<textarea class="textarea" id="flowExtra" rows="3" placeholder="如：首层架空、屋顶有设备层；裙房三层">${FLOW.extra}</textarea></label>
        <div class="grp"><div class="grp-h"><b>风格</b><span>与「放图」同步，最多 2 个</span></div>${flowChips("style", group("style").options.map((o) => o.zh), FLOW.style)}</div>
        <div class="grp"><div class="grp-h"><b>主材</b><span>具体材质名</span></div>${flowChips("material", group("material").options.map((o) => o.zh), FLOW.material)}</div>
        <div class="grp"><div class="grp-h"><b>光线</b><span>只选一个</span></div>${flowChips("light", group("light").options.map((o) => o.zh), [FLOW.light])}</div>
        <div class="grp"><div class="grp-h"><b>镜头</b><span>只选一个</span></div>${flowChips("lens", group("lens").options.map((o) => o.zh), [FLOW.lens])}</div>
        <div class="grp"><div class="grp-h"><b>氛围</b><span>最多选 1 个</span></div>${flowChips("mood", group("mood").options.map((o) => o.zh), FLOW.mood)}</div>
        <div class="grp"><div class="grp-h"><b>画质</b><span>基本必选</span></div>${flowChips("quality", FLOW_QUALITY, FLOW.quality)}</div>
        <div class="grp"><div class="grp-h"><b>负面词</b><span>明确不要的</span></div>${flowChips("neg", NEGATIVES.map((n) => n.zh), FLOW.neg.map((id) => (NEGATIVES.find((n) => n.id === id) || {}).zh).filter(Boolean))}</div>
      </div>` : ""}

      ${FLOW.step === 3 ? tpl`
      <div class="card-head"><span class="idx">03</span><h3>任务卡</h3><span class="sp"></span><span class="tiny muted">复制 → 打开工具 → 按清单回填</span></div>
      <div class="pad" style="display:flex;flex-direction:column;gap:12px">
        <div class="polish-bar">
          <div class="seg2" id="flowVariant">
            <button data-variant="natural" class="${FLOW.variant === "natural" ? "on" : ""}">润色版</button>
            <button data-variant="compact" class="${FLOW.variant === "compact" ? "on" : ""}">紧凑版</button>
          </div>
          <span class="tiny muted">堆叠原文 ${r.stacked.length} 字 → 润色后 ${r.polished.length} 字</span>
        </div>
        <div class="prompt-box" id="flowPrompt">${r.polished}
<span class="neg">${flowNegativeText()}</span></div>
        <div class="polish-notes" id="flowNotes">${join(r.notes.map((n) => tpl`<div>· ${n}</div>`))}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn primary" id="flowCopyTask">复制任务卡（提示词 + 回填清单）</button>
          <button class="btn" id="flowCopyPrompt">只复制提示词</button>
          <button class="btn" id="flowSave">存进历史</button>
        </div>
        <div class="grp-h" style="margin-top:2px"><b>直接打开工具</b><span>点哪个都会先复制</span></div>
        <div class="flow-tools">${join(state.tools.map((t) => tpl`<button class="ftool" data-flowtool="${t.id}"><b>${t.name}</b><span>${t.best}</span></button>`))}</div>
        <div class="grp-h"><b>在工具里回填</b><span>缺一步效果差一半</span></div>
        <div style="display:flex;flex-direction:column;gap:7px">
          <label class="ck on" data-ck><span class="box">✓</span><span><b>选「图生图 / 参考图」</b><span>草模作为结构参考</span></span></label>
          <label class="ck on" data-ck><span class="box">✓</span><span><b>参考强度 0.6–0.7</b><span>太高照抄、太低跑形</span></span></label>
          <label class="ck"><span class="box"></span><span><b>比例 ${FLOW.ratio}</b><span>与任务卡一致，避免二次裁切</span></span></label>
          <label class="ck"><span class="box"></span><span><b>负面词粘进「排除」框</b><span>文字、水印、透视畸变</span></span></label>
        </div>
      </div>` : ""}

      <div class="pad" style="display:flex;gap:8px;border-top:1px solid var(--line);padding-top:12px">
        <button class="btn ghost" data-fprev ${FLOW.step === 1 ? "disabled" : ""}>上一步</button>
        <span class="sp"></span>
        ${FLOW.step < 3 ? tpl`<button class="btn primary" data-fnext>下一步：${["写描述", "生成任务卡"][FLOW.step - 1]}</button>` : tpl`<button class="btn primary" data-fdone>新建一条任务</button>`}
      </div>
    </div>

    <div class="flow-side">
      <div class="card">
        <div class="card-head"><span class="idx">TASK</span><h3>这条任务</h3><span class="sp"></span><span class="tiny muted">${FLOW.step === 3 ? "已生成" : "进行中"}</span></div>
        <div class="pad" style="display:flex;flex-direction:column;gap:8px">
          <div class="task-thumbs">${FLOW.model ? tpl`<img src="${FLOW.model}">` : ""}${join(FLOW.refs.map((s) => tpl`<img src="${s}">`))}</div>
          <div class="tiny muted" style="display:flex;justify-content:space-between"><span>草模</span><b>${FLOW.model ? "已放" : "未放"}</b></div>
          <div class="tiny muted" style="display:flex;justify-content:space-between"><span>参考图</span><b>${FLOW.refs.length} 张</b></div>
          <div class="tiny muted" style="display:flex;justify-content:space-between"><span>已选词</span><b>${(FLOW.style.length + FLOW.material.length + FLOW.quality.length + FLOW.mood.length + 3)}</b></div>
          <div class="tiny muted" style="display:flex;justify-content:space-between"><span>比例</span><b>${FLOW.ratio}</b></div>
          <div class="tiny muted" style="display:flex;justify-content:space-between"><span>润色后字数</span><b>${r.polished.length}</b></div>
        </div>
      </div>
      <div class="card pad" style="font-size:11.5px;line-height:1.85;color:var(--text2)">
        <div style="font-family:var(--mono);font-size:9.5px;letter-spacing:.16em;color:var(--text3);margin-bottom:8px">WHY / 为什么这样走</div>
        <div>${["草模定结构、参考定风格，放同一页少跳一次。", "描述只补模型看不见的信息：层数、架空、屋顶设备。", "任务卡 = 提示词 + 回填清单，复制一次就够。"][FLOW.step - 1]}</div>
        <div style="margin-top:6px;color:var(--text3)">${["拖拽或点击都能放图；比例、强度这类参数在工具里选，所以写进提示词提醒你。", "写可数的信息，不写形容词。", "满意后存进历史，下次同类项目直接套。"][FLOW.step - 1]}</div>
      </div>
    </div>
  </div>`;
}

function bindFlow() {
  const go = (n) => { FLOW.step = Math.max(1, Math.min(3, n)); render(); };
  $$("[data-fstep]").forEach((el) => (el.onclick = () => go(Number(el.dataset.fstep))));
  $$("[data-fnext]").forEach((el) => (el.onclick = () => go(FLOW.step + 1)));
  $$("[data-fprev]").forEach((el) => (el.onclick = () => go(FLOW.step - 1)));
  $$("[data-fdone]").forEach((el) => (el.onclick = () => { FLOW.model = null; FLOW.refs = []; go(1); }));
  $$("[data-ck]").forEach((el) => (el.onclick = (e) => { e.preventDefault(); el.classList.toggle("on"); }));

  const bindPick = (id, cb) => { const el = $("#" + id); if (el) el.onchange = () => cb(el); };
  bindPick("flowType", (el) => { FLOW.type = el.value; });
  bindPick("flowRatio", (el) => { FLOW.ratio = el.value; });
  bindPick("flowFloors", (el) => { FLOW.floors = el.value; });
  bindPick("flowName", (el) => { FLOW.name = el.value; });
  bindPick("flowExtra", (el) => { FLOW.extra = el.value; });

  /* 拖拽 + 点击上传 */
  const setupDrop = (zoneId, inputId, onFiles) => {
    const zone = $("#" + zoneId);
    const input = $("#" + inputId);
    if (!zone || !input) return;
    zone.onclick = () => input.click();
    zone.addEventListener("dragover", (e) => { e.preventDefault(); e.stopPropagation(); zone.classList.add("drag"); });
    zone.addEventListener("dragleave", (e) => { e.preventDefault(); zone.classList.remove("drag"); });
    zone.addEventListener("drop", async (e) => {
      e.preventDefault(); e.stopPropagation();
      zone.classList.remove("drag");
      const files = [...(e.dataTransfer?.files || [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) await onFiles(files);
    });
    input.onchange = async () => {
      const files = [...(input.files || [])].filter((f) => f.type.startsWith("image/"));
      if (files.length) await onFiles(files);
    };
  };
  const setModel = async (files) => {
    const thumb = await fileToThumb(files[0]);
    if (thumb) { FLOW.model = thumb; render(); toast("草模已加入（只存本机）", "ok"); }
  };
  const addRefs = async (files) => {
    const room = 3 - FLOW.refs.length;
    for (const f of files.slice(0, Math.max(0, room))) {
      const thumb = await fileToThumb(f, 640);
      if (thumb) FLOW.refs.push(thumb);
    }
    if (files.length > room) toast("参考图最多 3 张");
    render();
  };
  setupDrop("flowDropModel", "flowFileModel", setModel);
  setupDrop("flowDropRef", "flowFileRef", addRefs);

  /* 整个窗口拖入图片时不要打开图片本身 */
  if (!window.__flowDragBound) {
    window.__flowDragBound = true;
    ["dragover", "drop"].forEach((t) => window.addEventListener(t, (e) => {
      if (!e.target.closest || !e.target.closest(".drop")) e.preventDefault();
    }));
  }

  $$("[data-flow-rm]").forEach((el) => (el.onclick = (e) => {
    e.stopPropagation();
    if (el.dataset.flowRm === "model") FLOW.model = null;
    else FLOW.refs.splice(Number(el.dataset.i), 1);
    render();
  }));

  $$("[data-fg]").forEach((el) => (el.onclick = () => {
    const g = el.dataset.fg;
    const v = el.dataset.fv;
    if (g === "light" || g === "neg" || g === "lens" || g === "mood") {
      if (g === "light") FLOW.light = v;
      else if (g === "lens") FLOW.lens = v;
      else if (g === "mood") FLOW.mood = [v];
      else {
        const id = (NEGATIVES.find((n) => n.zh === v) || {}).id;
        if (id) FLOW.neg = FLOW.neg.includes(id) ? FLOW.neg.filter((x) => x !== id) : [...FLOW.neg, id];
      }
    } else {
      const arr = FLOW[g];
      const i = arr.indexOf(v);
      if (i >= 0) arr.splice(i, 1); else arr.push(v);
    }
    render();
  }));

  $$("[data-variant]").forEach((el) => (el.onclick = () => { FLOW.variant = el.dataset.variant; render(); }));
  $$("[data-flowtool]").forEach((el) => (el.onclick = async () => {
    const id = el.dataset.flowtool;
    const tool = state.tools.find((t) => t.id === id);
    if (!tool || !tool.url) { openToolSettings(id); return; }
    window.open(tool.url, "_blank");
    const ok = await copy(flowTaskText());
    track("open_tool", { tool: id, from: "flow" });
    toast(ok ? `已复制任务卡，打开 ${tool.name}` : `已打开 ${tool.name}，但复制失败`, ok ? "ok" : "bad");
  }));

  const copyTask = $("#flowCopyTask");
  if (copyTask) copyTask.onclick = async () => {
    const ok = await copy(flowTaskText());
    if (ok) { flashDone(copyTask); toast("任务卡已复制", "ok"); }
    else toast("复制失败，请手动选择", "bad");
  };
  const copyPrompt = $("#flowCopyPrompt");
  if (copyPrompt) copyPrompt.onclick = async () => {
    const ok = await copy(polishFlow().polished + (flowNegativeText() ? "\n" + flowNegativeText() : ""));
    if (ok) { flashDone(copyPrompt); toast("提示词已复制", "ok"); }
  };
  const saveBtn = $("#flowSave");
  if (saveBtn) saveBtn.onclick = () => {
    const list = load("rf:tasks", []);
    list.unshift({ id: "t" + Date.now(), ts: new Date().toISOString(), name: FLOW.name || FLOW.type, text: flowTaskText(), thumbs: [FLOW.model, ...FLOW.refs].filter(Boolean).slice(0, 3) });
    save("rf:tasks", list.slice(0, 20));
    track("save_task", { type: FLOW.type });
    toast("已存进历史（本机）", "ok");
  };
}

function renderDaily() {
  const el = $("#daily");
  if (!el) return;
  const t = TIPS[Math.floor(Math.random() * TIPS.length)];
  el.innerHTML = String(tpl`<b>今天一条</b><br>${t}`);
}

function updateNavCounts() {
  const p = $("#n-presets"), t = $("#n-tools"), h = $("#n-hist");
  if (p) p.textContent = String(PRESETS.length);
  if (t) t.textContent = String(state.tools.length);
  if (h) h.textContent = state.history.length ? String(state.history.length) : "";
}

function render() {
  const hash = (location.hash || "#/flow").replace(/^#\/?/, "") || "flow";
  const route = PAGES[hash] ? hash : "flow";
  state.route = route;
  trackPage(route);
  $$(".nav a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === `#/${route}`));
  view.innerHTML = String(PAGES[route].fn());
  PAGES[route].bind();
  const t = opt("type", state.sel.type);
  $("#crumb").innerHTML = String(tpl`${t ? t.zh + " · " : ""}<b>${PAGES[route].title}</b>`);
  document.getElementById("app").classList.remove("open");
  updateNavCounts();
  updateStatusBar();
}

/* ---------------- 启动 ---------------- */
window.addEventListener("hashchange", render);
$("#menu").onclick = () => document.getElementById("app").classList.toggle("open");
$("#modal-x").innerHTML = String(ico("x"));
$("#btn-help").onclick = () => { location.hash = "#/guide"; };
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !$("#backdrop").hidden) $("#backdrop").hidden = true;
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && state.route === "workbench") {
    e.preventDefault();
    $("#copy-all")?.click();
  }
});
initAnalytics(ANALYTICS);
renderDaily();
render();

/* ---------------- PWA：可安装 + 断网可用 ---------------- */
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
