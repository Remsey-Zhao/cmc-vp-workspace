import { getData, getUI, getSession, setSession, subscribe, getCandidate, getCompany, getEvidence, selectedCandidate, selectedCompany, activeProfile, profileAssessment, evidenceStats, dataQuality, pipelineCounts } from "./store.js";
import { parseHash, navigate, routeHref } from "./router.js";
import { esc, icon, badge, dataBadge, stageBadge, poolBadge, confidence, progress, toast, closeModal, initials, gateBadge, localizeTerms } from "./ui.js";
import { renderOverview } from "./views/overview.js";
import { renderClient } from "./views/client.js";
import { renderClientReverse } from "./views/client-reverse.js";
import { renderHypotheses } from "./views/hypotheses.js";
import { renderPosition } from "./views/position.js";
import { renderCompanies } from "./views/companies.js";
import { renderCompany } from "./views/company.js";
import { renderOrgMap } from "./views/org-map.js";
import { renderTalent } from "./views/talent.js";
import { renderCandidate } from "./views/candidate.js";
import { renderAssessment } from "./views/assessment.js";
import { renderFit } from "./views/fit.js";
import { renderOutreach } from "./views/outreach.js";
import { renderInterviews } from "./views/interviews.js";
import { renderRecommendation } from "./views/recommendation.js";
import { renderOperations } from "./views/operations.js";
import { renderMarket } from "./views/market.js";
import { renderNews } from "./views/news.js";
import { renderEvidence } from "./views/evidence.js";
import { renderSettings } from "./views/settings.js";

const NAV = [
  { group: "指挥", items: [
    ["overview", "执行概览", "overview"],
    ["client", "客户诊断", "diagnosis"],
    ["clientReverse", "客户反向情报", "scan"],
    ["hypotheses", "客户假设排序", "layers"],
    ["position", "职位情报", "target"],
  ]},
  { group: "市场", items: [
    ["companies", "目标公司地图", "building"],
    ["companyIntel", "公司情报", "search"],
    ["orgMap", "CMC 组织映射", "network"],
    ["market", "市场情报", "globe"],
    ["news", "市场新闻", "news"],
  ]},
  { group: "人才", items: [
    ["talent", "人才搜索", "user"],
    ["candidate", "候选人情报", "eye"],
    ["assessment", "能力评估", "gauge"],
    ["fit", "客户–候选人匹配", "scale"],
  ]},
  { group: "流程", items: [
    ["outreach", "外联与沟通", "send"],
    ["interviews", "面试管理", "mic"],
    ["recommendation", "客户推荐", "file"],
    ["operations", "猎聘运营", "kanban"],
  ]},
  { group: "治理", items: [
    ["evidence", "证据中心", "shield"],
    ["settings", "设置", "settings"],
  ]},
];

const VIEWS = {
  overview: { title: "执行概览", render: renderOverview },
  client: { title: "客户诊断", render: renderClient },
  clientReverse: { title: "客户反向情报", render: renderClientReverse },
  hypotheses: { title: "客户假设排序", render: renderHypotheses },
  position: { title: "职位情报", render: renderPosition },
  companies: { title: "目标公司地图", render: renderCompanies },
  company: { title: "公司情报", render: renderCompany },
  companyIntel: { title: "公司情报", render: renderCompany },
  orgMap: { title: "CMC 组织映射", render: renderOrgMap },
  talent: { title: "人才搜索", render: renderTalent },
  candidate: { title: "候选人情报", render: renderCandidate },
  assessment: { title: "能力评估", render: renderAssessment },
  fit: { title: "客户–候选人匹配", render: renderFit },
  outreach: { title: "外联与沟通", render: renderOutreach },
  interviews: { title: "面试管理", render: renderInterviews },
  recommendation: { title: "客户推荐", render: renderRecommendation },
  operations: { title: "猎聘运营", render: renderOperations },
  market: { title: "市场情报", render: renderMarket },
  news: { title: "市场新闻", render: renderNews },
  evidence: { title: "证据中心", render: renderEvidence },
  settings: { title: "设置", render: renderSettings },
};

