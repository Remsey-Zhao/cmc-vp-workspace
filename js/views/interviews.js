import { getData, getUI, getCandidate, update, audit, canEdit } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, poolBadge, badge, toast, emptyState, download, openModal, closeModal, sectionHead } from "../ui.js";

const TOPICS = [
  "Antibody CMC Strategy", "USP", "DSP", "Analytical", "Formulation",
  "Peptide Experience", "GMP", "Tech Transfer", "Commercial Manufacturing",
  "CDMO Management", "Global Regulatory", "Organization Building",
  "Budget Management", "Crisis Management", "Executive Leadership",
];

const FOLLOWUPS = {
  "Antibody CMC Strategy": ["追问：哪三个决策是你拍的？", "追问：如果重来一次，你会改什么？", "追问：谁能证明？"],
  USP: ["追问：scale-down 模型怎么建？", "追问：哪一批失败过？", "追问：混合/溶氧/剪切怎么控？"],
  DSP: ["追问：最难的清除步骤？", "追问：树脂怎么选？", "追问：病毒安全怎么验证？"],
  Analytical: ["追问：哪些方法限速？", "追问：对照品怎么管理？", "追问：方法转移失败过吗？"],
  Formulation: ["追问：高浓度粘度怎么解决？", "追问：装置相容性？", "追问：临床 vs 商业配方？"],
  "Peptide Experience": ["追问：SPPS 还是重组？", "追问：杂质谱怎么控？", "追问：是治疗性多肽还是 ADC？"],
  GMP: ["追问：最严重 OOS 的 CAPA？", "追问：PAI 发现了什么？", "追问：批次影响多大？"],
  "Tech Transfer": ["追问：转移失败过吗？", "追问：损失多少？", "追问：如何换 CMO？"],
  "Commercial Manufacturing": ["追问：COGS 具体数字？", "追问：产能利用率？", "追问：make-vs-buy？"],
  "CDMO Management": ["追问：怎么选/换 CDMO？", "追问：质量协议怎么设？", "追问：IP 怎么保护？"],
  "Global Regulatory": ["追问：BLA 哪一段你主导？", "追问：FDA/EMA 沟通？", "追问：可比性怎么做？"],
  "Organization Building": ["追问：团队多大？预算多少？", "追问：招过/开过谁？", "追问：继任者是谁？"],
  "Budget Management": ["追问：预算砍 30% 先砍什么？", "追问：为什么？", "追问：风险怎么控？"],
  "Crisis Management": ["追问：时间线？", "追问：谁决策？", "追问：后果是什么？"],
  "Executive Leadership": ["追问：哪些事你真正说了算？", "追问：与 CEO 的分歧案例？", "追问：培养过谁？"],
};

