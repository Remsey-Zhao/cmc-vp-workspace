import { getData, update, audit, canEdit, role, setRole, resetWorkspace, exportWorkspace, importWorkspace, evidenceStats, dataQuality } from "../store.js";
import { routeHref } from "../router.js";
import { esc, panel, badge, dataBadge, toast, confirmDialog, download, sectionHead } from "../ui.js";

export function renderSettings(root) {
  const data = getData();
  const stats = evidenceStats();
  const quality = dataQuality();
  const settings = data.settings || {};
  const editable = canEdit();
  const lastSync = settings.lastSync;
  const shareMode = Boolean(globalThis.CMC_SHARE_MODE);

  root.innerHTML = `
    <div class="page-head">
      <div>
        <span class="eyebrow">SETTINGS · DATA GOVERNANCE</span>
        <h1>工作台设置</h1>
        <p class="page-sub">${shareMode ? "这是加密静态共享版：数据在浏览器内解密，使用集中式本地数据层；没有服务器端会话，也不会写入核心数据库。" : "这是一个交互式前端原型，使用集中式本地数据层；FastAPI 核心通过只读 API 状态检查复用。不要把原型描述成已具备真实全球搜索能力。"}</p>
      </div>
      <div class="page-actions">
        ${shareMode ? `<button class="btn" data-lock-workspace>锁定工作台</button>` : ""}
        <button class="btn" data-export-workspace>导出工作区 JSON</button>
        <button class="btn danger" data-reset-workspace>重置工作台数据</button>
      </div>
    </div>

    <div class="grid grid-2">
      ${panel("Project", `<div class="form-grid">
        <label class="field"><span>Project name</span><input class="input" data-project="name" value="${esc(data.project.name)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Role title</span><input class="input" data-project="roleTitle" value="${esc(data.project.roleTitle)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Status</span><input class="input" data-project="status" value="${esc(data.project.status)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Owner</span><input class="input" data-project="owner" value="${esc(data.project.owner)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Start date</span><input class="input" data-project="startDate" value="${esc(data.project.startDate)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Target date</span><input class="input" data-project="targetDate" value="${esc(data.project.targetDate)}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Target companies</span><input class="input" type="number" data-project="targetCompanies" value="${data.project.targetCompanies}" ${editable ? "" : "disabled"}></label>
        <label class="field"><span>Target candidates</span><input class="input" type="number" data-project="targetCandidates" value="${data.project.targetCandidates}" ${editable ? "" : "disabled"}></label>
      </div><div class="form-actions"><button class="btn primary" data-save-project ${editable ? "" : "disabled"}>保存项目设置</button></div>`, { kicker: "PROJECT" })}
      ${panel("Role & permissions", `<div class="field"><span>Demo role</span><select class="select" id="roleSelect">${[["consultant", "Consultant · 可编辑"], ["admin", "Admin · 可审核证据"], ["viewer", "Viewer · 只读"]].map(([v, l]) => `<option value="${v}" ${settings.role === v ? "selected" : ""}>${l}</option>`).join("")}</select></div><div class="notice warn" style="margin-top:10px"><strong>当前：${esc(settings.role || "consultant")}</strong><br>Viewer 不能编辑、拖拽、批准或审核；Admin 额外可审核证据。权限是演示级前端闸门，不是生产级 RBAC。</div><div class="divider"></div><div class="split-line"><span>Edit records</span><strong>${editable ? "allowed" : "blocked"}</strong></div><div class="split-line"><span>Review evidence</span><strong>${settings.role === "admin" ? "allowed" : "blocked"}</strong></div><div class="split-line"><span>Auto-send messages</span><strong class="tone-red">never</strong></div>`, { kicker: "ACCESS" })}
    </div>

    <div class="grid grid-2" style="margin-top:12px">
      ${shareMode
        ? panel("Encrypted static share", `<div class="notice"><strong>当前为加密静态共享版</strong><br>数据以 AES-256-GCM 密文存放在静态托管方；输入访问密钥后仅在浏览器内解密。没有服务器端会话，也没有 FastAPI 核心连接。</div><div class="split-line"><span>Transport</span><strong>AES-256-GCM</strong></div><div class="split-line"><span>Key derivation</span><strong>PBKDF2-SHA256</strong></div><div class="split-line"><span>Plaintext on host</span><strong class="tone-teal">none</strong></div><div class="split-line"><span>Session</span><strong>this tab only</strong></div><div class="notice warn" style="margin-top:10px">客户端密钥是访问闸门，不是生产级 SSO/MFA。获得密钥的人都能读取数据；请通过独立渠道传递密钥，并按需轮换。</div>`, { kicker: "ACCESS CONTROL" })
        : panel("Core API integration", `<div class="row" style="justify-content:space-between"><div><div class="card-kicker">FASTAPI CORE</div><p class="small muted" style="margin-top:4px">只读健康检查与项目报告快照；不会写入核心数据库。</p></div><span class="badge tone-teal">READ ONLY</span></div><div class="form-actions" style="justify-content:flex-start"><button class="btn" data-test-api>测试连接</button><button class="btn primary" data-pull-snapshot>拉取项目快照</button><a class="btn" href="/" target="_blank" rel="noreferrer">打开旧版 Console</a></div><div id="apiResult" style="margin-top:10px">${lastSync ? `<div class="notice"><strong>Last sync ${esc(lastSync.at)}</strong><br>${esc(lastSync.summary)}</div>` : `<div class="notice">尚未同步。点击“拉取项目快照”读取 /api/v1/projects/prj_cmc_vp/report。</div>`}</div>`, { kicker: "REUSE, NOT REWRITE" })}
      ${panel("Data layer", `<div class="split-line"><span>Storage</span><strong>localStorage · ${esc(data.meta.version)}</strong></div><div class="split-line"><span>Companies</span><strong>${quality.companies}</strong></div><div class="split-line"><span>Candidates</span><strong>${quality.candidates}</strong></div><div class="split-line"><span>Evidence</span><strong>${stats.total}</strong></div><div class="split-line"><span>Public hypotheses</span><strong>${quality.publicHypotheses}</strong></div><div class="split-line"><span>Synthetic</span><strong>${quality.synthetic}</strong></div><div class="split-line"><span>User input</span><strong>${quality.userEntered}</strong></div><div class="divider"></div><div class="row"><label class="btn small" style="cursor:pointer">导入 JSON<input type="file" id="importFile" accept="application/json" hidden></label><button class="btn small" data-export-workspace>导出</button></div><div class="notice" style="margin-top:9px">${shareMode ? "Mock Data 以加密载荷 <span class=\"code\">seed.enc.json</span> 提供，仅在解锁后进入浏览器内存；导入会覆盖当前本地工作区。" : "Mock Data 集中在 <span class=\"code\">js/data.js</span>；不散落在组件里。导入会覆盖当前本地工作区。"}</div>`, { kicker: "PERSISTENCE" })}
    </div>

    ${sectionHead("Data class legend", "NEVER MIX THEM SILENTLY")}
    <div class="panel"><div class="panel-body"><div class="grid grid-3">${[
      ["public_hypothesis", "公开来源假设，未核验；不能直接外联或推荐。"],
      ["synthetic", "模拟候选人/公司/履历；仅用于演示，不是真实人才。"],
      ["user_entered", "用户录入；需补证据与审核。"],
      ["inference", "分析推断；必须展示依据与置信度。"],
      ["fact", "公开事实；仍需原文复核。"],
      ["prediction", "预测；必须展示依据、截止日期与不确定性。"],
    ].map(([key, note]) => `<div class="card"><div class="row" style="justify-content:space-between">${dataBadge(key)}</div><p class="card-copy" style="margin-top:7px">${esc(note)}</p></div>`).join("")}</div></div></div>

    ${sectionHead("Audit trail", "APPEND-ONLY · LOCAL")}
    <div class="panel"><div class="table-wrap"><table class="data"><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Object</th><th>Detail</th></tr></thead><tbody>${data.audit.slice(0, 30).map((a) => `<tr><td class="code">${esc(a.at)}</td><td>${esc(a.actor)}</td><td>${esc(a.action)}</td><td class="code">${esc(a.objectType)} ${esc(a.objectId)}</td><td>${esc(a.detail)}</td></tr>`).join("")}</tbody></table></div></div>

    <div class="grid grid-2" style="margin-top:12px">
      ${panel("Scope truth", `<div class="notice"><strong>已完成（本原型）</strong><br>15 个可切换模块；公司/候选人详情；能力评分与权重敏感性；沟通草稿；面试记录；推荐报告；Kanban；证据中心；本地持久化；CSV/JSON/Markdown 导出。</div><div class="notice warn" style="margin-top:9px"><strong>未完成 / 不声称</strong><br>没有真实全球人才搜索 API；没有 LinkedIn/ATS 写入；没有自动外联；没有生产级认证；没有客户数据；没有 OCR；没有真实 S3 Object Lock/KMS。${shareMode ? "共享版使用客户端密钥加密，不是 SSO/MFA 或服务端访问控制。" : "FastAPI 核心仅作只读状态与快照复用。"}</div>`, { kicker: "HONEST STATUS" })}
      ${panel("Reset & export", `<p class="card-copy">重置会清除本地修改，恢复到内置数据版本。导出 JSON 可用于备份或在另一台机器导入。</p><div class="row" style="margin-top:12px"><button class="btn danger" data-reset-workspace>重置工作台数据</button><button class="btn" data-export-workspace>导出 JSON</button><a class="btn" href="${routeHref("overview")}">返回 Overview</a></div><div class="notice" style="margin-top:10px">版本：${esc(data.meta.version)} · generated ${esc(data.meta.generatedAt)}</div>`, { kicker: "MAINTENANCE" })}
    </div>
  `;

  root.querySelector("#roleSelect")?.addEventListener("change", (event) => {
    setRole(event.target.value);
    toast(`角色已切换为 ${event.target.value}`);
  });

  root.querySelector("[data-lock-workspace]")?.addEventListener("click", () => globalThis.CMC_LOCK?.());

  root.querySelector("[data-save-project]")?.addEventListener("click", () => {
    if (!canEdit()) return toast("只读角色无法保存", "red");
    update((draft) => {
      root.querySelectorAll("[data-project]").forEach((el) => {
        const key = el.dataset.project;
        draft.project[key] = el.type === "number" ? Number(el.value) : el.value;
      });
      audit("project.update", "project", draft.project.id, "保存项目设置");
    });
    toast("项目设置已保存");
  });

  root.querySelector("[data-test-api]")?.addEventListener("click", async () => {
    const box = root.querySelector("#apiResult");
    box.innerHTML = `<div class="notice">Testing /health…</div>`;
    try {
      const res = await fetch("/health", { headers: { "X-User-Id": "usr_owner" } });
      const json = await res.json();
      box.innerHTML = `<div class="notice"><strong>API ${res.ok ? "reachable" : "error"}</strong><br>${esc(JSON.stringify(json))}</div>`;
    } catch (error) {
      box.innerHTML = `<div class="notice danger"><strong>API unreachable</strong><br>${esc(error.message)} · 工作台仍可使用本地加密数据。</div>`;
    }
  });

  root.querySelector("[data-pull-snapshot]")?.addEventListener("click", async () => {
    const box = root.querySelector("#apiResult");
    box.innerHTML = `<div class="notice">Pulling project report…</div>`;
    try {
      const res = await fetch("/api/v1/projects/prj_cmc_vp/report", { headers: { "X-User-Id": "usr_owner" } });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const report = await res.json();
      const summary = `${report.candidate_count} candidates · ${report.evidence_count} evidence · ${report.claims_verified} verified claims · ${report.conflicts_open} open conflicts`;
      update((draft) => {
        draft.settings.lastSync = { at: new Date().toLocaleString("zh-CN", { hour12: false }), summary, report };
        audit("core.sync", "project", draft.project.id, `拉取核心快照：${summary}`);
      });
      box.innerHTML = `<div class="notice"><strong>Snapshot pulled · read only</strong><br>${esc(summary)}</div>`;
    } catch (error) {
      box.innerHTML = `<div class="notice danger"><strong>Snapshot unavailable</strong><br>${esc(error.message)} · 这不会影响本地工作台。</div>`;
    }
  });

  root.querySelector("[data-export-workspace]")?.addEventListener("click", () => download("cmc-workspace.json", exportWorkspace(), "application/json;charset=utf-8"));

  root.querySelector("#importFile")?.addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      importWorkspace(await file.text());
      toast("工作区已导入");
    } catch (error) {
      toast(`导入失败：${error.message}`, "red");
    }
  });

  root.querySelectorAll("[data-reset-workspace]").forEach((btn) => btn.addEventListener("click", () => {
    confirmDialog("重置工作台数据？", "所有本地修改、草稿、面试记录与证据审核将丢失。此操作不可撤销。", () => {
      resetWorkspace();
      toast("工作台数据已重置");
    }, "确认重置");
  }));
}