let currentRoute = null;
let globalSearchResults = [];
let apiStatus = "checking";

function projectStageLabel(value) {
  return String(value || "")
    .replace(/Longlist/gi, "长名单")
    .replace(/Deep Research/gi, "深度研究")
    .replace(/Market Mapping/gi, "市场地图")
    .replace(/Active/gi, "进行中")
    .replace(/Paused/gi, "暂停");
}

function stageLabel(value) {
  return String(value || "—")
    .replace(/Phase\s*III/gi, "III 期")
    .replace(/Phase\s*II/gi, "II 期")
    .replace(/Commercialization/gi, "商业化")
    .replace(/Clinical/gi, "临床")
    .replace(/BLA\s*preparation/gi, "生物制品许可申请准备");
}

function navHref(name) {
  if (name === "candidate") return routeHref("candidate", getUI().selectedCandidateId);
  if (name === "companyIntel") return routeHref("companyIntel", getUI().selectedCompanyId);
  return routeHref(name);
}

function renderShell() {
  const data = getData();
  const conflicts = evidenceStats().conflicting;
  document.getElementById("app").innerHTML = `
    <div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-mark"><span>CMC</span><i></i></div>
          <div class="brand-copy">
            <strong>情报</strong>
            <span>高管搜寻</span>
          </div>
        </div>
        <div class="project-switch">
          <span class="eyebrow">当前任务</span>
          <strong>抗体 × 多肽<br>CMC VP</strong>
          <div class="project-switch-meta"><span class="live-dot"></span>${esc(projectStageLabel(data.project.stage))}</div>
        </div>
        <nav class="nav" aria-label="主导航">
          ${NAV.map((section) => `<div class="nav-group"><span class="nav-label">${section.group}</span>${section.items.map(([name, label, ico]) => {
            const count = name === "companies" ? data.companies.length : name === "talent" ? data.candidates.length : name === "evidence" ? data.evidence.length : null;
            return `<a class="nav-item" data-nav="${name}" href="${navHref(name)}">${icon(ico, 17)}<span>${esc(label)}</span>${count != null ? `<em>${count}</em>` : ""}${name === "evidence" && conflicts ? `<b class="nav-alert">${conflicts}</b>` : ""}</a>`;
          }).join("")}</div>`).join("")}
        </nav>
        <div class="sidebar-foot">
          <div class="data-layer">
            <span class="data-layer-title">数据层</span>
            <div><span class="legend-dot green"></span>公开事实 <strong>${data.candidates.filter((c) => c.dataClass === "fact").length}</strong></div>
            <div><span class="legend-dot amber"></span>公开假设 <strong>${dataQuality().publicHypotheses}</strong></div>
            <div><span class="legend-dot violet"></span>模拟数据 <strong>${dataQuality().synthetic}</strong></div>
            <div><span class="legend-dot gray"></span>用户录入 <strong>${dataQuality().userEntered}</strong></div>
          </div>
          <div class="sidebar-version">${esc(String(data.meta.version || "").replace(/-demo-v(\d+)/i, " 演示版 v$1"))} · 单租户</div>
        </div>
      </aside>
      <div class="sidebar-scrim" data-action="toggle-nav"></div>
      <div class="main-shell">
        <header class="topbar">
          <button class="icon-btn mobile-only" data-action="toggle-nav" aria-label="菜单">☰</button>
          <div class="breadcrumb">
            <span>CMC VP</span><i>/</i><strong id="breadcrumbTitle">执行概览</strong>
          </div>
          <div class="global-search-wrap">
            <label class="global-search">
              ${icon("search", 15)}
              <input id="globalSearch" placeholder="搜索候选人、公司、证据…  ⌘K" autocomplete="off" spellcheck="false">
              <kbd>⌘K</kbd>
            </label>
            <div id="searchResults" class="search-results hidden"></div>
          </div>
          <div class="top-actions">
            <span class="api-status" id="apiStatus"><i></i> 接口</span>
            <span class="demo-pill">${dataQuality().synthetic ? "演示数据" : "真实候选人版"}</span>
            ${globalThis.CMC_SHARE_MODE ? `<button class="icon-btn" data-action="lock-workspace" aria-label="锁定工作台" title="锁定并清除本标签页的解锁状态">${icon("shield", 16)}</button>` : ""}
            <button class="icon-btn" data-action="toggle-context" aria-label="上下文面板">◫</button>
            <button class="user-chip" data-action="go-settings" title="设置">
              <span class="avatar">AC</span><span class="user-copy"><strong>AC</strong><small>合伙人</small></span>
            </button>
          </div>
        </header>
        <div class="workspace">
          <main id="view" class="view" tabindex="-1"></main>
          <aside id="contextPanel" class="context-panel"></aside>
        </div>
      </div>
    </div>
    <div id="modalRoot"></div>
    <div id="toastRoot" class="toast-root"></div>
  `;
  bindShell();
}

