import { getData, update, audit, canEdit, getUI } from "../store.js";
import { navigate, routeHref } from "../router.js";
import { esc, dataBadge, typeBadge, badge, panel, toast, emptyState, openModal, closeModal, download } from "../ui.js";

const TYPE_OPTIONS = [
  ["", "All types"],
  ["antibody", "Antibody / Biologics"],
  ["multi", "Multi-platform"],
  ["adc", "ADC / XDC"],
  ["cdmo", "CDMO / Peptide"],
  ["global", "Global Pharma"],
];

export function renderCompanies(root) {
  const data = getData();
  const state = { q: "", type: "", region: "", platform: "", dataClass: "", sort: "priority" };
  const regions = [...new Set(data.companies.map((c) => c.region))].sort();

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">TARGET COMPANY MAP · ${data.companies.length} COMPANIES</span>
        <h1>全球 CMC 人才来源公司地图</h1>
        <p class="page-sub">按“能力供给”而不是市值筛选。公司拥有某项技术，不代表员工个人具备该能力；所有能力评分为分析师假设。</p>
      </div>
      <div class="page-actions">
        <button class="btn" data-export-companies>导出公司清单</button>
        <button class="btn primary" data-add-company ${canEdit() ? "" : "disabled"}>+ 新增公司</button>
      </div>
    </div>

    <div class="filter-bar">
      <label class="field grow"><span>Search</span><input class="input" data-filter="q" placeholder="公司名 / 城市 / 摘要"></label>
      <label class="field"><span>Type</span><select class="select" data-filter="type">${TYPE_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
      <label class="field"><span>Region</span><select class="select" data-filter="region"><option value="">All regions</option>${regions.map((r) => `<option>${esc(r)}</option>`).join("")}</select></label>
      <label class="field"><span>Platform</span><select class="select" data-filter="platform"><option value="">All platforms</option><option value="peptide">Peptide</option><option value="adc">ADC</option><option value="antibody">Antibody</option><option value="pdc">PDC</option></select></label>
      <label class="field"><span>Data class</span><select class="select" data-filter="dataClass"><option value="">All data</option><option value="public_hypothesis">Public hypothesis</option><option value="synthetic">Synthetic</option><option value="user_entered">User input</option></select></label>
      <label class="field"><span>Sort</span><select class="select" data-filter="sort"><option value="priority">Priority</option><option value="candidates">Candidates</option><option value="name">Name</option><option value="peptide">Peptide supply</option><option value="global">Global supply</option></select></label>
      <span class="filter-count" id="companyCount"></span>
    </div>

    <div class="company-grid" id="companyGrid"></div>
    <div id="companyEmpty" class="hidden"></div>

    <div class="grid grid-2" style="margin-top:14px">
      ${panel("How to read this map", `<div class="notice"><strong>三层搜索宇宙</strong><br>Tier 1 种子 20 家 → Tier 2 扩展 20–40 家 → Tier 3 多肽/CDMO 能力源 10–15 家。<br><br>公司卡上的“Talent supply”是分析师假设，必须用组织图、候选人和证据验证；不是公司整体能力的自动下推。</div>`, { kicker: "METHOD" })}
      ${panel("Data boundary", `<div class="split-line"><span>Public hypothesis</span><strong>${data.companies.filter((c) => c.dataClass === "public_hypothesis").length}</strong></div><div class="split-line"><span>Synthetic demo</span><strong>${data.companies.filter((c) => c.dataClass === "synthetic").length}</strong></div><div class="split-line"><span>User entered</span><strong>${data.companies.filter((c) => c.dataClass === "user_entered").length}</strong></div><div class="split-line"><span>Verified</span><strong>${data.companies.filter((c) => c.verification === "verified").length}</strong></div><div class="notice warn" style="margin-top:10px">公开信息只能证明“存在”，不能证明“本人负责”。模拟公司仅用于演示。</div>`, { kicker: "DATA CLASS" })}
    </div>
  `;

  const grid = root.querySelector("#companyGrid");
  const empty = root.querySelector("#companyEmpty");
  const count = root.querySelector("#companyCount");

  function filtered() {
    const q = state.q.trim().toLowerCase();
    return data.companies.filter((c) => {
      if (q && !`${c.name} ${c.nameEn} ${c.hq} ${c.summary}`.toLowerCase().includes(q)) return false;
      if (state.type && !c.types.includes(state.type)) return false;
      if (state.region && c.region !== state.region) return false;
      if (state.platform && !c.platforms?.[state.platform]) return false;
      if (state.dataClass && c.dataClass !== state.dataClass) return false;
      return true;
    }).sort((a, b) => {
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
    count.textContent = `${rows.length} / ${data.companies.length} companies`;
    empty.classList.toggle("hidden", rows.length > 0);
    empty.innerHTML = rows.length ? "" : emptyState("没有匹配公司", "调整筛选条件，或新增一家公司。");
    grid.innerHTML = rows.map((c) => {
      const people = data.candidates.filter((x) => x.companyId === c.id).length;
      return `<article class="company-card" data-company-id="${c.id}">
        <div class="company-card-head"><div><h3>${esc(c.name)}</h3><div class="company-sub">${esc(c.nameEn || "")} · ${esc(c.hq)}</div></div><span class="company-mark">${esc(c.name.slice(0, 2))}</span></div>
        <div class="card-badges">${typeBadge(c.primaryType)}${c.synthetic ? badge("SYNTHETIC", "violet") : ""}${c.platforms?.peptide ? badge("PEPTIDE", "amber") : ""}${c.platforms?.adc ? badge("ADC", "orange") : ""}</div>
        <p class="card-summary">${esc(c.summary)}</p>
        <div class="card-bars">${["antibody", "peptide", "commercial"].map((k) => `<div><span>${k}</span><i><b style="width:${c.talentSupply[k]}%"></b></i><em>${c.talentSupply[k]}</em></div>`).join("")}</div>
        <div class="card-meta"><span>${people} candidates · ${c.signals?.length || 0} signals</span><span>${dataBadge(c.dataClass, true)}</span></div>
      </article>`;
    }).join("");
  }

  root.querySelectorAll("[data-filter]").forEach((el) => el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
    state[el.dataset.filter] = el.value;
    paint();
  }));

  grid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-company-id]");
    if (!card) return;
    getUI().selectedCompanyId = card.dataset.companyId;
    navigate(`company-intelligence/${card.dataset.companyId}`);
  });

  root.querySelector("[data-export-companies]")?.addEventListener("click", () => {
    const rows = [["ID", "Company", "Type", "HQ", "Region", "Stage", "Peptide", "ADC", "Candidates", "Data class"]];
    for (const c of filtered()) rows.push([c.id, c.name, c.primaryType, c.hq, c.region, c.stage, c.platforms.peptide ? "Y" : "N", c.platforms.adc ? "Y" : "N", data.candidates.filter((x) => x.companyId === c.id).length, c.dataClass]);
    download("cmc-company-map.csv", rows.map((r) => r.map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")).join("\n"), "text/csv;charset=utf-8");
  });

  root.querySelector("[data-add-company]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法新增", "red");
    openModal({
      title: "新增目标公司",
      body: `<div class="form-grid">
        <label class="field"><span>公司名称 *</span><input class="input" id="newCoName" placeholder="例如：Example Bio"></label>
        <label class="field"><span>英文名</span><input class="input" id="newCoEn"></label>
        <label class="field"><span>类型</span><select class="select" id="newCoType">${TYPE_OPTIONS.slice(1).map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}</select></label>
        <label class="field"><span>总部</span><input class="input" id="newCoHq" placeholder="城市 / 国家"></label>
        <label class="field"><span>地区</span><input class="input" id="newCoRegion" value="中国"></label>
        <label class="field"><span>阶段</span><input class="input" id="newCoStage" value="Clinical"></label>
        <label class="field" style="grid-column:1/-1"><span>摘要</span><textarea class="textarea" id="newCoSummary" placeholder="为什么在目标名单？"></textarea></label>
      </div><div class="notice" style="margin-top:10px">新增记录标记为 USER INPUT；能力评分默认为 3，需后续补证据。</div>`,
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
