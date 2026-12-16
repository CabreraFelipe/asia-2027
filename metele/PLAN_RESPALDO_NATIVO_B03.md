# B03 — Entrega 050A: inventario y contrato de respaldo nativo (borrador técnico)
Base: 049B.3 de8673b68602fe957c78a4b75ad2d76ff63b8704. Esquema: metele/worker/db/schema.ts, migración 0011. Inventario comprobado contra las 26 declaraciones sqliteTable. No implementación ni aprobación de restauración todavía.

## Cobertura y política propuesta
| Tabla | Política | Observación |
|---|---|---|
| users | Perfil parcial | Exportar preferredName, preferredStepsGoal, avatarId/avatarPhoto; no identidad OAuth, correo, ID de autenticación ni credenciales. Nombre heredado de Google no constituye preferencia explícita. |
| body_measurements | Datos recuperables | Conservar procedencia y timestamps de observación, no reinterpretar fecha/calendario ni convertir null en cero. |
| workout_sessions | Datos recuperables | Conservar source, revision, extra y relación con series; remapear ID. |
| workout_sets | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| user_settings | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| goals | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| nutrition_plans | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| daily_logs | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| food_entries | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| saved_foods | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| exercises | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| routines | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| routine_items | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| photos | Datos recuperables | Incluir bytes verificados por SHA-256, MIME, tamaño y metadatos; excluir ruta R2 de destino; conservar identidad lógica y multiplicidad. |
| journal_entries | Datos recuperables | Inventario de columnas explícito y versionado; respetar null, precisión y vínculos. |
| health_daily | Datos recuperables | Conservar procedencia y timestamps de observación, no reinterpretar fecha/calendario ni convertir null en cero. |
| imports | Procedencia histórica | Conservar evidencia original sin fingir una nueva confirmación en destino; distinguir estado histórico de estado actual. |
| legacy_blobs | Procedencia histórica | Conservar texto original, clave y vínculo a importación; no volver a ejecutar como respaldo antiguo. |
| import_manifests | Procedencia histórica | Conservar evidencia original sin fingir una nueva confirmación en destino; distinguir estado histórico de estado actual. |
| import_photo_attempts | Procedencia histórica | Conservar evidencia original sin fingir una nueva confirmación en destino; distinguir estado histórico de estado actual. |
| import_photo_progress | Procedencia histórica | Conservar evidencia original sin fingir una nueva confirmación en destino; distinguir estado histórico de estado actual. |
| coach_proposals | Archivo histórico | Conservar contexto, estado y valores previos; no reactivar propuestas pendientes ni contabilizar cuota de uso de otra cuenta. |
| workout_receipts | Archivo histórico | No reusar identificadores de operaciones idempotentes en destino. |
| audit_log | Archivo histórico, revisión previa | Inventariar acciones y detail antes de definir campos seguros; no trasladar ID autoincremental ni ejecutar acciones del historial. |
| sessions | Excluir | Nunca exportar hashes de sesiones ni restaurar autenticación. |
| health_tokens | Excluir | Nunca exportar hashes de tokens. Conexiones nuevas mediante autorización. |

## Diseño y puertas de aceptación
- Formato nativo versionado independiente de Asia 2027. Esquema cerrado, digest de contenido y cifrado autenticado local, frase nunca al servidor. Identificadores lógicos locales al archivo; todas las referencias resueltas y verificadas por cuenta, sin adoptar ID de usuario ni rutas de objetos externas. Exportar sin escribir ni modificar datos.
- Leer registros con una instantánea D1 coherente; usar lotes acotados y fallar explícitamente ante límites. No tratar múltiples consultas independientes como snapshot. Validar bytes de R2 frente a metadatos y no declarar respaldo completo si falta un objeto, hay corrupción o cambió la versión durante la captura. No prometer transacción distribuida D1/R2.
- Restauración en cuenta nueva primero, luego cuenta poblada con vista previa de colisiones y política explícita de conservación. Remapeo de IDs y FKs; no sobrescribir ni recuperar credenciales. No reactivar operaciones/coach histórico. No usar endpoint legacy como sustituto de la restauración nativa: pierde campos y relaciones.
- Decisiones pendientes antes de implementar: almacenamiento/lectura por partes para respaldos grandes en iOS y Android, política de exportación segura de audit_log.detail y snapshots históricos, relación entre recibos históricos y evidencias del manifiesto restaurado, continuidad de importaciones parciales (no convertirlas en recibos completos), límites de D1/Worker y tratamiento de duplicados posicionales.
- Gates: comparar valor por valor y vínculo por vínculo tras round-trip, incluye avatar, configuración, observaciones Salud, datos manuales, rutinas archivadas, sesiones app y extras, nutrición de precisión, blobs y fotos reales. Cuenta A/B, archivos corruptos/truncados, referencias cruzadas, reintento, concurrencia, pérdida de respuesta, límites, archivo sin fotos, copia parcial, cuenta poblada, no reactivar tokens/propuestas. Pruebas locales sin datos reales.
- No promover hasta validar 049B.3 y después la implementación nativa acumulativa. Este documento solo registra diseño, no acredita cobertura de implementación ni pruebas de restauración.

