import {createHealthFileReviewV12,HEALTH_FILE_METRICS_V12} from './health-file-review-v12.mjs';
import {HEALTH_FILE_TEMPLATE_V12} from './health-file-preview-v12.mjs';
const host=document.getElementById('health'),anchor=document.getElementById('healthSources828');
if(host&&anchor&&typeof asiaCandidateSession!=='undefined'&&!document.getElementById('healthFileV12')){
 const n=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e},panel=n('details');panel.id='healthFileV12';panel.className='card sectionfold';
 panel.append(n('summary','Revisar archivo de actividad'),n('p','Vista previa local. No guarda datos, no conecta un reloj ni modifica Apple Salud. Usá la plantilla CSV de Metele con totales diarios confirmados.'));
 const instructions=n('details');instructions.append(n('summary','Formato admitido'),n('pre',HEALTH_FILE_TEMPLATE_V12+'2026-01-01,step_count,5000,count'),n('p','Fecha AAAA-MM-DD; punto decimal. Pasos: count; distancia: km o m; energía: kcal; sueño: h o min. Sin datos personales adicionales. Máximo 512 KB.'));panel.append(instructions);
 const field=(id,label,type)=>{const l=n('label',label),x=n('input');x.type=type;x.id=id;l.htmlFor=id;panel.append(l,x);return x};
 const file=field('healthFileInputV12','Archivo CSV','file');file.accept='.csv,text/csv';
 const from=field('healthFileFromV12','Desde','date'),to=field('healthFileToV12','Hasta','date');from.value=to.value=from.max=to.max=date();
 const labels={step_count:'Pasos',walking_running_distance:'Distancia',active_energy:'Energía activa',basal_energy_burned:'Energía basal',sleep:'Sueño'};
 const opts=n('fieldset'),choices=[];opts.append(n('legend','Indicadores que querés revisar'));
 for(const id of HEALTH_FILE_METRICS_V12){const x=n('input'),l=n('label',labels[id]);x.type='checkbox';x.id='healthFileMetric-'+id;l.prepend(x);opts.append(l);choices.push([id,x]);}panel.append(opts);
 const confirmed=field('healthFileConfirmedV12','Confirmo que son totales diarios sin solapamientos','checkbox');
 const action=(id,label,fn)=>{const x=n('button',label);x.id=id;x.type='button';x.onclick=fn;panel.append(x);return x};
 const out=n('div'),status=n('p');out.id='healthFileResultV12';status.id='healthFileStatusV12';status.setAttribute('role','status');
 let epoch=0,disposed=false,busy=false,page=0;
 const active=()=>!disposed&&panel.open&&!host.classList.contains('hide')&&!blocked600&&localStorage.getItem(key)===disk600;
 const c=createHealthFileReviewV12({isCurrent:active,makeId:()=> 'health_'+Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')});
 function clear(resetFile=false){epoch++;c.clear();page=0;out.replaceChildren();status.textContent='';if(resetFile){file.value='';confirmed.checked=false;for(const [,x] of choices)x.checked=false}}
 function draw(){const v=c.read();out.replaceChildren();if(!v)return;const count=v.records.length,pages=Math.ceil(count/50);
  out.append(n('p',count+' mediciones · '+v.duplicateCount+' duplicados idénticos omitidos · No guardado.'));
  const table=n('table'),head=n('tr');for(const s of ['Fecha','Indicador','Valor']){const th=n('th',s);th.scope='col';head.append(th)}const thead=n('thead');thead.append(head);table.append(thead);const body=n('tbody');
  for(const r of v.records.slice(page*50,page*50+50)){const tr=n('tr');for(const s of [r.day,labels[r.metric],new Intl.NumberFormat('es-UY',{maximumFractionDigits:6}).format(r.qty)+' '+r.units])tr.append(n('td',s));body.append(tr)}table.append(body);out.append(table);
  if(pages>1){const row=n('div');row.className='row';for(const [label,delta] of [['Anterior',-1],['Siguiente',1]]){const b=n('button',label);b.type='button';b.disabled=page+delta<0||page+delta>=pages;b.onclick=()=>{page+=delta;draw()};row.append(b)}row.append(n('span',(page+1)+' / '+pages));out.append(row)}
 }
 const review=action('healthFileReviewV12','Revisar archivo',async()=>{if(busy||!active())return;clear();const mark=epoch;busy=true;review.disabled=true;status.textContent='Revisando localmente…';try{const v=await c.review({file:file.files?.[0],from:from.value,to:to.value,today:date(),metrics:choices.filter(([,x])=>x.checked).map(([id])=>id),confirmed:confirmed.checked});if(mark!==epoch||!active()||!v)return;draw();status.textContent='Vista previa lista. Ningún dato se guardó.';}catch(e){if(mark===epoch&&active())status.textContent=e.message||'No se pudo revisar el archivo.'}finally{busy=false;review.disabled=false}});
 action('healthFileClearV12','Descartar archivo',()=>clear(true));panel.append(out,status);anchor.after(panel);
 for(const x of [file,from,to,confirmed,...choices.map(([,x])=>x)])x.addEventListener('change',()=>clear());
 panel.addEventListener('toggle',()=>{if(!panel.open)clear(true)});
 const observer=new MutationObserver(()=>{if(host.classList.contains('hide'))clear(true)});observer.observe(host,{attributes:true,attributeFilter:['class']});
 window.addEventListener('pagehide',()=>{disposed=true;observer.disconnect();clear(true);c.close()},{once:true});
}
