import { getData, getUI, update, audit, canEdit, commit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, confidence, toast, openModal, closeModal, sectionHead, emptyState } from "../ui.js";

const CLASS_LABEL = {
  public_signal: ["PUBLIC SIGNAL", "teal"],
  analytical_inference: ["INFERENCE", "amber"],
  hypothesis: ["HYPOTHESIS", "violet"],
};

const CLASS_NOTE = {
  public_signal: "可观察的公开/客户输入信号，仍需原文复核",
  analytical_inference: "基于信号的分析推断，不是事实",
  hypothesis: "待验证假设，不能当作客户确认",
};

export function renderClientReverse(root, route) {
  const data = getData();
  const reverse = data.clientReverse;
  if (!reverse) {
    root.innerHTML = emptyState("客户反向情报数据缺失", "请重新生成 workspace data。");
    return;
  }
  const ui = getUI();
  const filter = route.query.type || "all";
  const editable = canEdit();
  const signals = reverse.signals.filter((s) => filter === "all" || s.classification === filter);
  const highUnknowns = reverse.unknowns.filter((u) => u.impact === "high" && u.status === "open");
  const openDecisions = reverse.decisions.filter((d) => d.status === "open");
  const linked = (ids = []) => ids
    .map((id) => data.clientHypotheses.items.find((h) => h.id === id))
    .filter(Boolean)
    .map((h) => `<a class="badge tone-amber" href="${routeHref("hypotheses", "", { focus: h.id })}">${esc(h.id)}</a>`)
    .join(" ");
  const counts = {
    all: reverse.signals.length,
    public_signal: reverse.signals.filter((s) => s.classification === "public_signal").length,
    analytical_inference: reverse.signals.filter((s) => s.classification === "analytical_inference").length,
    hypothesis: reverse.signals.filter((s) => s.classification === "hypothesis").length,
  };

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">CLIENT REVERSE INTELLIGENCE · EVIDENCE-FIRST</span>
        <h1>客户反向情报</h1>
        <p class="page-sub">从客户已暴露的约束反推真实需求。每条信号都要回答 “So what”，再进入假设与验证；未知项不当作负面结论。</p>
      </div>
      <div class="page-actions">
        ${dataBadge("demo_assumption")}
        <a class="btn primary" href="${routeHref("hypotheses")}">查看假设排序</a>
      </div>
    </div>

    <div class="reverse-method" aria-label="反向情报方法">
      <div><span>01</span><strong>可观察信号</strong><small>客户输入 / 公开信息</small></div>
      <i>→</i>
      <div><span>02</span><strong>So what</strong><small>对岗位的含义</small></div>
      <i>→</i>
      <div><span>03</span><strong>假设</strong><small>可被推翻的陈述</small></div>
      <i>→</i>
      <div><span>04</span><strong>验证动作</strong><small>谁、问什么、何时</small></div>
    </div>

    <div class="metric-grid" style="margin-bottom:12px">
      <div class="metric"><span class="metric-label">SIGNALS</span><strong class="metric-value tone-teal">${reverse.signals.length}</strong><span class="metric-sub">条可追溯信号</span></div>
      <div class="metric"><span class="metric-label">INFERENCES</span><strong class="metric-value tone-amber">${counts.analytical_inference}</strong><span class="metric-sub">分析推断</span></div>
      <div class="metric"><span class="metric-label">HYPOTHESES</span><strong class="metric-value tone-violet">${counts.hypothesis}</strong><span class="metric-sub">待验证假设</span></div>
      <div class="metric"><span class="metric-label">UNKNOWNS</span><strong class="metric-value tone-orange">${highUnknowns.length}</strong><span class="metric-sub">高影响未知</span></div>
      <div class="metric"><span class="metric-label">DECISIONS</span><strong class="metric-value tone-red">${openDecisions.length}</strong><span class="metric-sub">待客户拍板</span></div>
      <div class="metric"><span class="metric-label">EVIDENCE BOUNDARY</span><strong class="metric-value tone-gray" style="font-size:17px">DEMO</strong><span class="metric-sub">不是真实客户结论</span></div>
    </div>

    <div class="filter-bar">
      <span class="filter-label">SIGNAL TYPE</span>
      ${[["all", "全部"], ["public_signal", "公开信号"], ["analytical_inference", "分析推断"], ["hypothesis", "假设"]].map(([key, label]) => `<button class="chip ${filter === key ? "active" : ""}" data-cri-filter="${key}">${label}<em>${counts[key]}</em></button>`).join("")}
      <span class="filter-count" style="margin-left:auto">${reverse.boundary}</span>
      <button class="btn primary small" data-add-signal ${editable ? "" : "disabled"}>+ 新增观察</button>
    </div>

    <div class="grid grid-2-1">
      <div class="stack">
        ${sectionHead("Signal → So what", `${signals.length} OBSERVATIONS · CLICK TO TRACE`, `<span class="small dim">来源与置信度逐条保留</span>`)}
        <div class="reverse-chain">
          ${signals.map((s) => {
            const [label, tone] = CLASS_LABEL[s.classification] || ["UNKNOWN", "gray"];
            return `<article class="reverse-signal" data-signal-id="${esc(s.id)}">
              <div class="reverse-signal-head">
                <div class="tag-row">${badge(label, tone)}${confidence(s.confidence)}</div>
                <span class="code">${esc(s.id)} · ${esc(s.verification)}</span>
              </div>
              <h3>${esc(s.title)}</h3>
              <div class="chain-pair">
                <div><span class="chain-kicker">OBSERVATION</span><p>${esc(s.observation)}</p></div>
                <span class="chain-arrow">→</span>
                <div><span class="chain-kicker">SO WHAT</span><p>${esc(s.soWhat)}</p></div>
              </div>
              <div class="reverse-signal-foot">
                <span>${esc(s.source)}</span>
                <span class="tag-row">${linked(s.linkedHypotheses)}</span>
              </div>
            </article>`;
          }).join("") || emptyState("没有匹配信号", "切换筛选条件或新增一条观察。")}
        </div>
      </div>

      <div class="stack">
        ${panel("Unknowns to close", `
          <div class="list">
            ${highUnknowns.map((u) => `<div class="unknown-row" data-unknown="${esc(u.id)}">
              <div class="spread"><span class="card-kicker">${esc(u.id)} · ${esc(u.impact.toUpperCase())}</span>${badge(u.status, "orange")}</div>
              <strong>${esc(u.question)}</strong>
              <p>${esc(u.whyItMatters)}</p>
              <div class="unknown-test"><span>TEST</span>${esc(u.testMethod)}</div>
              <div class="row" style="margin-top:8px">
                <button class="btn small" data-promote-unknown="${esc(u.id)}" ${editable ? "" : "disabled"}>转为待验证假设</button>
                <a class="link-btn" href="${routeHref("position")}">看岗位影响</a>
              </div>
            </div>`).join("") || `<p class="small dim">没有高影响未知项。</p>`}
          </div>
          <div class="panel-note">“未知”不是“负面”。它只表示尚未获得证据，不能用于淘汰候选人。</div>
        `, { kicker: "WHAT WE DO NOT KNOW", actions: badge(`${reverse.unknowns.length} total`, "gray") })}

        ${panel("Decisions waiting on the client", `
          <div class="list">
            ${reverse.decisions.map((d) => `<div class="decision-row">
              <div class="spread"><strong>${esc(d.title)}</strong>${badge(d.status === "open" ? "OPEN" : d.status.toUpperCase(), d.status === "open" ? "amber" : "green")}</div>
              <p>${esc(d.decisionCriteria)}</p>
              <div class="tag-row" style="margin-top:6px">${d.options.map((o) => `<span class="tag">${esc(o)}</span>`).join("")}</div>
              <div class="split-line" style="margin-top:6px"><span>Owner / due</span><strong>${esc(d.owner)} · ${esc(d.due)}</strong></div>
              <div class="tag-row" style="margin-top:6px">${linked(d.linkedHypotheses)}</div>
            </div>`).join("")}
          </div>
        `, { kicker: "CLIENT DECISION LOG", actions: badge(`${openDecisions.length} open`, "red") })}

        ${panel("Known / inferred / unknown", `
          <div class="split-line"><span>Known inputs</span><strong>${reverse.signals.filter((s) => s.classification === "public_signal").length}</strong></div>
          <div class="split-line"><span>Analytical inferences</span><strong>${counts.analytical_inference}</strong></div>
          <div class="split-line"><span>Unverified hypotheses</span><strong>${counts.hypothesis}</strong></div>
          <div class="split-line"><span>Unknowns</span><strong>${reverse.unknowns.length}</strong></div>
          <div class="notice warn" style="margin-top:10px">${esc(reverse.framing)}</div>
        `, { kicker: "DATA DISCIPLINE" })}
      </div>
    </div>
  `;

  root.querySelectorAll("[data-cri-filter]").forEach((btn) => btn.addEventListener("click", () => {
    navigate(`client-reverse?type=${btn.dataset.criFilter}`);
  }));

  root.querySelectorAll("[data-promote-unknown]").forEach((btn) => btn.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增假设", "red");
    const unknown = reverse.unknowns.find((u) => u.id === btn.dataset.promoteUnknown);
    if (!unknown) return;
    const id = `hyp_${Date.now().toString(36)}`;
    update((draft) => {
      const u = draft.clientReverse.unknowns.find((x) => x.id === unknown.id);
      if (u) {
        u.status = "promoted";
        u.promotedHypothesisId = id;
      }
      draft.clientHypotheses.items.unshift({
        id,
        statement: u?.question || unknown.question,
        category: "待验证未知",
        impact: u?.impact === "high" ? 5 : 3,
        urgency: 3,
        testability: 3,
        confidence: 0.2,
        status: "open",
        evidenceFor: [`由客户反向情报 ${unknown.id} 转化；尚未验证。`],
        evidenceAgainst: [],
        unknown: u?.whyItMatters || unknown.whyItMatters,
        nextTest: u?.testMethod || unknown.testMethod,
        owner: "AC · Partner",
        linkedCapabilities: [],
        linkedSignals: [],
        dataClass: "hypothesis",
        updatedAt: new Date().toISOString().slice(0, 10),
        statusNote: "由未知项转为假设；需补充证据后才能排序上调。",
      });
      audit("clientReverse.promote", "clientHypothesis", id, `将未知项 ${unknown.id} 转为假设`);
    });
    getUI().selectedHypothesisId = id;
    commit();
    toast("已转为待验证假设");
    navigate(`hypotheses?focus=${id}`);
  }));

  root.querySelector("[data-add-signal]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增观察", "red");
    openModal({
      title: "新增客户观察",
      wide: true,
      body: `<div class="form-grid">
        <label class="field" style="grid-column:1/-1"><span>标题 *</span><input class="input" id="criTitle" placeholder="例如：客户新设 CMC 项目管理办公室"></label>
        <label class="field" style="grid-column:1/-1"><span>可观察信号 *</span><textarea class="textarea" id="criObservation" placeholder="只写看到/听到的内容，不写结论"></textarea></label>
        <label class="field" style="grid-column:1/-1"><span>So what（对岗位的含义）*</span><textarea class="textarea" id="criSoWhat" placeholder="这项信号如何改变画像、排序或验证动作？"></textarea></label>
        <label class="field"><span>分类</span><select class="select" id="criClass"><option value="public_signal">公开信号</option><option value="analytical_inference" selected>分析推断</option><option value="hypothesis">假设</option></select></label>
        <label class="field"><span>置信度 0–1</span><input class="input" id="criConf" type="number" min="0" max="1" step="0.05" value="0.5"></label>
        <label class="field" style="grid-column:1/-1"><span>来源</span><input class="input" id="criSource" placeholder="客户访谈 / 公告 / 招聘页面 / 演示假设"></label>
      </div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="saveCriSignal">保存观察</button>`,
      onMount(modal) {
        modal.querySelector("#saveCriSignal").addEventListener("click", () => {
          const title = modal.querySelector("#criTitle").value.trim();
          const observation = modal.querySelector("#criObservation").value.trim();
          if (!title || !observation) return toast("标题与可观察信号必填", "red");
          update((draft) => {
            draft.clientReverse.signals.unshift({
              id: `crs_${Date.now().toString(36)}`,
              title,
              observation,
              soWhat: modal.querySelector("#criSoWhat").value.trim() || "待补充对岗位的含义。",
              classification: modal.querySelector("#criClass").value,
              confidence: Number(modal.querySelector("#criConf").value || 0.5),
              verification: "user_entered",
              source: modal.querySelector("#criSource").value.trim() || "用户录入",
              linkedHypotheses: [],
            });
            audit("clientReverse.signal.add", "clientReverse", draft.clientReverse.id, `新增观察：${title}`);
          });
          closeModal();
          toast("客户观察已保存");
        });
      },
    });
  });
}
