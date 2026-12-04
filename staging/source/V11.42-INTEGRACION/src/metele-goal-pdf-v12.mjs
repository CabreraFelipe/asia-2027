import {validateGoalHistoryV12} from './metele-goal-history-v12.mjs';
// Local PDF 1.4, A4, standard WinAnsi fonts. No network, dependencies or extra data.
// Characters outside WinAnsi are represented explicitly by their Unicode codepoints.
const CP1252=new Map(Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ').map((c,i)=>[c,[128,130,131,132,133,134,135,136,137,138,139,140,142,145,146,147,148,149,150,151,152,153,154,155,156,158,159][i]]));
function safeText(s){let out='';for(const c of String(s)){const cp=c.codePointAt(0);out+=c==='\n'?'\n':c==='\t'?'    ':cp>=32&&cp<=126||cp>=160&&cp<=255||CP1252.has(c)?c:'[U+'+cp.toString(16).toUpperCase().padStart(4,'0')+']';}return out}
function hex(s){return Array.from(s,c=>(CP1252.get(c)??c.codePointAt(0)).toString(16).padStart(2,'0')).join('')}
const missing=v=>v===null?'Sin dato evaluable':String(v),fmt=v=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:3}).format(v);
const pretty=d=>new Intl.DateTimeFormat('es-UY',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z'));
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
// A restrained, printable visual system: distinct hierarchy, grouped evidence,
// explicit coverage and a personal reflection. No invented trends or advice.
function reportBlocks(r){
 const outcome={achieved:'Alcanzada',partial:'Parcialmente alcanzada','not-achieved':'No alcanzada','not-assessable':'No evaluable'};
 const blocks=[],title=text=>blocks.push({kind:'title',text}),section=text=>blocks.push({kind:'section',text}),para=(text,muted=false)=>blocks.push({kind:'para',text,muted}),cards=items=>blocks.push({kind:'cards',items});
 title(r.goal.title);para(r.goal.kind+'  ·  '+pretty(r.coverage.from)+' a '+pretty(r.closedOn)+'  ·  '+r.coverage.plannedDays+' días',true);
 blocks.push({kind:'outcome',text:outcome[r.outcome],note:'Resultado que declaraste al cerrar tu meta.'});
 section('Lo que te propusiste');para(r.goal.target||'No registraste un objetivo descriptivo.');if(r.goal.deadline)para('Fecha objetivo: '+pretty(r.goal.deadline),true);
 if(r.goal.motivation)para('Tu motivación: '+r.goal.motivation);
 const a=r.activity;section('Tu recorrido en números');
 if(r.weight){const w=r.weight;cards([{value:w.changeKg===null?'—':(w.changeKg>0?'+':'')+fmt(w.changeKg)+' kg',label:'Cambio de peso'},{value:String(w.observations),label:'Mediciones'}]);if(w.first)para('Primer peso: '+fmt(w.first.kg)+' kg ('+pretty(w.first.day)+'). Último: '+fmt(w.last.kg)+' kg ('+pretty(w.last.day)+').',true);if(w.changeKg===null)para('No hay dos mediciones comparables para calcular un cambio.',true);}
 if(a.running){const x=a.running;para('Running del período',false);cards([{value:String(x.sessions),label:'Registros'},{value:x.distanceM===null?'—':fmt(x.distanceM/1000)+' km',label:'Distancia total'},{value:x.paceSecondsPerKm===null?'—':clock(x.paceSecondsPerKm),label:'Ritmo medio / km'}]);para(x.seconds===null?'Sin duración registrada.':'Tiempo acumulado: '+fmt(x.seconds/60)+' min. Los registros corresponden al período, no necesariamente a esta meta.',true);}
 if(a.strength){const x=a.strength;para('Entrenamiento de fuerza del período');cards([{value:String(x.classic.recordedDays),label:'Días · clásico'},{value:x.pro===null?'—':String(x.pro.sessions),label:'Sesiones · Gym PRO'}]);para('Clásico: '+x.classic.records+' registros con series marcadas. '+(x.pro===null?'Gym PRO: sin fuente verificada.':'Gym PRO: '+x.pro.days+' días y '+x.pro.effectiveSets+' series efectivas.')+' No sumamos ambas fuentes para evitar duplicaciones.',true);}
 if(a.sport){const x=a.sport;para('Deporte vinculado a la meta');cards([{value:String(x.sessions),label:'Sesiones'},{value:x.minutes===null?'—':fmt(x.minutes)+' min',label:'Tiempo registrado'},{value:String(x.measurements),label:'Mediciones'}]);para(x.profiles+' perfiles vinculados.',true);}
 if(a.nutrition){const x=a.nutrition;para('Dieta importada del período');if(x.scheduled){cards([{value:x.recorded+'/'+x.scheduled,label:'Comidas registradas'},{value:x.recorded?x.followed+'/'+x.recorded:'—',label:'Cumplidas / registradas'}]);para(x.followed+' cumplidas · '+x.partial+' parciales · '+x.skipped+' no realizadas · '+x.unrecorded+' sin registrar.');}else para('Sin comidas previstas en el período.',true);if(!x.recorded)para('Cumplimiento no evaluable sin registros.',true);para('Seguimiento declarado del período, no atribuido a la meta. No estima ingesta ni interpreta las comidas sin registrar como incumplidas.',true);}
 if(!r.weight&&!a.running&&!a.strength&&!a.sport&&!a.nutrition)para('No elegiste indicadores para este informe. Tu resultado declarado sigue siendo válido como registro personal.',true);
 section('Lo que te llevás');para(r.reflection||'No dejaste una reflexión al cerrar la meta.');
 section('Para tu próxima meta');para('Usá este informe para recordar qué te propusiste, qué registraste y qué aprendiste. Podés definir un nuevo objetivo a partir de tu experiencia, sin asumir que los números explican todo.');
 para('Este informe conserva los datos al momento del cierre. Las métricas describen los registros disponibles; no demuestran por sí solas el logro de la meta. — indica un dato no evaluable.',true);
 return blocks;
}
function width(s,size){return Array.from(s).reduce((n,c)=>n+(/[MW@%]/.test(c)?1:/[ilI1.,:;!|' ]/.test(c)?.34:/[A-Z0-9]/.test(c)?.72:.63)*size,0)}
function wrap(s,size,max){const result=[];for(const raw of safeText(s).split('\n')){let line='';for(const word of raw.split(' ')){const candidate=line?line+' '+word:word;if(width(candidate,size)<=max){line=candidate;continue}if(line){result.push(line);line=''}for(const ch of word){if(width(line+ch,size)>max){result.push(line);line=''}line+=ch;}}result.push(line)}return result}
export function createGoalReportPdfV12({history,book,validateGoals,eventId}={}){
 const validated=validateGoalHistoryV12(history,book,validateGoals),entry=validated.entries.find(e=>e.id===eventId&&e.kind==='closure');if(!entry)throw Error('Informe guardado no disponible');
 const blocks=reportBlocks(entry.report),encodingNotice=blocks.some(b=>[b.text,b.note,...(b.items||[]).flatMap(x=>[x.value,x.label])].filter(x=>typeof x==='string').some(s=>Array.from(s).some(c=>c!=='\n'&&c!=='\t'&&safeText(c)!==c)));
 if(encodingNotice)blocks.push({kind:'para',muted:true,text:'Nota de exportación: los caracteres no compatibles con la fuente se muestran como [U+XXXX]. El texto original sigue guardado.'});
 const ink='0.043 0.078 0.133',muted='0.30 0.37 0.45',orange='1 0.69 0.216',light='0.95 0.96 0.98',line='0.86 0.89 0.93',pages=[];let stream='',y=0;
 const text=(s,font,size,x,y,color=ink)=>'BT /'+font+' '+size+' Tf '+color+' rg '+x+' '+y+' Td <'+hex(safeText(s))+'> Tj ET\n';
 const rect=(x,y,w,h,color)=>color+' rg '+x+' '+y+' '+w+' '+h+' re f\n';
 const page=()=>{if(stream)pages.push(stream);stream=rect(40,787,515,2,orange)+text('metele.', 'F2',22,40,801)+text('INFORME DE META','F2',10,410,805,muted);y=762};
 const ensure=h=>{if(y-h<58)page()};
 const lines=(s,size,font,color,leading=15)=>{for(const l of wrap(s,size,515)){ensure(leading);stream+=text(l,font,size,40,y,color);y-=leading}};
 page();
 for(const b of blocks){
  if(b.kind==='title'){lines(b.text,27,'F2',ink,32);y-=2}
  else if(b.kind==='section'){ensure(45);y-=10;stream+=rect(40,y-2,3,15,orange);stream+=text(b.text,'F2',14,51,y);y-=23}
  else if(b.kind==='para'){lines(b.text,b.muted?9.5:11,'F1',b.muted?muted:ink,b.muted?13:15);y-=5}
  else if(b.kind==='outcome'){ensure(53);stream+=rect(40,y-39,515,50,ink)+rect(40,y-39,4,50,orange)+text(b.text,'F2',19,53,y-10,'1 1 1')+text(b.note,'F1',9.5,53,y-26,'0.88 0.91 0.95');y-=55}
  else if(b.kind==='cards'){const gap=9,w=(515-gap*(b.items.length-1))/b.items.length;ensure(61);for(const [i,item] of b.items.entries()){const x=40+i*(w+gap);stream+=rect(x,y-43,w,54,light);let size=20;while(size>10&&width(item.value,size)>w-20)size--;stream+=text(item.value,'F2',size,x+10,y-13);const labelLines=wrap(item.label,9,w-20);for(const [j,l] of labelLines.entries())stream+=text(l,'F1',9,x+10,y-28-j*10,muted)}y-=58}
 }
 pages.push(stream);
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 for(const [i,body] of pages.entries()){const p=5+i*2,content=body+rect(40,48,515,1,line)+text('Privado · cierre '+pretty(entry.day),'F1',9,40,34,muted)+text((i+1)+' / '+pages.length,'F1',9,520,34,muted);objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(p+1)+' 0 R >>','<< /Length '+content.length+' >>\nstream\n'+content+'endstream')}
 let pdf='%PDF-1.4\n',offsets=[0];for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return {bytes:new TextEncoder().encode(pdf),filename:'metele-informe-'+entry.day+'-'+entry.id.slice(-8)+'.pdf',encodingNotice,pages:pages.length};
}
