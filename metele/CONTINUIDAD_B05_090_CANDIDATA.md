# Metele V12.0 — B05, entrega 090 candidata (22/12/2026)

**Producción permanece en 089** — `9b7cb10d4c2ca3b8722dbeac42143d91590b04da`, Cloudflare check 157633171398 successful, 604/604 pruebas.
Candidata sin publicar: `c076dca976e4dad5fa2bc246ca3ee856bbbc883b`; raíz `4b23f0079100fd188624d14f9b87954119c253d6`, subárbol metele `53b77444a379b14c71042049ff77029213e15953`. Rama `validation/metele-claude-baseline`.
CI: [51055319146](https://github.com/CabreraFelipe/asia-2027/actions/runs/51055319146). Esperado 436 unitarios/Worker + 8 fixtures + 168 Playwright = 612. No declarar aprobado hasta logs exactos de ambos jobs.

## Cambios
- «Agregar nota»/«Nota del ejercicio», opcional al pie de cada ejercicio de la sesión o edición de historial. Hasta 500 caracteres, texto libre, separado de la indicación original de rutina. Borrador por cuenta ya existente, nota se conserva por posición de ejercicio. Resumen muestra notas incluso de ejercicios salteados, sin computarlos como hechos; historial muestra nota junto al ejercicio, edición explícita. No modifica la rutina, no inicia descanso. Una nota escrita protege al ejercicio del reemplazo y del reordenamiento de bloques iniciados.
- API `exerciseNotes?: [{exerciseOrder,text}]`, validación de máximo, posición, existencia, homónimos, duplicados o grupo ambiguo. La nota sola no satisface criterio de actividad. `workout_sessions.extra.meteleExerciseNotesV1` conserva las notas sin agregar columnas/tablas. Mantiene extras ajenos al cambio, cardio explícito y CAS de revisión. Campo ausente conserva hash exacto de versiones anteriores; si hay notas, un editor anterior que omita el campo recibe conflicto para no borrarlas. Una lista vacía explícita permite quitarlas. Si notas guardadas no son verificables, edición bloqueada. No enviar al coach ni usar IA.
- Respaldo nativo ya conserva JSON exacto; prueba integrada de captura/restauración sintética, así como aislamiento, recibo, edición anterior, conflicto de revisión, rechazo de notas ambiguas, y restitución. 9 archivos solo metele; sin migración de esquema ni código de backup, IA o V10.6. Smoke puro de identidad/protección aprobado; CI completa pendiente. E2E de borrador/reload, resumen (incluye ejercicio no hecho), historial y edición. No pruebas físicas iOS/Android.
- Limitación: no interpreta libremente notas importadas históricas de V10.6 ni las transforma en consejos; no muestra todavía la última nota al volver a hacer el ejercicio. Validar antes de publicar, no hacer rollback a editor/Worker previo tras habilitar datos nuevos sin analizar preservación de notas.

## Siguiente
Validar SHA exacto (ambos jobs y logs), si pasa promover CAS y confirmar Cloudflare; si falla corregir causa exacta. Luego cardio por fase, antes/después con override diario y solo visible cuando corresponda. Revisar matriz B05 de apertura, catálogo, alternativas, historial/seguimiento y fotos/videos/deportes, planificar animaciones transversales en etapa dedicada sin impedir movimiento reducido.

[Entrega 089](https://github.com/CabreraFelipe/asia-2027/blob/05cb28a0e74799a3a9858657a49579c67827d87d/metele/CONTINUIDAD_B05_089.md).
