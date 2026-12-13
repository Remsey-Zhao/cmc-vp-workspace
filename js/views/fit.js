import { getData, getUI, getCandidate, update, audit, canEdit, commit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, poolBadge, progress, toast, emptyState } from "../ui.js";
import { COMPETENCIES, SUB_WEIGHTS } from "../model.js";

const CRITERION_STATUS = {
  pass: ["PASS", "green"],
  gap: ["GAP", "red"],
  unknown: ["UNVERIFIED", "gray"],
  met: ["MET", "teal"],
  watch: ["WATCH", "amber"],
};

function itemScore(candidate, criterion) {
  if (criterion.competency) {
    const item = candidate.scores?.[criterion.competency];
    if (!item || item.status === "unknown" || !Number(item.level)) {
      return { score: null, coverage: 0, evidenceCount: 0, confidence: 0, source: criterion.competency };
    }
    return {
      score: Number(item.level) * 20,
      coverage: 1,
      evidenceCount: 1,
      confidence: Number(item.confidence || 0),
      source: criterion.competency,
    };
  }
  const weights = SUB_WEIGHTS[criterion.dim] || {};
  const comps = COMPETENCIES.filter((c) => c.dim === criterion.dim);
  let totalWeight = 0;
  let knownWeight = 0;
  let sum = 0;
  let evidenceCount = 0;
  let confidenceSum = 0;
  for (const comp of comps) {
    const weight = weights[comp.key] ?? 1;
    totalWeight += weight;
    const item = candidate.scores?.[comp.key];
    if (item && item.status !== "unknown" && Number(item.level)) {
      knownWeight += weight;
      sum += Number(item.level) * 20 * weight;
      evidenceCount += 1;
      confidenceSum += Number(item.confidence || 0);
    }
  }
  return {
    score: knownWeight ? sum / knownWeight : null,
    coverage: totalWeight ? knownWeight / totalWeight : 0,
    evidenceCount,
    confidence: evidenceCount ? confidenceSum / evidenceCount : 0,
    source: criterion.dim,
  };
}

function evaluate(candidate, fitModel, scenario) {
  const criteria = fitModel.criteria.map((criterion) => {
    const effectiveWeight = Number(scenario.criteriaWeights?.[criterion.id] ?? criterion.weight);
    const item = itemScore(candidate, criterion);
    const gate = criterion.type === "gate" || (criterion.type === "conditional" && scenario.peptidePolicy === "gate");
    let status = "met";
    if (item.score == null || item.coverage < 0.5) status = "unknown";
    else if (item.score < criterion.threshold * 20) status = gate ? "gap" : "watch";
    else if (gate) status = "pass";
    return {
      criterion,
      weight: effectiveWeight,
      gate,
      status,
      ...item,
      threshold: criterion.threshold * 20,
    };
  });
  const scored = criteria.filter((c) => c.weight > 0 && c.score != null && c.coverage >= 0.5);
  const weightSum = scored.reduce((sum, c) => sum + c.weight, 0);
  const score = weightSum ? scored.reduce((sum, c) => sum + c.score * c.weight, 0) / weightSum : null;
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0) || 1;
  const coverage = scored.reduce((sum, c) => sum + c.weight, 0) / totalWeight;
  const gates = criteria.filter((c) => c.gate);
  const gateGap = gates.some((c) => c.status === "gap");
  const gateUnknown = gates.some((c) => c.status === "unknown");
  const confidenceAvg = scored.length ? scored.reduce((sum, c) => sum + c.confidence, 0) / scored.length : 0;
  let band;
  if (score == null || coverage < 0.5) band = { label: "Insufficient evidence", zh: "证据不足", color: "gray" };
  else if (gateGap) band = { label: "Gate gap", zh: "硬门槛未过", color: "red" };
  else if (gateUnknown) band = { label: "Conditional", zh: "有条件匹配", color: "amber" };
  else if (score >= 75) band = fitModel.bands[0];
  else if (score >= 60) band = fitModel.bands[1];
  else if (score >= 45) band = fitModel.bands[2];
  else band = fitModel.bands[3];
  return {
    candidateId: candidate.id,
    score,
    coverage,
    coveragePct: Math.round(coverage * 100),
    confidence: Math.round(confidenceAvg * 100),
    gateGap,
    gateUnknown,
    gateStatus: gateGap ? "GATE GAP" : gateUnknown ? "UNVERIFIED" : gates.length ? "PASS" : "NO GATE",
    gateTone: gateGap ? "red" : gateUnknown ? "amber" : gates.length ? "green" : "gray",
    criteria,
    band,
    scoredCount: scored.length,
    totalCount: criteria.filter((c) => c.weight > 0).length,
  };
}