function bindShell() {
  document.querySelectorAll("[data-nav]").forEach((a) => {
    a.addEventListener("click", () => document.body.classList.remove("nav-open"));
  });
  document.getElementById("globalSearch").addEventListener("input", onGlobalSearch);
  document.getElementById("globalSearch").addEventListener("keydown", (event) => {
    if (event.key === "Escape") hideSearch();
    if (event.key === "Enter" && globalSearchResults[0]) {
      event.preventDefault();
      openSearchResult(globalSearchResults[0]);
    }
  });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      document.getElementById("globalSearch")?.focus();
    }
    if (event.key === "Escape") {
      hideSearch();
      closeModal();
    }
  });
  document.getElementById("app").addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    if (action === "toggle-nav") document.body.classList.toggle("nav-open");
    if (action === "toggle-context") document.body.classList.toggle("context-hidden");
    if (action === "go-settings") navigate("settings");
    if (action === "lock-workspace") globalThis.CMC_LOCK?.();
    if (action === "modal-close") closeModal();
    if (action === "search-result") {
      const id = event.target.closest("[data-result-id]")?.dataset.resultId;
      const result = globalSearchResults.find((r) => r.id === id);
      if (result) openSearchResult(result);
    }
  });
}

function onGlobalSearch(event) {
  const q = event.target.value.trim().toLowerCase();
  const box = document.getElementById("searchResults");
  if (!q) return hideSearch();
  const data = getData();
  const results = [];
  for (const c of data.candidates) {
    const hay = `${c.name} ${c.nameEn} ${c.company} ${c.title} ${c.tags.join(" ")}`.toLowerCase();
    if (hay.includes(q)) results.push({ type: "candidate", id: c.id, label: c.name, sub: `${c.title} · ${c.company}`, dataClass: c.dataClass });
  }
  for (const c of data.companies) {
    if (`${c.name} ${c.nameEn} ${c.hq} ${c.summary}`.toLowerCase().includes(q)) results.push({ type: "company", id: c.id, label: c.name, sub: `${c.hq} · ${c.primaryType}`, dataClass: c.dataClass });
  }
  for (const e of data.evidence) {
    if (`${e.originalText} ${e.source}`.toLowerCase().includes(q)) results.push({ type: "evidence", id: e.id, label: e.source, sub: e.originalText.slice(0, 70), dataClass: e.dataClass });
  }
  globalSearchResults = results.slice(0, 10);
  if (!globalSearchResults.length) {
    box.innerHTML = `<div class="search-empty">没有匹配结果</div>`;
  } else {
    box.innerHTML = globalSearchResults.map((r) => `<button class="search-row" data-action="search-result" data-result-id="${esc(r.id)}">
      <span class="search-type">${r.type === "candidate" ? "人才" : r.type === "company" ? "公司" : "证据"}</span>
      <span class="search-main"><strong>${esc(r.label)}</strong><small>${esc(r.sub)}</small></span>
      ${dataBadge(r.dataClass, true)}
    </button>`).join("");
  }
  box.classList.remove("hidden");
}

function hideSearch() {
  const box = document.getElementById("searchResults");
  if (box) box.classList.add("hidden");
}

function openSearchResult(result) {
  hideSearch();
  document.getElementById("globalSearch").value = "";
  if (result.type === "candidate") navigate(`candidate/${result.id}`);
  if (result.type === "company") navigate(`company-intelligence/${result.id}`);
  if (result.type === "evidence") navigate(`evidence?evidence=${result.id}`);
}

