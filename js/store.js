import { seedData } from "./data-provider.js";
import { assess, dimensionScores, DIMENSIONS } from "./model.js";

const STORAGE_KEY = "cmc_workspace_v1";
const clone = (value) => JSON.parse(JSON.stringify(value));
const listeners = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved?.data?.meta?.version !== seedData.meta.version) return null;
    return saved;
  } catch {
    return null;
  }
}

const saved = loadState();
const state = {
  data: saved?.data ? clone(saved.data) : clone(seedData),
  ui: {
    selectedCandidateId: saved?.ui?.selectedCandidateId || "cnd_syn_001",
    selectedCompanyId: saved?.ui?.selectedCompanyId || "org_syn_helix",
    compareIds: saved?.ui?.compareIds || ["cnd_syn_001", "cnd_syn_002", "cnd_syn_004"],
    profileId: saved?.ui?.profileId || "profile_b",
    evidenceId: saved?.ui?.evidenceId || null,
    filters: saved?.ui?.filters || {},
    selectedHypothesisId: saved?.ui?.selectedHypothesisId || "hyp_001",
    orgCompanyId: saved?.ui?.orgCompanyId || "org_cmc_002",
    orgFunctionKey: saved?.ui?.orgFunctionKey || "strategy",
    fitScenarioId: saved?.ui?.fitScenarioId || "fit_plus",
    fitCandidateId: saved?.ui?.fitCandidateId || "cnd_syn_001",
    fitPool: saved?.ui?.fitPool || "all",
  },
  session: {
    route: "overview",
    params: {},
    search: "",
  },
};

