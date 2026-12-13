import { getData, getUI, getCandidate, update, audit, canEdit, activeProfile, profileAssessment } from "../store.js";
import { DIMENSIONS } from "../model.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, poolBadge, stageBadge, badge, toast, download, emptyState, openModal, closeModal, gateBadge } from "../ui.js";

const SECTIONS = [
  ["executive_summary", "01. Executive Summary"],
  ["career_background", "02. Career Background"],
  ["antibody_cmc", "03. Antibody CMC Experience"],
  ["peptide_experience", "04. Peptide Experience"],
  ["lifecycle", "05. CMC Lifecycle Experience"],
  ["manufacturing", "06. Manufacturing Experience"],
  ["leadership", "07. Leadership Experience"],
  ["strategic_fit", "08. Strategic Fit"],
  ["strengths", "09. Key Strengths"],
  ["gaps", "10. Potential Gaps"],
  ["risks", "11. Risk Assessment"],
  ["evidence", "12. Evidence Summary"],
  ["interview_focus", "13. Interview Focus"],
  ["recommendation", "14. Recommendation"],
];

export function renderRecommendation(root, route) {
  const data = getData();
  const candidate = getCandidate(route.query.candidate || getUI().selectedCandidateId) || data.candidates.find((c) => c.stage === "recommended") || data.candidates[0];
  getUI().selectedCandidateId = candidate.id;
  const profile = activeProfile();
  const assessment = profileAssessment(candidate, profile.id);
  const existing = data.recommendations.find((r) => r.candidateId === candidate.id);
  const generated = !existing;
  const report = existing || buildReport(candidate, assessment, data);
  const feedback = data.clientFeedback.filter((f) => f.candidateId === candidate.id);
  const versions = report.versions || [];
  const editable = canEdit();

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">CLIENT RECOMMENDATION · HUMAN REVIEW</span>
        <h1>客户推荐报告</h1>
        <p class="page-sub">报告不能掩盖候选人短板。每个结论要能追溯到证据；DRAFT 必须人工复核后才能发给客户。</p>
      </div>
      <div class="page-actions">
        <select class="select" id="recCandidate" style="width:260px">${data.candidates.map((c) => `<option value="${c.id}" ${c.id === candidate.id ? "selected" : ""}>${esc(c.name)} · ${esc(c.company)}</option>`).join("")}</select>
        <button class="btn" data-export-md>Markdown</button>
        <button class="btn" data-export-doc>Word</button>
        <button class="btn" data-print>PDF / Print</button>
        <button class="btn primary" data-save-report ${editable ? "" : "disabled"}>保存版本</button>
      </div>
    </div>

    <div class="report-meta">
      ${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${stageBadge(candidate.stage)}
      <span class="badge tone-${report.status === "approved" ? "green" : "amber"}">${esc(report.status || "draft")}</span>
      <span class="small dim">v${report.version || 1} · ${esc(report.updatedAt || "未保存")} · ${esc(report.author || "AC · Partner")}</span>
      ${generated ? `<span class="badge tone-violet">GENERATED · NOT SAVED</span>` : ""}
    </div>

    <div class="report-layout">
      <div>
        <div class="panel" style="margin-bottom:12px">
          <div class="panel-head"><div><span class="eyebrow">CANDIDATE</span><h3>${esc(candidate.name)}</h3></div><span class="score">${assessment.overall.toFixed(1)}</span></div>
          <div class="panel-body">
            <p class="small muted">${esc(candidate.title)} · ${esc(candidate.company)}</p>
            <div class="divider"></div>
            <div class="split-line"><span>Gates</span><strong>${gateBadge(assessment)}</strong></div>
            <div class="split-line"><span>Confidence</span><strong>${assessment.confidence}%</strong></div>
            <div class="split-line"><span>Gaps</span><strong>${assessment.gaps.length}</strong></div>
          </div>
        </div>
        <div class="report-nav">${SECTIONS.map(([key, label]) => `<button data-scroll-section="${key}">${label}</button>`).join("")}</div>
        <div class="panel" style="margin-top:12px">
          <div class="panel-head"><div><span class="eyebrow">VERSIONS</span><h3>版本历史</h3></div><span class="small dim">${versions.length}</span></div>
          <div class="panel-body">${versions.length ? versions.map((v) => `<div class="split-line"><span>v${v.version} · ${esc(v.at)}</span><button class="link-btn" data-restore-version="${v.version}">恢复</button></div>`).join("") : `<p class="small dim">还没有历史版本。</p>`}</div>
        </div>
      </div>

      <div id="reportSections">
        <div class="panel" style="margin-bottom:12px">
          <div class="panel-head"><div><span class="eyebrow">DECISION SUMMARY</span><h3>推荐结论</h3></div><div class="panel-actions"><button class="btn small" data-approve-report ${editable ? "" : "disabled"}>批准报告</button></div></div>
          <div class="panel-body"><div class="notice ${assessment.gaps.length ? "warn" : ""}"><strong>${assessment.gaps.length ? "有条件推荐" : "推荐"}</strong><br>${esc(report.sections.recommendation)}</div></div>
        </div>
        ${SECTIONS.map(([key, label]) => `<section class="report-section" id="section-${key}"><div class="spread"><h4>${label}</h4><span class="small dim">${key === "strengths" || key === "gaps" || key === "risks" || key === "interview_focus" ? "one per line" : "editable"}</span></div><textarea class="textarea" data-section="${key}" ${editable ? "" : "disabled"}>${esc(formatSection(report.sections[key]))}</textarea></section>`).join("")}
      </div>
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      <div class="panel">
        <div class="panel-head"><div><span class="eyebrow">CLIENT FEEDBACK</span><h3>客户反馈</h3></div><span class="small dim">${feedback.length}</span></div>
        <div class="panel-body">
          ${feedback.length ? feedback.map((f) => `<div class="list-row"><div class="list-main"><strong>${"★".repeat(f.rating)}${"☆".repeat(5 - f.rating)} · ${esc(f.author)}</strong><p>${esc(f.comment)}</p></div><span class="list-side">${esc(f.date)}</span></div>`).join("") : `<p class="small dim">还没有客户反馈。</p>`}
          <div class="divider"></div>
          <div class="form-grid"><label class="field"><span>Rating</span><select class="select" id="fbRating">${[5,4,3,2,1].map((n) => `<option value="${n}">${n} / 5</option>`).join("")}</select></label><label class="field"><span>Comment</span><input class="input" id="fbComment" placeholder="客户反馈摘要"></label></div>
          <div class="form-actions"><button class="btn small" data-add-feedback ${editable ? "" : "disabled"}>记录反馈</button></div>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><div><span class="eyebrow">SHORTLIST COMPARISON</span><h3>同画像候选人</h3></div><a class="btn small" href="${routeHref("assessment")}">Open assessment</a></div>
        <div class="panel-body"><div class="table-wrap"><table class="data"><thead><tr><th>Candidate</th><th>Match</th><th>Gates</th><th>Data</th></tr></thead><tbody>${data.candidates.filter((c) => ["shortlist", "recommended", "offer", "interview"].includes(c.stage)).slice(0, 8).map((c) => `<tr onclick="location.hash='#/recommendation?candidate=${c.id}'"><td><strong>${esc(c.name)}</strong><div class="small dim">${esc(c.company)}</div></td><td class="num">${profileAssessment(c, profile.id).overall.toFixed(1)}</td><td>${gateBadge(profileAssessment(c, profile.id))}</td><td>${dataBadge(c.dataClass, true)}</td></tr>`).join("")}</tbody></table></div></div>
      </div>
    </div>
  `;

  root.querySelector("#recCandidate")?.addEventListener("change", (event) => navigate(`recommendation?candidate=${event.target.value}`));
  root.querySelectorAll("[data-scroll-section]").forEach((btn) => btn.addEventListener("click", () => {
    root.querySelector(`#section-${btn.dataset.scrollSection}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));

  root.querySelector("[data-save-report]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法保存", "red");
    saveReport(root, candidate, report, generated, false);
  });

  root.querySelector("[data-approve-report]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法批准", "red");
    saveReport(root, candidate, report, generated, true);
  });

  root.querySelector("[data-add-feedback]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法记录", "red");
    const comment = root.querySelector("#fbComment").value.trim();
    if (!comment) return toast("请填写反馈摘要", "amber");
    update((draft) => {
      draft.clientFeedback.push({ id: `fb_${Date.now()}`, candidateId: candidate.id, rating: Number(root.querySelector("#fbRating").value), comment, date: new Date().toISOString().slice(0, 10), author: "客户 HR" });
      audit("recommendation.feedback", "candidate", candidate.id, "记录客户反馈");
    });
    toast("客户反馈已记录");
  });

  root.querySelectorAll("[data-restore-version]").forEach((btn) => btn.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法恢复", "red");
    const v = versions.find((x) => String(x.version) === btn.dataset.restoreVersion);
    if (!v) return;
    update((draft) => {
      const rec = draft.recommendations.find((r) => r.candidateId === candidate.id);
      if (!rec) return;
      rec.sections = v.sections;
      rec.version += 1;
      rec.updatedAt = new Date().toISOString().slice(0, 10);
      rec.status = "draft";
      audit("recommendation.restore", "candidate", candidate.id, `恢复版本 v${v.version}`);
    });
    toast(`已恢复 v${v.version}`);
  }));

  root.querySelector("[data-export-md]")?.addEventListener("click", () => exportMarkdown(candidate, report, assessment));
  root.querySelector("[data-export-doc]")?.addEventListener("click", () => exportDoc(candidate, report, assessment));
  root.querySelector("[data-print]")?.addEventListener("click", () => printReport(candidate, report, assessment));
}

