# Metele V12.0 — B05, entrega 086 candidata (22/12/2026)

**Producción permanece en 085** — `ac49249f8b1c193571ad5e72eb118e1970b8d284`, Cloudflare check 157594338009 successful, 582/582 pruebas.
Candidata sin publicar: `980c8f981cf343c5f47c12a69e6905c428fe7bc7`; raíz `a247ecf511b2e36896e538010c3bb72f3f80781c`, subárbol metele `3786fc7a28b6542e5360a830d6e020694966d97c`. Rama `validation/metele-claude-baseline`.
CI: [51043117858](https://github.com/CabreraFelipe/asia-2027/actions/runs/51043117858). Esperado 418 tests unitarios/Worker + 8 fixtures + 160 Playwright = 586. No declarar aprobado hasta leer ambos logs exactos.

## Cambios acotados
- Cambiar ejercicio en el entrenamiento, solo selección explícita de catálogo de la cuenta (nombre/músculos/técnica como filtro; homónimos identificados por ID).
- No se habilita con ningún valor escrito (incluido 0 y entrada parcial) ni una aproximación/serie marcada. La mutación revalida identidad, borrador, lock y guardado. Se mantienen series, repeticiones, descanso/grupo, demás ejercicios y temporizador. Se elimina la nota específica del ejercicio anterior. Borrador persistente; rutina original e historial intactos. Sin inferencia automática ni IA.
- Botones de técnica y cambio juntos, adaptables al ancho; panel integrado con paleta existente, español rioplatense uruguayo. No dialogs nativos.
- 6 archivos exclusivos de metele, sin cambios en schema, backup, Workers, V10.6 ni datos de producción. Smoke local del helper aprobado; CI completa pendiente. E2E verifica cero, aproximación escrita, homónimos, persistencia, guía, descanso, guardado con ID alternativo y rutina preservada.
- Siguiente: si CI pasa los dos jobs y se confirma igualdad del árbol, promoción CAS y confirmación Cloudflare; si falla, corregir causa exacta. No asumir resultados. Reordenamiento de sesión y alternativas por equipamiento (sin recomendar ejercicios automáticamente antes de definir metadatos), fotos/videos nuevos, deportes y animaciones integrales pendientes. No pruebas físicas iOS/Android.

## Referencia
[Entrega 085](https://github.com/CabreraFelipe/asia-2027/blob/77f63328cf1f422e5cd2c28d2fdfd9fa73a87474/metele/CONTINUIDAD_B05_085.md).
