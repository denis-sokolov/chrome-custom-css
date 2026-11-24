import {
  type Area,
  type StoredValue,
  decode,
  encode,
  fitsInSync,
  isSyncFullError,
  keyFor,
} from "../lib/storage.js";

export type Settings = {
  css: string;
  textAttributesSelector: string;
};

export type SaveResult =
  | { domain: string; area: Area }
  | { domain: string; error: string };

const prefix = keyFor("");
const isDomainKey = (key: string) => key.startsWith(prefix);
const domainFromKey = (key: string) => key.substring(prefix.length);
const settingsFromValue = (value: Partial<Settings>) => ({
  css: value.css || "",
  textAttributesSelector: value.textAttributesSelector || "",
});
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const write = async function (
  domain: string,
  value: StoredValue
): Promise<SaveResult> {
  const key = keyFor(domain);
  const stored = await encode(value);
  if (fitsInSync(domain, stored)) {
    try {
      await chrome.storage.sync.set({ [key]: stored });
    } catch (error) {
      const message = errorMessage(error);
      if (!isSyncFullError(message)) return { domain, error: message };
      return writeLocal(domain, stored);
    }
    await chrome.storage.local.remove(key).catch(() => {});
    return { domain, area: "sync" };
  }
  return writeLocal(domain, stored);
};

const writeLocal = async function (
  domain: string,
  value: StoredValue
): Promise<SaveResult> {
  const key = keyFor(domain);
  try {
    await chrome.storage.local.set({ [key]: value });
  } catch (error) {
    return { domain, error: errorMessage(error) };
  }
  try {
    // Reads are free; a remove counts against sync's write limits.
    const existing = await chrome.storage.sync.get(key);
    if (key in existing) await chrome.storage.sync.remove(key);
  } catch {
    // Both areas hold the key; reads prefer local, so the newest value wins.
  }
  return { domain, area: "local" };
};

export const makePersist = function () {
  const writeCache = new globalThis.Map<string, StoredValue>();
  let writeQueued = false;
  let flushing: Promise<void> = Promise.resolve();

  const flush = async function () {
    const results: SaveResult[] = [];
    for (const [key, value] of [...writeCache]) {
      results.push(await write(domainFromKey(key), value));
      if (writeCache.get(key) === value) writeCache.delete(key);
    }
    if (results.length)
      chrome.runtime
        .sendMessage({ type: "save-result", results })
        .catch(() => {});
  };

  const get = async function (
    domain: string
  ): Promise<{ settings: Settings; area: Area }> {
    const key = keyFor(domain);
    const local = await chrome.storage.local.get(key);
    const area: Area = key in local ? "local" : "sync";
    if (writeCache.has(key))
      return { settings: settingsFromValue(writeCache.get(key)!), area };
    if (area === "local")
      return {
        settings: settingsFromValue(await decode(local[key] as StoredValue)),
        area,
      };
    const sync = await chrome.storage.sync.get(key);
    const value = sync[key] as StoredValue | undefined;
    return {
      settings: settingsFromValue(value ? await decode(value) : {}),
      area,
    };
  };

  return {
    get: get,
    getAll: async function () {
      const [sync, local] = await Promise.all([
        chrome.storage.sync.get(null),
        chrome.storage.local.get(null),
      ]);
      const merged = new globalThis.Map<string, Promise<Partial<Settings>>>();
      for (const source of [sync, local])
        for (const [key, value] of Object.entries(source))
          if (isDomainKey(key)) merged.set(key, decode(value as StoredValue));
      for (const [key, value] of writeCache)
        merged.set(key, Promise.resolve(value));
      return Promise.all(
        [...merged].map(async ([key, value]) => ({
          domain: domainFromKey(key),
          settings: settingsFromValue(await value),
        }))
      );
    },
    remove: async function (domains: string[]) {
      const keys = domains.map(keyFor);
      keys.forEach((key) => writeCache.delete(key));
      await Promise.all([
        chrome.storage.sync.remove(keys),
        chrome.storage.local.remove(keys),
      ]);
    },
    set: async function (
      domain: string,
      change: (settings: Settings) => Settings
    ) {
      writeCache.set(keyFor(domain), {
        ...change((await get(domain)).settings),
        updated: Date.now(),
      });
      if (!writeQueued) {
        writeQueued = true;
        // Chrome limits sync writes at 120 per minute
        setTimeout(() => {
          writeQueued = false;
          flushing = flushing.then(flush);
        }, 1000);
      }
    },
  };
};