export function renderInterviews(root, route) {
  const data = getData();
  const candidate = getCandidate(route.query.candidate || getUI().selectedCandidateId) || data.candidates.find((c) => c.stage === "interview") || data.candidates[0];
  getUI().selectedCandidateId = candidate.id;
  const interviews = data.interviews.filter((i) => i.candidateId === candidate.id);
  const active = interviews.find((i) => i.id === route.query.interview) || interviews[0];
  const topic = route.query.topic || "all";
  const bank = data.questionBank.filter((q) => topic === "all" || q.topic === topic);
  const editable = canEdit();

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">INTERVIEW MANAGEMENT · STRUCTURED PROTOCOL</span>
        <h1>CMC VP 专业面试</h1>
        <p class="page-sub">15 个主题、统一评分、追问证据。AI 可以建议追问，但人类面试官决定实际提问与最终评价。</p>
      </div>
      <div class="page-actions">
        <select class="select" id="interviewCandidate" style="width:250px">${data.candidates.map((c) => `<option value="${c.id}" ${c.id === candidate.id ? "selected" : ""}>${esc(c.name)} · ${esc(c.company)}</option>`).join("")}</select>
        <button class="btn primary" data-new-interview ${editable ? "" : "disabled"}>+ 新建面试轮次</button>
      </div>
    </div>

    <div class="interview-layout">
      <div class="panel">
        <div class="panel-head"><div><span class="eyebrow">ROUNDS</span><h3>${esc(candidate.name)}</h3></div><span class="small dim">${interviews.length}</span></div>
        <div class="panel-body" style="padding:0">
          ${interviews.length ? interviews.map((i) => `<div class="question-topic ${active?.id === i.id ? "active" : ""}" data-interview="${i.id}"><span>Round ${i.round} · ${esc(i.topic)}</span><span class="badge tone-${i.status === "completed" ? "green" : "amber"}">${esc(i.status)}</span></div>`).join("") : `<div style="padding:14px">${emptyState("还没有面试轮次", "新建轮次，从题库添加问题。")}</div>`}
          <div style="border-top:1px solid var(--line-soft);padding:10px">
            <div class="card-kicker" style="margin-bottom:7px">MULTI-ROUND COMPARISON</div>
            ${interviews.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Round</th><th>Avg</th><th>Status</th></tr></thead><tbody>${interviews.map((i) => `<tr><td>R${i.round}</td><td class="num">${avgScore(i).toFixed(1)}</td><td>${badge(i.status, i.status === "completed" ? "green" : "amber")}</td></tr>`).join("")}</tbody></table></div>` : `<p class="small dim">暂无数据。</p>`}
          </div>
        </div>
      </div>

      <div>
        ${active ? interviewDetail(active, candidate, bank, topic, editable, data.questionBank) : emptyState("选择或新建面试", "左侧选择轮次，右侧记录回答与评分。")}
      </div>
    </div>
  `;

  root.querySelector("#interviewCandidate")?.addEventListener("change", (event) => navigate(`interviews?candidate=${event.target.value}`));
  root.querySelectorAll("[data-interview]").forEach((el) => el.addEventListener("click", () => navigate(`interviews?candidate=${candidate.id}&interview=${el.dataset.interview}`)));
  root.querySelectorAll("[data-topic]").forEach((el) => el.addEventListener("click", () => navigate(`interviews?candidate=${candidate.id}${active ? `&interview=${active.id}` : ""}&topic=${encodeURIComponent(el.dataset.topic)}`)));

  root.querySelector("[data-new-interview]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新建", "red");
    const id = `int_${Date.now()}`;
    update((draft) => {
      const round = draft.interviews.filter((i) => i.candidateId === candidate.id).length + 1;
      const record = {
        id, candidateId: candidate.id, round, date: new Date().toISOString().slice(0, 10),
        interviewer: "AC · Partner", topic: "Antibody CMC Strategy", status: "planned", consent: false,
        scores: {}, notes: "", questions: [], followups: [],
      };
      draft.interviews.push(record);
      const c = draft.candidates.find((x) => x.id === candidate.id);
      c.interviews = [...(c.interviews || []), record];
      audit("interview.create", "candidate", candidate.id, `新建 Round ${round} 面试`);
    });
    toast("面试轮次已创建");
    navigate(`interviews?candidate=${candidate.id}&interview=${id}`);
  });

  if (active) {
    root.querySelectorAll("[data-add-question]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改", "red");
      const q = data.questionBank.find((x) => x.id === btn.dataset.addQuestion);
      update((draft) => {
        const it = draft.interviews.find((x) => x.id === active.id);
        it.questions = it.questions || [];
        if (it.questions.some((x) => x.qid === q.id)) return toast("该问题已在面试中", "amber");
        it.questions.push({ qid: q.id, answer: "", score: 0, note: "" });
        audit("interview.question.add", "candidate", candidate.id, `添加问题 ${q.id}`);
      });
      toast("问题已加入面试");
    }));

    root.querySelectorAll("[data-remove-question]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改", "red");
      update((draft) => {
        const it = draft.interviews.find((x) => x.id === active.id);
        it.questions = it.questions.filter((x) => x.qid !== btn.dataset.removeQuestion);
        audit("interview.question.remove", "candidate", candidate.id, `移除问题 ${btn.dataset.removeQuestion}`);
      });
    }));

    root.querySelectorAll("[data-score-pill]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法评分", "red");
      const group = btn.closest("[data-score-group]");
      group.querySelectorAll("[data-score-pill]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    }));

    root.querySelector("[data-save-interview]")?.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法保存", "red");
      update((draft) => {
        const it = draft.interviews.find((x) => x.id === active.id);
        it.notes = root.querySelector("#interviewNotes").value;
        it.consent = root.querySelector("#interviewConsent").checked;
        it.status = root.querySelector("#interviewStatus").value;
        it.questions = it.questions.map((q) => {
          const card = root.querySelector(`[data-question-card="${q.qid}"]`);
          if (!card) return q;
          return {
            ...q,
            answer: card.querySelector("[data-answer]").value,
            score: Number(card.querySelector("[data-score-group] .score-pill.active")?.textContent || 0),
            note: card.querySelector("[data-note]").value,
          };
        });
        const c = draft.candidates.find((x) => x.id === candidate.id);
        c.interviews = (c.interviews || []).map((x) => x.id === it.id ? it : x);
        audit("interview.save", "candidate", candidate.id, `保存 Round ${it.round} 面试记录`);
      });
      toast("面试记录已保存");
    });

    root.querySelector("[data-export-interview]")?.addEventListener("click", () => {
      const lines = [`# Interview · ${candidate.name} · Round ${active.round}`, `Date: ${active.date}`, `Interviewer: ${active.interviewer}`, `Topic: ${active.topic}`, "", "## Notes", active.notes, "", "## Questions"];
      for (const q of active.questions || []) {
        const bankQ = data.questionBank.find((x) => x.id === q.qid);
        lines.push(`### ${bankQ?.question || q.qid}`, `Score: ${q.score}/5`, `Answer: ${q.answer}`, `Note: ${q.note}`, "");
      }
      download(`interview-${candidate.id}-r${active.round}.md`, lines.join("\n"), "text/markdown;charset=utf-8");
    });

    root.querySelectorAll("[data-adopt-followup]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法修改", "red");
      update((draft) => {
        const it = draft.interviews.find((x) => x.id === active.id);
        it.followups = [...(it.followups || []), btn.dataset.adoptFollowup];
        audit("interview.followup", "candidate", candidate.id, "采用 AI 追问建议");
      });
      toast("已加入追问清单");
    }));

    root.querySelectorAll("[data-edit-bank]").forEach((btn) => btn.addEventListener("click", () => {
      if (!canEdit()) return toast("只读角色无法编辑", "red");
      const q = data.questionBank.find((x) => x.id === btn.dataset.editBank);
      const next = prompt("编辑主问题", q.question);
      if (!next) return;
      update((draft) => {
        draft.questionBank.find((x) => x.id === q.id).question = next;
        audit("interview.bank.edit", "question", q.id, "编辑题库问题");
      });
      toast("题库问题已更新");
    }));
  }
}

