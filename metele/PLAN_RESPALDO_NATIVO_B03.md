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


## 050D.3a — pantalla Respaldos (borrador dependiente de 050D.2c)
Conserva ruta /importar, formulario y lógica legada de Claude; renombra enlace del encabezado a Respaldos, agrega tarjeta de exportación con frase nueva y repetición, preparación explícita, cancelación y descarga separada .metele. No se presenta restauración nativa como disponible. No guarda frase ni Blob en almacenamiento persistente; limpia formulario tras iniciar, invalida operación ante cambio de cuenta o desmontaje, revalida /me antes de descarga; revoca URL temporal. No afirmar descarga guardada, solo iniciada. Una prueba E2E nueva por proyecto (móvil/escritorio Chrome) y actualización de selectores de navegación existentes; no prueba Safari/iPhone físico. Pendientes pruebas de cancelación/cambio cuenta en UI, rendimiento y compatibilidad de descarga, integración de lectura/restauración nativa. No activar hasta CI exacta de 050D.2c. Sin publicación ni migración.


## 050D.3b — revisión local del respaldo recién descargado (borrador)
Reutiliza formulario de Claude: reconoce METELE01 por cabecera o extensión .metele (no degrada archivo nativo inválido a importador legado), abre con frase local y muestra únicamente recuentos tras verificar archivo completo. No envía datos, no retiene registros ni fotos en estado UI, no habilita escritura ni restauración. Límite provisional 32 MiB. Extiende E2E de descarga para reabrir bytes exactos, probar frase errónea, comprobar ausencia de escritura y de botón de confirmación; actualiza selectores del campo, mantiene lógica legada. Pendiente pruebas, semántica de destino/remapeo, conservación de archivo histórico y restauración. No activar hasta validar 050D.3a; no publicar. 050D.2c corregida aprobada CI 49695038902 (221+8+88=317).


## 051A.1 — plan lógico de restauración (borrador interno)
Separar 14 tablas de datos activos con ID (settings por separado), 2 de procedencia y 6 históricas inertes, perfil parcial. Generar nuevos IDs de destino por fila, sin reutilizar los de origen, conservar valores escalares y JSON exactos, remapear enlaces de sesión/serie, rutina/ejercicio y procedencia. Fotos conservan multiplicidad y mapa lógico para bytes. No crea cuentas, no escribe D1/R2, no reactiva coach, recibos ni progreso de importación. La procedencia es aún simbólica: la FK actual exige imports, diseñar almacenamiento inerte y vínculo sin simular recibos; histórico debe conservar relaciones originales como evidencia y no operaciones. Falta validación de dominio, colisiones destino, reintentos, transacción, archivado y compatibilidad de esquema. Cuatro pruebas sintéticas. No habilitar hasta CI 050D.3b exacta; no publicar.


## 051A.2 — comprobación de valores y claves antes de restaurar (borrador)
Validador interno explícito basado en schema.ts de 18 proyecciones activas/perfil/procedencia: tipos SQLite, null requerido, enteros seguros, enum, JSON sintácticamente válido sin reescribir, hashes y tamaño de fotos. Comprueba unicidad natural compatible con SQLite NULL y upload_key reconstruida. Cuatro pruebas sintéticas de precisión y null, valores erróneos, claves duplicadas y fotografías. Aún no conectado al plan 051A.1 (fixtures estructurales no son datos de dominio); integrar antes de persistir, auditar semántica de fechas, JSON interno, avatar, referencias opacas y valores permitidos, no afirmar validez clínica. Archivo histórico separado sin reactivar operaciones. No escribe datos, no migración ni publicación. Activar solo tras CI 051A.1. 050D.3b aprobada CI 49697501138 (221+8+90=319).

051A.2: CI 49699773655 no aprobada globalmente: lint useIterableCallbackReturn en test/native-backup-restore-values.test.ts:66. Logs 229 pruebas internas, 8 fixtures y 90 navegador aprobados (327); typecheck aprobado. Correctivo usa for...of con asignación explícita y template literal equivalente del mensaje, sin desactivar lint ni cambiar criterios de validación. Revalidar suite exacta antes de 051A.3. Sin publicación.


