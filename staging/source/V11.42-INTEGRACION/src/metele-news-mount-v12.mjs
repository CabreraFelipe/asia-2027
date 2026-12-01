import {METELE_NEWS_CATALOG_V12,calculateNewsReadV12} from './metele-news-catalog-v12.mjs';
import {meteleNewsV12} from './metele-news-v12.mjs';
import {createMeteleNewsControllerV12,mountMeteleNewsV12} from './metele-news-ui-v12.mjs';
// Use the same verified diary facade and planning fence as all typed commits.
const header=document.querySelector('header'),persist=window.asiaCoachPersist1184;
if(header?.querySelector('.brand')&&persist&&!header.querySelector('#meteleNewsV12')){
 let disposed=false,sequence=0,basis=null,revision=null;
 const guard=()=>{if(disposed||blocked600||localStorage.getItem(key)!==disk600)throw Error('Diario no verificado')};
 function readSnapshot(){
  guard();if(basis!==disk600){basis=disk600;revision='news-local-'+(++sequence)}
  return {revision,state:meteleNewsV12(METELE_NEWS_CATALOG_V12,data.meteleNewsReadV12).state};
 }
 async function commitRead(command){
  const prior=readSnapshot();if(command.expectedRevision!==prior.revision)throw Error('Lectura obsoleta');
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
 window.addEventListener('pagehide',()=>{disposed=true;basis=null;mounted.dispose()},{once:true});
}
