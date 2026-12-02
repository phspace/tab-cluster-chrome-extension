import { groupAllTabs, groupTab } from "./grouping";
import { GROUP_ALL_MESSAGE } from "./messages";
import { isRulesChange } from "./storage";

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.id !== undefined) void groupTab(tab.id);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url || changeInfo.status === "complete" || changeInfo.pinned === false) {
    void groupTab(tabId);
  }
});

chrome.runtime.onInstalled.addListener(() => void groupAllTabs());
chrome.runtime.onStartup.addListener(() => void groupAllTabs());

chrome.storage.onChanged.addListener((changes, area) => {
  if (isRulesChange(changes, area)) void groupAllTabs();
});

chrome.action.onClicked.addListener(() => void chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== GROUP_ALL_MESSAGE) return false;
  groupAllTabs().then(
    (moved) => sendResponse({ ok: true, moved }),
    (error) => sendResponse({ ok: false, error: String(error) }),
  );
  return true;
});
