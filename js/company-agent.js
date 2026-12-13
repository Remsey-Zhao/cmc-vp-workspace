/**
 * Local company-map research agent.
 *
 * This module is deliberately deterministic and dependency-free:
 * - no network calls, no external model, no API key;
 * - the encrypted static share can run it entirely in the browser;
 * - every sentence in the brief is derived from the workspace dataset.
 *
 * The agent is not a replacement for an LLM. It is a narrow, auditable
 * "intent -> filter -> analyst brief" engine for the Target Company Map.
 */

export const AGENT_METRIC_LABELS = {
  antibody: "抗体供给",
  peptide: "多肽供给",
  commercial: "商业化供给",
  global: "全球供给",
  executive: "高管供给",
  mobility: "流动性",
  talent: "综合人才供给",
  candidates: "候选人数量",
  evidence: "证据数量",
  signals: "信号数量",
  fit: "代理适配分",
};

export const AGENT_TYPE_LABELS = {
  antibody: "抗体/生物药",
  adc: "抗体偶联/新型偶联",
  cdmo: "合同研发生产/多肽源",
  global: "全球药企",
  multi: "多平台药企",
  peptide: "多肽",
};

export const AGENT_PLATFORM_LABELS = {
  antibody: "抗体",
  peptide: "多肽",
  adc: "抗体偶联",
  pdc: "多肽偶联",
};

export const AGENT_MODE_LABELS = {
  find: "筛选",
  compare: "对比",
  profile: "画像",
  analysis: "分析",
};

const SUPPLY_KEYS = ["antibody", "peptide", "commercial", "global", "executive", "mobility"];

const CITY_NAMES = [
  "北京", "上海", "苏州", "广州", "深圳", "杭州", "南京", "成都", "武汉", "无锡",
  "天津", "济南", "烟台", "石家庄", "中山", "连云港", "合肥", "长沙", "香港", "台北",
  "东京", "大阪", "首尔", "仁川", "新加坡", "波士顿", "剑桥", "巴塞尔", "日内瓦",
  "慕尼黑", "伦敦", "巴黎", "纽约", "旧金山", "圣迭戈", "圣地亚哥", "千橡市", "拉威",
  "博塞尔", "印第安纳波利斯", "哥本哈根", "布本多夫",
];

const GENERIC_COMPANY_TOKENS = new Set([
  "peptide", "sciences", "science", "biologics", "therapeutics", "bio", "pharma",
  "pharmaceutical", "biosciences", "laboratory", "labs", "biopharm", "drug",
  "healthcare", "group", "company", "limited", "inc", "corp", "corporation",
  "holdings", "biotech",
]);

const CITY_GROUPS = [
  { label: "长三角", cities: ["上海", "苏州", "无锡", "南京", "杭州", "常州", "泰州"] },
  { label: "大湾区", cities: ["广州", "深圳", "中山", "珠海", "香港"] },
  { label: "京津冀", cities: ["北京", "天津", "石家庄"] },
];

const METRIC_RULES = [
  {
    key: "peptide",
    label: "多肽供给",
    re: /多肽[^，。；;!?≥<>=+且和与及、]{0,10}?(?:供给|人才|储备|能力|工艺|经验|强|高|丰富|充足)|(?:供给|人才|储备|能力|经验)[^，。；;]{0,5}?多肽|peptide\s+(?:supply|talent|capability|experience|strength)|(?:supply|capability|experience)\s+(?:of\s+)?peptide/gi,
  },
  {
    key: "antibody",
    label: "抗体供给",
    re: /抗体[^，。；;!?≥<>=+且和与及、]{0,10}?(?:供给|人才|储备|能力|工艺|经验|强|高|丰富|充足)|(?:供给|人才|储备|能力|经验)[^，。；;]{0,5}?抗体|antibod(?:y|ies)\s+(?:supply|talent|capability|experience|strength)|(?:supply|capability|experience)\s+(?:of\s+)?antibod(?:y|ies)/gi,
  },
  {
    key: "global",
    label: "全球供给",
    re: /全球[^，。；;!?≥<>=+且和与及、]{0,8}?(?:供给|人才|能力|经验|运营|网络|布局|申报)|国际[^，。；;!?]{0,6}?(?:经验|能力|申报)|global\s*(?:supply|capability|experience|regulatory)|\bfda\b|\bema\b|\bbla\b|\bpai\b/gi,
  },
  {
    key: "commercial",
    label: "商业化供给",
    re: /商业化[^，。；;!?≥<>=+且和与及、]{0,8}?(?:供给|人才|能力|生产|经验|强|高)|commercial\s*(?:supply|capability|manufacturing|experience)/gi,
  },
  {
    key: "executive",
    label: "高管供给",
    re: /高管|一号位|executive\s*(?:supply|talent)?/gi,
  },
  {
    key: "mobility",
    label: "流动性",
    re: /流动性|可动性|mobility/gi,
  },
  {
    key: "talent",
    label: "综合人才供给",
    re: /人才供给|人才储备|综合供给|talent\s*supply/gi,
  },
  {
    key: "candidates",
    label: "候选人数量",
    re: /候选人|candidate/gi,
  },
  {
    key: "evidence",
    label: "证据数量",
    re: /证据|evidence/gi,
  },
  {
    key: "signals",
    label: "信号数量",
    re: /信号|signal/gi,
  },
  {
    key: "fit",
    label: "代理适配分",
    re: /适配|匹配|fit/gi,
  },
];

const DEFAULT_MIN = {
  peptide: 75, antibody: 75, commercial: 75, global: 75, executive: 70,
  mobility: 60, talent: 70, candidates: 1, evidence: 2, signals: 2, fit: 70,
};

const DEFAULT_MAX = {
  peptide: 45, antibody: 45, commercial: 45, global: 45, executive: 45,
  mobility: 40, talent: 45, candidates: 1, evidence: 1, signals: 1, fit: 45,
};

const PAIN_LABELS = {
  technical: "技术/工艺",
  peptide: "多肽",
  global_reg: "全球注册",
  organization: "组织",
};

const CMC_LABELS = {
  usp: "上游工艺", dsp: "下游纯化", analytical: "分析开发", formulation: "制剂开发",
  process: "工艺开发", scaleup: "放大", techtransfer: "技术转移",
  gmp: "生产质量管理规范", commercial: "商业化生产", peptide: "多肽", adc: "抗体偶联", regcmc: "注册 CMC",
};

const DATA_CLASS_LABELS = {
  public_hypothesis: "公开假设",
  synthetic: "模拟数据",
  user_entered: "用户录入",
};

const VERIFICATION_LABELS = {
  verified: "已验证",
  partial: "部分核验",
  unverified: "未核实",
  user_entered: "用户录入",
  synthetic: "模拟数据",
};

const STAGE_LABELS = {
  "Commercialization": "商业化",
  "Clinical": "临床",
  "Phase III": "III 期",
  "Phase II": "II 期",
};

function dataClassLabel(value) {
  return DATA_CLASS_LABELS[value] || value || "—";
}

function verificationLabel(value) {
  return VERIFICATION_LABELS[value] || value || "未核实";
}

function datasetLabel(value) {
  return String(value || "")
    .replace(/-demo-v(\d+)/gi, " 演示版 v$1")
    .replace(/-demo/gi, " 演示版");
}

function stageLabel(value) {
  return STAGE_LABELS[value] || String(value || "—")
    .replace(/Phase\s*III/gi, "III 期")
    .replace(/Phase\s*II/gi, "II 期")
    .replace(/Commercialization/gi, "商业化")
    .replace(/Clinical/gi, "临床")
    .replace(/BLA\s*preparation/gi, "生物制品许可申请准备");
}

