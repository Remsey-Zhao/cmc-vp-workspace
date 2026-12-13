/**
 * Import helpers for supplemental talent records.
 *
 * Accepts CSV or JSON from a local file/paste. The parser is intentionally
 * small and dependency-free; it never fetches URLs and never executes input.
 */

const CANONICAL_KEYS = {
  name: ["姓名", "名字", "name", "candidate", "候选人"],
  nameEn: ["英文名", "nameen", "englishname"],
  company: ["公司", "当前公司", "company", "currentcompany", "employer"],
  title: ["职位", "当前职位", "title", "role", "position"],
  region: ["地区", "城市", "region", "location", "city"],
  linkedin: ["领英", "领英主页", "linkedin", "linkedinurl", "linkedinprofile"],
  source: ["来源", "source", "sourcename", "信息来源"],
  sourceUrl: ["来源链接", "sourceurl", "url", "link", "信息链接"],
  notes: ["备注", "notes", "note", "摘要", "summary"],
  email: ["邮箱", "email", "e-mail"],
  pool: ["pool", "池", "分组"],
  stage: ["stage", "阶段", "状态"],
};

function normalizeHeader(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s_\-（）()【】[\]]+/g, "");
}

const HEADER_LOOKUP = Object.entries(CANONICAL_KEYS).reduce((map, [canonical, aliases]) => {
  for (const alias of aliases) map[normalizeHeader(alias)] = canonical;
  return map;
}, {});

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = String(text || "").replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];
    if (quoted) {
      if (char === '"' && next === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  if (!rows.length) return [];
  const headers = rows.shift().map((header) => String(header || "").trim());
  return rows
    .filter((values) => values.some((value) => String(value || "").trim()))
    .map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

function sanitizeHttpUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function normalizeRecord(raw) {
  const record = {};
  for (const [key, value] of Object.entries(raw || {})) {
    const canonical = HEADER_LOOKUP[normalizeHeader(key)];
    if (canonical && record[canonical] == null) record[canonical] = String(value ?? "").trim();
  }
  return record;
}

export function parseCandidates(text, filename = "") {
  const content = String(text || "").trim();
  const errors = [];
  if (!content) return { rows: [], errors: ["文件或粘贴内容为空。"] };
  if (content.length > 2_000_000) return { rows: [], errors: ["文件超过 2 MB，请拆分后导入。"] };

  let rawRows = [];
  const looksJson = /^\s*[[{]/.test(content) || /\.json$/i.test(filename);
  if (looksJson) {
    try {
      const parsed = JSON.parse(content);
      if (Array.isArray(parsed)) rawRows = parsed;
      else if (Array.isArray(parsed?.candidates)) rawRows = parsed.candidates;
      else if (parsed && typeof parsed === "object") rawRows = [parsed];
      else throw new Error("JSON 不是对象或数组");
    } catch (error) {
      return { rows: [], errors: [`JSON 解析失败：${error.message}`] };
    }
  } else {
    rawRows = parseCsv(content);
  }

  if (!rawRows.length) return { rows: [], errors: ["没有识别到数据行。"] };
  if (rawRows.length > 500) {
    errors.push(`文件有 ${rawRows.length} 行，仅导入前 500 行。`);
    rawRows = rawRows.slice(0, 500);
  }

  const rows = [];
  rawRows.forEach((raw, index) => {
    const record = normalizeRecord(raw);
    const name = record.name || "";
    if (!name) {
      errors.push(`第 ${index + 1} 行缺少姓名，已跳过。`);
      return;
    }
    const linkedin = String(record.linkedin || "").trim();
    const sourceUrl = String(record.sourceUrl || "").trim();
    if (linkedin && !sanitizeHttpUrl(linkedin)) errors.push(`第 ${index + 1} 行领英链接无效，已忽略。`);
    if (sourceUrl && !sanitizeHttpUrl(sourceUrl)) errors.push(`第 ${index + 1} 行来源链接无效，已忽略。`);
    rows.push({
      name,
      nameEn: record.nameEn || "",
      company: record.company || "待核实",
      title: record.title || "待核实",
      region: record.region || "待核实",
      linkedinUrl: sanitizeHttpUrl(linkedin),
      source: record.source || "用户导入",
      sourceUrl: sanitizeHttpUrl(sourceUrl),
      notes: record.notes || "",
      email: record.email || "",
      pool: ["A", "B", "C", "unassigned"].includes(record.pool) ? record.pool : "unassigned",
      stage: record.stage || "researching",
    });
  });

  return { rows, errors };
}

export function candidateImportTemplate() {
  return "姓名,公司,职位,地区,领英主页,来源,来源链接,备注";
}
