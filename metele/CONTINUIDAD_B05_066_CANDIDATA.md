# B05 — entrega 066 candidata (21/12/2026)

Producción confirmada 065: 64be0d95468ba914405cbd8467b0dc67876d28ff (481/481, Cloudflare 157128116022 success). Candidato 066 c050fa1c001ca8136ba5633666388c4a7f7562a7, raíz 7ad100279a26767dff7f812521e037923d274dac, parent dbf62d9472ef9fc137ca5187bb00f24b86d12364. CI 50903636721 inicialmente queued; no declarar aprobada ni promover antes de verificar SHA, logs, árbol y todas las pruebas. Esperado 489 (365 + 8 + 116), no confirmado.

## Alcance
REBUILD-018 creación: guardar requiere al menos una serie efectiva marcada hecha con carga válida (0 kg válido) y reps positivas o entrada de cardio realizado explícitamente no vacía. El texto de cardio aún no es estructurado y no verifica duración/intensidad. No contar aproximaciones, series no marcadas ni plan de cardio como ejecución. Validar antes de confirmación local y antes de crear en Worker. Base schema sin cambios: antiguos recibos se resuelven antes del filtro de creación; si el servidor rechaza inequívocamente con 422 workout_completion_required, se devuelve el borrador a edición manteniendo sus datos, nuevo UUID. No liberar por fallo de red/código genérico; preserve exact retry y conflictos. No modificar edición del histórico, importación, esquema ni backups. La validación exhaustiva por fila (reps decimales que hoy se redondean, filas incompletas junto a una válida, etc.) sigue pendiente.

## Pruebas
- shared/gym.test.ts dos nuevas: criterio de completitud, peso cero y cardio, rechazos.
- test/gym.test.ts dos nuevas: POST inválido con/sin operación, no crea sesión ni recibo (misma operación puede luego guardarse correctamente), replay de antiguo recibo vacío sembrado en DB de prueba; discrepancia y borrado.
- e2e/account-isolation.spec.ts dos nuevas en ambos proyectos: sesión vacía/aproximación sola bloqueada, cardio guardado; pendiente anterior rechazado editable, recarga y guardado sin duplicar. Fixture de conflicto histórico usa serie válida y comprueba 91 s y set.
- e2e/modules.spec.ts ahora confirma guardado real y comprueba historial y datos; antes el patrón de URL no verificaba destino correcto. test/access.test.ts utiliza cardio válido preservando aislamiento de cuentas. Fixture /last antiguo con kg negativos por resta a cero corregido para que ambas sesiones realmente se creen.
- Auditoría de ocurrencias de POST en tests actuales; no alterar fixtures de respaldo/legado. No usar datos reales.

Siguiente paso: revisar CI 50903636721 (si falla corregir mismo candidato incrementalmente). Si todos los checks pasan, promover subtree metele sobre producción 065 con CAS, verificar Cloudflare SHA exacto, documentar cierre. Después completar precisión y validez por fila sin reinterpretar registros históricos. No implementar otra entrega antes de publicación de 066.
