import { getData, getUI, getCandidate, update, audit, canEdit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, poolBadge, stageBadge, outreachBadge, badge, toast, emptyState, copyText, sectionHead, panel } from "../ui.js";

const CHANNELS = ["LinkedIn Connection", "LinkedIn Message", "WeChat", "Email", "Follow-up", "Phone Script"];

function archetype(candidate, company) {
  if (company?.primaryType === "global") return "MNC / Global CMC Executive";
  if (company?.primaryType === "cdmo") return "CDMO Executive";
  if (/制造|生产|基地/.test(candidate.title)) return "Manufacturing Leader";
  if (candidate.pool === "C" || /多肽|Peptide/i.test(candidate.title + candidate.headline)) return "Peptide Leader";
  if (/VP|CTO|SVP|首席/.test(candidate.title)) return "Biotech CMC Executive";
  return "Process Development Leader";
}

function strategy(candidate, company) {
  const type = archetype(candidate, company);
  const map = {
    "MNC / Global CMC Executive": {
      angle: "全球平台 → 企业级决策权与组织建设",
      points: ["全球 BLA/PAI 体系", "复杂生物药组合", "矩阵组织与跨区域协作"],
      guard: "不要只谈 title；先问决策权、预算与团队边界。",
    },
    "CDMO Executive": {
      angle: "多客户交付 → 企业内部资产与全生命周期",
      points: ["CMC 工艺深度", "客户项目治理", "成本与交付"],
      guard: "服务交付 ≠ 甲方 P&L；必须问组织、预算与跨部门决策。",
    },
    "Manufacturing Leader": {
      angle: "制造运营 → CMC 全链条统筹",
      points: ["商业化产能", "MSAT / 技术转移", "成本与供应韧性"],
      guard: "制造强不等于早期工艺强；确认 DS/DP 与申报深度。",
    },
    "Peptide Leader": {
      angle: "多肽深度 → 抗体 + 多肽双平台",
      points: ["SPPS / 纯化 / 杂质谱", "多肽 GMP / 制剂", "平台建设"],
      guard: "确认是治疗性多肽，不是仅 ADC/偶联；抗体 CMC 需补强计划。",
    },
    "Biotech CMC Executive": {
      angle: "从 0 到 1 / 从临床到商业化 → 更大 scope",
      points: ["全链条 CMC", "组织搭建", "BLA 准备"],
      guard: "小公司 title 可能大于 scope；核实团队、预算与全球申报。",
    },
    "Process Development Leader": {
      angle: "工艺平台 → CMC 一号位",
      points: ["USP/DSP 深度", "放大与技术转移", "跨职能领导"],
      guard: "工艺强不等于经营强；问 P&L、组织和危机。",
    },
  };
  return { type, ...map[type] };
}

function generateDraft(candidate, company, channel, strat) {
  const hook = candidate.dataClass === "synthetic" ? candidate.headline : (candidate.summary || candidate.headline);
  const companyName = company?.name || candidate.company;
  const intro = `我们在为一家进入 BLA 准备期的抗体 Biotech 寻找 CMC 一号位，管线包含抗体与多肽项目。`;
  const why = `你在 ${companyName} 的 ${candidate.title} 经历，以及「${hook}」，与我们正在验证的能力交集高度相关。`;
  const ask = `想请教一个行业问题：当抗体与多肽在同一 CMC 体系下运行时，最大的组织难点是什么？如果方便，愿意用 20 分钟交流。`;
  const guard = `本消息为人工审核草稿，未发送。`;
  const bodies = {
    "LinkedIn Connection": `你好，${candidate.name.split(" ")[0]}。${intro}${why} 想先建立联系，方便时请教一个行业问题。`,
    "LinkedIn Message": `${candidate.name.split(" ")[0]}，你好。${intro}\n\n${why}\n\n${ask}\n\n${guard}`,
    "WeChat": `${candidate.name.split(" ")[0]}，你好。${intro}${why} 想约 20 分钟请教：抗体 + 多肽双平台 CMC 的组织难点。${guard}`,
    "Email": `Subject: 抗体 + 多肽 CMC 一号位机会\n\n${candidate.name.split(" ")[0]}，你好。\n\n${intro}\n\n${why}\n\n${ask}\n\n此致\nAC · Partner\n\n${guard}`,
    "Follow-up": `${candidate.name.split(" ")[0]}，你好。补充一句：客户未来 3 年有多肽管线进入后期，因此不是“纯抗体”岗位。若你愿意，我可以先发一页岗位摘要，不涉及任何机密。${guard}`,
    "Phone Script": `开场：${candidate.name.split(" ")[0]}，你好，我是 AC，做 CMC 高管猎寻。\n\n目的：不是推销岗位，想请教一个行业问题。\n\n钩子：${why}\n\n问题：${ask}\n\n边界：如你不方便，我完全理解；不会发送任何机密材料。\n\n${guard}`,
  };
  return { subject: `抗体 + 多肽 CMC 一号位 · ${candidate.name}`, body: bodies[channel] || bodies["LinkedIn Message"] };
}