export function renderFit(root, route) {
  const data = getData();
  const fitModel = data.fitModel;
  if (!fitModel) {
    root.innerHTML = emptyState("匹配模型缺失", "请重新生成 workspace data。");
    return;
  }
  const ui = getUI();
  const scenario = fitModel.scenarios.find((s) => s.id === (route.query.scenario || ui.fitScenarioId)) || fitModel.scenarios[0];
  ui.fitScenarioId = scenario.id;
  const candidate = getCandidate(route.query.candidate || ui.fitCandidateId) || data.candidates[0];
  ui.fitCandidateId = candidate.id;
  ui.selectedCandidateId = candidate.id;
  const pool = route.query.pool || ui.fitPool || "all";
  ui.fitPool = pool;
  const editable = canEdit();
  const allResults = data.candidates.map((c) => ({ candidate: c, result: evaluate(c, fitModel, scenario) }));
  const ranked = [...allResults].sort((a, b) => {
    if (a.result.score == null && b.result.score == null) return b.result.coverage - a.result.coverage;
    if (a.result.score == null) return 1;
    if (b.result.score == null) return -1;
    return b.result.score - a.result.score;
  });
  const rank = ranked.findIndex((row) => row.candidate.id === candidate.id) + 1;
  const selected = allResults.find((row) => row.candidate.id === candidate.id);
  const result = selected.result;
  const filtered = ranked.filter((row) => pool === "all" || row.candidate.pool === pool);
  const poolCounts = {
    all: data.candidates.length,
    A: data.candidates.filter((c) => c.pool === "A").length,
    B: data.candidates.filter((c) => c.pool === "B").length,
    C: data.candidates.filter((c) => c.pool === "C").length,
  };
  const gateCounts = {
    pass: allResults.filter((r) => r.result.gateStatus === "PASS").length,
    gap: allResults.filter((r) => r.result.gateStatus === "GATE GAP").length,
    unknown: allResults.filter((r) => r.result.gateStatus === "UNVERIFIED").length,
  };
  const focusCriteria = result.criteria
    .filter((c) => c.status === "gap" || c.status === "unknown" || c.status === "watch")
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 4);
  const probeRows = (focusCriteria.length ? focusCriteria : result.criteria.slice(0, 3));

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">CLIENT–CANDIDATE FIT · EVIDENCE-COVERAGE FIRST</span>
        <h1>客户—候选人匹配</h1>
        <p class="page-sub">把客户需求拆成可证据化的标准；未知不等于负面，证据覆盖不足时不下“低分”结论。切换多肽政策，直接看名单如何变化。</p>
      </div>
      <div class="page-actions">
        ${dataBadge("synthetic")}
        <a class="btn" href="${routeHref("assessment", "", { candidate: candidate.id })}">打开能力评估</a>
        <button class="btn primary" data-save-fit ${editable ? "" : "disabled"}>保存匹配结论</button>
      </div>
    </div>

    <div class="scenario-switch" role="group" aria-label="多肽政策场景">
      ${fitModel.scenarios.map((s) => `<button class="scenario-card ${s.id === scenario.id ? "active" : ""}" data-fit-scenario="${s.id}">
        <span>${esc(s.short)}</span>
        <strong>${esc(s.name)}</strong>
        <small>${esc(s.description)}</small>
      </button>`).join("")}
    </div>

    <div class="metric-grid" style="margin-bottom:12px">
      <div class="metric"><span class="metric-label">FIT SCORE</span><strong class="metric-value" style="color:var(--${result.band.color === "gray" ? "dim" : result.band.color})">${result.score == null ? "—" : result.score.toFixed(1)}</strong><span class="metric-sub">${esc(result.band.label)}</span></div>
      <div class="metric"><span class="metric-label">EVIDENCE COVERAGE</span><strong class="metric-value tone-teal">${result.coveragePct}%</strong><span class="metric-sub">${result.scoredCount}/${result.totalCount} 标准可评分</span></div>
      <div class="metric"><span class="metric-label">HARD GATES</span><strong class="metric-value tone-${result.gateTone}" data-fit-gate>${result.gateStatus}</strong><span class="metric-sub">Gates first</span></div>
      <div class="metric"><span class="metric-label">CONFIDENCE</span><strong class="metric-value tone-violet">${result.confidence}%</strong><span class="metric-sub">非命中率</span></div>
      <div class="metric"><span class="metric-label">RANK</span><strong class="metric-value tone-amber">#${rank}</strong><span class="metric-sub">of ${ranked.length} candidates</span></div>
      <div class="metric"><span class="metric-label">SCENARIO</span><strong class="metric-value tone-orange" style="font-size:17px">${esc(scenario.short)}</strong><span class="metric-sub">${esc(scenario.name)}</span></div>
    </div>

    <div class="filter-bar">
      <label class="field grow"><span>Candidate</span><select class="select" id="fitCandidateSelect">${data.candidates.map((c) => `<option value="${c.id}" ${c.id === candidate.id ? "selected" : ""}>${esc(c.name)} · ${esc(c.company)} · ${c.pool}</option>`).join("")}</select></label>
      <label class="field"><span>Pool</span><select class="select" id="fitPoolSelect"><option value="all" ${pool === "all" ? "selected" : ""}>All (${poolCounts.all})</option><option value="A" ${pool === "A" ? "selected" : ""}>A Pool (${poolCounts.A})</option><option value="B" ${pool === "B" ? "selected" : ""}>B Pool (${poolCounts.B})</option><option value="C" ${pool === "C" ? "selected" : ""}>C Pool (${poolCounts.C})</option></select></label>
      <span class="filter-count">${esc(fitModel.framing)}</span>
    </div>

    <div class="grid grid-2-1">
      <div class="stack">
        ${panel("Client-fit ranking", `
          <div class="table-wrap">
            <table class="data fit-table">
              <thead><tr><th>#</th><th>Candidate</th><th>Fit</th><th>Coverage</th><th>Gates</th><th>Band</th><th></th></tr></thead>
              <tbody>
                ${filtered.map((row, index) => `<tr data-fit-row="${row.candidate.id}" class="click-row ${row.candidate.id === candidate.id ? "selected" : ""}">
                  <td class="num mono">${String(index + 1).padStart(2, "0")}</td>
                  <td><strong>${esc(row.candidate.name)}</strong><div class="small dim">${esc(row.candidate.title)} · ${esc(row.candidate.company)}</div></td>
                  <td><span class="score">${row.result.score == null ? "—" : row.result.score.toFixed(1)}</span></td>
                  <td class="num">${row.result.coveragePct}%</td>
                  <td>${badge(row.result.gateStatus, row.result.gateTone)}</td>
                  <td>${badge(row.result.band.label, row.result.band.color)}</td>
                  <td>${dataBadge(row.candidate.dataClass, true)}</td>
                </tr>`).join("") || `<tr><td colspan="7" class="table-empty">当前 Pool 没有候选人。</td></tr>`}
              </tbody>
            </table>
          </div>
          <div class="panel-note">排序只在当前场景与同一标准下可比；低覆盖行显示“证据不足”，不把未知当低分。点击行切换候选人。</div>
        `, { kicker: "RELATIVE FIT · NOT A HIRING DECISION", actions: badge(`${filtered.length} in pool`, "teal") })}

        ${panel("Criterion matrix", `
          <div class="table-wrap">
            <table class="data fit-matrix">
              <thead><tr><th>Criterion</th><th>Type</th><th>Weight</th><th>Score</th><th>Threshold</th><th>Evidence</th><th>Status</th></tr></thead>
              <tbody>
                ${result.criteria.map((row) => `<tr>
                  <td><strong>${esc(row.criterion.label)}</strong><div class="small dim">${esc(row.criterion.group)}</div></td>
                  <td>${row.gate ? badge("GATE", "amber") : badge(row.criterion.type.toUpperCase(), "gray")}</td>
                  <td class="num">${row.weight}%</td>
                  <td><span class="score">${row.score == null ? "—" : row.score.toFixed(1)}</span></td>
                  <td class="num">${row.threshold.toFixed(0)}</td>
                  <td>${progress(row.coverage * 100, row.coverage >= 0.75 ? "teal" : "amber")}<span class="small dim">${Math.round(row.coverage * 100)}% known · ${Math.round(row.confidence * 100)}% conf.</span></td>
                  <td>${badge(...(CRITERION_STATUS[row.status] || CRITERION_STATUS.unknown))}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <div class="panel-note">${esc(fitModel.boundary)}</div>
        `, { kicker: `${esc(candidate.name)} · ${esc(scenario.name)}` })}
      </div>

      <div class="stack">
        ${panel("Selected candidate", `
          <div class="context-person"><span class="avatar large">${esc(candidate.name.slice(0, 2).toUpperCase())}</span><div><h3>${esc(candidate.name)}</h3><p>${esc(candidate.title)}</p><span>${esc(candidate.company)}</span></div></div>
          <div class="context-badges">${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${badge(result.band.label, result.band.color)}</div>
          <div class="split-line"><span>Fit / coverage</span><strong>${result.score == null ? "—" : result.score.toFixed(1)} · ${result.coveragePct}%</strong></div>
          <div class="split-line"><span>Gate status</span><strong>${badge(result.gateStatus, result.gateTone)}</strong></div>
          <div class="split-line"><span>Rank · scenario</span><strong>#${rank} · ${esc(scenario.short)}</strong></div>
          <div class="split-line"><span>Evidence items</span><strong>${candidate.evidenceIds?.length || 0}</strong></div>
          ${result.gateGap ? `<div class="notice danger" style="margin-top:10px"><strong>硬门槛未过</strong><br>${result.criteria.filter((c) => c.gate && c.status === "gap").map((c) => esc(c.criterion.label)).join(" · ")}。仍应核对证据质量，避免因一条低置信评分直接淘汰。</div>` : ""}
          ${result.gateUnknown ? `<div class="notice warn" style="margin-top:10px"><strong>门槛证据不足</strong><br>${result.criteria.filter((c) => c.gate && c.status === "unknown").map((c) => esc(c.criterion.label)).join(" · ")}。未知不是负面，先补证据。</div>` : ""}
          <div class="panel-note">模拟/公开假设只用于演示排序逻辑；正式推荐前必须补面试与背调证据。</div>
        `, { kicker: "SELECTED", actions: badge(`#${rank}`, "amber") })}

        ${panel("What to probe next", `
          <div class="stack">
            ${probeRows.map((row) => `<div class="probe-card">
              <div class="spread"><strong>${esc(row.criterion.label)}</strong>${badge(...(CRITERION_STATUS[row.status] || CRITERION_STATUS.unknown))}</div>
              <p>${esc(row.criterion.rationale)}</p>
              <ul class="evidence-list">${row.criterion.probes.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
              <div class="small dim">Linked hypothesis: ${esc(row.criterion.linkedHypothesis || "—")}</div>
            </div>`).join("") || `<p class="small dim">当前没有明显缺口；仍需核实 scope 与证据质量。</p>`}
          </div>
        `, { kicker: "INTERVIEW / BACKCHANNEL", actions: badge(`${probeRows.length} probes`, "violet") })}

        ${panel("Scenario impact", `
          <div class="stat-strip" style="margin-bottom:10px">
            <div><strong class="tone-green">${gateCounts.pass}</strong><span>Gates pass</span></div>
            <div><strong class="tone-red">${gateCounts.gap}</strong><span>Gate gap</span></div>
            <div><strong class="tone-amber">${gateCounts.unknown}</strong><span>Unverified</span></div>
          </div>
          <p class="small muted">${esc(scenario.description)}</p>
          <div class="divider"></div>
          <div class="card-kicker" style="margin-bottom:5px">HOW TO READ</div>
          <ul class="evidence-list">
            <li>Fit 分数只使用可评分标准；未知标准被排除，不被当作 0 分。</li>
            <li>Hard Gates 先行；门槛证据不足时显示 Conditional，而不是直接淘汰。</li>
            <li>切换场景会改变权重与门槛；候选人名次变化本身就是客户决策讨论材料。</li>
          </ul>
        `, { kicker: "SENSITIVITY" })}
      </div>
    </div>
  `;

  root.querySelector("#fitCandidateSelect").addEventListener("change", (event) => {
    ui.fitCandidateId = event.target.value;
    commit();
  });
  root.querySelector("#fitPoolSelect").addEventListener("change", (event) => {
    ui.fitPool = event.target.value;
    navigate(`fit?pool=${event.target.value}&candidate=${candidate.id}&scenario=${scenario.id}`);
  });
  root.querySelectorAll("[data-fit-scenario]").forEach((btn) => btn.addEventListener("click", () => {
    ui.fitScenarioId = btn.dataset.fitScenario;
    commit();
  }));
  root.querySelectorAll("[data-fit-row]").forEach((row) => row.addEventListener("click", () => {
    ui.fitCandidateId = row.dataset.fitRow;
    commit();
  }));
  root.querySelector("[data-save-fit]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法保存", "red");
    update((draft) => {
      const c = draft.candidates.find((x) => x.id === candidate.id);
      c.fitHistory = c.fitHistory || [];
      c.fitHistory.unshift({
        at: new Date().toISOString(),
        scenarioId: scenario.id,
        scenarioName: scenario.name,
        fit: result.score == null ? null : Number(result.score.toFixed(1)),
        coverage: result.coveragePct,
        gateStatus: result.gateStatus,
        band: result.band.label,
        by: "AC · Partner",
      });
      audit("fit.save", "candidate", c.id, `保存匹配结论 ${result.score == null ? "—" : result.score.toFixed(1)} · ${scenario.name}`);
    });
    toast("匹配结论已保存到候选人档案");
  });
}