function roleLabel(value) {
  if (!value) return "CMC 副总裁 / CMC 负责人";
  return String(value)
    .replace(/CMC VP\s*\/\s*Head of CMC/gi, "CMC 副总裁 / CMC 负责人")
    .replace(/Head of CMC/gi, "CMC 负责人")
    .replace(/CMC VP/gi, "CMC 副总裁");
}

const FOLLOW_UP_RE = /^(?:那|那么|这些|这两家|这两个|两家|两者|这家|那家|其中|他们|它们|上面|刚才|再看|继续|进一步|只看|还有|另外)|这些公司|这两家|这两个|这两家公司|这家公司|那家公司|当前结果|当前筛选|上一轮|结果里|其中/;

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[\s·・.,，。;；:：()（）\[\]【】\-_/\\|]+/g, "");
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function serial(value) {
  return String(value ?? "").toLowerCase();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function toInt(token) {
  if (/^\d+$/.test(token)) return Number(token);
  const map = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  if (token === "十") return 10;
  if (token.includes("十")) {
    const [left, right] = token.split("十");
    return (left ? map[left] || 0 : 1) * 10 + (right ? map[right] || 0 : 0);
  }
  return map[token] || 0;
}

function companyHaystack(company) {
  return [
    company.name, company.nameEn, company.hq, company.region, company.summary,
    company.primaryType, ...(company.types || []), ...(company.products || []),
    ...(company.signals || []).map((signal) => `${signal.title || ""} ${signal.detail || ""}`),
  ].filter(Boolean).join(" ").toLowerCase();
}

function matchCompanyNames(text, companies) {
  const normalizedText = normalize(text);
  const hits = [];
  for (const company of companies) {
    const names = [company.name, company.nameEn].filter(Boolean);
    for (const name of names) {
      const normalized = normalize(name);
      if (!normalized) continue;
      const isCjk = /[\u3400-\u9fff]/.test(name);
      let hit = false;
      if (isCjk) {
        hit = normalizedText.includes(normalized);
        if (!hit && normalized.length >= 4) hit = normalizedText.includes(normalized.slice(0, 2));
      } else {
        const full = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(normalized)}(?:[^a-z0-9]|$)`, "i");
        hit = full.test(text);
        if (!hit) {
          const tokens = name.split(/\s+/)
            .map((token) => token.replace(/[^a-z0-9]/gi, ""))
            .filter((token) => token.length >= 5 && !GENERIC_COMPANY_TOKENS.has(token.toLowerCase()));
          hit = tokens.some((token) => new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(token)}(?:[^a-z0-9]|$)`, "i").test(text));
        }
      }
      if (hit) {
        hits.push({ company, name, length: normalized.length });
        break;
      }
    }
  }
  hits.sort((a, b) => b.length - a.length);
  const seen = new Set();
  return hits.filter((hit) => {
    if (seen.has(hit.company.id)) return false;
    seen.add(hit.company.id);
    return true;
  }).map((hit) => hit.company);
}

