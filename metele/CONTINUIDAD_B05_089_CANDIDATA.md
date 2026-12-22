# Metele V12.0 — B05, entrega 089 candidata (22/12/2026)

**Producción permanece en 088** — `9cc2836175a2f806528d394ea43541ac1d03bf61`, Cloudflare check 157609017403 successful, 598/598 pruebas.
Candidata sin publicar: `a84258c450ab9a37e013acd2b95d0349489b9f82`; raíz `8bc03aa0e919fcba6af4a938ce0317e6ec4a6678`, subárbol metele `0d5cd3e5e157ad92a4cba4ee93d5748b88fb628f`. Rama `validation/metele-claude-baseline`.
CI: [51047646518](https://github.com/CabreraFelipe/asia-2027/actions/runs/51047646518). Esperado 430 unitarios/Worker + 8 fixtures + 166 Playwright = 604. No declarar aprobado hasta logs exactos de ambos jobs.

## Cambios acotados
- Calculadora de barra libre junto a «Aproximaciones», no debajo de series efectivas. Acción «Usar aproximaciones» únicamente en entrenamiento activo, con sugerencias calculadas a partir de la carga alcanzable y stock de discos elegido. Cierra panel y vuelve el foco al resumen, sin abrir teclado.
- Rellena filas vacías y crea hasta tres según necesidad; conserva sobrantes vacías, series efectivas parciales no marcadas, nota, descanso, superserie, resto de ejercicios. No marca ninguna aproximación hecha, no inicia descanso. Rechaza cualquier dato (incluido cero/parcial/marcado) en aproximaciones y cualquier efectiva marcada; también secuencias inválidas. Bloquea durante edición de inventario. No inserta automáticamente ni en herramienta independiente ni historial. Respeta identidad del ejercicio, lock, persistencia y validación en el momento de aplicar.
- 5 archivos exclusivos de metele, sin schema, backup, Worker/IA, V10.6. Smoke local de helper pasó. CI completa pendiente. E2E cubre carga alcanzable, botones deshabilitados, protección de cero, filas vacías, descanso pausado sin cambio, recarga, guardado y acción ausente en la herramienta independiente. No pruebas físicas iOS/Android.
- Limitación deliberada: no combinar automáticamente sugerencias con aproximaciones parciales ya ingresadas; se conserva la posibilidad de edición manual. Cálculo usa configuración local de 088, no prescribe cargas; no sincroniza preferencias.

## Siguiente
Validar SHA exacto, promover solo si ambos jobs pasan y confirmar Cloudflare; si falla, corregir causa. Luego evaluar notas de sesión por ejercicio (estrategia de persistencia/backup antes de tocar schema), fases cardio y los pendientes del inventario de apertura B05. Alternativas por equipamiento y biblioteca común requerirán metadatos y contenido verificado. Animaciones transversales en etapa dedicada. Voseo uruguayo y textos breves.

[Entrega 088](https://github.com/CabreraFelipe/asia-2027/blob/caee5c41faa8e086a6245cae326e4f8a6afdb957/metele/CONTINUIDAD_B05_088.md).
