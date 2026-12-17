import { describe, expect, it } from "vitest";
import { intakeSummary } from "./dieta";
import { coachDay, intakeEvidence, preferredSteps, reviewEvidence } from "./coach-context";
const food = (kcal:number|null, protein:number|null)=>({kcal,protein,carbs:null,fat:null,fiber:null});
describe("Coach context",()=>{
  it("uses Uruguay calendar day independently of UTC",()=>expect(coachDay(new Date("2026-12-17T01:00:00Z"))).toBe("2026-12-16"));
  it("does not treat incomplete rows as a complete intake or absence as zero",()=>{
    expect(intakeEvidence(intakeSummary([food(500,null)]),{}).key).toBeNull();
    expect(intakeEvidence(intakeSummary([]),{}).key).toBeNull();
    const zero=intakeSummary([],{intakeKcal:0,proteinG:0});
    expect(intakeEvidence(zero,{intakeComplete:true})).toMatchObject({confirmed:true,usable:false});
  });
  it("does not assume historical confirmation covers a changed source",()=>{
    const source=intakeSummary([food(500,30)],{intakeKcal:2100,proteinG:150,intakeSource:"foods"});
    expect(intakeEvidence(source,{intakeComplete:true}).confirmed).toBe(false);
  });
  it("prefers known synchronized zero and otherwise manual steps",()=>{
    expect(preferredSteps(0,9000)).toEqual({value:0,source:"health"});
    expect(preferredSteps(null,7000)).toEqual({value:7000,source:"manual"});
    expect(preferredSteps(null,null)).toBeNull();
  });
  it("requires spaced recent measurements and enough intake days",()=>{
    expect(reviewEvidence("2026-12-17",["2026-12-01","2026-12-10"],7).sufficient).toBe(true);
    expect(reviewEvidence("2026-12-17",["2026-12-10","2026-12-11","2026-12-17","2026-12-18"],7).sufficient).toBe(false);
    expect(reviewEvidence("2026-12-17",["2026-11-20","2026-11-28"],7).sufficient).toBe(false);
    expect(reviewEvidence("2026-12-17",["2026-12-01","2026-12-10"],6).sufficient).toBe(false);
  });
});
