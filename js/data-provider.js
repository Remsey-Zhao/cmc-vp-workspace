/**
 * Resolves the workspace dataset.
 *
 * Local FastAPI mode: no global is injected, so the generated data.js module is
 * loaded dynamically. Encrypted static-share mode: boot.js decrypts the payload
 * in the browser and assigns globalThis.CMC_SEED_DATA before importing the app,
 * so data.js is never shipped to the static host.
 */
let resolved = globalThis.CMC_SEED_DATA;

if (!resolved) {
  try {
    const mod = await import("./data.js");
    resolved = mod.seedData;
  } catch (error) {
    throw new Error(
      "Workspace data could not be loaded. Unlock the encrypted share or restore js/data.js."
    );
  }
}

export const seedData = resolved;