function formatSection(value) {
  if (Array.isArray(value)) return value.join("\n");
  return value || "";
}

function saveReport(root, candidate, report, generated, approve) {
  const sections = {};
  root.querySelectorAll("[data-section]").forEach((el) => { sections[el.dataset.section] = el.value; });
  update((draft) => {
    let rec = draft.recommendations.find((r) => r.candidateId === candidate.id);
    if (!rec) {
      rec = { ...report, candidateId: candidate.id, id: `rec_${Date.now()}`, version: 1, versions: [], sections };
      draft.recommendations.push(rec);
    }
    rec.versions = rec.versions || [];
    rec.versions.unshift({ version: rec.version, at: new Date().toISOString().slice(0, 10), sections: rec.sections });
    rec.sections = sections;
    rec.version = (rec.version || 1) + 1;
    rec.updatedAt = new Date().toISOString().slice(0, 10);
    rec.author = "AC · Partner";
    rec.status = approve ? "approved" : "draft";
    audit(approve ? "recommendation.approve" : "recommendation.save", "candidate", candidate.id, `推荐报告 v${rec.version} · ${rec.status}`);
  });
  toast(approve ? "报告已批准；请人工发送给客户" : "报告版本已保存");
}

function buildReport(candidate, assessment, data) {
  const strongest = Object.entries(assessment.dims).sort((a, b) => b[1].level - a[1].level).slice(0, 3).map(([k]) => DIMENSIONS.find((d) => d.key === k)?.label);
  return {
    id: `rec_gen_${candidate.id}`,
    candidateId: candidate.id,
    status: "draft",
    version: 1,
    updatedAt: new Date().toISOString().slice(0, 10),
    author: "AC · Partner",
    sections: {
      executive_summary: `${candidate.name} 当前任 ${candidate.title} @ ${candidate.company}。在本岗位画像下匹配度 ${assessment.overall.toFixed(1)}，${assessment.gatesVerified ? "通过硬门槛且证据达到多源标准" : assessment.gatesPass ? "通过分数门槛，但证据仍待验证" : "未完全通过硬门槛"}。${candidate.headline}`,
      career_background: `${candidate.years ? `${candidate.years} 年经验。` : "职业年限待核实。"}${candidate.education}。${candidate.summary}`,
      antibody_cmc: `抗体 CMC 维度 ${assessment.dims.antibody.score.toFixed(1)}/100。需面试验证 DS/DP/分析/制剂/MSAT 的个人决策与结果。`,
      peptide_experience: `多肽维度 ${assessment.dims.peptide.score.toFixed(1)}/100。${candidate.scores?.therapeutic_peptide?.level >= 3 ? "有治疗性多肽证据，需区分 SPPS 与重组、工艺与制剂。" : "治疗性多肽证据不足；ADC/偶联不能自动等同。"}`,
      lifecycle: `生命周期维度 ${assessment.dims.lifecycle.score.toFixed(1)}/100。需核实 BLA/MAA、PAI、上市后变更的实际角色。`,
      manufacturing: `制造维度 ${assessment.dims.manufacturing.score.toFixed(1)}/100。团队 ${candidate.leadership?.teamSize || "待核实"}；预算 ${candidate.leadership?.budget || "待核实"}。`,
      leadership: `领导力维度 ${assessment.dims.leadership.score.toFixed(1)}/100。需核实组织设计、招聘/解雇、预算与跨部门决策。`,
      strategic_fit: `战略匹配 ${assessment.dims.fit.score.toFixed(1)}/100。优势：${strongest.join("、")}。缺口：${assessment.gaps.join("、") || "无低于 3/5 的维度"}。`,
      strengths: strongest.map((s) => `${s} 是当前最强维度`),
      gaps: assessment.gaps.map((g) => `${g} 低于 3/5，需补证据或面试澄清`),
      risks: ["竞业与期权待核", "地点/家庭/薪酬意愿待确认", "公开来源假设未核验（如适用）"],
      evidence: `${candidate.evidenceIds.length} 条证据；${data.evidence.filter((e) => e.candidateId === candidate.id && e.status === "conflicting").length} 条冲突。所有结论需可追溯。`,
      interview_focus: ["多肽是治疗性多肽还是 ADC/偶联？", "BLA/PAI 的个人决策是什么？", "团队/预算/CDMO 治理的真实 scope？"],
      recommendation: assessment.gatesVerified ? "建议进入客户面试；同时验证多肽深度与地点/竞业。" : assessment.gatesPass ? "有条件推荐：分数门槛通过，但证据未闭环；先补关键证据，再进入客户面试。" : "有条件推荐：先补关键缺口，再决定是否进入客户面试。",
    },
  };
}

