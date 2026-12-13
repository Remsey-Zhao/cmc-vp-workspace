import { getData, getUI, getCandidate, update, audit, canEdit, activeProfile, getProfile, commit } from "../store.js";
import { DIMENSIONS, COMPETENCIES, assess, matchBand, EVIDENCE_STATUS } from "../model.js";
import { navigate, routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, poolBadge, stageBadge, confidence, progress, toast, emptyState, openModal, closeModal, gateBadge } from "../ui.js";
import { radar, barList } from "../charts.js";

export function renderAssessment(root, route) {
  const data = getData();
  const candidate = getCandidate(route.query.candidate || getUI().selectedCandidateId) || data.candidates[0];
  getUI().selectedCandidateId = candidate.id;
  const profile = activeProfile();
  let weights = { ...profile.weights };
  const compareIds = (getUI().compareIds || []).filter((id) => getCandidate(id));
  if (!compareIds.includes(candidate.id)) compareIds.unshift(candidate.id);
  getUI().compareIds = compareIds.slice(0, 5);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">COMPETENCY ASSESSMENT · MULTI-DIMENSIONAL</span>
        <h1>候选人匹配度分析</h1>
        <p class="page-sub">不要只展示一个总分。先过 Hard Gates，再看权重；每个分数必须挂证据。权重可调，排序会重算。</p>
      </div>
      <div class="page-actions">
        <a class="btn" href="${routeHref("position")}">编辑岗位画像</a>
        <button class="btn primary" data-save-assessment ${canEdit() ? "" : "disabled"}>保存本次评估</button>
      </div>
    </div>

    <div class="filter-bar">
      <label class="field grow"><span>Candidate</span><select class="select" id="candidateSelect">${data.candidates.map((c) => `<option value="${c.id}" ${c.id === candidate.id ? "selected" : ""}>${esc(c.name)} · ${esc(c.company)} · ${c.pool}</option>`).join("")}</select></label>
      <label class="field"><span>Profile</span><select class="select" id="profileSelect">${data.profiles.map((p) => `<option value="${p.id}" ${p.id === profile.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}</select></label>
      <span class="filter-count">${esc(profile.name)} · weights editable below</span>
    </div>

    <div id="assessmentBody"></div>
  `;

  root.querySelector("#candidateSelect").addEventListener("change", (event) => {
    getUI().selectedCandidateId = event.target.value;
    navigate(`assessment?candidate=${event.target.value}`);
  });
  root.querySelector("#profileSelect").addEventListener("change", (event) => {
    getUI().profileId = event.target.value;
    commit();
  });

  function draw() {
    const localProfile = { ...profile, weights };
    const result = assess(candidate, localProfile);
    const band = matchBand(result.overall);
    const statusCounts = {};
    for (const c of COMPETENCIES) {
      const st = candidate.scores?.[c.key]?.status || "unknown";
      statusCounts[st] = (statusCounts[st] || 0) + 1;
    }
    const compare = (getUI().compareIds || []).map((id) => getCandidate(id)).filter(Boolean).map((c) => ({ candidate: c, assessment: assess(c, localProfile) }));
    const radarValues = DIMENSIONS.map((d) => result.dims[d.key].score);
    const body = root.querySelector("#assessmentBody");

    body.innerHTML = `
      <div class="grid grid-3">
        ${panel("Selected candidate", `<div class="context-person"><span class="avatar large">${esc(candidate.name.slice(0, 2).toUpperCase())}</span><div><h3>${esc(candidate.name)}</h3><p>${esc(candidate.title)}</p><span>${esc(candidate.company)}</span></div></div><div class="context-badges">${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${stageBadge(candidate.stage)}</div><div class="split-line"><span>Overall</span><strong class="score" style="font-size:18px;color:${result.overall >= 75 ? "var(--green)" : result.overall >= 60 ? "var(--teal)" : "var(--amber)"}">${result.overall.toFixed(1)}</strong></div><div class="split-line"><span>Band</span><strong>${badge(band.label, band.color)}</strong></div><div class="split-line"><span>Gates</span><strong>${gateBadge(result)}</strong></div><div class="split-line"><span>Confidence</span><strong>${result.confidence}%</strong></div><div class="split-line"><span>Evidence</span><strong>${candidate.evidenceIds.length} items</strong></div>`, { kicker: "CONTEXT" })}
        ${panel("Competency radar", `<div class="radar-wrap" style="justify-content:center">${radar(radarValues, DIMENSIONS.map((d) => d.short), { size: 290 })}</div>`, { kicker: "7 DIMENSIONS · 0–100" })}
        ${panel("Hard gates", `<div class="gate-list">${result.gates.map((g) => `<div class="gate-row ${g.pass ? "pass" : "fail"}"><span>${esc(g.label)}</span><span>${g.actual.toFixed(1)} / ${g.threshold} ${g.pass ? "✓" : "✕"}</span></div>`).join("") || `<p class="small dim">该画像没有设置硬门槛。</p>`}</div><div class="divider"></div><div class="card-kicker" style="margin-bottom:6px">GAPS</div>${result.gaps.length ? `<div class="tag-row">${result.gaps.map((g) => `<span class="badge tone-amber">${esc(g)}</span>`).join("")}</div>` : `<p class="small dim">没有低于 3/5 的维度。</p>`}`, { kicker: "GATES FIRST" })}
      </div>

      <div class="grid grid-2-1" style="margin-top:12px">
        ${panel("Dimension scores", `<div class="assessment-dims">${DIMENSIONS.map((d) => `<div class="assessment-dim"><span class="dim-name">${esc(d.label)}</span><div class="dim-track"><i style="width:${result.dims[d.key].score}%;background:${result.dims[d.key].level >= 3.5 ? "var(--teal)" : "var(--amber)"}"></i></div><span class="dim-score">${result.dims[d.key].score.toFixed(1)}</span></div>`).join("")}</div><div class="panel-note">每个维度由子能力加权平均；Peptide 维度对治疗性多肽给更高权重，ADC 只占很小权重，避免“ADC = 多肽”的误判。</div>`, { kicker: "WEIGHTED SCORE" })}
        ${panel("Adjust weights", `<div class="stack">${DIMENSIONS.map((d) => `<div class="weight-row"><span class="weight-label">${esc(d.short)}</span><input type="range" min="0" max="50" step="1" value="${weights[d.key]}" data-w="${d.key}"><span class="weight-value" data-wv="${d.key}">${weights[d.key]}%</span></div>`).join("")}</div><div class="divider"></div><div class="spread"><span class="small muted">Total</span><strong class="score" id="weightTotal">${Object.values(weights).reduce((a, b) => a + Number(b), 0)}%</strong></div><div class="row" style="margin-top:9px"><button class="btn small" data-normalize-weights>归一化</button><button class="btn small" data-apply-weights ${canEdit() ? "" : "disabled"}>应用到岗位画像</button></div><div class="notice" style="margin-top:9px">调整权重只改变本次排序，不改变证据。点击“应用”才会写回岗位画像。</div>`, { kicker: "SENSITIVITY" })}
      </div>

      <div class="grid grid-2" style="margin-top:12px">
        ${panel("Evidence status", `<div class="list">${Object.entries(statusCounts).map(([key, value]) => { const meta = EVIDENCE_STATUS.find((s) => s.key === key) || EVIDENCE_STATUS[4]; return `<div class="split-line"><span>${badge(meta.label, meta.color)}</span><strong>${value} items</strong></div>`; }).join("")}</div><div class="notice ${candidate.dataClass === "synthetic" ? "warn" : ""}" style="margin-top:10px">${candidate.dataClass === "synthetic" ? "模拟评分，仅用于演示。" : "公开假设评分；多数证据仍为 Pending，不能直接用于推荐。"}</div>`, { kicker: "EVIDENCE QUALITY" })}
        ${panel("Assessment notes", `<textarea class="textarea" id="assessmentNotes" placeholder="记录校准依据、证据缺口、面试需追问的点…">${esc(candidate.assessmentNotes || "")}</textarea><div class="form-actions"><button class="btn small" data-save-notes>保存笔记</button></div>`, { kicker: "CONSULTANT NOTES" })}
      </div>

      <div class="section-head"><div><span class="eyebrow">CANDIDATE COMPARISON · 2–5</span><h2>横向比较</h2></div><div class="section-actions"><select class="select" id="compareAdd" style="width:220px"><option value="">+ 添加候选人</option>${data.candidates.filter((c) => !getUI().compareIds.includes(c.id)).map((c) => `<option value="${c.id}">${esc(c.name)} · ${esc(c.company)}</option>`).join("")}</select></div></div>
      <div class="panel">
        <div class="table-wrap"><table class="data"><thead><tr><th>Candidate</th><th>Overall</th>${DIMENSIONS.map((d) => `<th>${esc(d.short)}</th>`).join("")}<th>Gates</th><th>Confidence</th><th>Gaps</th><th></th></tr></thead><tbody>
          ${compare.map(({ candidate: c, assessment: a }) => `<tr><td><strong>${esc(c.name)}</strong><div class="small dim">${esc(c.company)}</div></td><td><span class="score">${a.overall.toFixed(1)}</span></td>${DIMENSIONS.map((d) => `<td class="num">${a.dims[d.key].level.toFixed(1)}</td>`).join("")}<td>${gateBadge(a)}</td><td>${a.confidence}%</td><td class="small dim">${a.gaps.length}</td><td><button class="link-btn" data-remove-compare="${c.id}">移除</button></td></tr>`).join("")}
        </tbody></table></div>
        <div class="panel-note">比较的是同一画像、同一证据下的相对优势；总分高不等于更适合，必须看 Hard Gates 与关键短板。</div>
      </div>
    `;

    body.querySelectorAll("[data-w]").forEach((input) => input.addEventListener("input", () => {
      weights[input.dataset.w] = Number(input.value);
      body.querySelector(`[data-wv="${input.dataset.w}"]`).textContent = `${input.value}%`;
      body.querySelector("#weightTotal").textContent = `${Object.values(weights).reduce((a, b) => a + Number(b), 0)}%`;
    }));
    body.querySelectorAll("[data-w]").forEach((input) => input.addEventListener("change", () => draw()));
    body.querySelector("[data-normalize-weights]")?.addEventListener("click", () => {
      const total = Object.values(weights).reduce((a, b) => a + Number(b), 0) || 1;
      Object.keys(weights).forEach((k) => { weights[k] = Math.round((weights[k] / total) * 100); });
      draw();
    });
    body.querySelector("[data-apply-weights]")?.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改", "red");
      update((draft) => {
        const p = draft.profiles.find((x) => x.id === profile.id);
        p.weights = { ...weights };
        audit("profile.weights.apply", "profile", p.id, `应用评估权重 ${JSON.stringify(weights)}`);
      });
      toast("权重已写回岗位画像");
    });
    body.querySelector("[data-save-notes]")?.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改", "red");
      update((draft) => {
        const c = draft.candidates.find((x) => x.id === candidate.id);
        c.assessmentNotes = body.querySelector("#assessmentNotes").value;
        audit("assessment.notes", "candidate", c.id, "保存评估笔记");
      });
      toast("评估笔记已保存");
    });
    body.querySelector("#compareAdd")?.addEventListener("change", (event) => {
      if (!event.target.value) return;
      getUI().compareIds = [...new Set([...(getUI().compareIds || []), event.target.value])].slice(0, 5);
      commit();
    });
    body.querySelectorAll("[data-remove-compare]").forEach((btn) => btn.addEventListener("click", () => {
      getUI().compareIds = (getUI().compareIds || []).filter((id) => id !== btn.dataset.removeCompare);
      if (!getUI().compareIds.length) getUI().compareIds = [candidate.id];
      commit();
    }));
  }

  root.querySelector("[data-save-assessment]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法保存", "red");
    const localProfile = { ...profile, weights };
    const result = assess(candidate, localProfile);
    update((draft) => {
      const c = draft.candidates.find((x) => x.id === candidate.id);
      c.assessmentHistory = c.assessmentHistory || [];
      c.assessmentHistory.unshift({ profileId: profile.id, overall: result.overall, gatesPass: result.gatesPass, at: new Date().toISOString(), by: "AC · Partner", weights: { ...weights } });
      audit("assessment.save", "candidate", c.id, `保存评估 ${result.overall.toFixed(1)} · ${profile.name}`);
    });
    toast("评估已保存到候选人档案");
  });

  draw();
}
