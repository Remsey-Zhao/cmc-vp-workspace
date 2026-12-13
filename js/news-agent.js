/**
 * Local market-forecast agent for the CMC news page.
 *
 * It consumes only the public news snapshot and the workspace market model.
 * The output is a documented rule-based hypothesis, not a live LLM forecast.
 */

const TOPIC_TONES = {
  多肽: "amber", ADC: "orange", CDMO: "violet", 产能: "teal", 监管: "blue",
  质量: "red", 工艺: "steel", 人事: "green", 交易: "amber", 综合: "gray",
};

const FORECAST_RULES = [
  {
    topic: "多肽",
    min: 1,
    outlook: "多肽 / GLP-1 CMC 产能与人才竞争继续升温",
    talent: "多肽工艺、纯化、GMP、分析、制剂与装置工程",
    horizon: "12–18 个月",
  },
  {
    topic: "ADC",
    min: 1,
    outlook: "ADC 偶联与 CDMO 产能投资延续，但当前样本仍小",
    talent: "偶联工艺、linker/载荷、分析、项目管理",
    horizon: "12–18 个月",
  },
  {
    topic: "产能",
    min: 5,
    outlook: "商业化产能、技术转移与 MSAT 岗位需求上行",
    talent: "制造运营、MSAT、技术转移、工程与供应链",
    horizon: "12–18 个月",
  },
  {
    topic: "监管",
    min: 8,
    outlook: "检查 / 变更 / 申报要求趋严，BLA / PAI / 注册 CMC 经验溢价",
    talent: "注册 CMC、质量体系、PAI 迎检、变更管理",
    horizon: "12–24 个月",
  },
  {
    topic: "CDMO",
    min: 4,
    outlook: "CDMO 客户审计、产能转移与组织调整增加",
    talent: "CDMO 管理、客户项目、质量与供应链",
    horizon: "12–18 个月",
  },
  {
    topic: "交易",
    min: 3,
    outlook: "并购 / 合作带来组织整合与高管流动窗口",
    talent: "整合管理、CMC 一号位、跨基地运营",
    horizon: "6–18 个月",
  },
  {
    topic: "人事",
    min: 2,
    outlook: "CMC 一号位变动带来团队重组和人才流动窗口",
    talent: "CMC VP / Head、基地负责人、质量负责人",
    horizon: "6–12 个月",
  },
];

function countBy(items, getter) {
  return items.reduce((counts, item) => {
    const values = getter(item);
    for (const value of Array.isArray(values) ? values : [values]) {
      if (!value) continue;
      counts[value] = (counts[value] || 0) + 1;
    }
    return counts;
  }, {});
}

function sortedCounts(counts) {
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh"));
}

function confidenceFor(count, min, sources) {
  if (count >= Math.max(2, min * 2) && sources >= 3) return "高";
  if (count >= min && sources >= 2) return "中";
  return "低";
}

function topicTone(topic) {
  return TOPIC_TONES[topic] || "gray";
}

function daysAgo(iso, base) {
  if (!iso) return null;
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return null;
  return Math.floor((base - time) / 86400000);
}

