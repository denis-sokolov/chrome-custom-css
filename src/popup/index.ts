import {
  cosmeticDomain,
  domainToOrigins,
  originToDomain,
  urlToOrigin,
} from "../lib/origins.js";
import { checkOrigin, request } from "../lib/permissions.js";
import { setupCssEditor } from "../lib/codemirror.js";
import { type Area, encode, fitsInSync } from "../lib/storage.js";
import type { SaveResult } from "../background/persist.js";

const $ = document.querySelector.bind(document) as (
  selector: string
) => HTMLElement;

const invalidTabStep = function () {
  $(".invalid-tab").style.display = "block";
};

const permissionStep = function (domain: string) {
  $(".request-permission-p").innerText = chrome.i18n.getMessage(
    "need_permission",
    cosmeticDomain(domain)
  );

  $(".request-permission-button").addEventListener("click", function () {
    const origins = domainToOrigins(domain);
    request(origins).then(function () {
      $(".request-permission").style.display = "none";
      mainStep(domain);
    });
  });

  $(".request-permission").style.display = "block";
};

const mainStep = async function (domain: string) {
  const reply = await chrome.runtime.sendMessage({
    type: "get-settings",
    domain,
  });
  const currentSettings = reply.settings;

  let statusCall = 0;
  async function showStatus(area: Area) {
    const call = ++statusCall;
    const info =
      area === "sync"
        ? "storage_info_synced"
        : fitsInSync(
            domain,
            await encode({ ...currentSettings, updated: Date.now() })
          )
        ? "storage_info_local_sync_full"
        : "storage_info_local_too_long";
    if (call !== statusCall) return;
    $(".storage-status-text").innerText = chrome.i18n.getMessage(
      area === "sync" ? "storage_synced" : "storage_local"
    );
    $("#storage-info").innerText = chrome.i18n.getMessage(info);
  }
  showStatus(reply.area);

  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg.type !== "save-result") return;
    for (const result of msg.results as SaveResult[]) {
      if (result.domain !== domain) continue;
      const failed = "error" in result;
      $(".save-error").hidden = !failed;
      if (!failed) showStatus(result.area);
    }
  });

  $(".main-textarea-label").innerText = chrome.i18n.getMessage(
    "main_textarea_label",
    cosmeticDomain(domain)
  );

  $(".main").style.display = "block";

  function sync() {
    chrome.runtime.sendMessage({
      type: "settings-changed",
      settings: currentSettings,
      domain: domain,
    });
  }

  // Have to create the editor after the element is visible,
  // or initially the cursor is not displayed.
  const editor = await setupCssEditor({
    doc: document,
    textarea: $(".main-textarea") as HTMLTextAreaElement,
    nestingLevel: 2,
    onChange: function (value) {
      currentSettings.css = value;
      sync();
    },
  });

  editor.setValue(currentSettings.css);

  const textInput = $(".text-attributes input") as HTMLInputElement;
  textInput.value = currentSettings.textAttributesSelector;
  textInput.addEventListener("input", function () {
    currentSettings.textAttributesSelector = textInput.value;
    sync();
  });
};

chrome.tabs.query({ active: true, currentWindow: true }, async function (tabs) {
  if (tabs.length !== 1) return;
  const url = tabs[0]!.url;
  if (!url) return invalidTabStep();
  const origin = urlToOrigin(url);
  const domain = originToDomain(origin);

  const allowed = await checkOrigin(origin);
  if (allowed) mainStep(domain);
  else permissionStep(domain);
});
