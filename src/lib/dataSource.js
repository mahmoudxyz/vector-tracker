/**
 * One load/save surface for two runtimes:
 *
 *  - Desktop (Electron): reads and writes the real labs.yaml on disk, the
 *    file you git-sync. This is the primary target.
 *  - Browser (`npm run dev`, or the built web bundle): there is no file to
 *    write, so edits persist to localStorage and the UI says so. This keeps
 *    the dev loop working without Electron.
 *
 * The bundled labs.yaml is only ever a *seed* — used to create the file on
 * first desktop launch, or as the starting point in the browser.
 */
import seed from "../data/example.yaml?raw";

const api = typeof window !== "undefined" ? window.phdAPI : null;
const WEB_KEY = "phd-track.yaml";

export const isDesktop = !!api;

/** @returns {Promise<{text:string, path:string|null, writable:boolean}>} */
export async function load() {
  if (api) {
    let { text, path } = await api.load();
    if (text == null) {
      // First launch: create the file from the bundled seed.
      text = seed;
      await api.save(text);
    }
    return { text, path, writable: true };
  }
  let text;
  try {
    const cached = localStorage.getItem(WEB_KEY);
    text = cached != null ? cached : seed;
  } catch {
    text = seed;
  }
  return { text, path: null, writable: false };
}

/** Persist the full YAML text. @returns {Promise<{path:string|null}>} */
export async function save(text) {
  if (api) return api.save(text);
  try {
    localStorage.setItem(WEB_KEY, text);
  } catch {
    /* storage unavailable — change stays for this session only */
  }
  return { path: null };
}

/** Desktop only: pick a different data file. @returns loaded file or null. */
export async function chooseFile() {
  if (!api) return null;
  const res = await api.choose();
  if (!res) return null;
  let { text, path } = res;
  if (text == null) {
    text = seed;
    await api.save(text);
  }
  return { text, path, writable: true };
}

export async function reveal() {
  if (api) await api.reveal();
}

/** Desktop only: create a new empty project file. @returns loaded file or null. */
export async function newProject() {
  if (!api || !api.newProject) return null;
  const res = await api.newProject();
  if (!res) return null;
  return { text: res.text, path: res.path, writable: true };
}

/** Subscribe to a menu action ("choose" | "reload"). Returns an unsubscribe. */
export function onMenu(event, handler) {
  if (api && api.onMenu) return api.onMenu(event, handler);
  return () => {};
}

/** Reset the browser copy back to the bundled seed (web only). */
export function resetWebToSeed() {
  try {
    localStorage.removeItem(WEB_KEY);
  } catch {
    /* ignore */
  }
  return seed;
}