## 051A.3 — verificación conservadora de cuenta de destino (borrador)
Preflight interno de solo lectura: una consulta comprueba existencia de usuario, ausencia de preferencias explícitas y de filas propias en las 23 proyecciones no users, además de health_tokens; sesiones/identidad Google no cuentan como datos. No devuelve contenido ni credenciales. Cuatro pruebas locales D1 (cuenta nueva, inexistente, aislamiento A/B, configuración y perfil, historial y conexión salud). Una cuenta con historial aunque no tenga registros visibles se considera no vacía para esta primera modalidad; no borrar nada para hacerla elegible. Predicado reutilizable con parámetro ?1 para futura guardia transaccional: lectura sola no protege concurrencia y no autoriza escrituras. Falta integrar validación de valores, archivo histórico y procedencia, guardia atómica, fotos y persistencia. 051A.1 aprobada CI 49698871802 (225+8+90=323). No activar hasta CI 051A.2; no publicar.


## 051A.4 — guardia transaccional de cuenta vacía (borrador)
Reutiliza predicado de 051A.3 en INSERT de evento audit_log backup.native.restore con CASE: si la cuenta no está vacía, viola NOT NULL de action y aborta batch D1; evento solo se confirma si todas las escrituras posteriores del mismo batch confirman. Debe ejecutarse primero, no como reserva independiente. Tres pruebas locales: éxito, cambio entre preflight y escritura, rollback ante fallo posterior. No expone ruta ni restaura aún datos de respaldo; prueba con mediciones sintéticas. No sustituye recibos idempotentes, no protege R2 ni cuenta poblada, requiere integración y límites de batch. Sin migración ni publicación. Candidato posterior a 051A.3; no activar hasta CI exacta de 051A.3.


## 051A.5 — cobertura de futuros cambios de datos (borrador)
Decisión de continuidad: cada bloque que añada tablas, campos o datos persistentes debe actualizar exportación, recuperación, seguridad, límites y prueba de ida/vuelta; la aceptación del bloque incluye esa comprobación. Dos pruebas inspeccionan la base local migrada (sqlite_master y PRAGMA table_info), exigen clasificación explícita de todas las tablas y columnas, con exclusiones de identidad/credenciales y campos derivados, y preservan versión v1. No ampliar silenciosamente exclusiones para aprobar. Un cambio incompatible requiere versión nueva y lector/transformador compatible con versiones anteriores; conservar fixtures históricos y comprobar que los valores se recuperan sin pérdida. Nuevas columnas compatibles también necesitan política de valores ausentes y pruebas; no basta con cambiar el inventario. El test detecta cambios de esquema, no cambios semánticos, datos externos ni garantiza compatibilidad futura por sí solo. 051A.2 correctivo validado CI 49700280511 (229+8+90=327). Candidato posterior a 051A.4, no activar hasta validar predecesores; sin publicación ni migración.


## 051B.1 — primera escritura relacional en cuenta ficticia vacía (borrador interno)
Conecta validación de valores, plan de remapeo y guardia atómica. Un único batch D1 inserta perfil parcial, configuración y 13 tablas relacionales, padres antes de hijos, con cuenta destino suministrada por llamador autenticado. No OR IGNORE ni sobreescritura, no adoptar IDs de origen. Rechaza explícitamente cualquier foto, procedencia o historial hasta implementar su persistencia, y más de 200 filas en esta etapa (límite provisional no garantía de límites D1); no omite datos silenciosamente. Cuatro pruebas locales con dos cuentas, valores y vínculos exactos, origen intacto, destino poblado e inválidos, historial rechazado. No endpoint, no recuperación pública ni migración. Pendientes validación semántica profunda, archivos históricos, fotos, recibos idempotentes, límites, integración cliente, cuenta poblada y compatibilidad futura. Activar solo tras CI de 051A.5 y predecesores. No publicar.


## 051B.2 — preparación de fotos bajo cuenta destino (borrador interno)
Reutiliza validación binaria de contenedor ya existente de subidas, verifica tamaño y SHA-256, deriva ruta R2 únicamente de cuenta destino/hash/MIME. Escritura condicional si falta objeto (etagDoesNotMatch *), lectura de confirmación exacta y rechazo ante conflicto, nunca sobrescribir o borrar objeto existente. Tres pruebas D1/R2: separación A/B, reintento, bytes exactos, contenedor/digest/tamaño inválidos, objeto conflictivo intacto. No crea fila visible, no integra todavía batch relacional ni expone endpoint. Debe llamarse únicamente tras autorización y validación íntegra del archivo; R2 separado de D1, puede quedar objeto huérfano si falla batch; no eliminar a ciegas porque puede existir subida concurrente. Pendiente política de staging/reconciliación, límites, idempotencia, historial y cliente. No activar hasta CI 051B.1 y predecesores. Sin despliegue.


