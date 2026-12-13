import { getData, getUI, getSession, setSession, subscribe, getCandidate, getCompany, getEvidence, selectedCandidate, selectedCompany, activeProfile, profileAssessment, evidenceStats, dataQuality, pipelineCounts } from "./store.js";
import { parseHash, navigate, routeHref } from "./router.js";
import { esc, icon, badge, dataBadge, stageBadge, poolBadge, confidence, progress, toast, closeModal, initials, gateBadge } from "./ui.js";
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
import { renderEvidence } from "./views/evidence.js";
import { renderSettings } from "./views/settings.js";

const NAV = [
  { group: "COMMAND", items: [
    ["overview", "Executive Overview", "overview"],
    ["client", "Client Diagnosis", "diagnosis"],
    ["clientReverse", "Client Reverse Intelligence", "scan"],
    ["hypotheses", "Client Hypothesis Ranking", "layers"],
    ["position", "Position Intelligence", "target"],
  ]},
  { group: "MARKET", items: [
    ["companies", "Target Company Map", "building"],
    ["companyIntel", "Company Intelligence", "search"],
    ["orgMap", "CMC Organization Mapping", "network"],
    ["market", "Market Intelligence", "globe"],
  ]},
  { group: "TALENT", items: [
    ["talent", "Talent Discovery", "user"],
    ["candidate", "Candidate Intelligence", "eye"],
    ["assessment", "Competency Assessment", "gauge"],
    ["fit", "Client–Candidate Fit", "scale"],
  ]},
  { group: "PROCESS", items: [
    ["outreach", "Outreach & Communication", "send"],
    ["interviews", "Interview Management", "mic"],
    ["recommendation", "Client Recommendation", "file"],
    ["operations", "Recruitment Operations", "kanban"],
  ]},
  { group: "GOVERNANCE", items: [
    ["evidence", "Evidence Center", "shield"],
    ["settings", "Settings", "settings"],
  ]},
];

const VIEWS = {
  overview: { title: "Executive Overview", render: renderOverview },
  client: { title: "Client Diagnosis", render: renderClient },
  clientReverse: { title: "Client Reverse Intelligence", render: renderClientReverse },
  hypotheses: { title: "Client Hypothesis Ranking", render: renderHypotheses },
  position: { title: "Position Intelligence", render: renderPosition },
  companies: { title: "Target Company Map", render: renderCompanies },
  company: { title: "Company Intelligence", render: renderCompany },
  companyIntel: { title: "Company Intelligence", render: renderCompany },
  orgMap: { title: "CMC Organization Mapping", render: renderOrgMap },
  talent: { title: "Talent Discovery", render: renderTalent },
  candidate: { title: "Candidate Intelligence", render: renderCandidate },
  assessment: { title: "Competency Assessment", render: renderAssessment },
  fit: { title: "Client–Candidate Fit", render: renderFit },
  outreach: { title: "Outreach & Communication", render: renderOutreach },
  interviews: { title: "Interview Management", render: renderInterviews },
  recommendation: { title: "Client Recommendation", render: renderRecommendation },
  operations: { title: "Recruitment Operations", render: renderOperations },
  market: { title: "Market Intelligence", render: renderMarket },
  evidence: { title: "Evidence Center", render: renderEvidence },
  settings: { title: "Settings", render: renderSettings },
};

