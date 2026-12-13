import { esc } from "./ui.js";

export const CHART_COLORS = {
  teal: "#2dd4bf",
  green: "#34d399",
  amber: "#fbbf24",
  orange: "#fb923c",
  red: "#f87171",
  violet: "#a78bfa",
  blue: "#60a5fa",
  steel: "#94a3b8",
  gray: "#64748b",
  copper: "#d08a4f",
};

function color(name) {
  return CHART_COLORS[name] || name || CHART_COLORS.teal;
}

export function donut(items, { size = 176, thickness = 18, centerLabel = "", centerValue = "" } = {}) {
  const total = items.reduce((a, b) => a + Number(b.value || 0), 0) || 1;
  const r = (size - thickness) / 2;
  const cx = size / 2;
  const cy = size / 2;
  let angle = -Math.PI / 2;
  const paths = items
    .filter((i) => Number(i.value) > 0)
    .map((item) => {
      const share = Number(item.value) / total;
      const start = angle;
      const end = angle + share * Math.PI * 2;
      angle = end;
      const large = share > 0.5 ? 1 : 0;
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(end);
      const y2 = cy + r * Math.sin(end);
      return `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${color(item.color)}" stroke-width="${thickness}" stroke-linecap="butt"><title>${esc(item.label)}: ${item.value}</title></path>`;
    })
    .join("");
  return `<div class="donut-wrap"><svg class="donut" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="distribution chart">${paths}<circle cx="${cx}" cy="${cy}" r="${r - thickness / 2 - 1}" fill="none" stroke="rgba(255,255,255,.06)"/>${centerValue ? `<text x="${cx}" y="${cy - 2}" text-anchor="middle" class="donut-value">${esc(centerValue)}</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" class="donut-label">${esc(centerLabel)}</text>` : ""}</svg><div class="legend">${items.map((i) => `<div class="legend-row"><span class="legend-dot" style="background:${color(i.color)}"></span><span>${esc(i.label)}</span><strong>${i.value}</strong></div>`).join("")}</div></div>`;
}

export function barList(items, { max = null, tone = "teal", valueSuffix = "", showValue = true } = {}) {
  const m = max || Math.max(...items.map((i) => Number(i.value || 0)), 1);
  return `<div class="bar-list">${items.map((i) => `<div class="bar-row"><span class="bar-label">${esc(i.label)}</span><div class="bar-track"><i class="tone-${i.color || tone}" style="width:${Math.max(2, (Number(i.value || 0) / m) * 100)}%"></i></div>${showValue ? `<span class="bar-value">${esc(i.value)}${valueSuffix}</span>` : ""}</div>`).join("")}</div>`;
}

export function funnel(items, { tone = "teal" } = {}) {
  const max = Math.max(...items.map((i) => Number(i.value || 0)), 1);
  return `<div class="funnel">${items.map((item, index) => `<div class="funnel-row" data-action="funnel-jump" data-value="${esc(item.key || "")}">
    <span class="funnel-label">${String(index + 1).padStart(2, "0")} · ${esc(item.label)}</span>
    <div class="funnel-track"><i class="tone-${tone}" style="width:${Math.max(3, (Number(item.value || 0) / max) * 100)}%"></i><span>${item.value}${item.suffix || ""}</span></div>
  </div>`).join("")}</div>`;
}

export function radar(values, labels, { size = 260, tone = "teal", compareValues = null, compareTone = "orange" } = {}) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.34;
  const n = values.length;
  const point = (value, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / n;
    const radius = (Math.max(0, Math.min(100, value)) / 100) * r;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  };
  const rings = [20, 40, 60, 80, 100].map((ring) => {
    const pts = values.map((_, i) => point(ring, i).map((v) => v.toFixed(2)).join(",")).join(" ");
    return `<polygon points="${pts}" fill="none" stroke="rgba(148,163,184,.16)" stroke-width="1"/>`;
  }).join("");
  const axes = values.map((_, i) => {
    const [x, y] = point(100, i);
    return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(2)}" y2="${y.toFixed(2)}" stroke="rgba(148,163,184,.16)" stroke-width="1"/>`;
  }).join("");
  const polygon = (vals, stroke, fill) => {
    const pts = vals.map((v, i) => point(v, i).map((x) => x.toFixed(2)).join(",")).join(" ");
    return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
  };
  const labelsSvg = labels.map((label, i) => {
    const [x, y] = point(118, i);
    const anchor = x > cx + 8 ? "start" : x < cx - 8 ? "end" : "middle";
    return `<text x="${x.toFixed(2)}" y="${y.toFixed(2)}" text-anchor="${anchor}" class="radar-label">${esc(label)}</text>`;
  }).join("");
  return `<svg class="radar" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="competency radar">
    ${rings}${axes}${polygon(values, color(tone), `${color(tone)}22`)}${compareValues ? polygon(compareValues, color(compareTone), `${color(compareTone)}18`) : ""}${labelsSvg}
  </svg>`;
}

export function sparkline(values, { width = 120, height = 32, tone = "teal" } = {}) {
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const points = values.map((v, i) => {
    const x = (i / Math.max(values.length - 1, 1)) * width;
    const y = height - ((v - min) / Math.max(max - min, 1)) * (height - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="sparkline"><polyline points="${points}" fill="none" stroke="${color(tone)}" stroke-width="1.8"/></svg>`;
}

export function heatmap(rows, cols, matrix, { tone = "teal" } = {}) {
  return `<div class="heatmap" style="--heat-cols:${cols.length}"><div class="heat-head"><span></span>${cols.map((c) => `<span title="${esc(c)}">${esc(c)}</span>`).join("")}</div>${rows.map((row, ri) => `<div class="heat-row"><span>${esc(row)}</span>${cols.map((_, ci) => {
    const v = matrix[ri]?.[ci] ?? 0;
    const alpha = Math.max(0.05, Math.min(0.9, v / 100));
    return `<i style="background:${color(tone)};opacity:${alpha}" title="${v}"></i>`;
  }).join("")}</div>`).join("")}</div>`;
}

export function stackedBar(items, { height = 18 } = {}) {
  const total = items.reduce((a, b) => a + Number(b.value || 0), 0) || 1;
  return `<div class="stacked-bar" style="height:${height}px">${items.map((i) => `<i style="width:${(Number(i.value) / total) * 100}%;background:${color(i.color)}" title="${esc(i.label)}: ${i.value}"></i>`).join("")}</div>`;
}
