export type Area = "sync" | "local";

export type StoredValue = {
  css: string;
  textAttributesSelector: string;
  updated: number;
};

export const keyFor = (domain: string) => "custom-css-" + domain;

const utf8Bytes = (text: string) => new TextEncoder().encode(text).length;

/** Chrome's own per-item measure for storage.sync: key plus JSON value, in UTF-8 bytes. */
export const fitsInSync = (domain: string, value: StoredValue) =>
  utf8Bytes(keyFor(domain)) + utf8Bytes(JSON.stringify(value)) <=
  chrome.storage.sync.QUOTA_BYTES_PER_ITEM;

/**
 * True when sync rejected a write because the extension's whole sync space is full.
 * Chrome says "Resource::kQuotaBytes quota exceeded", the docs say QUOTA_BYTES;
 * write-rate errors (per minute/hour) deliberately do not match.
 */
export const isSyncFullError = (message: string) => {
  const normalized = message.replace(/_/g, "").toLowerCase();
  return normalized.includes("quotabytes") || normalized.includes("maxitems");
};
