import {METELE_NEWS_CATALOG_V12,calculateNewsReadV12} from './metele-news-catalog-v12.mjs';
import {createMeteleNewsControllerV12,mountMeteleNewsV12,createNewsDiarySnapshotV12} from './metele-news-ui-v12.mjs';
// Use the same verified diary facade and planning fence as all typed commits.
const header=document.querySelector('header'),persist=window.asiaCoachPersist1184;
if(header?.querySelector('.brand')&&persist&&!header.querySelector('#meteleNewsV12')){
 let disposed=false;
 const guard=()=>{if(disposed||blocked600||localStorage.getItem(key)!==disk600)throw Error('Diario no verificado')};
 const readSnapshot=createNewsDiarySnapshotV12({catalog:METELE_NEWS_CATALOG_V12,readDiary:()=>{guard();return {raw:disk600,state:data.meteleNewsReadV12}}});
 async function commitRead(command){
  const prior=readSnapshot();if(!prior.writable||command.expectedRevision!==prior.revision)throw Error('Lectura obsoleta');
  const selected=command.state.read.filter(id=>!prior.state.read.includes(id));
  const proposal={selected,view:command.state},expected=calculateNewsReadV12(data,proposal),before=disk600;
  await persist.review('newsRead',proposal);guard();if(disk600!==before)throw Error('Diario cambió');
  const result=await persist.apply('newsRead',proposal,expected);guard();
  if(result?.localOnly!==true||disk600===before||JSON.stringify(data.meteleNewsReadV12)!==JSON.stringify(command.state))throw Error('Lectura no confirmada');
  return true;
 }
 const controller=createMeteleNewsControllerV12({catalog:METELE_NEWS_CATALOG_V12,readSnapshot,commitRead,readUpdateState:()=>null});
 const mounted=mountMeteleNewsV12({header,controller});
 const oldRefresh=refresh;refresh=function(){const result=oldRefresh.apply(this,arguments);mounted.refresh();return result};
 window.addEventListener('pagehide',()=>{disposed=true;mounted.dispose()},{once:true});
}
