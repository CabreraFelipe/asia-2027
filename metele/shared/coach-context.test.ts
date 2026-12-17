import { describe, expect, it } from "vitest";
import { intakeSummary } from "./dieta";
import { coachDay, intakeEvidence, preferredSteps, reviewEvidence } from "./coach-context";
const food = (kcal:number|null, protein:number|null)=>({kcal,protein,carbs:null,fat:null,fiber:null});
describe("Coach context",()=>{
  it("uses Uruguay calendar day independently of UTC",()=>expect(coachDay(new Date("2026-12-17T01:00:00Z"))).toBe("2026-12-16"));
  it("closes automatically at the Uruguay calendar boundary without a confirmation",()=>{
    const recorded=intakeSummary([food(2100,150)]);
    const today=coachDay(new Date("2026-12-17T02:59:59Z"));
    const tomorrow=coachDay(new Date("2026-12-17T03:00:00Z"));
    expect(intakeEvidence(recorded,"2026-12-16",today)).toMatchObject({closed:false,usable:false});
    expect(intakeEvidence(recorded,"2026-12-16",tomorrow)).toMatchObject({closed:true,usable:true});
    expect(intakeEvidence(recorded,"2026-12-18",tomorrow).usable).toBe(false);
  });
  it("does not count missing, incomplete or explicit zero totals as useful evidence",()=>{
    const evidence=(summary:ReturnType<typeof intakeSummary>)=>intakeEvidence(summary,"2026-12-16","2026-12-17");
    expect(evidence(intakeSummary([food(500,null)]))).toMatchObject({hasData:true,complete:false,usable:false});
    expect(evidence(intakeSummary([food(500,30),food(null,20)]))).toMatchObject({complete:false,usable:false});
    expect(evidence(intakeSummary([]))).toMatchObject({hasData:false,usable:false});
    expect(evidence(intakeSummary([],{intakeKcal:0,proteinG:0}))).toMatchObject({hasData:true,complete:true,zero:true,usable:false});
    expect(evidence(intakeSummary([food(2100,0)]))).toMatchObject({complete:true,zero:false,usable:true});
  });
  it("uses the current selected totals without requiring reconfirmation after edits",()=>{
    const source=(kcal:number)=>intakeSummary([food(kcal,30)],{intakeKcal:2100,proteinG:150,intakeSource:"foods"});
    expect(intakeEvidence(source(500),"2026-12-16","2026-12-17").usable).toBe(true);
    expect(intakeEvidence(source(600),"2026-12-16","2026-12-17").usable).toBe(true);
    expect(source(600).kcal.value).toBe(600);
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
