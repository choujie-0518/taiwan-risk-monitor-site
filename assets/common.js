// 共用：導覽列、深色模式、讀 JSON、數字格式、顏色、ECharts 主題
const PAGES = [["index.html", "總覽"], ["sectors.html", "族群"], ["dimension.html", "維度明細"], ["events.html", "事件研究"],
               ["backtest.html", "回測"], ["methodology.html", "方法說明"]];

function initTheme() {
  try { const t = localStorage.getItem("theme"); if (t) document.documentElement.dataset.theme = t; } catch (e) {}
}
initTheme();
function isDark() {
  const t = document.documentElement.dataset.theme;
  if (t) return t === "dark";
  return window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches;
}
function toggleTheme() {
  const next = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("theme", next); } catch (e) {}
  location.reload();   // 重新繪圖套用新配色
}

function renderShell() {
  const here = location.pathname.split("/").pop() || "index.html";
  const nav = PAGES.map(([h, n]) => `<a href="${h}" class="${h === here ? "active" : ""}">${n}</a>`).join("");
  document.body.insertAdjacentHTML("afterbegin",
    `<header class="top"><div class="wrap"><a class="brand" href="index.html">台股市場風險體檢表</a><nav>${nav}</nav>
     <button class="theme-btn" onclick="toggleTheme()">${isDark() ? "☀ 淺色" : "☾ 深色"}</button></div></header>`);
  document.body.insertAdjacentHTML("beforeend",
    `<footer>本網頁為課程作業與個人研究工具，不構成投資建議。資料來源：臺灣證券交易所、臺灣期貨交易所、FinMind、FRED、Yahoo Finance。</footer>`);
}

async function getJSON(name) {
  const r = await fetch(`data/${name}`, { cache: "no-cache" });
  if (!r.ok) throw new Error(`讀不到 data/${name}（${r.status}）`);
  return r.json();
}

function showError(el, err) {
  el.innerHTML = `<div class="warnbox">資料讀取失敗：${err.message}。請先執行 <code>py -3.12 -m pipeline.export</code>，並用 <code>python -m http.server</code> 開啟（直接雙擊 HTML 檔會被瀏覽器擋）。</div>`;
}

const isNum = v => v !== null && v !== undefined && !Number.isNaN(v);
function fmt(v, nd = 2, unit = "") {
  if (!isNum(v)) return "—";
  const a = Math.abs(v);
  const d = a >= 1000 ? 0 : a >= 100 ? Math.min(nd, 1) : nd;
  return v.toLocaleString("zh-TW", { minimumFractionDigits: d, maximumFractionDigits: d }) + (unit ? (unit === "%" ? "%" : " " + unit) : "");
}
const pct = (v, nd = 1) => isNum(v) ? v.toFixed(nd) + "%" : "—";

function riskColor(s) {   // 0–100，越高越紅
  const css = getComputedStyle(document.documentElement);
  if (!isNum(s)) return css.getPropertyValue("--na").trim();
  if (s < 30) return css.getPropertyValue("--ok").trim();
  if (s < 60) return css.getPropertyValue("--warn").trim();
  if (s < 80) return css.getPropertyValue("--high").trim();
  return css.getPropertyValue("--danger").trim();
}
function bandName(s, bands) {
  if (!isNum(s)) return "資料不足";
  const b = (bands || []).find(b => s >= b.min && s <= b.max);
  return b ? b.name : "";
}
const mark = v => v === true ? "✅" : v === false ? "❌" : "—";
const dirText = d => ({ higher_is_riskier: "越高越危險", lower_is_riskier: "越低越危險", tbd: "方向待定" }[d] || "參考");
const qs = k => new URLSearchParams(location.search).get(k);

const IS_TOUCH = window.matchMedia && matchMedia("(pointer: coarse)").matches;
const IS_NARROW = window.matchMedia && matchMedia("(max-width: 520px)").matches;
function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function baseChart(el) {
  const c = echarts.init(el, isDark() ? "dark" : null, { renderer: "canvas" });
  window.addEventListener("resize", () => c.resize());
  if (IS_TOUCH) {  // 手機：單指滑動要能捲動頁面，不要被圖表吃掉；縮放改用下方滑桿或雙指
    const set = c.setOption.bind(c);
    c.setOption = (opt, ...rest) => {
      if (opt && Array.isArray(opt.dataZoom))
        opt = { ...opt, dataZoom: opt.dataZoom.map(z => z.type === "inside" ? { ...z, moveOnMouseMove: false, preventDefaultMouseMove: false } : z) };
      return set(opt, ...rest);
    };
  }
  return c;
}
function baseOption() {
  return {
    backgroundColor: "transparent",
    textStyle: { fontFamily: "-apple-system, 'Microsoft JhengHei', 'PingFang TC', sans-serif" },
    tooltip: { trigger: "axis", confine: true },
    grid: IS_NARROW ? { left: 40, right: 40, top: 40, bottom: 60 } : { left: 52, right: 56, top: 36, bottom: 64 },
    dataZoom: [{ type: "inside" }, { type: "slider", height: 18, bottom: 10 }],
    legend: { top: 0, textStyle: { color: cssVar("--muted") } },
  };
}
