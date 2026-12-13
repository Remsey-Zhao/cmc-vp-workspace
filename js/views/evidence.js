import { getData, getEvidence, getUI, update, audit, canEdit, isAdmin } from "../store.js";
import { EVIDENCE_STATUS } from "../model.js";
import { navigate, routeHref } from "../router.js";
import { esc, evidenceBadge, dataBadge, confidence, badge, toast, emptyState, openModal, closeModal, download, sectionHead } from "../ui.js";

export function renderEvidence(root, route) {
  const data = getData();
  const state = { q: route.query.q || "", candidate: route.query.candidate || "", company: route.query.company || "", status: route.query.status || "", dataClass: route.query.class || "", tab: route.query.tab || "all" };
  const selected = getEvidence(route.query.evidence) || data.evidence[0];
  const stats = { total: data.evidence.length, verified: 0, pending: 0, conflicts: 0, synthetic: 0 };
  for (const e of data.evidence) {
    if (["verified", "multi_source"].includes(e.status)) stats.verified += 1;
    if (["pending", "partial", "unknown"].includes(e.status)) stats.pending += 1;
    if (e.status === "conflicting") stats.conflicts += 1;
    if (e.dataClass === "synthetic") stats.synthetic += 1;
  }

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">EVIDENCE CENTER · TRACEABILITY</span>
        <h1>统一证据管理</h1>
        <p class="page-sub">每条正式候选人结论必须能追溯到具体证据。没有证据不等于没有能力；未知不等于不匹配；自述不等于已验证。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-export-evidence>导出证据</button>
        <button class="btn primary" data-add-evidence ${canEdit() ? "" : "disabled"}>+ 新增证据</button>
      </div>
    </div>

    <div class="metric-grid" style="grid-template-columns:repeat(5,minmax(0,1fr))">
      <div class="metric"><span class="metric-label">Total evidence</span><strong class="metric-value tone-teal">${stats.total}</strong><span class="metric-sub">all records</span></div>
      <div class="metric"><span class="metric-label">Verified</span><strong class="metric-value tone-green">${stats.verified}</strong><span class="metric-sub">verified / multi-source</span></div>
      <div class="metric"><span class="metric-label">Pending</span><strong class="metric-value tone-amber">${stats.pending}</strong><span class="metric-sub">needs review</span></div>
      <div class="metric"><span class="metric-label">Conflicts</span><strong class="metric-value tone-red">${stats.conflicts}</strong><span class="metric-sub">unresolved</span></div>
      <div class="metric"><span class="metric-label">Synthetic</span><strong class="metric-value tone-violet">${stats.synthetic}</strong><span class="metric-sub">demo only</span></div>
    </div>

    <div class="filter-bar" style="margin-top:12px">
      <label class="field grow"><span>Search</span><input class="input" data-ef="q" value="${esc(state.q)}" placeholder="原文 / 来源 / ID"></label>
      <label class="field"><span>Candidate</span><select class="select" data-ef="candidate"><option value="">All candidates</option>${data.candidates.map((c) => `<option value="${c.id}" ${state.candidate === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Company</span><select class="select" data-ef="company"><option value="">All companies</option>${data.companies.map((c) => `<option value="${c.id}" ${state.company === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Status</span><select class="select" data-ef="status"><option value="">All statuses</option>${EVIDENCE_STATUS.map((s) => `<option value="${s.key}" ${state.status === s.key ? "selected" : ""}>${s.label}</option>`).join("")}</select></label>
      <label class="field"><span>Data</span><select class="select" data-ef="dataClass"><option value="">All data</option><option value="public_hypothesis" ${state.dataClass === "public_hypothesis" ? "selected" : ""}>Public hypothesis</option><option value="synthetic" ${state.dataClass === "synthetic" ? "selected" : ""}>Synthetic</option><option value="user_entered" ${state.dataClass === "user_entered" ? "selected" : ""}>User input</option></select></label>
      <span class="filter-count" id="evCount"></span>
    </div>

    <div class="filter-chips" style="margin-bottom:10px"><button class="filter-chip ${state.tab === "all" ? "active" : ""}" data-ev-tab="all">All evidence</button><button class="filter-chip ${state.tab === "conflicts" ? "active" : ""}" data-ev-tab="conflicts">Conflicts ${stats.conflicts}</button><button class="filter-chip ${state.tab === "pending" ? "active" : ""}" data-ev-tab="pending">Pending ${stats.pending}</button><button class="filter-chip ${state.tab === "public" ? "active" : ""}" data-ev-tab="public">Public hypotheses</button></div>

    <div class="evidence-layout">
      <div class="panel">
        <div class="table-wrap"><table class="data evidence-table"><colgroup><col style="width:76px"><col style="width:88px"><col style="width:124px"><col><col style="width:70px"></colgroup><thead><tr><th>ID</th><th>Subject</th><th>Source</th><th>Original text</th><th>Status</th></tr></thead><tbody id="evidenceBody"></tbody></table></div>
        <div class="panel-note">证据是独立实体；冲突不强行合并。正式推荐必须能追溯到 Evidence ID。</div>
      </div>
      <div id="evidenceDetail">${selected ? evidenceDetail(selected, data) : emptyState("没有证据", "新增一条证据。")}</div>
    </div>
  `;

  const body = root.querySelector("#evidenceBody");
  const count = root.querySelector("#evCount");

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return data.evidence.filter((e) => {
      if (state.tab === "conflicts" && e.status !== "conflicting") return false;
      if (state.tab === "pending" && !["pending", "partial", "unknown"].includes(e.status)) return false;
      if (state.tab === "public" && e.dataClass !== "public_hypothesis") return false;
      if (q && !`${e.id} ${e.originalText} ${e.source} ${e.candidateId} ${e.companyId}`.toLowerCase().includes(q)) return false;
      if (state.candidate && e.candidateId !== state.candidate) return false;
      if (state.company && e.companyId !== state.company) return false;
      if (state.status && e.status !== state.status) return false;
      if (state.dataClass && e.dataClass !== state.dataClass) return false;
      return true;
    });
  }

  function paint() {
    const rows = filtered();
    count.textContent = `${rows.length} / ${data.evidence.length}`;
    body.innerHTML = rows.length ? rows.map((e) => {
      const subject = e.candidateId ? (data.candidates.find((c) => c.id === e.candidateId)?.name || e.candidateId) : (data.companies.find((c) => c.id === e.companyId)?.name || e.companyId || "—");
      return `<tr class="evidence-row ${selected?.id === e.id ? "active" : ""}" data-evidence-row="${e.id}"><td class="code">${esc(e.id)}</td><td><strong>${esc(subject)}</strong><div class="small dim">${e.candidateId ? "person" : "company"}</div></td><td>${esc(e.source)}${e.url ? ` <a class="link-chip" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">源网页 ↗</a>` : ""}<div class="small dim">${esc(e.publicationDate || e.accessDate)}</div></td><td><div class="evidence-text">${esc(e.originalText)}</div></td><td>${evidenceBadge(e.status)}</td></tr>`;
    }).join("") : `<tr><td colspan="5">${emptyState("没有匹配证据", "调整筛选条件。")}</td></tr>`;
    body.querySelectorAll("[data-evidence-row]").forEach((row) => row.addEventListener("click", () => navigate(`evidence?evidence=${row.dataset.evidenceRow}${state.tab !== "all" ? `&tab=${state.tab}` : ""}`)));
  }

  root.querySelectorAll("[data-ef]").forEach((el) => el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
    state[el.dataset.ef] = el.value;
    paint();
  }));
  root.querySelectorAll("[data-ev-tab]").forEach((btn) => btn.addEventListener("click", () => navigate(`evidence?tab=${btn.dataset.evTab}`)));

  root.querySelector("[data-add-evidence]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增", "red");
    openModal({
      title: "新增证据",
      wide: true,
      body: `<div class="form-grid">
        <label class="field"><span>主体类型</span><select class="select" id="evSubjectType"><option value="candidate">Candidate</option><option value="company">Company</option></select></label>
        <label class="field"><span>主体</span><select class="select" id="evSubject">${data.candidates.map((c) => `<option value="${c.id}" data-type="candidate">${esc(c.name)} · ${esc(c.company)}</option>`).join("")}${data.companies.map((c) => `<option value="${c.id}" data-type="company">${esc(c.name)}</option>`).join("")}</select></label>
        <label class="field"><span>来源 *</span><input class="input" id="evSource" placeholder="公告 / 官网 / 专利 / 会议 / 背调"></label>
        <label class="field"><span>URL</span><input class="input" id="evUrl"></label>
        <label class="field"><span>发布日期</span><input class="input" id="evPub" placeholder="2026-12"></label>
        <label class="field"><span>类型</span><select class="select" id="evType"><option>public_profile</option><option>company_profile</option><option>patent</option><option>paper</option><option>conference</option><option>reference</option><option>user_input</option></select></label>
        <label class="field"><span>状态</span><select class="select" id="evStatus">${EVIDENCE_STATUS.filter((s) => s.key !== "synthetic").map((s) => `<option value="${s.key}">${s.label}</option>`).join("")}</select></label>
        <label class="field"><span>置信度</span><input class="input" id="evConf" type="number" min="0" max="1" step="0.05" value="0.6"></label>
        <label class="field" style="grid-column:1/-1"><span>原文摘录 *</span><textarea class="textarea" id="evText" placeholder="只记录原文/事实，不写推断"></textarea></label>
      </div><div class="notice" style="margin-top:10px">不要求候选人提供机密文件；公开信息只能证明“存在”，不能证明“本人负责”。</div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="saveNewEvidence">保存证据</button>`,
      onMount(modal) {
        modal.querySelector("#saveNewEvidence").addEventListener("click", () => {
          const source = modal.querySelector("#evSource").value.trim();
          const text = modal.querySelector("#evText").value.trim();
          if (!source || !text) return toast("来源与原文摘录必填", "red");
          const subject = modal.querySelector("#evSubject").value;
          const type = modal.querySelector("#evSubjectType").value;
          const id = `evd_user_${Date.now()}`;
          update((draft) => {
            draft.evidence.push({ id, candidateId: type === "candidate" ? subject : null, companyId: type === "company" ? subject : null, source, url: modal.querySelector("#evUrl").value, publicationDate: modal.querySelector("#evPub").value, accessDate: new Date().toISOString().slice(0, 10), originalText: text, language: "zh", type: modal.querySelector("#evType").value, status: modal.querySelector("#evStatus").value, confidence: Number(modal.querySelector("#evConf").value || 0.5), reviewer: "未审核", verificationDate: "", dataClass: "user_entered", note: "" });
            audit("evidence.add", "evidence", id, `新增证据 ${source}`);
          });
          closeModal();
          toast("证据已保存");
        });
      },
    });
  });

  root.querySelector("[data-export-evidence]")?.addEventListener("click", () => {
    const rows = filtered();
    const header = ["ID", "Candidate ID", "Company ID", "Source", "URL", "Publication", "Access", "Text", "Type", "Status", "Confidence", "Reviewer", "Data class"];
    const content = [header, ...rows.map((e) => [e.id, e.candidateId || "", e.companyId || "", e.source, e.url, e.publicationDate, e.accessDate, e.originalText, e.type, e.status, e.confidence, e.reviewer, e.dataClass])].map((r) => r.map((v) => `"${String(v ?? "").replaceAll('"', '""')}"`).join(",")).join("\n");
    download("cmc-evidence.csv", content, "text/csv;charset=utf-8");
  });

  const detail = root.querySelector("#evidenceDetail");
  if (selected) bindDetail(detail, selected);

  function bindDetail(container, evidence) {
    container.querySelector("[data-verify-evidence]")?.addEventListener("click", () => review(evidence, "verified"));
    container.querySelector("[data-conflict-evidence]")?.addEventListener("click", () => review(evidence, "conflicting"));
    container.querySelector("[data-reject-evidence]")?.addEventListener("click", () => review(evidence, "unknown"));
    container.querySelector("[data-resolve-conflict]")?.addEventListener("click", () => review(evidence, "verified"));
  }

  function review(evidence, status) {
    if (!isAdmin()) return toast("需要 admin 角色才能审核证据；可在 Settings 切换演示角色", "red");
    update((draft) => {
      const e = draft.evidence.find((x) => x.id === evidence.id);
      e.versions = e.versions || [];
      e.versions.unshift({ at: new Date().toISOString(), status: e.status, reviewer: e.reviewer, confidence: e.confidence });
      e.status = status;
      e.reviewer = "AC · Partner";
      e.verificationDate = new Date().toISOString().slice(0, 10);
      audit("evidence.review", "evidence", e.id, `证据状态更新为 ${status}`);
    });
    toast(`证据状态已更新：${status}`);
  }

  paint();
}

function evidenceDetail(e, data) {
  const subject = e.candidateId ? (data.candidates.find((c) => c.id === e.candidateId)?.name || e.candidateId) : (data.companies.find((c) => c.id === e.companyId)?.name || e.companyId || "—");
  return `<div class="evidence-detail">
    <div class="row" style="justify-content:space-between"><span class="eyebrow">EVIDENCE DETAIL</span>${evidenceBadge(e.status)}</div>
    <h3>${esc(e.id)}</h3>
    <div class="row" style="gap:5px">${dataBadge(e.dataClass)}${badge(e.type, "gray")}${confidence(e.confidence)}</div>
    <div class="evidence-original">${esc(e.originalText)}</div>
    <div class="evidence-meta">
      <div><span>Subject</span><strong>${esc(subject)}</strong></div>
      <div><span>Source</span><strong>${esc(e.source)}</strong></div>
      <div><span>源网页</span><strong>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">打开源网页 ↗</a>` : "—"}</strong></div>
      <div><span>Published</span><strong>${esc(e.publicationDate || "—")}</strong></div>
      <div><span>Accessed</span><strong>${esc(e.accessDate || "—")}</strong></div>
      <div><span>Reviewer</span><strong>${esc(e.reviewer || "—")}</strong></div>
      <div><span>Verified</span><strong>${esc(e.verificationDate || "—")}</strong></div>
      <div><span>Language</span><strong>${esc(e.language || "—")}</strong></div>
    </div>
    ${e.note ? `<div class="notice">${esc(e.note)}</div>` : ""}
    ${e.versions?.length ? `<div class="divider"></div><div class="card-kicker" style="margin-bottom:6px">VERSIONS</div>${e.versions.slice(0, 3).map((v) => `<div class="split-line"><span>${esc(v.at)}</span><strong>${esc(v.status)}</strong></div>`).join("")}` : ""}
    <div class="divider"></div>
    <div class="row" style="gap:6px;flex-wrap:wrap">
      ${e.status === "conflicting" ? `<button class="btn small primary" data-resolve-conflict>解决冲突</button>` : ""}
      <button class="btn small" data-verify-evidence>Verify</button>
      <button class="btn small" data-conflict-evidence>Flag conflict</button>
      <button class="btn small danger" data-reject-evidence>Reject</button>
    </div>
    <div class="notice warn" style="margin-top:9px">审核需要 admin 角色；默认 consultant 只能查看。所有审核动作写入审计日志。</div>
    ${e.candidateId ? `<a class="context-link" href="${routeHref("candidate", e.candidateId)}">Open candidate →</a>` : ""}
    ${e.companyId ? `<a class="context-link" href="${routeHref("companyIntel", e.companyId)}">Open company →</a>` : ""}
  </div>`;
}
