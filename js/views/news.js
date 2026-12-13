import { getData } from "../store.js";
import { esc, badge, toast, emptyState, openModal, icon } from "../ui.js";
import { buildNewsAgentBrief, topicToneClass } from "../news-agent.js";
import { fetchLiveNews, mergeLiveSnapshot } from "../news-live.js";

const CACHE_KEY = "cmc_news_cache_v1";
const REFRESH_MS = 5 * 60 * 1000;
const TOPICS = ["多肽", "抗体", "ADC", "CDMO", "产能", "监管", "质量", "工艺", "人事", "交易", "综合"];
const SIGNALS = ["扩产", "监管", "质量", "交易", "合作", "人事", "融资", "动态"];
const REGIONS = ["中国", "美国", "欧洲", "亚太", "全球"];

function safeUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function formatDate(value) {
  const time = Date.parse(value || "");
  if (!Number.isFinite(time)) return "时间待核实";
  return new Date(time).toLocaleString("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
}

function ageDays(value, base) {
  const time = Date.parse(value || "");
  if (!Number.isFinite(time)) return 999;
  return Math.floor((base - time) / 86400000);
}

function cacheSnapshot(snapshot) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    /* localStorage can be unavailable in hardened browsers */
  }
}

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readFallback() {
  return import("../news-fallback.js").then((module) => module.newsFallback).catch(() => null);
}