function updateNav(routeName) {
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const name = a.dataset.nav;
    const active = name === routeName || (routeName === "company" && name === "companies");
    a.classList.toggle("active", active);
  });
  document.getElementById("breadcrumbTitle").textContent = VIEWS[routeName]?.title || "执行概览";
  document.title = `${VIEWS[routeName]?.title || "工作台"} · CMC VP 情报`;
}

function refreshSidebar() {
  const data = getData();
  const quality = dataQuality();
  const stats = evidenceStats();
  const set = (name, value) => {
    const el = document.querySelector(`[data-nav="${name}"] em`);
    if (el) el.textContent = value;
  };
  set("companies", data.companies.length);
  set("talent", data.candidates.length);
  set("evidence", data.evidence.length);
  const alert = document.querySelector('[data-nav="evidence"] .nav-alert');
  if (alert) {
    alert.textContent = stats.conflicting;
    alert.classList.toggle("hidden", !stats.conflicting);
  }
  const layer = document.querySelector(".data-layer");
  if (layer) {
    layer.innerHTML = `<span class="data-layer-title">数据层</span>
      <div><span class="legend-dot amber"></span>公开假设 <strong>${quality.publicHypotheses}</strong></div>
      <div><span class="legend-dot violet"></span>模拟数据 <strong>${quality.synthetic}</strong></div>
      <div><span class="legend-dot gray"></span>用户录入 <strong>${quality.userEntered}</strong></div>`;
  }
}