## 050B.1 — captura interna de registros
Lectura de 24 tablas/proyecciones en un batch D1 de solo lectura, columnas explícitas, orden determinista por clave, exclusión de identificadores de autenticación, tokens, rutas R2 y upload_key; audit_log solo acción y fecha (detail pendiente de clasificación). Los IDs de filas son referencias internas de captura, no IDs autorizados para restauración. Conserva JSON SQLite verbatim y timestamps enteros; valida referencias activas en la cuenta (importaciones, sesiones, rutinas, avances y fotos), no interpreta recibos de operación como FK activa. Límite provisional 20.000 filas por tabla y 16 MiB de suma de JSON de filas, no de archivo final; D1 puede fallar antes de ese límite, no hay paginación ni streaming aún. Sin ruta HTTP ni exportación al usuario, sin lectura R2 ni cifrado ni restauración. Dos pruebas D1 nuevas, pendiente CI. La captura no es aún un respaldo integral.

## 050B.2 — lectura fotográfica verificada
Módulo interno sin ruta HTTP: cada fila del snapshot se valida por cuenta, ID, ruta canónica derivada, SHA-256, tamaño y MIME. Lee y entrega una imagen por vez; conserva IDs lógicos distintos aunque compartan bytes. Falta de objeto, corrupción, referencia ajena o cambio observable en segunda captura D1 abortan; el consumidor debe descartar cualquier salida parcial. No modifica R2 ni D1. No promete snapshot distribuido ni detección de cambios revertidos; requiere aún transporte acotado, salida atómica a usuario, cifrado y pruebas de límites. Tres pruebas D1/R2 nuevas; CI pendiente. Mantener separado de 049.


## 050B.3 — contrato estructural compartido
050B.2 validada en CI 49675861913 (193+8+88=289; SHA cf66b0857459593f8f7b14d04008bf2d7a3933b1). Extraer el inventario y verificador a shared para reutilización por futuro lector local; la captura usa el mismo contrato. Rechazar versión/tablas/columnas desconocidas, valores no escalares, claves repetidas y referencias huérfanas, sin normalizar texto, null ni precisión. Cuatro pruebas sintéticas nuevas. No es validación de dominio de restauración, todavía no hay formato de archivo, cifrado, límites preventivos de memoria de D1, remapeo ni ruta. Revisar IDs tipados y campos de archivo histórico antes de restaurar. Sin migración ni despliegue; CI pendiente.

050B.3 CI 49676596286: baseline failure TS2352 in synthetic fixture construction (test/native-backup-snapshot.test.ts:10); 197 Vitest and 8 fixtures appear passed in logs despite typecheck failure. Corrective: explicitly typed 24-table fixture with all keys, no unsafe cast or disabled checks. Re-run full CI. No production changes.


