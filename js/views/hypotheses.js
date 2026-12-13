import { getData, getUI, update, audit, canEdit, commit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, confidence, toast, openModal, closeModal, emptyState, progress } from "../ui.js";

const STATUS_META = {
  open: ["OPEN", "gray"],
  testing: ["TESTING", "amber"],
  validated: ["VALIDATED", "green"],
  rejected: ["REJECTED", "red"],
};

const WEIGHT_META = [
  ["impact", "影响", "Impact"],
  ["urgency", "紧迫", "Urgency"],
  ["testability", "可验证性", "Testability"],
  ["confidence", "证据置信", "Confidence"],
];

const PRESETS = {
  balanced: { impact: 35, urgency: 25, testability: 15, confidence: 25 },
  impact: { impact: 60, urgency: 25, testability: 5, confidence: 10 },
  evidence: { impact: 25, urgency: 15, testability: 20, confidence: 40 },
};

export function renderHypotheses(root, route) {
  const data = getData();
  const model = data.clientHypotheses;
  if (!model) {
    root.innerHTML = emptyState("假设数据缺失", "请重新生成 workspace data。");
    return;
  }
  const ui = getUI();
  const statusFilter = route.query.status || "all";
  const selectedId = route.query.focus || ui.selectedHypothesisId || model.items[0]?.id;
  const weights = { ...model.weights };
  const selected = model.items.find((h) => h.id === selectedId) || model.items[0];
  if (selected) ui.selectedHypothesisId = selected.id;
  const editable = canEdit();
  const counts = {
    all: model.items.length,
    open: model.items.filter((h) => h.status === "open").length,
    testing: model.items.filter((h) => h.status === "testing").length,
    validated: model.items.filter((h) => h.status === "validated").length,
    rejected: model.items.filter((h) => h.status === "rejected").length,
  };
  const avgConfidence = Math.round((model.items.reduce((sum, h) => sum + h.confidence, 0) / Math.max(model.items.length, 1)) * 100);

  function scoreOf(h) {
    const total = Object.values(weights).reduce((a, b) => a + Number(b), 0) || 1;
    const raw = (h.impact / 5) * 100 * weights.impact
      + (h.urgency / 5) * 100 * weights.urgency
      + (h.testability / 5) * 100 * weights.testability
      + h.confidence * 100 * weights.confidence;
    return Math.round((raw / total) * 10) / 10;
  }

  const filtered = model.items
    .filter((h) => statusFilter === "all" || h.status === statusFilter)
    .map((h) => ({ ...h, score: scoreOf(h) }))
    .sort((a, b) => b.score - a.score);
  const selectedScore = selected ? scoreOf(selected) : 0;
  const top = filtered.slice(0, 3);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">CLIENT HYPOTHESIS RANKING · DECISION ORDER</span>
        <h1>客户假设排序</h1>
        <p class="page-sub">不是猜客户想法，而是把最影响决策、最值得先验证的假设排到前面。权重可调；验证状态与证据逐条保留。</p>
      </div>
      <div class="page-actions">
        ${dataBadge("hypothesis")}
        <button class="btn primary" data-new-hypothesis ${editable ? "" : "disabled"}>+ 新增假设</button>
      </div>
    </div>

    <div class="metric-grid" style="margin-bottom:12px">
      <div class="metric"><span class="metric-label">HYPOTHESES</span><strong class="metric-value tone-teal">${model.items.length}</strong><span class="metric-sub">待管理假设</span></div>
      <div class="metric"><span class="metric-label">OPEN</span><strong class="metric-value tone-gray">${counts.open}</strong><span class="metric-sub">未验证</span></div>
      <div class="metric"><span class="metric-label">TESTING</span><strong class="metric-value tone-amber">${counts.testing}</strong><span class="metric-sub">验证中</span></div>
      <div class="metric"><span class="metric-label">VALIDATED</span><strong class="metric-value tone-green">${counts.validated}</strong><span class="metric-sub">已确认</span></div>
      <div class="metric"><span class="metric-label">REJECTED</span><strong class="metric-value tone-red">${counts.rejected}</strong><span class="metric-sub">已推翻</span></div>
      <div class="metric"><span class="metric-label">AVG CONFIDENCE</span><strong class="metric-value tone-violet">${avgConfidence}%</strong><span class="metric-sub">不是命中率</span></div>
    </div>

    <div class="filter-bar">
      <span class="filter-label">STATUS</span>
      ${[["all", "全部"], ["open", "Open"], ["testing", "Testing"], ["validated", "Validated"], ["rejected", "Rejected"]].map(([key, label]) => `<button class="chip ${statusFilter === key ? "active" : ""}" data-hyp-filter="${key}">${label}<em>${counts[key]}</em></button>`).join("")}
      <span class="filter-count" style="margin-left:auto">${esc(model.formula)}</span>
    </div>

    <div id="hypBody"></div>
  `;

  function draw() {
    const body = root.querySelector("#hypBody");
    if (!body) return;
    body.innerHTML = `
      <div class="grid grid-2-1">
        <div class="stack">
          ${panel("Priority ranking", `
            <div class="table-wrap">
              <table class="data hyp-table">
                <thead><tr><th>#</th><th>Hypothesis</th><th>Category</th><th>Confidence</th><th>Priority</th><th>Status</th><th>Next test</th></tr></thead>
                <tbody>
                  ${filtered.map((h, index) => `<tr data-hyp-row="${h.id}" class="click-row ${selected?.id === h.id ? "selected" : ""}">
                    <td class="num mono">${String(index + 1).padStart(2, "0")}</td>
                    <td><strong>${esc(h.statement)}</strong><div class="small dim">${esc(h.id)} · impact ${h.impact}/5 · urgency ${h.urgency}/5</div></td>
                    <td>${badge(h.category, "gray")}</td>
                    <td>${confidence(h.confidence)}</td>
                    <td><span class="hyp-score" data-hyp-score="${h.id}">${h.score.toFixed(1)}</span></td>
                    <td>${badge(...(STATUS_META[h.status] || STATUS_META.open))}</td>
                    <td class="small dim" style="max-width:220px">${esc(h.nextTest)}</td>
                  </tr>`).join("") || `<tr><td colspan="7" class="table-empty">没有匹配的假设。</td></tr>`}
                </tbody>
              </table>
            </div>
            <div class="panel-note">排序是“先验证什么”的建议，不是对假设真实性的投票；confidence 只是当前证据强度。</div>
          `, { kicker: "RANKED BY DECISION VALUE", actions: badge(`${filtered.length} shown`, "teal") })}

          <div class="grid grid-2">
            ${panel("Top 3 to test next", top.length ? `<div class="list">${top.map((h, i) => `<button class="hyp-top-row" data-hyp-row="${h.id}"><span class="hyp-rank">${i + 1}</span><span><strong>${esc(h.statement)}</strong><small>${esc(h.nextTest)}</small></span><span class="hyp-top-score">${h.score.toFixed(1)}</span></button>`).join("")}</div>` : `<p class="small dim">没有匹配项。</p>`, { kicker: "NEXT ACTION" })}
            ${panel("Score composition", `<div class="stack">${WEIGHT_META.map(([key, zh, en]) => `<div><div class="spread"><span class="small">${zh} · ${en}</span><strong class="code">${weights[key]}%</strong></div>${progress(weights[key], key === "confidence" ? "violet" : "teal")}</div>`).join("")}</div><div class="panel-note">调整右上方权重会重新计算全部行；建议保留默认值，除非客户决策场景发生变化。</div>`, { kicker: "TRANSPARENT FORMULA" })}
          </div>
        </div>

        <div class="stack">
          ${panel("Adjust ranking weights", `
            <div class="stack">
              ${WEIGHT_META.map(([key, zh, en]) => `<div class="weight-row"><span class="weight-label">${zh} · ${en}</span><input type="range" min="0" max="70" step="5" value="${weights[key]}" data-hweight="${key}"><span class="weight-value" data-hwv="${key}">${weights[key]}%</span></div>`).join("")}
            </div>
            <div class="divider"></div>
            <div class="spread"><span class="small muted">Total</span><strong class="score" id="hypWeightTotal">${Object.values(weights).reduce((a, b) => a + Number(b), 0)}%</strong></div>
            <div class="row" style="margin-top:9px;flex-wrap:wrap">
              <button class="btn small" data-hyp-preset="balanced">Balanced</button>
              <button class="btn small" data-hyp-preset="impact">Impact now</button>
              <button class="btn small" data-hyp-preset="evidence">Evidence gap</button>
            </div>
            <div class="form-actions"><button class="btn small" data-hyp-reset ${editable ? "" : "disabled"}>恢复默认</button></div>
            <div class="panel-note">权重按浏览器本地保存，不写入生产数据库。</div>
          `, { kicker: "SENSITIVITY" })}

          ${selected ? panel("Selected hypothesis", `
            <div class="spread"><span class="code">${esc(selected.id)} · ${esc(selected.category)}</span>${badge(...(STATUS_META[selected.status] || STATUS_META.open))}</div>
            <h2 class="hyp-statement">${esc(selected.statement)}</h2>
            <div class="hyp-score-line"><span>Priority</span><strong class="score">${selectedScore.toFixed(1)}</strong><span>Confidence</span><strong>${Math.round(selected.confidence * 100)}%</strong></div>
            <div class="split-line"><span>Impact / urgency / testability</span><strong>${selected.impact}/5 · ${selected.urgency}/5 · ${selected.testability}/5</strong></div>
            <div class="split-line"><span>Owner</span><strong>${esc(selected.owner)}</strong></div>
            <div class="split-line"><span>Updated</span><strong>${esc(selected.updatedAt)}</strong></div>

            <div class="hyp-evidence">
              <div><span class="chain-kicker">EVIDENCE FOR</span>${selected.evidenceFor?.length ? `<ul class="evidence-list">${selected.evidenceFor.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : `<p class="small dim">暂无。</p>`}</div>
              <div><span class="chain-kicker">EVIDENCE AGAINST</span>${selected.evidenceAgainst?.length ? `<ul class="evidence-list against">${selected.evidenceAgainst.map((e) => `<li>${esc(e)}</li>`).join("")}</ul>` : `<p class="small dim">尚未记录反证；这是风险。</p>`}</div>
            </div>

            <div class="unknown-test" style="margin-top:10px"><span>UNKNOWN</span>${esc(selected.unknown || "未记录")}</div>
            <div class="next-test-box"><span class="chain-kicker">NEXT TEST</span><p>${esc(selected.nextTest)}</p></div>

            <div class="tag-row" style="margin-top:9px">
              ${(selected.linkedSignals || []).map((id) => `<a class="badge tone-gray" href="${routeHref("clientReverse")}">${esc(id)}</a>`).join("")}
              ${(selected.linkedCapabilities || []).map((key) => {
                const cap = data.capabilities.find((c) => c.key === key);
                return `<span class="badge tone-teal">${esc(cap?.label || key)}</span>`;
              }).join("")}
            </div>

            <div class="divider"></div>
            <div class="card-kicker" style="margin-bottom:6px">CHANGE STATUS</div>
            <div class="row" style="flex-wrap:wrap">
              ${["testing", "validated", "rejected", "open"].map((status) => `<button class="btn small ${selected.status === status ? "primary" : ""}" data-hyp-status="${status}" ${editable ? "" : "disabled"}>${STATUS_META[status][0]}</button>`).join("")}
            </div>
            <div class="panel-note">标记 validated 只表示“当前证据支持”，不是永久事实；客户确认或新反证出现时应重新打开。</div>
          `, { kicker: "DETAIL", actions: `<a class="link-btn" href="${routeHref("clientReverse")}">返回反向情报</a>` }) : emptyState("没有选中假设", "从左侧选择一条。")}

          ${panel("Client decisions", `<div class="list">${data.clientReverse.decisions.map((d) => `<div class="decision-row compact"><div class="spread"><strong>${esc(d.title)}</strong>${badge(d.status === "open" ? "OPEN" : d.status, d.status === "open" ? "amber" : "green")}</div><p>${esc(d.owner)} · ${esc(d.due)}</p></div>`).join("")}</div>`, { kicker: "DECISION GATE" })}
        </div>
      </div>
    `;

    body.querySelectorAll("[data-hyp-row]").forEach((el) => el.addEventListener("click", () => {
      ui.selectedHypothesisId = el.dataset.hypRow;
      commit();
    }));

    body.querySelectorAll("[data-hweight]").forEach((input) => input.addEventListener("input", () => {
      const label = body.querySelector(`[data-hwv="${input.dataset.hweight}"]`);
      if (label) label.textContent = `${input.value}%`;
      const total = [...body.querySelectorAll("[data-hweight]")].reduce((sum, el) => sum + Number(el.value), 0);
      const totalEl = body.querySelector("#hypWeightTotal");
      if (totalEl) totalEl.textContent = `${total}%`;
    }));
    body.querySelectorAll("[data-hweight]").forEach((input) => input.addEventListener("change", () => {
      if (!canEdit()) {
        toast("只读角色无法修改权重", "red");
        return;
      }
      const next = {};
      body.querySelectorAll("[data-hweight]").forEach((el) => { next[el.dataset.hweight] = Number(el.value); });
      update((draft) => {
        draft.clientHypotheses.weights = next;
        audit("hypothesis.weights", "clientHypotheses", draft.clientHypotheses.id, `调整假设排序权重 ${JSON.stringify(next)}`);
      });
    }));

    body.querySelectorAll("[data-hyp-preset]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改权重", "red");
      const preset = PRESETS[btn.dataset.hypPreset];
      update((draft) => {
        draft.clientHypotheses.weights = { ...preset };
        audit("hypothesis.weights.preset", "clientHypotheses", draft.clientHypotheses.id, `应用排序预设 ${btn.dataset.hypPreset}`);
      });
    }));

    body.querySelector("[data-hyp-reset]")?.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改权重", "red");
      update((draft) => {
        draft.clientHypotheses.weights = { ...PRESETS.balanced };
        audit("hypothesis.weights.reset", "clientHypotheses", draft.clientHypotheses.id, "恢复默认假设权重");
      });
    });

    body.querySelectorAll("[data-hyp-status]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法更新状态", "red");
      const status = btn.dataset.hypStatus;
      update((draft) => {
        const h = draft.clientHypotheses.items.find((x) => x.id === selected.id);
        if (!h) return;
        h.status = status;
        h.updatedAt = new Date().toISOString().slice(0, 10);
        const note = `状态更新为 ${status}（${h.updatedAt}，AC · Partner）`;
        h.statusNote = note;
        if (status === "validated") h.evidenceFor = [...(h.evidenceFor || []), note];
        if (status === "rejected") h.evidenceAgainst = [...(h.evidenceAgainst || []), note];
        audit("hypothesis.status", "clientHypothesis", h.id, note);
      });
      toast(`假设状态已更新为 ${STATUS_META[status]?.[0] || status}`);
    }));
  }

  root.querySelectorAll("[data-hyp-filter]").forEach((btn) => btn.addEventListener("click", () => {
    navigate(`hypotheses?status=${btn.dataset.hypFilter}&focus=${selected.id}`);
  }));

  root.querySelector("[data-new-hypothesis]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增假设", "red");
    openModal({
      title: "新增客户假设",
      wide: true,
      body: `<div class="form-grid">
        <label class="field" style="grid-column:1/-1"><span>假设陈述 *</span><textarea class="textarea" id="hypStatement" placeholder="写成可被推翻的句子，而不是“客户重视质量”"></textarea></label>
        <label class="field"><span>类别</span><select class="select" id="hypCategory"><option>需求定义</option><option>岗位画像</option><option>能力要求</option><option>组织</option><option>风险</option><option>约束</option><option>文化</option></select></label>
        <label class="field"><span>影响 1–5</span><input class="input" id="hypImpact" type="number" min="1" max="5" value="3"></label>
        <label class="field"><span>紧迫 1–5</span><input class="input" id="hypUrgency" type="number" min="1" max="5" value="3"></label>
        <label class="field"><span>可验证性 1–5</span><input class="input" id="hypTestability" type="number" min="1" max="5" value="3"></label>
        <label class="field"><span>当前置信 0–1</span><input class="input" id="hypConfidence" type="number" min="0" max="1" step="0.05" value="0.3"></label>
        <label class="field" style="grid-column:1/-1"><span>下一步验证动作 *</span><textarea class="textarea" id="hypNextTest" placeholder="谁、问什么、看什么材料"></textarea></label>
      </div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="saveHypothesis">保存假设</button>`,
      onMount(modal) {
        modal.querySelector("#saveHypothesis").addEventListener("click", () => {
          const statement = modal.querySelector("#hypStatement").value.trim();
          const nextTest = modal.querySelector("#hypNextTest").value.trim();
          if (!statement || !nextTest) return toast("假设陈述与验证动作必填", "red");
          const id = `hyp_${Date.now().toString(36)}`;
          update((draft) => {
            draft.clientHypotheses.items.unshift({
              id,
              statement,
              category: modal.querySelector("#hypCategory").value,
              impact: Number(modal.querySelector("#hypImpact").value || 3),
              urgency: Number(modal.querySelector("#hypUrgency").value || 3),
              testability: Number(modal.querySelector("#hypTestability").value || 3),
              confidence: Number(modal.querySelector("#hypConfidence").value || 0.3),
              status: "open",
              evidenceFor: [],
              evidenceAgainst: [],
              unknown: "尚无证据；需要首次验证。",
              nextTest,
              owner: "AC · Partner",
              linkedCapabilities: [],
              linkedSignals: [],
              dataClass: "hypothesis",
              updatedAt: new Date().toISOString().slice(0, 10),
              statusNote: "用户新增；待补充证据。",
            });
            audit("hypothesis.create", "clientHypothesis", id, `新增假设：${statement}`);
          });
          getUI().selectedHypothesisId = id;
          closeModal();
          toast("假设已保存");
          navigate(`hypotheses?focus=${id}`);
        });
      },
    });
  });

  draw();
}
