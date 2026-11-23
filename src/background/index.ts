import { originToDomain, urlToDomain } from "../lib/origins.js";
import { onAddedOrigins } from "../lib/permissions.js";
import { makePersist } from "./persist.js";
import { getTabsForDomain, injectTabCode } from "../lib/tabs.js";
import { cleanup } from "./cleanup.js";

const persist = makePersist();

const initTab = async function (tab: chrome.tabs.Tab) {
  const url = tab.url;
  if (!url) return;
  const domain = urlToDomain(url);
  const t = await Promise.all([
    persist.get(domain),
    injectTabCode(tab, "src/content/index.js"),
  ]);
  const settings = t[0].settings;
  if (!settings.css) return;
  updateTab(tab, settings);
};

const initTabs = async function (tabs: chrome.tabs.Tab[]) {
  return Promise.all(tabs.map(initTab));
};

const updateTab = function (tab: chrome.tabs.Tab, settings: any) {
  chrome.tabs.sendMessage(tab.id!, {
    type: "your-settings-changed",
    settings: settings,
  });
};

setTimeout(() => cleanup(persist), 15000);

chrome.tabs.onUpdated.addListener((_id, _info, tab) => {
  initTab(tab);
});

onAddedOrigins(function (origins) {
  origins
    .map((origin) => originToDomain(origin))
    .forEach(async function (domain) {
      const tabs = await getTabsForDomain(domain);
      initTabs(tabs);
    });
});

chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
  if (msg.type !== "get-settings") return false;
  persist.get(msg.domain).then(sendResponse);
  return true;
});

// Not async: Chrome treats a returned promise as the reply to the sender,
// which would answer "get-settings" with undefined.
chrome.runtime.onMessage.addListener(function (msg) {
  if (msg.type !== "settings-changed") return;

  // Save
  persist.set(msg.domain, () => msg.settings);

  // Broadcast
  getTabsForDomain(msg.domain).then((tabs) =>
    tabs.forEach((tab) => updateTab(tab, msg.settings))
  );
});