function renderContext(route) {
  const panel = document.getElementById("contextPanel");
  if (!panel) return;
  const data = getData();
  const candidate = selectedCandidate();
  const company = selectedCompany();
  const stats = evidenceStats();
  const quality = dataQuality();
  const tasks = data.tasks.filter((t) => t.status !== "done").slice(0, 4);
  let body = "";

  if (route.name === "candidate" || route.name === "assessment" || route.name === "fit" || route.name === "outreach" || route.name === "interviews" || route.name === "recommendation") {
    const profile = activeProfile();
    const result = profileAssessment(candidate, profile.id);
    const linked = getCompany(candidate.companyId);
    body = `
      <div class="context-kicker">当前候选人</div>
      <div class="context-person">
        <div class="avatar large">${initials(candidate.name)}</div>
        <div><h3>${esc(candidate.name)}</h3><p>${esc(candidate.title)}</p><span>${esc(candidate.company)}</span></div>
      </div>
      <div class="context-badges">${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${stageBadge(candidate.stage)}</div>
      <div class="context-score">
        <div><span>匹配 · ${esc(profile.name.split("·")[0].trim())}</span><strong>${result.overall.toFixed(1)}</strong></div>
        ${progress(result.overall, result.overall >= 75 ? "green" : result.overall >= 60 ? "teal" : "amber", result.gatesVerified ? "硬门槛通过" : result.gatesPass ? "硬门槛待验证" : "硬门槛缺口")}
      </div>
      <div class="context-kv">
        <div><span>置信度</span><strong>${result.confidence}%</strong></div>
        <div><span>证据</span><strong>${candidate.evidenceIds.length} 条</strong></div>
        <div><span>缺口</span><strong>${result.gaps.length}</strong></div>
      </div>
      ${result.gaps.length ? `<div class="context-note warn"><strong>证据/能力缺口</strong><span>${result.gaps.map(esc).join(" · ")}</span></div>` : ""}
      ${linked ? `<a class="context-link" href="${routeHref("companyIntel", linked.id)}">${icon("building", 14)} ${esc(linked.name)}</a>` : ""}
      <div class="context-actions">
        <a class="btn small" href="${routeHref("assessment")}">${icon("gauge", 14)} 评估</a>
        <a class="btn small" href="${routeHref("outreach")}">${icon("send", 14)} 沟通</a>
        <a class="btn small" href="${routeHref("interviews")}">${icon("mic", 14)} 面试</a>
      </div>
      <div class="context-divider"></div>
      <div class="context-kicker">下一步</div>
      <p class="context-copy">${esc(candidate.nextAction || "补充证据")}</p>`;
  } else if (route.name === "company" || route.name === "companyIntel" || route.name === "companies" || route.name === "orgMap") {
    const people = data.candidates.filter((c) => c.companyId === company.id);
    body = `
      <div class="context-kicker">当前公司</div>
      <div class="context-company"><span class="company-mark">${esc(company.name.slice(0, 2))}</span><div><h3>${esc(company.name)}</h3><p>${esc(company.hq)} · ${esc(company.region)}</p></div></div>
      <div class="context-badges">${dataBadge(company.dataClass)}${company.platforms?.peptide ? badge("多肽", "amber") : ""}${company.platforms?.adc ? badge("抗体偶联", "orange") : ""}</div>
      <div class="context-kv">
        <div><span>阶段</span><strong>${esc(stageLabel(company.stage))}</strong></div>
        <div><span>候选人</span><strong>${people.length}</strong></div>
        <div><span>信号</span><strong>${company.signals?.length || 0}</strong></div>
      </div>
      <div class="mini-bars">${[["antibody", "抗体"], ["peptide", "多肽"], ["commercial", "商业化"], ["global", "全球"], ["executive", "高管"]].map(([k, label]) => `<div><span>${label}</span><i><b style="width:${company.talentSupply[k]}%"></b></i><em>${company.talentSupply[k]}</em></div>`).join("")}</div>
      <div class="context-note"><strong>研究提示</strong><span>${esc(localizeTerms(company.signal))}</span></div>
      ${people.length ? `<div class="context-kicker">关联人才</div>${people.slice(0, 4).map((p) => `<a class="context-person-row" href="${routeHref("candidate", p.id)}"><span>${esc(p.name)}</span><small>${esc(localizeTerms(p.title))}</small></a>`).join("")}` : ""}`;
  } else if (route.name === "clientReverse" || route.name === "hypotheses") {
    const signals = data.clientReverse?.signals || [];
    const unknowns = data.clientReverse?.unknowns || [];
    const items = data.clientHypotheses?.items || [];
    const validated = items.filter((h) => h.status === "validated").length;
    const testing = items.filter((h) => h.status === "testing").length;
    body = `
      <div class="context-kicker">客户情报</div>
      <div class="context-stat-row"><div><strong>${signals.length}</strong><span>信号</span></div><div><strong>${unknowns.length}</strong><span>未知项</span></div><div><strong>${items.length}</strong><span>假设</span></div></div>
      <div class="context-note"><strong>边界</strong><span>观察 → 推断 → 假设 → 验证。未知不是负面，公开信息不是事实。</span></div>
      <div class="context-kv"><div><span>验证中</span><strong>${testing}</strong></div><div><span>已验证</span><strong>${validated}</strong></div><div><span>待决策</span><strong>${data.clientReverse?.decisions?.filter((d) => d.status === "open").length || 0}</strong></div></div>
      <div class="context-actions">
        <a class="btn small" href="${routeHref("clientReverse")}">${icon("scan", 14)} 反向情报</a>
        <a class="btn small" href="${routeHref("hypotheses")}">${icon("layers", 14)} 假设排序</a>
      </div>`;
  } else if (route.name === "news") {
    body = `
      <div class="context-kicker">新闻监控</div>
      <div class="context-stat-row"><div><strong>30′</strong><span>抓取频率</span></div><div><strong>RSS</strong><span>公开来源</span></div><div><strong>本地</strong><span>规则分析</span></div></div>
      <div class="context-note"><strong>监控范围</strong><span>多肽、抗体、ADC、CDMO、产能、质量与监管新闻；付费墙和未提供 RSS 的来源可能缺失。</span></div>
      <div class="context-note warn"><strong>预测边界</strong><span>市场预测是 12–18 个月招聘与能力需求假设，不是投资建议。</span></div>
      <div class="context-actions">
        <a class="btn small" href="${routeHref("market")}">${icon("globe", 14)} 市场情报</a>
        <a class="btn small" href="${routeHref("companies")}">${icon("building", 14)} 公司地图</a>
      </div>`;
  } else if (route.name === "evidence") {
    body = `
      <div class="context-kicker">证据治理</div>
      <div class="context-stat-row"><div><strong>${stats.total}</strong><span>总量</span></div><div><strong>${stats.verified}</strong><span>已验证</span></div><div><strong class="tone-red">${stats.conflicting}</strong><span>冲突</span></div></div>
      <div class="context-note"><strong>规则</strong><span>没有证据不等于没有能力；未知不等于不匹配；候选人自述不等于已验证事实。</span></div>
      <div class="context-kicker">数据质量</div>
      <div class="context-kv"><div><span>公开假设</span><strong>${quality.publicHypotheses}</strong></div><div><span>模拟数据</span><strong>${quality.synthetic}</strong></div><div><span>人均证据</span><strong>${quality.avgEvidence}</strong></div></div>`;
  } else {
    body = `
      <div class="context-kicker">项目脉搏</div>
      <div class="context-stat-row"><div><strong>${quality.companies}</strong><span>公司</span></div><div><strong>${quality.candidates}</strong><span>候选人</span></div><div><strong>${stats.verified}</strong><span>已验证</span></div></div>
      <div class="context-kicker">进行中任务</div>
      ${tasks.map((t) => `<div class="context-task"><span class="dot tone-${t.priority === "high" ? "red" : t.priority === "medium" ? "amber" : "gray"}"></span><div><strong>${esc(t.title)}</strong><small>${esc(t.owner)} · ${esc(t.due)}</small></div></div>`).join("") || `<p class="context-copy">没有未完成任务。</p>`}
      <div class="context-divider"></div>
      <div class="context-kicker">数据纪律</div>
      <p class="context-copy">${quality.publicHypotheses} 条公开来源假设未核验；${quality.synthetic} 条模拟记录${quality.synthetic ? "仅用于演示" : "（已清空）"}。</p>
      <a class="context-link" href="${routeHref("evidence")}">${icon("shield", 14)} 打开证据中心</a>`;
  }
  panel.innerHTML = `<div class="context-head"><span>上下文</span><button class="icon-btn" data-action="toggle-context">✕</button></div><div class="context-body">${body}</div>`;
}