export function buildNewsAgentBrief(snapshot, data) {
  const items = Array.isArray(snapshot?.items) ? snapshot.items : [];
  const generated = Date.parse(snapshot?.generatedAt || "") || Date.now();
  const sources = Array.isArray(snapshot?.sources) ? snapshot.sources : [];
  const sourceCount = new Set(items.map((item) => item.source)).size;
  const recent7 = items.filter((item) => {
    const age = daysAgo(item.publishedAt, generated);
    return age != null && age <= 7;
  });
  const highImpact = items.filter((item) => Number(item.impact) >= 4);
  const topicCounts = countBy(items, (item) => item.topics || []);
  const signalCounts = countBy(items, (item) => item.signal || "动态");
  const regionCounts = countBy(items, (item) => item.region || "全球");
  const topics = sortedCounts(topicCounts).map(([label, count]) => ({
    label,
    count,
    share: items.length ? Math.round((count / items.length) * 100) : 0,
    tone: topicTone(label),
  }));
  const signals = sortedCounts(signalCounts).map(([label, count]) => ({ label, count }));
  const regions = sortedCounts(regionCounts).map(([label, count]) => ({ label, count }));

  const forecasts = FORECAST_RULES.map((rule) => {
    const count = topicCounts[rule.topic] || 0;
    if (count < rule.min) return null;
    const relatedSources = new Set(items.filter((item) => (item.topics || []).includes(rule.topic)).map((item) => item.source)).size;
    const relatedImpact = items
      .filter((item) => (item.topics || []).includes(rule.topic))
      .reduce((sum, item) => sum + (Number(item.impact) || 3), 0) / Math.max(1, count);
    return {
      topic: rule.topic,
      count,
      outlook: rule.outlook,
      talent: rule.talent,
      horizon: rule.horizon,
      confidence: confidenceFor(count, rule.min, relatedSources),
      basis: `过去 ${snapshot?.windowDays || 60} 天 ${count} 条相关新闻，来自 ${relatedSources} 个来源，平均影响 ${relatedImpact.toFixed(1)}/5。`,
      tone: topicTone(rule.topic),
    };
  }).filter(Boolean);

  const marketSegments = new Map((data.market?.segments || []).map(([label, count, share]) => [label, { count, share }]));
  const peptideShare = marketSegments.get("多肽 CMC")?.share;
  const dualShare = marketSegments.get("双平台")?.share;
  const commercialShare = marketSegments.get("商业化 CMC")?.share;
  const project = data.project || {};
  const client = data.client || {};
  const capabilities = data.capabilities || [];
  const gaps = capabilities.filter((item) => item.build || /待补/.test(String(item.owner || "")));

  const topTopicText = topics.slice(0, 3).map((item) => `${item.label} ${item.count}`).join("、");
  const topForecast = forecasts[0];
  const overallConfidence = Math.min(88, Math.round(
    38
    + Math.min(24, items.length * 0.55)
    + Math.min(14, sourceCount * 1.2)
    + Math.min(8, highImpact.length * 0.6)
  ));

  const headline = items.length
    ? `过去 ${snapshot?.windowDays || 60} 天捕获 ${items.length} 条 CMC 相关信号；${topTopicText} 是高频主题。12–18 个月看，${topForecast ? topForecast.outlook : "产能与监管压力仍是最确定的主题"}。`
    : "当前新闻快照为空；先运行新闻抓取，或查看监控源状态。";

  const findings = [];
  if (items.length) {
    findings.push({
      title: "新闻热度",
      body: `按标题与摘要做规则分类，共 ${items.length} 条；最近 7 天 ${recent7.length} 条，高影响 ${highImpact.length} 条。主题频次：${topics.slice(0, 5).map((item) => `${item.label} ${item.count}`).join("、")}。`,
      bullets: [
        `核心信号：${signals.slice(0, 4).map((item) => `${item.label} ${item.count}`).join("、")}。`,
        `来源覆盖：${sourceCount} 个媒体源；快照生成于 ${snapshot.generatedAt || "—"}。`,
      ],
    });
    findings.push({
      title: "区域与供给约束",
      body: `区域分布：${regions.slice(0, 4).map((item) => `${item.label} ${item.count}`).join("、")}。市场模型显示多肽 CMC 约占 ${peptideShare ?? "—"}%、双平台约 ${dualShare ?? "—"}%、商业化 CMC 约 ${commercialShare ?? "—"}%；新闻中的产能信号会放大稀缺岗位溢价。`,
      bullets: [
        `当前任务：${project.roleTitle || "CMC VP"}；客户阶段：${client.stage || "演示假设"}；${gaps.length}/${capabilities.length} 个 CMC 职能待补/新建。`,
        `招聘含义：多肽/ADC 产能新闻升温时，优先验证工艺、纯化、分析、MSAT 与注册 CMC 的复合背景，而不是只看公司名气。`,
      ],
    });
    findings.push({
      title: "预测边界",
      body: `本预测由本地规则引擎基于 ${items.length} 条新闻标题/摘要、${sourceCount} 个来源和市场模型生成；样本量、转载和分类误差会显著影响结论。`,
      bullets: [
        "预测是 12–18 个月的招聘/能力需求假设，不是市场规模预测或投资建议。",
        "相同新闻可能被多个来源转载；已按标题+URL 去重，但仍可能存在主题重复。",
      ],
    });
  }

  const caveats = [
    "新闻只读取公开 RSS 标题、摘要与链接，未核验全文；分类和“为什么重要”为规则推断。",
    "“实时”刷新通过公共 RSS 代理按需抓取；定时快照工作流为可选。都不是全网全量实时，付费墙和未提供 RSS 的来源会缺失。",
    "预测是招聘与能力需求的假设，不构成投资、交易或客户决策建议。",
  ];
  if ((topicCounts["多肽"] || 0) < 3) caveats.push(`多肽主题仅 ${topicCounts["多肽"] || 0} 条，相关结论置信度应下调。`);
  if ((topicCounts["ADC"] || 0) < 3) caveats.push(`ADC 主题仅 ${topicCounts["ADC"] || 0} 条，暂不足以形成独立趋势判断。`);

  const actions = [
    "把多肽/ADC/产能新闻对应的公司加入组织图与候选人 mapping 清单。",
    "对扩产、技术转移和质量事件，优先核查 CMC 一号位、基地负责人和 MSAT 负责人。",
    "把监管与质量信号转成 BLA/PAI、变更管理和数据完整性硬门槛。",
    "每周复核一次预测；单条新闻不能作为客户推荐或人才判断依据。",
  ];

  return {
    generatedAt: snapshot?.generatedAt || "",
    windowDays: snapshot?.windowDays || 60,
    headline,
    confidence: overallConfidence,
    stats: [
      { label: "新闻总量", value: String(items.length), sub: `${snapshot?.windowDays || 60} 天窗口` },
      { label: "最近 7 天", value: String(recent7.length), sub: "新信号" },
      { label: "高影响", value: String(highImpact.length), sub: "影响 ≥ 4/5" },
      { label: "来源", value: String(sourceCount), sub: `${sources.filter((source) => source.status === "ok").length} 个抓取成功` },
    ],
    topics,
    signals,
    regions,
    forecasts,
    findings,
    caveats,
    actions,
    marketNote: `市场模型：多肽 CMC ${peptideShare ?? "—"}% · 双平台 ${dualShare ?? "—"}% · 商业化 CMC ${commercialShare ?? "—"}%。`,
    overallConfidence,
    sourceCount,
  };
}

export function topicToneClass(topic) {
  return topicTone(topic);
}
