const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (ch) => ESC[ch]);

export function safeHttpUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

export function candidateLinks(candidate, company) {
  if (!candidate) return [];
  if (candidate.synthetic) {
    return [{ label: "模拟人才 · 无真实外部链接", url: "", disabled: true }];
  }
  const query = [candidate.nameEn || candidate.name, candidate.company, candidate.title]
    .filter(Boolean).join(" ");
  const links = [];
  const linkedin = safeHttpUrl(candidate.linkedinUrl);
  if (linkedin) links.push({ label: "领英主页", url: linkedin, kind: "linkedin" });
  else {
    links.push({
      label: "领英搜索",
      url: `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}`,
      kind: "linkedin_search",
    });
  }
  const source = safeHttpUrl(candidate.sourceUrl);
  if (source) links.push({ label: "信息来源", url: source, kind: "source" });
  const website = safeHttpUrl(company?.website || candidate.companyWebsite);
  if (website) links.push({ label: "公司官网", url: website, kind: "company" });
  if (!source) {
    links.push({
      label: "公开来源搜索",
      url: `https://www.bing.com/search?q=${encodeURIComponent(`${query} CMC`)}`,
      kind: "search",
    });
  }
  return links;
}

export function externalLink(link, className = "badge tone-gray") {
  if (!link?.url) {
    return `<span class="${className} ${link?.disabled ? "tone-violet" : ""}">${esc(link?.label || "无链接")}</span>`;
  }
  const hint = String(link.kind || "").includes("search")
    ? "外部搜索会把姓名/公司作为关键词发送到目标网站"
    : "在新标签打开外部链接";
  return `<a class="${className}" href="${esc(link.url)}" target="_blank" rel="noopener noreferrer" title="${esc(hint)}">${esc(link.label)} ↗</a>`;
}

export function localizeTerms(value) {
  return String(value ?? "")
    .replace(/\bADC\s*\/\s*PDC\b/gi, "抗体偶联/多肽偶联")
    .replace(/\bADC\b/g, "抗体偶联")
    .replace(/\bPDC\b/g, "多肽偶联")
    .replace(/\bCDMO\b/gi, "合同研发生产")
    .replace(/\bSPPS\b/g, "固相多肽合成")
    .replace(/\bGLP-1\b/g, "胰高血糖素样肽-1")
    .replace(/\blinker\b/gi, "连接子")
    .replace(/\bPAI\b/g, "批准前检查")
    .replace(/\bBLA\b/g, "生物制品许可申请")
    .replace(/\bIND\b/g, "临床试验申请")
    .replace(/\bGMP\b/g, "生产质量管理规范")
    .replace(/\bMSAT\b/g, "制造科学")
    .replace(/\bUSP\b/g, "上游工艺")
    .replace(/\bDSP\b/g, "下游纯化")
    .replace(/\bDS\b/g, "原液")
    .replace(/\bDP\b/g, "制剂")
    .replace(/\bAPI\b/g, "原料药")
    .replace(/\bSVP\b/g, "高级副总裁")
    .replace(/\bVP\b/g, "副总裁")
    .replace(/\bCTO\b/g, "首席技术官")
    .replace(/\bCEO\b/g, "首席执行官")
    .replace(/\bCOO\b/g, "首席运营官")
    .replace(/\bP&L\b/g, "盈亏")
    .replace(/\bBD\b/g, "商务拓展")
    .replace(/\bQA\b/g, "质量保证")
    .replace(/\bQC\b/g, "质量控制")
    .replace(/\bManufacturing\b/gi, "制造")
    .replace(/\bscope\b/gi, "职责范围")
    .replace(/\breadiness\b/gi, "准备度")
    .replace(/\bgap\b/gi, "缺口")
    .replace(/\bmRNA\b/gi, "信使核糖核酸")
    .replace(/\bsiRNA\b/gi, "小干扰核糖核酸")
    .replace(/\bBiologics\b/gi, "生物药")
    .replace(/\bBiotech\b/gi, "生物科技");
}

