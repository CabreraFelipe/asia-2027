import { describe, expect, it } from "vitest";
import { adultEligible, baseTarget, boundsFor, clampProposal, feasibleBounds, proposalWithinBounds, type Profile } from "./meta";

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
    expect(baseTarget(him, 19.9, 2026)).toBeNull();
    expect(baseTarget(him, 300.1, 2026)).toBeNull();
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

describe("feasibility of nutritional estimates", () => {
  it("never rounds a loss target below its unrounded lower bound", () => {
    const p: Profile = { ...her, heightM: 1.68 };
    const target = baseTarget(p, 60, 2026)!;
    expect(target.bmr).toBe(1314);
    expect(target.calories).toBeGreaterThanOrEqual(target.bmr);
  });
  it("abstains from impossible loss targets or nonfinite estimates", () => {
    expect(baseTarget({ ...her, heightM: 1.2 }, 30, 2026)).toBeNull();
    expect(baseTarget(him, Number.MAX_VALUE, 2026)).toBeNull();
  });
  it("does not enlarge a calorie interval to exceed the configured step", () => {
    const b = boundsFor(him, 80, { calories: 1000 }, baseTarget(him, 80, 2026)!);
    expect(b.kcalMax).toBe(1250);
    expect(feasibleBounds(b)).toBe(false);
    expect(clampProposal({ kcal: 1600, protein: 150 }, b)).toBeNull();
  });
  it("rejects incompatible protein and energy limits and invalid inputs", () => {
    const b = { kcalMin: 1000, kcalMax: 1200, proteinMin: 120, proteinMax: 150 };
    expect(feasibleBounds(b)).toBe(false);
    expect(clampProposal({ kcal: 1200, protein: 120 }, b)).toBeNull();
    expect(clampProposal({ kcal: NaN, protein: 120 }, { ...b, kcalMax: 2000 })).toBeNull();
  });
  it("finds an energy level that permits the protein floor when feasible", () => {
    const b = { kcalMin: 1400, kcalMax: 1800, proteinMin: 140, proteinMax: 160 };
    const p = clampProposal({ kcal: 1400, protein: 130 }, b)!;
    expect(p).toEqual({ kcal: 1600, protein: 140, adjusted: true });
    expect(proposalWithinBounds(p, b)).toBe(true);
    expect(proposalWithinBounds({ kcal: 1400, protein: 140 }, b)).toBe(false);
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

it("keeps final proposals within the structured response limits, even with extreme imported targets",()=>{
  const base=baseTarget(him,80,2026)!;
  const bounds=boundsFor(him,80,{calories:6100},base);
  expect(bounds.kcalMax).toBe(6000);
  expect(clampProposal({kcal:6000,protein:150},bounds)).toMatchObject({kcal:6000});
  expect(proposalWithinBounds({kcal:6001,protein:150},bounds)).toBe(false);
  expect(feasibleBounds(boundsFor(him,80,{calories:6300},base))).toBe(false);
});
