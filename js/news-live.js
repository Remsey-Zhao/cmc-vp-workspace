/**
 * Optional browser-side live refresh for the public news page.
 *
 * The stable path is the same-origin news.json snapshot. This module is only
 * used when the user clicks “刷新新闻” or when the page has been open for a
 * while. It uses the public rss2json proxy because most RSS origins do not
 * expose CORS headers. Any failure falls back to the snapshot.
 */

const LIVE_FEEDS = [
  { name: "BioPharm International", url: "https://www.biopharminternational.com/rss" },
  { name: "PharmTech", url: "https://www.pharmtech.com/rss" },
  { name: "Manufacturing Chemist", url: "https://www.manufacturingchemist.com/rss" },
  { name: "Pharmaceutical Technology", url: "https://www.pharmaceutical-technology.com/feed/" },
  { name: "Cleanroom Technology", url: "https://www.cleanroomtechnology.com/rss", requirePharma: true },
  { name: "BioPharma Dive", url: "https://www.biopharmadive.com/feeds/news/" },
];

const CMC_TERMS = [
  "cmc", "chemistry, manufacturing", "drug substance", "drug product", "fill-finish", "fill finish",
  "biologics manufacturing", "manufacturing", "process development", "scale-up", "scale up",
  "tech transfer", "technology transfer", "gmp", "quality control", "formulation", "cdmo",
  "contract manufacturing", "contract development", "manufacturing capacity", "production capacity",
  "capacity expansion", "manufacturing plant", "production plant", "manufacturing facility",
  "production facility", "inspection", "batch release", "purification", "downstream", "upstream",
  "lyophilization", "sterile manufacturing", "aseptic processing", "analytical development", "bioprocess",
];

const PHARMA_TERMS = [
  "pharma", "biotech", "drug", "biologic", "peptide", "antibody", "adc", "vaccine",
  "therapy", "therapeutic", "medicine", "clinical", "fda", "ema", "cdmo", "gmp", "bioprocess",
];

const TOPIC_RULES = {
  多肽: ["peptide", "glp-1", "glp1", "semaglutide", "tirzepatide", "oligopeptide", "polypeptide"],
  抗体: ["antibody", "monoclonal", "mab", "bispecific", "biologic"],
  ADC: ["adc", "antibody-drug conjugate", "antibody drug conjugate", "payload", "linker", "conjugate"],
  CDMO: ["cdmo", "contract manufacturing", "contract development", "outsourcing"],
  产能: ["capacity", "expansion", "plant", "facility", "manufacturing site", "fill-finish", "scale-up", "scale up", "new site", "investment"],
  监管: ["fda", "ema", "regulatory", "approval", "inspection", "gmp", "bla", "ind", "compliance", "warning letter", "form 483"],
  质量: ["quality", "deviation", "recall", "contamination", "sterility", "out-of-spec", "capa"],
  工艺: ["process development", "tech transfer", "technology transfer", "purification", "downstream", "upstream", "analytical", "formulation", "lyophilization", "cell culture"],
  人事: ["appoint", "appointed", "ceo", "cto", "chief", "executive", "leadership", "hire", "joins", "names new"],
  交易: ["acquisition", "merger", "acquire", "deal", "partnership", "collaboration", "license", "investment", "funding"],
};

const COMPANIES = [
  "Roche", "Novartis", "AstraZeneca", "Eli Lilly", "Lilly", "Novo Nordisk", "Amgen",
  "Merck", "Lonza", "Bachem", "Samsung Biologics", "Seagen", "Daiichi Sankyo",
  "Pfizer", "GSK", "Takeda", "WuXi", "BeiGene", "Innovent", "Hengrui", "Henlius",
  "Junshi", "Akeso", "RemeGen", "CSPC", "Kelun", "Celltrion", "Sandoz", "Teva",
];