export function initials(name = "") {
  const parts = String(name).trim().split(/\s+/);
  if (parts.length > 1) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  return String(name).slice(0, 2).toUpperCase();
}

export function fmtDate(value) {
  if (!value) return "—";
  return String(value).slice(0, 10);
}

export function fmtDateTime(value) {
  if (!value) return "—";
  return String(value).replace("T", " ").slice(0, 16);
}

export function pct(value, digits = 0) {
  return `${Number(value || 0).toFixed(digits)}%`;
}

export function toneClass(tone) {
  return ["teal", "green", "amber", "orange", "red", "violet", "blue", "steel", "gray"].includes(tone) ? tone : "gray";
}

export function badge(text, tone = "gray", extra = "") {
  return `<span class="badge tone-${toneClass(tone)} ${extra}">${esc(text)}</span>`;
}

export function dot(tone = "gray") {
  return `<span class="dot tone-${toneClass(tone)}"></span>`;
}

export function dataBadge(dataClass, compact = false) {
  const map = {
    public_hypothesis: ["公开假设", "amber", "公开来源假设，未核验"],
    synthetic: ["模拟数据", "violet", "模拟数据，仅用于演示"],
    user_entered: ["用户录入", "blue", "用户录入"],
    demo_assumption: ["演示假设", "gray", "演示假设"],
    ai_draft: ["智能草稿", "teal", "智能草稿，需人工复核"],
    inference: ["分析推断", "amber", "分析推断"],
    hypothesis: ["未验证假设", "amber", "未验证假设，不能当作事实"],
    fact: ["公开事实", "green", "公开事实，仍需复核"],
    prediction: ["预测", "violet", "预测，有假设与不确定性"],
    signal: ["信号", "teal", "可观察信号"],
  };
  const [label, tone, title] = map[dataClass] || [String(dataClass || "UNKNOWN").toUpperCase(), "gray", "未知数据类别"];
  return `<span class="badge tone-${tone} data-badge" title="${esc(title)}">${compact ? label.slice(0, 4) : label}</span>`;
}

export function typeBadge(type) {
  const map = {
    antibody: ["抗体/生物药", "teal"],
    multi: ["多平台药企", "blue"],
    adc: ["抗体偶联/新锐", "orange"],
    cdmo: ["合同研发生产/多肽源", "violet"],
    global: ["全球药企", "steel"],
    peptide: ["多肽", "amber"],
  };
  const [label, tone] = map[type] || [type || "—", "gray"];
  return badge(label, tone);
}

export function poolBadge(pool) {
  const map = {
    A: ["A POOL · 双平台", "green"],
    B: ["B POOL · 抗体优先", "teal"],
    C: ["C POOL · 多肽优先", "orange"],
    unassigned: ["UNASSIGNED", "gray"],
  };
  const [label, tone] = map[pool] || [pool, "gray"];
  return `<span class="badge tone-${tone} pool-badge">${esc(label)}</span>`;
}

export function stageBadge(stage) {
  const map = {
    researching: ["Researching", "gray"],
    longlist: ["Longlist", "steel"],
    contacted: ["Contacted", "amber"],
    interview: ["Interview", "violet"],
    shortlist: ["Shortlist", "teal"],
    recommended: ["Recommended", "green"],
    offer: ["Offer", "orange"],
    onboard: ["Onboard", "blue"],
    not_interested: ["Not Interested", "red"],
  };
  const [label, tone] = map[stage] || [stage, "gray"];
  return `<span class="badge tone-${tone}">${esc(label)}</span>`;
}

export function gateBadge(assessment) {
  if (!assessment) return badge("—", "gray");
  if (!assessment.gatesPass) return badge("GAP", "red");
  if (!assessment.gatesVerified) return badge("INFERRED", "amber");
  return badge("PASS", "green");
}

export function outreachBadge(status) {
  const map = {
    not_contacted: ["Not Contacted", "gray"],
    researching: ["Researching", "steel"],
    ready: ["Ready", "amber"],
    draft_created: ["Draft", "violet"],
    approved: ["Approved", "teal"],
    contacted: ["Contacted", "blue"],
    responded: ["Responded", "green"],
    meeting_scheduled: ["Meeting", "green"],
    in_discussion: ["In Discussion", "teal"],
    not_interested: ["Not Interested", "red"],
    on_hold: ["On Hold", "orange"],
  };
  const [label, tone] = map[status] || [status, "gray"];
  return `<span class="badge tone-${tone}">${esc(label)}</span>`;
}

