import { describe, expect, it } from "vitest";
import { adultEligible, baseTarget, boundsFor, clampProposal, type Profile } from "./meta";

const him: Profile = { sex: "m", birthYear: 1996, heightM: 1.78, activity: "moderate", goalDirection: "maintain" };
const her: Profile = { sex: "f", birthYear: 1991, heightM: 1.65, activity: "sedentary", goalDirection: "lose" };

describe("adult eligibility from birth year", () => {
  it("requires a year that establishes adulthood without knowing the birthday", () => {
    expect(adultEligible(2007, 2026)).toBe(true);
    expect(adultEligible(2008, 2026)).toBe(false);
    expect(adultEligible(2009, 2026)).toBe(false);
    expect(adultEligible(null, 2026)).toBe(false);
    expect(adultEligible(2007.5, 2026)).toBe(false);
  });

  it("never calculates automatic adult targets for ambiguous age or invalid weight", () => {
    expect(baseTarget({ ...him, birthYear: 2008 }, 80, 2026)).toBeNull();
    expect(baseTarget({ ...him, birthYear: 2009 }, 80, 2026)).toBeNull();
    expect(baseTarget(him, 0, 2026)).toBeNull();
    expect(baseTarget(him, NaN, 2026)).toBeNull();
  });
});

describe("base target from the person's data", () => {
  it("Mifflin-St Jeor × activity, rounded to 50 kcal and 5 g", () => {
    // BMR 10·80 + 6,25·178 − 5·30 + 5 = 1767,5; × 1,55 = 2739,6 → 2750. Protein 1,6 g/kg · 80 = 128 → 130.
    expect(baseTarget(him, 80, 2026)).toEqual({ calories: 2750, protein: 130, bmr: 1768, maintenance: 2740 });
  });

  it("a cut never goes under the BMR, and protein never passes 35 % of the energy", () => {
    // BMR 1295; maintenance 1554 × 0,8 = 1243 < BMR → 1300. Protein 2 g/kg · 60 = 120, capped at 1300·0,35/4 = 113.
    expect(baseTarget(her, 60, 2026)).toMatchObject({ calories: 1300, protein: 113 });
  });

  it("protein is dosed on reference weight, not on extra fat", () => {
    // 130 kg at 1,78 m: reference 27 · 1,78² = 85,5 kg → 1,6 · 85,5 = 137 → 135.
    expect(baseTarget(him, 130, 2026)!.protein).toBe(135);
  });

  it("no target without a full profile and a weight: never a made-up number", () => {
    expect(baseTarget({ ...him, sex: null }, 80)).toBeNull();
    expect(baseTarget(him, null)).toBeNull();
    expect(baseTarget(null, 80)).toBeNull();
  });
});

describe("coach proposals are kept inside the code's bounds", () => {
  const base = baseTarget(him, 80, 2026)!;
  const b = boundsFor(him, 80, { calories: 2000 }, base);

  it("one step of at most 250 kcal, never under the BMR", () => {
    expect(b).toMatchObject({ kcalMin: 1768, kcalMax: 2250, proteinMin: 112, proteinMax: 192 });
    expect(clampProposal({ kcal: 1500, protein: 150 }, b)).toEqual({ kcal: 1770, protein: 150, adjusted: true });
    expect(clampProposal({ kcal: 3000, protein: 400 }, b)).toEqual({ kcal: 2250, protein: 190, adjusted: true });
  });

  it("a sane proposal passes untouched", () => {
    expect(clampProposal({ kcal: 2100, protein: 150 }, b)).toEqual({ kcal: 2100, protein: 150, adjusted: false });
  });
});
