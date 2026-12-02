import { findMatchingRule, hostnameFromUrl, type Rule } from "./rules";
import { getMappedGroup, loadRules, setMappedGroup } from "./storage";

const NO_GROUP = chrome.tabGroups?.TAB_GROUP_ID_NONE ?? -1;

let queue: Promise<unknown> = Promise.resolve();

// Tab events fire in bursts; serializing prevents two tabs from creating duplicate groups for one rule.
export function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = queue.then(task);
  queue = result.catch((error) => console.error("Domain Tab Grouper:", error));
  return result;
}

async function findGroup(windowId: number, rule: Rule): Promise<number | undefined> {
  const mapped = await getMappedGroup(windowId, rule.id);
  if (mapped !== undefined) {
    try {
      const group = await chrome.tabGroups.get(mapped);
      if (group.windowId === windowId) return group.id;
    } catch {
      // Group was closed; fall through to lookup by title.
    }
  }
  const [byTitle] = await chrome.tabGroups.query({ windowId, title: rule.name });
  return byTitle?.id;
}

async function applyRuleToTab(tab: chrome.tabs.Tab, rules: Rule[], refreshGroup: boolean): Promise<boolean> {
  if (tab.id === undefined || tab.pinned) return false;
  const hostname = hostnameFromUrl(tab.url || tab.pendingUrl);
  if (!hostname) return false;
  const rule = findMatchingRule(rules, hostname);
  if (!rule) return false;

  const existingGroupId = await findGroup(tab.windowId, rule);

  if (existingGroupId !== undefined) {
    await setMappedGroup(tab.windowId, rule.id, existingGroupId);
    if (refreshGroup) {
      await chrome.tabGroups.update(existingGroupId, { title: rule.name, color: rule.color });
    }
    if (tab.groupId === existingGroupId) return false;
    await chrome.tabs.group({ tabIds: [tab.id], groupId: existingGroupId });
    return true;
  }

  const groupId = await chrome.tabs.group({ tabIds: [tab.id], createProperties: { windowId: tab.windowId } });
  await chrome.tabGroups.update(groupId, { title: rule.name, color: rule.color });
  await setMappedGroup(tab.windowId, rule.id, groupId);
  return true;
}

export function groupTab(tabId: number): Promise<void> {
  return enqueue(async () => {
    const [rules, tab] = await Promise.all([loadRules(), chrome.tabs.get(tabId).catch(() => undefined)]);
    if (!tab || rules.length === 0) return;
    await applyRuleToTab(tab, rules, false);
  });
}

export function groupAllTabs(): Promise<number> {
  return enqueue(async () => {
    const rules = await loadRules();
    if (rules.length === 0) return 0;
    const tabs = await chrome.tabs.query({});
    let moved = 0;
    for (const tab of tabs) {
      if (tab.groupId !== NO_GROUP && tab.groupId !== undefined) {
        const group = await chrome.tabGroups.get(tab.groupId).catch(() => undefined);
        const hostname = hostnameFromUrl(tab.url || tab.pendingUrl);
        const rule = hostname ? findMatchingRule(rules, hostname) : null;
        if (group && rule && group.title === rule.name) {
          await setMappedGroup(tab.windowId, rule.id, group.id);
          if (group.color !== rule.color) await chrome.tabGroups.update(group.id, { color: rule.color });
          continue;
        }
      }
      if (await applyRuleToTab(tab, rules, true)) moved++;
    }
    return moved;
  });
}
