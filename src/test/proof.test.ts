import { describe, expect, it } from "vitest";
import { checkCompletion, isValidProofUrl } from "@/lib/proof";

const takeaway = "Scoping with RICE cut two features.";

describe("proof links", () => {
  it("accepts GitHub, Figma, Notion and Loom links", () => {
    for (const url of [
      "https://github.com/me/app",
      "https://www.figma.com/file/abc",
      "https://www.notion.so/page-123",
      "https://me.notion.site/prd",
      "https://www.loom.com/share/xyz",
    ]) {
      expect(isValidProofUrl(url)).toBe(true);
    }
  });

  it("rejects other sites, bare domains and lookalikes", () => {
    for (const url of [
      "https://example.com/doc",
      "https://github.com",
      "http://github.com/me/app",
      "https://notgithub.com/me/app",
      "github",
      "",
    ]) {
      expect(isValidProofUrl(url)).toBe(false);
    }
  });
});

describe("manual deliverables", () => {
  it("stay locked without a valid proof link", () => {
    const r = checkCompletion({ kind: "manual", proofUrl: "", takeaway, hasVerifiedSync: false });
    expect(r.ok).toBe(false);
  });

  it("stay locked without a takeaway note", () => {
    const r = checkCompletion({
      kind: "manual",
      proofUrl: "https://github.com/me/app",
      takeaway: "ok",
      hasVerifiedSync: false,
    });
    expect(r.ok).toBe(false);
  });

  it("unlock with a proof link and a takeaway", () => {
    const r = checkCompletion({
      kind: "manual",
      proofUrl: "https://github.com/me/app",
      takeaway,
      hasVerifiedSync: false,
    });
    expect(r).toEqual({ ok: true, via: "proof" });
  });
});

describe("automated tasks", () => {
  it("cannot be completed by hand without a verified sync or fallback proof", () => {
    const r = checkCompletion({ kind: "automated", proofUrl: "", takeaway, hasVerifiedSync: false });
    expect(r.ok).toBe(false);
  });

  it("unlock from a verified sync log", () => {
    const r = checkCompletion({ kind: "automated", proofUrl: "", takeaway: "", hasVerifiedSync: true });
    expect(r).toEqual({ ok: true, via: "sync" });
  });

  it("unlock from a fallback proof link", () => {
    const r = checkCompletion({
      kind: "automated",
      proofUrl: "https://github.com/me/sql-notes",
      takeaway: "",
      hasVerifiedSync: false,
    });
    expect(r).toEqual({ ok: true, via: "fallback" });
  });
});
