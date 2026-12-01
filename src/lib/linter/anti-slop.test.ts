import { describe, expect, it } from "vitest";
import { lintProposal } from "@/lib/linter/anti-slop";

const VALID_PROPOSAL = [
  "Klaviyo revenue drops fast when checkout flows fire late.",
  "",
  "Your Shopify store can recover those stalled carts with cleaner triggers, stronger segmentation, and consistent weekly campaign testing.",
  "",
  "For Sample Beauty Co., rebuilding pop-ups, core flows, and segmentation drove $50K+ in 30 days and 35% attributed revenue.",
  "",
  "Three quick steps:",
  "- Audit tracking, SPF/DKIM/DMARC domain auth, and engaged segments.",
  "- Fix Welcome, Abandoned Checkout, Browse, and Post-Purchase flows first.",
  "- Optimize weekly campaigns around revenue per recipient.",
  "",
  "Send me three things and I'll tell you what I'd fix first: your store URL, your current ESP (Klaviyo, Omnisend, etc.), and your biggest email challenge (revenue, flows or deliverability).",
].join("\n");

describe("lintProposal anti-slop 4-gate validator", () => {
  it("passes a clean, varied-rhythm proposal with verbatim locked facts", () => {
    const report = lintProposal(VALID_PROPOSAL, {
      lockedFacts: ["$50K+", "35%"],
      secretKeyword: null,
    });

    expect(report.passed).toBe(true);
    expect(report.lockedFactsPreserved).toBe(2);
    expect(report.lockedFactsTotal).toBe(2);
    expect(report.bannedMatches).toEqual([]);
    expect(report.monotoneRunDetected).toBe(false);
    expect(report.rhythmScore).toBeGreaterThan(4.0);
    expect(report.wordCount).toBeGreaterThanOrEqual(90);
    expect(report.wordCount).toBeLessThanOrEqual(210);
  });

  it("fails fact_check when a locked number or cert ID is missing or altered", () => {
    const report = lintProposal(VALID_PROPOSAL.replace("$50K+", "$90K"), {
      lockedFacts: ["$50K+", "35%", "CERT-PRODUCT-001"],
    });

    expect(report.passed).toBe(false);
    expect(report.lockedFactsPreserved).toBe(1);
    expect(report.lockedFactsTotal).toBe(3);
    expect(report.issues.some((i) => i.gate === "fact_check" && i.severity === "error")).toBe(
      true,
    );
  });

  it("flags taboo AI words, banned openers, I-openers, templates, and em-dash overuse", () => {
    const sloppyDraft = [
      "I am an expert ready to leverage a robust solution and delve into your Klaviyo.",
      "I hope this finds you well — it's not just email — it's a game-changer that will seamlessly elevate revenue.",
    ].join(" ");

    const report = lintProposal(sloppyDraft, { lockedFacts: [] });

    expect(report.passed).toBe(false);
    expect(report.bannedMatches).toEqual(
      expect.arrayContaining([
        "leverage",
        "robust",
        "delve",
        "seamlessly",
        "elevate",
        "game-changer",
        "i hope this finds you well",
        "i am an expert",
        "First-line 'I' opener",
        "em-dash (×2)",
      ]),
    );
  });

  it("detects 3+ consecutive sentences in the 14-18 word monotone band", () => {
    const monotoneDraft = [
      "Your Shopify store needs better email flows to convert abandoned checkouts into paying repeat buyers.",
      "Fixing your welcome series and browse abandonment triggers will immediately recover lost store revenue today.",
      "Clean customer segmentation and regular list hygiene will also protect your sender reputation every week.",
    ].join(" ");

    const report = lintProposal(monotoneDraft, { lockedFacts: [] });

    expect(report.monotoneRunDetected).toBe(true);
    expect(report.rhythmScore).toBeLessThanOrEqual(4.0);
    expect(report.passed).toBe(false);
    expect(
      report.issues.some((i) => i.gate === "readability_rhythm" && i.severity === "error"),
    ).toBe(true);
  });

  it("enforces secretKeyword placement at the very beginning of the proposal", () => {
    const missingKeyword = lintProposal(VALID_PROPOSAL, {
      lockedFacts: ["$50K+", "35%"],
      secretKeyword: "Blueberry",
    });
    expect(missingKeyword.passed).toBe(false);
    expect(
      missingKeyword.issues.some((i) => i.gate === "secret_keyword" && i.severity === "error"),
    ).toBe(true);

    const withKeyword = lintProposal(`Blueberry\n\n${VALID_PROPOSAL}`, {
      lockedFacts: ["$50K+", "35%"],
      secretKeyword: "Blueberry",
    });
    expect(withKeyword.passed).toBe(true);
  });

  it("emits a length warning when under 90 words or over 210 words", () => {
    const shortReport = lintProposal("Short pitch. Needs more detail. Fix flows today.", {
      lockedFacts: [],
    });
    expect(shortReport.wordCount).toBeLessThan(90);
    expect(shortReport.issues.some((i) => i.gate === "length" && i.severity === "warning")).toBe(
      true,
    );
  });
});
