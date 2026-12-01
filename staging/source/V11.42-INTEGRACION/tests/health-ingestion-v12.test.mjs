import {createHealthIngestionV12} from '../src/health-ingestion-v12.mjs';
async function ingestionCases(){
 let n=0;const check=v=>{if(!v)throw Error("Ingestion case "+(n+1));n++};const reject=async f=>{let failed=false;try{await f()}catch{failed=true}check(failed)};
 const A="acct_"+"a".repeat(32),B="acct_"+"b".repeat(32),id="health_"+"a".repeat(32),d="2026-12-01";
 const source={id,provider:"healthkit",status:"active",metrics:["step_count"],label:"Apple Salud"};
 let session={ok:true,syntheticOnly:false,accountId:A,csrf:"fixture-csrf-123456"},state={accountId:A,source,grantRevision:1,revision:0,records:[]};
 let commits=0,seals=0,readCount=0,revoked=false,conflict=false,changeDuringSeal=false;
 const clone=x=>JSON.parse(JSON.stringify(x)),vault=new Map();
 const options={enabled:true,authenticate:async()=>session,today:()=>d,readAuthorizedSnapshot:async({accountId,sourceId})=>{readCount++;return accountId===A&&sourceId===id?clone(state):null},seal:async({context,records})=>{seals++;const key="test-opaque-"+seals;vault.set(key,{context,records:clone(records)});if(changeDuringSeal)session={...session,accountId:B};return key},commitAuthorized:async({context,sealed})=>{
  commits++;if(revoked||conflict||context.accountId!==state.accountId||context.sourceId!==state.source.id||context.grantRevision!==state.grantRevision||context.expectedRevision!==state.revision)return false;
  if(sealed!==null){const x=vault.get(sealed);if(!x||x.context!==context)return false;state={...state,revision:context.nextRevision,records:clone(x.records)}}else if(context.nextRevision!==state.revision)return false;
  return true;
 }};
 const ingest=createHealthIngestionV12(options),row=(value,revision=1)=>({day:d,metric:"step_count",value,unit:"count",revision,updatedAt:1795700000000}),input=records=>({sourceId:id,from:d,to:d,batch:{version:1,aggregation:"daily-total",records}});
 const first=await ingest({},input([row(100)]));check(first.changed&&first.added===1&&first.revision===1);
 check(state.records.length===1&&state.records[0].qty===100&&seals===1);
 const replay=await ingest({},input([row(100)]));check(!replay.changed&&replay.revision===1&&seals===1);
 const second=await ingest({},input([row(200,2)]));check(second.revision===2&&state.records.length===2);
 const before=JSON.stringify(state);await reject(()=>ingest({},input([row(900,2)])));check(JSON.stringify(state)===before);
 session={...session,accountId:B};await reject(()=>ingest({},input([row(300,3)])));check(seals===2);
 session={...session,accountId:A,syntheticOnly:true};const reads=readCount;await reject(()=>ingest({},input([row(300,3)])));check(readCount===reads);
 session={...session,syntheticOnly:false};await reject(()=>ingest({}, {...input([row(300,3)]),accountId:B}));
 revoked=true;await reject(()=>ingest({},input([row(300,3)])));check(JSON.stringify(state)===before);
 await reject(()=>ingest({},input([row(200,2)])));check(JSON.stringify(state)===before);revoked=false;
 conflict=true;await reject(()=>ingest({},input([row(300,3)])));check(JSON.stringify(state)===before);conflict=false;
 changeDuringSeal=true;const count=commits;await reject(()=>ingest({},input([row(300,3)])));check(commits===count&&JSON.stringify(state)===before);
 session={...session,accountId:A};changeDuringSeal=false;
 const foreign=createHealthIngestionV12({...options,readAuthorizedSnapshot:async()=>({...state,accountId:B})});await reject(()=>foreign({},input([row(300,3)])));
 const badSeal=createHealthIngestionV12({...options,seal:async()=>null});await reject(()=>badSeal({},input([row(300,3)])));check(JSON.stringify(state)===before);
 await reject(async()=>createHealthIngestionV12({...options,enabled:false}));
 return n;
}
console.log('Health ingestion contract:',await ingestionCases(),'checks passed');
