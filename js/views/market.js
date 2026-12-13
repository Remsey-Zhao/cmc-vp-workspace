import { getData } from "../store.js";
import { routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, progress, toast, sectionHead } from "../ui.js";
import { barList, funnel, donut } from "../charts.js";

export function renderMarket(root) {
  const data = getData();
  const market = data.market;
  const total = market.tiers[0][1];
  const verified = market.tiers[4][1];
  const state = { peptide: 55, geography: 50, comp: 55, seniority: 60 };

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">MARKET INTELLIGENCE · MODEL, NOT CENSUS</span>
        <h1>人才市场分析</h1>
        <p class="page-sub">区分可检索、资料完整、技术画像匹配、硬门槛与人工核实。搜索结果数量不是全球人才总量。</p>
      </div>
      <div class="page-actions">
        ${dataBadge("prediction")}
        <a class="btn" href="${routeHref("talent")}">Open Talent Discovery</a>
      </div>
    </div>

    <div class="metric-grid" style="grid-template-columns:repeat(5,minmax(0,1fr))">
      <div class="metric"><span class="metric-label">Searchable</span><strong class="metric-value tone-teal">${total.toLocaleString()}</strong><span class="metric-sub">modeled global</span></div>
      <div class="metric"><span class="metric-label">Profile complete</span><strong class="metric-value tone-teal">${market.tiers[1][1].toLocaleString()}</strong><span class="metric-sub">${Math.round((market.tiers[1][1] / total) * 100)}%</span></div>
      <div class="metric"><span class="metric-label">Tech-fit</span><strong class="metric-value tone-amber">${market.tiers[2][1]}</strong><span class="metric-sub">antibody or peptide</span></div>
      <div class="metric"><span class="metric-label">Hard-gate</span><strong class="metric-value tone-orange">${market.tiers[3][1]}</strong><span class="metric-sub">all gates</span></div>
      <div class="metric"><span class="metric-label">Human verified</span><strong class="metric-value tone-green">${verified}</strong><span class="metric-sub">evidence closed</span></div>
    </div>

    <div class="grid grid-2-1" style="margin-top:12px">
      ${panel("Talent supply funnel", funnel(market.tiers.map(([label, value, note]) => ({ label: `${label} · ${note}`, value }))), { kicker: "DO NOT CONFLATE SEARCH COUNTS WITH TOTAL SUPPLY" })}
      ${panel("Regional distribution", donut(market.regions.map(([name, searchable], i) => ({ label: name, value: searchable, color: ["teal", "blue", "violet", "amber", "steel"][i] })), { size: 160, thickness: 16, centerValue: "5", centerLabel: "REGIONS" }), { kicker: "SEARCHABLE SHARE · MODEL" })}
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Segment supply", barList(market.segments.map(([label, value, share]) => ({ label: `${label} · ${share}%`, value, color: label.includes("多肽") ? "amber" : label.includes("双平台") ? "green" : "teal" })), { max: 2600 }), { kicker: "ANTIBODY / PEPTIDE / DUAL" })}
      ${panel("Regional detail", `<div class="table-wrap"><table class="data"><thead><tr><th>Region</th><th>Searchable</th><th>Profile</th><th>Tech-fit</th><th>Verified</th></tr></thead><tbody>${market.regions.map(([name, s, p, t, v]) => `<tr><td><strong>${esc(name)}</strong></td><td class="num">${s}%</td><td class="num">${p}%</td><td class="num">${t}%</td><td class="num">${v}%</td></tr>`).join("")}</tbody></table></div><div class="panel-note">百分比为该区域在模型中的相对供给份额，不是人数。</div>`, { kicker: "REGION SHARE" })}
    </div>

    <div class="grid grid-1-2" style="margin-top:12px">
      ${panel("Supply-demand simulator", `<div class="simulator">
        <div class="sim-row"><span>多肽权重</span><input type="range" id="simPeptide" min="0" max="100" value="55"><strong id="simPeptideV">55%</strong></div>
        <div class="sim-row"><span>地点灵活度</span><input type="range" id="simGeo" min="0" max="100" value="50"><strong id="simGeoV">50%</strong></div>
        <div class="sim-row"><span>薪酬竞争力</span><input type="range" id="simComp" min="0" max="100" value="55"><strong id="simCompV">55%</strong></div>
        <div class="sim-row"><span>资历要求</span><input type="range" id="simSenior" min="0" max="100" value="60"><strong id="simSeniorV">60%</strong></div>
        <div class="sim-result"><strong id="simResult">—</strong><span>modeled qualified pool · range ±30%</span></div>
        <div class="notice warn">这是敏感性模型，不是预测。它只用于和客户讨论“哪些约束最伤池子”，不能作为市场总量。</div>
      </div>`, { kicker: "WHAT-IF" })}
      ${panel("Three scenarios", `<div class="stack">
        <div class="card"><div class="spread"><span class="card-kicker">A · PEPTIDE HARD GATE</span>${badge("NARROW", "red")}</div><p class="card-copy" style="margin-top:5px">治疗性多肽/GLP-1/PDC 工艺或放大为硬门槛。多肽 CDMO/代谢多肽池优先；抗体深度可能妥协。</p><a class="btn small" href="${routeHref("position")}" style="margin-top:7px">Profile B/C</a></div>
        <div class="card"><div class="spread"><span class="card-kicker">B · PEPTIDE AS DIFFERENTIATOR</span>${badge("BALANCED", "teal")}</div><p class="card-copy" style="margin-top:5px">抗体 CMC 全链条为主，多肽是加分项。头部 Biopharma、ADC/XDC、回归人才。</p><a class="btn small" href="${routeHref("position")}" style="margin-top:7px">Profile A/B</a></div>
        <div class="card"><div class="spread"><span class="card-kicker">C · ADJACENT EXPERIENCE</span>${badge("WIDE", "amber")}</div><p class="card-copy" style="margin-top:5px">ADC/偶联/多肽分析/制剂即可。池子最大，但培养期 12–24 个月，不能即插即用。</p><a class="btn small" href="${routeHref("position")}" style="margin-top:7px">Profile A</a></div>
      </div>`, { kicker: "DECISION BRANCHES" })}
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Demand signals", `<div class="list">${[
        ["GLP-1 / 多肽产能扩张", "多肽 CMC 人才需求上升，CDMO 与药企互相挖人。"],
        ["ADC / XDC 交易活跃", "偶联人才溢价；但 ADC ≠ 多肽。"],
        ["BLA / PAI 能力稀缺", "晚期与全球申报是本土人才最大短板。"],
        ["CDMO 产能与价格竞争", "CDMO 高管转甲方意愿上升；需验证 P&L。"],
        ["MNC 中国调整", "外资背景候选人可选性上升；多肽仍少。"],
      ].map(([title, detail]) => `<div class="list-row"><span class="dot tone-amber"></span><div class="list-main"><strong>${esc(title)}</strong><p>${esc(detail)}</p></div><span class="list-side">${badge("待核验", "orange")}</span></div>`).join("")}</div>`, { kicker: "SIGNALS · NOT FACTS" })}
      ${panel("Model assumptions", `<div class="checklist">${market.assumptions.map((a) => `<label><input type="checkbox" checked disabled> ${esc(a)}</label>`).join("")}</div><div class="notice danger" style="margin-top:10px"><strong>禁止：</strong>把 LinkedIn 搜索数、论文作者数、专利发明人数直接当作全球人才总量。所有预测必须展示依据、假设、不确定性与验证状态。</div>`, { kicker: "UNCERTAINTY" })}
    </div>
  `;

  const calc = () => {
    const peptide = Number(root.querySelector("#simPeptide").value);
    const geo = Number(root.querySelector("#simGeo").value);
    const comp = Number(root.querySelector("#simComp").value);
    const senior = Number(root.querySelector("#simSenior").value);
    root.querySelector("#simPeptideV").textContent = `${peptide}%`;
    root.querySelector("#simGeoV").textContent = `${geo}%`;
    root.querySelector("#simCompV").textContent = `${comp}%`;
    root.querySelector("#simSeniorV").textContent = `${senior}%`;
    const peptideFactor = peptide >= 70 ? 0.18 : peptide >= 40 ? 0.45 : 0.78;
    const geoFactor = 0.45 + (geo / 100) * 0.55;
    const compFactor = 0.55 + (comp / 100) * 0.65;
    const seniorFactor = 0.5 + (1 - senior / 100) * 0.5;
    const n = Math.round(4200 * 0.15 * peptideFactor * geoFactor * compFactor * seniorFactor);
    root.querySelector("#simResult").textContent = `~${n.toLocaleString()}`;
  };
  ["simPeptide", "simGeo", "simComp", "simSenior"].forEach((id) => root.querySelector(`#${id}`)?.addEventListener("input", calc));
  calc();
}