function reportMarkdown(candidate, report, assessment) {
  const lines = [`# Candidate Recommendation — ${candidate.name}`, ``, `> ${report.status?.toUpperCase() || "DRAFT"} · Human review required. This report does not make the final hiring decision.`, ``, `**Current:** ${candidate.title} @ ${candidate.company}`, `**Match:** ${assessment.overall.toFixed(1)} · Gates: ${assessment.gatesVerified ? "PASS" : assessment.gatesPass ? "INFERRED" : "GAP"} · Confidence: ${assessment.confidence}%`, ``];
  for (const [key, label] of SECTIONS) {
    lines.push(`## ${label}`, ``, formatSection(report.sections[key]), ``);
  }
  return lines.join("\n");
}

function exportMarkdown(candidate, report, assessment) {
  download(`recommendation-${candidate.id}.md`, reportMarkdown(candidate, report, assessment), "text/markdown;charset=utf-8");
}

function exportDoc(candidate, report, assessment) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Recommendation — ${esc(candidate.name)}</title><style>body{font-family:Arial,"Microsoft YaHei",sans-serif;font-size:11pt;line-height:1.6;color:#111}h1{font-size:20pt}h2{font-size:13pt;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:18px}blockquote{color:#666;border-left:3px solid #0f6f63;padding-left:10px}</style></head><body><h1>Candidate Recommendation — ${esc(candidate.name)}</h1><blockquote>${esc(report.status?.toUpperCase() || "DRAFT")} · Human review required.</blockquote><p><strong>Current:</strong> ${esc(candidate.title)} @ ${esc(candidate.company)}<br><strong>Match:</strong> ${assessment.overall.toFixed(1)} · Gates: ${assessment.gatesVerified ? "PASS" : assessment.gatesPass ? "INFERRED" : "GAP"}</p>${SECTIONS.map(([key, label]) => `<h2>${label}</h2><p>${esc(formatSection(report.sections[key])).replaceAll("\n", "<br>")}</p>`).join("")}</body></html>`;
  download(`recommendation-${candidate.id}.doc`, html, "application/msword;charset=utf-8");
}