function renderRoute() {
  const route = parseHash();
  currentRoute = route;
  hideSearch();
  setSession({ route: route.name, params: route.params, query: route.query });
  updateNav(route.name);
  refreshSidebar();
  const view = VIEWS[route.name] || VIEWS.overview;
  const root = document.getElementById("view");
  root.innerHTML = "";
  root.classList.remove("view-enter");
  try {
    view.render(root, route);
    requestAnimationFrame(() => root.classList.add("view-enter"));
  } catch (error) {
    console.error(error);
    root.innerHTML = `<div class="empty-state"><h3>页面加载失败</h3><p>${esc(error.message)}</p><button class="btn" onclick="location.reload()">重新加载</button></div>`;
  }
  renderContext(route);
  document.body.classList.remove("nav-open");
  window.scrollTo({ top: 0, behavior: "instant" });
}

async function checkApi() {
  const el = document.getElementById("apiStatus");
  if (!el) return;
  if (globalThis.CMC_SHARE_MODE) {
    el.className = "api-status sealed";
    el.innerHTML = `<i></i> 已加密`;
    el.title = "加密静态分享；仅使用本地工作台数据，未连接后端核心服务。";
    return;
  }
  try {
    const response = await fetch("/health", { headers: { "X-User-Id": "usr_owner" } });
    apiStatus = response.ok ? "live" : "error";
  } catch {
    apiStatus = "offline";
  }
  if (!el) return;
  el.className = `api-status ${apiStatus}`;
  el.innerHTML = `<i></i> ${apiStatus === "live" ? "核心在线" : apiStatus === "error" ? "核心异常" : "仅演示"}`;
  el.title = apiStatus === "live" ? "后端核心服务可用；工作台数据为本地加密数据。" : "工作台正在使用本地加密数据。";
}

renderShell();
renderRoute();
checkApi();
subscribe(() => {
  renderRoute();
});
window.addEventListener("hashchange", renderRoute);