## 050C.1 — cifrado autenticado por fragmentos, componente interno
050B.3 correctivo 11975e6f7e7d540346c7aa189ac8dda136252a26 validado CI 49677092406 (197+8+88=293). Nuevo componente WebCrypto independiente del legado: cabecera binaria METELE01 (32 bytes), sal aleatoria 16 bytes, prefijo nonce aleatorio 8 bytes, PBKDF2-SHA256 600.000 iteraciones, AES-GCM-256 tag 128 bits; nonce prefijo + contador uint32 BE; AAD cabecera + contador + tipo. Fragmentos de datos y marcador final vacío autenticado; orden, truncamiento, duplicación, alteración y frase incorrecta deben fallar. Límites provisionales 4 MiB por fragmento, 65.536 fragmentos, 256 MiB de texto/bytes claros acumulados; no garantizan memoria total ni compatibilidad móvil, requieren medición. Frase nueva mínimo 12 caracteres, máximo 1024 bytes, no enviar al servidor; no afirmar borrado de strings de memoria. Sin parser de archivo ni transporte: futuro consumidor debe verificar límites antes de reservar memoria, framing, EOF exacto y descartar resultado parcial, sin escrituras de restauración antes de verificar todo. Cuatro pruebas sintéticas, CI pendiente. Sin migración, ruta, interfaz ni despliegue.

050C.1 CI 49677699948: comprobación de tipos falló TS2304 (KeyUsage y AesGcmParams son nombres DOM no declarados por el runtime Worker). Los logs muestran 201 Vitest y 8 fixtures aprobados, no aprobación integral. Correctivo usa unión literal encrypt/decrypt e inferencia de los parámetros WebCrypto; sin cast, supresión de errores ni cambio del cifrado. Revalidar suite completa. No publicación.

## 050C.2 — contenedor binario del respaldo
050C.1 correctivo validado: CI 49677882725 completed/success, 297/297 (201+8+88), candidato de2629192ce4e808e0682e2ef55f58f22d057882. Contenedor METELE01 con longitud uint32 BE por frame, lectura Blob por segmentos acotados, comprobación antes de reservar memoria, final autenticado y EOF exacto. Generador emite solo bytes cifrados y consumidor debe publicar únicamente al terminar correctamente; lectura entrega bytes provisionales, no autoriza restaurar antes del resultado completo. Límites de C.1, no garantía de memoria móvil total. Cuatro pruebas de archivo (round-trip, truncamiento/orden/cola, longitud inválida, frase/corrupción/error consumidor). Sin ruta, descarga UI, estructura semántica del contenido ni restauración. No publicar por separado; CI pendiente.


## 050C.3 — contenido lógico del archivo nativo
050C.2 validada: CI 49678324538 completed/success, 301/301 (205+8+88), candidato 47e76e3ea9ed8944c5be94a31cec09c673f952a9. Capa METDATA1: cabecera con longitud JSON, frames de registros acotados de 4 MiB, luego un frame por foto en orden de snapshot; verifica ID al emitir, tamaño y SHA-256 al emitir y leer, multiplicidad aunque compartan bytes, rechaza extras/faltantes y exige EOF autenticado. Preserva JSON de columnas sin reinterpretar. Límite provisional JSON serializado 20 MiB y acumulado claro 256 MiB; JSON completo se mantiene en memoria, no garantiza límite total preventivo ni rendimiento móvil. Los bytes de foto de pruebas son sintéticos, verificación de hash no equivale a decoder de imágenes. Cinco pruebas nuevas, no uso de datos reales. Callback de staging provisional: descartar todo ante error; no escribe destino. Falta conectar transporte autenticado desde D1/R2 al cliente, exportación UI, validación semántica completa, remapeo y restauración, política audit_log.detail y archivo histórico. Sin migración ni publicación. CI pendiente.

050C.3 CI 49678873355: TS2345 por opciones de TextDecoder incompatibles con tipos de Worker; logs 210 Vitest + 8 fixtures aprobados, no validación global. Correctivo decodifica y re-encode UTF-8, compara bytes exactos antes de JSON.parse, rechaza secuencias inválidas o BOM eliminado sin desactivar comprobación ni usar casts. Añade una prueba de UTF-8 inválido dentro de JSON que de otro modo se repararía silenciosamente. Copia adicional acotada a 20 MiB; revisar memoria antes de habilitar exportación. Revalidar todo, sin publicación.