function detectMetrics(text) {
  const hits = [];
  const occupied = [];
  for (const rule of METRIC_RULES) {
    const regex = new RegExp(rule.re.source, rule.re.flags);
    for (const match of text.matchAll(regex)) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      if (occupied.some((range) => start < range.end && end > range.start)) continue;
      const before = text.slice(Math.max(0, start - 16), start);
      const after = text.slice(end, end + 18);
      const threshold = parseThreshold(before, after, match[0], rule.key);
      occupied.push({ start, end });
      hits.push({ key: rule.key, label: rule.label, start, end, ...threshold });
      break;
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

function parseThreshold(before, after, local, key) {
  let min = null;
  let max = null;
  let explicit = false;
  let direction = "desc";
  let superlative = false;

  const adjectivePattern = /(很强|极高|顶级|最强|最高|最多|最好|最弱|最低|最少|较多|充足|丰富|较强|较高|偏低|较低|较弱|较少|不足|缺乏|缺少|较差|一般|中等|强|高|低|弱|少|highest|lowest|most|least|high|strong|rich|low|weak|limited)/i;
  const suffix = after.match(new RegExp(`^\\s*${adjectivePattern.source}`))?.[1] || "";
  const prefix = before.match(new RegExp(`${adjectivePattern.source}\\s*$`))?.[1] || "";
  const adjectives = `${prefix} ${local} ${suffix}`;
  const lowSuper = /(?:最弱|最低|最少|倒数|\blowest\b|\bleast\b)/i.test(adjectives);
  const highSuper = /(?:最强|最高|最多|最好|顶级|第一梯队|\btop\b|\bmax\b|\bhighest\b|\bmost\b)/i.test(adjectives);
  const low = /(?:低|弱|少|不足|缺乏|缺少|较差|\blow\b|\bweak\b|\blimited\b)/i.test(adjectives);
  const high = /(?:高|强|丰富|充足|领先|较多|深厚|\bhigh\b|\bstrong\b|\brich\b)/i.test(adjectives);

  const bounds = [
    { direction: "min", regex: /(?:>=|≥|不少于|不低于|至少|超过|at\s+least)\s*(\d{1,3})/i },
    { direction: "min", regex: /(?:^|[^不])(?:高于|大于)\s*(\d{1,3})/i },
    { direction: "max", regex: /(?:<=|≤|不超过|不高于|少于|小于|at\s+most|no\s+more\s+than)\s*(\d{1,3})/i },
    { direction: "max", regex: /(?:^|[^不])低于\s*(\d{1,3})/i },
    { direction: "min", regex: /(\d{1,3})\s*(?:分|%|％|\+)?\s*(?:以上|及以上|or\s+more)/i },
    { direction: "max", regex: /(\d{1,3})\s*(?:分|%|％)?\s*(?:以下|及以下|or\s+less)/i },
    { direction: "min", regex: /(\d{1,3})\s*\+/i },
  ];
  for (const bound of bounds) {
    const match = after.match(bound.regex) || before.match(bound.regex);
    if (!match) continue;
    if (bound.direction === "min") min = Number(match[1]);
    else max = Number(match[1]);
    explicit = true;
  }

  if (lowSuper) { direction = "asc"; superlative = true; }
  if (highSuper) { direction = "desc"; superlative = true; }

  if (!explicit && !superlative && high && !low) {
    min = DEFAULT_MIN[key] ?? null;
    direction = "desc";
  }
  if (!explicit && !superlative && low && !high) {
    max = DEFAULT_MAX[key] ?? null;
    direction = "asc";
  }

  return { min, max, explicit, direction, superlative };
}

function addMetricConstraint(metrics, constraint) {
  const existing = metrics.find((item) => item.key === constraint.key);
  if (!existing) {
    metrics.push({ ...constraint });
    return;
  }
  if (constraint.min != null) existing.min = Math.max(existing.min ?? 0, constraint.min);
  if (constraint.max != null) existing.max = Math.min(existing.max ?? 100, constraint.max);
  existing.explicit = existing.explicit || constraint.explicit;
  existing.superlative = existing.superlative || constraint.superlative;
  if (constraint.direction === "asc") existing.direction = "asc";
}

export function companyStats(company, data) {
  const candidates = data.candidates || [];
  const evidence = data.evidence || [];
  const linkedCandidates = candidates.filter((candidate) => candidate.companyId === company.id);
  const linkedEvidence = evidence.filter((item) => item.companyId === company.id);
  return {
    candidates: linkedCandidates.length,
    linkedCandidates,
    evidence: linkedEvidence.length,
    linkedEvidence,
    signals: company.signals?.length || 0,
    evidenceQuality: company.synthetic ? 20 : company.verification === "verified" ? 100 : company.verification === "partial" ? 65 : 40,
  };
}

export function mandateFit(company, data) {
  const supply = company.talentSupply || {};
  const stats = companyStats(company, data);
  const coverage = Math.min(100, stats.candidates * 50);
  const score = (
    (Number(supply.antibody) || 0) * 0.28
    + (Number(supply.peptide) || 0) * 0.24
    + (Number(supply.global) || 0) * 0.16
    + (Number(supply.commercial) || 0) * 0.14
    + (Number(supply.executive) || 0) * 0.05
    + coverage * 0.08
    + stats.evidenceQuality * 0.05
  );
  return Math.round(score * 10) / 10;
}

export function metricValue(company, key, data) {
  const supply = company.talentSupply || {};
  const stats = companyStats(company, data);
  if (key === "fit") return mandateFit(company, data);
  if (key === "candidates") return stats.candidates;
  if (key === "evidence") return stats.evidence;
  if (key === "signals") return stats.signals;
  if (key === "talent") {
    const values = SUPPLY_KEYS.map((item) => Number(supply[item]) || 0);
    return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  }
  return Number(supply[key]) || 0;
}

export function parseCompanyQuery(rawQuery, data, options = {}) {
  const query = String(rawQuery || "").trim();
  const text = query.toLowerCase();
  const companies = data.companies || [];
  const previous = options.previous || null;
  const parsed = {
    query,
    mode: "find",
    companyIds: [],
    companyNames: [],
    types: [],
    regions: [],
    cities: [],
    cityGroups: [],
    platforms: [],
    platformAny: false,
    dataClasses: [],
    excludeSynthetic: false,
    verification: null,
    stage: null,
    stageGroup: null,
    overseas: false,
    metrics: [],
    metric: null,
    min: null,
    max: null,
    limit: null,
    sortMetric: null,
    sortDir: "desc",
    keyword: "",
    isFollowUp: false,
    contextCount: 0,
    structured: false,
    hasConstraints: false,
    analysisOnly: false,
    confidence: 30,
    understood: [],
    notes: [],
  };

  if (!query) return parsed;

  const isFollowUp = Boolean(previous && FOLLOW_UP_RE.test(text));
  parsed.isFollowUp = isFollowUp;
  parsed.contextCount = isFollowUp ? (previous.ids?.length || 0) : 0;

  const companyHits = matchCompanyNames(query, companies);
  parsed.companyIds = companyHits.map((company) => company.id);
  parsed.companyNames = companyHits.map((company) => company.name);

  if (/(?:^|[^a-z])cdmo(?:[^a-z]|$)|(?:^|[^a-z])cmo(?:[^a-z]|$)|外包|受托生产|合同生产|合同研发生产/i.test(text)) parsed.types.push("cdmo");
  if (/全球药企|跨国药企|外资药企|big\s*pharma|global\s*pharma|(?:^|[^a-z])mnc(?:[^a-z]|$)/i.test(text)) parsed.types.push("global");
  if (/多平台药企|multi[-\s]?platform/i.test(text)) parsed.types.push("multi");
  parsed.types = unique(parsed.types);

  if (/抗体|生物药|双抗|双特异性|antibod|biologics?/i.test(text)) parsed.platforms.push("antibody");
  if (/多肽|肽类|peptide/i.test(text)) parsed.platforms.push("peptide");
  if (/(?:^|[^a-z])adc(?:[^a-z]|$)|(?:^|[^a-z])xdc(?:[^a-z]|$)|抗体偶联|antibody[-\s]?drug conjugate/i.test(text)) parsed.platforms.push("adc");
  if (/(?:^|[^a-z])pdc(?:[^a-z]|$)|多肽偶联|peptide[-\s]?drug conjugate/i.test(text)) parsed.platforms.push("pdc");
  if (/双平台|抗体.{0,5}(?:和|与|\+|＋|\/|、).{0,5}多肽|多肽.{0,5}(?:和|与|\+|＋).{0,5}抗体/i.test(text)) {
    parsed.platforms.push("antibody", "peptide");
  }
  parsed.platforms = unique(parsed.platforms);
  if (/重排|排序|排名/.test(text) && !/平台|公司|企业|类型|药企/.test(text)) parsed.platforms = [];
  parsed.platformAny = /(?:抗体|adc|多肽|pdc).{0,8}(?:或|或者|either).{0,8}(?:抗体|adc|多肽|pdc)/i.test(text);

  if (/中国|国内|大陆|china|(?:^|[^a-z])cn(?:[^a-z]|$)/i.test(text)) parsed.regions.push("中国");
  if (/美国|北美|united states|(?:^|[^a-z])usa(?:[^a-z]|$)|(?:^|[^a-z])us(?:[^a-z]|$)/i.test(text)) parsed.regions.push("美国");
  if (/欧洲|欧盟|europe|(?:^|[^a-z])eu(?:[^a-z]|$)/i.test(text)) parsed.regions.push("欧洲");
  if (/亚太|亚洲|asia|日本|韩国|新加坡|日韩/i.test(text)) parsed.regions.push("亚太");
  if (/欧美|美欧/i.test(text)) parsed.regions.push("美国", "欧洲");
  if (/中美/i.test(text)) parsed.regions.push("中国", "美国");
  parsed.regions = unique(parsed.regions);
  parsed.overseas = /海外|国外|境外|overseas/i.test(text);

  for (const city of CITY_NAMES) {
    if (text.includes(city.toLowerCase())) parsed.cities.push(city);
  }
  for (const group of CITY_GROUPS) {
    if (text.includes(group.label)) parsed.cityGroups.push(group.label);
  }
  parsed.cities = unique(parsed.cities);
  parsed.cityGroups = unique(parsed.cityGroups);

  if (/非模拟|不是模拟|排除模拟|不要模拟|去掉模拟|真实公司|只要真实|不要演示|exclude\s+synthetic|no\s+synthetic|without\s+synthetic/i.test(text)) parsed.excludeSynthetic = true;
  if (!parsed.excludeSynthetic && /模拟|演示|synthetic|demo/i.test(text)) parsed.dataClasses.push("synthetic");
  if (/公开|public|hypothesis|假设|待核实/.test(text) && !/不要假设|排除假设/.test(text)) parsed.dataClasses.push("public_hypothesis");
  if (/用户录入|user[-\s]?entered/.test(text)) parsed.dataClasses.push("user_entered");
  parsed.dataClasses = unique(parsed.dataClasses);
  if (/已验证|已核实|verified/.test(text)) parsed.verification = "verified";
  if (/未核实|待核实|unverified/.test(text)) parsed.verification = "unverified";

  if (/商业化阶段|已上市|上市后|commercial\s*stage/i.test(text)) parsed.stage = "Commercialization";
  if (/临床阶段|临床期|clinical\s*stage/i.test(text)) parsed.stage = "Clinical";
  if (/后期|late[-\s]?stage|\bbla\b/i.test(text)) parsed.stageGroup = "late";
  if (/早期|early[-\s]?stage/i.test(text)) parsed.stageGroup = "early";

  const metrics = detectMetrics(text);
  for (const metric of metrics) addMetricConstraint(parsed.metrics, metric);

  if (/有(?:已映射|关联)?候选人|带候选人|有个人抓手|with\s+candidates|has\s+candidates/i.test(text)) {
    addMetricConstraint(parsed.metrics, { key: "candidates", label: "候选人数量", min: 1, max: null, direction: "desc", explicit: true, superlative: false });
  }
  if (/没有候选人|无候选人|缺候选人|缺少候选人|no\s+candidates|without\s+candidates|zero\s+candidates/i.test(text)) {
    addMetricConstraint(parsed.metrics, { key: "candidates", label: "候选人数量", min: null, max: 0, direction: "asc", explicit: true, superlative: false });
  }
  if (/有证据|证据充分|证据充足|with\s+evidence/i.test(text)) {
    addMetricConstraint(parsed.metrics, { key: "evidence", label: "证据数量", min: 1, max: null, direction: "desc", explicit: true, superlative: false });
  }
  if (/没有证据|无证据|缺证据|缺少证据|no\s+evidence|without\s+evidence/i.test(text)) {
    addMetricConstraint(parsed.metrics, { key: "evidence", label: "证据数量", min: null, max: 0, direction: "asc", explicit: true, superlative: false });
  }
  if (/有信号|信号充分|with\s+signals/i.test(text)) {
    addMetricConstraint(parsed.metrics, { key: "signals", label: "信号数量", min: 1, max: null, direction: "desc", explicit: true, superlative: false });
  }
  if (/没有信号|无信号|缺信号|no\s+signals|without\s+signals/i.test(text)) {
    addMetricConstraint(parsed.metrics, { key: "signals", label: "信号数量", min: null, max: 0, direction: "asc", explicit: true, superlative: false });
  }

  const limitMatch = text.match(/(?:top|前)\s*([0-9一二三四五六七八九十]{1,3})\s*(?:家|个|名)?/i)
    || text.match(/([0-9一二三四五六七八九十]{1,3})\s*家/);
  if (limitMatch) parsed.limit = clamp(toInt(limitMatch[1]), 1, 50);

  const primary = parsed.metrics.find((metric) => metric.explicit) || parsed.metrics[0] || null;
  if (primary) {
    parsed.metric = primary.key;
    parsed.min = primary.min;
    parsed.max = primary.max;
    parsed.sortMetric = primary.key;
    parsed.sortDir = primary.max != null && primary.min == null ? "asc" : (primary.direction || "desc");
  }

  const hasCompareIntent = /比较|对比|\bvs\.?\b|\bversus\b|\bcompare\b|\bcomparison\b|差异|区别|哪个更好|选哪/i.test(text);
  const hasAnalysisIntent = /分析|解读|评估|判断|建议|策略|风险|机会|优先级|画像|结构|趋势|怎么|如何|为什么|是否|值不值得|靠谱|哪些|哪家|多少|几家|缺口|缺少|够吗|够不够|是否够|最少|最低|最弱|倒数|\bwhich\b|\bwhy\b|\bhow\b|\bleast\b|\blowest\b|\bfewest\b|no\s+candidates|without\s+candidates/i.test(text);
  if (hasCompareIntent) parsed.mode = "compare";
  else if (parsed.companyIds.length === 1) parsed.mode = "profile";
  else if (hasAnalysisIntent) parsed.mode = "analysis";

  parsed.structured = Boolean(
    parsed.companyIds.length || parsed.types.length || parsed.regions.length
    || parsed.cities.length || parsed.cityGroups.length || parsed.platforms.length
    || parsed.dataClasses.length || parsed.excludeSynthetic || parsed.verification
    || parsed.stage || parsed.stageGroup || parsed.overseas || parsed.metrics.length
    || parsed.limit || isFollowUp
  );

  if (!parsed.structured && parsed.mode !== "analysis") parsed.keyword = query;
  parsed.analysisOnly = parsed.mode === "analysis" && !parsed.structured && !parsed.keyword;
  parsed.hasConstraints = parsed.structured || Boolean(parsed.keyword);

  const understood = [];
  if (parsed.mode === "compare") understood.push(["任务", "公司对比"]);
  else if (parsed.mode === "profile") understood.push(["任务", "单公司画像"]);
  else if (parsed.mode === "analysis") understood.push(["任务", "组合分析"]);
  else understood.push(["任务", "公司筛选"]);

  if (parsed.companyNames.length) understood.push(["公司", parsed.companyNames.join(" / ")]);
  if (parsed.types.length) understood.push(["类型", parsed.types.map((type) => AGENT_TYPE_LABELS[type] || type).join(" / ")]);
  if (parsed.regions.length) understood.push(["地区", parsed.regions.join(" / ")]);
  if (parsed.overseas) understood.push(["地区", "海外（非中国）"]);
  if (parsed.cities.length) understood.push(["城市", parsed.cities.join(" / ")]);
  if (parsed.cityGroups.length) understood.push(["城市群", parsed.cityGroups.join(" / ")]);
  if (parsed.platforms.length) understood.push(["平台", parsed.platforms.map((platform) => AGENT_PLATFORM_LABELS[platform] || platform).join(parsed.platformAny ? " 或 " : " + ")]);
  if (parsed.dataClasses.length) understood.push(["数据", parsed.dataClasses.map((item) => dataClassLabel(item)).join(" / ")]);
  if (parsed.excludeSynthetic) understood.push(["数据", "排除模拟"]);
  if (parsed.verification === "verified") understood.push(["核验", "已验证"]);
  if (parsed.verification === "unverified") understood.push(["核验", "未核实"]);
  if (parsed.stage) understood.push(["阶段", stageLabel(parsed.stage)]);
  if (parsed.stageGroup) understood.push(["阶段", parsed.stageGroup === "late" ? "后期/生物制品许可申请" : "早期"]);
  for (const metric of parsed.metrics) {
    const label = AGENT_METRIC_LABELS[metric.key] || metric.label;
    let value = label;
    if (metric.min != null && metric.max != null) value += ` ${metric.min}–${metric.max}`;
    else if (metric.min != null) value += ` ≥ ${metric.min}`;
    else if (metric.max != null) value += ` ≤ ${metric.max}`;
    else if (metric.superlative) value += metric.direction === "asc" ? " 最低优先" : " 最高优先";
    understood.push(["指标", value]);
  }
  if (parsed.limit) understood.push(["展示", `前 ${parsed.limit} 家`]);
  if (isFollowUp) understood.push(["上下文", `基于上一轮 ${parsed.contextCount} 家`]);
  if (parsed.analysisOnly) understood.push(["范围", "当前筛选"]);
  if (!parsed.structured && parsed.keyword) understood.push(["关键词", parsed.keyword]);
  parsed.understood = understood;

  let confidence = 38;
  confidence += Math.min(42, understood.length * 7);
  if (parsed.companyIds.length) confidence += 8;
  if (parsed.metrics.some((metric) => metric.explicit)) confidence += 5;
  if (parsed.mode !== "find") confidence += 3;
  if (!parsed.structured && parsed.mode === "analysis") confidence = 60;
  if (!parsed.structured && parsed.keyword) confidence = 52;
  parsed.confidence = clamp(Math.round(confidence), 30, 92);

  return parsed;
}

function regionMatches(companyRegion, region) {
  if (!region) return true;
  if (region === "海外") return !String(companyRegion || "").includes("中国");
  return String(companyRegion || "").includes(region);
}

function cityGroupMatches(companyHq, label) {
  const group = CITY_GROUPS.find((item) => item.label === label);
  if (!group) return true;
  return group.cities.some((city) => String(companyHq || "").includes(city));
}

function dataClassMatches(company, dataClass) {
  return serial(company.dataClass) === dataClass;
}

function stageMatches(company, stage) {
  return String(company.stage || "").toLowerCase().includes(String(stage || "").toLowerCase());
}

export function evaluateCompany(company, parsed, data) {
  const failed = [];
  const check = (condition, label) => {
    if (!condition) failed.push(label);
    return condition;
  };

  if (parsed.companyIds.length) {
    check(parsed.companyIds.includes(company.id), "指定公司范围");
  }
  if (parsed.types.length) {
    check(parsed.types.some((type) => (company.types || []).includes(type) || company.primaryType === type), `类型：${parsed.types.map((type) => AGENT_TYPE_LABELS[type] || type).join("/")}`);
  }
  if (parsed.regions.length) {
    check(parsed.regions.some((region) => regionMatches(company.region, region)), `地区：${parsed.regions.join("/")}`);
  }
  if (parsed.overseas) {
    check(!String(company.region || "").includes("中国"), "地区：海外");
  }
  if (parsed.cities.length) {
    check(parsed.cities.some((city) => String(company.hq || "").includes(city)), `城市：${parsed.cities.join("/")}`);
  }
  if (parsed.cityGroups.length) {
    check(parsed.cityGroups.some((group) => cityGroupMatches(company.hq, group)), `城市群：${parsed.cityGroups.join("/")}`);
  }
  if (parsed.platforms.length) {
    const ok = parsed.platformAny
      ? parsed.platforms.some((platform) => Boolean(company.platforms?.[platform]))
      : parsed.platforms.every((platform) => Boolean(company.platforms?.[platform]));
    check(ok, `平台：${parsed.platforms.map((platform) => AGENT_PLATFORM_LABELS[platform] || platform).join(parsed.platformAny ? " 或 " : " + ")}`);
  }
  if (parsed.dataClasses.length) {
    check(parsed.dataClasses.some((dataClass) => dataClassMatches(company, dataClass)), `数据：${parsed.dataClasses.map((item) => dataClassLabel(item)).join("/")}`);
  }
  if (parsed.excludeSynthetic) {
    check(!company.synthetic && serial(company.dataClass) !== "synthetic", "排除模拟公司");
  }
  if (parsed.verification === "verified") {
    check(serial(company.verification) === "verified", "核验：已验证");
  }
  if (parsed.verification === "unverified") {
    check(serial(company.verification) !== "verified", "核验：未核实");
  }
  if (parsed.stage) {
    check(stageMatches(company, parsed.stage), `阶段：${stageLabel(parsed.stage)}`);
  }
  if (parsed.stageGroup === "late") {
    check(/phase\s*iii|commercial/i.test(company.stage || ""), "阶段：后期/BLA");
  }
  if (parsed.stageGroup === "early") {
    check(/clinical|phase\s*ii/i.test(company.stage || ""), "阶段：早期");
  }
  for (const metric of parsed.metrics) {
    const value = metricValue(company, metric.key, data);
    const label = AGENT_METRIC_LABELS[metric.key] || metric.label;
    if (metric.min != null) check(value >= metric.min, `${label} ≥ ${metric.min}（实际 ${value}）`);
    if (metric.max != null) check(value <= metric.max, `${label} ≤ ${metric.max}（实际 ${value}）`);
  }
  if (parsed.keyword) {
    const hay = companyHaystack(company);
    check(hay.includes(parsed.keyword.toLowerCase()), `关键词：${parsed.keyword}`);
  }

  const total = Math.max(1, failed.length + parsed.metrics.length + 1);
  const score = 1 - failed.length / total;
  return { match: failed.length === 0, failed, score };
}

function sortRows(rows, parsed, data) {
  const compareMetric = parsed.sortMetric || "fit";
  const direction = parsed.sortDir === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (parsed.mode === "compare" && parsed.companyIds.length) {
      const ai = parsed.companyIds.indexOf(a.id);
      const bi = parsed.companyIds.indexOf(b.id);
      if (ai !== bi) return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    }
    const av = metricValue(a, compareMetric, data);
    const bv = metricValue(b, compareMetric, data);
    if (av !== bv) return (av - bv) * direction;
    const af = mandateFit(a, data);
    const bf = mandateFit(b, data);
    if (af !== bf) return bf - af;
    return String(a.name || "").localeCompare(String(b.name || ""), "zh");
  });
}

