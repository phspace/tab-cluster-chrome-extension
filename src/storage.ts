import { sanitizeRules, type Rule } from "./rules";

const RULES_KEY = "rules";
const GROUP_MAP_KEY = "groupMap";

export async function loadRules(): Promise<Rule[]> {
  const stored = await chrome.storage.sync.get(RULES_KEY);
  return sanitizeRules(stored[RULES_KEY]);
}

export async function saveRules(rules: Rule[]): Promise<void> {
  await chrome.storage.sync.set({ [RULES_KEY]: rules });
}

export function isRulesChange(changes: Record<string, chrome.storage.StorageChange>, area: string): boolean {
  return area === "sync" && RULES_KEY in changes;
}

type GroupMap = Record<string, number>;

const mapKey = (windowId: number, ruleId: string) => `${windowId}:${ruleId}`;

export async function getMappedGroup(windowId: number, ruleId: string): Promise<number | undefined> {
  const stored = await chrome.storage.session.get(GROUP_MAP_KEY);
  const map = (stored[GROUP_MAP_KEY] ?? {}) as GroupMap;
  return map[mapKey(windowId, ruleId)];
}

export async function setMappedGroup(windowId: number, ruleId: string, groupId: number): Promise<void> {
  const stored = await chrome.storage.session.get(GROUP_MAP_KEY);
  const map = (stored[GROUP_MAP_KEY] ?? {}) as GroupMap;
  map[mapKey(windowId, ruleId)] = groupId;
  await chrome.storage.session.set({ [GROUP_MAP_KEY]: map });
}
