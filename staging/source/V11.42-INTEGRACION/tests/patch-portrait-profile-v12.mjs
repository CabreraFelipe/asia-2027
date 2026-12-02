// Only build-verified static assets can extend the existing profile UI.
import {portraits,availablePortraits,resolvePortrait,validateManifest} from '../src/metele-portraits.mjs';
export function portraitOptionsV12(raw){
 const assets=validateManifest(raw,portraits);
 return availablePortraits(assets,portraits).map(p=>({id:p.id,label:p.label,category:p.category,variants:p.variants.map(v=>({id:v,path:'../'+resolvePortrait({mode:'preset',id:p.id,variant:v},assets,portraits)}))}));
}
export const portraitCategoryLabelsV12=Object.freeze({fuerza:'Fuerza y gimnasio',resistencia:'Resistencia',deportes:'Deportes',bienestar:'Bienestar',aventura:'Aventura'});
export function groupPortraitOptionsV12(options){if(options.some(p=>!Object.hasOwn(portraitCategoryLabelsV12,p.category)))throw Error('Categoría de retrato no reconocida');return Object.entries(portraitCategoryLabelsV12).flatMap(([id,label])=>{const items=options.filter(p=>p.category===id);return items.length?[{id,label,items}]:[]});}
export function patchPortraitProfileV12(source,raw){
 const options=portraitOptionsV12(raw),groups=groupPortraitOptionsV12(options),replace=(a,b)=>{if(source.split(a).length!==2)throw Error('Marcador de avatar ilustrado no único: '+a.slice(0,80));source=source.replace(a,()=>b)};
 replace("const knownAvatarV12=a=>a?.mode==='preset'&&Object.hasOwn(avatarCatalogV12,a.id)&&Object.hasOwn(avatarTonesV12,a.variant);",
  "const portraitOptionsV12="+JSON.stringify(options)+";\n"+
  "const portraitPathV12=a=>a?.mode==='preset'?portraitOptionsV12.find(p=>p.id===a.id)?.variants.find(v=>v.id===a.variant)?.path:null;\n"+
  "const knownAvatarV12=a=>a?.mode==='preset'&&(!!portraitPathV12(a)||Object.hasOwn(avatarCatalogV12,a.id)&&Object.hasOwn(avatarTonesV12,a.variant));");
 replace("function avatarArtV12(a){const ns=", "function avatarArtV12(a){const portrait=portraitPathV12(a);if(portrait){const img=make('img');img.className='metele-preset-art metele-portrait-art';img.alt='';img.width=256;img.height=256;img.decoding='async';img.addEventListener('error',()=>{const host=img.parentElement;if(!host)return;img.remove();delete host.dataset.preset;delete host.dataset.tone;if(host===preview){host.textContent='Diseño no disponible';note.textContent='El retrato no se pudo cargar. Tu elección guardada no cambia.';}});img.src=portrait;return img;}const ns=");
 replace("host.dataset.tone=a.variant;host.append(avatarArtV12(a));","if(!portraitPathV12(a))host.dataset.tone=a.variant;host.append(avatarArtV12(a));");
 replace("for(const [id,[label]] of Object.entries(avatarTonesV12))avatarOption(toneSelect,id,label);",
  "for(const group of "+JSON.stringify(groups.map(g=>({label:g.label,ids:g.items.map(p=>p.id)})))+"){const optgroup=make('optgroup');optgroup.label=group.label;for(const id of group.ids){const p=portraitOptionsV12.find(x=>x.id===id);avatarOption(optgroup,p.id,p.label);}presetSelect.append(optgroup);}\n"+
  "const portraitVariantLabelsV12={original:'Original',blond:'Rubio',brown:'Castaño',dark:'Oscuro',red:'Rojizo',gray:'Canoso'};\n"+
  "function refreshAvatarVariantsV12(preferred){const p=portraitOptionsV12.find(x=>x.id===presetSelect.value),previous=preferred??toneSelect.value;toneSelect.replaceChildren();if(p){for(const v of p.variants)avatarOption(toneSelect,v.id,portraitVariantLabelsV12[v.id]??v.id);}else{for(const [id,[label]] of Object.entries(avatarTonesV12))avatarOption(toneSelect,id,label);}toneSelect.value=[...toneSelect.options].some(o=>o.value===previous)?previous:toneSelect.options[0].value;}refreshAvatarVariantsV12('orange');");
 replace("avatarField('Color',toneSelect)","avatarField('Color o apariencia',toneSelect)");
 replace("toneSelect.value=knownAvatarV12(a)?a.variant:'orange';renderAvatarPreviewV12();","refreshAvatarVariantsV12(knownAvatarV12(a)?a.variant:'orange');renderAvatarPreviewV12();");
 replace("preview.dataset.tone=a.variant;preview.append(avatarArtV12(a));","if(!portraitPathV12(a))preview.dataset.tone=a.variant;preview.append(avatarArtV12(a));");
 replace("n.addEventListener('change',()=>{if(avatarMode.value!=='unavailable')","n.addEventListener('change',()=>{if(n===presetSelect)refreshAvatarVariantsV12();if(avatarMode.value!=='unavailable')");
 return source;
}