let currentRoute = null;
let globalSearchResults = [];
let apiStatus = "checking";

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
            <strong>INTELLIGENCE</strong>
            <span>EXECUTIVE SEARCH</span>
          </div>
        </div>
        <div class="project-switch">
          <span class="eyebrow">ACTIVE MANDATE</span>
          <strong>Antibody × Peptide<br>CMC VP</strong>
          <div class="project-switch-meta"><span class="live-dot"></span>${esc(data.project.stage)}</div>
        </div>
        <nav class="nav" aria-label="主导航">
          ${NAV.map((section) => `<div class="nav-group"><span class="nav-label">${section.group}</span>${section.items.map(([name, label, ico]) => {
            const count = name === "companies" ? data.companies.length : name === "talent" ? data.candidates.length : name === "evidence" ? data.evidence.length : null;
            return `<a class="nav-item" data-nav="${name}" href="${navHref(name)}">${icon(ico, 17)}<span>${esc(label)}</span>${count != null ? `<em>${count}</em>` : ""}${name === "evidence" && conflicts ? `<b class="nav-alert">${conflicts}</b>` : ""}</a>`;
          }).join("")}</div>`).join("")}
        </nav>
        <div class="sidebar-foot">
          <div class="data-layer">
            <span class="data-layer-title">DATA LAYER</span>
            <div><span class="legend-dot amber"></span>Public hypothesis <strong>${dataQuality().publicHypotheses}</strong></div>
            <div><span class="legend-dot violet"></span>Synthetic demo <strong>${dataQuality().synthetic}</strong></div>
            <div><span class="legend-dot gray"></span>User input <strong>${dataQuality().userEntered}</strong></div>
          </div>
          <div class="sidebar-version">${esc(data.meta.version)} · single tenant</div>
        </div>
      </aside>
      <div class="sidebar-scrim" data-action="toggle-nav"></div>
      <div class="main-shell">
        <header class="topbar">
          <button class="icon-btn mobile-only" data-action="toggle-nav" aria-label="菜单">☰</button>
          <div class="breadcrumb">
            <span>CMC VP</span><i>/</i><strong id="breadcrumbTitle">Executive Overview</strong>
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
            <span class="api-status" id="apiStatus"><i></i> API</span>
            <span class="demo-pill">DEMO DATA</span>
            ${globalThis.CMC_SHARE_MODE ? `<button class="icon-btn" data-action="lock-workspace" aria-label="锁定工作台" title="锁定并清除本标签页的解锁状态">${icon("shield", 16)}</button>` : ""}
            <button class="icon-btn" data-action="toggle-context" aria-label="上下文面板">◫</button>
            <button class="user-chip" data-action="go-settings" title="Settings">
              <span class="avatar">AC</span><span class="user-copy"><strong>AC</strong><small>Partner</small></span>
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
      <span class="search-type">${r.type === "candidate" ? "PERSON" : r.type === "company" ? "ORG" : "EVID"}</span>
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
  document.getElementById("breadcrumbTitle").textContent = VIEWS[routeName]?.title || "Executive Overview";
  document.title = `${VIEWS[routeName]?.title || "Workspace"} · CMC VP Intelligence`;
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
    layer.innerHTML = `<span class="data-layer-title">DATA LAYER</span>
      <div><span class="legend-dot amber"></span>Public hypothesis <strong>${quality.publicHypotheses}</strong></div>
      <div><span class="legend-dot violet"></span>Synthetic demo <strong>${quality.synthetic}</strong></div>
      <div><span class="legend-dot gray"></span>User input <strong>${quality.userEntered}</strong></div>`;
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
      <div class="context-kicker">SELECTED CANDIDATE</div>
      <div class="context-person">
        <div class="avatar large">${initials(candidate.name)}</div>
        <div><h3>${esc(candidate.name)}</h3><p>${esc(candidate.title)}</p><span>${esc(candidate.company)}</span></div>
      </div>
      <div class="context-badges">${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${stageBadge(candidate.stage)}</div>
      <div class="context-score">
        <div><span>Match · ${esc(profile.name.split("·")[0].trim())}</span><strong>${result.overall.toFixed(1)}</strong></div>
        ${progress(result.overall, result.overall >= 75 ? "green" : result.overall >= 60 ? "teal" : "amber", result.gatesVerified ? "GATES PASS" : result.gatesPass ? "GATES INFERRED" : "GATE GAP")}
      </div>
      <div class="context-kv">
        <div><span>Confidence</span><strong>${result.confidence}%</strong></div>
        <div><span>Evidence</span><strong>${candidate.evidenceIds.length} items</strong></div>
        <div><span>Gaps</span><strong>${result.gaps.length}</strong></div>
      </div>
      ${result.gaps.length ? `<div class="context-note warn"><strong>证据/能力缺口</strong><span>${result.gaps.map(esc).join(" · ")}</span></div>` : ""}
      ${linked ? `<a class="context-link" href="${routeHref("companyIntel", linked.id)}">${icon("building", 14)} ${esc(linked.name)}</a>` : ""}
      <div class="context-actions">
        <a class="btn small" href="${routeHref("assessment")}">${icon("gauge", 14)} 评估</a>
        <a class="btn small" href="${routeHref("outreach")}">${icon("send", 14)} 沟通</a>
        <a class="btn small" href="${routeHref("interviews")}">${icon("mic", 14)} 面试</a>
      </div>
      <div class="context-divider"></div>
      <div class="context-kicker">NEXT ACTION</div>
      <p class="context-copy">${esc(candidate.nextAction || "补充证据")}</p>`;
  } else if (route.name === "company" || route.name === "companyIntel" || route.name === "companies" || route.name === "orgMap") {
    const people = data.candidates.filter((c) => c.companyId === company.id);
    body = `
      <div class="context-kicker">SELECTED COMPANY</div>
      <div class="context-company"><span class="company-mark">${esc(company.name.slice(0, 2))}</span><div><h3>${esc(company.name)}</h3><p>${esc(company.hq)} · ${esc(company.region)}</p></div></div>
      <div class="context-badges">${dataBadge(company.dataClass)}${company.platforms?.peptide ? badge("PEPTIDE", "amber") : ""}${company.platforms?.adc ? badge("ADC", "orange") : ""}</div>
      <div class="context-kv">
        <div><span>Stage</span><strong>${esc(company.stage)}</strong></div>
        <div><span>Candidates</span><strong>${people.length}</strong></div>
        <div><span>Signals</span><strong>${company.signals?.length || 0}</strong></div>
      </div>
      <div class="mini-bars">${["antibody", "peptide", "commercial", "global", "executive"].map((k) => `<div><span>${k}</span><i><b style="width:${company.talentSupply[k]}%"></b></i><em>${company.talentSupply[k]}</em></div>`).join("")}</div>
      <div class="context-note"><strong>研究提示</strong><span>${esc(company.signal)}</span></div>
      ${people.length ? `<div class="context-kicker">LINKED TALENT</div>${people.slice(0, 4).map((p) => `<a class="context-person-row" href="${routeHref("candidate", p.id)}"><span>${esc(p.name)}</span><small>${esc(p.title)}</small></a>`).join("")}` : ""}`;
  } else if (route.name === "clientReverse" || route.name === "hypotheses") {
    const signals = data.clientReverse?.signals || [];
    const unknowns = data.clientReverse?.unknowns || [];
    const items = data.clientHypotheses?.items || [];
    const validated = items.filter((h) => h.status === "validated").length;
    const testing = items.filter((h) => h.status === "testing").length;
    body = `
      <div class="context-kicker">CLIENT INTELLIGENCE</div>
      <div class="context-stat-row"><div><strong>${signals.length}</strong><span>Signals</span></div><div><strong>${unknowns.length}</strong><span>Unknowns</span></div><div><strong>${items.length}</strong><span>Hypotheses</span></div></div>
      <div class="context-note"><strong>边界</strong><span>观察 → 推断 → 假设 → 验证。未知不是负面，公开信息不是事实。</span></div>
      <div class="context-kv"><div><span>Testing</span><strong>${testing}</strong></div><div><span>Validated</span><strong>${validated}</strong></div><div><span>Open decisions</span><strong>${data.clientReverse?.decisions?.filter((d) => d.status === "open").length || 0}</strong></div></div>
      <div class="context-actions">
        <a class="btn small" href="${routeHref("clientReverse")}">${icon("scan", 14)} 反向情报</a>
        <a class="btn small" href="${routeHref("hypotheses")}">${icon("layers", 14)} 假设排序</a>
      </div>`;
  } else if (route.name === "evidence") {
    body = `
      <div class="context-kicker">EVIDENCE GOVERNANCE</div>
      <div class="context-stat-row"><div><strong>${stats.total}</strong><span>Total</span></div><div><strong>${stats.verified}</strong><span>Verified</span></div><div><strong class="tone-red">${stats.conflicting}</strong><span>Conflicts</span></div></div>
      <div class="context-note"><strong>规则</strong><span>没有证据不等于没有能力；未知不等于不匹配；候选人自述不等于已验证事实。</span></div>
      <div class="context-kicker">DATA QUALITY</div>
      <div class="context-kv"><div><span>Public</span><strong>${quality.publicHypotheses}</strong></div><div><span>Synthetic</span><strong>${quality.synthetic}</strong></div><div><span>Evidence / person</span><strong>${quality.avgEvidence}</strong></div></div>`;
  } else {
    body = `
      <div class="context-kicker">PROJECT PULSE</div>
      <div class="context-stat-row"><div><strong>${quality.companies}</strong><span>Companies</span></div><div><strong>${quality.candidates}</strong><span>Candidates</span></div><div><strong>${stats.verified}</strong><span>Verified</span></div></div>
      <div class="context-kicker">OPEN TASKS</div>
      ${tasks.map((t) => `<div class="context-task"><span class="dot tone-${t.priority === "high" ? "red" : t.priority === "medium" ? "amber" : "gray"}"></span><div><strong>${esc(t.title)}</strong><small>${esc(t.owner)} · ${esc(t.due)}</small></div></div>`).join("") || `<p class="context-copy">没有未完成任务。</p>`}
      <div class="context-divider"></div>
      <div class="context-kicker">DATA DISCIPLINE</div>
      <p class="context-copy">${quality.publicHypotheses} 条公开来源假设未核验；${quality.synthetic} 条模拟记录仅用于演示。</p>
      <a class="context-link" href="${routeHref("evidence")}">${icon("shield", 14)} 打开 Evidence Center</a>`;
  }
  panel.innerHTML = `<div class="context-head"><span>CONTEXT</span><button class="icon-btn" data-action="toggle-context">✕</button></div><div class="context-body">${body}</div>`;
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
    el.innerHTML = `<i></i> ENCRYPTED`;
    el.title = "Encrypted static share. Local workspace data only; the FastAPI core is not connected.";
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
  el.innerHTML = `<i></i> ${apiStatus === "live" ? "CORE LIVE" : apiStatus === "error" ? "CORE ERROR" : "DEMO ONLY"}`;
  el.title = apiStatus === "live" ? "FastAPI core reachable; workspace data is local demo data." : "Workspace is running on local demo data.";
}

renderShell();
renderRoute();
checkApi();
subscribe(() => {
  renderRoute();
});
window.addEventListener("hashchange", renderRoute);
