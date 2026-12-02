import { describe, expect, it } from "vitest";
import {
  defaultGroupName,
  findMatchingRule,
  globToRegExp,
  hostnameFromUrl,
  normalizePattern,
  sanitizeRules,
  validatePattern,
  type Rule,
} from "./rules";

const rule = (id: string, pattern: string, name = id): Rule => ({ id, pattern, name, color: "blue" });

describe("globToRegExp", () => {
  const re = globToRegExp("*.staging.example.com");

  it("matches subdomains at any depth", () => {
    expect(re.test("a.staging.example.com")).toBe(true);
    expect(re.test("app.dev.staging.example.com")).toBe(true);
  });

  it("requires a subdomain for a leading *.", () => {
    expect(re.test("staging.example.com")).toBe(false);
  });

  it("does not match other clusters or look-alike domains", () => {
    expect(re.test("a.prod.example.com")).toBe(false);
    expect(re.test("a.staging.example.com.evil.com")).toBe(false);
    expect(re.test("xstaging.example.com")).toBe(false);
  });

  it("treats dots literally", () => {
    expect(globToRegExp("a.b.de").test("axb.de")).toBe(false);
  });

  it("is case-insensitive and supports exact hosts", () => {
    expect(globToRegExp("Example.COM").test("example.com")).toBe(true);
    expect(globToRegExp("example.com").test("www.example.com")).toBe(false);
  });
});

describe("normalizePattern", () => {
  it("strips scheme, path, port and trailing dot", () => {
    expect(normalizePattern("  https://*.Staging.example.com:8443/path?x=1  ")).toBe("*.staging.example.com");
    expect(normalizePattern("example.com.")).toBe("example.com");
  });
});

describe("validatePattern", () => {
  it("accepts valid patterns and returns the normalized form", () => {
    expect(validatePattern("*.staging.example.com")).toEqual({ ok: true, pattern: "*.staging.example.com" });
    expect(validatePattern("https://example.com/")).toEqual({ ok: true, pattern: "example.com" });
  });

  it("rejects empty, catch-all and invalid patterns", () => {
    expect(validatePattern("   ").ok).toBe(false);
    expect(validatePattern("*").ok).toBe(false);
    expect(validatePattern("**").ok).toBe(false);
    expect(validatePattern("bad host!").ok).toBe(false);
  });
});

describe("hostnameFromUrl", () => {
  it("extracts hostnames from http(s) URLs only", () => {
    expect(hostnameFromUrl("https://A.staging.example.com/path")).toBe("a.staging.example.com");
    expect(hostnameFromUrl("chrome://extensions")).toBeNull();
    expect(hostnameFromUrl("about:blank")).toBeNull();
    expect(hostnameFromUrl("not a url")).toBeNull();
    expect(hostnameFromUrl(undefined)).toBeNull();
  });
});

describe("findMatchingRule", () => {
  it("returns the first matching rule in order", () => {
    const rules = [
      rule("specific", "app.staging.example.com"),
      rule("staging", "*.staging.example.com"),
      rule("prod", "*.prod.example.com"),
    ];
    expect(findMatchingRule(rules, "app.staging.example.com")?.id).toBe("specific");
    expect(findMatchingRule(rules, "api.staging.example.com")?.id).toBe("staging");
    expect(findMatchingRule(rules, "api.prod.example.com")?.id).toBe("prod");
    expect(findMatchingRule(rules, "example.com")).toBeNull();
  });
});

describe("defaultGroupName", () => {
  it("uses the first non-wildcard label", () => {
    expect(defaultGroupName("*.staging.example.com")).toBe("staging");
    expect(defaultGroupName("example.com")).toBe("example");
  });
});

describe("sanitizeRules", () => {
  it("drops invalid entries and fills defaults", () => {
    const result = sanitizeRules([
      { id: "1", pattern: "*.staging.example.com", name: "", color: "nope" },
      { id: "2", pattern: "*" },
      { pattern: "example.com" },
      null,
    ]);
    expect(result).toEqual([{ id: "1", pattern: "*.staging.example.com", name: "staging", color: "blue" }]);
    expect(sanitizeRules("garbage")).toEqual([]);
  });
});
