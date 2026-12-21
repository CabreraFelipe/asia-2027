# B05 — candidata 067 (21/12/2026)
Producción 066 confirmada 55bbbc3ecf7f01abf46aa1daed78da029281f82e, 489/489, Cloudflare check 157132974882 completado success. Candidato c045b3518b34659555d312826d70f8da48b49d81, tree c07343fbff71c0c9f084012baa86d1063f17500b, parent c050fa1c001ca8136ba5633666388c4a7f7562a7. CI 50904787541 queued; esperamos 493 (365 internas, 8 fixtures, 120 navegador), sin confirmación hasta conclusión y logs. No promover aún.

## Cambio
model.ts: antes reps y RIR fraccionarios se redondeaban silenciosamente al convertir a payload. Ahora validar entero si el campo fue ingresado; el payload no redondea. Peso decimal con coma o punto sigue permitido. Respeta el contrato existente del Worker (enteros/rango); no cambia esquema, importación, recibos, ni registros persistidos; validación compartida de entrenamiento activo y edición de sesión app. Pendientes de guardado conservan su payload exacto, no se reinterpretan. Mensajes específicos es-UY. No se exige todavía completitud de cada fila marcada hecha, solo criterio mínimo de 066.

## Evidencia a revisar
Dos pruebas nuevas e2e/account-isolation.spec.ts en móvil y escritorio:
1. Sesión activa: reps 8,5 y RIR 2.5 rechazados, borrador recuperable tras recarga, no se creó sesión, 42,5 kg y enteros válidos se guardan exactos.
2. Historial: reps fraccionarias y RIR fraccionario rechazados sin modificación de revisión ni datos; al corregir, 40,25 kg se guarda exacto y duración 91 s se preserva.
El diff contiene solo model.ts y e2e/account-isolation.spec.ts. Siguiente: verificar CI del SHA exacto; promover únicamente si toda la suite pasa; confirmar Workers Builds antes de otra entrega. Luego abordar filas hechas incompletas y referencias/copia segura (sin modificar históricos o recibos retrospectivamente), descanso de superseries y foco.
