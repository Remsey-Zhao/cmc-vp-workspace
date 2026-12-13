export const DIMENSIONS = [
  { key: "antibody", label: "Antibody CMC", short: "抗体 CMC", defaultWeight: 30 },
  { key: "peptide", label: "Peptide Experience", short: "多肽经验", defaultWeight: 20 },
  { key: "lifecycle", label: "CMC Lifecycle", short: "CMC 生命周期", defaultWeight: 15 },
  { key: "manufacturing", label: "Manufacturing & GMP", short: "制造与 GMP", defaultWeight: 10 },
  { key: "global", label: "Global Regulatory", short: "全球申报", defaultWeight: 10 },
  { key: "leadership", label: "Executive Leadership", short: "高管领导力", defaultWeight: 15 },
  { key: "fit", label: "Strategic Fit", short: "战略匹配", defaultWeight: 5 },
];

export const COMPETENCIES = [
  { key: "usp", label: "USP / 上游工艺", dim: "antibody" },
  { key: "dsp", label: "DSP / 下游纯化", dim: "antibody" },
  { key: "analytical", label: "分析开发", dim: "antibody" },
  { key: "formulation", label: "制剂开发", dim: "antibody" },
  { key: "process", label: "工艺开发", dim: "antibody" },
  { key: "scaleup", label: "放大", dim: "antibody" },
  { key: "techtransfer", label: "技术转移", dim: "antibody" },
  { key: "gmp", label: "GMP 生产", dim: "antibody" },
  { key: "commercial", label: "商业化生产", dim: "antibody" },
  { key: "therapeutic_peptide", label: "治疗性多肽", dim: "peptide" },
  { key: "peptide_process", label: "多肽工艺", dim: "peptide" },
  { key: "peptide_purification", label: "多肽纯化", dim: "peptide" },
  { key: "peptide_analytical", label: "多肽分析", dim: "peptide" },
  { key: "peptide_formulation", label: "多肽制剂", dim: "peptide" },
  { key: "peptide_gmp", label: "多肽 GMP", dim: "peptide" },
  { key: "pdc", label: "PDC", dim: "peptide" },
  { key: "adc", label: "ADC", dim: "peptide" },
  { key: "ind", label: "IND / 早期临床", dim: "lifecycle" },
  { key: "late_stage", label: "晚期临床", dim: "lifecycle" },
  { key: "bla", label: "BLA / MAA", dim: "lifecycle" },
  { key: "post_approval", label: "上市后变更", dim: "lifecycle" },
  { key: "msat", label: "MSAT", dim: "manufacturing" },
  { key: "supply", label: "供应链", dim: "manufacturing" },
  { key: "cogs", label: "COGS / 成本", dim: "manufacturing" },
  { key: "fda_ema", label: "FDA / EMA", dim: "global" },
  { key: "pai", label: "PAI 检查", dim: "global" },
  { key: "global_ops", label: "全球运营", dim: "global" },
  { key: "org_design", label: "组织设计", dim: "leadership" },
  { key: "team_building", label: "团队建设", dim: "leadership" },
  { key: "budget", label: "预算责任", dim: "leadership" },
  { key: "cdmo_mgmt", label: "CDMO 管理", dim: "leadership" },
  { key: "cross_functional", label: "跨部门领导", dim: "leadership" },
  { key: "crisis", label: "危机管理", dim: "leadership" },
  { key: "location", label: "地点匹配", dim: "fit" },
  { key: "mobility", label: "流动性", dim: "fit" },
  { key: "comp", label: "薪酬匹配", dim: "fit" },
  { key: "mission", label: "使命匹配", dim: "fit" },
];

export const SUB_WEIGHTS = {
  antibody: { usp: 1, dsp: 1, analytical: 1, formulation: 1, process: 1, scaleup: 1, techtransfer: 1, gmp: 1, commercial: 1 },
  peptide: { therapeutic_peptide: 4, peptide_process: 2, peptide_purification: 2, peptide_analytical: 1, peptide_formulation: 1, peptide_gmp: 2, pdc: 1, adc: 0.5 },
  lifecycle: { ind: 1, late_stage: 1, bla: 1, post_approval: 1 },
  manufacturing: { gmp: 1, commercial: 1, msat: 1, supply: 1, cogs: 1 },
  global: { fda_ema: 1, pai: 1, global_ops: 1 },
  leadership: { org_design: 1, team_building: 1, budget: 1, cdmo_mgmt: 1, cross_functional: 1, crisis: 1 },
  fit: { location: 1, mobility: 1, comp: 1, mission: 1 },
};