## 050D.1 — lectura autenticada de registros para exportación local (candidato)
Ruta GET /api/backup/native/snapshot detrás de requireUser, exige x-metele-account coincidente, ignora parámetros de usuario, no-store, límite de JSON serializado 20 MiB y mensajes sin detalles de base de datos. Solo lectura, no recibe frase ni inicia exportación automáticamente. Dos pruebas API de sesión, cuenta cambiada, aislamiento, ausencia de credenciales, no mutación. Preparación de transporte de registros; no es aún exportación completa, ni verifica fotos, cambios durante el proceso o sesión entre solicitudes. D1 batch y serialización todavía pueden consumir memoria antes del límite; revisar antes de publicar. Pendiente cliente, lectura fotográfica verificada y segunda captura; no promover separadamente. Sin migraciones. CI del candidato pendiente.


## 050D.2a — transporte de fotografías verificadas (candidato)
Extrae el lector de un objeto fotográfico ya utilizado por captura interna; nueva ruta GET /api/backup/native/photo/:id exige sesión y x-metele-account, busca ID bajo cuenta autenticada, verifica ruta canónica, MIME, longitud y SHA-256 antes de responder bytes con no-store. No expone ruta R2. Una prueba API combina aislamiento, guardia de cuenta, bytes exactos, corrupción y ausencia. Conserva captura interna y su segunda lectura. Cada foto solicita autorización de nuevo; no constituye snapshot distribuido ni evita ABA. Cliente aún debe comparar con snapshot inicial, volver a leer registros, abortar ante error y publicar solo archivo completo; pendiente presupuesto de memoria, cancelación y UI. Sin migración ni publicación; candidato no activar hasta CI exacta de 050D.1.


## 050D.2b — orquestador local de exportación (borrador dependiente de 050D.2a)
Construye Blob cifrado solo tras consumir archivo completo y segunda captura igual, incluso sin fotos; compara campos exactos por tabla/orden y conserva baseline separado. Fuente inyectable: nunca recibe frase, debe acotar bytes y autenticar cuenta en cada solicitud. Cancela ante error, cambio observable o abort; no descarga parcial. Presupuesto provisional en memoria 32 MiB archivo cifrado, estimado antes de solicitar fotos; límite inferior a formato 256 MiB, no garantía de RAM ni compatibilidad física, no truncar. Cuatro pruebas sintéticas (round-trip, cambio incluso in-place, foto faltante/corrupta/cancelación, tamaño declarado). Falta transporte cliente real con límites preventivos y guardia de cuenta, UI, rendimiento, restauración. Sin migración ni publicación; no activar hasta CI exacta de 050D.2a. No equivale a instantánea distribuida ni detecta ABA.


## 050D.2c — adaptador navegador y transporte acotado (borrador dependiente de 050D.2b)
Fuente de exportación lee respuestas por stream con límites y cancela ante error, valida MIME, longitud y UTF-8; adapter browser usa cookie misma procedencia, x-metele-account, no-store, no redirect y AbortSignal. La frase no forma parte de solicitudes. Tres pruebas sintéticas: archivo completo a través de API local y foto real de fixture, sesión/cuenta incorrecta, tamaños/MIME/texto inválidos. Sin almacenamiento persistente ni botón; la futura UI debe cancelar al salir/cambiar de cuenta y comprobar identidad justo antes de entregar archivo. Límite de 32 MiB sigue provisional; la lectura acumula partes hasta límite, no garantiza memoria total, cancelación depende de fetch. Pendiente validación previa 050D.2a/b, pruebas navegador real y UI. No publicar; sin migraciones.

050D.2c: CI 49694818418 falló comprobación de tipos (TS2345/TS2322, callback local Hono devuelve Response | Promise<Response>). Logs 221 pruebas internas y 8 fixtures aprobados. Correctivo: declarar async los dos adaptadores de prueba, sin alterar contrato ni código de producción. Revalidar integralmente. 050D.2b aprobada en CI 49680638268 (218+8+88=314). Se conserva la pantalla Importar de Claude: soporta respaldos Asia 2027 JSON simple/cifrado, no lectura nativa METELE01. Ampliar ruta existente /importar como Respaldos; preservar flujo legado y no habilitar restauración nativa hasta validarla.