export function selectAgentCompanies(companies, parsed, data) {
  const evaluated = companies.map((company) => ({ company, ...evaluateCompany(company, parsed, data) }));
  const strict = evaluated.filter((item) => item.match).map((item) => item.company);
  let rows = sortRows(strict, parsed, data);
  let relaxed = false;
  let failures = [];
  if (!rows.length && parsed.structured && !parsed.analysisOnly) {
    const nearest = evaluated
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || mandateFit(b.company, data) - mandateFit(a.company, data))
      .slice(0, Math.max(3, parsed.limit || 5));
    rows = nearest.map((item) => item.company);
    relaxed = rows.length > 0;
    failures = unique(nearest.flatMap((item) => item.failed)).slice(0, 8);
  }
  const strictCount = strict.length;
  if (parsed.limit && rows.length > parsed.limit && parsed.mode !== "compare") rows = rows.slice(0, parsed.limit);
  return { rows, strictCount, relaxed, failures, evaluated };
}

function median(values) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (!sorted.length) return 0;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function average(values) {
  const valid = values.filter((value) => Number.isFinite(value));
  if (!valid.length) return 0;
  return valid.reduce((sum, value) => sum + value, 0) / valid.length;
}

function countBy(rows, getter) {
  return rows.reduce((counts, row) => {
    const key = getter(row) || "未知";
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, {});
}

function formatList(items, limit = 3) {
  const list = unique(items);
  if (!list.length) return "—";
  if (list.length <= limit) return list.join("、");
  return `${list.slice(0, limit).join("、")} 等 ${list.length} 家`;
}

function topDimensions(supply) {
  return SUPPLY_KEYS
    .map((key) => ({ key, value: Number(supply[key]) || 0 }))
    .sort((a, b) => b.value - a.value);
}

function dimensionName(key) {
  return {
    antibody: "抗体供给", peptide: "多肽供给", commercial: "商业化供给",
    global: "全球供给", executive: "高管供给", mobility: "流动性",
  }[key] || key;
}

function priorityReason(company, data) {
  const supply = company.talentSupply || {};
  const stats = companyStats(company, data);
  if ((supply.antibody || 0) >= 75 && (supply.peptide || 0) >= 75) return "双平台供给是最强抓手";
  if ((supply.global || 0) >= 85) return "全球/申报供给强，适合生物制品许可申请/批准前检查场景";
  if (stats.candidates > 0) return "已有候选人可进入验证";
  return "暂无候选人，先做组织梳理而不是直接外联";
}

function buildComparison(rows, data) {
  const companies = rows.slice(0, 4);
  if (!companies.length) return null;
  const columns = companies.map((company) => ({ id: company.id, name: company.name, nameEn: company.nameEn || "" }));
  const numericRow = (label, getter) => {
    const values = companies.map((company) => Number(getter(company)) || 0);
    const max = Math.max(...values);
    return { label, values: values.map((value) => String(value)), best: values.map((value, index) => value === max ? index : -1).filter((index) => index >= 0) };
  };
  const textRow = (label, getter) => ({ label, values: companies.map((company) => String(getter(company) ?? "—")), best: [] });
  return {
    columns,
    rows: [
      numericRow("代理适配分", (company) => mandateFit(company, data)),
      numericRow("抗体供给", (company) => company.talentSupply?.antibody),
      numericRow("多肽供给", (company) => company.talentSupply?.peptide),
      numericRow("商业化供给", (company) => company.talentSupply?.commercial),
      numericRow("全球供给", (company) => company.talentSupply?.global),
      numericRow("候选人", (company) => companyStats(company, data).candidates),
      numericRow("证据", (company) => companyStats(company, data).evidence),
      textRow("类型", (company) => AGENT_TYPE_LABELS[company.primaryType] || company.primaryType),
      textRow("总部 / 地区", (company) => `${company.hq || "—"} · ${company.region || "—"}`),
      textRow("数据类别", (company) => dataClassLabel(company.dataClass)),
    ],
  };
}

export function buildCompanyAgentBrief({ data, parsed, rows, strictCount, relaxed = false, failures = [], manual = {} }) {
  const allCompanies = data.companies || [];
  const ranked = rows.slice();
  if (parsed.mode !== "compare") {
    const sortMetric = parsed.sortMetric || "fit";
    const direction = parsed.sortDir === "asc" ? 1 : -1;
    ranked.sort((a, b) => {
      const av = metricValue(a, sortMetric, data);
      const bv = metricValue(b, sortMetric, data);
      if (av !== bv) return (av - bv) * direction;
      return mandateFit(b, data) - mandateFit(a, data);
    });
  }
  const stats = rows.map((company) => ({ company, ...companyStats(company, data), fit: mandateFit(company, data) }));
  const withCandidates = stats.filter((item) => item.candidates > 0);
  const withoutCandidates = stats.filter((item) => item.candidates === 0);
  const synthetic = stats.filter((item) => item.company.synthetic || item.company.dataClass === "synthetic");
  const publicRows = stats.filter((item) => item.company.dataClass === "public_hypothesis");
  const verified = stats.filter((item) => item.company.verification === "verified");
  const candidateTotal = stats.reduce((sum, item) => sum + item.candidates, 0);
  const evidenceTotal = stats.reduce((sum, item) => sum + item.evidence, 0);
  const avgFit = average(stats.map((item) => item.fit));
  const top = ranked.slice(0, 4);
  const topNames = top.map((company) => company.name);
  const lowSort = Boolean(parsed.sortMetric) && (
    parsed.sortDir === "asc"
    || parsed.metrics.some((metric) => metric.key === parsed.sortMetric && metric.max != null && metric.min == null)
  );
  const sortedMetricLabel = AGENT_METRIC_LABELS[parsed.sortMetric] || "指标";
  const manualLabels = [];
  if (manual.type) manualLabels.push(`类型 ${AGENT_TYPE_LABELS[manual.type] || manual.type}`);
  if (manual.region) manualLabels.push(`地区 ${manual.region}`);
  if (manual.platform) manualLabels.push(`平台 ${AGENT_PLATFORM_LABELS[manual.platform] || manual.platform}`);
  if (manual.dataClass) manualLabels.push(`数据 ${dataClassLabel(manual.dataClass)}`);
  const manualActive = manualLabels.length > 0;

  const scopeParts = [];
  if (parsed.isFollowUp) scopeParts.push(`基于上一轮 ${parsed.contextCount} 家`);
  if (manualActive) scopeParts.push(`叠加手动筛选：${manualLabels.join("、")}`);
  if (parsed.limit && strictCount > rows.length) scopeParts.push(`符合 ${strictCount} 家，展示前 ${rows.length} 家`);
  if (relaxed) scopeParts.push("未完全匹配，按接近度展示");
  if (data.meta?.version) scopeParts.push(`数据集 ${datasetLabel(data.meta.version)}`);
  const scopeNote = scopeParts.join(" · ");

  const project = data.project || {};
  const client = data.client || {};
  const capabilities = data.capabilities || [];
  const gapFunctions = capabilities.filter((item) => item.build || /待补/.test(String(item.owner || "")));
  const pains = Object.entries(client.painChecklist || {}).filter(([, level]) => level === "high").map(([key]) => PAIN_LABELS[key] || key);
  const mandateLogic = `当前任务：${roleLabel(project.roleTitle)}（抗体 × 多肽）；客户阶段：${stageLabel(client.stage)}；CMC 团队 ${client.cmcTeam || "—"} 人，${gapFunctions.length}/${capabilities.length} 个职能待补/新建。代理适配分权重：抗体 28%、多肽 24%、全球 16%、商业化 14%、高管 5%、人才覆盖 8%、证据 5%。这是公司级排序指标，不是候选人匹配分。`;

  const understood = parsed.understood.map(([key, value]) => ({ key, value }));
  const confidence = parsed.confidence;
  const caveats = [
    "人才供给分数是分析师假设，不是个人能力或市场事实；不能从公司能力直接下推到员工个人。",
    "客户画像为演示假设；公开信息只能证明“存在”，不能证明“本人负责”。",
    "本智能体为本地确定性规则引擎，不调用外部模型或接口，也不会引入数据集之外的信息。",
  ];
  if (synthetic.length) caveats.push(`结果含 ${synthetic.length} 家模拟公司，只能用于演示，不能进入真实客户交付。`);
  if (verified.length === 0 && stats.length) caveats.push(`当前结果中没有已验证的公司记录；所有结论都需要补证据。`);

  if (!rows.length) {
    return {
      mode: parsed.mode,
      modeLabel: AGENT_MODE_LABELS[parsed.mode],
      headline: "没有可分析的公司结果。",
      understood,
      confidence,
      scopeNote,
      stats: [],
      sections: [{
        title: "为什么为空",
        body: manualActive
          ? "智能体条件与手动筛选叠加后为 0 家。先清除手动筛选，或把数值门槛下调 10–15 分。"
          : "当前条件没有命中。可以放宽地区/平台，或改用“分析当前筛选结果”。",
        bullets: failures.length ? [`未满足的条件：${failures.slice(0, 6).join("；")}`] : [],
      }],
      caveats,
      actions: [
        "清除手动筛选，或把数值门槛下调 10–15 分。",
        "先按平台/地区收窄，再补“有候选人”或“有证据”的条件。",
      ],
      followUps: ["分析当前筛选结果", "找中国、多肽供给不低于60的公司", "只看有候选人的公司"],
      matches: [],
      comparison: null,
      relaxed,
      strictCount,
      manualLabels,
      mandateLogic,
    };
  }

  const sections = [];
  const topStats = top.map((company) => stats.find((item) => item.company.id === company.id)).filter(Boolean);

  if (parsed.mode === "profile" && top.length === 1) {
    const company = top[0];
    const item = topStats[0] || { fit: mandateFit(company, data), candidates: 0, evidence: 0 };
    const dims = topDimensions(company.talentSupply || {});
    const strong = dims.slice(0, 2).map((dim) => `${dimensionName(dim.key)} ${dim.value}`).join("、");
    const weak = dims.slice(-2).reverse().map((dim) => `${dimensionName(dim.key)} ${dim.value}`).join("、");
    const cmcTop = Object.entries(company.cmcScores || {}).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([key, value]) => `${CMC_LABELS[key] || key} ${value}/5`).join("、");
    const linked = data.candidates.filter((candidate) => candidate.companyId === company.id).slice(0, 3);
    sections.push({
      title: "能力画像",
      body: `${company.name} 的代理适配分为 ${item.fit}。供给强项：${strong}；相对短板：${weak}。CMC 专长（分析师假设）：${cmcTop || "待补"}。`,
      bullets: [
        `平台：${Object.entries(company.platforms || {}).filter(([, enabled]) => enabled).map(([key]) => AGENT_PLATFORM_LABELS[key] || key).join(" / ") || "未标注"}`,
        `总部/地区：${company.hq || "—"} · ${company.region || "—"}；阶段：${stageLabel(company.stage)}`,
        `组织可见度：${(company.orgFunctions || []).slice(0, 8).join("、") || "待补"}`,
      ],
    });
    sections.push({
      title: "与当前任务的匹配",
      body: mandateLogic,
      bullets: [
        pains.length ? `客户高优先级痛点：${pains.join("、")}。` : "客户痛点未标注；先不要假设优先级。",
        `多肽供给 ${company.talentSupply?.peptide ?? "—"} / 全球供给 ${company.talentSupply?.global ?? "—"}：${(company.talentSupply?.peptide || 0) >= 75 ? "多肽是可讲故事的能力源" : "多肽需要外部补强"}；${(company.talentSupply?.global || 0) >= 75 ? "全球申报有支撑" : "全球申报是明显缺口"}。`,
      ],
    });
    sections.push({
      title: "人才可及性与证据",
      body: `${item.candidates} 位已映射候选人、${item.evidence} 条证据、${company.signals?.length || 0} 个战略信号。`,
      bullets: linked.length
        ? linked.map((candidate) => `${candidate.name} · ${candidate.title}`)
        : ["没有个人抓手；当前只能把该公司当作组织情报目标，不能直接生成候选人长名单。"],
    });
  } else if (parsed.mode === "compare" && top.length >= 2) {
    const a = top[0];
    const b = top[1];
    const sa = stats.find((item) => item.company.id === a.id);
    const sb = stats.find((item) => item.company.id === b.id);
    const dims = ["antibody", "peptide", "commercial", "global", "executive"];
    const deltas = dims.map((key) => ({ key, diff: (a.talentSupply?.[key] || 0) - (b.talentSupply?.[key] || 0) }))
      .filter((item) => Math.abs(item.diff) >= 5)
      .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff));
    const deltaText = deltas.slice(0, 4).map((item) => `${a.name} 在 ${dimensionName(item.key)} 上${item.diff > 0 ? "领先" : "落后"} ${Math.abs(item.diff)} 分`).join("；");
    const winner = (sa?.fit || 0) >= (sb?.fit || 0) ? a : b;
    sections.push({
      title: "关键差异",
      body: deltaText || "两家在供给结构上非常接近；必须用候选人、组织图和证据来区分。",
      bullets: [
        `代理适配分：${a.name} ${sa?.fit ?? "—"} / ${b.name} ${sb?.fit ?? "—"}。`,
        `候选人：${a.name} ${sa?.candidates ?? 0} 人 / ${b.name} ${sb?.candidates ?? 0} 人；证据：${sa?.evidence ?? 0} / ${sb?.evidence ?? 0} 条。`,
      ],
    });
    sections.push({
      title: "对客户的含义",
      body: `若客户当前最痛的是生物制品许可申请/全球申报，优先看全球供给和商业化供给；若是多肽平台补强，优先看多肽供给与多肽生产质量管理规范；若是组织搭建，优先看高管供给、团队规模与跨部门领导证据。`,
      bullets: [
        `全球供给：${a.name} ${a.talentSupply?.global ?? "—"} / ${b.name} ${b.talentSupply?.global ?? "—"}；商业化：${a.talentSupply?.commercial ?? "—"} / ${b.talentSupply?.commercial ?? "—"}。`,
        `多肽供给：${a.name} ${a.talentSupply?.peptide ?? "—"} / ${b.name} ${b.talentSupply?.peptide ?? "—"}。`,
        `当前数据下，${winner.name} 的代理适配分更高；若两者差距小于 2 分，不应只凭分数决策。`,
      ],
    });
    sections.push({
      title: "人才与证据",
      body: `两家合计 ${((sa?.candidates || 0) + (sb?.candidates || 0))} 位已映射候选人、${((sa?.evidence || 0) + (sb?.evidence || 0))} 条证据。`,
      bullets: [
        `${a.name}：${verificationLabel(a.verification)} · ${dataClassLabel(a.dataClass)}。`,
        `${b.name}：${verificationLabel(b.verification)} · ${dataClassLabel(b.dataClass)}。`,
      ],
    });
  } else {
    const medians = {};
    for (const key of ["antibody", "peptide", "commercial", "global", "executive"]) {
      medians[key] = median(stats.map((item) => Number(item.company.talentSupply?.[key]) || 0));
    }
    const mediansSorted = Object.entries(medians).sort((a, b) => b[1] - a[1]);
    const strongKey = mediansSorted[0]?.[0];
    const weakKey = mediansSorted[mediansSorted.length - 1]?.[0];
    const typeMix = countBy(rows, (company) => AGENT_TYPE_LABELS[company.primaryType] || company.primaryType);
    const regionMix = countBy(rows, (company) => company.region || "未知");
    const typeText = Object.entries(typeMix).sort((a, b) => b[1] - a[1]).map(([key, value]) => `${key} ${value}`).join("、");
    const regionText = Object.entries(regionMix).sort((a, b) => b[1] - a[1]).map(([key, value]) => `${key} ${value}`).join("、");
    sections.push({
      title: lowSort ? "低值排序与风险" : (parsed.mode === "analysis" ? "组合结论" : "结论与优先顺序"),
      body: lowSort
        ? `按 ${sortedMetricLabel} 从低到高排序，${formatList(topNames, 3)} 位于当前结果前列。低值不等于负面；需要区分“数据缺失”“能力短板”和“战略选择”，这类结果用于风险与缺口判断，不是推荐名单。`
        : parsed.mode === "analysis"
          ? `当前 ${rows.length} 家公司的组合：${typeText}；地区分布：${regionText}。第一优先仍是 ${formatList(topNames, 3)}。`
          : `在 ${allCompanies.length} 家公司中匹配 ${rows.length} 家。按当前任务，${formatList(topNames, 3)}进入第一梯队。`,
      bullets: topStats.map((item, index) => `${index + 1}. ${item.company.name}（适配 ${item.fit}）：抗体 ${item.company.talentSupply?.antibody ?? "—"} / 多肽 ${item.company.talentSupply?.peptide ?? "—"} / 全球 ${item.company.talentSupply?.global ?? "—"}；${item.candidates} 位候选人、${item.evidence} 条证据。${lowSort ? `当前 ${sortedMetricLabel} 为 ${metricValue(item.company, parsed.sortMetric, data)}。` : priorityReason(item.company, data) + "。"}`),
    });
    sections.push({
      title: "供给结构与任务",
      body: `样本中位供给：抗体 ${medians.antibody}、多肽 ${medians.peptide}、商业化 ${medians.commercial}、全球 ${medians.global}、高管 ${medians.executive}。${dimensionName(strongKey)}是最强项，${dimensionName(weakKey)}是共性短板。客户高优先级痛点：${pains.length ? pains.join("、") : "未标注"}；${gapFunctions.length}/${capabilities.length} 个 CMC 职能待补/新建。`,
      bullets: [
        `若客户要准备生物制品许可申请/批准前检查，全球供给与商业化供给应优先于单纯的抗体工艺分。`,
        `若客户要补多肽平台，多肽供给 ≥ 75 且多肽生产质量管理规范/分析证据完整，比“公司整体大”更重要。`,
        `当前结果中 ${publicRows.length} 家公开假设、${synthetic.length} 家模拟；模拟公司不能用于真实客户交付。`,
      ],
    });
    sections.push({
      title: "人才可及性",
      body: `${withCandidates.length}/${rows.length} 家有已映射候选人，共 ${candidateTotal} 人；${withoutCandidates.length} 家只有组织情报、没有个人抓手。`,
      bullets: [
        withCandidates.length ? `可先验证：${formatList(withCandidates.map((item) => `${item.company.name}（${item.candidates} 人）`), 4)}。` : "没有已映射候选人；先补个人抓手，不要直接生成长名单。",
        withoutCandidates.length ? `只做组织情报：${formatList(withoutCandidates.map((item) => item.company.name), 4)}。` : "所有结果都有人才抓手，可进入候选人验证。",
        `公司级供给分数不能自动下推为个人能力；下一步必须落到组织图、职责范围、汇报线和证据。`,
      ],
    });
    sections.push({
      title: "证据与数据边界",
      body: `${publicRows.length} 家公开假设、${synthetic.length} 家模拟数据、${verified.length} 家已验证；共 ${evidenceTotal} 条证据。`,
      bullets: [
        verified.length ? "已验证记录仍只能支持存在的判断，不能替代访谈和背调。" : "当前没有已验证记录，所有排序都只能作为研究假设。",
        `数据集：${datasetLabel(data.meta?.version) || "—"} · ${data.meta?.generatedAt || "—"}。`,
        stats.length >= 5 && unique(stats.map((item) => `${item.company.talentSupply?.antibody}-${item.company.talentSupply?.peptide}-${item.company.talentSupply?.global}`)).length < stats.length / 2
          ? "多家公司的供给值相同/接近，说明数据存在模板化或并列；不能只按分数决策。"
          : "供给值存在并列时，以候选人覆盖、证据质量和组织可见度作为二级排序。",
      ],
    });
  }

  let headline;
  if (relaxed) {
    headline = `没有完全匹配；以下 ${rows.length} 家是按接近度保留的候选，缺口主要在 ${formatList(failures.slice(0, 3), 3)}。`;
  } else if (parsed.mode === "compare" && top.length >= 2) {
    const a = top[0];
    const b = top[1];
    const sa = stats.find((item) => item.company.id === a.id);
    const sb = stats.find((item) => item.company.id === b.id);
    const winner = (sa?.fit || 0) >= (sb?.fit || 0) ? a : b;
    const gap = Math.abs((sa?.fit || 0) - (sb?.fit || 0));
    headline = `${a.name} 与 ${b.name} 对比：按当前任务，${winner.name} 略优（适配 ${sa?.fit ?? "—"} / ${sb?.fit ?? "—"}${gap < 2 ? "，差距小于 2 分" : ""}）；结论仍需用候选人证据验证。`;
  } else if (parsed.mode === "profile" && top.length === 1) {
    const company = top[0];
    const item = stats.find((entry) => entry.company.id === company.id);
    const dims = topDimensions(company.talentSupply || {});
    headline = `${company.name} 的代理适配分为 ${item?.fit ?? "—"}：强在 ${dimensionName(dims[0]?.key)} ${dims[0]?.value ?? "—"}，短板是 ${dimensionName(dims[dims.length - 1]?.key)} ${dims[dims.length - 1]?.value ?? "—"}；已映射 ${item?.candidates ?? 0} 位候选人、${item?.evidence ?? 0} 条证据。`;
  } else if (parsed.mode === "analysis") {
    headline = lowSort
      ? `按 ${sortedMetricLabel} 从低到高：${formatList(topNames, 3)} 位于前列；这组结果用于识别风险与缺口，不是推荐名单。`
      : `当前 ${rows.length} 家公司的组合画像：${formatList(topNames, 3)}进入第一梯队；${withCandidates.length} 家有候选人，${synthetic.length} 家为模拟数据。`;
  } else {
    headline = lowSort
      ? `按 ${sortedMetricLabel} 从低到高：${formatList(topNames, 3)} 位于前列；请先判断低值是数据缺失还是能力短板。`
      : `在当前 ${rows.length} 家匹配公司中，${formatList(topNames, 3)}进入第一梯队；建议按“证据 → 组织图 → 候选人”的顺序推进。`;
  }

  const matches = ranked.slice(0, 6).map((company) => {
    const item = stats.find((entry) => entry.company.id === company.id) || { candidates: 0, evidence: 0, fit: mandateFit(company, data) };
    return {
      id: company.id,
      name: company.name,
      nameEn: company.nameEn || "",
      hq: company.hq || "",
      region: company.region || "",
      primaryType: company.primaryType,
      dataClass: company.dataClass,
      synthetic: company.synthetic,
      fit: item.fit,
      candidates: item.candidates,
      evidence: item.evidence,
      reasons: [
        (company.talentSupply?.antibody || 0) >= 75 && (company.talentSupply?.peptide || 0) >= 75 ? "双平台" : "",
        (company.talentSupply?.peptide || 0) >= 85 ? "多肽强" : "",
        (company.talentSupply?.global || 0) >= 85 ? "全球强" : "",
        item.candidates ? `${item.candidates} 位候选人` : "",
      ].filter(Boolean).slice(0, 3),
    };
  });

  const followUps = [];
  if (parsed.mode === "compare") {
    followUps.push("把这两家按多肽供给重排");
    followUps.push("只看其中有多肽平台的");
    followUps.push("这两家的证据够吗？");
  } else if (lowSort) {
    followUps.push("分析当前筛选结果");
    followUps.push("只看有候选人的公司");
    followUps.push("哪些公司有多肽供给但缺少候选人？");
  } else {
    if (top.length >= 2) followUps.push(`比较 ${top[0].name} 与 ${top[1].name}`);
    followUps.push("只看有候选人的公司");
    followUps.push("哪些公司有多肽供给但缺少候选人？");
    followUps.push("分析当前筛选结果");
  }

  const actions = lowSort
    ? [
      `先核查 ${formatList(topNames, 3)} 的低值原因：是证据缺失、能力短板，还是战略选择。`,
      "把低值公司标成“待验证/不推荐”，不要直接进入客户短名单。",
      withCandidates.length ? `先从前 3 家的候选人开始补证据；其余公司只做组织情报。` : "先补候选人梳理，再做公司级判断。",
      "把客户痛点与待补职能转成硬门槛，复算画像 B / 画像 A。",
    ].filter(Boolean)
    : [
      top.length ? `先对 ${top[0].name} 做组织图：确认上游工艺 / 下游纯化 / 分析 / 制剂 / 制造科学 / 注册 CMC 的负责人、汇报线与团队规模。` : "",
      withCandidates.length ? `先验证 ${formatList(withCandidates.slice(0, 3).map((item) => item.company.name), 3)} 的候选人，面试验证职责范围、预算与生物制品许可申请/批准前检查责任；不要一次把 ${withCandidates.length} 家全部加入长名单。` : "",
      withoutCandidates.length ? `对 ${formatList(withoutCandidates.map((item) => item.company.name), 3)} 只做组织情报，不直接外联。` : "",
      top.length ? `对前 ${Math.min(3, top.length)} 家各补 2 条独立证据，再决定是否进入客户短名单。` : "",
      "把客户痛点与待补职能转成硬门槛，复算画像 B / 画像 A，而不是只看公司名气。",
    ].filter(Boolean);

  return {
    mode: parsed.mode,
    modeLabel: AGENT_MODE_LABELS[parsed.mode],
    headline,
    understood,
    confidence,
    scopeNote,
    stats: [
      { label: "匹配公司", value: String(rows.length), sub: strictCount > rows.length ? `符合 ${strictCount}` : `共 ${allCompanies.length}` },
      { label: "有人才抓手", value: String(withCandidates.length), sub: `${candidateTotal} 位候选人` },
      { label: "证据总量", value: String(evidenceTotal), sub: `${publicRows.length} 公开 / ${synthetic.length} 模拟数据` },
      { label: "平均适配", value: avgFit.toFixed(1), sub: "代理分 / 100" },
    ],
    sections,
    caveats: caveats.slice(0, 4),
    actions: actions.slice(0, 5),
    followUps: unique(followUps).slice(0, 4),
    matches,
    comparison: parsed.mode === "compare" ? buildComparison(ranked, data) : null,
    relaxed,
    strictCount,
    manualLabels,
    mandateLogic,
  };
}

export function agentExamples(data) {
  const companies = data.companies || [];
  const first = companies.find((company) => !company.synthetic) || companies[0];
  const second = companies.find((company) => company.id !== first?.id && !company.synthetic) || companies[1];
  return [
    "找中国、多肽供给不低于80的公司",
    first && second ? `比较 ${first.name} 与 ${second.name}` : "比较两家公司的能力结构",
    "抗体偶联平台且有多肽能力的公司",
    "哪些公司有多肽供给但缺少候选人？",
    "分析当前筛选结果",
  ];
}
