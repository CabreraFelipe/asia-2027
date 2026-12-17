import { describe, expect, it } from "vitest";
import { pickTarget, targetChoiceInput } from "./dieta";

const plan={id:"p",name:"Plan",calories:2400,protein:150,fat:60};
const stored={kcalTarget:2100,proteinTarget:140,prefs:null};
const base={calories:2200,protein:145};

describe("target origin resolution",()=>{
  it("keeps old priority including unknown markers without falsely attributing origin",()=>{
    expect(pickTarget([plan],stored,base).target).toMatchObject({origin:"plan",calories:2400});
    expect(pickTarget([],stored,base).target).toMatchObject({origin:"legacy",calories:2100});
    expect(pickTarget([],{...stored,prefs:{targetSource:"unknown"}},base).target?.origin).toBe("legacy");
    expect(pickTarget([plan],{...stored,prefs:{targetSource:"coach"}},base)).toMatchObject({activeId:null,target:{origin:"coach",calories:2100}});
  });
  it("honors explicit choices, including an unavailable calculation without fallback",()=>{
    expect(pickTarget([plan],{...stored,prefs:{targetSource:"manual"}},base)).toMatchObject({activeId:null,target:{origin:"manual"}});
    expect(pickTarget([plan],{...stored,prefs:{targetSource:"calculated"}},base)).toMatchObject({activeId:null,target:{origin:"calculated",calories:2200}});
    expect(pickTarget([plan],{...stored,prefs:{targetSource:"calculated"}})).toEqual({activeId:null,target:null});
    expect(pickTarget([plan],{...stored,prefs:{targetSource:"plan"}},base).activeId).toBe("p");
  });
  it("rejects invalid manual values and unearned Coach provenance",()=>{
    expect(targetChoiceInput.safeParse({origin:"manual",calories:2000,protein:150}).success).toBe(true);
    for(const value of [{origin:"manual",calories:1000,protein:400},{origin:"manual",calories:2000.1,protein:150},{origin:"coach",calories:2100,protein:140},{origin:"calculated",calories:2000}])expect(targetChoiceInput.safeParse(value).success).toBe(false);
  });
});
