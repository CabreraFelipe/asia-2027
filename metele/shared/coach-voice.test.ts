import { describe, expect, it } from "vitest";
import { COACH_VOICE, evidenceText, proposalExplanation } from "./meta";
describe("Coach voice es-UY",()=>{
  it("uses the shared Uruguayan voice without pretending to be human",()=>{
    expect(COACH_VOICE).toContain("rioplatense uruguayo");
    expect(COACH_VOICE).toContain("voseo natural");
    expect(COACH_VOICE).toContain("No finjas");
    expect(COACH_VOICE).toContain("no inventes halagos");
  });
  it("describes exact final changes and no changes in everyday voseo",()=>{
    const before={calories:2200,protein:150};
    expect(proposalExplanation(before,{kcal:2100,protein:155},true)).toContain("100 kcal menos y 5 g de proteína más");
    expect(proposalExplanation(before,{kcal:2200,protein:150},false)).toContain("dejar tu meta como está");
    expect(proposalExplanation(before,{kcal:2250,protein:150},false,true)).toContain("números que elegiste");
    expect(proposalExplanation(before,{kcal:2250,protein:150},false,true)).toContain("50 kcal más");
  });
  it("acknowledges missing records and does not imply steps or adherence",()=>{
    const e={intakeDays:7,weightDays:2,incomplete:2,zero:1,missing:18,activityAllowed:false,stepDays:0,start:"2026-11-19",end:"2026-12-16"};
    const text=evidenceText(e);
    expect(text).toContain("7/28");
    expect(text).toContain("18 días");
    expect(text).toContain("no me diste permiso");
    expect(text).toContain("no necesariamente es todo lo que comiste");
    expect(evidenceText({...e,activityAllowed:true,stepDays:4})).toContain("4/14 días");
  });
});
