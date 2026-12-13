import { getData, getCandidate, getCompany, getUI, update, audit, canEdit, isAdmin, activeProfile, profileAssessment } from "../store.js";
import { COMPETENCIES, DIMENSIONS, EVIDENCE_STATUS, STAGES } from "../model.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, poolBadge, stageBadge, badge, evidenceBadge, confidence, levelDots, progress, toast, emptyState, openModal, closeModal, sectionHead, panel, gateBadge, candidateLinks, externalLink } from "../ui.js";

export function renderCandidate(root, route) {
  const data = getData();
  const candidate = getCandidate(route.params.id) || data.candidates[0];
  getUI().selectedCandidateId = candidate.id;
  const tab = route.query.tab || "overview";
  const company = getCompany(candidate.companyId);
  const profile = activeProfile();
  const assessment = profileAssessment(candidate, profile.id);
  const evidence = data.evidence.filter((e) => e.candidateId === candidate.id);
  const editable = canEdit();
  const tabs = [["overview", "Overview"], ["career", "Career Timeline"], ["technical", "Technical Experience"], ["projects", "Projects"], ["leadership", "Leadership"], ["evidence", "Evidence"]];

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">CANDIDATE INTELLIGENCE · ${esc(candidate.id)}</span>
        <h1>${esc(candidate.name)}</h1>
        <p class="page-sub">${esc(candidate.title)} · <a href="${company ? routeHref("companyIntel", company.id) : "#"}">${esc(candidate.company)}</a> · ${esc(candidate.region)} ${candidate.years ? `· ${candidate.years} 年经验` : ""}</p>
      </div>
      <div class="page-actions">
        <select class="select" data-stage style="width:130px" ${editable ? "" : "disabled"}>${STAGES.map((s) => `<option value="${s.key}" ${candidate.stage === s.key ? "selected" : ""}>${s.label}</option>`).join("")}</select>
        <button class="btn" data-add-evidence ${editable ? "" : "disabled"}>+ Evidence</button>
        <a class="btn primary" href="${routeHref("recommendation", "", { candidate: candidate.id })}">生成推荐报告</a>
      </div>
    </div>

    <div class="company-hero" style="margin-bottom:12px">
      <div>
        <div class="hero-badges">${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${stageBadge(candidate.stage)}${candidate.synthetic ? badge("DEMO ONLY", "violet") : ""}${candidate.verification === "unverified" ? badge("UNVERIFIED", "amber") : ""}</div>
        <p class="card-copy" style="margin-top:10px;max-width:760px">${esc(candidate.summary)}</p>
        <div class="tag-row" style="margin-top:8px">${candidate.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div>
        <div class="candidate-external-links">${candidateLinks(candidate, company).map((link) => externalLink(link, "btn small")).join("")}</div>
      </div>
      <div class="hero-metrics">
        <div><strong>${assessment.overall.toFixed(1)}</strong><span>Match</span></div>
        <div><strong>${assessment.gatesVerified ? "PASS" : assessment.gatesPass ? "INFERRED" : "GAP"}</strong><span>Hard gates</span></div>
        <div><strong>${evidence.length}</strong><span>Evidence</span></div>
      </div>
    </div>

    <div class="tabs" style="margin-bottom:12px">${tabs.map(([key, label]) => `<button class="tab ${tab === key ? "active" : ""}" data-candidate-tab="${key}">${label}</button>`).join("")}</div>
    <div id="candidateTab"></div>
  `;

  const box = root.querySelector("#candidateTab");
  if (tab === "overview") box.innerHTML = overviewTab(candidate, company, assessment, evidence);
  if (tab === "career") box.innerHTML = careerTab(candidate);
  if (tab === "technical") box.innerHTML = technicalTab(candidate);
  if (tab === "projects") box.innerHTML = projectsTab(candidate);
  if (tab === "leadership") box.innerHTML = leadershipTab(candidate);
  if (tab === "evidence") box.innerHTML = evidenceTab(candidate, evidence);

  root.querySelectorAll("[data-candidate-tab]").forEach((btn) => btn.addEventListener("click", () => {
    navigate(`candidate/${candidate.id}?tab=${btn.dataset.candidateTab}`);
  }));

  root.querySelectorAll("[data-evidence-link]").forEach((btn) => btn.addEventListener("click", () => {
    if (btn.dataset.evidenceLink) navigate(`evidence?evidence=${btn.dataset.evidenceLink}`);
    else toast("该项能力还没有证据", "amber");
  }));

  root.querySelectorAll("[data-career]").forEach((item) => item.addEventListener("click", () => {
    root.querySelectorAll("[data-career]").forEach((x) => x.classList.remove("active"));
    item.classList.add("active");
  }));

  root.querySelector("[data-stage]")?.addEventListener("change", (event) => {
    if (!canEdit()) return toast("只读角色无法修改", "red");
    update((draft) => {
      const c = draft.candidates.find((x) => x.id === candidate.id);
      c.stage = event.target.value;
      audit("candidate.stage", "candidate", c.id, `阶段更新为 ${event.target.value}`);
    });
    toast("候选人阶段已更新");
  });

  root.querySelector("[data-add-evidence]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增证据", "red");
    openModal({
      title: "新增证据",
      wide: true,
      body: `<div class="form-grid">
        <label class="field"><span>来源 *</span><input class="input" id="evSource" placeholder="公司公告 / 官网 / 专利 / 会议 / 背调"></label>
        <label class="field"><span>来源 URL</span><input class="input" id="evUrl" placeholder="https://"></label>
        <label class="field"><span>发布日期</span><input class="input" id="evPub" placeholder="2026-12"></label>
        <label class="field"><span>证据类型</span><select class="select" id="evType"><option>public_profile</option><option>interview</option><option>reference</option><option>project</option><option>user_input</option></select></label>
        <label class="field"><span>状态</span><select class="select" id="evStatus">${EVIDENCE_STATUS.filter((s) => s.key !== "synthetic").map((s) => `<option value="${s.key}">${s.label}</option>`).join("")}</select></label>
        <label class="field"><span>置信度 0–1</span><input class="input" id="evConf" type="number" min="0" max="1" step="0.05" value="0.6"></label>
        <label class="field" style="grid-column:1/-1"><span>原文摘录 *</span><textarea class="textarea" id="evText" placeholder="只记录原文/事实，不写推断"></textarea></label>
      </div><div class="notice" style="margin-top:10px">不得要求候选人提供前雇主机密文件。公开信息只能证明“存在”，不能证明“本人负责”。</div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="saveEvidence">保存证据</button>`,
      onMount(modal) {
        modal.querySelector("#saveEvidence").addEventListener("click", () => {
          const source = modal.querySelector("#evSource").value.trim();
          const text = modal.querySelector("#evText").value.trim();
          if (!source || !text) return toast("来源与原文摘录必填", "red");
          const id = `evd_user_${Date.now()}`;
          update((draft) => {
            draft.evidence.push({
              id, candidateId: candidate.id, companyId: candidate.companyId, source,
              url: modal.querySelector("#evUrl").value, publicationDate: modal.querySelector("#evPub").value,
              accessDate: new Date().toISOString().slice(0, 10), originalText: text, language: "zh",
              type: modal.querySelector("#evType").value, status: modal.querySelector("#evStatus").value,
              confidence: Number(modal.querySelector("#evConf").value || 0.5), reviewer: "AC · Partner",
              verificationDate: new Date().toISOString().slice(0, 10), dataClass: "user_entered", note: "",
            });
            const c = draft.candidates.find((x) => x.id === candidate.id);
            c.evidenceIds.push(id);
            audit("evidence.add", "candidate", candidate.id, `新增证据 ${source}`);
          });
          closeModal();
          toast("证据已保存");
        });
      },
    });
  });
}

function overviewTab(candidate, company, assessment, evidence) {
  return `<div class="grid grid-2-1">
    ${panel("Profile", `<div class="split-line"><span>Current title</span><strong>${esc(candidate.title)}</strong></div>
      <div class="split-line"><span>Company</span><strong>${company ? `<a href="${routeHref("companyIntel", company.id)}">${esc(company.name)}</a>` : esc(candidate.company)}</strong></div>
      <div class="split-line"><span>Region</span><strong>${esc(candidate.region)}</strong></div>
      <div class="split-line"><span>Years</span><strong>${candidate.years || "待核实"}</strong></div>
      <div class="split-line"><span>Education</span><strong>${esc(candidate.education)}</strong></div>
      <div class="split-line"><span>Current since</span><strong>${esc(candidate.currentSince)}</strong></div>
      <div class="split-line"><span>Next action</span><strong>${esc(candidate.nextAction)}</strong></div>
      <div class="split-line"><span>Data class</span><strong>${dataBadge(candidate.dataClass, true)}</strong></div>
      <div class="split-line"><span>Source path</span><strong>${esc((candidate.sourcePath || []).join(" → ") || "待核实")}</strong></div>
      <div class="split-line"><span>Research status</span><strong>${esc(candidate.verification || "unverified")}</strong></div>
      <div class="notice ${candidate.dataClass === "synthetic" ? "warn" : ""}" style="margin-top:12px">${candidate.dataClass === "synthetic" ? "<strong>模拟候选人。</strong> 履历、项目、评分均为演示数据，不代表真实人物。" : candidate.dataClass === "fact" ? "<strong>公开来源事实。</strong> 当前职位有公开来源；履历、团队、薪酬与项目归属仍需核验。" : "<strong>公开来源假设。</strong> 职位与履历未核验；不得据此直接外联或推荐。"}</div>`, { kicker: "PROFILE" })}
    ${panel("Match summary", `<div class="spread"><div><span class="card-kicker">WEIGHTED MATCH</span><strong class="metric-value tone-${assessment.overall >= 75 ? "green" : assessment.overall >= 60 ? "teal" : "amber"}" style="font-size:32px">${assessment.overall.toFixed(1)}</strong></div><div style="text-align:right"><span class="small dim">Confidence</span><strong class="score">${assessment.confidence}%</strong></div></div>
      <div class="divider"></div>
      ${DIMENSIONS.map((d) => `<div style="margin-bottom:8px"><div class="spread" style="margin-bottom:3px"><span class="small muted">${esc(d.label)}</span><span class="code">${assessment.dims[d.key].level.toFixed(1)} / 5</span></div><div class="progress"><i class="tone-${assessment.dims[d.key].level >= 3.5 ? "teal" : "amber"}" style="width:${assessment.dims[d.key].level * 20}%"></i></div></div>`).join("")}
      <div class="gate-list" style="margin-top:10px">${assessment.gates.map((g) => `<div class="gate-row ${g.pass ? "pass" : "fail"}"><span>${esc(g.label)}</span><span>${g.actual.toFixed(1)} / ${g.threshold} ${g.pass ? "✓" : "✕"}</span></div>`).join("")}</div>
    `, { kicker: "ASSESSMENT", actions: `<a class="btn small" href="${routeHref("assessment", "", { candidate: candidate.id })}">Open rubric</a>` })}
  </div>
  <div class="grid grid-2" style="margin-top:12px">
    ${panel("Key strengths", `<div class="list">${topDims(assessment).map(([key, val]) => `<div class="list-row"><span class="dot tone-teal"></span><div class="list-main"><strong>${esc(DIMENSIONS.find((d) => d.key === key)?.label)}</strong><p>${val.level.toFixed(1)} / 5 · weighted ${val.weight}%</p></div></div>`).join("")}</div>`, { kicker: "STRENGTHS" })}
    ${panel("Gaps & verification", `<div class="list">${assessment.gaps.length ? assessment.gaps.map((g) => `<div class="list-row"><span class="dot tone-amber"></span><div class="list-main"><strong>${esc(g)}</strong><p>低于 3/5；需要补证据或面试验证。</p></div></div>`).join("") : `<p class="small dim">没有低于 3/5 的维度。</p>`}</div><div class="divider"></div><div class="small dim">${evidence.length} 条证据 · ${evidence.filter((e) => e.status === "conflicting").length} 条冲突</div>`, { kicker: "GAPS" })}
  </div>`;
}

function topDims(assessment) {
  return Object.entries(assessment.dims).sort((a, b) => b[1].level - a[1].level).slice(0, 3);
}

function careerTab(candidate) {
  if (!candidate.career?.length) return emptyState("没有可核实的职业履历", "公开假设候选人只记录当前职位；历史任职待核验。");
  return `<div class="grid grid-2-1">
    ${panel("Career timeline", `<div class="timeline">${candidate.career.map((c, i) => `<div class="timeline-item ${c.current ? "current" : ""} ${i === 0 ? "active" : ""}" data-career="${c.id}"><div class="timeline-date">${esc(c.start)}<br>${esc(c.end)}</div><div class="timeline-marker"></div><div class="timeline-content"><strong>${esc(c.title)}</strong><span><a href="${routeHref("companyIntel", c.companyId)}">${esc(c.company)}</a></span><div class="small muted" style="margin-top:4px">${esc(c.scope)}</div>${c.achievements?.length ? `<ul style="margin-top:5px">${c.achievements.map((a) => `<li class="small muted">${esc(a)}</li>`).join("")}</ul>` : ""}<div class="tag-row" style="margin-top:6px">${c.evidenceIds.map((id) => `<a class="badge tone-gray" href="${routeHref("evidence", "", { evidence: id })}">${esc(id)}</a>`).join("")}<span class="badge tone-${c.verification === "synthetic" ? "violet" : "amber"}">${esc(c.verification)}</span></div></div></div>`).join("")}</div>`, { kicker: "TIMELINE · CLICK NODE" })}
    ${panel("Career read-through", `<div class="notice"><strong>How to read</strong><br>每一段任职都要问：公司阶段、团队规模、预算、决策权、项目结果。头衔不等于 scope。</div><div class="divider"></div>${(candidate.career || []).map((c) => `<div class="split-line"><span>${esc(c.start)} – ${esc(c.end)}</span><strong>${esc(c.title)}</strong></div>`).join("")}<div class="notice warn" style="margin-top:10px">${candidate.synthetic ? "模拟履历，仅用于演示。" : candidate.dataClass === "fact" ? "当前职位有公开来源；历史任职与汇报线待核验。" : "公开来源假设；历史任职与汇报线待核验。"}</div>`, { kicker: "VERIFICATION" })}
  </div>`;
}

function technicalTab(candidate) {
  const project = candidate.projects?.[0];
  return `<div class="notice" style="margin-bottom:10px">每项能力必须支持：是否有经验、具体项目、负责阶段、个人职责、技术深度、证据来源、置信度。<strong>ADC 经验不能自动等同于治疗性多肽经验。</strong></div>
  <div class="grid grid-2">${DIMENSIONS.map((d) => `<div class="panel"><div class="panel-head"><div><span class="eyebrow">${esc(d.key.toUpperCase())}</span><h3>${esc(d.label)}</h3></div><span class="badge tone-gray">${Math.round(assessmentDim(candidate, d.key) * 100)} / 100</span></div><div class="panel-body"><div class="tech-head"><span>能力</span><span>级别</span><span>最近项目 / 阶段 · 角色</span><span>证据</span></div>${COMPETENCIES.filter((c) => c.dim === d.key).map((c) => {
    const item = candidate.scores?.[c.key] || { level: 1, confidence: 0.1, status: "unknown", evidenceIds: [] };
    return `<div class="tech-row"><span class="tech-name">${esc(c.label)}</span><span>${levelDots(item.level)}</span><span class="tech-project">${project ? esc(project.name) : "待核实"}<small>${project ? `${esc(project.phase)} · ${esc(project.role)}` : "无项目证据"}</small></span><span class="tech-evd">${evidenceBadge(item.status)}<button class="link-btn" data-evidence-link="${item.evidenceIds?.[0] || ""}" title="查看证据">${esc((item.confidence * 100).toFixed(0))}%</button></span></div>`;
  }).join("")}</div></div>`).join("")}</div>`;

  function assessmentDim(cand, key) {
    const items = COMPETENCIES.filter((c) => c.dim === key);
    return items.reduce((a, c) => a + (cand.scores?.[c.key]?.level || 1), 0) / items.length / 5;
  }
}

function projectsTab(candidate) {
  if (!candidate.projects?.length) return emptyState("没有已核实的项目经历", candidate.synthetic ? "模拟候选人项目待补。" : "公开假设候选人未编造项目经历；需面试补充。");
  return `<div class="grid grid-2">${candidate.projects.map((p) => `<div class="project-card"><div class="row" style="justify-content:space-between"><h4>${esc(p.name)}</h4><span class="badge tone-teal">${esc(p.phase)}</span></div><div class="project-meta">${badge(p.type, "amber")}${badge(p.platform, "violet")}${badge(p.role, "gray")}</div><p><strong>贡献：</strong>${esc(p.contribution)}</p><p><strong>结果：</strong>${esc(p.result)}</p><div class="row" style="margin-top:7px">${p.evidenceIds.map((id) => `<a class="badge tone-gray" href="${routeHref("evidence", "", { evidence: id })}">${esc(id)}</a>`).join("")}</div></div>`).join("")}</div>`;
}

function leadershipTab(candidate) {
  const l = candidate.leadership || {};
  return `<div class="grid grid-2">
    ${panel("Leadership scope", `<div class="stat-strip" style="grid-template-columns:1fr 1fr;margin-bottom:10px"><div><strong>${l.teamSize ?? "—"}</strong><span>Team size</span></div><div><strong>${esc(l.budget || "—")}</strong><span>Budget</span></div><div><strong>${esc(l.locations || "—")}</strong><span>Locations</span></div><div><strong>${esc(l.manufacturing || "—")}</strong><span>Manufacturing</span></div></div><div class="split-line"><span>CDMO management</span><strong>${esc(l.cdmo || "待核实")}</strong></div><div class="split-line"><span>Quality responsibility</span><strong>${esc(l.quality || "待核实")}</strong></div><div class="split-line"><span>Cross-functional</span><strong>${esc(l.crossFunctional || "待核实")}</strong></div><div class="split-line"><span>Global scope</span><strong>${esc(l.global || "待核实")}</strong></div>`, { kicker: "SCOPE" })}
    ${panel("Organization & decision rights", `<div class="notice"><strong>追问清单</strong><br>团队多大？预算多少？招过/开过谁？matrix/global 下哪些事真正说了算？最难的跨部门冲突？培养过谁？</div><div class="divider"></div><div class="checklist"><label><input type="checkbox" disabled> 有招聘/解雇记录</label><label><input type="checkbox" disabled> 有预算 ownership</label><label><input type="checkbox" disabled> 有 CDMO 选择/切换</label><label><input type="checkbox" disabled> 有危机处理案例</label><label><input type="checkbox" disabled> 有继任者培养</label></div><div class="notice warn" style="margin-top:10px">${l.note || "待核实"}</div>`, { kicker: "VERIFY" })}
  </div>`;
}

function evidenceTab(candidate, evidence) {
  if (!evidence.length) return emptyState("没有证据", "新增证据后才能用于推荐。");
  return `<div class="panel"><div class="table-wrap"><table class="data"><thead><tr><th>ID</th><th>来源</th><th>原文摘录</th><th>状态</th><th>置信度</th><th>核验人</th><th>源网页</th></tr></thead><tbody>${evidence.map((e) => `<tr onclick="location.hash='#/evidence?evidence=${e.id}'"><td class="code">${esc(e.id)}</td><td>${esc(e.source)}<div class="small dim">${esc(e.publicationDate || e.accessDate)}</div></td><td><div class="evidence-text">${esc(e.originalText)}</div></td><td>${evidenceBadge(e.status)}</td><td>${confidence(e.confidence)}</td><td class="small dim">${esc(e.reviewer)}</td><td>${e.url ? `<a class="link-chip" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">打开源网页 ↗</a>` : "—"}</td></tr>`).join("")}</tbody></table></div></div><div class="row" style="margin-top:10px"><a class="btn" href="${routeHref("evidence", "", { candidate: candidate.id })}">打开证据中心</a></div>`;
}