export function renderOutreach(root, route) {
  const data = getData();
  const candidate = getCandidate(route.query.candidate || getUI().selectedCandidateId) || data.candidates.find((c) => c.outreachStatus !== "not_contacted") || data.candidates[0];
  getUI().selectedCandidateId = candidate.id;
  const company = data.companies.find((c) => c.id === candidate.companyId);
  const channel = route.query.channel || "LinkedIn Message";
  const strat = strategy(candidate, company);
  const drafts = data.outreachDrafts.filter((d) => d.candidateId === candidate.id);
  let draft = drafts.find((d) => d.channel === channel);
  const generated = !draft;
  if (!draft) {
    const g = generateDraft(candidate, company, channel, strat);
    draft = { id: `draft_${candidate.id}_${channel.replaceAll(" ", "_")}`, candidateId: candidate.id, channel, status: "draft", createdAt: new Date().toISOString().slice(0, 10), updatedAt: new Date().toISOString().slice(0, 10), subject: g.subject, body: g.body, reviewer: "", approvedAt: "" };
  }
  const statusFilter = route.query.status || "";
  const list = data.candidates.filter((c) => !statusFilter || c.outreachStatus === statusFilter).sort((a, b) => {
    const rank = { in_discussion: 0, meeting_scheduled: 1, responded: 2, contacted: 3, approved: 4, draft_created: 5, ready: 6, researching: 7, not_contacted: 8 };
    return (rank[a.outreachStatus] ?? 9) - (rank[b.outreachStatus] ?? 9);
  });

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">OUTREACH & COMMUNICATION · HUMAN APPROVAL REQUIRED</span>
        <h1>候选人沟通工作台</h1>
        <p class="page-sub">根据候选人真实履历生成沟通切入点。禁止编造项目经历，禁止自动发送外部消息；所有外联必须人工审核。</p>
      </div>
      <div class="page-actions">
        <span class="badge tone-amber">NO AUTO-SEND</span>
        <a class="btn" href="${routeHref("interviews", "", { candidate: candidate.id })}">进入面试管理</a>
      </div>
    </div>

    <div class="outreach-layout">
      <div class="panel">
        <div class="panel-head"><div><span class="eyebrow">PIPELINE</span><h3>候选人</h3></div><span class="small dim">${list.length}</span></div>
        <div class="filter-bar" style="margin:0;border:0;border-bottom:1px solid var(--line-soft);padding:8px">
          <select class="select" id="outreachFilter"><option value="">All statuses</option>${["not_contacted", "researching", "ready", "draft_created", "approved", "contacted", "responded", "meeting_scheduled", "in_discussion", "on_hold"].map((s) => `<option value="${s}" ${statusFilter === s ? "selected" : ""}>${s}</option>`).join("")}</select>
        </div>
        <div class="outreach-list">${list.map((c) => `<div class="outreach-person ${c.id === candidate.id ? "active" : ""}" data-outreach-person="${c.id}"><span class="avatar">${esc(c.name.slice(0, 2).toUpperCase())}</span><div class="list-main"><strong>${esc(c.name)}</strong><small>${esc(c.company)} · ${esc(c.pool)}</small></div>${outreachBadge(c.outreachStatus)}</div>`).join("")}</div>
      </div>

      <div>
        <div class="panel">
          <div class="panel-head"><div><span class="eyebrow">SELECTED CANDIDATE</span><h3>${esc(candidate.name)} · ${esc(candidate.title)}</h3></div><div class="panel-actions">${dataBadge(candidate.dataClass)}${poolBadge(candidate.pool)}${outreachBadge(candidate.outreachStatus)}</div></div>
          <div class="panel-body">
            <div class="grid grid-2">
              <div>
                <div class="card-kicker" style="margin-bottom:5px">STRATEGY · ${esc(strat.type)}</div>
                <div class="callout"><strong>${esc(strat.angle)}</strong></div>
                <div class="tag-row" style="margin-top:8px">${strat.points.map((p) => `<span class="tag">${esc(p)}</span>`).join("")}</div>
                <div class="notice warn" style="margin-top:9px"><strong>边界：</strong>${esc(strat.guard)}</div>
              </div>
              <div>
                <div class="card-kicker" style="margin-bottom:5px">FACTS USED IN DRAFT</div>
                <div class="split-line"><span>Current</span><strong>${esc(candidate.title)} @ ${esc(candidate.company)}</strong></div>
                <div class="split-line"><span>Headline</span><strong>${esc(candidate.headline)}</strong></div>
                <div class="split-line"><span>Evidence</span><strong>${candidate.evidenceIds.length} items</strong></div>
                <div class="split-line"><span>Next action</span><strong>${esc(candidate.nextAction)}</strong></div>
                <div class="notice" style="margin-top:9px">草稿只使用候选人档案中已有事实；模拟候选人会明确标注。</div>
              </div>
            </div>
          </div>
        </div>

        <div class="panel" style="margin-top:12px">
          <div class="panel-head"><div><span class="eyebrow">MESSAGE DRAFTING</span><h3>沟通草稿</h3></div><span class="badge tone-${draft.status === "approved" ? "green" : "amber"}">${esc(draft.status)}</span></div>
          <div class="panel-body">
            <div class="template-tabs">${CHANNELS.map((ch) => `<button class="filter-chip ${ch === channel ? "active" : ""}" data-channel="${esc(ch)}">${esc(ch)}</button>`).join("")}</div>
            <div class="gate-banner"><span>⚠</span><span>人工闸门：生成 → 编辑 → 审核 → 批准 → 手动发送。系统不会调用任何外部消息 API。</span></div>
            <label class="field"><span>Subject</span><input class="input" id="draftSubject" value="${esc(draft.subject)}"></label>
            <div class="draft-box" style="margin-top:9px"><textarea class="textarea" id="draftBody">${esc(draft.body)}</textarea></div>
            <div class="draft-meta"><span class="small dim">${generated ? "未保存草稿 · 由模板生成" : `更新于 ${esc(draft.updatedAt)} · ${esc(draft.reviewer || "未审核")}`}</span><div class="row" style="gap:6px"><button class="btn small" data-copy-draft>复制</button><button class="btn small" data-save-draft>保存草稿</button><button class="btn small" data-approve-draft ${canEdit() ? "" : "disabled"}>批准</button><button class="btn small primary" data-send-manual ${canEdit() ? "" : "disabled"}>标记已发送</button></div></div>
          </div>
        </div>

        <div class="grid grid-2" style="margin-top:12px">
          ${panel("Communication log", candidate.contactLog?.length ? `<div class="list">${candidate.contactLog.map((c) => `<div class="list-row"><span class="dot tone-teal"></span><div class="list-main"><strong>${esc(c.channel)} · ${esc(c.status)}</strong><p>${esc(c.note || "")}</p></div><span class="list-side">${esc(c.at)}</span></div>`).join("")}</div>` : emptyState("还没有联系记录", "批准草稿后手动发送，再标记状态。"), { kicker: "LOG" })}
          ${panel("Status control", `<div class="field"><span>Outreach status</span><select class="select" id="outreachStatus">${["not_contacted", "researching", "ready", "draft_created", "approved", "contacted", "responded", "meeting_scheduled", "in_discussion", "on_hold", "not_interested"].map((s) => `<option value="${s}" ${candidate.outreachStatus === s ? "selected" : ""}>${s}</option>`).join("")}</select></div><div class="form-actions"><button class="btn small" data-save-status ${canEdit() ? "" : "disabled"}>更新状态</button></div><div class="notice" style="margin-top:9px">状态更新写入本地数据层与审计日志。</div>`, { kicker: "PIPELINE CONTROL" })}
        </div>
      </div>
    </div>
  `;

  root.querySelector("#outreachFilter")?.addEventListener("change", (event) => {
    navigate(`outreach?candidate=${candidate.id}${event.target.value ? `&status=${event.target.value}` : ""}`);
  });
  root.querySelectorAll("[data-outreach-person]").forEach((row) => row.addEventListener("click", () => {
    navigate(`outreach?candidate=${row.dataset.outreachPerson}`);
  }));
  root.querySelectorAll("[data-channel]").forEach((btn) => btn.addEventListener("click", () => {
    navigate(`outreach?candidate=${candidate.id}&channel=${encodeURIComponent(btn.dataset.channel)}`);
  }));

  function draftPayload() {
    return {
      subject: root.querySelector("#draftSubject").value,
      body: root.querySelector("#draftBody").value,
    };
  }

  root.querySelector("[data-copy-draft]")?.addEventListener("click", async () => {
    await copyText(`${root.querySelector("#draftSubject").value}\n\n${root.querySelector("#draftBody").value}`);
    toast("草稿已复制到剪贴板");
  });

  root.querySelector("[data-save-draft]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法保存", "red");
    const payload = draftPayload();
    update((d) => {
      const existing = d.outreachDrafts.find((x) => x.id === draft.id);
      if (existing) {
        Object.assign(existing, payload, { status: existing.status === "approved" ? "approved" : "draft", updatedAt: new Date().toISOString().slice(0, 10) });
      } else {
        d.outreachDrafts.push({ ...draft, ...payload, status: "draft", updatedAt: new Date().toISOString().slice(0, 10) });
      }
      const c = d.candidates.find((x) => x.id === candidate.id);
      if (c.outreachStatus === "not_contacted" || c.outreachStatus === "researching") c.outreachStatus = "draft_created";
      audit("outreach.draft.save", "candidate", candidate.id, `保存 ${channel} 草稿`);
    });
    toast("草稿已保存，等待人工审核");
  });

  root.querySelector("[data-approve-draft]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法批准", "red");
    const payload = draftPayload();
    update((d) => {
      let existing = d.outreachDrafts.find((x) => x.id === draft.id);
      if (!existing) {
        existing = { ...draft, ...payload };
        d.outreachDrafts.push(existing);
      }
      Object.assign(existing, payload, { status: "approved", reviewer: "AC · Partner", approvedAt: new Date().toISOString().slice(0, 10), updatedAt: new Date().toISOString().slice(0, 10) });
      const c = d.candidates.find((x) => x.id === candidate.id);
      c.outreachStatus = "approved";
      audit("outreach.approve", "candidate", candidate.id, `批准 ${channel} 草稿`);
    });
    toast("草稿已批准；仍需人工手动发送");
  });

  root.querySelector("[data-send-manual]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法更新", "red");
    update((d) => {
      const c = d.candidates.find((x) => x.id === candidate.id);
      c.outreachStatus = "contacted";
      c.contactLog = c.contactLog || [];
      c.contactLog.unshift({ at: new Date().toISOString().slice(0, 10), channel, status: "contacted", note: "人工确认已发送（系统未自动发送）" });
      audit("outreach.contacted", "candidate", candidate.id, `人工标记已联系 · ${channel}`);
    });
    toast("已标记为已联系");
  });

  root.querySelector("[data-save-status]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法修改", "red");
    const value = root.querySelector("#outreachStatus").value;
    update((d) => {
      const c = d.candidates.find((x) => x.id === candidate.id);
      c.outreachStatus = value;
      audit("outreach.status", "candidate", candidate.id, `沟通状态更新为 ${value}`);
    });
    toast("沟通状态已更新");
  });
}
