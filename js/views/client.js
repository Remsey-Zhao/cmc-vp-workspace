import { getData, update, audit, canEdit, role } from "../store.js";
import { routeHref } from "../router.js";
import { esc, sectionHead, panel, badge, dataBadge, progress, toast, emptyState } from "../ui.js";
import { barList } from "../charts.js";

export function renderClient(root) {
  const data = getData();
  const client = data.client;
  const caps = data.capabilities;
  const editable = canEdit();
  const gaps = caps.map((c) => ({ ...c, gap: c.target - c.current })).filter((c) => c.gap > 0);
  const critical = gaps.filter((c) => c.current <= 2 && c.target >= 4);
  const avgCurrent = caps.reduce((a, c) => a + c.current, 0) / caps.length;
  const avgTarget = caps.reduce((a, c) => a + c.target, 0) / caps.length;
  const painPoints = client.pains || [
    { id: "pain_1", title: "临床后期 CMC 体系准备不足", severity: "high", detail: "BLA 准备期缺少 DS/DP/MSAT 一体化负责人。" },
    { id: "pain_2", title: "多肽平台能力未成形", severity: "high", detail: "多肽项目依赖 CDMO，内部缺少工艺与杂质谱 Owner。" },
    { id: "pain_3", title: "全球申报与 PAI 经验缺口", severity: "medium", detail: "Reg CMC 团队仅 3 人，缺乏 FDA/EMA 实战。" },
    { id: "pain_4", title: "CDMO 治理与成本", severity: "medium", detail: "3 家 CDMO，缺少统一技术治理与成本对标。" },
  ];
  const stageOptions = ["Preclinical / IND", "Phase I", "Phase II", "Phase III", "Regulatory Submission", "Commercialization", "Multiple Stages"];
  if (!stageOptions.includes(client.stage)) stageOptions.unshift(client.stage);
  const painCategories = [
    ["technical", "当前最严重的 CMC 技术问题"],
    ["capacity", "生产能力不足"],
    ["process", "工艺开发瓶颈"],
    ["tech_transfer", "技术转移问题"],
    ["quality", "质量体系问题"],
    ["late_stage", "临床后期准备不足"],
    ["commercial", "商业化准备不足"],
    ["peptide", "多肽平台建设需求"],
    ["global_reg", "全球监管能力不足"],
    ["organization", "组织管理问题"],
  ];
  const painChecklist = client.painChecklist || { technical: "high", peptide: "high", global_reg: "high", organization: "medium" };

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">START FROM THE BUSINESS PROBLEM</span>
        <h1>Client Diagnosis</h1>
        <p class="page-sub">先诊断客户 CMC 组织与业务瓶颈，再定义岗位。所有字段可编辑；演示客户画像不是真实客户数据。</p>
      </div>
      <div class="page-actions">
        ${dataBadge("demo_assumption")}
        <a class="btn" href="${routeHref("position")}">下一步：Position Intelligence</a>
      </div>
    </div>

    <div class="grid grid-2-1">
      ${panel("Client profile", `<div class="form-grid">
        <label class="field"><span>客户名称</span><input class="input" data-client="name" value="${esc(client.name)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>公司类型</span><input class="input" data-client="type" value="${esc(client.type)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>发展阶段</span>
          <select class="select" data-client="stage" ${editable ? "" : "disabled"}>${stageOptions.map((s) => `<option ${client.stage === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        </label>
        <label class="field"><span>地区</span><input class="input" data-client="region" value="${esc(client.region)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>融资阶段</span><input class="input" data-client="financing" value="${esc(client.financing)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>CMC 团队规模</span><input class="input" data-client="cmcTeam" type="number" value="${esc(client.cmcTeam)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>抗体产品数</span><input class="input" data-client="antibodyProducts" type="number" value="${esc(client.antibodyProducts)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>多肽产品数</span><input class="input" data-client="peptideProducts" type="number" value="${esc(client.peptideProducts)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>当前 CMC 负责人</span><input class="input" data-client="cmcHead" value="${esc(client.cmcHead)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>CDMO 合作</span><input class="input" data-client="cdmo" value="${esc(client.cdmo)}" ${editable ? "" : "disabled"}></label>
        <label class="field" style="grid-column:1/-1"><span>管线情况</span><input class="input" data-client="pipeline" value="${esc(client.pipeline)}" ${editable ? "" : "disabled"}></label>
        <label class="field" style="grid-column:1/-1"><span>研发和生产基地</span><input class="input" data-client="sites" value="${esc(client.sites)}" ${editable ? "" : "disabled"}></label>
      </div>
      <div class="row" style="margin-top:12px"><span class="badge tone-gray">演示客户画像</span><span class="small dim">修改仅保存在本地浏览器，不会写入生产数据库。</span></div>
      <div class="form-actions"><button class="btn primary" data-save-client ${editable ? "" : "disabled"}>保存客户画像</button></div>`, { kicker: "CLIENT PROFILE", actions: dataBadge("user_entered") })}
      ${panel("Organization gap analysis", `
        <div class="stat-strip" style="margin-bottom:12px">
          <div><strong>${avgCurrent.toFixed(1)}</strong><span>Current</span></div>
          <div><strong>${avgTarget.toFixed(1)}</strong><span>Target</span></div>
          <div><strong class="tone-red">${gaps.length}</strong><span>Gaps</span></div>
          <div><strong class="tone-amber">${critical.length}</strong><span>Critical</span></div>
        </div>
        <div class="stack">${gaps.slice(0, 8).map((c) => `<div><div class="spread" style="margin-bottom:4px"><span class="small muted">${esc(c.label)}</span><span class="code">${c.current} → ${c.target}</span></div>${progress((c.current / 5) * 100, c.gap >= 2 ? "red" : "amber")}</div>`).join("")}</div>
        <div class="notice warn" style="margin-top:12px"><strong>${critical.length} 个关键能力缺口</strong><br>${critical.map((c) => esc(c.label)).join(" · ") || "暂无"}</div>
      `, { kicker: "CURRENT VS TARGET", actions: badge(`${gaps.length} gaps`, "red") })}
    </div>

    ${sectionHead("CMC capability matrix", "14 FUNCTIONS · EDITABLE", `<span class="small dim">${editable ? "可直接编辑，保存后写入本地数据层" : "只读角色：无法编辑"}</span>`)}
    <div class="panel">
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>Function</th><th>Current</th><th>Target</th><th>Owner</th><th>Size</th><th>Bottleneck</th><th>VP owns</th><th>Build</th><th>24m</th></tr></thead>
          <tbody>${caps.map((c) => `<tr>
            <td><strong>${esc(c.label)}</strong><div class="small dim">${esc(c.group)}</div></td>
            <td><select class="select" data-cap="${c.key}" data-cap-field="current" ${editable ? "" : "disabled"}>${[1,2,3,4,5].map((n) => `<option ${c.current === n ? "selected" : ""}>${n}</option>`).join("")}</select></td>
            <td><select class="select" data-cap="${c.key}" data-cap-field="target" ${editable ? "" : "disabled"}>${[1,2,3,4,5].map((n) => `<option ${c.target === n ? "selected" : ""}>${n}</option>`).join("")}</select></td>
            <td><input class="input" data-cap="${c.key}" data-cap-field="owner" value="${esc(c.owner)}" ${editable ? "" : "disabled"}></td>
            <td><input class="input" type="number" data-cap="${c.key}" data-cap-field="size" value="${c.size}" style="width:62px" ${editable ? "" : "disabled"}></td>
            <td><input class="input" data-cap="${c.key}" data-cap-field="bottleneck" value="${esc(c.bottleneck)}" ${editable ? "" : "disabled"}></td>
            <td><label class="check"><input type="checkbox" data-cap="${c.key}" data-cap-field="vpOwn" ${c.vpOwn ? "checked" : ""} ${editable ? "" : "disabled"}> yes</label></td>
            <td><label class="check"><input type="checkbox" data-cap="${c.key}" data-cap-field="build" ${c.build ? "checked" : ""} ${editable ? "" : "disabled"}> yes</label></td>
            <td><span class="badge tone-${c.need24 === "新建" ? "orange" : c.need24 === "提升" ? "amber" : "gray"}">${esc(c.need24)}</span></td>
          </tr>`).join("")}</tbody>
        </table>
      </div>
      <div class="panel-note">能力成熟度 1–5 为演示假设；正式项目需用组织图、访谈与证据校准。公司拥有某项技术，不代表员工个人具备该能力。</div>
    </div>

    <div class="panel" style="margin-top:12px">
      <div class="panel-head"><div><span class="eyebrow">PAIN DIAGNOSIS · 10 CATEGORIES</span><h3>客户痛点记录</h3></div><span class="small dim">勾选并设置严重度；保存后进入诊断摘要</span></div>
      <div class="panel-body"><div class="grid grid-2">${painCategories.map(([key, label]) => `<div class="split-line"><label class="check" style="flex:1"><input type="checkbox" data-pain="${key}" ${painChecklist[key] ? "checked" : ""} ${editable ? "" : "disabled"}> ${esc(label)}</label><select class="select" data-pain-sev="${key}" style="width:96px" ${editable ? "" : "disabled"}>${["high", "medium", "low"].map((s) => `<option ${painChecklist[key] === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>`).join("")}</div></div>
      <div class="panel-note">这是结构化 intake 记录，不是已核实事实。严重度由客户/顾问判断。</div>
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Client pain points", `<div class="list">${painPoints.map((p) => `<div class="list-row"><span class="dot tone-${p.severity === "high" ? "red" : p.severity === "medium" ? "amber" : "gray"}"></span><div class="list-main"><strong>${esc(p.title)}</strong><p>${esc(p.detail)}</p></div><span class="list-side">${badge(p.severity, p.severity === "high" ? "red" : "amber")}</span></div>`).join("")}</div>
        <div class="form-actions"><button class="btn small" data-add-pain ${editable ? "" : "disabled"}>+ 记录痛点</button></div>`, { kicker: "PAIN POINTS" })}
      ${panel("Diagnosis summary", `
        <div class="callout"><strong>如果只能解决三个问题：</strong><br>① 找到能对 BLA-ready 抗体 CMC 全链条负责的人；② 判断多肽是硬门槛还是加分项；③ 补上 Reg CMC / PAI 与 CDMO 治理。</div>
        <div class="hr"></div>
        <div class="split-line"><span>组织缺口</span><strong>${gaps.length} 项，${critical.length} 项关键</strong></div>
        <div class="split-line"><span>CMC 团队</span><strong>${client.cmcTeam} 人</strong></div>
        <div class="split-line"><span>当前负责人</span><strong>${esc(client.cmcHead)}</strong></div>
        <div class="split-line"><span>CDMO</span><strong>${esc(client.cdmo)}</strong></div>
        <div class="split-line"><span>下一步</span><strong>确认岗位画像与多肽权重</strong></div>
      `, { kicker: "SO WHAT", actions: `<a class="btn small" href="${routeHref("position")}">Define position</a>` })}
    </div>
  `;

  root.querySelector("[data-save-client]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    update((draft) => {
      draft.client = draft.client || {};
      root.querySelectorAll("[data-client]").forEach((el) => {
        const key = el.dataset.client;
        draft.client[key] = el.type === "number" ? Number(el.value) : el.value;
      });
      root.querySelectorAll("[data-cap]").forEach((el) => {
        const cap = draft.capabilities.find((c) => c.key === el.dataset.cap);
        if (!cap) return;
        const field = el.dataset.capField;
        cap[field] = el.type === "checkbox" ? el.checked : el.type === "number" ? Number(el.value) : el.value;
        if (field === "current" || field === "target") cap[field] = Number(el.value);
      });
      const nextPain = {};
      root.querySelectorAll("[data-pain]").forEach((box) => {
        if (box.checked) nextPain[box.dataset.pain] = draft.client.painChecklist?.[box.dataset.pain] || "high";
        const sev = root.querySelector(`[data-pain-sev="${box.dataset.pain}"]`);
        if (box.checked && sev) nextPain[box.dataset.pain] = sev.value;
      });
      draft.client.painChecklist = nextPain;
      audit("client.update", "client", draft.client.id, "保存客户画像、能力矩阵与痛点诊断");
    });
    toast("客户画像与能力矩阵已保存");
  });

  root.querySelector("[data-add-pain]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法编辑", "red");
    const title = prompt("痛点标题");
    if (!title) return;
    update((draft) => {
      draft.client.pains = draft.client.pains || painPoints;
      draft.client.pains.push({ id: `pain_${Date.now()}`, title, severity: "medium", detail: "用户录入，待补充细节。" });
      audit("client.pain.add", "client", draft.client.id, `新增痛点：${title}`);
    });
    toast("已记录痛点");
  });
}
