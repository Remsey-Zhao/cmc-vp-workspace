const ROUTES = [
  { name: "overview", path: "overview" },
  { name: "client", path: "client" },
  { name: "clientReverse", path: "client-reverse" },
  { name: "hypotheses", path: "hypotheses" },
  { name: "position", path: "position" },
  { name: "companies", path: "companies" },
  { name: "company", path: "company/:id" },
  { name: "companyIntel", path: "company-intelligence/:id" },
  { name: "orgMap", path: "org-map" },
  { name: "talent", path: "talent" },
  { name: "candidate", path: "candidate/:id" },
  { name: "assessment", path: "assessment" },
  { name: "fit", path: "fit" },
  { name: "outreach", path: "outreach" },
  { name: "interviews", path: "interviews" },
  { name: "recommendation", path: "recommendation" },
  { name: "operations", path: "operations" },
  { name: "market", path: "market" },
  { name: "news", path: "news" },
  { name: "evidence", path: "evidence" },
  { name: "settings", path: "settings" },
];

function matchPath(pattern, parts) {
  const p = pattern.split("/");
  if (p.length !== parts.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i += 1) {
    if (p[i].startsWith(":")) params[p[i].slice(1)] = decodeURIComponent(parts[i]);
    else if (p[i] !== parts[i]) return null;
  }
  return params;
}

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, "") || "overview";
  const [pathPart, queryPart] = raw.split("?");
  const parts = pathPart.split("/").filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(queryPart || ""));
  for (const route of ROUTES) {
    const params = matchPath(route.path, parts);
    if (params) return { name: route.name, params, query, path: pathPart };
  }
  return { name: "overview", params: {}, query, path: "overview" };
}

export function navigate(path) {
  const next = `#/${String(path).replace(/^#?\/?/, "")}`;
  if (location.hash === next) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  } else {
    location.hash = next;
  }
}

export function replaceQuery(query) {
  const current = parseHash();
  const qs = new URLSearchParams(query).toString();
  const base = current.path;
  history.replaceState(null, "", `#/${base}${qs ? `?${qs}` : ""}`);
}

export function routeHref(name, params = "", query = {}) {
  const map = {
    overview: "overview", client: "client", clientReverse: "client-reverse", hypotheses: "hypotheses",
    position: "position",
    companies: "companies", company: `company/${params}`, companyIntel: `company-intelligence/${params}`,
    orgMap: "org-map",
    talent: "talent", candidate: `candidate/${params}`, assessment: "assessment", fit: "fit",
    outreach: "outreach", interviews: "interviews", recommendation: "recommendation",
    operations: "operations", market: "market", news: "news", evidence: "evidence", settings: "settings",
  };
  const qs = new URLSearchParams(query).toString();
  return `#/${map[name] || name}${qs ? `?${qs}` : ""}`;
}

export function onChange(fn) {
  window.addEventListener("hashchange", fn);
  fn();
}
