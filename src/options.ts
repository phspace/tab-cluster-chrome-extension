import { GROUP_ALL_MESSAGE, type GroupAllResponse } from "./messages";
import { defaultGroupName, GROUP_COLORS, validatePattern, type GroupColor, type Rule } from "./rules";
import { loadRules, saveRules } from "./storage";

const SWATCH: Record<GroupColor, string> = {
  grey: "#9aa0a6",
  blue: "#1a73e8",
  red: "#d93025",
  yellow: "#f9ab00",
  green: "#188038",
  pink: "#d01884",
  purple: "#9334e6",
  cyan: "#007b83",
  orange: "#fa7b17",
};

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = $<HTMLFormElement>("add-form");
const patternInput = $<HTMLInputElement>("new-pattern");
const nameInput = $<HTMLInputElement>("new-name");
const colorSelect = $<HTMLSelectElement>("new-color");
const formError = $<HTMLParagraphElement>("form-error");
const list = $<HTMLUListElement>("rules");
const emptyState = $<HTMLParagraphElement>("empty");
const statusEl = $<HTMLParagraphElement>("status");
const groupAllButton = $<HTMLButtonElement>("group-all");

let rules: Rule[] = [];
let statusTimer: number | undefined;

function setStatus(message: string) {
  statusEl.textContent = message;
  window.clearTimeout(statusTimer);
  if (message) statusTimer = window.setTimeout(() => (statusEl.textContent = ""), 4000);
}

function fillColorOptions(select: HTMLSelectElement, selected?: GroupColor) {
  for (const color of GROUP_COLORS) {
    const option = document.createElement("option");
    option.value = color;
    option.textContent = color[0]!.toUpperCase() + color.slice(1);
    option.selected = color === selected;
    select.append(option);
  }
}

async function persist(message?: string) {
  await saveRules(rules);
  render();
  if (message) setStatus(message);
}

function iconButton(label: string, onClick: () => void, disabled = false, className = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.disabled = disabled;
  if (className) button.className = className;
  button.addEventListener("click", onClick);
  return button;
}

function renderRule(rule: Rule, index: number): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "rule";

  const swatch = document.createElement("span");
  swatch.className = "swatch";
  swatch.style.background = SWATCH[rule.color];

  const pattern = document.createElement("input");
  pattern.type = "text";
  pattern.value = rule.pattern;
  pattern.spellcheck = false;
  pattern.setAttribute("aria-label", "Domain pattern");
  pattern.addEventListener("change", () => {
    const result = validatePattern(pattern.value);
    if (!result.ok) {
      pattern.value = rule.pattern;
      setStatus(result.error);
      return;
    }
    rule.pattern = result.pattern;
    void persist("Rule updated.");
  });

  const name = document.createElement("input");
  name.type = "text";
  name.value = rule.name;
  name.setAttribute("aria-label", "Group name");
  name.addEventListener("change", () => {
    rule.name = name.value.trim() || defaultGroupName(rule.pattern);
    void persist("Rule updated.");
  });

  const color = document.createElement("select");
  color.setAttribute("aria-label", "Group color");
  fillColorOptions(color, rule.color);
  color.addEventListener("change", () => {
    rule.color = color.value as GroupColor;
    void persist("Rule updated.");
  });

  const actions = document.createElement("div");
  actions.className = "actions";
  actions.append(
    iconButton("Up", () => move(index, -1), index === 0),
    iconButton("Down", () => move(index, 1), index === rules.length - 1),
    iconButton("Delete", () => remove(index), false, "danger"),
  );

  item.append(swatch, pattern, name, color, actions);
  return item;
}

function render() {
  list.replaceChildren(...rules.map(renderRule));
  emptyState.hidden = rules.length > 0;
  groupAllButton.disabled = rules.length === 0;
}

function move(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= rules.length) return;
  const [rule] = rules.splice(index, 1);
  rules.splice(target, 0, rule!);
  void persist("Order saved.");
}

function remove(index: number) {
  rules.splice(index, 1);
  void persist("Rule deleted.");
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = validatePattern(patternInput.value);
  if (!result.ok) {
    formError.textContent = result.error;
    formError.hidden = false;
    patternInput.focus();
    return;
  }
  if (rules.some((rule) => rule.pattern === result.pattern)) {
    formError.textContent = "A rule with this pattern already exists.";
    formError.hidden = false;
    return;
  }
  formError.hidden = true;
  rules.push({
    id: crypto.randomUUID(),
    pattern: result.pattern,
    name: nameInput.value.trim() || defaultGroupName(result.pattern),
    color: colorSelect.value as GroupColor,
  });
  form.reset();
  colorSelect.value = "blue";
  void persist("Rule added. Matching tabs are being grouped.");
});

groupAllButton.addEventListener("click", async () => {
  groupAllButton.disabled = true;
  try {
    const response = (await chrome.runtime.sendMessage({ type: GROUP_ALL_MESSAGE })) as GroupAllResponse | undefined;
    if (!response?.ok) throw new Error(response?.error ?? "No response from the extension.");
    setStatus(response.moved === 0 ? "All matching tabs are already grouped." : `Grouped ${response.moved} tab(s).`);
  } catch (error) {
    setStatus(`Could not group tabs: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    groupAllButton.disabled = rules.length === 0;
  }
});

async function init() {
  fillColorOptions(colorSelect, "blue");
  rules = await loadRules();
  render();
}

void init();
