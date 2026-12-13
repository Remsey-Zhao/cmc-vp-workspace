/**
 * Entry point for the workspace.
 *
 * Local mode (no data-share attribute): import the app directly; data-provider.js
 * loads the generated data.js module.
 *
 * Encrypted static-share mode (data-share="1"): fetch the AES-GCM payload, ask
 * for the access key, decrypt in memory, then import the same app. The static
 * host only ever receives ciphertext, never data.js or the key.
 */
const root = document.documentElement;
const appRoot = document.getElementById("app");
const SHARE_MODE = root.dataset.share === "1";
const DATA_URL = root.dataset.dataUrl || "./seed.enc.json";
const SESSION_KEY = "cmc_workspace_unlock_v1";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

let payloadPromise = null;
let attemptCount = 0;

function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function getPayload() {
  if (!payloadPromise) {
    payloadPromise = fetch(DATA_URL, { cache: "no-store", credentials: "same-origin" }).then(async (response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (payload.version !== 1 || payload.kdf !== "PBKDF2-SHA256" || !payload.ciphertext) {
        throw new Error("unsupported payload format");
      }
      return payload;
    });
  }
  return payloadPromise;
}

async function deriveKey(passphrase, payload) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: base64ToBytes(payload.salt),
      iterations: payload.iterations,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    true,
    ["decrypt"]
  );
}

async function decryptPayload(key, payload) {
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: base64ToBytes(payload.iv),
      additionalData: encoder.encode(payload.aad || "cmc-workspace-share-v1"),
    },
    key,
    base64ToBytes(payload.ciphertext)
  );
  return JSON.parse(decoder.decode(plain));
}

function setStatus(message, tone = "") {
  const el = document.getElementById("unlockStatus");
  if (!el) return;
  el.textContent = message;
  el.className = `gate-status${tone ? ` ${tone}` : ""}`;
}

function bindGate() {
  const form = document.getElementById("unlockForm");
  const input = document.getElementById("unlockKey");
  const reveal = document.getElementById("unlockReveal");
  const remember = document.getElementById("unlockRemember");
  input?.focus();

  reveal?.addEventListener("click", () => {
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    reveal.textContent = showing ? "显示" : "隐藏";
    reveal.setAttribute("aria-label", showing ? "显示密钥" : "隐藏密钥");
    input.focus();
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const keyText = input.value.trim();
    if (!keyText) {
      setStatus("请输入访问密钥。", "error");
      input.focus();
      return;
    }

    const submit = form.querySelector(".gate-submit");
    submit.disabled = true;
    submit.textContent = "正在解密…";
    setStatus("正在验证密钥并解密本地数据…");

    try {
      const payload = await getPayload();
      const key = await deriveKey(keyText, payload);
      const data = await decryptPayload(key, payload);
      if (remember?.checked) {
        try {
          const rawKey = new Uint8Array(await crypto.subtle.exportKey("raw", key));
          sessionStorage.setItem(SESSION_KEY, bytesToBase64(rawKey));
        } catch {
          /* sessionStorage can be unavailable in hardened browsers */
        }
      }
      await bootApp(data);
    } catch (error) {
      attemptCount += 1;
      const payloadFailure = error?.message?.startsWith("HTTP ") || error?.message === "unsupported payload format";
      const message = payloadFailure
        ? `加密数据加载失败（${error.message}）。请刷新页面或联系项目负责人。`
        : attemptCount >= 5
          ? "密钥仍不正确。请确认密钥来源，或联系项目负责人重置访问密钥。"
          : "密钥不正确。请检查大小写与连字符后重试。";
      setStatus(message, "error");
      submit.disabled = false;
      submit.textContent = "解锁工作台";
      input.select();
    }
  });
}

