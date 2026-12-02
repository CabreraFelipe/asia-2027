// Candidate-only patch. Applied after existing cardio transformations; preserve root V10.6.
export const documentRoutineCoreChanges = [
  [
    "'Prescripción de cardio inválida');}const names=new Set();",
    "'Prescripción de cardio inválida');}const documentTextV12=(x,n)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=n&&!/[\\u0000-\\u001f\\u007f]/.test(x);check(!Object.hasOwn(r,'documentNotesV12')||documentTextV12(r.documentNotesV12,1000),'Indicaciones de rutina inválidas');const names=new Set();"
  ],
  [
    "'Ejercicio, series, repeticiones o descanso inválido');for(const n of",
    "'Ejercicio, series, repeticiones o descanso inválido');check(!Object.hasOwn(e,'documentSourceV12')||documentTextV12(e.documentSourceV12,300),'Texto de origen de ejercicio inválido');for(const n of"
  ]
];
export const documentRoutineEditorChanges = [
  [
    "panel.append(originalCardioV12);const entries=",
    "panel.append(originalCardioV12);const documentNotesV12=label(panel,'Indicaciones generales (opcional)',n('input'));documentNotesV12.id='gymDocumentNotesEditorV12';documentNotesV12.maxLength=1000;const entries="
  ],
  [
    "inheritedCardioV12=i>=4?api.templates(data.settings)[i-4].cardioPrescriptionV12??null:null;",
    "inheritedCardioV12=i>=4?api.templates(data.settings)[i-4].cardioPrescriptionV12??null:null;documentNotesV12.value=i>=4?(api.templates(data.settings)[i-4].documentNotesV12??''):'';"
  ],
  [
    "box.read826=()=>({exercise:exercise.value,sets:Number(sets.value),min:Number(min.value),max:Number(max.value),rest:Number(rest.value)});",
    "const sourceV12=e.documentSourceV12;if(sourceV12){const ref=n('details');ref.append(n('summary','Texto de origen (referencia)'),n('p',e.exercise+' · '+sourceV12),n('p','Puede diferir de los valores revisados. Si cambiás de ejercicio no se trasladará este texto sin confirmación.'));box.append(ref);}box.read826=()=>{const same=exercise.value===e.exercise;if(sourceV12&&!same&&!confirm('¿Cambiar '+e.exercise+' por '+exercise.value+' sin trasladar su texto de origen? La rutina anterior se conserva.'))throw Error('Revisá el cambio de ejercicio.');return {exercise:exercise.value,sets:Number(sets.value),min:Number(min.value),max:Number(max.value),rest:Number(rest.value),...(sourceV12&&same?{documentSourceV12:sourceV12}:{})}};"
  ],
  [
    "{name:name.value.trim(),entries:[...entries.children].map(e=>e.read826()),cardioPlanV12:",
    "{name:name.value.trim(),entries:[...entries.children].map(e=>e.read826()),...(documentNotesV12.value.trim()?{documentNotesV12:documentNotesV12.value.trim()}:{}),cardioPlanV12:"
  ]
];
export const documentRoutineGymChanges = [
  [
    "function sync(){",
    "const documentGuideV12=document.createElement('details');\ndocumentGuideV12.id='gymDocumentGuideV12';documentGuideV12.className='gymMini571';documentGuideV12.hidden=true;\nconst documentGuideHeadingV12=document.createElement('summary');documentGuideHeadingV12.textContent='Indicaciones y referencias de la rutina';\nconst documentGuideBodyV12=document.createElement('div');documentGuideBodyV12.id='gymDocumentGuideBodyV12';\ndocumentGuideV12.append(documentGuideHeadingV12,documentGuideBodyV12);el('gymPhase53').after(documentGuideV12);\nlet documentGuideSignatureV12=null;\nfunction renderDocumentGuideV12(on){\n const slot=+el('routine').value,t=on&&slot>=4?window.asiaGym826.templates(data.settings)[slot-4]:null;\n const notes=t?.documentNotesV12??null,refs=(t?.entries??[]).filter(e=>e.documentSourceV12).map(e=>[e.exercise,e.documentSourceV12]);\n const signature=JSON.stringify([on,slot,notes,refs]);\n if(signature!==documentGuideSignatureV12){\n  documentGuideSignatureV12=signature;documentGuideBodyV12.replaceChildren();\n  const add=(tag,value)=>{const x=document.createElement(tag);x.textContent=value;documentGuideBodyV12.append(x);return x};\n  if(notes){add('strong','Indicaciones generales revisadas');add('p',notes);}\n  if(refs.length){add('strong','Texto de origen de los ejercicios originales');add('p','Es una referencia de la importación. Los valores revisados de la rutina prevalecen; no se aplica automáticamente a un ejercicio sustituto.').className='tiny';for(const [name,source] of refs){add('p',name+' · '+source);}}\n  documentGuideV12.open=!!notes;\n }\n documentGuideV12.hidden=!on||(!notes&&!refs.length);\n}\nfunction sync(){"
  ],
  [
    "cardioGuide901();el('saveWorkout').textContent=",
    "cardioGuide901();renderDocumentGuideV12(on);el('saveWorkout').textContent="
  ]
];
