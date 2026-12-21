import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, type Page, test } from "@playwright/test";
import { coachDay } from "../shared/coach-context";
import { boundsFor, clampProposal, type Profile } from "../shared/meta";

const profile:Profile={sex:"m",birthYear:1996,heightM:1.78,activity:"moderate",goalDirection:"lose"};
const origin="http://localhost:5287";
const literal=(s:string)=>"'"+s.replaceAll("'","''")+"'";
type CoachState={consent:{revision:string|null};base:{calories:number;protein:number;bmr:number;maintenance:number}|null;target:{calories:number;protein:number;source:string}|null;pending:{id:string}|null;undoId:string|null;canUndo:boolean};

async function seed(page:Page) {
  await page.goto("/entrar");
  await page.getByLabel("Email").fill("coach-e2e-"+randomUUID()+"@test.example");
  await page.getByRole("button",{name:"Entrar en modo desarrollo"}).click();
  await expect(page.getByRole("navigation",{name:"Secciones"})).toBeVisible();
  const me=await (await page.request.get("/api/me")).json() as {userId:string};
  const headers={Origin:origin,"x-metele-account":me.userId};
  expect((await page.request.put("/api/coach/profile",{headers,data:profile})).status()).toBe(200);
  expect((await page.request.put("/api/salud/body/"+coachDay(),{headers,data:{weight:80}})).status()).toBe(200);
  const initial=await (await page.request.get("/api/coach",{headers})).json() as CoachState;
  expect((await page.request.put("/api/coach/consent",{headers,data:{expectedRevision:initial.consent.revision,permissions:{profile:true,weight:true,nutrition:true,activity:false}}})).status()).toBe(200);
  const state=async()=>await (await page.request.get("/api/coach",{headers})).json() as CoachState;
  const before=await state();
  const proposal=clampProposal({kcal:before.base!.calories+100,protein:before.base!.protein},boundsFor(profile,80,before.target!,before.base!))!;
  const id=randomUUID(),rev=randomUUID(),u=literal(me.userId),p=literal(id),r=literal(rev);
  // Seed a synthetic, already-generated proposal in the LOCAL database.
  // The browser suite has no AI binding. Never invoke AI or a remote database.
  // Apply, undo and conflict handling below use the real authenticated Worker.
  const sql=[
    `INSERT INTO coach_context_revisions(user_id,revision) VALUES (${u},${r})`,
    `INSERT INTO coach_proposals(id,user_id,day,kcal,protein,reason,adjusted,status) VALUES (${p},${u},date('now'),${proposal.kcal},${proposal.protein},'Propuesta sintética de navegador',0,'pending')`,
    `INSERT INTO coach_proposal_versions(id,user_id,version,domain,origin,context_revision,context_day,consent_revision) SELECT ${p},${u},1,'nutrition','workers-ai',${r},date('now','-3 hours'),revision FROM coach_consent WHERE user_id=${u}`,
    `UPDATE coach_consent SET proposal_id=${p} WHERE user_id=${u}`,
  ].join(";")+";";
  execFileSync(process.execPath,["node_modules/wrangler/bin/wrangler.js","d1","execute","DB","--local","--command",sql],{timeout:30000,stdio:"pipe"});
  expect((await state()).pending?.id).toBe(id);
  return {id,state,headers,before,proposal};
}

