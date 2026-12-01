import {validateGoalHistoryV12} from './metele-goal-history-v12.mjs';
// Local PDF 1.4, A4, standard WinAnsi fonts. No network, dependencies or extra data.
// Characters outside WinAnsi are represented explicitly by their Unicode codepoints.
const CP1252=new Map(Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ').map((c,i)=>[c,[128,130,131,132,133,134,135,136,137,138,139,140,142,145,146,147,148,149,150,151,152,153,154,155,156,158,159][i]]));
function safeText(s){let out='';for(const c of String(s)){const cp=c.codePointAt(0);out+=c==='\n'?'\n':c==='\t'?'    ':cp>=32&&cp<=126||cp>=160&&cp<=255||CP1252.has(c)?c:'[U+'+cp.toString(16).toUpperCase().padStart(4,'0')+']';}return out}
function hex(s){return Array.from(s,c=>(CP1252.get(c)??c.codePointAt(0)).toString(16).padStart(2,'0')).join('')}
const missing=v=>v===null?'Sin dato evaluable':String(v),fmt=v=>new Intl.NumberFormat('es-UY',{maximumFractionDigits:3}).format(v);
function reportRows(r){
 const outcome={achieved:'Alcanzada',partial:'Parcialmente alcanzada','not-achieved':'No alcanzada','not-assessable':'No evaluable'};
 const rows=[],heading=s=>rows.push({text:s,bold:true}),line=(k,v)=>rows.push({text:k+': '+v,bold:false});
 heading('Resultado: '+outcome[r.outcome]);line('Meta',r.goal.title);line('Tipo',r.goal.kind);line('Objetivo',r.goal.target||'No especificado');line('Período',r.coverage.from+' a '+r.closedOn+' ('+r.coverage.plannedDays+' días)');line('Fecha objetivo',r.goal.deadline||'Sin plazo');line('Motivación',r.goal.motivation||'No registrada');line('Reflexión personal',r.reflection||'No registrada');
 heading('Indicadores seleccionados');
 if(r.weight){const w=r.weight;line('Peso',w.observations+' mediciones');if(w.first)line('Primera medición',w.first.day+' / '+fmt(w.first.kg)+' kg');if(w.last)line('Última medición',w.last.day+' / '+fmt(w.last.kg)+' kg');line('Cambio',w.changeKg===null?missing(null):fmt(w.changeKg)+' kg');}
 const a=r.activity;if(a.running){const x=a.running;heading('Running del período (no atribuido a la meta)');line('Registros',x.sessions);line('Distancia',x.distanceM===null?missing(null):fmt(x.distanceM/1000)+' km');line('Tiempo',x.seconds===null?missing(null):fmt(x.seconds/60)+' min');line('Ritmo medio',x.paceSecondsPerKm===null?missing(null):Math.floor(x.paceSecondsPerKm/60)+':'+String(x.paceSecondsPerKm%60).padStart(2,'0')+' min/km');}
 if(a.strength){const x=a.strength;heading('Fuerza del período');line('Clásico',x.classic.recordedDays+' días; '+x.classic.records+' registros');line('Gym PRO',x.pro===null?'Sin fuente verificada':x.pro.sessions+' sesiones; '+x.pro.days+' días; '+x.pro.effectiveSets+' series efectivas');line('Fuentes','No se suman ambas fuentes por posibles coincidencias.');}
 if(a.sport){const x=a.sport;heading('Deporte vinculado a la meta');line('Perfiles',x.profiles);line('Sesiones',x.sessions);line('Minutos',missing(x.minutes));line('Mediciones',x.measurements);}
 if(!r.weight&&!a.running&&!a.strength&&!a.sport)rows.push({text:'No se seleccionaron indicadores.',bold:false});
 heading('Interpretación');rows.push({text:'Resultado declarado por el usuario. Los indicadores no determinan automáticamente si alcanzó la meta. Informe congelado al cierre; no incluye registros posteriores.',bold:false});
 return rows;
}
function wrap(s,max=76){
 const out=[];for(let part of safeText(s).split('\n')){while(part.length>max){let at=part.lastIndexOf(' ',max);if(at<=0)at=max;out.push(part.slice(0,at));part=part.slice(at+(part[at]===' '?1:0));}out.push(part);}return out;
}
export function createGoalReportPdfV12({history,book,validateGoals,eventId}={}){
 const validated=validateGoalHistoryV12(history,book,validateGoals),entry=validated.entries.find(e=>e.id===eventId&&e.kind==='closure');
 if(!entry)throw Error('Informe guardado no disponible');
 const rows=reportRows(entry.report),encodingNotice=rows.some(r=>safeText(r.text).includes('[U+')&&!r.text.includes('[U+'))||rows.some(r=>Array.from(r.text).some(c=>c!=='\n'&&c!=='\t'&&safeText(c)!==c));
 if(encodingNotice)rows.push({text:'Nota de exportación: los caracteres no compatibles con la fuente PDF se representan como [U+XXXX]. El informe original conserva el texto completo.',bold:false});
 const pages=[[]];let used=0;for(const row of rows){const lines=wrap(row.text),height=row.bold?20:14;if(row.bold&&used+height+14>660){pages.push([]);used=0;}for(const text of lines){if(used+height>660){pages.push([]);used=0;}pages.at(-1).push({text,bold:row.bold,y:740-used});used+=height;}}
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(5+i*2)+' 0 R').join(' ')+'] >>','<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>'];
 const txt=(s,font,size,x,y,color)=>'BT /'+font+' '+size+' Tf '+color+' rg '+x+' '+y+' Td <'+hex(safeText(s))+'> Tj ET\n';
 for(const [i,lines] of pages.entries()){
  const page=5+i*2;let stream='0.043 0.078 0.133 rg 0 775 595 67 re f\n1 0.69 0.216 rg 43 791 5 5 re f\n';
  stream+=txt('metele. | Informe de meta','F2',16,52,809,'1 1 1')+txt('Cierre '+entry.day,'F1',10,52,790,'1 1 1');
  for(const line of lines)stream+=txt(line.text,line.bold?'F2':'F1',10.5,46,line.y,'0.043 0.078 0.133');
  stream+=txt('Privado | '+(i+1)+' / '+pages.length,'F1',10,46,40,'0.35 0.40 0.47');
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(page+1)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
 }
 let pdf='%PDF-1.4\n',offsets=[0];for(const [i,obj] of objects.entries()){offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}const xref=pdf.length;pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 return {bytes:new TextEncoder().encode(pdf),filename:'metele-informe-'+entry.day+'-'+entry.id.slice(-8)+'.pdf',encodingNotice,pages:pages.length};
}