export function renderNews(root) {
  const data = getData();
  const state = {
    q: "",
    topic: "",
    signal: "",
    region: "",
    window: "60",
    snapshot: null,
    forecast: null,
    fallback: false,
    live: false,
    loading: true,
    error: "",
  };

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">市场新闻监控 · 公开新闻源 · 定时抓取</span>
        <h1>CMC 市场新闻与预测</h1>
        <p class="page-sub">每 30 分钟抓取公开 RSS，聚合多肽、抗体、ADC、CDMO、产能、质量与监管信号；本地预测智能体给出 12–18 个月的招聘与能力需求假设。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-news-refresh>${icon("search", 14)} 刷新新闻</button>
        <button class="btn" data-news-sources>监控源</button>
      </div>
    </div>

    <div class="news-monitor-bar" id="newsMonitorBar">
      <span class="news-live"><i></i><strong id="newsMode">监控准备中</strong></span>
      <span id="newsUpdated">正在读取新闻快照…</span>
      <span id="newsSourceStatus"></span>
      <span class="news-monitor-note">公开 RSS · 实时刷新经公共代理 · 非投资建议</span>
    </div>

    <div class="filter-bar">
      <label class="field grow"><span>搜索</span><input class="input" data-nf="q" placeholder="标题 / 摘要 / 来源 / 公司"></label>
      <label class="field"><span>主题</span><select class="select" data-nf="topic"><option value="">全部主题</option>${TOPICS.map((topic) => `<option>${esc(topic)}</option>`).join("")}</select></label>
      <label class="field"><span>信号</span><select class="select" data-nf="signal"><option value="">全部信号</option>${SIGNALS.map((signal) => `<option>${esc(signal)}</option>`).join("")}</select></label>
      <label class="field"><span>地区</span><select class="select" data-nf="region"><option value="">全部地区</option>${REGIONS.map((region) => `<option>${esc(region)}</option>`).join("")}</select></label>
      <label class="field"><span>时间窗口</span><select class="select" data-nf="window"><option value="7">最近 7 天</option><option value="30">最近 30 天</option><option value="60" selected>最近 60 天</option><option value="">全部</option></select></label>
      <span class="filter-count" id="newsCount">—</span>
    </div>

    <div class="news-layout">
      <div>
        <div id="newsNotice"></div>
        <div class="news-list" id="newsList">${emptyState("正在读取新闻", "首次加载会读取同源 news.json；失败时使用内置快照。")}</div>
      </div>
      <aside class="news-side" id="newsForecast"></aside>
    </div>
  `;

  const list = root.querySelector("#newsList");
  const forecastBox = root.querySelector("#newsForecast");
  const notice = root.querySelector("#newsNotice");
  const count = root.querySelector("#newsCount");
  const updated = root.querySelector("#newsUpdated");
  const sourceStatus = root.querySelector("#newsSourceStatus");
  const modeLabel = root.querySelector("#newsMode");

  function filteredItems() {
    if (!state.snapshot) return [];
    const base = Date.parse(state.snapshot.generatedAt || "") || Date.now();
    const q = state.q.trim().toLowerCase();
    const windowDays = state.window ? Number(state.window) : null;
    return (state.snapshot.items || []).filter((item) => {
      if (windowDays != null && ageDays(item.publishedAt, base) > windowDays) return false;
      if (state.topic && !(item.topics || []).includes(state.topic)) return false;
      if (state.signal && item.signal !== state.signal) return false;
      if (state.region && item.region !== state.region) return false;
      if (q) {
        const hay = `${item.title} ${item.summary} ${item.source} ${item.region} ${(item.companies || []).join(" ")} ${(item.topics || []).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  }

  function renderList() {
    const items = filteredItems();
    count.textContent = `${items.length} / ${state.snapshot?.items?.length || 0} 条`;
    if (!items.length) {
      list.innerHTML = emptyState("没有匹配新闻", "调整主题、地区或时间窗口。");
      return;
    }
    list.innerHTML = items.map((item) => {
      const url = safeUrl(item.url);
      const topics = (item.topics || []).map((topic) => badge(topic, topicToneClass(topic))).join("");
      const companies = (item.companies || []).slice(0, 3).join(" · ");
      return `<article class="news-card">
        <div class="news-meta">
          <span class="news-source">${esc(item.source || "未知来源")}</span>
          <span class="news-date">${esc(formatDate(item.publishedAt))}</span>
          <span class="news-region">${esc(item.region || "全球")}</span>
          <span class="news-impact">影响 ${Number(item.impact) || 3}/5</span>
        </div>
        <h3>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(item.title)}</a>` : esc(item.title)}</h3>
        <p class="news-summary">${esc(item.summary || "无摘要")}</p>
        <div class="news-tag-row">${topics}${badge(item.signal || "动态", item.signal === "监管" ? "blue" : item.signal === "扩产" ? "teal" : item.signal === "质量" ? "red" : "gray")}${companies ? `<span class="news-companies">${esc(companies)}</span>` : ""}</div>
        <div class="news-why"><strong>为什么重要</strong><span>${esc(item.whyItMatters || "需结合原文与公司管线验证。")}</span></div>
        <div class="news-card-foot">
          <span class="small dim">${esc(item.language === "zh" ? "中文来源" : "英文来源")} · ${esc(item.source || "")}</span>
          ${url ? `<a class="news-open" href="${esc(url)}" target="_blank" rel="noopener noreferrer">阅读原文 ↗</a>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  function renderForecast() {
    const brief = state.forecast;
    if (!brief) {
      forecastBox.innerHTML = "";
      return;
    }
    const topics = brief.topics.slice(0, 7).map((topic) => `<div class="news-topic-row"><span>${esc(topic.label)}</span><i><b class="tone-${topic.tone}" style="width:${Math.max(4, topic.share)}%"></b></i><em>${topic.count}</em></div>`).join("");
    const forecasts = brief.forecasts.length
      ? brief.forecasts.map((item) => `<div class="news-forecast-row">
          <div class="news-forecast-head"><strong>${esc(item.outlook)}</strong><span class="badge tone-${item.tone}">${esc(item.confidence)}置信度</span></div>
          <p>${esc(item.basis)}</p>
          <small>人才影响：${esc(item.talent)} · ${esc(item.horizon)}</small>
        </div>`).join("")
      : `<div class="notice warn">当前样本不足以形成主题预测；先扩大监控窗口或增加来源。</div>`;
    forecastBox.innerHTML = `
      <section class="panel news-forecast-panel">
        <div class="panel-head">
          <div><span class="eyebrow">市场预测智能体 · 本地分析</span><h3>市场预测简报</h3></div>
          <span class="news-confidence"><b>${brief.confidence}%</b> 置信度</span>
        </div>
        <div class="panel-body">
          <p class="news-forecast-headline">${esc(brief.headline)}</p>
          <div class="news-agent-stats">${brief.stats.map((item) => `<div><span>${esc(item.label)}</span><strong>${esc(item.value)}</strong><small>${esc(item.sub)}</small></div>`).join("")}</div>
          <div class="news-topic-bars"><span class="eyebrow">主题热度</span>${topics}</div>
          <div class="news-forecast-list">${forecasts}</div>
          <div class="news-agent-note">${esc(brief.marketNote)}</div>
          <div class="news-agent-actions"><strong>建议动作</strong><ul>${brief.actions.map((action) => `<li>${esc(action)}</li>`).join("")}</ul></div>
          <details class="news-agent-details"><summary>查看分析边界与完整结论</summary>${brief.findings.map((finding) => `<div class="news-finding"><strong>${esc(finding.title)}</strong><p>${esc(finding.body)}</p></div>`).join("")}<ul>${brief.caveats.map((caveat) => `<li>${esc(caveat)}</li>`).join("")}</ul></details>
        </div>
      </section>`;
  }

  function renderStatus() {
    if (state.loading) {
      updated.textContent = "正在读取新闻快照…";
      sourceStatus.textContent = "";
      modeLabel.textContent = "监控准备中";
      return;
    }
    if (!state.snapshot) {
      updated.textContent = "新闻快照不可用";
      sourceStatus.textContent = "";
      return;
    }
    modeLabel.textContent = state.live ? "实时模式" : "快照模式";
    updated.textContent = state.live
      ? `实时抓取 ${formatDate(state.snapshot.liveAt || state.snapshot.generatedAt)}`
      : `快照更新 ${formatDate(state.snapshot.generatedAt)}`;
    const sources = state.snapshot.sources || [];
    sourceStatus.textContent = `${sources.filter((source) => source.status === "ok").length}/${sources.length} 个来源 · ${state.snapshot.items?.length || 0} 条`;
    sourceStatus.className = state.fallback ? "tone-amber" : "tone-teal";
    notice.innerHTML = state.fallback
      ? `<div class="notice warn">实时快照读取失败，当前使用${state.snapshot.generatedAt ? "本地缓存/内置" : "内置"}快照；页面不会中断。</div>`
      : state.error
        ? `<div class="notice warn">${esc(state.error)}</div>`
        : "";
  }

  function applySnapshot(snapshot, fallback) {
    state.snapshot = snapshot;
    state.fallback = fallback;
    state.live = Boolean(snapshot.mode === "live" || snapshot.liveAt);
    state.loading = false;
    state.error = "";
    state.forecast = buildNewsAgentBrief(snapshot, data);
    renderStatus();
    renderList();
    renderForecast();
  }

  async function loadNews({ silent = false } = {}) {
    if (!silent) {
      state.loading = true;
      renderStatus();
    }
    const url = globalThis.CMC_SHARE_MODE ? "./news.json" : "/static/workspace/news.json";
    try {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const snapshot = await response.json();
      if (!Array.isArray(snapshot.items)) throw new Error("news.json 格式不正确");
      const cached = readCache();
      if (cached && Array.isArray(cached.items) && Date.parse(cached.generatedAt || "") > Date.parse(snapshot.generatedAt || "")) {
        applySnapshot(cached, false);
        return;
      }
      cacheSnapshot(snapshot);
      applySnapshot(snapshot, false);
    } catch (error) {
      const cached = readCache();
      if (cached) {
        state.error = `实时快照读取失败（${error.message}），使用上次缓存。`;
        applySnapshot(cached, true);
        return;
      }
      const fallback = await readFallback();
      if (fallback) {
        state.error = `实时快照读取失败（${error.message}），使用内置快照。`;
        applySnapshot(fallback, true);
        return;
      }
      state.loading = false;
      state.error = `新闻快照读取失败（${error.message}）。`;
      renderStatus();
      list.innerHTML = emptyState("新闻暂不可用", "请检查 news.json 是否存在，或稍后刷新。");
      forecastBox.innerHTML = "";
    }
  }

  root.querySelectorAll("[data-nf]").forEach((el) => {
    el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
      state[el.dataset.nf] = el.value;
      renderList();
    });
  });

  async function refreshLive({ silent = false } = {}) {
    if (!silent) toast("正在实时抓取公开 RSS…", "teal");
    try {
      const live = await fetchLiveNews();
      const merged = mergeLiveSnapshot(state.snapshot, live);
      cacheSnapshot(merged);
      state.live = true;
      applySnapshot(merged, false);
      if (!silent) toast(`已抓取 ${live.items.length} 条实时新闻`, "green");
    } catch (error) {
      if (!silent) toast(`实时抓取失败，继续使用快照：${error.message}`, "amber");
      if (!state.snapshot) loadNews();
    }
  }

  root.querySelector("[data-news-refresh]")?.addEventListener("click", () => {
    refreshLive();
  });

  root.querySelector("[data-news-sources]")?.addEventListener("click", () => {
    const sources = state.snapshot?.sources || [];
    openModal({
      title: "新闻监控源",
      body: `<div class="notice">默认读取同源 <code>news.json</code> 快照；点击“刷新新闻”会通过公共 RSS 代理尝试实时抓取，失败源会跳过并回退快照。不会把工作台数据集发到外部。</div>
        <div class="news-source-list">${sources.map((source) => `<div class="news-source-row"><span class="badge tone-${source.status === "ok" ? "green" : source.status === "skipped" ? "gray" : "amber"}">${source.status === "ok" ? "正常" : source.status === "skipped" ? "跳过" : "异常"}</span><span><strong>${safeUrl(source.url) ? `<a href="${esc(safeUrl(source.url))}" target="_blank" rel="noopener noreferrer">${esc(source.name)} ↗</a>` : esc(source.name)}</strong><small>${esc(source.url)}</small></span><em>${source.count || 0} 条</em>${source.error ? `<small class="tone-amber">${esc(source.error)}</small>` : ""}</div>`).join("") || `<p class="small dim">尚未加载监控源。</p>`}</div>
        <div class="notice warn" style="margin-top:10px">公开 RSS 标题/摘要未逐条核验；分类、影响和预测为规则推断，不构成投资建议。</div>`,
      actions: `<button class="btn primary" data-action="modal-close">关闭</button>`,
    });
  });

  loadNews();
  const timer = setInterval(() => {
    if (!root.isConnected) {
      clearInterval(timer);
      return;
    }
    if (document.visibilityState === "visible" && !state.live) loadNews({ silent: true });
  }, REFRESH_MS);
  const liveTimer = setInterval(() => {
    if (!root.isConnected) {
      clearInterval(liveTimer);
      return;
    }
    if (document.visibilityState === "visible") refreshLive({ silent: true });
  }, 30 * 60 * 1000);
}
