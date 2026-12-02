export const GROUP_COLORS = [
  "grey",
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "purple",
  "cyan",
  "orange",
] as const;

export type GroupColor = (typeof GROUP_COLORS)[number];

export interface Rule {
  id: string;
  pattern: string;
  name: string;
  color: GroupColor;
}

export type ValidationResult = { ok: true; pattern: string } | { ok: false; error: string };

const HOST_PATTERN_RE = /^[a-z0-9*]([a-z0-9*.-]*[a-z0-9*])?$/;

export function normalizePattern(input: string): string {
  let value = input.trim().toLowerCase();
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
  value = value.replace(/[/?#].*$/, "");
  value = value.replace(/:\d+$/, "");
  value = value.replace(/\.+$/, "");
  return value;
}

export function validatePattern(input: string): ValidationResult {
  const pattern = normalizePattern(input);
  if (!pattern) return { ok: false, error: "Enter a domain pattern, for example *.staging.example.com." };
  if (!HOST_PATTERN_RE.test(pattern)) {
    return { ok: false, error: "Use only letters, digits, dots, hyphens and * wildcards." };
  }
  if (/^\*+$/.test(pattern)) return { ok: false, error: "A pattern of only * would match every site." };
  return { ok: true, pattern };
}

export function globToRegExp(pattern: string): RegExp {
  const escaped = normalizePattern(pattern)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\-]/g, "\\$&"))
    .join("[^/]*");
  return new RegExp(`^${escaped}$`, "i");
}

export function hostnameFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.hostname.replace(/\.$/, "").toLowerCase() || null;
  } catch {
    return null;
  }
}

export function findMatchingRule(rules: readonly Rule[], hostname: string): Rule | null {
  for (const rule of rules) {
    if (globToRegExp(rule.pattern).test(hostname)) return rule;
  }
  return null;
}

export function defaultGroupName(pattern: string): string {
  const labels = normalizePattern(pattern)
    .split(".")
    .filter((label) => label && !label.includes("*"));
  return labels[0] ?? normalizePattern(pattern);
}

export function sanitizeRules(value: unknown): Rule[] {
  if (!Array.isArray(value)) return [];
  const rules: Rule[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null) continue;
    const { id, pattern, name, color } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof pattern !== "string") continue;
    const validated = validatePattern(pattern);
    if (!validated.ok) continue;
    rules.push({
      id,
      pattern: validated.pattern,
      name: typeof name === "string" && name.trim() ? name.trim() : defaultGroupName(validated.pattern),
      color: GROUP_COLORS.includes(color as GroupColor) ? (color as GroupColor) : "blue",
    });
  }
  return rules;
}