## 051B.3 — integración relacional y fotográfica en destino vacío (borrador)
Extiende escritor interno 051B.1 para aceptar bytes indexados por ID original, comprobar cantidad exacta, tamaño, hash y contenedor de todas las imágenes antes de escribir R2. Captura copia local de valores y bytes; límite provisional de 200 filas incluyendo fotos y 32 MiB de fotos, no garantiza memoria/CPU. Preflight antes de staging y guardia atómica al iniciar batch D1. Deriva claves de destino y guarda filas de foto en mismo batch que registros/configuración; mantiene multiplicidad por vista. No sobrescribe objetos; si falla batch pueden quedar objetos sin fila, no visibles ni eliminar a ciegas. Tres pruebas locales de exactitud y aislamiento A/B, foto corrupta/faltante y destino poblado. Sigue rechazando historial/procedencia, sin ruta pública, recibo, reintentos ni publicación. Candidato dependiente de 051B.2: validar predecesores antes de activar. No afirmar transacción D1/R2.


## 051B.4 — procedencia histórica separada de operaciones activas (borrador interno)
Revisión legacy-map: stripPhotos conserva legacy completo menos fotos conocidas, además preferences/gymPlanned/gymRest/presentation844/coach844 y extras arbitrarios; no garantiza ausencia de credenciales incrustadas, clasificación seguridad pendiente, no promover. Para FK import_id se diseña ancla nueva de procedencia, format metele-native-provenance-v1, digest separado por ID nuevo, counts vacío, manifest null; original de imports y seis tablas históricas quedan como evidencia inerte con posición y mapa de identidades originales/destino. No reactivar recibos ni propuestas. Tres pruebas de preparación y vínculo, valores históricos intactos y manipulación de procedencia rechazada. No persiste: falta almacenamiento versionado y reexportación sin recursión, exclusión explícita de anclas en TODAS las consultas de recibos, colisiones, validación de referencias y seguridad de blobs, límites. No modificar esquema ni rutas todavía. Candidato dependiente 051B.3, no activar hasta CI de predecesores. Sin publicación.


## 051B.5 — revisión conservadora de datos opacos (borrador)
V10.6 migration88.mjs:13-23 y store84.mjs clonePayload rechazaban claves token/secret/password/api.key/authorization/vapid/credential y prototipos; backup844.mjs:8-19 guarda coach844 como JSON anidado serializado. Importador actual admite blobs arbitrarios (import-schema.ts). Implementa comprobación interna de JSON opaco legacy_blobs, extra, checkin, prefs, saved_foods.data, imports.counts; inspección acotada profundidad 24/300k nodos, claves sospechosas, valores explícitos Bearer/private key/sk-, JSON de coach conocido; no modifica ni omite valores, error genérico sin revelar contenido. Cuatro pruebas sintéticas. No es detector exhaustivo de secretos en texto libre ni formatos opacos desconocidos; posibles falsos positivos, revisar antes de conectar a exportación y restauración, sin perder datos originales. No afirma seguridad completa; falta integración en ambas rutas y política de recuperación ante bloqueo. Candidato dependiente 051B.4; no activar antes de validar predecesores. Sin publicación.


## 051B.6 — separación de procedencia y recibos activos (borrador)
Auditoría de data.ts, import-manifest.ts, index.ts, import-photo-progress.ts y migración 0011: dos lecturas de imports interpretan recibos. Restringidas al formato legacy admitido por fullImportRequest; anclas de procedencia usan clave native:<digest> fuera del espacio de 64 hex de la API, no colisionan con recibos legítimos ni requieren cambios en triggers 0011. Validador admite esta clave exclusivamente para ancla con manifest null y counts vacío. Un ancla malformada con hash activo no produce recibo ni éxito de reserva (guardia existente falla). Dos pruebas de aislamiento y compatibilidad legacy; no habilita persistencia de historial, falta almacenamiento/reexportación y verificación de datos opacos. Candidato posterior a 051B.5, pendiente de todas las pruebas previas. No publicar.


