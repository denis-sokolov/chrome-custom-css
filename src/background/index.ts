import {
  originToDomain,
  urlMatchesDomain,
  urlToDomain,
} from "../lib/origins.js";
import { getAllOrigins, onAddedOrigins, remove } from "../lib/permissions.js";
import { makePersist, type Settings } from "./persist.js";

const persist = makePersist();

const getTabsForDomain = async function (domain: string) {
  const tabMatchesDomain = function (tab: chrome.tabs.Tab, domain: string) {
    const url = tab.url;
    if (!url || !domain) return false;
    return urlMatchesDomain(url, domain);
  };

  const tabs = await chrome.tabs.query({});
  return tabs.filter((tab) => tabMatchesDomain(tab, domain));
};

const initTab = async function (tab: chrome.tabs.Tab) {
  const url = tab.url;
  if (!url) return;
  const domain = urlToDomain(url);
  const t = await Promise.all([persist.get(domain), injectTabCode(tab)]);
  const settings = t[0];
  if (!settings.css) return;
  updateTab(tab, settings);
};

const initTabs = async function (tabs: chrome.tabs.Tab[]) {
  return Promise.all(tabs.map(initTab));
};

const injectTabCode = async function (tab: chrome.tabs.Tab) {
  await chrome.scripting.executeScript({
    target: { tabId: tab.id! },
    files: ["src/content/index.js"],
  });
};

const updateTab = function (tab: chrome.tabs.Tab, settings: any) {
  chrome.tabs.sendMessage(tab.id!, {
    type: "your-settings-changed",
    settings: settings,
  });
};

setTimeout(async function () {
  const isWorthy = (settings: Settings) => Boolean(settings.css.trim());

  const items = await persist.getAll();
  const domainsToKeep = items
    .filter((item) => isWorthy(item.settings))
    .map((item) => item.domain);

  persist.remove(
    items.filter((item) => !isWorthy(item.settings)).map((item) => item.domain)
  );

  const origins = await getAllOrigins();
  const originsToDrop = origins.filter(
    (origin) => domainsToKeep.indexOf(originToDomain(origin)) === -1
  );
  remove(originsToDrop);
}, 15000);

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

chrome.runtime.onMessage.addListener(async function (msg) {
  if (msg.type !== "settings-changed") return;

  // Save
  persist.set(msg.domain, () => msg.settings);

  // Broadcast
  const tabs = await getTabsForDomain(msg.domain);
  tabs.forEach((tab) => updateTab(tab, msg.settings));
});
