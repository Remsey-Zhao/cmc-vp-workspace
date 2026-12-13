import { getData, getUI, commit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, progress, emptyState, sectionHead, toast } from "../ui.js";
import { heatmap, barList } from "../charts.js";

const PRESENCE_META = {
  evidenced: ["EVIDENCED", "teal"],
  inferred: ["INFERRED", "amber"],
  not_evidenced: ["NOT EVIDENCED", "gray"],
};

const OWNER_META = {
  named_public: ["NAMED · PUBLIC", "amber"],
  head_only: ["HEAD ONLY", "orange"],
  unassigned: ["UNASSIGNED", "gray"],
};

const GROUPS = ["Leadership", "Development", "Manufacturing & Quality", "Strategy & External", "Platform"];

export function renderOrgMap(root, route) {
  const data = getData();
  const mappings = data.orgMappings || [];
  if (!mappings.length) {
    root.innerHTML = emptyState("组织映射数据缺失", "请重新生成 workspace data。");
    return;
  }
  const ui = getUI();
  const requested = route.query.company;
  const mapping = mappings.find((m) => m.companyId === requested)
    || mappings.find((m) => m.companyId === ui.orgCompanyId)
    || mappings[0];
  ui.orgCompanyId = mapping.companyId;
  ui.selectedCompanyId = mapping.companyId;
  const functionKey = route.query.fn || ui.orgFunctionKey || "strategy";
  const selected = mapping.functions.find((f) => f.key === functionKey) || mapping.functions[0];
  ui.orgFunctionKey = selected.key;
  const evidenced = mapping.functions.filter((f) => f.presence === "evidenced").length;
  const named = mapping.functions.filter((f) => f.ownerStatus === "named_public").length;
  const headOnly = mapping.functions.filter((f) => f.ownerStatus === "head_only").length;
  const unassigned = mapping.functions.filter((f) => f.ownerStatus === "unassigned").length;
  const highRisks = mapping.keyPersonRisks.filter((r) => r.severity === "high").length;
  const candidates = data.candidates.filter((c) => c.companyId === mapping.companyId);

  const matrixCompanies = mappings.slice(0, 12);
  const matrixRows = data.orgMappings[0].functions.map((f) => f.label);
  const matrix = data.orgMappings[0].functions.map((f) =>
    matrixCompanies.map((m) => m.functions.find((x) => x.key === f.key)?.coverage || 0)
  );

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">CMC ORGANIZATION MAPPING · CROSS-COMPANY</span>
        <h1>CMC 组织映射</h1>
        <p class="page-sub">把公司公开组织标签、负责人头衔与关联候选人拼成可验证的组织图。空位表示“尚未识别”，不是“职能不存在”。</p>
      </div>
      <div class="page-actions">
        ${dataBadge("public_hypothesis")}
        <a class="btn" href="${routeHref("companyIntel", mapping.companyId, { tab: "organization" })}">打开公司组织页</a>
      </div>
    </div>

    <div class="filter-bar">
      <label class="field grow"><span>Company</span><select class="select" id="orgCompanySelect">${data.companies.map((company) => `<option value="${company.id}" ${company.id === mapping.companyId ? "selected" : ""}>${esc(company.name)} · ${esc(company.nameEn || "")}</option>`).join("")}</select></label>
      <label class="field"><span>Model</span><span class="input" style="display:flex;align-items:center;min-width:160px">${esc(mapping.model)}</span></label>
      <span class="filter-count">${esc(mapping.modelBasis)}</span>
      <button class="btn small" data-org-print>导出核验清单</button>
    </div>

    <div class="metric-grid" style="margin-bottom:12px">
      <div class="metric"><span class="metric-label">FUNCTIONS EVIDENCED</span><strong class="metric-value tone-teal">${evidenced}<small style="font-size:12px;color:var(--dim)">/${mapping.functions.length}</small></strong><span class="metric-sub">公开标签可见</span></div>
      <div class="metric"><span class="metric-label">NAMED OWNERS</span><strong class="metric-value tone-amber">${named}</strong><span class="metric-sub">仅公开头衔</span></div>
      <div class="metric"><span class="metric-label">HEAD ONLY</span><strong class="metric-value tone-orange">${headOnly}</strong><span class="metric-sub">负责人兼管</span></div>
      <div class="metric"><span class="metric-label">UNASSIGNED</span><strong class="metric-value tone-gray">${unassigned}</strong><span class="metric-sub">待识别 / 待核实</span></div>
      <div class="metric"><span class="metric-label">HIGH RISKS</span><strong class="metric-value tone-red">${highRisks}</strong><span class="metric-sub">单点 / scope</span></div>
      <div class="metric"><span class="metric-label">MAPPING CONFIDENCE</span><strong class="metric-value tone-violet">${Math.round(mapping.confidence * 100)}%</strong><span class="metric-sub">不是组织诊断</span></div>
    </div>

    <div class="grid grid-2-1">
      <div class="stack">
        ${panel("Organization map (hypothesis)", `
          <div class="org-map">
            <div class="org-node top">Board / CEO<span>公司治理层（未核实）</span></div>
            <div class="org-line"></div>
            <button class="org-node head" data-org-head>${esc(mapping.head.name)}<span>${esc(mapping.head.raw)} · scope 未核实</span></button>
            <div class="org-line"></div>
            <div class="org-columns">
              ${GROUPS.map((group) => {
                const fns = mapping.functions.filter((f) => f.group === group);
                if (!fns.length) return "";
                return `<div class="org-column"><div class="org-column-head">${esc(group)}</div>
                  ${fns.map((fn) => `<button class="org-function ${fn.key === selected.key ? "active" : ""} severity-${fn.severity}" data-org-node="${fn.key}">
                    <strong>${esc(fn.label)}</strong>
                    <span>${esc(fn.owner)}</span>
                    <em>${fn.coverage}%</em>
                  </button>`).join("")}
                </div>`;
              }).join("")}
            </div>
          </div>
          <div class="org-legend">
            ${badge("EVIDENCED", "teal")} <span>公开职能标签</span>
            ${badge("NAMED", "amber")} <span>公开姓名/头衔</span>
            ${badge("UNASSIGNED", "gray")} <span>尚未识别</span>
            <span class="small dim">连线是推断，不代表真实汇报线。</span>
          </div>
          <div class="panel-note">${esc(mapping.method)}</div>
        `, { kicker: `${esc(mapping.companyName)} · ${esc(mapping.head.name)}`, actions: badge(mapping.dataClass === "synthetic" ? "SYNTHETIC" : "PUBLIC HYPOTHESIS", mapping.dataClass === "synthetic" ? "violet" : "amber") })}

        <div class="grid grid-2">
          ${panel("Key-person risks", `<div class="list">${mapping.keyPersonRisks.map((r) => `<div class="risk-row"><span class="dot tone-${r.severity === "high" ? "red" : r.severity === "medium" ? "amber" : "teal"}"></span><div><div class="spread"><strong>${esc(r.title)}</strong>${badge(r.severity.toUpperCase(), r.severity === "high" ? "red" : r.severity === "medium" ? "amber" : "teal")}</div><p>${esc(r.detail)}</p></div></div>`).join("") || `<p class="small dim">暂无记录。</p>`}</div>`, { kicker: "SINGLE POINTS" })}
          ${panel("Coverage gaps", `${mapping.coverageGaps.length ? `<div class="tag-row">${mapping.coverageGaps.map((gap) => `<span class="badge tone-orange">${esc(gap)}</span>`).join("")}</div><div class="notice warn" style="margin-top:10px">这些职能在公开信息中可见，但尚未识别到责任人。它们不是“缺失”，而是“待核实”。</div>` : `<p class="small dim">关键职能均有可见责任人；仍需核实实际决策权。</p>`}`, { kicker: "WHAT TO VERIFY", actions: badge(`${mapping.coverageGaps.length}`, "orange") })}
        </div>
      </div>

      <div class="stack">
        ${panel("Selected function", `
          <div class="spread"><span class="code">${esc(selected.key)} · ${esc(selected.group)}</span>${badge(...(PRESENCE_META[selected.presence] || PRESENCE_META.not_evidenced))}</div>
          <h2 class="org-detail-title">${esc(selected.label)}</h2>
          <div class="split-line"><span>Owner</span><strong>${esc(selected.owner)} ${badge(...(OWNER_META[selected.ownerStatus] || OWNER_META.unassigned))}</strong></div>
          <div class="split-line"><span>Criticality</span><strong>${selected.criticality}/5</strong></div>
          <div class="split-line"><span>Mapping coverage</span><strong>${selected.coverage}%</strong></div>
          ${progress(selected.coverage, selected.coverage >= 70 ? "teal" : selected.coverage >= 40 ? "amber" : "gray")}
          <div class="notice warn" style="margin-top:10px">${esc(selected.risk)}</div>
          <div class="divider"></div>
          <div class="card-kicker" style="margin-bottom:6px">LINKED CANDIDATES</div>
          ${selected.candidateIds.length ? selected.candidateIds.map((id) => {
            const c = data.candidates.find((x) => x.id === id);
            return c ? `<a class="context-person-row" href="${routeHref("candidate", c.id)}"><span>${esc(c.name)}<small>${esc(c.title)}</small></span>${badge(c.dataClass === "synthetic" ? "SYN" : "PUB", c.dataClass === "synthetic" ? "violet" : "amber")}</a>` : "";
          }).join("") : `<p class="small dim">尚无关联候选人；先核实责任人，再判断个人能力。</p>`}
          <div class="divider"></div>
          <div class="card-kicker" style="margin-bottom:6px">VERIFY WITH</div>
          <ul class="evidence-list">
            <li>该职能的实际负责人、backup、汇报线与决策权。</li>
            <li>最近一次项目/批次/检查中的个人贡献，而非公司平台能力。</li>
            <li>是否由 CDMO、外部顾问或总部矩阵团队实际承担。</li>
          </ul>
        `, { kicker: "DRILL-DOWN", actions: candidates.length ? badge(`${candidates.length} linked`, "teal") : badge("0 linked", "gray") })}

        ${panel("Verification plan", `<div class="checklist">${mapping.verificationPlan.map((item, i) => `<label><input type="checkbox"> <span>${esc(item)}</span></label>`).join("")}</div><div class="panel-note">勾选仅用于本地核对，不改变证据状态。</div>`, { kicker: "BEFORE FIRST CONTACT" })}
      </div>
    </div>

    ${sectionHead("Cross-company coverage", "13 FUNCTIONS × 12 COMPANIES", `<span class="small dim">颜色越深 = 责任人越可见；不是能力评分</span>`)}
    <div class="grid grid-2-1">
      ${panel("Function coverage heatmap", `${heatmap(matrixRows, matrixCompanies.map((m) => m.companyName.slice(0, 6)), matrix, { tone: "teal" })}<div class="panel-note">85 = 有公开姓名/头衔；45–55 = 只有职能或负责人兼管；15–30 = 未体现/仅推断。空白格不是“没有该职能”。</div>`, { kicker: "MAPPING COVERAGE (%)" })}
      ${panel("Named-owner coverage", `${barList(mappings.slice(0, 10).map((m) => ({ label: m.companyName.slice(0, 10), value: Math.round(m.functions.reduce((sum, f) => sum + f.coverage, 0) / m.functions.length), color: m.dataClass === "synthetic" ? "violet" : "teal" })), { max: 100, valueSuffix: "%" })}<div class="panel-note">仅表示组织图的信息覆盖度，不表示公司 CMC 能力高低。</div>`, { kicker: "TOP 10 BY COVERAGE" })}
    </div>
  `;

  root.querySelector("#orgCompanySelect").addEventListener("change", (event) => {
    ui.orgCompanyId = event.target.value;
    ui.selectedCompanyId = event.target.value;
    ui.orgFunctionKey = "strategy";
    navigate(`org-map?company=${event.target.value}`);
  });

  root.querySelectorAll("[data-org-node]").forEach((btn) => btn.addEventListener("click", () => {
    ui.orgFunctionKey = btn.dataset.orgNode;
    commit();
  }));

  root.querySelector("[data-org-head]")?.addEventListener("click", () => {
    ui.orgFunctionKey = "strategy";
    commit();
  });

  root.querySelector("[data-org-print]")?.addEventListener("click", () => {
    const lines = [
      `CMC 组织核验清单 · ${mapping.companyName}`,
      `负责人：${mapping.head.name}（${mapping.head.raw}）`,
      `方法：${mapping.method}`,
      "",
      ...mapping.functions.map((f) => `- ${f.label}｜${f.owner}｜${f.presence}｜覆盖 ${f.coverage}%｜${f.risk}`),
      "",
      "核验计划：",
      ...mapping.verificationPlan.map((v, i) => `${i + 1}. ${v}`),
      "",
      "边界：公开信息推断；未知不等于缺失；头衔不等于 scope。",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `org-verification-${mapping.companyId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast("核验清单已导出");
  });
}
