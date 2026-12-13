import { getData, update, audit, canEdit, getUI } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, typeBadge, badge, panel, toast, emptyState, openModal, closeModal, download, icon, localizeTerms } from "../ui.js";
import {
  agentExamples,
  buildCompanyAgentBrief,
  mandateFit,
  parseCompanyQuery,
  selectAgentCompanies,
} from "../company-agent.js";

const TYPE_OPTIONS = [
  ["", "全部类型"],
  ["antibody", "抗体 / 生物药"],
  ["multi", "多平台药企"],
  ["adc", "抗体偶联 / 新型偶联"],
  ["cdmo", "合同研发生产 / 多肽"],
  ["global", "全球药企"],
];

export function renderCompanies(root) {
  const data = getData();
  const state = { q: "", type: "", region: "", platform: "", dataClass: "", sort: "priority", agent: null };
  const regions = [...new Set(data.companies.map((c) => c.region))].sort();
  const examples = agentExamples(data);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">目标公司地图 · ${data.companies.length} 家公司</span>
        <h1>全球 CMC 人才来源公司地图</h1>
        <p class="page-sub">按“能力供给”而不是市值筛选。公司拥有某项技术，不代表员工个人具备该能力；所有能力评分为分析师假设。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-export-companies>导出公司清单</button>
        <button class="btn primary" data-add-company ${canEdit() ? "" : "disabled"}>+ 新增公司</button>
      </div>
    </div>

    <div class="filter-bar agent-filter-bar">
      <form class="field grow agent-search-field" id="companyAgentForm" role="search">
        <span>智能体搜索</span>
        <div class="agent-input-row">
          <span class="agent-search-icon" aria-hidden="true">${icon("search", 14)}</span>
          <input
            id="companyAgentInput"
            class="agent-input"
            data-filter="q"
            type="search"
            autocomplete="off"
            spellcheck="false"
            placeholder="例如：找中国、多肽供给不低于80的公司；或比较两家公司"
            aria-label="CMC 搜寻智能体输入"
          >
          <button class="btn primary small agent-submit" type="submit">分析</button>
        </div>
      </form>
      <label class="field"><span>公司类型</span><select class="select" data-filter="type">${TYPE_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
      <label class="field"><span>地区</span><select class="select" data-filter="region"><option value="">全部地区</option>${regions.map((r) => `<option>${esc(r)}</option>`).join("")}</select></label>
      <label class="field"><span>平台</span><select class="select" data-filter="platform"><option value="">全部平台</option><option value="peptide">多肽</option><option value="adc">抗体偶联</option><option value="antibody">抗体</option><option value="pdc">多肽偶联</option></select></label>
      <label class="field"><span>数据类别</span><select class="select" data-filter="dataClass"><option value="">全部数据</option><option value="fact">公开事实</option><option value="public_hypothesis">公开假设</option><option value="synthetic">模拟数据</option><option value="user_entered">用户录入</option></select></label>
      <label class="field"><span>排序</span><select class="select" data-filter="sort"><option value="priority">优先顺序</option><option value="relevance">智能体相关度</option><option value="candidates">候选人数</option><option value="name">名称</option><option value="peptide">多肽供给</option><option value="global">全球供给</option></select></label>
      <span class="filter-count" id="companyCount"></span>
      <div class="agent-prompts" id="companyAgentPrompts">
        <span class="filter-label">试试</span>
        ${examples.map((example) => `<button class="filter-chip" type="button" data-agent-prompt="${esc(example)}">${esc(example)}</button>`).join("")}
        <span class="agent-local-note">本地推理 · 回车运行 · 可与筛选叠加</span>
      </div>
    </div>

    <div id="companyAgentStale" class="agent-stale-note hidden" role="status">查询已修改；按回车重新运行智能体。</div>
    <section id="companyAgentAnswer" class="panel agent-brief hidden" aria-live="polite" aria-atomic="false"></section>

    <div class="company-grid" id="companyGrid"></div>
    <div id="companyEmpty" class="hidden"></div>

    <div class="grid grid-2" style="margin-top:14px">
      ${panel("如何阅读这张地图", `<div class="notice"><strong>三层搜索宇宙</strong><br>第一层：种子 20 家 → 第二层：扩展 20–40 家 → 第三层：多肽/合同研发生产能力源 10–15 家。<br><br>公司卡上的“人才供给”是分析师假设，必须用组织图、候选人和证据验证；不是公司整体能力的自动下推。</div>`, { kicker: "方法" })}
      ${panel("数据边界", `<div class="split-line"><span>公开事实</span><strong>${data.companies.filter((c) => c.dataClass === "fact").length}</strong></div><div class="split-line"><span>公开假设</span><strong>${data.companies.filter((c) => c.dataClass === "public_hypothesis").length}</strong></div><div class="split-line"><span>模拟数据</span><strong>${data.companies.filter((c) => c.dataClass === "synthetic").length}</strong></div><div class="split-line"><span>用户录入</span><strong>${data.companies.filter((c) => c.dataClass === "user_entered").length}</strong></div><div class="split-line"><span>已验证</span><strong>${data.companies.filter((c) => c.verification === "verified").length}</strong></div><div class="notice warn" style="margin-top:10px">公开信息只能证明“存在”，不能证明“本人负责”。${data.companies.filter((c) => c.dataClass === "synthetic").length ? "模拟公司仅用于演示。" : "60 位真实候选人的当前职位有公开来源；公司组织信息仍需核实。"}</div>`, { kicker: "数据类别" })}
    </div>
  `;

  const grid = root.querySelector("#companyGrid");
  const empty = root.querySelector("#companyEmpty");
  const count = root.querySelector("#companyCount");
  const agentBox = root.querySelector("#companyAgentAnswer");
  const agentInput = root.querySelector("#companyAgentInput");
  const staleNote = root.querySelector("#companyAgentStale");

  function manualState() {
    return { type: state.type, region: state.region, platform: state.platform, dataClass: state.dataClass };
  }

  function filtered() {
    const q = state.q.trim().toLowerCase();
    const agentIndex = state.agent?.order ? new Map(state.agent.order.map((id, index) => [id, index])) : null;
    return data.companies.filter((c) => {
      if (state.agent?.idSet && !state.agent.idSet.has(c.id)) return false;
      if (q && !`${c.name} ${c.nameEn} ${c.hq} ${c.summary}`.toLowerCase().includes(q)) return false;
      if (state.type && !c.types.includes(state.type)) return false;
      if (state.region && c.region !== state.region) return false;
      if (state.platform && !c.platforms?.[state.platform]) return false;
      if (state.dataClass && c.dataClass !== state.dataClass) return false;
      return true;
    }).sort((a, b) => {
      if (state.sort === "relevance") {
        if (agentIndex) {
          const ai = agentIndex.has(a.id) ? agentIndex.get(a.id) : 999;
          const bi = agentIndex.has(b.id) ? agentIndex.get(b.id) : 999;
          if (ai !== bi) return ai - bi;
        }
        return mandateFit(b, data) - mandateFit(a, data);
      }
      if (state.sort === "name") return a.name.localeCompare(b.name, "zh");
      if (state.sort === "peptide") return b.talentSupply.peptide - a.talentSupply.peptide;
      if (state.sort === "global") return b.talentSupply.global - a.talentSupply.global;
      if (state.sort === "priority") {
        const typeOrder = { antibody: 0, multi: 1, adc: 2, cdmo: 3, global: 4 };
        const classOrder = (c) => c.dataClass === "synthetic" ? 2 : c.dataClass === "user_entered" ? 1 : 0;
        return classOrder(a) - classOrder(b) || (typeOrder[a.primaryType] ?? 9) - (typeOrder[b.primaryType] ?? 9) || a.name.localeCompare(b.name, "zh");
      }
      const ac = data.candidates.filter((x) => x.companyId === a.id).length;
      const bc = data.candidates.filter((x) => x.companyId === b.id).length;
      return bc - ac;
    });
  }

  function paint() {
    const rows = filtered();
    const countLabel = `${rows.length} / ${data.companies.length} 家公司${state.agent?.relaxed ? " · 近似结果" : ""}`;
    count.textContent = countLabel;
    empty.classList.toggle("hidden", rows.length > 0);
    empty.innerHTML = rows.length ? "" : emptyState(
      "没有匹配公司",
      state.agent
        ? "智能体条件与手动筛选叠加后没有结果。清除智能体条件，或放宽手动筛选。"
        : "调整筛选条件，或新增一家公司。"
    );
    grid.innerHTML = rows.map((c) => {
      const people = data.candidates.filter((x) => x.companyId === c.id).length;
      return `<article class="company-card" data-company-id="${c.id}">
        <div class="company-card-head"><div><h3>${esc(c.name)}</h3><div class="company-sub">${esc(c.hq)}</div></div><span class="company-mark">${esc(c.name.slice(0, 2))}</span></div>
        <div class="card-badges">${typeBadge(c.primaryType)}${c.synthetic ? badge("模拟数据", "violet") : ""}${c.platforms?.peptide ? badge("多肽", "amber") : ""}${c.platforms?.adc ? badge("抗体偶联", "orange") : ""}</div>
        <p class="card-summary">${esc(localizeTerms(c.summary))}</p>
        <div class="card-bars">${[["antibody", "抗体"], ["peptide", "多肽"], ["commercial", "商业化"]].map(([k, label]) => `<div><span>${label}</span><i><b style="width:${c.talentSupply[k]}%"></b></i><em>${c.talentSupply[k]}</em></div>`).join("")}</div>
        <div class="card-meta"><span>${people} 位候选人 · ${c.signals?.length || 0} 个信号</span><span>${dataBadge(c.dataClass, true)}</span></div>
      </article>`;
    }).join("");
  }

  function agentAnswerHTML(brief) {
    const confidence = Math.max(0, Math.min(100, Number(brief.confidence) || 0));
    const understood = brief.understood.length
      ? brief.understood.map((item) => `<span class="agent-facet"><b>${esc(item.key)}</b>${esc(item.value)}</span>`).join("")
      : `<span class="agent-facet warn">未识别结构化条件</span>`;
    const stats = brief.stats.length
      ? `<div class="agent-stats">${brief.stats.map((item) => `<div class="agent-stat"><span>${esc(item.label)}</span><strong>${esc(item.value)}</strong><em>${esc(item.sub)}</em></div>`).join("")}</div>`
      : "";
    const comparison = brief.comparison ? `<div class="agent-compare"><table><thead><tr><th>维度</th>${brief.comparison.columns.map((column) => `<th><a href="${routeHref("companyIntel", column.id)}">${esc(column.name)}</a></th>`).join("")}</tr></thead><tbody>${brief.comparison.rows.map((row) => `<tr><th>${esc(row.label)}</th>${row.values.map((value, index) => `<td class="${row.best.includes(index) ? "best" : ""}">${esc(value)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : "";
    const sections = brief.sections.map((section, index) => `
      <article class="agent-finding ${section.tone === "warn" ? "warn" : ""}">
        <span class="agent-finding-index">0${index + 1}</span>
        <div>
          <h4>${esc(section.title)}</h4>
          ${section.body ? `<p>${esc(section.body)}</p>` : ""}
          ${section.bullets?.length ? `<ul>${section.bullets.map((bullet) => `<li>${esc(bullet)}</li>`).join("")}</ul>` : ""}
        </div>
      </article>`).join("");
    const matches = brief.matches.length ? `
      <div class="agent-matches">
        <div class="agent-matches-head"><span>智能体候选清单</span><span>按当前排序展示前 ${brief.matches.length} 家</span></div>
        ${brief.matches.map((match) => `<div class="agent-match">
          <div class="agent-match-name">
            <a href="${routeHref("companyIntel", match.id)}">${esc(match.name)}</a>
            <small>${esc(match.hq)} · ${esc(match.region)}</small>
            ${match.reasons.length ? `<span class="agent-reasons">${match.reasons.map((reason) => `<em>${esc(reason)}</em>`).join("")}</span>` : ""}
          </div>
          <div class="agent-match-number"><strong>${Number(match.fit).toFixed(1)}</strong><span>适配分</span></div>
          <div class="agent-match-number"><strong>${match.candidates}</strong><span>候选人</span></div>
          <div class="agent-match-bar"><i style="width:${Math.max(2, Math.min(100, Number(match.fit) || 0))}%"></i></div>
          <div class="agent-match-tags">${typeBadge(match.primaryType)}${dataBadge(match.dataClass, true)}</div>
        </div>`).join("")}
      </div>` : "";
    const scope = brief.scopeNote ? `<div class="agent-scope">${esc(brief.scopeNote)}</div>` : "";
    return `
      <div class="panel-head">
        <div>
          <span class="eyebrow">${esc(brief.modeLabel)}简报 · 本地分析</span>
          <h3>搜寻分析简报</h3>
        </div>
        <div class="panel-actions">
          <span class="agent-conf-inline" title="意图解析置信度，不是数据置信度"><b>${confidence}%</b> 意图</span>
          <button class="btn small" type="button" data-agent-clear>清除条件</button>
          <button class="btn small" type="button" data-agent-reset>重置筛选</button>
        </div>
      </div>
      <div class="panel-body">
        <h3 class="agent-headline">${esc(brief.headline)}</h3>
        <div class="agent-intent"><span class="agent-intent-label">我理解</span>${understood}</div>
        ${stats}
        ${comparison}
        <div class="agent-analysis">
          <div class="agent-findings">${sections}</div>
          <aside class="agent-side">
            <div class="agent-side-box warn"><h4>证据与边界</h4><ul>${brief.caveats.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></div>
            <div class="agent-side-box"><h4>下一步验证</h4><ul>${brief.actions.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></div>
            <div class="agent-side-box"><h4>适配逻辑</h4><p>${esc(brief.mandateLogic)}</p></div>
          </aside>
        </div>
        ${matches}
        <div class="agent-followups"><span class="agent-intent-label">继续追问</span>${brief.followUps.map((item) => `<button class="filter-chip" type="button" data-agent-prompt="${esc(item)}">${esc(item)}</button>`).join("")}</div>
        ${scope}
      </div>
    `;
  }

  function renderAgentAnswer() {
    const prompts = root.querySelector("#companyAgentPrompts");
    if (!state.agent?.brief) {
      agentBox.classList.add("hidden");
      agentBox.innerHTML = "";
      prompts?.classList.remove("hidden");
      return;
    }
    agentBox.innerHTML = agentAnswerHTML(state.agent.brief);
    agentBox.classList.remove("hidden");
    prompts?.classList.add("hidden");
    agentBox.classList.toggle("agent-stale", Boolean(agentInput.value.trim() && agentInput.value.trim() !== state.agent.query));
  }

  function refreshAgentBrief() {
    if (!state.agent) return;
    const rows = filtered();
    state.agent.brief = buildCompanyAgentBrief({
      data,
      parsed: state.agent.parsed,
      rows,
      strictCount: state.agent.strictCount ?? rows.length,
      relaxed: state.agent.relaxed,
      failures: state.agent.failures,
      manual: manualState(),
    });
    renderAgentAnswer();
  }

  function runAgent(rawQuery) {
    const query = String(rawQuery || "").trim();
    if (!query) {
      toast("请输入搜寻任务", "amber");
      agentInput.focus();
      return;
    }
    const previous = state.agent ? {
      ids: state.agent.ids || state.agent.order || [],
      parsed: state.agent.parsed,
      query: state.agent.query,
    } : null;
    const parsed = parseCompanyQuery(query, data, { previous });
    const base = parsed.isFollowUp && previous?.ids?.length
      ? data.companies.filter((company) => previous.ids.includes(company.id))
      : data.companies;
    const selection = selectAgentCompanies(base, parsed, data);

    let ids = null;
    let order = null;
    let strictCount = null;
    let relaxed = false;
    let failures = [];

    if (!parsed.analysisOnly && parsed.hasConstraints) {
      ids = selection.rows.map((company) => company.id);
      order = selection.rows.map((company) => company.id);
      strictCount = selection.strictCount;
      relaxed = selection.relaxed;
      failures = selection.failures;
    }

    state.agent = {
      query,
      parsed,
      ids,
      idSet: ids ? new Set(ids) : null,
      order,
      strictCount,
      relaxed,
      failures,
      brief: null,
    };
    state.q = parsed.keyword || "";
    if (!parsed.analysisOnly) state.sort = "relevance";
    const sortSelect = root.querySelector('[data-filter="sort"]');
    if (sortSelect) sortSelect.value = state.sort;

    const rows = filtered();
    state.agent.brief = buildCompanyAgentBrief({
      data,
      parsed,
      rows,
      strictCount: strictCount ?? rows.length,
      relaxed,
      failures,
      manual: manualState(),
    });

    agentInput.value = query;
    staleNote.classList.add("hidden");
    paint();
    renderAgentAnswer();
  }

  function syncFilterControls() {
    root.querySelectorAll("[data-filter]").forEach((el) => {
      if (el === agentInput) {
        el.value = state.q;
        return;
      }
      el.value = state[el.dataset.filter] || "";
    });
  }

  function resetAgent({ keepManual = false } = {}) {
    state.agent = null;
    state.q = "";
    agentInput.value = "";
    staleNote.classList.add("hidden");
    if (!keepManual) {
      state.type = "";
      state.region = "";
      state.platform = "";
      state.dataClass = "";
      state.sort = "priority";
    } else if (state.sort === "relevance") {
      state.sort = "priority";
    }
    syncFilterControls();
    paint();
    renderAgentAnswer();
    agentInput.focus();
  }

  root.querySelectorAll("[data-filter]").forEach((el) => {
    if (el === agentInput) return;
    el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
      state[el.dataset.filter] = el.value;
      paint();
      refreshAgentBrief();
    });
  });

  agentInput.addEventListener("input", () => {
    state.q = agentInput.value;
    if (state.agent) {
      const stale = agentInput.value.trim() !== state.agent.query;
      staleNote.classList.toggle("hidden", !stale);
      agentBox.classList.toggle("agent-stale", stale);
    }
    paint();
  });

  root.querySelector("#companyAgentForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    runAgent(agentInput.value);
  });

  root.addEventListener("click", (event) => {
    const prompt = event.target.closest("[data-agent-prompt]");
    if (prompt) {
      const text = prompt.dataset.agentPrompt || "";
      agentInput.value = text;
      runAgent(text);
      return;
    }
    if (event.target.closest("[data-agent-clear]")) {
      resetAgent({ keepManual: true });
      return;
    }
    if (event.target.closest("[data-agent-reset]")) {
      resetAgent({ keepManual: false });
    }
  });

  grid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-company-id]");
    if (!card) return;
    getUI().selectedCompanyId = card.dataset.companyId;
    navigate(`company-intelligence/${card.dataset.companyId}`);
  });

  root.querySelector("[data-export-companies]")?.addEventListener("click", () => {
    const rows = [["编号", "公司", "类型", "总部", "地区", "阶段", "多肽", "抗体偶联", "候选人数", "数据类别"]];
    const typeLabel = (value) => TYPE_OPTIONS.find(([key]) => key === value)?.[1] || value;
    const stageText = (value) => String(value || "")
      .replace(/Phase\s*III/gi, "III 期")
      .replace(/Phase\s*II/gi, "II 期")
      .replace(/Commercialization/gi, "商业化")
      .replace(/Clinical/gi, "临床");
    const classLabel = (value) => ({ public_hypothesis: "公开假设", synthetic: "模拟数据", user_entered: "用户录入" }[value] || value);
    for (const c of filtered()) rows.push([c.id, c.name, typeLabel(c.primaryType), c.hq, c.region, stageText(c.stage), c.platforms.peptide ? "是" : "否", c.platforms.adc ? "是" : "否", data.candidates.filter((x) => x.companyId === c.id).length, classLabel(c.dataClass)]);
    download("cmc-公司地图.csv", rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n"), "text/csv;charset=utf-8");
  });

  root.querySelector("[data-add-company]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增", "red");
    openModal({
      title: "新增目标公司",
      body: `<div class="form-grid">
        <label class="field"><span>公司名称 *</span><input class="input" id="newCoName" placeholder="例如：示例生物"></label>
        <label class="field"><span>英文名</span><input class="input" id="newCoEn"></label>
        <label class="field"><span>类型</span><select class="select" id="newCoType">${TYPE_OPTIONS.slice(1).map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
        <label class="field"><span>总部</span><input class="input" id="newCoHq" placeholder="城市 / 国家"></label>
        <label class="field"><span>地区</span><input class="input" id="newCoRegion" value="中国"></label>
        <label class="field"><span>阶段</span><input class="input" id="newCoStage" value="临床"></label>
        <label class="field" style="grid-column:1/-1"><span>摘要</span><textarea class="textarea" id="newCoSummary" placeholder="为什么在目标名单？"></textarea></label>
      </div><div class="notice" style="margin-top:10px">新增记录标记为“用户录入”；能力评分默认为 3，需后续补证据。</div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="createCompany">创建公司</button>`,
      onMount(modal) {
        modal.querySelector("#createCompany").addEventListener("click", () => {
          const name = modal.querySelector("#newCoName").value.trim();
          if (!name) return toast("公司名称必填", "red");
          const id = `org_user_${Date.now()}`;
          update((draft) => {
            draft.companies.push({
              id, name, nameEn: modal.querySelector("#newCoEn").value.trim(),
              types: [modal.querySelector("#newCoType").value], primaryType: modal.querySelector("#newCoType").value,
              hq: modal.querySelector("#newCoHq").value.trim() || "待核实",
              region: modal.querySelector("#newCoRegion").value.trim() || "待核实",
              founded: null, stage: modal.querySelector("#newCoStage").value.trim() || "待核实",
              website: "", summary: modal.querySelector("#newCoSummary").value.trim() || "用户新增，待研究。",
              products: [], platforms: { antibody: false, peptide: false, adc: false, pdc: false },
              sites: [], cdmo: "待核实", orgHead: "待核实", orgFunctions: [],
              signal: "用户新增公司，待研究。", dataClass: "user_entered", verification: "user_entered",
              talentSupply: { antibody: 50, peptide: 50, commercial: 50, global: 50, executive: 50, mobility: 50 },
              cmcScores: { usp: 3, dsp: 3, analytical: 3, formulation: 3, process: 3, scaleup: 3, techtransfer: 3, gmp: 3, commercial: 3, peptide: 3, adc: 3, regcmc: 3 },
              signals: [], synthetic: false,
            });
            audit("company.create", "company", id, `新增公司 ${name}`);
          });
          closeModal();
          toast("公司已新增");
          paint();
        });
      },
    });
  });

  paint();
}
