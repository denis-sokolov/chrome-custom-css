import { urlMatchesDomain } from "./origins.js";

export const getTabsForDomain = async function (domain: string) {
  const tabMatchesDomain = function (tab: chrome.tabs.Tab, domain: string) {
    const url = tab.url;
    if (!url || !domain) return false;
    return urlMatchesDomain(url, domain);
  };

  const tabs = await chrome.tabs.query({});
  return tabs.filter((tab) => tabMatchesDomain(tab, domain));
};

export const injectTabCode = async function (
  tab: chrome.tabs.Tab,
  path: string
) {
  await chrome.scripting.executeScript({
    target: { tabId: tab.id! },
    files: [path],
  });
};