## 051B.7 — persistencia inicial del historial inerte (borrador)
Conserva evidencia y mapas como registros planos versionados en legacy_blobs bajo ancla exclusiva de procedencia. Copia archivos históricos previos verbatim, nunca los anida ni activa. Valida datos opacos, guarda anclas y blobs en el mismo batch D1 que registros activos, límite provisional 200 filas incluyendo archivo y 1 MiB por evidencia. Pruebas de dos restauraciones sucesivas, evidencia original y rechazo de credenciales. Pendiente validar toda la cadena 051B.4–7, resolución de vínculos históricos, límites realistas, protección de reintentos, integración y cuenta poblada. Sin migración o despliegue.


## 051B.8 — agrupación de inserciones y límites explícitos (borrador)
Agrupa filas de misma tabla con máximo 100 parámetros por sentencia, conserva orden padres/hijos y un único batch guardado. Eleva límite provisional de 200 a 2000 filas totales incluyendo archivo; limita 600 sentencias, 8 MiB de JSON lógico y 64 fotos (además de límite de bytes previo). Presupuesto de sentencias antes de staging R2. No son límites certificados de Cloudflare ni garantías de memoria/dispositivos; se requiere prueba realista y revisar crecimiento del historial. Dos pruebas: 250 mediciones con relaciones intactas, rechazo anticipado 2001 filas. Candidato posterior 051B.7, sin publicar ni activar hasta CI de predecesores.


## 051B.9 — revisión de datos opacos también al crear y abrir una copia (borrador)
Integra comprobación de datos opacos del 051B.5 en endpoint de snapshot antes de devolver contenido, exportador local y lector de revisión del archivo; mensaje seguro y código backup_data_review con respuesta 409, sin detalles sensibles ni modificar datos originales. Nueva prueba de transporte con dos cuentas, rechazo de campo de credencial y datos intactos. No es detección exhaustiva de secretos; revisión de falsos positivos y archivos históricos anidados pendiente. No activar hasta validar candidatos 051B.5–8. No publicación.


## 052A.1 — comparación previa a recuperación en cuenta existente
Base 051B.9 validada 359/359 (261+8+90, ejecución 49707970750). Nuevo comparador de solo lectura clasifica por identificadores exactos y claves únicas reales; si identificador y clave apuntan a filas distintas, conflicto. Conserva multiplicidad de series, ejercicios de rutina y alimentos agrupados; valores JSON sin normalización, marcas temporales exactas, procedencia separada. Sin clave natural y destino poblado: revisión, no asumir duplicado ni añadir. Fotos coincidentes requieren comprobar bytes actuales; metadatos no bastan. Perfil/configuración no se sobrescriben. Cuatro pruebas. No persiste ni autoriza merge; falta guardia atómica contra cambios, historial, verificación de fotos, recuperación explícita y UI. Sin despliegue.


## 052A.2 — guardia de estado revisado para recuperación no destructiva
052A.1 aprobó 363/363 (265+8+90; ejecución 49708636785). Nueva guardia compara en el mismo batch las 24 proyecciones ordenadas de la cuenta destino, cardinalidad y valores exactos (incluye duplicados históricos). Si difiere, viola NOT NULL y revierte todo el batch; no confirma sola. Límite provisional 1 MiB por proyección y 8 MiB total; no compara credenciales, contenido R2 ni columnas excluidas; identidad y bytes se verifican aparte. Cuatro pruebas: cambios de otra cuenta, edición después de revisión, multiplicidad histórica, rollback. Aún no es endpoint ni escritor de merge. Pendiente CI exacta, límites de D1 real y costo de consulta. Sin despliegue.


## 052A.2a — corrección de profundidad de consulta D1
052A.2 falló en ejecución 49709620856: 2 pruebas de aceptación rechazadas por límite de profundidad 100 de expresiones SQL (267/269 internas; 8/8 auxiliares; 90/90 navegador). Las pruebas negativas genéricas podían pasar por error de consulta, no por la guardia. Corrección: árbol AND balanceado en las comparaciones por columna y por tabla, misma única guardia y mismo batch, sin reducir cobertura; pruebas negativas ahora exigen NOT NULL audit_log.action para cambio de estado y UNIQUE body_measurements para rollback tardío. Selección 052A.3 (493274d) queda sin activar hasta validar esta corrección; se deberá reaplicar sobre la base corregida. Sin despliegue.


