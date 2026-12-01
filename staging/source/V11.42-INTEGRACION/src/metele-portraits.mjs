// Draft catalog. Approved board order; only verified manifest assets may be shown.
export const portraits=Object.freeze([
  {
    "id": "portrait-01",
    "label": "Fuerza con gafas",
    "category": "fuerza",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-02",
    "label": "Entrenamiento al aire libre",
    "category": "bienestar",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-03",
    "label": "Aventura divertida",
    "category": "aventura",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-04",
    "label": "Después de entrenar",
    "category": "fuerza",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-05",
    "label": "Pausa con mate",
    "category": "bienestar",
    "variants": [
      "original"
    ]
  },
  {
    "id": "portrait-06",
    "label": "Running",
    "category": "resistencia",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-07",
    "label": "Fuerza y experiencia",
    "category": "fuerza",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-08",
    "label": "Fútbol",
    "category": "deportes",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-09",
    "label": "Cocina",
    "category": "bienestar",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-10",
    "label": "Natación",
    "category": "resistencia",
    "variants": [
      "original"
    ]
  },
  {
    "id": "portrait-11",
    "label": "Entrenador",
    "category": "fuerza",
    "variants": [
      "original"
    ]
  },
  {
    "id": "portrait-12",
    "label": "Montañismo",
    "category": "aventura",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-13",
    "label": "Música y descanso",
    "category": "bienestar",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-14",
    "label": "Ciclismo",
    "category": "resistencia",
    "variants": [
      "original"
    ]
  },
  {
    "id": "portrait-15",
    "label": "Descanso divertido",
    "category": "bienestar",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-16",
    "label": "Fuerza y confianza",
    "category": "fuerza",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-17",
    "label": "Sesión de gimnasio",
    "category": "fuerza",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-18",
    "label": "Vacaciones divertidas",
    "category": "aventura",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-19",
    "label": "Senderismo",
    "category": "aventura",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  },
  {
    "id": "portrait-20",
    "label": "Fuerza ilustrada",
    "category": "fuerza",
    "variants": [
      "original",
      "blond",
      "brown",
      "dark",
      "red",
      "gray"
    ]
  }
].map(p=>Object.freeze({...p,variants:Object.freeze(p.variants)})));
export function validateManifest(raw,portraits){if(!raw||Object.keys(raw).length!==2||raw.version!==1||!Array.isArray(raw.assets)||raw.assets.length>120)throw Error("Manifest inválido");const seen=new Set();return Object.freeze(raw.assets.map(a=>{if(!a||Object.keys(a).length!==6||!["id","variant","file","sha256","width","height"].every(k=>Object.hasOwn(a,k)))throw Error("Recurso inválido");const p=portraits.find(p=>p.id===a.id);if(!p||!p.variants.includes(a.variant)||a.file!==a.id+"-"+a.variant+".png"||typeof a.sha256!=="string"||!/^[a-f0-9]{64}$/.test(a.sha256)||a.width!==256||a.height!==256)throw Error("Recurso fuera del catálogo");const k=a.id+":"+a.variant;if(seen.has(k))throw Error("Duplicado");seen.add(k);return Object.freeze({...a})}));}
export function availablePortraits(assets,portraits){return portraits.flatMap(p=>{const variants=p.variants.filter(v=>assets.some(a=>a.id===p.id&&a.variant===v));return variants.includes("original")?[{id:p.id,label:p.label,category:p.category,variants}]:[]})}
export function resolvePortrait(selection,assets,portraits){if(selection?.mode!=="preset")return null;const p=availablePortraits(assets,portraits).find(x=>x.id===selection.id);if(!p?.variants.includes(selection.variant))return null;const a=assets.find(x=>x.id===selection.id&&x.variant===selection.variant);return a?"avatars-v12/"+a.file:null}
