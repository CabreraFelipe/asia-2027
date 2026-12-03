# Metele — paridad de biblioteca y detalle nutricional, 03/12/2026
Continuación de [validación](METELE_CONTINUIDAD_VALIDACION_2026-12-03.md). Auditoría de lectura en último verde 092afb3570fa4a13b370021c126ee120e477b00f; sin modificación de código ni de datos.
## Diferencias verificadas
- extras830.js:5 admite meal830 vacío, Desayuno, Almuerzo, Merienda, Cena, Snack y Otro. model84.mjs:10,18 admite las cuatro comidas y Otro, no Snack. No convertir Snack en Otro automáticamente ni interpretar vacío como categoría elegida.
- nutrition52.js:20 conserva base textual y factor en descripción, escala macros y fibra; 21 restaura extensiones; 22 foto solo prepara borrador tras confirmación. model84.mjs:18 exige ID, fecha, categoría, nombre, origen, macros y fibra, pero no exige base, cantidad o barcode en fila consumida; library:19 valida por 100 g y código. No inferir gramos desde texto o tratar porción histórica como 100 g. Extensiones pueden existir pero no están garantizadas por foodOK ni por el preparador de edición.
- integration84.mjs:11 importFoods84 fuerza Otro, fiber:null, recorta fuente/base, no transfiere barcode830/meal830/origin830. Marcador día/conteo y coincidencia de macros no prueban identidad ni preservación. No reutilizar como migración integral.
- nutrition52.js:36,40–45,49: favoritos clásicos guardan ficha con base original; recetas tienen ingredientes/rendimiento, actualización explícita sin cambiar ingestas previas, revisión de biblioteca antes de editar. model84.mjs:20–23 legacyLibrary89 conserva snapshots de base no necesariamente 100 g, con archivado e identidad propia; library89Key normaliza nombre/base o nombre de receta. No inferir duplicación entre favoritos, recetas, biblioteca PRO ni snapshots por nombre. El historial de biblioteca no equivale a ingesta.
- nutrition52.js:46 candidatos recientes miran 14 días anteriores, excluyen fecha actual, deduplican fichas para el selector (no registros consumidos). Mantener semántica y no confundir sugerencia con alta de alimento.
## Aceptación sintética pendiente
| ID | Caso | Resultado exigido |
|---|---|---|
| NPAR-01 | Snack y Otro con macros iguales, categoría vacía | tres identidades/estados distinguibles; no reclasificar |
| NPAR-02 | ficha 100 ml, porción textual y factor 1.5 | conservar base original y cantidades registradas; no inventar gramos |
| NPAR-03 | fibra nula vs cero, barcode con ceros iniciales, origen de etiqueta/foto | preservar valores y cadenas exactos |
| NPAR-04 | dos consumos iguales y copia previa parcial | no suprimir ni sumar representaciones no conciliadas |
| NPAR-05 | receta 4 porciones, actualizar a 6 | ingesta anterior inalterada; nuevo cálculo solo para selección futura |
| NPAR-06 | favoritos homónimos con bases distintas; snapshot archivado | conservar ambas bases y estado; no reactivar ni fusionar por nombre |
| NPAR-07 | candidatos recientes 14 días y fecha actual | selector sin registrar comida automáticamente |
| NPAR-08 | borrador de foto cancelado / confirmado | sin escritura hasta guardado explícito y autorizado |
No implementar formato persistente de extensiones sin validar consumidores, exportación, limpieza, recuperación, sync y compatibilidad. No sustituir interfaz por otra paralela. Casos son requisitos, no pruebas ejecutadas.
## Estado y reanudación
- Último verde 092afb3570fa4a13b370021c126ee120e477b00f, CI 47203604458. Desarrollo 5d85f49af50ccc13a0b5ab9aba190a96ddd3c22f, [CI 47205130513](https://github.com/CabreraFelipe/asia-2027/actions/runs/47205130513) in_progress/sin conclusión en consulta final. Build e inspector aprobaron en última lectura, paquete en curso. No promover si no SUCCESS.
- Siguiente merge preparado d7468a78ac8b1d2e74a60afad5f28d70b408e4b7 (draft/metele-hydration-consolidation-v12), dos archivos, delta verificado en nota anterior. Tras verde comprobar cabeza/diff, promover con expected SHA y force:false. No repetir auxiliares.
- Este turno no modifica candidato, V10.6, datos, UI ni persistencia. Sin Codex, migraciones o despliegues; mantener todos los bloqueos y gates del maestro. Priorizar paridad real y vía autorizada antes de ampliar contratos sintéticos. Recomendación de cambio de chat vigente.