## 052A.3 — selección explícita de grupos nuevos sobre base corregida
052A.2a aprobó 367/367 (269+8+90, ejecución 49710228033). Se reaplican los dos archivos de selección del borrador 493274d sin modificar la guardia corregida. Plan interno sin escrituras: selección explícita de grupos nuevos, inclusión de hijos de sesiones/rutinas/días, procedencia indispensable y reporte separado del historial pendiente. Rechaza coincidencias, conflictos, ambiguos, selecciones repetidas y una segunda meta primaria. Cuatro pruebas pendientes de validación; falta escritor y confirmación final. Sin despliegue.


## 052A.4 — escritor interno de grupos seleccionados
052A.3 aprobó 371/371 (273+8+90; ejecución 49710725594). Reutiliza el escritor existente con dos modos privados; recuperación inicial conserva su guardia, selección calcula de nuevo el plan, copia estado revisado, verifica proyección actual y usa guardia 052A.2a en el mismo batch. Perfil solo se actualiza si fue seleccionado y estaba vacío. Fotos de selección verificadas por ID y bytes; sin sobrescrituras. Devuelve grupos retenidos e historial pendiente separado, no afirma recuperar evidencia ajena a selección. Tres pruebas nuevas: registros y series con conflicto conservado, rechazo de conflicto, una foto seleccionada; prueba de reintento obsoleto incluido. Pendiente CI, recibo idempotente, archivo histórico completo y confirmación pública vinculada a cuenta/archivo/estado; no endpoint ni despliegue. R2 puede conservar objetos sin filas si falla la transacción.


## 052A.5 — confirmación idempotente interna de recuperación
052A.4 aprobó 374/374 (276+8+90; ejecución 49713290606). Identificador UUIDv4 opcional de intento, hash SHA-256 de modo y proyecciones exactas de archivo; en selección incluye estado revisado y grupos ordenados. Guarda confirmación mínima en audit_log.detail bajo acción reservada backup.native.receipt, en el mismo batch de registros; guardia de no existencia, consulta por cuenta/intento/hash y reconsulta tras error. Un intento igual devuelve confirmación histórica sin volver a escribir; reutilización con solicitud distinta rechaza. Detalle de auditoría no exportado; acciones históricas no reactivadas. No es prueba de existencia actual de registros/fotos. Tres pruebas de reintentos, aislamiento, cambio de solicitud y fallo sin confirmación. Pendiente CI, prueba explícita de concurrencia/rollback del recibo, retención de auditoría (si se incorpora purga debe migrar recibos a almacenamiento duradero), cobertura de archivo completo y vinculación a interfaz/endpoint. Sin migración ni despliegue.


## 052A.5a — corrección del control de tipos de confirmaciones
Ejecución 49713809058: 279/279 pruebas internas y 8/8 auxiliares aprobadas; lint falló por variable implícitamente any (native-backup-receipt.ts:29). Se reemplaza por unknown y comprobación explícita de objeto no nulo/no array y tipos de campos antes de acceder al resultado. Sin modificar la semántica de confirmación, el alcance de cuenta ni las escrituras. Navegación del candidato anterior aún en curso al revisar. Candidato corregido pendiente de validación completa. Sin despliegue.


## 052A.6 — archivo histórico explícito en recuperación selectiva
052A.5a aprobó 377/377 (279+8+90, ejecución 49714028258). Se integra el código del borrador 219d8b8: opción separada de archivar historial (false por defecto), incluso sin elegir registros activos; preserva originales como evidencia inerte y referencias históricas sin reactivar operaciones. La selección y consentimiento quedan ligados a la confirmación idempotente. Dos pruebas nuevas. Pendiente validar este candidato, evitar duplicación histórica entre distintos intentos y conectar la interfaz/servidor. Sin despliegue.