function printReport(candidate, report, assessment) {
  const w = window.open("", "_blank");
  if (!w) return toast("浏览器拦截了打印窗口", "red");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Recommendation — ${esc(candidate.name)}</title><style>body{font-family:Arial,"PingFang SC","Microsoft YaHei",sans-serif;font-size:11pt;line-height:1.65;color:#111;max-width:780px;margin:40px auto;padding:0 24px}h1{font-size:22pt}h2{font-size:13pt;border-bottom:1px solid #ddd;padding-bottom:4px;margin-top:22px}blockquote{color:#555;border-left:3px solid #0f6f63;padding-left:12px}.meta{color:#555;font-size:9.5pt}.badge{display:inline-block;border:1px solid #999;padding:2px 6px;font-size:8pt;margin-right:4px}</style></head><body><h1>Candidate Recommendation — ${esc(candidate.name)}</h1><p class="meta">${esc(report.status?.toUpperCase() || "DRAFT")} · Human review required. This report does not make the final hiring decision.</p><p><strong>Current:</strong> ${esc(candidate.title)} @ ${esc(candidate.company)}<br><strong>Match:</strong> ${assessment.overall.toFixed(1)} · Gates: ${assessment.gatesVerified ? "PASS" : assessment.gatesPass ? "INFERRED" : "GAP"}</p>${SECTIONS.map(([key, label]) => `<h2>${label}</h2><p>${esc(formatSection(report.sections[key])).replaceAll("\n", "<br>")}</p>`).join("")}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
}