export const STAGES = [
  { key: "researching", label: "Researching", zh: "研究中", color: "gray" },
  { key: "longlist", label: "Longlist", zh: "长名单", color: "steel" },
  { key: "contacted", label: "Contacted", zh: "已联系", color: "amber" },
  { key: "interview", label: "Interview", zh: "面试中", color: "violet" },
  { key: "shortlist", label: "Shortlist", zh: "短名单", color: "teal" },
  { key: "recommended", label: "Recommended", zh: "已推荐", color: "green" },
  { key: "offer", label: "Offer", zh: "Offer", color: "orange" },
  { key: "onboard", label: "Onboard", zh: "已入职", color: "blue" },
  { key: "not_interested", label: "Not Interested", zh: "无意向", color: "red" },
];

export const OUTREACH_STATUS = [
  { key: "not_contacted", label: "Not Contacted", zh: "未联系", color: "gray" },
  { key: "researching", label: "Researching", zh: "研究中", color: "steel" },
  { key: "ready", label: "Ready for Outreach", zh: "可触达", color: "amber" },
  { key: "draft_created", label: "Draft Created", zh: "草稿", color: "violet" },
  { key: "approved", label: "Approved", zh: "已批准", color: "teal" },
  { key: "contacted", label: "Contacted", zh: "已联系", color: "blue" },
  { key: "responded", label: "Responded", zh: "已回复", color: "green" },
  { key: "meeting_scheduled", label: "Meeting Scheduled", zh: "已约面", color: "green" },
  { key: "in_discussion", label: "In Discussion", zh: "深入沟通", color: "teal" },
  { key: "not_interested", label: "Not Interested", zh: "无意向", color: "red" },
  { key: "on_hold", label: "On Hold", zh: "暂缓", color: "orange" },
];

export const EVIDENCE_STATUS = [
  { key: "verified", label: "Verified", zh: "已验证", color: "green", weight: 1 },
  { key: "multi_source", label: "Multi-source", zh: "多源支持", color: "teal", weight: 0.85 },
  { key: "partial", label: "Partially Supported", zh: "部分支持", color: "amber", weight: 0.6 },
  { key: "pending", label: "Pending Verification", zh: "待核实", color: "orange", weight: 0.35 },
  { key: "unknown", label: "Unknown", zh: "未知", color: "gray", weight: 0.1 },
  { key: "conflicting", label: "Conflicting Evidence", zh: "证据冲突", color: "red", weight: 0.2 },
  { key: "synthetic", label: "Synthetic Demo", zh: "模拟数据", color: "violet", weight: 0.99 },
];

export const DATA_CLASS = {
  public_hypothesis: { label: "PUBLIC HYPOTHESIS", zh: "公开来源假设", color: "amber", note: "公开来源推断，未核验" },
  synthetic: { label: "SYNTHETIC", zh: "模拟数据", color: "violet", note: "仅用于产品演示" },
  user_entered: { label: "USER INPUT", zh: "用户录入", color: "blue", note: "由用户录入" },
  demo_assumption: { label: "DEMO ASSUMPTION", zh: "演示假设", color: "gray", note: "演示假设" },
  ai_draft: { label: "AI DRAFT", zh: "AI 草稿", color: "teal", note: "需人工复核" },
  inference: { label: "INFERENCE", zh: "分析推断", color: "amber", note: "分析师推断" },
  hypothesis: { label: "HYPOTHESIS", zh: "未验证假设", color: "amber", note: "待验证假设，不能当作事实" },
  fact: { label: "FACT", zh: "公开事实", color: "green", note: "仍需原文复核" },
  prediction: { label: "PREDICTION", zh: "预测", color: "violet", note: "有假设与不确定性" },
  signal: { label: "SIGNAL", zh: "可观察信号", color: "teal", note: "需验证" },
};