## 052A.6a — corrección del tipo de referencia histórica en prueba
Ejecución 49714550026: 281/281 pruebas internas y 8/8 auxiliares aprobadas; Typecheck falló TS2345 en fixture histórico por referencia con tipo que admite undefined. Se explicita el identificador textual de sesión existente en la prueba. No cambia el escritor ni la política de recuperación. Candidato corregido pendiente de validación; navegador del candidato previo aún en curso al revisar. Sin despliegue.


## 052A.7 — evitar repetir una colección histórica exacta (borrador)
Marca determinista SHA-256 de ocho proyecciones históricas, columnas canónicas, orden y multiplicidad, bajo ancla inerte native: del archivo completo. Se aplica a recuperación inicial y al consentimiento explícito de historial. Si la cuenta revisada ya posee el marcador, se bloquea la operación antes de staging y se informa que puede recuperar registros nuevos sin volver a archivar. La guardia y unicidad de imports impiden duplicación concurrente. Reintento del mismo intento mantiene su confirmación histórica. Dos pruebas nuevas: duplicados legítimos dentro del historial, operación distinta, selección sin historial, recuperación inicial y aislamiento entre cuentas. No deduplica colecciones parcialmente solapadas, archivos regenerados con identidades diferentes, ni marcadores previos no creados por esta versión; no certifica autenticidad de evidencia. Pendiente CI 052A.6a y 052A.7. Sin despliegue.


## 052A.8 — detectar solapamiento histórico ambiguo (borrador)
Al solicitar archivo completo en cuenta existente, después de la comprobación de colección exacta, busca coincidencias de contenido de evidencia histórica original (columnas exactas, sin inferir identidad por posición) y blobs clave/valor bajo anclas nativas de destino. Ante coincidencia parcial bloquea archivo completo y conserva la copia original; no elimina eventos ambiguos ni afirma identidad. Permite recuperación activa sin historial y conserva pendientes. Dos pruebas: colección ampliada parcialmente coincidente sin cambios, colección disjunta. No resuelve aún revisión granular ni todas las coincidencias entre generaciones; evidencia de archivo es no confiable y coincidencia solo indica revisión. Pendiente validar 052A.7 y luego este candidato. Sin despliegue.


## 052B.1 — comparación de respaldo con cuenta desde la interfaz
052A.8 aprobó 383/383 (285+8+90, ejecución 49716277155). Se integra el borrador ec625395: revisión local sin red, comparación explícita con GET autenticado de cuenta; los datos del archivo y la frase no se envían. Cuatro categorías de grupos; cierre e invalidación descartan estado. Amplía la prueba de navegación del respaldo real para comprobar botón, categorías, única consulta adicional, cero escrituras y cierre. Aún no permite aplicar datos; pendiente validación y posterior transporte de confirmación y fotografías. Sin despliegue.


## 052B.1a — identidad de Metele y compatibilidad transparente
052B.1 validó 383/383 (285+8+90; ejecución 49716883804). Decisión explícita del usuario: ningún texto visible debe mencionar Asia 2027; Metele es una marca independiente. Se neutralizan textos de Inicio, Gym, Historial, Respaldos y errores de apertura; apartado único «Recuperar datos», detección automática .json/.metele, mecanismos internos separados, preservar importador anterior y sus identificadores/formato. Prueba de marca ampliada a secciones autenticadas y título actualizado en prueba de importación. Comentarios técnicos y claves de compatibilidad no se cambian. Borrador selección 052B.2 ce82c946 pendiente de reaplicar sobre esta base tras validación. No despliegue.


## 052B.1b — corregir prueba de navegación tras cambio de marca
052B.1a: ejecución 49717689290, 293/293 internas y 88/90 navegador; dos fallos del mismo escenario por selector de enlace obsoleto «importá tu respaldo». Se ajusta a «recuperá tus datos» sin alterar funcionalidad ni relajar pruebas. Borrador 052B.2 f2c04cf0 pendiente de reaplicar tras validación de esta corrección. Sin despliegue.


## 052B.2 — selección visual por categorías
052B.1b validado 383/383 (285+8+90, ejecución 49737431702). Integra el borrador f2c04cf0 sobre la base corregida: selección explícita por categoría, resumen recalculado, historial separado, comprobación con cuenta poblada y respaldo cifrado sintético (un pesaje conflictivo y uno nuevo), sin escrituras. No habilita aplicación definitiva. Pendiente validación y transporte/confirmación segura; sin despliegue.