function interviewDetail(active, candidate, bank, topic, editable, allBank) {
  const used = new Set((active.questions || []).map((q) => q.qid));
  return `<div class="panel" style="margin-bottom:12px">
    <div class="panel-head"><div><span class="eyebrow">ROUND ${active.round} · ${esc(active.date)}</span><h3>${esc(active.topic)} · ${esc(candidate.name)}</h3></div><div class="panel-actions">${dataBadge(candidate.dataClass)}${badge(active.status, active.status === "completed" ? "green" : "amber")}<button class="btn small" data-export-interview>导出</button></div></div>
    <div class="panel-body">
      <div class="grid grid-2">
        <div>
          <label class="field"><span>Status</span><select class="select" id="interviewStatus">${["planned", "in_progress", "completed", "cancelled"].map((s) => `<option ${active.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
          <label class="field" style="margin-top:9px"><span>Consent / recording</span><label class="check"><input type="checkbox" id="interviewConsent" ${active.consent ? "checked" : ""} ${editable ? "" : "disabled"}> 已告知并取得录音/转录授权</label></label>
          <div class="notice warn" style="margin-top:8px">未取得授权不得录音、转录或共享面试内容。本原型不接入任何录音服务。</div>
        </div>
        <div><label class="field"><span>Overall notes</span><textarea class="textarea" id="interviewNotes" placeholder="记录决策、证据、矛盾点与下一步…">${esc(active.notes || "")}</textarea></label></div>
      </div>
      <div class="form-actions"><button class="btn primary" data-save-interview ${editable ? "" : "disabled"}>保存面试记录</button></div>
    </div>
  </div>

  <div class="panel" style="margin-bottom:12px">
    <div class="panel-head"><div><span class="eyebrow">QUESTION BANK · 15 TOPICS</span><h3>添加问题</h3></div><span class="small dim">${bank.length} questions</span></div>
    <div class="panel-body">
      <div class="filter-chips" style="margin-bottom:10px"><button class="filter-chip ${topic === "all" ? "active" : ""}" data-topic="all">All topics</button>${TOPICS.map((t) => `<button class="filter-chip ${topic === t ? "active" : ""}" data-topic="${esc(t)}">${esc(t)}</button>`).join("")}</div>
      <div class="scroll-y">
        ${bank.map((q) => `<div class="question-card"><div class="row" style="justify-content:space-between"><h4>${esc(q.question)}</h4><button class="link-btn" data-edit-bank="${q.id}">编辑</button></div><div class="question-meta">${badge(q.topic, "teal")}<span class="small dim">ID ${esc(q.id)}</span></div><p><strong>目标：</strong>${esc(q.objective)}</p><div class="probes"><p><strong>追问：</strong></p><ul>${q.probes.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></div><p style="margin-top:5px"><strong>理想证据：</strong>${esc(q.idealEvidence)}</p><p><strong>风险信号：</strong><span class="tone-red">${esc(q.redFlag)}</span></p><button class="btn small" data-add-question="${q.id}" ${used.has(q.id) ? "disabled" : ""} ${editable ? "" : "disabled"}>${used.has(q.id) ? "已加入" : "+ 加入本轮"}</button></div>`).join("")}
      </div>
    </div>
  </div>

  <div class="panel">
    <div class="panel-head"><div><span class="eyebrow">INTERVIEW PLAN · SCORED</span><h3>本轮问题与回答</h3></div><span class="small dim">${(active.questions || []).length} questions</span></div>
    <div class="panel-body">
      ${(active.questions || []).length ? active.questions.map((q) => {
        const bankQ = allBank.find((x) => x.id === q.qid);
        return `<div class="question-card" data-question-card="${q.qid}"><div class="row" style="justify-content:space-between"><h4>${esc(bankQ?.question || q.qid)}</h4><button class="link-btn" data-remove-question="${q.qid}" style="color:var(--red)">移除</button></div><div class="question-meta">${badge(bankQ?.topic || "Question", "teal")}<span class="small dim">${esc(q.qid)}</span></div><div class="answer-block"><label class="field"><span>Answer / evidence</span><textarea class="textarea" data-answer>${esc(q.answer || "")}</textarea></label><div class="row" style="margin-top:8px;justify-content:space-between"><div class="row" style="gap:6px"><span class="small dim">Score</span><div class="score-pills" data-score-group>${[1,2,3,4,5].map((n) => `<button class="score-pill ${q.score === n ? "active" : ""}" data-score-pill>${n}</button>`).join("")}</div></div><input class="input" data-note value="${esc(q.note || "")}" placeholder="证据 / 矛盾点" style="max-width:280px"></div></div></div>`;
      }).join("") : emptyState("本轮还没有问题", "从上方题库添加问题。")}
    </div>
  </div>

  <div class="panel" style="margin-top:12px">
    <div class="panel-head"><div><span class="eyebrow">AI FOLLOW-UP · HUMAN DECIDES</span><h3>追问建议</h3></div><span class="badge tone-violet">AI DRAFT</span></div>
    <div class="panel-body">
      <div class="stack">${Object.entries(FOLLOWUPS).filter(([t]) => t === active.topic || active.questions?.some((q) => bank.find((b) => b.id === q.qid)?.topic === t)).slice(0, 3).flatMap(([t, items]) => items.map((f) => `<div class="split-line"><span>${esc(t)}</span><span class="row" style="gap:6px"><strong>${esc(f)}</strong><button class="link-btn" data-adopt-followup="${esc(f)}">采用</button></span></div>`)).join("") || `<p class="small dim">添加问题后生成追问建议。</p>`}</div>
      <div class="notice" style="margin-top:9px">AI 只给建议，不自动提问、不自动评分。最终评价由人类面试官负责。</div>
    </div>
  </div>`;
}

function avgScore(interview) {
  const scores = (interview.questions || []).map((q) => q.score).filter(Boolean);
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
}
