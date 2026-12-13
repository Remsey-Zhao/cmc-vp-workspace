import { getData, getCompany, getUI, update, audit, canEdit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, typeBadge, classificationBadge, confidence, progress, emptyState, toast, openModal, closeModal, sectionHead, safeHttpUrl } from "../ui.js";
import { barList, radar } from "../charts.js";

const CMC_LABELS = {
  usp: "USP", dsp: "DSP", analytical: "Analytical", formulation: "Formulation",
  process: "Process", scaleup: "Scale-up", techtransfer: "Tech transfer",
  gmp: "GMP", commercial: "Commercial", peptide: "Peptide", adc: "ADC", regcmc: "Reg CMC",
};

export function renderCompany(root, route) {
  const data = getData();
  const company = getCompany(route.params.id) || data.companies[0];
  getUI().selectedCompanyId = company.id;
  const tab = route.query.tab || "profile";
  const people = data.candidates.filter((c) => c.companyId === company.id);
  const evidence = data.evidence.filter((e) => e.companyId === company.id);
  const editable = canEdit();

  const tabs = [
    ["profile", "Company Profile"], ["pipeline", "Pipeline"], ["cmc", "CMC Capabilities"],
    ["manufacturing", "Manufacturing"], ["organization", "Organization"], ["talent", "Talent Map"],
    ["signals", "Strategic Signals"], ["evidence", "Evidence"],
  ];

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">COMPANY INTELLIGENCE · ${esc(company.id)}</span>
        <h1>${esc(company.name)}</h1>
        <p class="page-sub">${esc(company.nameEn || "")} · ${esc(company.hq)} · ${esc(company.region)} · ${esc(company.stage)}</p>
      </div>
      <div class="page-actions">
        ${safeHttpUrl(company.website) ? `<a class="btn" href="${esc(safeHttpUrl(company.website))}" target="_blank" rel="noopener noreferrer">访问官网 ↗</a>` : ""}
        <button class="btn" data-edit-company ${editable ? "" : "disabled"}>编辑公司</button>
        <a class="btn primary" href="${routeHref("talent", "", { company: company.id })}">查看关联候选人</a>
      </div>
    </div>

    <div class="company-hero" style="margin-bottom:12px">
      <div>
        <div class="hero-badges">${typeBadge(company.primaryType)}${dataBadge(company.dataClass)}${company.platforms?.antibody ? badge("ANTIBODY", "teal") : ""}${company.platforms?.peptide ? badge("PEPTIDE", "amber") : ""}${company.platforms?.adc ? badge("ADC", "orange") : ""}${company.platforms?.pdc ? badge("PDC", "violet") : ""}${company.synthetic ? badge("DEMO ONLY", "violet") : ""}</div>
        <p class="card-copy" style="margin-top:10px;max-width:760px">${esc(company.summary)}</p>
        <div class="tag-row" style="margin-top:9px">${(company.products || []).map((p) => `<span class="tag">${esc(p)}</span>`).join("")}</div>
      </div>
      <div class="hero-metrics">
        <div><strong>${people.length}</strong><span>Candidates</span></div>
        <div><strong>${company.signals?.length || 0}</strong><span>Signals</span></div>
        <div><strong>${evidence.length}</strong><span>Evidence</span></div>
      </div>
    </div>

    <div class="tabs" style="margin-bottom:12px">${tabs.map(([key, label]) => `<button class="tab ${tab === key ? "active" : ""}" data-company-tab="${key}">${label}</button>`).join("")}</div>
    <div id="companyTab"></div>
  `;

  const container = root.querySelector("#companyTab");
  if (tab === "profile") container.innerHTML = profileTab(company);
  if (tab === "pipeline") container.innerHTML = pipelineTab(company);
  if (tab === "cmc") container.innerHTML = cmcTab(company, evidence);
  if (tab === "manufacturing") container.innerHTML = manufacturingTab(company);
  if (tab === "organization") container.innerHTML = orgTab(company, people);
  if (tab === "talent") container.innerHTML = talentTab(people);
  if (tab === "signals") container.innerHTML = signalsTab(company);
  if (tab === "evidence") container.innerHTML = evidenceTab(evidence);

  root.querySelectorAll("[data-company-tab]").forEach((btn) => btn.addEventListener("click", () => {
    navigate(`company-intelligence/${company.id}?tab=${btn.dataset.companyTab}`);
  }));

  if (tab === "signals") {
    root.querySelector("[data-add-signal]")?.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法新增信号", "red");
      openModal({
        title: "新增战略信号",
        body: `<div class="form-grid">
          <label class="field"><span>标题 *</span><input class="input" id="sigTitle" placeholder="例如：新建商业化基地"></label>
          <label class="field"><span>日期</span><input class="input" id="sigDate" value="2026-12"></label>
          <label class="field"><span>类型</span><input class="input" id="sigType" value="能力信号"></label>
          <label class="field"><span>分类</span><select class="select" id="sigClass"><option value="fact">Fact</option><option value="signal">Signal</option><option value="inference" selected>Inference</option><option value="prediction">Prediction</option></select></label>
          <label class="field"><span>置信度 0–1</span><input class="input" id="sigConf" type="number" min="0" max="1" step="0.05" value="0.5"></label>
          <label class="field" style="grid-column:1/-1"><span>详情 / 依据</span><textarea class="textarea" id="sigDetail" placeholder="预测必须写依据、截止日期与验证状态"></textarea></label>
        </div>`,
        actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="createSignal">保存信号</button>`,
        onMount(modal) {
          modal.querySelector("#createSignal").addEventListener("click", () => {
            const title = modal.querySelector("#sigTitle").value.trim();
            if (!title) return toast("标题必填", "red");
            update((draft) => {
              const co = draft.companies.find((c) => c.id === company.id);
              co.signals = co.signals || [];
              co.signals.push({
                id: `sig_${Date.now()}`, date: modal.querySelector("#sigDate").value,
                type: modal.querySelector("#sigType").value, title,
                classification: modal.querySelector("#sigClass").value,
                confidence: Number(modal.querySelector("#sigConf").value || 0.5),
                verification: "pending", detail: modal.querySelector("#sigDetail").value || "用户录入，待补依据。",
              });
              audit("company.signal.add", "company", company.id, `新增信号 ${title}`);
            });
            closeModal();
            toast("战略信号已保存");
          });
        },
      });
    });
  }

  root.querySelector("[data-edit-company]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    openModal({
      title: "编辑公司研究卡",
      wide: true,
      body: `<div class="form-grid">
        <label class="field"><span>公司名称</span><input class="input" id="coName" value="${esc(company.name)}"></label>
        <label class="field"><span>英文名</span><input class="input" id="coEn" value="${esc(company.nameEn || "")}"></label>
        <label class="field"><span>总部</span><input class="input" id="coHq" value="${esc(company.hq)}"></label>
        <label class="field"><span>地区</span><input class="input" id="coRegion" value="${esc(company.region)}"></label>
        <label class="field"><span>阶段</span><input class="input" id="coStage" value="${esc(company.stage)}"></label>
        <label class="field"><span>公司类别</span><select class="select" id="coType">${[["antibody","Antibody / Biologics"],["multi","Multi-platform"],["adc","ADC / XDC"],["cdmo","CDMO / Peptide"],["global","Global Pharma"]].map(([v,l]) => `<option value="${v}" ${company.primaryType === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span>验证状态</span><select class="select" id="coVerification">${["unverified", "partial", "verified", "user_entered", "synthetic"].map((v) => `<option ${company.verification === v ? "selected" : ""}>${v}</option>`).join("")}</select></label>
        <label class="field" style="grid-column:1/-1"><span>摘要</span><textarea class="textarea" id="coSummary">${esc(company.summary)}</textarea></label>
      </div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="saveCompany">保存</button>`,
      onMount(modal) {
        modal.querySelector("#saveCompany").addEventListener("click", () => {
          update((draft) => {
            const co = draft.companies.find((c) => c.id === company.id);
            co.name = modal.querySelector("#coName").value;
            co.nameEn = modal.querySelector("#coEn").value;
            co.hq = modal.querySelector("#coHq").value;
            co.region = modal.querySelector("#coRegion").value;
            co.stage = modal.querySelector("#coStage").value;
            const nextType = modal.querySelector("#coType").value;
            co.primaryType = nextType;
            co.types = [nextType];
            co.verification = modal.querySelector("#coVerification").value;
            co.summary = modal.querySelector("#coSummary").value;
            for (const candidate of draft.candidates) {
              if (candidate.companyId === co.id) candidate.company = co.name;
            }
            audit("company.update", "company", co.id, `编辑公司 ${co.name}`);
          });
          closeModal();
          toast("公司研究卡已保存");
        });
      },
    });
  });
}

function profileTab(company) {
  const checklist = [
    ["公司发展历史", company.founded ? "partial" : "unknown", "Founded / 公开资料"],
    ["融资与资本情况", "unknown", "未接入融资数据库"],
    ["产品管线", (company.products || []).length ? "partial" : "unknown", "公司公开管线"],
    ["抗体技术平台", company.platforms?.antibody ? "partial" : "unknown", "平台存在，个人深度待验证"],
    ["多肽技术平台", company.platforms?.peptide ? "partial" : "unknown", "平台存在，个人深度待验证"],
    ["ADC / PDC 项目", (company.platforms?.adc || company.platforms?.pdc) ? "partial" : "unknown", "平台存在，项目归属待核实"],
    ["临床阶段", company.stage ? "partial" : "unknown", "公司阶段"],
    ["商业化产品", company.stage === "Commercialization" ? "partial" : "unknown", "阶段推断"],
    ["CMC 组织结构", company.orgHead ? "partial" : "unknown", "汇报线待核实"],
    ["生产基地", (company.sites || []).length ? "partial" : "unknown", "公开站点"],
    ["CDMO 合作", company.cdmo ? "partial" : "unknown", "公开/推断"],
    ["工艺开发能力", "inference", "分析师评分"],
    ["质量体系", "unknown", "未做审计/检查证据"],
    ["技术转移", (company.orgFunctions || []).includes("技术转移") ? "partial" : "unknown", "组织职能标签"],
    ["人才流动", (company.signals || []).some((s) => s.type.includes("任命") || s.type.includes("组织")) ? "signal" : "unknown", "公开任命/组织信号"],
    ["组织扩张与调整", (company.signals || []).some((s) => s.type.includes("扩张") || s.type.includes("组织")) ? "signal" : "unknown", "战略信号"],
  ];
  const tone = { partial: "amber", unknown: "gray", inference: "violet", signal: "teal" };
  const label = { partial: "PARTIAL", unknown: "UNKNOWN", inference: "INFERENCE", signal: "SIGNAL" };
  return `<div class="grid grid-2-1">
    ${panel("Company facts & hypotheses", `<div class="split-line"><span>Legal / brand</span><strong>${esc(company.name)} ${esc(company.nameEn || "")}</strong></div>
      <div class="split-line"><span>Headquarters</span><strong>${esc(company.hq)}</strong></div>
      <div class="split-line"><span>Region</span><strong>${esc(company.region)}</strong></div>
      <div class="split-line"><span>Founded</span><strong>${company.founded || "待核实"}</strong></div>
      <div class="split-line"><span>Stage</span><strong>${esc(company.stage)}</strong></div>
      <div class="split-line"><span>Website</span><strong>${company.website ? `<a href="${esc(company.website)}" target="_blank" rel="noreferrer">${esc(company.website)}</a>` : "待核实"}</strong></div>
      <div class="split-line"><span>CMC org head</span><strong>${esc(company.orgHead)}</strong></div>
      <div class="split-line"><span>CDMO model</span><strong>${esc(company.cdmo)}</strong></div>
      <div class="notice" style="margin-top:12px"><strong>Evidence boundary</strong><br>公司层面公开信息不能自动推断员工个人能力。所有 Talent supply 分数必须用组织图、候选人和证据验证。</div>`, { kicker: "FACT / HYPOTHESIS" })}
    ${panel("Platforms", `<div class="stack">${[["antibody", "Antibody", "teal"], ["peptide", "Peptide", "amber"], ["adc", "ADC", "orange"], ["pdc", "PDC", "violet"]].map(([key, label, tone]) => `<div class="split-line"><span>${label}</span><strong>${company.platforms?.[key] ? badge("YES", tone) : badge("NO", "gray")}</strong></div>`).join("")}</div><div class="divider"></div><div class="card-kicker" style="margin-bottom:6px">TALENT SUPPLY (ANALYST ESTIMATE)</div>${barList([["antibody", "Antibody"], ["peptide", "Peptide"], ["commercial", "Commercial"], ["global", "Global"], ["executive", "Executive"], ["mobility", "Mobility"]].map(([k, l]) => ({ label: l, value: company.talentSupply[k], color: k === "peptide" ? "amber" : "teal" })), { max: 100 })}`, { kicker: "PLATFORM / SUPPLY" })}
  </div>
  <div class="panel" style="margin-top:12px">
    <div class="panel-head"><div><span class="eyebrow">RESEARCH CHECKLIST</span><h3>公司研究覆盖度</h3></div><span class="small dim">明确区分已研究 / 待核实 / 未接入</span></div>
    <div class="table-wrap"><table class="data"><thead><tr><th>Research item</th><th>Status</th><th>Basis / gap</th></tr></thead><tbody>${checklist.map(([item, st, basis]) => `<tr><td>${esc(item)}</td><td>${badge(label[st], tone[st])}</td><td class="small dim">${esc(basis)}</td></tr>`).join("")}</tbody></table></div>
    <div class="panel-note">这不是“已完成”清单；它公开显示哪些维度仍是假设、哪些尚未接入数据源。</div>
  </div>`;
}

function pipelineTab(company) {
  return `<div class="grid grid-2">
    ${panel("Product & pipeline hypotheses", `<div class="list">${(company.products || []).map((p, i) => `<div class="list-row"><span class="dot tone-${i % 2 ? "teal" : "amber"}"></span><div class="list-main"><strong>${esc(p)}</strong><p>阶段、适应症、CMC 归属待核实；不能据此推断个人经验。</p></div><span class="list-side">${badge("待核实", "orange")}</span></div>`).join("")}</div>`, { kicker: "PIPELINE" })}
    ${panel("Platform read-through", `<div class="stack">${[["Antibody platform", company.platforms?.antibody], ["Peptide platform", company.platforms?.peptide], ["ADC / XDC", company.platforms?.adc], ["PDC", company.platforms?.pdc]].map(([label, yes]) => `<div class="split-line"><span>${label}</span><strong>${yes ? badge("PRESENT", "teal") : badge("NOT EVIDENCED", "gray")}</strong></div>`).join("")}</div><div class="notice warn" style="margin-top:12px">平台存在 ≠ 个人经验。需要候选人项目、批次、职责与第三方证据。</div>`, { kicker: "READ-THROUGH" })}
  </div>`;
}

function cmcTab(company, evidence) {
  const scores = company.cmcScores || {};
  const labels = Object.keys(CMC_LABELS);
  const source = evidence[0];
  const supplyRows = [["antibody", "Antibody"], ["peptide", "Peptide"], ["commercial", "Commercial"], ["global", "Global"], ["executive", "Executive"], ["mobility", "Mobility"]];
  return `<div class="grid grid-2-1">
    ${panel("CMC capability matrix", barList(labels.map((k) => ({ label: CMC_LABELS[k], value: scores[k] || 0, color: k === "peptide" ? "amber" : k === "adc" ? "orange" : "teal" })), { max: 5, valueSuffix: "/5" }), { kicker: "ANALYST ESTIMATE · NOT VERIFIED" })}
    ${panel("Talent supply", `<div class="radar-wrap">${radar(["antibody", "peptide", "commercial", "global", "executive", "mobility"].map((k) => company.talentSupply[k]), ["Antibody", "Peptide", "Commercial", "Global", "Executive", "Mobility"], { size: 240 })}</div><div class="notice" style="margin-top:8px">分数是“该公司可能提供的人才供给”假设，不是公司能力评分。</div>`, { kicker: "SUPPLY RADAR" })}
  </div>
  <div class="grid grid-2" style="margin-top:12px">
    ${panel("Organization functions", `<div class="tag-row">${(company.orgFunctions || []).map((f) => `<span class="tag">${esc(f)}</span>`).join("") || `<span class="small dim">待核实</span>`}</div>`, { kicker: "FUNCTIONS" })}
    ${panel("CMC org head", `<div class="context-person"><span class="avatar large">${esc(company.orgHead.slice(0, 2))}</span><div><h3>${esc(company.orgHead)}</h3><p>公开来源 / 待核实</p></div></div><div class="notice warn" style="margin-top:10px">头衔 ≠ Scope。需要核实汇报线、预算、团队与决策权。</div>`, { kicker: "LEADERSHIP" })}
  </div>
  <div class="panel" style="margin-top:12px">
    <div class="panel-head"><div><span class="eyebrow">SUPPLY SCORE · EVIDENCE ANCHOR</span><h3>每项评分的证据与置信度</h3></div><span class="small dim">不是公司能力评分</span></div>
    <div class="table-wrap"><table class="data"><thead><tr><th>Dimension</th><th>Score</th><th>Confidence</th><th>Evidence</th><th>Note</th></tr></thead><tbody>${supplyRows.map(([key, label]) => `<tr><td><strong>${label}</strong></td><td class="num">${company.talentSupply[key]}/100</td><td>${confidence(company.synthetic ? 0.99 : 0.45, false)}</td><td>${source ? `<a class="badge tone-gray" href="${routeHref("evidence", "", { evidence: source.id })}">${esc(source.id)}</a>` : "—"}</td><td class="small dim">分析师假设，需组织图/候选人验证</td></tr>`).join("")}</tbody></table></div>
    <div class="panel-note">公司拥有某项平台，不代表员工个人具备该能力。正式项目应逐项挂证据、置信度与验证状态。</div>
  </div>`;
}

function manufacturingTab(company) {
  return `<div class="grid grid-2">
    ${panel("Manufacturing footprint", `<div class="list">${(company.sites || []).map((s) => `<div class="list-row"><span class="dot tone-teal"></span><div class="list-main"><strong>${esc(s)}</strong><p>产能、剂型、GMP 状态待核实。</p></div><span class="list-side">site</span></div>`).join("") || `<p class="small dim">待核实</p>`}</div>`, { kicker: "SITES" })}
    ${panel("CDMO / outsourcing model", `<div class="callout">${esc(company.cdmo)}</div><div class="divider"></div><div class="split-line"><span>Commercial manufacturing</span><strong>${company.stage === "Commercialization" ? badge("YES / 待核实", "teal") : badge("NO / 待核实", "gray")}</strong></div><div class="split-line"><span>Tech transfer</span><strong>${company.orgFunctions?.includes("技术转移") ? badge("EVIDENCED", "teal") : badge("待核实", "orange")}</strong></div><div class="split-line"><span>Global supply</span><strong>${["中国/全球", "美国", "欧洲"].includes(company.region) ? badge("POSSIBLE", "amber") : badge("UNKNOWN", "gray")}</strong></div>`, { kicker: "OUTSOURCING" })}
  </div>`;
}

function orgTab(company, people) {
  return `<div class="grid grid-2-1">
    ${panel("Organization map (hypothesis)", `<div class="org-chart">
      <div class="org-node top">${esc(company.name)}<span>CEO / Board</span></div>
      <div class="org-line"></div>
      <div class="org-node head">${esc(company.orgHead)}<span>CMC / Technical Operations</span></div>
      <div class="org-line"></div>
      <div class="org-functions">${(company.orgFunctions || []).map((f) => `<div class="org-fn">${esc(f)}</div>`).join("")}</div>
    </div><div class="panel-note">公开信息推断；汇报线、预算、团队与决策权需首次接触前核验。</div>`, { kicker: "ORG MAP" })}
    ${panel("Linked talent", `${people.length ? people.map((p) => `<a class="context-person-row" href="${routeHref("candidate", p.id)}"><span>${esc(p.name)}<small>${esc(p.title)}</small></span><span>${badge(p.dataClass === "synthetic" ? "SYN" : "PUB", p.dataClass === "synthetic" ? "violet" : "amber")}</span></a>`).join("") : `<p class="small dim">没有关联候选人。</p>`}`, { kicker: "TALENT MAP" })}
  </div>`;
}

function talentTab(people) {
  if (!people.length) return emptyState("没有关联候选人", "从 Talent Discovery 添加，或先做组织图。");
  return `<div class="panel"><div class="table-wrap"><table class="data"><thead><tr><th>Candidate</th><th>Title</th><th>Pool</th><th>Stage</th><th>Data</th></tr></thead><tbody>${people.map((p) => `<tr onclick="location.hash='#/candidate/${p.id}'"><td><strong>${esc(p.name)}</strong></td><td>${esc(p.title)}</td><td>${badge(p.pool, p.pool === "A" ? "green" : p.pool === "C" ? "orange" : "teal")}</td><td>${badge(p.stage, "steel")}</td><td>${dataBadge(p.dataClass, true)}</td></tr>`).join("")}</tbody></table></div></div>`;
}

function signalsTab(company) {
  return `${sectionHead("Strategic signals", "FACT / SIGNAL / INFERENCE / PREDICTION", `<button class="btn small" data-add-signal>+ 新增信号</button>`)}
    <div class="panel"><div class="panel-body"><div class="timeline">${(company.signals || []).map((s) => `<div class="timeline-item"><div class="timeline-date">${esc(s.date)}</div><div class="timeline-marker"></div><div class="timeline-content"><div class="row" style="gap:5px">${classificationBadge(s.classification)}<span class="badge tone-gray">${esc(s.type)}</span>${confidence(s.confidence)}</div><strong style="margin-top:5px">${esc(s.title)}</strong><span>${esc(s.detail)}</span><div class="small dim" style="margin-top:4px">验证状态：${esc(s.verification)} · 数据截止：2026-12</div></div></div>`).join("")}</div></div><div class="panel-note">预测必须展示依据、数据截止日期、置信度与验证状态；不要把预测写成事实。</div></div>`;
}

function evidenceTab(evidence) {
  if (!evidence.length) return emptyState("没有公司证据", "在 Evidence Center 新增来源。");
  return `<div class="panel"><div class="table-wrap"><table class="data"><thead><tr><th>ID</th><th>来源</th><th>原文摘录</th><th>状态</th><th>置信度</th><th>源网页</th></tr></thead><tbody>${evidence.map((e) => `<tr onclick="location.hash='#/evidence?evidence=${e.id}'"><td class="code">${esc(e.id)}</td><td>${esc(e.source)}</td><td><div class="evidence-text">${esc(e.originalText)}</div></td><td>${badge(e.status, e.status === "synthetic" ? "violet" : "amber")}</td><td>${confidence(e.confidence)}</td><td>${e.url ? `<a class="link-chip" href="${esc(e.url)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()">打开源网页 ↗</a>` : "—"}</td></tr>`).join("")}</tbody></table></div></div>`;
}