## 052B.3 — transferencia binaria y conexión autenticada (borrador)
METREST1, proyecciones origen/revisión, selección y operación UUID, fotos elegidas verificadas por longitud/contenedor/SHA-256. Límite provisional 16 MiB total, 8 MiB cabecera, 64 fotos; cuerpo leído con límite antes de materializar; no frase ni destino en envoltorio. Ruta POST exige sesión, mismo origen y cabecera cuenta; escritor comprueba estado y guarda selección en lote, recibo idempotente. Cuatro pruebas de códec, recuperación y reintento, cabecera/estado obsoletos. Solo candidato de validación: falta conectar UI, ensayos de límite/memoria, cancelación y casos de recepción incierta. No despliegue. La capacidad de recuperación puede ser menor que la de exportación hasta verificar límites.


## 052B.4 — preparación de confirmación y reapertura local (borrador)
Adaptador cliente prepara solicitud binaria y exige respuesta con cantidades/grupos/perfil coherentes; conserva intento exacto solo en memoria para reintento manual. Reabre copia cifrada tras selección, verifica EOF y proyección idéntica, retiene únicamente fotos elegidas, no persiste frase ni fotos. Aún no conectado a botones ni ejecutado; falta gestión de respuesta incierta, límites y pruebas E2E. Depende de 052B.3 sin validar. Sin despliegue.


## 052B.5 — confirmación desde Respaldos (borrador dependiente de 052B.3)
Conecta selección y reapertura del archivo cifrado original (frase nuevamente, no persistida), preparación y POST explícito. Valida confirmación de cantidad/perfil e historial exactos. Bloquea cambio de selección y sustitución del archivo durante envío o respuesta incierta; reintento manual usa mismo Blob/UUID; cierre explícito tras incertidumbre advierte revisar cuenta. Prueba navegador amplía caso poblado con pérdida de respuesta posterior a commit y reintento, verifica pesaje previo intacto y nuevo único. No validado; falta probar fotos desde UI, límites, accesibilidad, errores y cierre/cambio cuenta; no desplegar. La cancelación de una solicitud no prueba que no se haya guardado.


## 052B.6 — prueba integral de recuperación fotográfica (borrador)
Añade navegación con copia sintética cifrada que contiene foto PNG y pesaje: seleccionar solo fotos, frase incorrecta no genera POST, frase correcta envía una sola foto y no incluye frase en cuerpo, verificación de selección decodificada, identidad nueva, SHA-256 y lectura binaria de foto final, pesajes intactos. Pendiente validación sobre 052B.5; no implica prueba en equipo físico. Sin despliegue.

## 052B.7 — recuperación con comparación desactualizada (borrador)
Nueva prueba E2E: comparación y selección de un pesaje nuevo, modificación real de la misma cuenta desde otra pestaña mediante el importador existente, confirmación posterior del archivo original. Exige HTTP 409 de la comprobación de estado, ausencia de éxito, proyección completa idéntica a la existente después de la edición, y cierre explícito de la recuperación. No simula el rechazo del servidor. Mantiene el comportamiento conservador ante una respuesta no confirmada; falta distinguir rechazos definitivos de respuestas inciertas con un contrato seguro y probar la carrera dentro del batch en navegación. No sustituye las pruebas internas de la guardia atómica. Borrador dependiente de 052B.6, sin activar ni publicar.

## 052B.8 — rechazo de comparación obsoleta frente a respuesta incierta (borrador)
Distingue únicamente el rechazo de preflight antes de staging R2 y batch D1 con código restore_review_stale. Si es el primer envío, desbloquea la copia original, descarta comparación y selección obsoletas, y exige volver a comparar. Si ya hubo un envío incierto, conserva el mismo intento y UUID aunque un reintento devuelva ese código; no interpreta 409 genérico, error de batch ni fallo de conexión como ausencia de commit. Refuerza la prueba API y dos escenarios de navegador existentes: edición real en otra pestaña y respuesta perdida tras commit seguida de rechazo simulado y reintento exitoso. No se afirma ausencia de escrituras para otros errores ni se modifica la idempotencia. Pendiente CI 052B.7 y luego 052B.8, sin despliegue.