export function evidenceBadge(status) {
  const map = {
    verified: ["Verified", "green"],
    multi_source: ["Multi-source", "teal"],
    partial: ["Partial", "amber"],
    pending: ["Pending", "orange"],
    unknown: ["Unknown", "gray"],
    conflicting: ["Conflict", "red"],
    synthetic: ["Synthetic", "violet"],
  };
  const [label, tone] = map[status] || [status || "Unknown", "gray"];
  return `<span class="badge tone-${tone}">${esc(label)}</span>`;
}

export function classificationBadge(value) {
  const map = {
    fact: ["FACT", "green"],
    signal: ["SIGNAL", "teal"],
    inference: ["INFERENCE", "amber"],
    prediction: ["PREDICTION", "violet"],
  };
  const [label, tone] = map[value] || [String(value).toUpperCase(), "gray"];
  return `<span class="badge tone-${tone}">${esc(label)}</span>`;
}

export function confidence(value, label = true) {
  const n = Math.round(Number(value || 0) * 100);
  const tone = n >= 80 ? "green" : n >= 60 ? "teal" : n >= 40 ? "amber" : "red";
  return `<span class="confidence"><span class="confidence-track"><i class="tone-${tone}" style="width:${Math.max(2, Math.min(100, n))}%"></i></span>${label ? `<span class="confidence-label">${n}%</span>` : ""}</span>`;
}

export function score(value, suffix = "") {
  return `<span class="score">${Number(value || 0).toFixed(1)}${suffix}</span>`;
}

export function progress(value, tone = "teal", label = "") {
  const n = Math.max(0, Math.min(100, Number(value) || 0));
  return `<div class="progress-row"><div class="progress"><i class="tone-${tone}" style="width:${n}%"></i></div>${label ? `<span class="progress-label">${esc(label)}</span>` : ""}</div>`;
}

export function levelDots(level, max = 5, tone = "teal") {
  return `<span class="level-dots">${Array.from({ length: max }, (_, i) => `<i class="${i < level ? `on tone-${tone}` : ""}"></i>`).join("")}</span>`;
}

export function emptyState(title, body, action = "") {
  return `<div class="empty-state"><div class="empty-icon">◇</div><h3>${esc(title)}</h3><p>${esc(body)}</p>${action}</div>`;
}

export function sectionHead(title, kicker = "", actions = "") {
  return `<div class="section-head"><div>${kicker ? `<span class="eyebrow">${esc(kicker)}</span>` : ""}<h2>${title}</h2></div>${actions ? `<div class="section-actions">${actions}</div>` : ""}</div>`;
}

export function panel(title, body, { kicker = "", actions = "", className = "" } = {}) {
  return `<section class="panel ${className}">
    <div class="panel-head">
      <div>${kicker ? `<span class="eyebrow">${esc(kicker)}</span>` : ""}<h3>${esc(title)}</h3></div>
      ${actions ? `<div class="panel-actions">${actions}</div>` : ""}
    </div>
    <div class="panel-body">${body}</div>
  </section>`;
}

export function metric(label, value, sub = "", tone = "teal", action = "") {
  const tag = action ? (action.startsWith("#") ? "a" : "button") : "div";
  const actionAttr = tag === "a" ? `href="${action}"` : tag === "button" ? `data-action="${action}"` : "";
  return `<${tag} class="metric ${action ? "metric-action" : ""}" ${actionAttr}>
    <span class="metric-label">${esc(label)}</span>
    <strong class="metric-value tone-${tone}">${value}</strong>
    ${sub ? `<span class="metric-sub">${sub}</span>` : ""}
  </${tag}>`;
}

export function kv(items) {
  return `<div class="kv">${items.map(([k, v]) => `<span class="kv-key">${esc(k)}</span><span class="kv-value">${v}</span>`).join("")}</div>`;
}

