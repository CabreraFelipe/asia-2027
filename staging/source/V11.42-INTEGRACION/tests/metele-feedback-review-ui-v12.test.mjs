import assert from 'node:assert/strict';
import {createFeedbackReviewViewV12} from '../src/metele-feedback-review-ui-v12.mjs';
const document={createElement(tag){return {tag,textContent:'',children:[],style:{},attrs:{},hidden:false,append(...xs){this.children.push(...xs)},replaceChildren(...xs){this.children=xs},setAttribute(k,v){this.attrs[k]=v}}}};
const draft={version:1,kind:'error',description:'<script>unsafe</script>',section:'Gym',attachment:{type:'image/png',size:42}};
const analysis={version:1,summary:'Resumen sintético',priority:'critical',evidence:['Evidencia ficticia'],hypothesis:'Hipótesis',proposal:'<img onerror=alert(1)>',acceptance:['Criterio'],risks:['Riesgo'],confidence:'low'};
const flatten=x=>[x,...x.children.flatMap(flatten)];const has=(root,t)=>flatten(root).some(x=>x.textContent===t);
const pending=createFeedbackReviewViewV12({document,draft});assert.ok(has(pending.root,'Análisis pendiente'));assert.ok(has(pending.root,'Usuario: <script>unsafe</script>'));assert.ok(has(pending.root,'Decisión: Pendiente del propietario'));assert.ok(has(pending.root,'Reproducción: No verificada'));
const valid=createFeedbackReviewViewV12({document,draft,analysis});assert.ok(has(valid.root,'Informe preliminar (no verificado)'));assert.ok(has(valid.root,'Prioridad sugerida: Crítica'));assert.ok(has(valid.root,'Confianza declarada: Baja'));assert.ok(has(valid.root,'Posible solución: <img onerror=alert(1)>'));assert.ok(has(valid.root,'Evidencia ficticia'));assert.ok(has(valid.root,'Criterio'));assert.ok(has(valid.root,'Riesgo'));assert.ok(has(valid.root,'Decisión: Pendiente del propietario'));assert.ok(has(valid.root,'Reproducción: No verificada'));
assert.equal(flatten(valid.root).filter(x=>['button','a','form','script','img'].includes(x.tag)).length,0);
for(const malformed of [{...analysis,decision:'approved'},{...analysis,priority:'urgent'},{...analysis,evidence:[]}]){
 const v=createFeedbackReviewViewV12({document,draft,analysis:malformed});assert.ok(has(v.root,'Análisis pendiente'));assert.ok(!has(v.root,'Informe preliminar (no verificado)'));assert.ok(has(v.root,'Decisión: Pendiente del propietario'));
}
analysis.summary='Mutación';draft.description='Otra';assert.ok(has(valid.root,'Resumen: Resumen sintético'));assert.ok(has(valid.root,'Usuario: <script>unsafe</script>'));
valid.close();valid.close();assert.equal(valid.root.hidden,true);assert.equal(valid.root.children.length,0);assert.equal(pending.root.hidden,false);
assert.throws(()=>createFeedbackReviewViewV12({document,draft:{...draft,accountId:'secret'}}));assert.throws(()=>createFeedbackReviewViewV12({}));
console.log('MET-030 isolated read-only review PASS');
