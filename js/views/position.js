import { getData, getUI, update, audit, canEdit, getProfile, profilePoolImpact, rankedCandidates, commit } from "../store.js";
import { DIMENSIONS, matchBand } from "../model.js";
import { routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, progress, toast, emptyState, sectionHead, gateBadge } from "../ui.js";

export function renderPosition(root) {
  const data = getData();
  const profile = getProfile(getUI().profileId);
  const editable = canEdit();
  const impacts = data.profiles.map((p) => ({ profile: p, impact: profilePoolImpact(p.id) }));
  const impact = profilePoolImpact(profile.id);
  const totalWeight = DIMENSIONS.reduce((a, d) => a + Number(profile.weights[d.key] || 0), 0);
  const top = rankedCandidates(profile.id).slice(0, 5);
  const custom = profile.customRequirements || [];

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">POSITION INTELLIGENCE · VERSIONED PROFILES</span>
        <h1>CMC VP 岗位画像</h1>
        <p class="page-sub">一个岗位，三种画像。权重不是答案，是客户决策的显性化；硬门槛先砍，权重后排。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-save-version ${editable ? "" : "disabled"}>另存为版本</button>
        <button class="btn primary" data-save-profile ${editable ? "" : "disabled"}>保存并重算</button>
      </div>
    </div>

    <div class="tabs" style="margin-bottom:12px">${data.profiles.map((p) => `<button class="tab ${p.id === profile.id ? "active" : ""}" data-profile="${p.id}">${esc(p.name)}${p.active ? " · ACTIVE" : ""}</button>`).join("")}</div>

    <div class="grid grid-2-1">
      ${panel("Profile definition", `
        <div class="form-grid">
          <label class="field" style="grid-column:1/-1"><span>Profile name</span><input class="input" data-profile-field="name" value="${esc(profile.name)}" ${editable ? "" : "disabled"}></label>
          <label class="field" style="grid-column:1/-1"><span>Description / hypothesis</span><textarea class="textarea" data-profile-field="description" ${editable ? "" : "disabled"}>${esc(profile.description)}</textarea></label>
          <label class="check" style="grid-column:1/-1"><input type="checkbox" data-profile-flag="allowAdjacent" ${profile.allowAdjacent ? "checked" : ""} ${editable ? "" : "disabled"}> 接受相邻经验替代（ADC / 偶联 / 多肽分析 / 制剂）</label>
          <label class="check" style="grid-column:1/-1"><input type="checkbox" data-profile-flag="multiSourceEvidence" ${profile.multiSourceEvidence !== false ? "checked" : ""} ${editable ? "" : "disabled"}> 推荐前要求多源证据（Verified / Multi-source）</label>
        </div>
        <div class="divider"></div>
        <div class="spread" style="margin-bottom:8px"><span class="card-kicker">WEIGHTED DIMENSIONS</span><span class="badge tone-${totalWeight === 100 ? "green" : "red"}">TOTAL ${totalWeight}%</span></div>
        ${totalWeight !== 100 ? `<div class="notice warn" style="margin-bottom:9px">权重合计不是 100%。保存前请调整，或点击“归一化”。 <button class="link-btn" data-normalize>归一化</button></div>` : ""}
        <div class="stack">
          ${DIMENSIONS.map((d) => `<div class="weight-row"><span class="weight-label">${esc(d.label)}</span><input type="range" min="0" max="50" step="1" value="${profile.weights[d.key] || 0}" data-weight="${d.key}" ${editable ? "" : "disabled"}><span class="weight-value" data-weight-value="${d.key}">${profile.weights[d.key] || 0}%</span></div>`).join("")}
        </div>
        <div class="divider"></div>
        <div class="spread" style="margin-bottom:8px"><span class="card-kicker">HARD GATES</span><span class="small dim">低于门槛不进入排序</span></div>
        <div class="gate-list">
          ${DIMENSIONS.filter((d) => d.key !== "fit").map((d) => `<div class="gate-row ${Number(profile.gates[d.key] || 0) ? "pass" : ""}"><span>${esc(d.label)}</span><span class="row" style="gap:6px"><select class="select" data-gate="${d.key}" style="width:88px" ${editable ? "" : "disabled"}>${[0,1,2,3,4,5].map((n) => `<option value="${n}" ${Number(profile.gates[d.key] || 0) === n ? "selected" : ""}>${n === 0 ? "加分项" : `硬门槛 ≥ ${n}`}</option>`).join("")}</select></span></div>`).join("")}
        </div>
        <div class="divider"></div>
        <div class="spread" style="margin-bottom:8px"><span class="card-kicker">CUSTOM REQUIREMENTS</span><button class="link-btn" data-add-requirement ${editable ? "" : "disabled"}>+ add</button></div>
        <div class="tag-row">${custom.length ? custom.map((c) => `<span class="badge tone-gray">${esc(c)} <button class="link-btn" data-remove-req="${esc(c)}" style="color:var(--red)">×</button></span>`).join("") : `<span class="small dim">暂无自定义要求。</span>`}</div>
        <div class="notice" style="margin-top:12px">初始权重只是配置，不是结论。若多肽是硬门槛，将 Peptide 提到 30–35%；若多肽是加分项，抗体应保持 30%+。</div>
      `, { kicker: "EDITABLE PROFILE", actions: dataBadge("user_entered") })}
      ${panel("Pool impact", `
        <div class="stat-strip" style="grid-template-columns:1fr 1fr;margin-bottom:10px">
          <div><strong>${impact.gatePass}</strong><span>Gate pass</span></div>
          <div><strong>${impact.qualified}</strong><span>Match ≥ 65</span></div>
          <div><strong>${impact.strong}</strong><span>Strong ≥ 80</span></div>
          <div><strong>${impact.avg}</strong><span>Avg score</span></div>
        </div>
        <div class="notice"><strong>影响解释</strong><br>当前画像下，${impact.gatePass}/${data.candidates.length} 位候选人通过硬门槛；${impact.qualified} 位达到 65 分。权重变化会立即影响排序，但不会改变证据本身。</div>
        <div class="divider"></div>
        <div class="card-kicker" style="margin-bottom:7px">TOP 5 · CURRENT PROFILE</div>
        ${top.map(({ candidate, assessment }) => `<a class="context-person-row" href="${routeHref("candidate", candidate.id)}"><span>${esc(candidate.name)}<small>${esc(candidate.company)}</small></span><span class="row" style="gap:5px"><strong>${assessment.overall.toFixed(1)}</strong>${gateBadge(assessment)}</span></a>`).join("")}
      `, { kicker: "IMPACT PREVIEW" })}
    </div>

    ${sectionHead("Profile comparison", "A / B / C · SAME EVIDENCE, DIFFERENT LENS")}
    <div class="panel">
      <div class="table-wrap"><table class="data"><thead><tr><th>Profile</th><th>Antibody</th><th>Peptide</th><th>Global</th><th>Leadership</th><th>Gate pass</th><th>Qualified</th><th>Strong</th><th>Top candidate</th></tr></thead><tbody>
        ${impacts.map(({ profile: p, impact: im }) => {
          const best = rankedCandidates(p.id)[0];
          return `<tr data-profile-row="${p.id}" style="${p.id === profile.id ? "background:rgba(45,212,191,.04)" : ""}">
            <td><strong>${esc(p.name)}</strong><div class="small dim">${p.id === profile.id ? "当前编辑" : "点击切换"}</div></td>
            <td class="num">${p.weights.antibody}%</td><td class="num">${p.weights.peptide}%</td><td class="num">${p.weights.global}%</td><td class="num">${p.weights.leadership}%</td>
            <td class="num">${im.gatePass}</td><td class="num">${im.qualified}</td><td class="num">${im.strong}</td>
            <td>${best ? `${esc(best.candidate.name)} · ${best.assessment.overall.toFixed(1)}` : "—"}</td>
          </tr>`;
        }).join("")}
      </tbody></table></div>
      <div class="panel-note">示例：Profile A 抗体优先，多肽池缩小；Profile B 双平台，Gate 更严；Profile C 全球高管，弱化技术深度。点击任一行切换编辑。</div>
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Must-have · antibody core", `<div class="checklist">${["Antibody CMC 全链条", "USP / DSP / 分析 / 制剂", "Scale-up 与技术转移", "GMP / 商业化生产", "BLA / PAI 或同等监管互动"].map((x) => `<label><input type="checkbox" checked disabled> ${esc(x)}</label>`).join("")}</div>`, { kicker: "HARD GATES" })}
      ${panel("Preferred · peptide boundary", `<div class="checklist">${["Therapeutic Peptides（GLP-1 / 代谢 / 肽疫苗）", "Peptide Process / Purification / Analytical", "Peptide GMP / Formulation", "PDC（多肽偶联物）", "ADC（仅相邻，不等于多肽）"].map((x) => `<label><input type="checkbox" ${x.startsWith("ADC") ? "" : "checked"} disabled> ${esc(x)}</label>`).join("")}</div><div class="notice warn" style="margin-top:10px">ADC ≠ PDC ≠ 治疗性多肽。ADC 偶联经验不能自动等同于多肽工艺经验。</div>`, { kicker: "PREFERRED / ADJACENT" })}
    </div>
  `;

  root.querySelectorAll("[data-profile]").forEach((btn) => btn.addEventListener("click", () => {
    getUI().profileId = btn.dataset.profile;
    commit();
  }));

  root.querySelectorAll("[data-weight]").forEach((input) => input.addEventListener("input", () => {
    const label = root.querySelector(`[data-weight-value="${input.dataset.weight}"]`);
    if (label) label.textContent = `${input.value}%`;
  }));

  root.querySelector("[data-normalize]")?.addEventListener("click", () => {
    const raw = {};
    root.querySelectorAll("[data-weight]").forEach((el) => { raw[el.dataset.weight] = Number(el.value); });
    const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
    root.querySelectorAll("[data-weight]").forEach((el) => {
      el.value = Math.round((raw[el.dataset.weight] / total) * 100);
      root.querySelector(`[data-weight-value="${el.dataset.weight}"]`).textContent = `${el.value}%`;
    });
    toast("权重已归一化到 100%，请保存");
  });

  root.querySelector("[data-save-profile]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    update((draft) => {
      const p = draft.profiles.find((x) => x.id === profile.id);
      p.name = root.querySelector('[data-profile-field="name"]').value;
      p.description = root.querySelector('[data-profile-field="description"]').value;
      p.allowAdjacent = root.querySelector('[data-profile-flag="allowAdjacent"]').checked;
      p.multiSourceEvidence = root.querySelector('[data-profile-flag="multiSourceEvidence"]').checked;
      root.querySelectorAll("[data-weight]").forEach((el) => { p.weights[el.dataset.weight] = Number(el.value); });
      root.querySelectorAll("[data-gate]").forEach((el) => { p.gates[el.dataset.gate] = Number(el.value); });
      audit("profile.update", "profile", p.id, `保存岗位画像 ${p.name}`);
    });
    toast("岗位画像已保存，候选人排序已重算");
  });

  root.querySelector("[data-save-version]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    const name = prompt("新版本名称", `${profile.name} · v2`);
    if (!name) return;
    update((draft) => {
      const copy = JSON.parse(JSON.stringify(profile));
      copy.id = `profile_${Date.now()}`;
      copy.name = name;
      copy.active = false;
      copy.customRequirements = [...(profile.customRequirements || [])];
      draft.profiles.push(copy);
      audit("profile.version", "profile", copy.id, `创建岗位画像版本 ${name}`);
    });
    toast("已创建新版本");
  });

  root.querySelector("[data-add-requirement]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    const value = prompt("自定义能力/经验要求");
    if (!value) return;
    update((draft) => {
      const p = draft.profiles.find((x) => x.id === profile.id);
      p.customRequirements = [...(p.customRequirements || []), value];
      audit("profile.requirement.add", "profile", p.id, `新增要求 ${value}`);
    });
    toast("已新增要求");
  });

  root.querySelectorAll("[data-remove-req]").forEach((btn) => btn.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    update((draft) => {
      const p = draft.profiles.find((x) => x.id === profile.id);
      p.customRequirements = (p.customRequirements || []).filter((x) => x !== btn.dataset.removeReq);
      audit("profile.requirement.remove", "profile", p.id, `删除要求 ${btn.dataset.removeReq}`);
    });
  }));

  root.querySelectorAll("[data-profile-row]").forEach((row) => row.addEventListener("click", () => {
    getUI().profileId = row.dataset.profileRow;
    commit();
  }));
}
