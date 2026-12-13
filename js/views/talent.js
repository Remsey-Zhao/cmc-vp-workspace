import { getData, getUI, update, audit, canEdit, activeProfile, profileAssessment } from "../store.js";
import { COMPETENCIES, DIMENSIONS, dimensionScores } from "../model.js";
import { navigate, routeHref } from "../router.js";
import { parseCandidates, candidateImportTemplate } from "../candidate-import.js";
import { esc, dataBadge, poolBadge, stageBadge, badge, toast, emptyState, openModal, closeModal, download, confidence, gateBadge, candidateLinks, externalLink } from "../ui.js";

export function renderTalent(root, route) {
  const data = getData();
  const profile = activeProfile();
  const companyById = new Map(data.companies.map((company) => [company.id, company]));
  const state = {
    q: route.query.q || "",
    pool: route.query.pool || "",
    company: route.query.company || "",
    region: route.query.region || "",
    stage: route.query.stage || "",
    peptide: route.query.peptide || "",
    antibody: route.query.antibody || "",
    dataClass: route.query.class || "",
    sort: route.query.sort || "match",
  };
  const regions = [...new Set(data.candidates.map((c) => c.region))].sort();
  const selected = new Set();

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">TALENT DISCOVERY · ${data.candidates.length} CANDIDATES</span>
        <h1>全球 CMC 人才搜索</h1>
        <p class="page-sub">从公司、职位、论文、专利、会议、项目、监管披露与 CDMO 反推候选人。先分组，再验证；不要把“平台经验”当“个人经验”。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-export-talent>导出 CSV</button>
        <button class="btn" data-import-talent ${canEdit() ? "" : "disabled"}>导入人才</button>
        <button class="btn primary" data-add-candidate ${canEdit() ? "" : "disabled"}>+ 新增候选人</button>
      </div>
    </div>

    <div class="filter-bar">
      <label class="field grow"><span>Search</span><input class="input" data-f="q" value="${esc(state.q)}" placeholder="姓名 / 公司 / 职位 / 标签"></label>
      <label class="field"><span>Pool</span><select class="select" data-f="pool"><option value="">All pools</option>${["A", "B", "C"].map((p) => `<option value="${p}" ${state.pool === p ? "selected" : ""}>${p} Pool</option>`).join("")}</select></label>
      <label class="field"><span>Company</span><select class="select" data-f="company"><option value="">All companies</option>${data.companies.map((c) => `<option value="${c.id}" ${state.company === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></label>
      <label class="field"><span>Region</span><select class="select" data-f="region"><option value="">All regions</option>${regions.map((r) => `<option ${state.region === r ? "selected" : ""}>${esc(r)}</option>`).join("")}</select></label>
      <label class="field"><span>Stage</span><select class="select" data-f="stage"><option value="">All stages</option>${["researching", "longlist", "contacted", "interview", "shortlist", "recommended", "offer", "onboard"].map((s) => `<option value="${s}" ${state.stage === s ? "selected" : ""}>${s}</option>`).join("")}</select></label>
      <label class="field"><span>Peptide</span><select class="select" data-f="peptide"><option value="">Any</option><option value="3" ${state.peptide === "3" ? "selected" : ""}>≥ 3 / 5</option><option value="4" ${state.peptide === "4" ? "selected" : ""}>≥ 4 / 5</option></select></label>
      <label class="field"><span>Antibody</span><select class="select" data-f="antibody"><option value="">Any</option><option value="3" ${state.antibody === "3" ? "selected" : ""}>≥ 3 / 5</option><option value="4" ${state.antibody === "4" ? "selected" : ""}>≥ 4 / 5</option></select></label>
      <label class="field"><span>Data</span><select class="select" data-f="dataClass"><option value="">All data</option><option value="fact" ${state.dataClass === "fact" ? "selected" : ""}>Public fact</option><option value="public_hypothesis" ${state.dataClass === "public_hypothesis" ? "selected" : ""}>Public hypothesis</option><option value="synthetic" ${state.dataClass === "synthetic" ? "selected" : ""}>Synthetic</option><option value="user_entered" ${state.dataClass === "user_entered" ? "selected" : ""}>User input</option></select></label>
      <label class="field"><span>Sort</span><select class="select" data-f="sort"><option value="match" ${state.sort === "match" ? "selected" : ""}>Match</option><option value="name" ${state.sort === "name" ? "selected" : ""}>Name</option><option value="evidence" ${state.sort === "evidence" ? "selected" : ""}>Evidence</option><option value="stage" ${state.sort === "stage" ? "selected" : ""}>Stage</option></select></label>
      <span class="filter-count" id="talentCount"></span>
    </div>

    <div class="filter-chips" style="margin-bottom:10px">
      <span class="small dim">SAVED SEARCHES</span>
      <button class="filter-chip" data-saved="A">A Pool 双平台</button>
      <button class="filter-chip" data-saved="B">B Pool 抗体强</button>
      <button class="filter-chip" data-saved="C">C Pool 多肽强</button>
      <button class="filter-chip" data-saved="fact">真实候选人</button>
      <button class="filter-chip" data-saved="public">Public hypotheses</button>
      <button class="filter-chip" data-saved="synthetic">Synthetic demo</button>
      <button class="filter-chip" data-saved="clear">Clear</button>
    </div>

    <div class="panel">
      <div class="panel-head"><div><span class="eyebrow">CANDIDATE LONG LIST</span><h3>搜索结果</h3></div><div class="panel-actions"><span class="small dim" id="bulkInfo">未选择</span><button class="btn small" data-bulk-longlist>加入长名单</button><button class="btn small" data-bulk-export>导出选中</button></div></div>
      <div class="table-wrap">
        <table class="data candidate-table">
          <thead><tr><th style="width:28px"><input type="checkbox" data-select-all></th><th>Candidate</th><th>Current role</th><th>Pool</th><th>Match</th><th>Gates</th><th>Ab</th><th>Pep</th><th>Evidence</th><th>Stage</th><th>Data</th></tr></thead>
          <tbody id="talentBody"></tbody>
        </table>
      </div>
    </div>

    <div class="grid grid-3" style="margin-top:12px">
      <div class="card"><span class="card-kicker">A POOL</span><div class="kpi-inline" style="margin-top:8px"><div><strong>${data.candidates.filter((c) => c.pool === "A").length}</strong><span>Antibody + peptide</span></div></div><p class="card-copy" style="margin-top:8px">双平台优先；必须验证多肽是治疗性多肽，不是 ADC/偶联。</p></div>
      <div class="card"><span class="card-kicker">B POOL</span><div class="kpi-inline" style="margin-top:8px"><div><strong>${data.candidates.filter((c) => c.pool === "B").length}</strong><span>Antibody first</span></div></div><p class="card-copy" style="margin-top:8px">抗体强、多肽可迁移；适合 Profile A。</p></div>
      <div class="card"><span class="card-kicker">C POOL</span><div class="kpi-inline" style="margin-top:8px"><div><strong>${data.candidates.filter((c) => c.pool === "C").length}</strong><span>Peptide / CDMO</span></div></div><p class="card-copy" style="margin-top:8px">多肽强、抗体或甲方经营待补；适合硬门槛画像。</p></div>
    </div>
  `;

  const body = root.querySelector("#talentBody");
  const count = root.querySelector("#talentCount");
  const bulkInfo = root.querySelector("#bulkInfo");

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return data.candidates.filter((c) => {
      if (q && !`${c.name} ${c.nameEn} ${c.company} ${c.title} ${c.tags.join(" ")}`.toLowerCase().includes(q)) return false;
      if (state.pool && c.pool !== state.pool) return false;
      if (state.company && c.companyId !== state.company) return false;
      if (state.region && c.region !== state.region) return false;
      if (state.stage && c.stage !== state.stage) return false;
      if (state.dataClass && c.dataClass !== state.dataClass) return false;
      if (state.peptide && (c.scores?.therapeutic_peptide?.level || 1) < Number(state.peptide)) return false;
      if (state.antibody && (c.scores?.dsp?.level || 1) < Number(state.antibody)) return false;
      return true;
    }).sort((a, b) => {
      if (state.sort === "name") return a.name.localeCompare(b.name, "zh");
      if (state.sort === "evidence") return b.evidenceIds.length - a.evidenceIds.length;
      if (state.sort === "stage") return a.stage.localeCompare(b.stage);
      return profileAssessment(b, profile.id).overall - profileAssessment(a, profile.id).overall;
    });
  }

  function paint() {
    const rows = filtered();
    count.textContent = `${rows.length} / ${data.candidates.length}`;
    body.innerHTML = rows.length ? rows.map((c) => {
      const a = profileAssessment(c, profile.id);
      return `<tr data-candidate-row="${c.id}">
        <td><input type="checkbox" data-select="${c.id}" ${selected.has(c.id) ? "checked" : ""}></td>
        <td><div class="person-cell"><span class="avatar">${esc(c.name.slice(0, 2).toUpperCase())}</span><div><strong>${esc(c.name)}</strong><small>${esc(c.region)} · ${esc(c.pool)} pool</small><div class="person-links">${candidateLinks(c, companyById.get(c.companyId)).slice(0, 3).map((link) => externalLink(link, "link-chip")).join("")}</div></div></div></td>
        <td><strong>${esc(c.title)}</strong><div class="small dim">${esc(c.company)}</div></td>
        <td>${poolBadge(c.pool)}</td>
        <td><div class="match-cell"><span class="score">${a.overall.toFixed(1)}</span><span class="match-bar"><i style="width:${a.overall}%"></i></span></div></td>
        <td>${gateBadge(a)}</td>
        <td class="num">${c.scores?.dsp?.level || "—"}</td>
        <td class="num">${c.scores?.therapeutic_peptide?.level || "—"}</td>
        <td>${confidence(Math.min(1, c.evidenceIds.length / 4))}</td>
        <td>${stageBadge(c.stage)}</td>
        <td>${dataBadge(c.dataClass, true)}</td>
      </tr>`;
    }).join("") : `<tr><td colspan="11">${emptyState("没有匹配候选人", "调整筛选条件，或新增候选人。")}</td></tr>`;
    body.querySelectorAll("[data-candidate-row]").forEach((row) => row.addEventListener("click", (event) => {
      if (event.target.closest("input, a")) return;
      navigate(`candidate/${row.dataset.candidateRow}`);
    }));
    body.querySelectorAll("[data-select]").forEach((box) => box.addEventListener("change", () => {
      if (box.checked) selected.add(box.dataset.select); else selected.delete(box.dataset.select);
      bulkInfo.textContent = selected.size ? `已选 ${selected.size}` : "未选择";
    }));
    root.querySelector("[data-select-all]").checked = rows.length > 0 && rows.every((c) => selected.has(c.id));
  }

  root.querySelectorAll("[data-f]").forEach((el) => el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
    state[el.dataset.f] = el.value;
    paint();
  }));

  root.querySelector("[data-select-all]")?.addEventListener("change", (event) => {
    const rows = filtered();
    if (event.target.checked) rows.forEach((c) => selected.add(c.id)); else selected.clear();
    paint();
    bulkInfo.textContent = selected.size ? `已选 ${selected.size}` : "未选择";
  });

  root.querySelectorAll("[data-saved]").forEach((btn) => btn.addEventListener("click", () => {
    const saved = btn.dataset.saved;
    Object.assign(state, { q: "", pool: "", company: "", region: "", stage: "", peptide: "", antibody: "", dataClass: "", sort: "match" });
    if (saved === "A") state.pool = "A";
    if (saved === "B") state.pool = "B";
    if (saved === "C") state.pool = "C";
    if (saved === "fact") state.dataClass = "fact";
    if (saved === "public") state.dataClass = "public_hypothesis";
    if (saved === "synthetic") state.dataClass = "synthetic";
    root.querySelectorAll("[data-f]").forEach((el) => { el.value = state[el.dataset.f] || ""; });
    paint();
  }));

  root.querySelector("[data-bulk-longlist]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法修改", "red");
    if (!selected.size) return toast("请先选择候选人", "amber");
    update((draft) => {
      for (const c of draft.candidates) if (selected.has(c.id) && c.stage === "researching") c.stage = "longlist";
      audit("candidate.bulk.longlist", "candidate", [...selected].join(","), `批量加入长名单 ${selected.size} 人`);
    });
    toast(`已将 ${selected.size} 人加入长名单`);
  });

  root.querySelector("[data-bulk-export]")?.addEventListener("click", () => {
    const rows = filtered().filter((c) => !selected.size || selected.has(c.id));
    exportRows(rows, profile.id);
  });

  root.querySelector("[data-export-talent]")?.addEventListener("click", () => exportRows(filtered(), profile.id));

  root.querySelector("[data-add-candidate]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增", "red");
    openModal({
      title: "新增候选人",
      wide: true,
      body: `<div class="form-grid">
        <label class="field"><span>姓名 *</span><input class="input" id="newName" placeholder="候选人姓名"></label>
        <label class="field"><span>当前公司</span><select class="select" id="newCompany">${data.companies.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
        <label class="field"><span>当前职位</span><input class="input" id="newTitle" placeholder="例如：VP, CMC"></label>
        <label class="field"><span>地区</span><input class="input" id="newRegion" value="中国"></label>
        <label class="field"><span>Pool</span><select class="select" id="newPool"><option value="A">A · 双平台</option><option value="B" selected>B · 抗体优先</option><option value="C">C · 多肽优先</option></select></label>
        <label class="field"><span>Stage</span><select class="select" id="newStage"><option value="researching">Researching</option><option value="longlist" selected>Longlist</option></select></label>
        <label class="field" style="grid-column:1/-1"><span>来源 / 备注</span><textarea class="textarea" id="newNote" placeholder="例如：会议演讲 + 专利发明人；待核实"></textarea></label>
      </div><div class="notice" style="margin-top:10px">新增记录标记为 USER INPUT；能力评分为初始 2/5，必须补证据后才能用于推荐。</div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn primary" id="createCandidate">创建候选人</button>`,
      onMount(modal) {
        modal.querySelector("#createCandidate").addEventListener("click", () => {
          const name = modal.querySelector("#newName").value.trim();
          if (!name) return toast("姓名必填", "red");
          const companyId = modal.querySelector("#newCompany").value;
          const company = getData().companies.find((c) => c.id === companyId);
          const id = `cnd_user_${Date.now()}`;
          const evidenceId = `evd_user_${Date.now()}`;
          update((draft) => {
            const scores = {};
            for (const c of COMPETENCIES) scores[c.key] = { level: 2, confidence: 0.5, evidenceIds: [evidenceId], status: "pending", note: "用户录入初判，待验证。" };
            draft.candidates.push({
              id, personId: id, name, nameEn: "", companyId, company: company?.name || "待核实",
              title: modal.querySelector("#newTitle").value.trim() || "待核实", region: modal.querySelector("#newRegion").value.trim(),
              country: "", years: null, education: "待核实", currentSince: "待核实",
              headline: "用户新增候选人", summary: modal.querySelector("#newNote").value || "用户录入，待研究。",
              dataClass: "user_entered", verification: "user_entered", pool: modal.querySelector("#newPool").value,
              stage: modal.querySelector("#newStage").value, tags: ["用户录入"], career: [], projects: [],
              scores, dimensions: {},
              leadership: { teamSize: null, budget: null, locations: "", cdmo: null, manufacturing: null, quality: null, crossFunctional: null, global: null, note: "待核实" },
              evidenceIds: [evidenceId], outreachStatus: "not_contacted", contactLog: [], interviews: [],
              notes: "", nextAction: "补充证据", sourcePath: ["用户录入"], synthetic: false,
            });
            draft.evidence.push({
              id: evidenceId, candidateId: id, companyId, source: "用户录入", url: "", publicationDate: "",
              accessDate: new Date().toISOString().slice(0, 10), originalText: `用户新增候选人 ${name}，${modal.querySelector("#newTitle").value} @ ${company?.name}`,
              language: "zh", type: "user_input", status: "pending", confidence: 0.5, reviewer: "未审核",
              verificationDate: "", dataClass: "user_entered", note: "用户录入，待核验。",
            });
            audit("candidate.create", "candidate", id, `新增候选人 ${name}`);
          });
          closeModal();
          toast("候选人已新增");
        });
      },
    });
  });

  function importCandidateRows(rows) {
    const stamp = Date.now();
    const stats = { added: 0, updated: 0, companies: 0 };
    const key = (value) => String(value || "").trim().toLowerCase().replace(/\s+/g, "");
    update((draft) => {
      const companyMap = new Map();
      for (const company of draft.companies) {
        if (company.name) companyMap.set(key(company.name), company);
        if (company.nameEn) companyMap.set(key(company.nameEn), company);
      }

      rows.forEach((row, index) => {
        let company = companyMap.get(key(row.company));
        if (!company && row.company && row.company !== "待核实") {
          company = {
            id: `org_imp_${stamp}_${index}`,
            name: row.company, nameEn: "",
            types: ["multi"], primaryType: "multi",
            hq: row.region || "待核实", region: row.region || "待核实",
            founded: null, stage: "待核实", website: "",
            summary: "通过人才导入创建；公司信息待补。",
            products: [], platforms: { antibody: false, peptide: false, adc: false, pdc: false },
            sites: [], cdmo: "待核实", orgHead: "待核实", orgFunctions: [],
            signal: "人才导入创建，待补公司证据。",
            dataClass: "user_entered", verification: "user_entered",
            talentSupply: { antibody: 50, peptide: 50, commercial: 50, global: 50, executive: 50, mobility: 50 },
            cmcScores: { usp: 3, dsp: 3, analytical: 3, formulation: 3, process: 3, scaleup: 3, techtransfer: 3, gmp: 3, commercial: 3, peptide: 3, adc: 3, regcmc: 3 },
            signals: [], synthetic: false,
          };
          draft.companies.push(company);
          companyMap.set(key(company.name), company);
          stats.companies += 1;
        }
        if (!company) {
          company = draft.companies.find((item) => item.name === "待核实") || null;
        }
        if (!company) {
          company = {
            id: `org_imp_${stamp}_${index}`,
            name: "待核实", nameEn: "",
            types: ["multi"], primaryType: "multi",
            hq: row.region || "待核实", region: row.region || "待核实",
            founded: null, stage: "待核实", website: "",
            summary: "人才导入创建；公司待核实。",
            products: [], platforms: { antibody: false, peptide: false, adc: false, pdc: false },
            sites: [], cdmo: "待核实", orgHead: "待核实", orgFunctions: [],
            signal: "人才导入创建，待补公司证据。",
            dataClass: "user_entered", verification: "user_entered",
            talentSupply: { antibody: 50, peptide: 50, commercial: 50, global: 50, executive: 50, mobility: 50 },
            cmcScores: { usp: 3, dsp: 3, analytical: 3, formulation: 3, process: 3, scaleup: 3, techtransfer: 3, gmp: 3, commercial: 3, peptide: 3, adc: 3, regcmc: 3 },
            signals: [], synthetic: false,
          };
          draft.companies.push(company);
          companyMap.set(key(company.name), company);
          stats.companies += 1;
        }

        const existing = draft.candidates.find((candidate) => (
          key(candidate.name) === key(row.name)
          && (candidate.companyId === company.id || key(candidate.company) === key(company.name))
        ));
        if (existing) {
          if (row.title && row.title !== "待核实") {
            existing.title = row.title;
            existing.headline = `${row.title} · ${existing.company}`;
          }
          if (row.region && row.region !== "待核实") existing.region = row.region;
          if (row.linkedinUrl) existing.linkedinUrl = row.linkedinUrl;
          if (row.sourceUrl) existing.sourceUrl = row.sourceUrl;
          if (row.email) existing.email = row.email;
          if (row.notes) existing.notes = row.notes;
          const duplicate = draft.evidence.find((item) => item.candidateId === existing.id
            && item.source === row.source && (item.url || "") === (row.sourceUrl || ""));
          if (!duplicate) {
            const evidenceId = `evd_imp_${stamp}_${index}`;
            draft.evidence.push({
              id: evidenceId, candidateId: existing.id, companyId: company.id,
              source: row.source || "用户导入", url: row.sourceUrl || "",
              publicationDate: "", accessDate: new Date().toISOString().slice(0, 10),
              originalText: `${row.name} — ${row.title || existing.title} @ ${company.name}。${row.notes || "用户导入补充。"}`,
              language: "zh", type: "user_input", status: "pending", confidence: 0.5,
              reviewer: "未审核", verificationDate: "", dataClass: "user_entered",
              note: "用户导入，待核验。",
            });
            existing.evidenceIds.push(evidenceId);
          }
          stats.updated += 1;
          return;
        }

        const candidateId = `cnd_imp_${stamp}_${index}`;
        const evidenceId = `evd_imp_${stamp}_${index}`;
        const scores = {};
        for (const competency of COMPETENCIES) {
          scores[competency.key] = {
            level: 2, confidence: 0.5, evidenceIds: [evidenceId],
            status: "pending", note: "导入初判，待验证。",
          };
        }
        const imported = {
          id: candidateId, personId: candidateId,
          name: row.name, nameEn: row.nameEn || "",
          companyId: company.id, company: company.name,
          title: row.title || "待核实", region: row.region || company.region || "待核实",
          country: "", years: null, education: "待核实", currentSince: "待核实",
          headline: `${row.title || "待核实"} · ${company.name}`,
          summary: row.notes || `用户导入：${row.title || "待核实"} @ ${company.name}；履历与职责待核实。`,
          dataClass: "user_entered", verification: "user_entered",
          pool: row.pool || "unassigned", stage: row.stage || "researching",
          tags: ["用户导入", "待核实"],
          career: row.title && row.title !== "待核实" ? [{
            id: `car_imp_${stamp}_${index}`, companyId: company.id, company: company.name,
            title: row.title, start: "待核实", end: "至今", current: true,
            scope: "待核实", achievements: [], evidenceIds: [evidenceId], verification: "user_entered",
          }] : [],
          projects: [], scores, dimensions: dimensionScores({ scores }),
          leadership: { teamSize: null, budget: null, locations: row.region || "", cdmo: null, manufacturing: null, quality: null, crossFunctional: null, global: null, note: "待核实" },
          evidenceIds: [evidenceId], outreachStatus: "not_contacted", contactLog: [], interviews: [],
          notes: row.notes || "", nextAction: "核验履历与职责",
          sourcePath: ["用户导入", row.source || "文件导入"],
          linkedinUrl: row.linkedinUrl || "", sourceUrl: row.sourceUrl || "", email: row.email || "",
          synthetic: false,
        };
        draft.candidates.push(imported);
        draft.evidence.push({
          id: evidenceId, candidateId, companyId: company.id,
          source: row.source || "用户导入", url: row.sourceUrl || "",
          publicationDate: "", accessDate: new Date().toISOString().slice(0, 10),
          originalText: `${row.name} — ${row.title || "待核实"} @ ${company.name}。${row.notes || "用户导入。"}`,
          language: "zh", type: "user_input", status: "pending", confidence: 0.5,
          reviewer: "未审核", verificationDate: "", dataClass: "user_entered",
          note: "用户导入，待核验。",
        });
        stats.added += 1;
      });
      audit("candidate.import", "candidate", `${stamp}`, `导入候选人：新增 ${stats.added}，更新 ${stats.updated}，新增公司 ${stats.companies}`);
    });
    return stats;
  }

  root.querySelector("[data-import-talent]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法导入", "red");
    openModal({
      title: "导入人才信息",
      wide: true,
      body: `<div class="notice"><strong>支持 CSV / JSON。</strong> 必填“姓名”；建议包含公司、职位、地区、领英主页、来源、来源链接与备注。链接只接受 http/https；重复的“姓名 + 公司”会更新现有候选人，其余新增为“用户录入”。</div>
        <div class="import-file-row">
          <span class="field-label">选择文件</span>
          <input type="file" id="importFile" accept=".csv,.json,text/csv,application/json" hidden>
          <button class="btn" type="button" id="importPickFile">选择 CSV / JSON 文件</button>
          <span class="small dim" id="importFileName">未选择文件</span>
        </div>
        <label class="field" style="margin-top:10px"><span>或粘贴 CSV / JSON</span><textarea class="textarea" id="importText" placeholder="姓名,公司,职位,地区,领英主页,来源,来源链接,备注&#10;张三,示例生物,CMC 副总裁,中国,https://www.linkedin.com/in/...,公司官网,https://...,会议演讲"></textarea></label>
        <div id="importPreview" class="import-preview"><p class="small dim">选择文件或粘贴内容后预览。</p></div>`,
      actions: `<button class="btn ghost" data-action="modal-close">取消</button><button class="btn" type="button" id="downloadImportTemplate">下载模板</button><button class="btn primary" type="button" id="runImport" disabled>导入</button>`,
      onMount(modal) {
        let parsed = { rows: [], errors: [] };
        const fileInput = modal.querySelector("#importFile");
        const pickButton = modal.querySelector("#importPickFile");
        const fileName = modal.querySelector("#importFileName");
        const textArea = modal.querySelector("#importText");
        const preview = modal.querySelector("#importPreview");
        const runButton = modal.querySelector("#runImport");

        function renderPreview() {
          const errors = parsed.errors.length ? `<div class="notice warn"><strong>提示</strong><br>${parsed.errors.slice(0, 6).map(esc).join("<br>")}</div>` : "";
          const rows = parsed.rows.length ? `<div class="table-wrap" style="margin-top:8px"><table class="data"><thead><tr><th>姓名</th><th>公司</th><th>职位</th><th>来源</th></tr></thead><tbody>${parsed.rows.slice(0, 6).map((row) => `<tr><td>${esc(row.name)}</td><td>${esc(row.company)}</td><td>${esc(row.title)}</td><td>${esc(row.source)}</td></tr>`).join("")}</tbody></table></div>${parsed.rows.length > 6 ? `<p class="small dim">仅展示前 6 行，共 ${parsed.rows.length} 行。</p>` : ""}` : "";
          preview.innerHTML = `${errors}<p class="small dim">识别到 ${parsed.rows.length} 行有效数据${parsed.errors.length ? `，${parsed.errors.length} 条提示` : ""}。</p>${rows}`;
          runButton.disabled = parsed.rows.length === 0;
        }

        function parseText(text, filename = "") {
          parsed = parseCandidates(text, filename);
          renderPreview();
        }

        pickButton.addEventListener("click", () => fileInput.click());
        fileInput.addEventListener("change", async () => {
          const file = fileInput.files?.[0];
          if (!file) return;
          fileName.textContent = file.name;
          try {
            const text = await file.text();
            textArea.value = text;
            parseText(text, file.name);
          } catch (error) {
            toast(`文件读取失败：${error.message}`, "red");
          }
        });
        textArea.addEventListener("input", () => parseText(textArea.value));
        modal.querySelector("#downloadImportTemplate").addEventListener("click", () => {
          download("cmc-人才导入模板.csv", candidateImportTemplate(), "text/csv;charset=utf-8");
        });
        runButton.addEventListener("click", () => {
          if (!parsed.rows.length) return toast("没有可导入的数据", "amber");
          const stats = importCandidateRows(parsed.rows);
          closeModal();
          toast(`导入完成：新增 ${stats.added}，更新 ${stats.updated}，新增公司 ${stats.companies}`, "green");
        });
      },
    });
  });

  paint();
}

function exportRows(rows, profileId) {
  const header = ["ID", "Name", "Company", "Title", "Region", "Pool", "Stage", "Match", "Gates", "Evidence", "Data class"];
  const body = rows.map((c) => {
    const a = profileAssessment(c, profileId);
    return [c.id, c.name, c.company, c.title, c.region, c.pool, c.stage, a.overall.toFixed(1), a.gatesVerified ? "PASS" : a.gatesPass ? "INFERRED" : "GAP", c.evidenceIds.length, c.dataClass];
  });
  download("cmc-candidates.csv", [header, ...body].map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n"), "text/csv;charset=utf-8");
}