test("Coach approval survives a lost response and undo targets the exact adjustment",async({page,context})=>{
  const f=await seed(page);
  await page.goto("/dieta/meta");
  await expect(page.getByRole("button",{name:"Aprobar",exact:true})).toBeEnabled();
  const second=await context.newPage();
  await second.goto("/dieta/meta");
  await expect(second.getByRole("button",{name:"Aprobar",exact:true})).toBeEnabled();
  let committed=0;
  await page.route("**/api/coach/proposals/*/apply",async route=>{
    const response=await route.fetch({maxRetries:0});
    committed=response.status();
    await route.abort();
  });
  await page.getByRole("button",{name:"Aprobar",exact:true}).click();
  await expect(page.getByRole("button",{name:"Deshacer el último ajuste"})).toBeEnabled();
  expect(committed).toBe(200);
  expect((await f.state()).target).toMatchObject({calories:f.proposal.kcal,protein:f.proposal.protein,source:"settings"});
  await second.getByRole("button",{name:"Aprobar",exact:true}).click();
  await expect(second.getByRole("button",{name:"Deshacer el último ajuste"})).toBeEnabled();
  let nativeDialogs=0;
  second.on("dialog",async dialog=>{nativeDialogs++;await dialog.dismiss();});
  const undoDialog=second.getByRole("dialog",{name:"¿Deshacer el último ajuste?",exact:true});
  await second.getByRole("button",{name:"Deshacer el último ajuste"}).click();
  await expect(undoDialog).toBeVisible();
  await undoDialog.getByRole("button",{name:"Cancelar",exact:true}).click();
  await expect(undoDialog).toHaveCount(0);
  expect((await f.state()).target).toMatchObject({calories:f.proposal.kcal,protein:f.proposal.protein,source:"settings"});
  await second.getByRole("button",{name:"Deshacer el último ajuste"}).click();
  await undoDialog.getByRole("button",{name:"Deshacer",exact:true}).click();
  expect(nativeDialogs).toBe(0);
  await expect(second.getByText("Ajuste deshecho. Revisá tu meta vigente.")).toBeVisible();
  expect((await f.state()).target).toEqual(f.before.target);
  expect((await page.request.post(`/api/coach/proposals/${f.id}/undo`,{headers:f.headers})).status()).toBe(200);
  expect((await f.state()).target).toEqual(f.before.target);
});

test("Coach approval from a stale tab preserves a newer profile edit",async({page,context})=>{
  const f=await seed(page);
  await page.goto("/dieta/meta");
  await expect(page.getByRole("button",{name:"Aprobar",exact:true})).toBeEnabled();
  const second=await context.newPage();
  await second.goto("/dieta/meta");
  await second.getByLabel("Altura (m)").fill("1.80");
  await second.getByRole("button",{name:"Guardar perfil"}).click();
  await expect(second.getByText("Perfil guardado.")).toBeVisible();
  const edited=(await f.state()).target;
  await page.getByRole("button",{name:"Aprobar",exact:true}).click();
  await expect(page.getByText(/Tus datos cambiaron desde esta propuesta/)).toBeVisible();
  await expect(page.getByRole("button",{name:"Aprobar",exact:true})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Pedir revisión al coach"})).toBeEnabled();
  expect((await f.state()).target).toEqual(edited);
});

test("editing a Coach proposal is local until approval and a competing tab cannot overwrite it",async({page,context})=>{
  const f=await seed(page);
  await page.goto("/dieta/meta");
  await page.getByRole("button",{name:"Editar propuesta"}).click();
  await page.getByLabel("Calorías de la propuesta").fill(String(f.proposal.kcal+1));
  await expect(page.getByRole("button",{name:"Aprobar",exact:true})).toBeEnabled();
  expect((await f.state()).target).toEqual(f.before.target);
  const second=await context.newPage();
  await second.goto("/dieta/meta");
  await expect(second.getByRole("button",{name:"Aprobar",exact:true})).toBeEnabled();
  await page.getByRole("button",{name:"Aprobar",exact:true}).click();
  await expect(page.getByRole("button",{name:"Deshacer el último ajuste"})).toBeEnabled();
  await second.getByRole("button",{name:"Aprobar",exact:true}).click();
  await expect(second.getByText(/Ya se aprobó esta propuesta con otros números/)).toBeVisible();
  expect((await f.state()).target).toMatchObject({calories:f.proposal.kcal+1,protein:f.proposal.protein});
});

test("Coach explains recent weigh-in requirement after dismissing a proposal",async({page})=>{
  const f=await seed(page);
  await page.goto("/dieta/meta");
  await page.getByRole("button",{name:"Descartar",exact:true}).click();
  await expect(page.getByText(/uno de ellos en las últimas 2 semanas/)).toBeVisible();
  expect((await f.state()).target).toEqual(f.before.target);
  expect((await f.state()).pending).toBeNull();
});