function persist() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ data: state.data, ui: state.ui })
    );
  } catch (error) {
    console.warn("workspace persist failed", error);
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emit() {
  for (const fn of listeners) fn();
}

export function getData() {
  return state.data;
}

export function getUI() {
  return state.ui;
}

export function getSession() {
  return state.session;
}

export function setSession(patch) {
  Object.assign(state.session, patch);
}

export function update(mutator, { render = true } = {}) {
  mutator(state.data);
  persist();
  if (render) emit();
}

export function commit() {
  persist();
  emit();
}

export function resetWorkspace() {
  state.data = clone(seedData);
  state.ui = {
    selectedCandidateId: "cnd_syn_001",
    selectedCompanyId: "org_syn_helix",
    compareIds: ["cnd_syn_001", "cnd_syn_002", "cnd_syn_004"],
    profileId: "profile_b",
    evidenceId: null,
    filters: {},
    selectedHypothesisId: "hyp_001",
    orgCompanyId: "org_cmc_002",
    orgFunctionKey: "strategy",
    fitScenarioId: "fit_plus",
    fitCandidateId: "cnd_syn_001",
    fitPool: "all",
  };
  persist();
  emit();
}

export function exportWorkspace() {
  return JSON.stringify({ data: state.data, ui: state.ui, exportedAt: new Date().toISOString() }, null, 2);
}

export function importWorkspace(raw) {
  const parsed = JSON.parse(raw);
  if (!parsed?.data?.meta || !Array.isArray(parsed.data.candidates) || !Array.isArray(parsed.data.companies)) {
    throw new Error("文件格式不正确：缺少 data.meta / candidates / companies");
  }
  state.data = clone(parsed.data);
  persist();
  emit();
}

export function role() {
  return state.data.settings?.role || "consultant";
}

export function canEdit() {
  return role() !== "viewer";
}

export function isAdmin() {
  return role() === "admin";
}

export function setRole(next) {
  state.data.settings = state.data.settings || {};
  state.data.settings.role = next;
  audit("settings.role", "settings", "role", `切换角色为 ${next}`);
  commit();
}

export function audit(action, objectType, objectId, detail) {
  state.data.audit.unshift({
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toLocaleString("zh-CN", { hour12: false }),
    actor: state.data.settings?.role === "viewer" ? "Viewer" : "AC · Partner",
    action,
    objectType,
    objectId,
    detail,
  });
  if (state.data.audit.length > 400) state.data.audit.length = 400;
}

export function nextId(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

// ---------------------------------------------------------------------------
// selectors
// ---------------------------------------------------------------------------

export function getCompany(id) {
  return state.data.companies.find((c) => c.id === id) || null;
}

export function getCandidate(id) {
  return state.data.candidates.find((c) => c.id === id) || null;
}

export function getEvidence(id) {
  return state.data.evidence.find((e) => e.id === id) || null;
}

export function getOrgMapping(companyId = state.ui.orgCompanyId) {
  return state.data.orgMappings?.find((m) => m.companyId === companyId) || state.data.orgMappings?.[0] || null;
}

export function getHypothesis(id = state.ui.selectedHypothesisId) {
  return state.data.clientHypotheses?.items?.find((h) => h.id === id) || state.data.clientHypotheses?.items?.[0] || null;
}

export function getFitScenario(id = state.ui.fitScenarioId) {
  return state.data.fitModel?.scenarios?.find((s) => s.id === id) || state.data.fitModel?.scenarios?.[0] || null;
}

export function getProfile(id = state.ui.profileId) {
  return state.data.profiles.find((p) => p.id === id) || state.data.profiles.find((p) => p.active) || state.data.profiles[0];
}

export function activeProfile() {
  return getProfile(state.ui.profileId);
}

export function candidateEvidence(candidateId) {
  return state.data.evidence.filter((e) => e.candidateId === candidateId);
}

export function companyEvidence(companyId) {
  return state.data.evidence.filter((e) => e.companyId === companyId);
}

export function companyCandidates(companyId) {
  return state.data.candidates.filter((c) => c.companyId === companyId);
}

export function companyName(id) {
  return getCompany(id)?.name || "—";
}

export function profileAssessment(candidate, profileId = state.ui.profileId) {
  return assess(candidate, getProfile(profileId));
}

export function rankedCandidates(profileId = state.ui.profileId) {
  const profile = getProfile(profileId);
  return [...state.data.candidates]
    .map((c) => ({ candidate: c, assessment: assess(c, profile) }))
    .sort((a, b) => b.assessment.overall - a.assessment.overall);
}

export function pipelineCounts() {
  const counts = {};
  for (const stage of ["researching", "longlist", "contacted", "interview", "shortlist", "recommended", "offer", "onboard", "not_interested"]) {
    counts[stage] = 0;
  }
  for (const c of state.data.candidates) counts[c.stage] = (counts[c.stage] || 0) + 1;
  return counts;
}

export function funnelCounts() {
  const reached = {
    researched: state.data.candidates.length,
    longlist: state.data.candidates.filter((c) => !["researching"].includes(c.stage)).length,
    contacted: state.data.candidates.filter((c) => ["contacted", "interview", "shortlist", "recommended", "offer", "onboard"].includes(c.stage)).length,
    interview: state.data.candidates.filter((c) => ["interview", "shortlist", "recommended", "offer", "onboard"].includes(c.stage)).length,
    shortlist: state.data.candidates.filter((c) => ["shortlist", "recommended", "offer", "onboard"].includes(c.stage)).length,
    recommended: state.data.candidates.filter((c) => ["recommended", "offer", "onboard"].includes(c.stage)).length,
  };
  return reached;
}

export function evidenceStats() {
  const stats = { total: state.data.evidence.length, verified: 0, pending: 0, conflicting: 0, synthetic: 0 };
  for (const e of state.data.evidence) {
    if (["verified", "multi_source"].includes(e.status)) stats.verified += 1;
    if (["pending", "partial", "unknown"].includes(e.status)) stats.pending += 1;
    if (e.status === "conflicting") stats.conflicting += 1;
    if (e.dataClass === "synthetic") stats.synthetic += 1;
  }
  return stats;
}

export function dataQuality() {
  const candidates = state.data.candidates;
  const companies = state.data.companies;
  const deep = candidates.filter((c) => c.synthetic || c.projects?.length).length;
  const researched = companies.filter((c) =>
    c.dataClass === "synthetic" ||
    c.verification === "partial" ||
    c.verification === "verified" ||
    (c.signals || []).some((s) => ["fact", "signal"].includes(s.classification))
  ).length;
  return {
    companies: companies.length,
    companiesResearched: researched,
    candidates: candidates.length,
    deep,
    publicHypotheses: candidates.filter((c) => c.dataClass === "public_hypothesis").length,
    synthetic: candidates.filter((c) => c.dataClass === "synthetic").length,
    userEntered: [
      ...candidates.filter((c) => c.dataClass === "user_entered"),
      ...companies.filter((c) => c.dataClass === "user_entered"),
      ...state.data.evidence.filter((e) => e.dataClass === "user_entered"),
    ].length,
    evidence: state.data.evidence.length,
    avgEvidence: Math.round((state.data.evidence.length / Math.max(candidates.length, 1)) * 10) / 10,
  };
}

export function marketDistribution() {
  const byType = {};
  for (const c of state.data.companies) {
    byType[c.primaryType] = (byType[c.primaryType] || 0) + 1;
  }
  return byType;
}

export function candidateSourceDistribution() {
  const byClass = { public_hypothesis: 0, synthetic: 0 };
  for (const c of state.data.candidates) byClass[c.dataClass] = (byClass[c.dataClass] || 0) + 1;
  return byClass;
}

export function competencySupply(profileId = state.ui.profileId) {
  const profile = getProfile(profileId);
  return DIMENSIONS.map((d) => {
    const values = state.data.candidates.map((c) => assess(c, profile).dims[d.key].level);
    const avg = values.reduce((a, b) => a + b, 0) / Math.max(values.length, 1);
    return { ...d, avg: Math.round(avg * 100) / 100 };
  });
}

export function topCandidates(profileId = state.ui.profileId, n = 5) {
  return rankedCandidates(profileId).slice(0, n);
}

export function profilePoolImpact(profileId) {
  const profile = getProfile(profileId);
  const rows = state.data.candidates.map((c) => ({ candidate: c, assessment: assess(c, profile) }));
  return {
    gatePass: rows.filter((r) => r.assessment.gatesPass).length,
    qualified: rows.filter((r) => r.assessment.overall >= 65).length,
    strong: rows.filter((r) => r.assessment.overall >= 80).length,
    avg: Math.round((rows.reduce((a, r) => a + r.assessment.overall, 0) / Math.max(rows.length, 1)) * 10) / 10,
  };
}

export function dimensionScoresFor(candidate) {
  return dimensionScores(candidate);
}

export function selectedCandidate() {
  return getCandidate(state.ui.selectedCandidateId) || state.data.candidates[0];
}

export function selectedCompany() {
  return getCompany(state.ui.selectedCompanyId) || state.data.companies[0];
}

export { state, DIMENSIONS };