export function tabs(items, active, actionPrefix = "tab") {
  return `<div class="tabs">${items.map(([key, label, count]) => `<button class="tab ${key === active ? "active" : ""}" data-action="${actionPrefix}" data-value="${esc(key)}">${esc(label)}${count != null ? `<span>${count}</span>` : ""}</button>`).join("")}</div>`;
}

export function toast(message, tone = "teal") {
  const root = document.getElementById("toastRoot");
  if (!root) return;
  const el = document.createElement("div");
  el.className = `toast tone-${tone}`;
  el.innerHTML = `<strong>${esc(message)}</strong>`;
  root.appendChild(el);
  setTimeout(() => el.classList.add("show"), 10);
  setTimeout(() => {
    el.classList.remove("show");
    setTimeout(() => el.remove(), 250);
  }, 3200);
}

export function openModal({ title, body, actions = "", wide = false, onMount }) {
  const root = document.getElementById("modalRoot");
  root.innerHTML = `<div class="modal-backdrop" data-action="modal-close"></div>
    <div class="modal ${wide ? "modal-wide" : ""}" role="dialog" aria-modal="true">
      <div class="modal-head"><div><span class="eyebrow">工作台操作</span><h2>${esc(title)}</h2></div><button class="icon-btn" data-action="modal-close" aria-label="关闭">✕</button></div>
      <div class="modal-body">${body}</div>
      ${actions ? `<div class="modal-actions">${actions}</div>` : ""}
    </div>`;
  document.body.classList.add("modal-open");
  if (onMount) onMount(root.querySelector(".modal"));
}

export function closeModal() {
  const root = document.getElementById("modalRoot");
  if (!root) return;
  root.innerHTML = "";
  document.body.classList.remove("modal-open");
}

export function confirmDialog(title, body, onConfirm, confirmLabel = "确认") {
  openModal({
    title,
    body: `<p class="modal-copy">${body}</p>`,
    actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn danger" id="confirmAction">${esc(confirmLabel)}</button>`,
    onMount(modal) {
      modal.querySelector("#confirmAction").addEventListener("click", () => {
        closeModal();
        onConfirm();
      });
    },
  });
}

export function download(filename, content, type = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    return true;
  }
}

export function csv(rows) {
  return rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
}

export function debounce(fn, wait = 180) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

const ICONS = {
  overview: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  diagnosis: '<path d="M4 5h16M4 12h10M4 19h7"/><circle cx="18" cy="12" r="2"/><circle cx="15" cy="19" r="2"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  building: '<path d="M4 21V5l8-3v19M12 8h8v13M7 8h2M7 12h2M7 16h2M16 12h1M16 16h1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  news: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/><circle cx="12" cy="18" r="1.5"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
  file: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/>',
  kanban: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3 9-8 11-5-2-8-6-8-11V5l8-3z"/><path d="M8 12l3 3 5-6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2-1-2-3-2 1a7 7 0 0 0-1.7-1L15 4h-4l-.2 3a7 7 0 0 0-1.7 1L7 7l-2 3 2 1a7 7 0 0 0 0 2l-2 1 2 3 2-1a7 7 0 0 0 1.7 1L11 20h4l.2-3a7 7 0 0 0 1.7-1l2 1 2-3-2-1c.1-.3.1-.7.1-1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="M9 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  check: '<path d="M5 12l4 4L19 6"/>',
  alert: '<path d="M12 3l9 17H3L12 3z"/><path d="M12 9v5M12 17h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5z"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 5M20 4v7h-7"/>',
  eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  scan: '<path d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/><circle cx="12" cy="12" r="3"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 12l9 5 9-5M3 16l9 5 9-5"/>',
  network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M12 8v3M10 12l-4 4M14 12l4 4M7 16h10"/>',
  scale: '<path d="M12 3v18M5 7h14M7 7l-3 6h6L7 7zM17 7l-3 6h6l-3-6z"/>',
};

export function icon(name, size = 16) {
  const path = ICONS[name] || ICONS.overview;
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}
