import { getData, getUI, pipelineCounts, funnelCounts, evidenceStats, dataQuality, competencySupply, topCandidates, profileAssessment, activeProfile, getCandidate } from "../store.js";
import { routeHref } from "../router.js";
import { esc, sectionHead, panel, metric, badge, dataBadge, progress, emptyState, stageBadge, poolBadge, download, gateBadge } from "../ui.js";
import { donut, barList, funnel } from "../charts.js";

export function renderOverview(root) {
  const data = getData();
  const quality = dataQuality();
  const stats = evidenceStats();
  const pipeline = pipelineCounts();
  const reached = funnelCounts();
  const profile = activeProfile();
  const top = topCandidates(profile.id, 4);
  const openTasks = data.tasks.filter((t) => t.status !== "done");
  const highTasks = openTasks.filter((t) => t.priority === "high");
  const supply = competencySupply(profile.id);
  const typeCounts = {};
  for (const c of data.companies) typeCounts[c.primaryType] = (typeCounts[c.primaryType] || 0) + 1;
  const typeLabels = { antibody: "Antibody", multi: "Multi-platform", adc: "ADC/XDC", cdmo: "CDMO", global: "Global Pharma" };
  const donutItems = Object.entries(typeCounts).map(([key, value], i) => ({
    label: typeLabels[key] || key, value, color: ["teal", "blue", "orange", "violet", "steel"][i % 5],
  }));

  const researchProgress = [
    { label: "Company research", value: Math.round((quality.companiesResearched / Math.max(quality.companies, 1)) * 100), tone: "teal" },
    { label: "Candidate deep research", value: Math.round((quality.deep / Math.max(quality.candidates, 1)) * 100), tone: "green" },
    { label: "Evidence verified", value: Math.round((stats.verified / Math.max(stats.total, 1)) * 100), tone: "amber" },
    { label: "Assessment coverage", value: Math.round((data.candidates.filter((c) => c.synthetic || c.projects?.length).length / Math.max(data.candidates.length, 1)) * 100), tone: "violet" },
    { label: "Outreach coverage", value: Math.round((data.candidates.filter((c) => c.outreachStatus !== "not_contacted").length / Math.max(data.candidates.length, 1)) * 100), tone: "blue" },
  ];

  const risks = [
    { tone: "red", title: "多肽定义未最终确认", detail: "硬门槛 / 加分项 / 相邻经验会改变搜索半径 3–5 倍。", action: routeHref("client"), label: "Client Diagnosis" },
    { tone: "red", title: `${quality.publicHypotheses} 位公开假设未核验`, detail: "姓名、职位、汇报线均为公开来源推断，接触前必须核验。", action: routeHref("talent", "", { class: "public_hypothesis" }), label: "Talent Discovery" },
    { tone: "amber", title: "地点与薪酬带宽未锁定", detail: "CMC 高度依赖现场；地点不定等于不搜。", action: routeHref("client"), label: "Intake" },
    { tone: "amber", title: "竞业与期权风险", detail: "双强候选人通常竞业 6–12 个月，Offer 前需排雷。", action: routeHref("operations"), label: "Operations" },
    ...(quality.synthetic ? [{ tone: "violet", title: "模拟数据边界", detail: `${quality.synthetic} 位候选人为演示记录，不可当作真实人才。`, action: routeHref("settings"), label: "Settings" }] : []),
  ];

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">PROJECT COMMAND CENTER · ${esc(data.project.id)}</span>
        <h1>Executive Overview</h1>
        <p class="page-sub">${esc(data.client.name)} · ${esc(data.project.roleTitle)} · ${esc(data.project.status)} · ${esc(data.project.owner)} · 从客户业务问题出发，通过公司研究找到人才，通过证据验证能力。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-export-brief>${"导出项目简报"}</button>
        <a class="btn primary" href="${routeHref("client")}">进入 Client Diagnosis</a>
      </div>
    </div>

    <div class="metric-grid">
      ${metric("Companies researched", `${quality.companiesResearched}<small> / ${data.project.targetCompanies}</small>`, `${quality.companies} in target map`, "teal", routeHref("companies"))}
      ${metric("Candidates discovered", quality.candidates, `${quality.deep} deep · target ${data.project.targetCandidates}`, "green", routeHref("talent"))}
      ${metric("Evidence records", stats.total, `${stats.verified} verified · ${stats.conflicting} conflicts`, "teal", routeHref("evidence"))}
      ${metric("Shortlist / recommended", `${reached.shortlist} / ${reached.recommended}`, "human review required", "amber", routeHref("talent", "", { stage: "shortlist" }))}
      ${metric("Interviews completed", data.interviews.filter((i) => i.status === "completed").length, `${data.interviews.length} scheduled / logged`, "violet", routeHref("interviews"))}
      ${metric("Open risks", risks.filter((r) => r.tone === "red").length, `${highTasks.length} high-priority tasks`, "red", routeHref("operations"))}
    </div>

    <div class="grid grid-2-1" style="margin-top:12px">
      ${panel("Search funnel", funnel([
        { key: "companies", label: "Target companies", value: data.project.targetCompanies },
        { key: "researched", label: "Companies researched", value: quality.companiesResearched },
        { key: "longlist", label: "Longlist candidates", value: quality.candidates },
        { key: "contacted", label: "Contacted / engaged", value: reached.contacted },
        { key: "interview", label: "Interviews", value: reached.interview },
        { key: "shortlist", label: "Shortlist", value: reached.shortlist },
        { key: "recommended", label: "Recommended / offer", value: reached.recommended },
      ]), { kicker: "PIPELINE · CLICK TO JUMP", actions: `<a class="btn small" href="${routeHref("talent")}">Open pipeline</a>` })}
      ${panel("Company universe", donut(donutItems, { centerValue: String(quality.companies), centerLabel: "COMPANIES" }), { kicker: "TARGET MAP" })}
    </div>

    <div class="grid grid-3" style="margin-top:12px">
      ${panel("Candidate sources", donut([
        { label: "Public hypothesis", value: quality.publicHypotheses, color: "amber" },
        { label: "Synthetic demo", value: quality.synthetic, color: "violet" },
      ], { size: 132, thickness: 14, centerValue: String(quality.candidates), centerLabel: "PEOPLE" }), { kicker: "DATA CLASS" })}
      ${panel("Competency supply", barList(supply.map((s) => ({ label: s.short, value: s.avg, color: s.avg >= 3.5 ? "teal" : s.avg >= 2.5 ? "amber" : "red" })), { max: 5, valueSuffix: "/5" }), { kicker: "POOL AVERAGE · " + esc(profile.name.split("·")[0].trim()) })}
      ${panel("Candidate pipeline", barList(Object.entries({ researching: "Researching", longlist: "Longlist", contacted: "Contacted", interview: "Interview", shortlist: "Shortlist", recommended: "Recommended", offer: "Offer", onboard: "Onboard" }).map(([key, label]) => ({ label, value: pipeline[key] || 0, color: key === "shortlist" ? "teal" : key === "offer" ? "orange" : "steel" }))), { kicker: "PIPELINE STAGES" })}
    </div>

    <div class="grid grid-2-1" style="margin-top:12px">
      ${panel("Research progress", `<div class="stack">${researchProgress.map((r) => `<div><div class="spread" style="margin-bottom:5px"><span class="small muted">${esc(r.label)}</span><span class="code">${r.value}%</span></div>${progress(r.value, r.tone)}</div>`).join("")}</div>`, { kicker: "COVERAGE, NOT VANITY" })}
      ${panel("Today's priorities", highTasks.length ? `<div class="list">${highTasks.slice(0, 5).map((t) => `<div class="list-row"><span class="dot tone-red"></span><div class="list-main"><strong>${esc(t.title)}</strong><p>${esc(t.owner)} · due ${esc(t.due)}</p></div><span class="list-side">${badge(t.priority, "red")}</span></div>`).join("")}</div>` : emptyState("No high-priority tasks", "All clear."), { kicker: "OPERATIONS", actions: `<a class="btn small" href="${routeHref("operations")}">Open Kanban</a>` })}
    </div>

    <div class="grid grid-2-1" style="margin-top:12px">
      ${panel("Top candidates by current profile", `<div class="table-wrap"><table class="data"><thead><tr><th>Candidate</th><th>Pool</th><th>Match</th><th>Gates</th><th>Evidence</th></tr></thead><tbody>${top.map(({ candidate, assessment }) => `<tr onclick="location.hash='#/candidate/${candidate.id}'"><td><div class="person-cell"><span class="avatar">${esc(candidate.name.slice(0, 2).toUpperCase())}</span><div><strong>${esc(candidate.name)}</strong><small>${esc(candidate.company)}</small></div></div></td><td>${poolBadge(candidate.pool)}</td><td><span class="score">${assessment.overall.toFixed(1)}</span></td><td>${gateBadge(assessment)}</td><td>${dataBadge(candidate.dataClass, true)}</td></tr>`).join("")}</tbody></table></div>`, { kicker: "SHORTLIST SIGNAL", actions: `<a class="btn small" href="${routeHref("assessment")}">Compare</a>` })}
      ${panel("Risk overview", `<div class="list">${risks.map((r) => `<div class="list-row"><span class="dot tone-${r.tone}"></span><div class="list-main"><strong>${esc(r.title)}</strong><p>${esc(r.detail)}</p></div><a class="list-side" href="${r.action}">${esc(r.label)}</a></div>`).join("")}</div>`, { kicker: "DECISIONS NEEDED" })}
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Recent activity", `<div class="list">${data.audit.slice(0, 8).map((a) => `<div class="list-row"><div class="list-main"><strong>${esc(a.detail)}</strong><p>${esc(a.actor)} · ${esc(a.action)} · ${esc(a.at)}</p></div><span class="list-side code">${esc(a.objectType)}</span></div>`).join("")}</div>`, { kicker: "AUDIT TRAIL" })}
      ${panel("Data discipline", `<div class="notice"><strong>${quality.publicHypotheses} 条公开来源假设</strong> · ${quality.synthetic} 条模拟记录 · ${stats.total} 条证据<br>公开信息只能证明“存在”，不能证明“本人负责”。${quality.synthetic ? "模拟候选人仅用于演示工作流，不代表真实人才市场。" : "60 位真实候选人的当前职位有公开来源；履历、团队与项目归属仍需核验。"}<br><br><strong>没有证据 ≠ 没有能力；未知 ≠ 不匹配；自述 ≠ 已验证。</strong></div><div class="row" style="margin-top:10px"><a class="btn small" href="${routeHref("evidence")}">Evidence Center</a><a class="btn small" href="${routeHref("settings")}">Data settings</a></div>`, { kicker: "EVIDENCE-FIRST" })}
    </div>
  `;

  root.querySelector("[data-export-brief]")?.addEventListener("click", () => {
    const lines = [
      `# ${data.project.name} — Project Brief`,
      `Client: ${data.client.name}`,
      `Role: ${data.project.roleTitle}`,
      `Stage: ${data.project.stage}`,
      `Owner: ${data.project.owner}`,
      `Companies: ${quality.companies} / target ${data.project.targetCompanies}`,
      `Candidates: ${quality.candidates}`,
      `Verified evidence: ${stats.verified} / ${stats.total}`,
      `Shortlist: ${reached.shortlist}; Recommended: ${reached.recommended}`,
      "",
      "## Key risks",
      ...risks.map((r) => `- ${r.title}: ${r.detail}`),
      "",
      "## Data discipline",
      "- Public hypotheses are unverified.",
      "- Synthetic candidates are demo-only.",
      "- No recommendation without evidence.",
    ];
    download("cmc-vp-project-brief.md", lines.join("\n"), "text/markdown;charset=utf-8");
  });

  root.querySelectorAll('[data-action="funnel-jump"]').forEach((row) => {
    row.addEventListener("click", () => {
      const key = row.dataset.value;
      if (key === "companies" || key === "researched") return void (location.hash = routeHref("companies"));
      if (key === "longlist") return void (location.hash = routeHref("talent"));
      if (["contacted", "interview", "shortlist", "recommended"].includes(key)) {
        location.hash = routeHref("talent", "", { stage: key });
      }
    });
  });
}