export const TYPE_META = {
  antibody: { label: "Antibody / Biologics", zh: "抗体/生物药", color: "teal" },
  multi: { label: "Multi-platform Pharma", zh: "多平台药企", color: "blue" },
  adc: { label: "ADC / XDC", zh: "ADC/新锐", color: "orange" },
  cdmo: { label: "CDMO / Peptide Source", zh: "CDMO/多肽源", color: "violet" },
  global: { label: "Global Pharma", zh: "全球药企", color: "steel" },
  peptide: { label: "Peptide", zh: "多肽", color: "amber" },
};

export const POOL_META = {
  A: { label: "A Pool", zh: "抗体 + 多肽", color: "green", note: "双平台优先" },
  B: { label: "B Pool", zh: "抗体强 / 多肽可迁移", color: "teal", note: "抗体优先" },
  C: { label: "C Pool", zh: "多肽强 / 抗体待补", color: "orange", note: "多肽优先" },
  unassigned: { label: "Unassigned", zh: "未分组", color: "gray", note: "待研究" },
};

export function scoreLevel(candidate, key) {
  return candidate?.scores?.[key]?.level ?? 1;
}

export function dimensionLevel(candidate, dim) {
  const weights = SUB_WEIGHTS[dim];
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  const sum = Object.entries(weights).reduce((acc, [key, w]) => acc + scoreLevel(candidate, key) * w, 0);
  return sum / total;
}

export function dimensionScores(candidate) {
  return Object.fromEntries(DIMENSIONS.map((d) => [d.key, Math.round(dimensionLevel(candidate, d.key) * 20 * 10) / 10]));
}

export function assess(candidate, profile) {
  if (!candidate || !profile) return null;
  const dims = {};
  let overall = 0;
  let weightSum = 0;
  const gaps = [];
  for (const d of DIMENSIONS) {
    const level = dimensionLevel(candidate, d.key);
    const score = Math.round(level * 20 * 10) / 10;
    const weight = Number(profile.weights?.[d.key] ?? d.defaultWeight);
    dims[d.key] = { level: Math.round(level * 100) / 100, score, weight };
    overall += score * weight;
    weightSum += weight;
    if (level < 3) gaps.push(d.label);
  }
  overall = weightSum ? Math.round((overall / weightSum) * 10) / 10 : 0;

  const gates = [];
  for (const [dim, threshold] of Object.entries(profile.gates || {})) {
    if (!threshold) continue;
    const level = dimensionLevel(candidate, dim);
    gates.push({
      dim,
      label: DIMENSIONS.find((d) => d.key === dim)?.label || dim,
      threshold,
      actual: Math.round(level * 100) / 100,
      pass: level >= threshold,
    });
  }

  let confidenceSum = 0;
  let confidenceN = 0;
  for (const c of COMPETENCIES) {
    const item = candidate.scores?.[c.key];
    if (item) {
      confidenceSum += Number(item.confidence || 0);
      confidenceN += 1;
    }
  }
  const confidence = confidenceN ? Math.round((confidenceSum / confidenceN) * 100) : 0;
  const statusCounts = {};
  for (const c of COMPETENCIES) {
    const st = candidate.scores?.[c.key]?.status || "unknown";
    statusCounts[st] = (statusCounts[st] || 0) + 1;
  }
  const conflicts = candidate.evidenceIds?.filter((id) => false)?.length || 0;
  return {
    candidateId: candidate.id,
    profileId: profile.id,
    overall,
    dims,
    gates,
    gatesPass: gates.every((g) => g.pass),
    gatesVerified: gates.every((g) => g.pass) && confidence >= 60,
    confidence,
    gaps,
    statusCounts,
    conflicts,
  };
}

export function matchBand(score) {
  if (score >= 80) return { label: "Strong", zh: "强匹配", color: "green" };
  if (score >= 65) return { label: "Qualified", zh: "匹配", color: "teal" };
  if (score >= 50) return { label: "Stretch", zh: "可培养", color: "amber" };
  return { label: "Gap", zh: "差距明显", color: "red" };
}

export function formatPct(value) {
  return `${Math.round(Number(value) || 0)}%`;
}

export function formatScore(value) {
  return Number(value || 0).toFixed(1);
}