function hasTerm(text, term) {
  const escaped = String(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:[^a-z0-9]|$)`, "i").test(text);
}

function hasAny(text, terms) {
  return terms.some((term) => hasTerm(text, term));
}

function textOf(value) {
  const doc = new DOMParser().parseFromString(String(value || ""), "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}

function parseDate(value) {
  const time = Date.parse(value || "");
  return Number.isFinite(time) ? new Date(time).toISOString() : "";
}

function hash(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function classify(item) {
  const text = `${item.title} ${item.summary}`.toLowerCase();
  const topics = Object.entries(TOPIC_RULES)
    .filter(([, terms]) => hasAny(text, terms))
    .map(([topic]) => topic);
  if (!topics.length) topics.push("综合");

  let signal = "动态";
  const signalRules = [
    ["扩产", ["capacity", "expansion", "plant", "facility", "manufacturing site", "investment", "scale-up", "scale up"]],
    ["质量", ["recall", "warning letter", "deviation", "contamination", "sterility", "out-of-spec"]],
    ["监管", ["fda", "ema", "approval", "inspection", "gmp", "bla", "ind", "regulatory"]],
    ["交易", ["acquisition", "merger", "acquire", "deal", "license"]],
    ["合作", ["partnership", "collaboration", "agreement"]],
    ["人事", ["appoint", "ceo", "cto", "chief", "joins", "names new"]],
    ["融资", ["funding", "raises", "series", "investment"]],
  ];
  for (const [label, terms] of signalRules) {
    if (hasAny(text, terms)) { signal = label; break; }
  }

  let region = "全球";
  if (hasAny(text, ["china", "chinese", "beijing", "shanghai", "suzhou", "wuxi", "hangzhou"])) region = "中国";
  else if (hasAny(text, ["japan", "korea", "singapore", "india", "asia"])) region = "亚太";
  else if (hasAny(text, ["europe", "germany", "united kingdom", "switzerland", "ireland", "france", "italy", "spain", "denmark"])) region = "欧洲";
  else if (hasAny(text, ["u.s.", "united states", "fda", "boston", "new jersey", "california", "north carolina", "maryland"])) region = "美国";

  const companies = COMPANIES.filter((company) => hasTerm(text, company.toLowerCase())).slice(0, 5);
  let impact = 3;
  if (["扩产", "监管", "质量", "交易"].includes(signal)) impact += 1;
  if (topics.some((topic) => ["多肽", "ADC", "CDMO"].includes(topic))) impact += 1;
  impact = Math.min(5, impact);

  let why = "需结合公司管线、产能与组织证据验证；单条新闻不构成结论。";
  if (topics.includes("多肽")) why = "GLP-1/多肽商业化放量正在推高多肽工艺、纯化、GMP 与分析人才需求。";
  else if (topics.includes("ADC")) why = "ADC 偶联、linker/载荷与 CDMO 产能投资，会带动偶联工艺、分析和项目管理岗位。";
  else if (topics.includes("CDMO")) why = "CDMO 产能与客户结构变化，是判断外包转移、组织扩张和人才流动的重要信号。";
  else if (topics.includes("监管") || ["监管", "质量"].includes(signal)) why = "CMC 变更、检查与申报要求趋严，BLA/PAI、质量体系和注册 CMC 经验溢价。";
  else if (topics.includes("产能") || signal === "扩产") why = "商业化产能、技术转移与 MSAT 需求上行，制造运营高管更受关注。";
  else if (topics.includes("人事")) why = "高管与 CMC 一号位变动可能带来团队重组和人才流动窗口。";
  else if (topics.includes("交易")) why = "并购/合作会改变管线与生产网络，带来组织整合和人才再配置。";

  return {
    id: `live_${hash(`${item.title}|${item.url}`)}`,
    title: item.title,
    url: item.url,
    summary: item.summary.slice(0, 360),
    source: item.source,
    publishedAt: item.publishedAt,
    language: item.language,
    topics,
    signal,
    region,
    companies,
    impact,
    whyItMatters: why,
    live: true,
  };
}

async function fetchFeed(feed) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const url = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed.url)}&count=30`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    if (payload.status !== "ok" || !Array.isArray(payload.items)) throw new Error("proxy format error");
    const now = Date.now();
    return payload.items.map((item) => {
      const publishedAt = parseDate(item.pubDate);
      const title = textOf(item.title);
      const summary = textOf(item.description || item.content || "");
      const text = `${title} ${summary}`.toLowerCase();
      if (!title || !item.link || !publishedAt) return null;
      if (now - Date.parse(publishedAt) > 60 * 86400000) return null;
      if (!hasAny(text, CMC_TERMS)) return null;
      if (feed.requirePharma && !hasAny(text, PHARMA_TERMS)) return null;
      return classify({ title, url: item.link, summary, source: feed.name, publishedAt, language: "en" });
    }).filter(Boolean);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchLiveNews() {
  const results = await Promise.allSettled(LIVE_FEEDS.map(async (feed) => {
    try {
      const items = await fetchFeed(feed);
      return { name: feed.name, url: feed.url, count: items.length, status: "ok", items };
    } catch (error) {
      return { name: feed.name, url: feed.url, count: 0, status: "error", error: String(error?.message || error), items: [] };
    }
  }));
  const feeds = results.map((result) => result.status === "fulfilled" ? result.value : {
    name: "live feed", url: "", count: 0, status: "error", error: String(result.reason), items: [],
  });
  const items = feeds.flatMap((feed) => feed.items);
  if (!items.length) throw new Error("实时源暂时不可用");
  return { feeds: feeds.map(({ items: ignored, ...feed }) => feed), items };
}

export function mergeLiveSnapshot(base, live) {
  const baseItems = Array.isArray(base?.items) ? base.items : [];
  const merged = new Map();
  const key = (item) => `${String(item.title || "").toLowerCase().replace(/\W+/g, "").slice(0, 90)}|${String(item.url || "").split("?")[0]}`;
  for (const item of baseItems) merged.set(key(item), item);
  for (const item of live.items) merged.set(key(item), item);
  const items = [...merged.values()]
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
    .slice(0, 80);
  const sourceMap = new Map((base?.sources || []).map((source) => [source.name, source]));
  for (const feed of live.feeds) {
    sourceMap.set(feed.name, { ...feed, name: feed.name, url: feed.url, count: feed.count, status: feed.status, error: feed.error || "" });
  }
  const sources = [...sourceMap.values()];
  return {
    ...base,
    generatedAt: new Date().toISOString(),
    liveAt: new Date().toISOString(),
    mode: "live",
    sources,
    counts: {
      items: items.length,
      sourcesOk: sources.filter((source) => source.status === "ok").length,
      sourcesTotal: sources.length,
    },
    items,
  };
}
