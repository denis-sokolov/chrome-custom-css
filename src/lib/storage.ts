export type Area = "sync" | "local";

export type StoredValue = {
  css: string;
  textAttributesSelector: string;
  updated: number;
  /** base64 of deflate-raw(css); when present, `css` holds COMPRESSED_PLACEHOLDER. */
  cssDeflated?: string;
};

type PlainValue = Omit<StoredValue, "cssDeflated">;

/**
 * Non-empty so released versions (≤1.4.0), which delete sites with empty css
 * from sync everywhere, keep compressed sites and tell the user to update.
 */
export const COMPRESSED_PLACEHOLDER =
  "/* Update the Custom CSS extension to see these styles */";

const pipe = async (bytes: BufferSource, stream: GenericTransformStream) =>
  new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(stream)
    ).arrayBuffer()
  );

const toBase64 = (bytes: Uint8Array) => {
  let binary = "";
  for (let i = 0; i < bytes.length; i++)
    binary += String.fromCharCode(bytes[i]!);
  return btoa(binary);
};

const fromBase64 = (text: string) => {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

/** The value to store: compressed when that is smaller than plain. */
export const encode = async (value: PlainValue): Promise<StoredValue> => {
  const plain: StoredValue = {
    css: value.css,
    textAttributesSelector: value.textAttributesSelector,
    updated: value.updated,
  };
  const deflated = await pipe(
    new TextEncoder().encode(value.css),
    new CompressionStream("deflate-raw")
  );
  const compressed: StoredValue = {
    ...plain,
    css: COMPRESSED_PLACEHOLDER,
    cssDeflated: toBase64(deflated),
  };
  return utf8Bytes(JSON.stringify(compressed)) <
    utf8Bytes(JSON.stringify(plain))
    ? compressed
    : plain;
};

/** Reads back either stored shape as plain settings. */
export const decode = async (value: StoredValue): Promise<PlainValue> => {
  if (value.cssDeflated === undefined) return value;
  const { cssDeflated, ...rest } = value;
  const bytes = await pipe(
    fromBase64(cssDeflated),
    new DecompressionStream("deflate-raw")
  );
  return { ...rest, css: new TextDecoder().decode(bytes) };
};

export const keyFor = (domain: string) => "custom-css-" + domain;

const utf8Bytes = (text: string) => new TextEncoder().encode(text).length;

/** Chrome's own per-item measure for storage.sync: key plus JSON value, in UTF-8 bytes. Takes the encoded value. */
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
