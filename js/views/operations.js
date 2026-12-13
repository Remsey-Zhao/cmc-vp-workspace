import { getData, update, audit, canEdit, activeProfile, profileAssessment } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, poolBadge, stageBadge, badge, toast, emptyState, openModal, closeModal, sectionHead, panel } from "../ui.js";

const COLUMNS = [
  ["researching", "Researching"], ["longlist", "Longlist"], ["contacted", "Contacted"],
  ["interview", "Interview"], ["shortlist", "Shortlist"], ["recommended", "Recommended"],
  ["offer", "Offer"], ["onboard", "Onboard"],
];

export function renderOperations(root, route) {
  const data = getData();
  const profile = activeProfile();
  const editable = canEdit();
  const ownerFilter = route.query.owner || "";
  const tasks = data.tasks.filter((t) => !ownerFilter || t.owner === ownerFilter);
  const openTasks = data.tasks.filter((t) => t.status !== "done");
  const high = openTasks.filter((t) => t.priority === "high");
  const owners = [...new Set(data.tasks.map((t) => t.owner))];
  const stages = COLUMNS.map(([key, label]) => ({ key, label, rows: data.candidates.filter((c) => c.stage === key) }));
  const total = data.candidates.length;
  const late = data.candidates.filter((c) => ["offer", "onboard"].includes(c.stage)).length;

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">RECRUITMENT OPERATIONS · AUDIT EVERY CHANGE</span>
        <h1>招聘项目执行中心</h1>
        <p class="page-sub">从 brief 到入职的全流程。拖拽调整阶段、分配任务、跟踪风险；所有重要修改保留审计记录。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-export-ops>导出项目状态</button>
        <button class="btn primary" data-add-task ${editable ? "" : "disabled"}>+ 新增任务</button>
      </div>
    </div>

    <div class="metric-grid" style="grid-template-columns:repeat(5,minmax(0,1fr))">
      <div class="metric"><span class="metric-label">Candidates</span><strong class="metric-value tone-teal">${total}</strong><span class="metric-sub">in pipeline</span></div>
      <div class="metric"><span class="metric-label">Open tasks</span><strong class="metric-value tone-amber">${openTasks.length}</strong><span class="metric-sub">${high.length} high priority</span></div>
      <div class="metric"><span class="metric-label">Interviews</span><strong class="metric-value tone-violet">${data.interviews.length}</strong><span class="metric-sub">${data.interviews.filter((i) => i.status === "completed").length} completed</span></div>
      <div class="metric"><span class="metric-label">Offer / onboard</span><strong class="metric-value tone-orange">${late}</strong><span class="metric-sub">close phase</span></div>
      <div class="metric"><span class="metric-label">Audit events</span><strong class="metric-value tone-steel">${data.audit.length}</strong><span class="metric-sub">append-only log</span></div>
    </div>

    <div class="section-head"><div><span class="eyebrow">CANDIDATE KANBAN · DRAG TO MOVE</span><h2>Pipeline</h2></div><span class="small dim">拖动卡片改变阶段；变更写入审计日志。</span></div>
    <div class="kanban">
      ${stages.map((col) => `<div class="kanban-col" data-stage-col="${col.key}">
        <div class="kanban-head"><strong>${esc(col.label)}</strong><span>${col.rows.length}</span></div>
        <div class="kanban-body">${col.rows.map((c) => {
          const a = profileAssessment(c, profile.id);
          return `<div class="kanban-card" data-kanban-card="${c.id}"><h4>${esc(c.name)}</h4><p>${esc(c.company)}</p><div class="kanban-meta"><span>${poolBadge(c.pool)}</span><span>${a.overall.toFixed(1)}</span></div></div>`;
        }).join("") || `<div class="kanban-empty">Drop here</div>`}</div>
      </div>`).join("")}
    </div>

    <div class="grid grid-2-1" style="margin-top:14px">
      ${panel("Tasks", `<div class="filter-bar" style="margin:0 0 10px;border:0;border-bottom:1px solid var(--line-soft);padding:0 0 10px"><label class="field"><span>Owner</span><select class="select" id="taskOwner"><option value="">All owners</option>${owners.map((o) => `<option ${ownerFilter === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label><span class="filter-count">${tasks.filter((t) => t.status !== "done").length} open</span></div>
        <div class="list">${tasks.map((t) => `<div class="list-row"><input type="checkbox" data-task-done="${t.id}" ${t.status === "done" ? "checked" : ""} ${editable ? "" : "disabled"} style="margin-top:3px"><div class="list-main"><strong style="${t.status === "done" ? "text-decoration:line-through;color:var(--dim)" : ""}">${esc(t.title)}</strong><p>${esc(t.owner)} · due ${esc(t.due)} · ${esc(t.linkedType)} ${esc(t.linkedId)}</p></div><span class="list-side">${badge(t.priority, t.priority === "high" ? "red" : t.priority === "medium" ? "amber" : "gray")}</span></div>`).join("") || emptyState("没有任务", "新增一个任务。")}</div>`, { kicker: "EXECUTION", actions: `<button class="btn small" data-add-task ${editable ? "" : "disabled"}>+ task</button>` })}
      ${panel("Project risks", `<div class="list">${[
        ["red", "多肽定义未定", "影响目标池 3–5 倍"],
        ["red", "公开假设未核验", "接触前必须核验"],
        ["amber", "地点/薪酬未锁", "可能流失 30–50%"],
        ["amber", "竞业/期权", "Offer 前排雷"],
      ].map(([tone, title, detail]) => `<div class="list-row"><span class="dot tone-${tone}"></span><div class="list-main"><strong>${esc(title)}</strong><p>${esc(detail)}</p></div></div>`).join("")}</div><div class="notice" style="margin-top:9px">每周复盘：新增名字、来源、转化率、证据缺口、竞业/薪酬风险。</div>`, { kicker: "WATCHLIST" })}
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Activity / audit log", `<div class="list scroll-y">${data.audit.slice(0, 20).map((a) => `<div class="list-row"><div class="list-main"><strong>${esc(a.detail)}</strong><p>${esc(a.actor)} · ${esc(a.action)} · ${esc(a.objectType)} ${esc(a.objectId)}</p></div><span class="list-side">${esc(a.at)}</span></div>`).join("")}</div>`, { kicker: "APPEND-ONLY" })}
      ${panel("Stage conversion", `<div class="stack">${stages.map((s) => `<div><div class="spread" style="margin-bottom:4px"><span class="small muted">${esc(s.label)}</span><span class="code">${s.rows.length}</span></div><div class="progress"><i class="tone-${s.key === "shortlist" ? "teal" : s.key === "offer" ? "orange" : "steel"}" style="width:${(s.rows.length / Math.max(total, 1)) * 100}%"></i></div></div>`).join("")}</div>`, { kicker: "PIPELINE HEALTH" })}
    </div>
  `;

  root.querySelector("#taskOwner")?.addEventListener("change", (event) => navigate(`operations${event.target.value ? `?owner=${encodeURIComponent(event.target.value)}` : ""}`));

  let dragged = null;
  const clearHighlights = () => root.querySelectorAll(".kanban-col").forEach((col) => col.classList.remove("drag-over"));
  root.querySelectorAll("[data-kanban-card]").forEach((card) => {
    card.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      const state = { id: card.dataset.kanbanCard, x: event.clientX, y: event.clientY, moved: false };
      card.setPointerCapture?.(event.pointerId);
      const move = (ev) => {
        if (Math.hypot(ev.clientX - state.x, ev.clientY - state.y) < 7) return;
        state.moved = true;
        dragged = state.id;
        card.dataset.dragged = "1";
        card.classList.add("dragging");
        clearHighlights();
        document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-stage-col]")?.classList.add("drag-over");
      };
      const up = (ev) => {
        card.releasePointerCapture?.(event.pointerId);
        card.removeEventListener("pointermove", move);
        card.classList.remove("dragging");
        clearHighlights();
        if (!state.moved) {
          navigate(`candidate/${state.id}`);
          return;
        }
        const col = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-stage-col]");
        if (!col) return;
        if (!canEdit()) return toast("只读角色无法拖拽", "red");
        const stage = col.dataset.stageCol;
        update((draft) => {
          const c = draft.candidates.find((x) => x.id === state.id);
          const before = c.stage;
          c.stage = stage;
          audit("candidate.stage", "candidate", c.id, `Kanban 阶段 ${before} → ${stage}`);
        });
        dragged = null;
        toast("候选人阶段已更新");
      };
      card.addEventListener("pointermove", move);
      card.addEventListener("pointerup", up, { once: true });
    });
    card.addEventListener("click", (event) => {
      if (card.dataset.dragged === "1") {
        event.preventDefault();
        event.stopPropagation();
        delete card.dataset.dragged;
      }
    });
  });

  root.querySelectorAll("[data-add-task]").forEach((btn) => btn.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增任务", "red");
    openModal({
      title: "新增任务",
      body: `<div class="form-grid">
        <label class="field" style="grid-column:1/-1"><span>任务标题 *</span><input class="input" id="taskTitle" placeholder="例如：核验 10 位候选人"></label>
        <label class="field"><span>Owner</span><select class="select" id="taskOwnerInput">${["Partner", "Research", "Coordinator"].map((o) => `<option>${o}</option>`).join("")}</select></label>
        <label class="field"><span>Due</span><input class="input" id="taskDue" type="date" value="2026-12-20"></label>
        <label class="field"><span>Priority</span><select class="select" id="taskPriority"><option value="high">High</option><option value="medium" selected>Medium</option><option value="low">Low</option></select></label>
        <label class="field"><span>Linked type</span><select class="select" id="taskLinkedType"><option>project</option><option>candidate</option><option>company</option><option>client</option></select></label>
      </div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="createTask">创建任务</button>`,
      onMount(modal) {
        modal.querySelector("#createTask").addEventListener("click", () => {
          const title = modal.querySelector("#taskTitle").value.trim();
          if (!title) return toast("任务标题必填", "red");
          update((draft) => {
            const id = `tsk_${Date.now()}`;
            draft.tasks.unshift({ id, title, owner: modal.querySelector("#taskOwnerInput").value, due: modal.querySelector("#taskDue").value, priority: modal.querySelector("#taskPriority").value, status: "open", linkedType: modal.querySelector("#taskLinkedType").value, linkedId: draft.project.id });
            audit("task.create", "task", id, `新增任务 ${title}`);
          });
          closeModal();
          toast("任务已创建");
        });
      },
    });
  }));

  root.querySelectorAll("[data-task-done]").forEach((box) => box.addEventListener("change", () => {
    if (!canEdit()) return toast("只读角色无法修改", "red");
    update((draft) => {
      const t = draft.tasks.find((x) => x.id === box.dataset.taskDone);
      t.status = box.checked ? "done" : "open";
      audit("task.status", "task", t.id, `任务 ${t.status}`);
    });
    toast(box.checked ? "任务已完成" : "任务已重新打开");
  }));

  root.querySelector("[data-export-ops]")?.addEventListener("click", () => {
    const rows = [["Candidate", "Company", "Stage", "Pool", "Match", "Data class"], ...data.candidates.map((c) => [c.name, c.company, c.stage, c.pool, profileAssessment(c, profile.id).overall.toFixed(1), c.dataClass])];
    download("cmc-pipeline.csv", rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n"), "text/csv;charset=utf-8");
  });
}
