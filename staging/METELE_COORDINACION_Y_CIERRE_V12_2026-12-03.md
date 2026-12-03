# Metele V12.0 — contrato coordinado y cierre nutricional (03/12/2026)
Suplemento del [maestro de unificación](METELE_CONTINUIDAD_UNIFICACION_2026-12-03.md). No cambia código activo ni concede permisos.

## Estado verificable
- Base 86ee6db81bb9f5c93aa0a0e74fef577f0458e9ab: CI [47198375703](https://github.com/CabreraFelipe/asia-2027/actions/runs/47198375703) SUCCESS, incluidos build, package, Chrome normal/lento e inspector. No reintegrar ramas ya consolidadas.
- Desarrollo draft/metele-cardio-order: b6362fbac67284deda1be9c58f0fa009ae27d289, fast-forward con SHA esperado; delta 2 archivos, 104 adiciones, 1 eliminación (import sustituido). CI [47199924625](https://github.com/CabreraFelipe/asia-2027/actions/runs/47199924625) en curso al registrar, build aprobado. Reconsultar antes de acumular código.
- planCoordinatedWriteV12 extiende preparador existente; escenario exclusivamente sintético, revisiones globales de ambas bóvedas, época de escritor hipotética, cuenta/fecha, ID de operación, revisión de metas para nutrición. Reutiliza preparadores existentes, añade sustitución/descarte/reinicio de descanso con validación gymScope. Devuelve canCommit:false; no autentica, no activa escritor ni realiza CAS. Pruebas incorporadas en suite existente. No confundir precondiciones declaradas con transacción real.
- main 061bb34dc3735d38dfd14eeb77f1054f34b63578; development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe; RC1 84b1aecf10341bc3d0a248c84d81349860ae7a44 intactos tras fast-forward. Último despliegue confirmado b742d1a; no se hizo publicación, migración ni acceso a datos reales.

## Hallazgo y diseño pendiente del total oficial
- nutrition817.js saved/plan/close/snapshot y nutrition52.js combined817: el contrato clásico usa diet[fecha].intakeKcal, proteinG, intakeComplete, ad y nutritionGoal880. El detalle foods52 no siempre coincide; cierre explícito y reapertura ante cambios, no sumar.
- metele-nutrition-history-inventory-v12.mjs considera cualquier entrada diet[fecha] una fuente clásica, aun si solo contiene agua. La proyección marca coincidencia de esa entrada con foods PRO como solapamiento; planNutritionWriteV12 y prepareNutritionClosureV12 rechazan tales días. No relajar de forma indiscriminada ni borrar diet.
- Propuesta para estudio: conservar campos oficiales canónicos de diet[fecha] por compatibilidad con consumidores, con evidencia explícita/versionada de procedencia PRO, sin duplicar foods52 a partir de foods PRO. No elegir un nuevo campo de persistencia ni alterar esquema hasta inventariar limpiadores, sincronización, exportación, consumo de métricas y rollback. Distinguir día con campos ajenos a ingesta, histórico con totales o detalle, nuevo cierre PRO verificable y origen ambiguo; este último permanece bloqueado. Campos desconocidos no se clasifican automáticamente como inocuos.
- Los objetivos históricos y adherencia deben ser inmutables hasta reapertura explícita; no recalcular con metas actuales. El cierre refiere a los IDs y versiones/valores exactos de las filas revisadas. Revisiones globales protegen la carrera de escritura, no sirven solas para reconstruir historia después de ediciones ajenas.
- Reapertura de un cierre PRO: confirmación, respaldo durable de cierre anterior y detalle, transición atómica a abierto, conservar información ajena a ingesta, sin doble conteo. No tratar borrado de una fila como cierre o reapertura implícita. El mecanismo concreto sigue pendiente.
- No usar métodos commitSync, commitRecovery, commitCoachDiary, commitCoachLocal ni replacePair para simular la transacción ordinaria. Sin ruta autorizada que revalide atómicamente ambas bóvedas y preserve respaldo, canCommit permanece falso.

## Pruebas futuras (sintéticas, no ejecutadas aquí)
1. Día con solo agua/bienestar más filas PRO: conservar campos originales y no deduplicar por fecha; campos desconocidos permanecen en revisión.
2. Cierre clásico discordante más filas PRO: bloquear; conservar oficial anterior. Cierre clásico sin filas nuevas: no reescribir ni recalcular.
3. Cierre PRO con metas/vacaciones exactas: probar totales y referencias; fallo previo al commit no modifica nada.
4. Cambio de cuenta, diario, módulo, metas o época entre confirmación y transacción: rechazar sin efectos. Cambios concurrentes a hidratación y preferencias ajenas: no perderlos.
5. Respuesta perdida tras un futuro commit: estado incierto, recuperar recibo/readback por identidad de operación; no reintento automático; rechazar ID reutilizado con otro contenido. Sin respaldo durable previo no editar/destruir.
6. Reapertura, edición, copia, restauración y nueva evaluación: conservar cierre anterior y evitar doble total; tras reinicio/offline verificar identidad y evidencia exacta.
7. Revisar consumidores actuales y proyección única, sin conectar UI ni rutas bloqueadas; comparar gráficas e informes antes/después con datos sintéticos.

## Continuidad
Verificar CI 47199924625 por SHA exacto y jobs completos. Si falla, diagnosticar defecto ordinario sin omitir pruebas. Si verde, siguiente bloque permitido: inventario de limpieza/consumidores del total oficial y clasificación sintética de origen del día; no activar persistencia. Mantener todos los gates del maestro, incluidas restricciones de herramientas y soporte 21665424. No usar Codex, no eludir bloqueos, no activar servicios. No promover RC1 ni candidato ampliado. DUP-03–12 no autorizados. No asignar porcentaje de avance global ficticio. No afirmar contador de chat exacto.