function renderGate(reason = "") {
  document.body.classList.add("share-locked");
  appRoot.innerHTML = `
    <div class="gate-shell">
      <div class="gate-grid" aria-hidden="true"></div>
      <div class="gate-card">
        <div class="gate-brand">
          <span class="gate-mark">CMC</span>
          <span class="gate-brand-copy"><strong>INTELLIGENCE</strong><small>EXECUTIVE SEARCH</small></span>
        </div>
        <span class="gate-kicker">ENCRYPTED WORKSPACE · AUTHORISED ACCESS</span>
        <h1>CMC VP Search Intelligence</h1>
        <p class="gate-lead">这是一个受密钥保护的静态工作台。服务器只保存加密后的数据；输入访问密钥后，浏览器会在本地解密并打开目标公司地图、候选人情报与证据中心。</p>
        <form id="unlockForm" autocomplete="off">
          <label class="gate-label" for="unlockKey">访问密钥</label>
          <div class="gate-input-row">
            <input id="unlockKey" name="key" type="password" autocomplete="current-password" spellcheck="false" placeholder="输入项目负责人提供的密钥" aria-describedby="unlockStatus">
            <button id="unlockReveal" class="gate-reveal" type="button" aria-label="显示密钥">显示</button>
          </div>
          <label class="gate-remember"><input id="unlockRemember" type="checkbox" checked> 在本标签页内记住解锁状态</label>
          <button class="gate-submit" type="submit">解锁工作台</button>
          <p id="unlockStatus" class="gate-status${reason ? " error" : ""}" role="status">${reason ? reason : ""}</p>
        </form>
        <div class="gate-foot">
          <div class="gate-tech"><span>AES-256-GCM</span><span>PBKDF2-SHA256</span><span>NO PLAINTEXT DATA</span></div>
          <p>公开姓名与职位仍属于待核验的公开来源假设，不是已验证事实。未知不等于负面；系统不会自动外联或写入 ATS。</p>
        </div>
      </div>
      <div class="gate-aside" aria-hidden="true">
        <span>CMC / 2026</span>
        <strong>Evidence first.<br>Access controlled.</strong>
        <small>Antibody × Peptide<br>CMC VP mandate</small>
      </div>
    </div>`;
  bindGate();
}

async function bootApp(data) {
  globalThis.CMC_SEED_DATA = data;
  globalThis.CMC_SHARE_MODE = true;
  globalThis.CMC_LOCK = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
    location.replace(location.pathname + location.search);
  };
  document.body.classList.remove("share-locked");
  document.body.classList.add("share-unlocked");
  appRoot.innerHTML = `<div class="boot"><div class="boot-mark">CMC</div><p>Opening decrypted workspace…</p></div>`;
  try {
    await import("./app.js");
  } catch (error) {
    console.error(error);
    appRoot.innerHTML = `<div class="gate-shell"><div class="gate-card"><span class="gate-kicker">BOOT ERROR</span><h1>工作台加载失败</h1><p class="gate-lead">数据已解密，但界面资源加载失败。请刷新页面；若问题持续，请联系项目负责人。</p></div></div>`;
  }
}

async function resumeSession() {
  let cached = null;
  try {
    cached = sessionStorage.getItem(SESSION_KEY);
  } catch {
    return false;
  }
  if (!cached) return false;
  try {
    const payload = await getPayload();
    const key = await crypto.subtle.importKey(
      "raw",
      base64ToBytes(cached),
      { name: "AES-GCM" },
      false,
      ["decrypt"]
    );
    const data = await decryptPayload(key, payload);
    await bootApp(data);
    return true;
  } catch {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
    return false;
  }
}

if (!SHARE_MODE) {
  import("./app.js").catch((error) => {
    console.error(error);
    appRoot.innerHTML = `<div class="empty-state"><h3>工作台加载失败</h3><p>请确认通过 FastAPI 的 /workspace 访问。</p></div>`;
  });
} else {
  (async () => {
    if (await resumeSession()) return;
    renderGate();
    try {
      await getPayload();
    } catch (error) {
      setStatus(`加密数据加载失败（${error.message}）。请刷新页面或联系项目负责人。`, "error");
    }
  })();
}
