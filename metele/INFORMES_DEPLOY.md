# Informes de publicación de metele.

A partir del 14/12/2026, cada despliegue debe acompañarse de un aviso explícito al propietario y un informe concreto en español rioplatense: versión, cambios disponibles, lugar donde encontrarlos, pasos de prueba, resultado de validaciones y limitaciones. Diferenciar cambios visibles de mejoras internas. Solo afirmar que está publicado tras una confirmación de Cloudflare; distinguir comprobación directa en el sitio de un build exitoso. No pedir autorización para cada despliegue ordinario validado. Las migraciones y recuperaciones de datos requieren controles separados.

## Identidad visual — 3925350a
Confirmada por el propietario en la web. Logo original en ingreso y encabezado; favicon vectorial original; nombre metele. en pestaña y metadatos de instalación. PNG de instalación aún pendientes de originales.

## Próxima entrega — actualizaciones y caché
Candidato aislado: no modifica servidor, base de datos, autenticación ni lógica de Gym. Aviso de nueva versión cuando el navegador detecte un service worker en espera; terminar y guardar, cerrar todas las ventanas y volver a abrir. Si se abre sin conexión, se muestra un aviso genérico con opción de reintentar al recuperar conexión. No se conservan páginas HTML ni respuestas de API en la caché del service worker nuevo. No es un modo offline completo. La primera transición desde el worker antiguo puede requerir cerrar todas las ventanas. La versión real y el resultado de publicación se registran en continuidad después de comprobarlos.

## Entrega de sesión y privacidad
Candidato sin migraciones. Renovación de sesión válida al acercarse a su vencimiento, control de cuenta en las solicitudes privadas, aislamiento de borradores nuevos de Gym por usuario, manejo de sesión vencida, verificación más estricta de Google y controles táctiles de entrenamiento. El borrador histórico sin propietario permanece en el dispositivo sin asignarse automáticamente. No elimina registros de servidor. El guardado idempotente y las revisiones de sesiones siguen pendientes de las migraciones 0002/0003. Google real debe comprobarse en producción; las pruebas locales usan cuentas ficticias.

## Próxima entrega — Gym sin duplicados
Candidato con 0002/0003. Antes de activar el código, confirmar el respaldo Time Travel, permisos D1 y aplicación exitosa de las migraciones. Guardado reintentable con el mismo identificador, edición de historial con control de revisión, preservación del borrador ante respuesta perdida. Migraciones aditivas; la prueba gym-migration.test.ts reproduce una base previa con registros y verifica conservación y escritura por versión anterior. No restaurar D1 automáticamente ante un fallo: podría perder escrituras posteriores. Volver al Worker anterior primero y evaluar los datos. 

## Próxima entrega — borrador de Gym entre pestañas
Un único editor por cuenta y origen mediante Web Locks, con segunda pestaña en lectura y transferencia automática al cerrar el editor anterior; botón Continuar acá solo ante escritura externa. Escrituras inmediatas comprobadas, sin persistencia al montar ni desde temporizadores de pestañas bloqueadas. Inicio, guardado y descarte bajo el mismo bloqueo. Si el navegador no soporta Web Locks, no permite editar ni iniciar entrenamientos; el historial sigue disponible. Las pestañas con código anterior no cooperan con el bloqueo: se detectan escrituras externas, pero no se garantiza exclusión frente a ese código. Actualizar todas las pestañas. No requiere migraciones adicionales. Validación pendiente.

Validación 020 inicial: 137 pruebas internas aprobadas, navegador 26/40; regresión de adquisición inmediata del bloqueo. Se sustituyó por una solicitud en cola cancelable, con liberación al desmontar y sin bloqueo mientras no hay borrador. Pendiente nueva validación completa.

Entrega 020 publicada: commit 5c7dc002, Cloudflare c0c10d04, 179/179 pruebas.

## Próxima entrega — respuestas tardías de autenticación
La renovación de sesiones en /me deja de escribir cookies; solo el ingreso exitoso emite la cookie de sesión. El cierre revoca el token en D1 sin enviar una eliminación que pueda afectar un ingreso posterior. El token revocado que quede en el navegador no autentica. Ventana de renovación de 60 días, con límite absoluto de 365 días desde el ingreso, y cookie de 365 días en nuevos ingresos; las cookies existentes conservan su vencimiento anterior, por lo que podrían requerir un ingreso adicional. No migra datos ni cambia Google OAuth. Pruebas de revocación, respuestas tardías y límite absoluto. Validación pendiente.

Entrega 021 publicada: 7f411b2c, Cloudflare 452bf068, 181/181 pruebas.

## Próxima entrega — iconos de instalación (B02)
Cuatro PNG derivados del SVG original aprobado 89db0ac1b6776d244734134151215ca2e808a9d8; no son los PNG originales del propietario. Se conserva el SVG y el manifiesto, scope, start_url y rutas. Rasterización de los tres polígonos originales con antialias 4x; 192/512 transparentes, Apple 180 opaco claro, maskable 512 fondo claro y escala .85 centrada. Playwright compara píxeles con SVG, dimensiones y zona segura; no acredita instalación física iOS/Android. Sin migración. Validación pendiente.

Entrega 022 publicada: b6438e70, Cloudflare 5a256dc9, 183/183 pruebas.

## Próxima entrega — perfil personal (B02, etapa 1)
Inicio → Mi perfil permite editar nombre visible y volver al nombre importado o Google dejando vacío. Campo users.preferred_name nullable (0004 aditiva), independiente de user_settings para no bloquear importación posterior. No toca nombre Google, historial ni preferencias existentes. Pruebas de migración, aislamiento, importación posterior y recorrido de navegador. Avatar y demás preferencias siguen pendientes; no se usan imágenes originales no disponibles. Validación pendiente. Publicar solo con CI completo y circuito D1 Time Travel/migración exitoso.

Entrega 023 publicada: d6effc5b, Cloudflare b8ae52c5, 188/188 pruebas.

## Próxima entrega — meta de pasos personal (B02)
Inicio → Mi perfil → Meta de pasos. Preferencia independiente (0005 aditiva) de la meta importada, usada por Inicio y Salud mediante una única regla. Vacío vuelve a meta heredada o 8000. Enteros de 1 a 200000, sin recomendación clínica ni cambio de registros. API de nombre permanece compatible. Pruebas de migración, aislamiento, respaldo y recorrido de navegador. No se integra galería de avatares sin originales verificables. Validación pendiente.

Adición solicitada por el propietario antes del cierre de 024: logo del encabezado enlaza a Inicio desde todas las secciones autenticadas; mantiene SVG original, navegación React y área táctil accesible. Se agrega prueba de navegación y se revalida el candidato completo. No agrega otra migración ni otra entrega pendiente.

Entrega 024 publicada: fd1d6c04, Cloudflare a8f816e1, 195/195 pruebas.

## Próxima entrega — avatares, etapa 1 (B02)
Galería de 16 personajes extraídos de la maqueta aprobada por el propietario, sprite WebP 256x256 (64x64 por personaje) SHA Git 99eb12ba108ebd32d700679972d89acd9a87caf8; ID estable por celda, sin camisetas argentinas ni tamboriles. Selector en Mi perfil, iniciales neutras sin usar email, avatar pulsable junto al saludo; logo sigue llevando a Inicio. Campo nullable users.avatar_id (0006), no cambia datos existentes ni bloquea importación. API privada y guardia de cuenta. Validación de migración, aislamiento, selección y retorno a iniciales. Foto propia con recorte, variantes adicionales y mayor resolución quedan pendientes de una entrega separada; no mostrar controles inactivos. Validación pendiente.

Entrega 025 publicada: 48350c38, Cloudflare cc1fd9aa, 200/200 pruebas. El propietario observó pixelación en iPhone; se confirma insuficiencia de 64 px por celda.

## Entrega 026 — corrección visual de avatares
Recurso 896×896 WebP, 224×224 por celda, 191968 bytes, SHA-256 3a7b6cdd263919ab5e2853ab6a87c4cad5cf3a907ffb74a87d17682e861300c3; Git blob 19ab94b744f33966337e12629d4b91e2b26dc354. Recortes de la maqueta aprobada, mismo orden de 16 IDs. Ruta versionada para evitar caché anterior; se conserva v1 para clientes viejos. Prueba Playwright de resolución y uso efectivo del recurso. Sin migraciones. Foto propia y variantes adicionales no incluidas. Validación pendiente.

Entrega 026 publicada: 8a6c8b6c, Cloudflare 007a084c, 200/200 pruebas.

## Entrega 027 — foto personal
Recorte local JPEG 256×256, zoom y posición, cámara/galería según soporte del navegador, máximo 15 MiB entrada y 64 KiB recorte; no se sube original. Validación acotada de formato/dimensiones en servidor (no decodificador completo). D1 nullable avatar_photo, cambio atómico con avatar_id; reemplazo o eliminación al guardar otro avatar/iniciales. Sin URLs públicas; respuesta privada no-store, no caché PWA, guardia por cuenta. Copias históricas de D1 pueden retener datos según política de Time Travel. HEIC depende de soporte nativo. Pruebas de migración, aislamiento, rechazo y flujo de recorte. Validación pendiente; cámara real iOS/Android no probada. No incluye otras mejoras.

Entrega 027 publicada: b9a2e30b, Cloudflare 00b2fe5a, 204/204 pruebas.

## Entrega 028 — primera ampliación de variantes
16 ilustraciones nuevas (fútbol, running, musculación, tenis; pelo morocho, castaño, rubio y pelirrojo). WebP 1024×1024, 256 px por celda, 269674 bytes, Git blob 6c3ea2e09c288bcd185bbc345ac231788206223f. Selector por actividad y color, conserva los 16 originales y las fotos personales; IDs nuevos, sin migraciones. Pruebas de mapeo, selección, aislamiento y resolución efectiva. Canas, diversidad de piel, barba y otras actividades quedan pendientes. Validación pendiente.

Primera CI 028: 145/145 internas y 8/8 respaldos; lint falló con un error oculto por límite de diagnósticos. Se elimina un signo $ accidental en el rótulo y se simplifican bucles de pruebas; se amplía el límite de diagnósticos solo en la rama de validación, sin relajar reglas. Revalidación completa pendiente.

Entrega 028 publicada: 5078051a, Cloudflare 1177dd05, 209/209 pruebas, CI 49449846645.

## Entrega 029 — diversidad de personajes
16 nuevos retratos de ciclismo, básquetbol, natación y rugby, con edades, tonos de piel, cabellos y barbas distintos; no es un editor de rasgos combinables. WebP 1024×1024, 256 px por celda, 317540 bytes, blob 59dd4ff378886c84a56cd3355949b7f46a2bd46c. Total 48 ilustraciones; las 32 anteriores conservan IDs y rutas. Selector por deporte y personaje, mismas reglas de cuenta y foto personal. Sin migraciones. Pruebas de catálogo, servidor, persistencia y navegador. Validación pendiente. Tras publicación y verificación, preparar continuidad y cambio de chat; no confundir cierre de la galería con finalización del proyecto.

Entrega 029 publicada: 8df7fb62, Cloudflare a0134611, 212/212 pruebas, CI 49452090714.

## Entrega 030 — B03, validación previa de respaldos
REBUILD-007/006: fechas reales en el esquema de importación de pesajes, entrenamientos, dieta, diario y fotos; prevalidación local de registros y fotos mapeados antes de iniciar escrituras. No se modifican datos previos ni se agregan migraciones. No soluciona conflictos por fecha, formatos descartados en el mapeo ni atomicidad R2/D1 frente a fallos de red. Regresiones API y navegador; validación pendiente.

Entrega 030 publicada: 18ff86fc, Cloudflare 6583dc50, 216/216 pruebas, CI 49453760639.

## Entrega 031 — B03, integridad de fotos
REBUILD-011: validación de contenedor JPEG/PNG/WebP estático y dimensiones, Base64 y límite binario de 4 MiB, límite HTTP de 6 MiB antes de parsear JSON; prevalidación local compartida. No es decodificación completa ni garantiza eliminación de metadatos. Las imágenes animadas WebP no se admiten en este validador. Reintentos simultáneos convergen mediante índice existente y resolución de conflicto. No cambia clave histórica, bytes de fotos válidas ni filas previas; no elimina objetos huérfanos ni resuelve atomicidad R2/D1. Pruebas sintéticas y navegador; validación pendiente.

Entrega 031 publicada: d782373c, Cloudflare aeb4becf, 221/221 pruebas, CI 49454819607.

## Entrega 032 — B03, importación interrumpida
REBUILD-006/011: detecta entradas de fotos incompatibles en las tres fuentes históricas antes de descartarlas; bloquea la importación y pide conservar el original. Distingue fotos confirmadas de escrituras no confirmadas ante interrupciones; reintento del mismo respaldo completo, sin guardar la frase o el archivo en el dispositivo. El contador se reinicia en cada intento y no prueba ausencia de una escritura si se perdió la respuesta. Si se cierra la página, volver a elegir el original. No agrega transacción R2/D1 ni reporte duradero de conflictos, no cambia datos anteriores ni agrega migraciones. Pruebas de mapeo y navegador con respuesta perdida tras escritura real local. Validación pendiente.

Entrega 032 publicada: 59db9174, Cloudflare f6a21d1a, 226/226 pruebas, CI 49456545430.

## Entrega 033 — galería de avatares unificada (ajuste solicitado)
Se elimina el selector visual por deporte y pelo. Una sola grilla de 48 retratos, cuatro por fila, doce filas; originales primero y variantes a continuación. Se conservan IDs, recursos, selección, recorte personal, iniciales, colores de marca y guardado por cuenta. Sin cambios de servidor ni migraciones. Pruebas de selección directa, persistencia y ancho de 320 a 1024 px. Validación pendiente. El resumen de importación de B03 queda como siguiente entrega.

Validación inicial 033: 160 pruebas internas y respaldos aprobadas, 66/68 navegador; dos pruebas ambiguas al buscar «Musculación» entre el original y las variantes. Se corrige el selector de prueba por nombre exacto, sin reducir cobertura.

Revisión solicitada por el propietario: tres modos del mismo nivel (Personajes, Foto propia, Iniciales), vista previa ampliada, botones propios de galería y cámara sin campos de archivo nativos visibles, textos mínimos y aviso solo cuando se reemplaza una foto guardada. Se mantiene grilla única de 48 avatares, cuatro por fila, sin filtros por deporte. Navegar entre modos no guarda ni reemplaza una foto por sí solo. Guardado explícito, sin migraciones, sin cambios de paleta. Nuevas pruebas de elección de archivo real, modos, ancho y persistencia. Revalidación completa pendiente.

Entrega 033 publicada: 80787ce1, Cloudflare 6085be77, 230/230 pruebas, CI 49458346112.

## Entrega 034 — corrección prioritaria de avatar personal
Reporte de usuario en iPhone: el recorte visible era rechazado al guardar. La app ya reescala a 256×256; el cliente solo comprobaba longitud y prefijo, no la validación real del servidor. Normalización local de metadatos APP/COM incompatibles antes del primer scan y compresión adaptativa; se reutiliza validAvatarPhoto para verificar dimensiones, bytes y estructura antes de enviar. No se amplía el límite de 64 KiB ni se cambia el formato almacenado. No es decodificador completo ni eliminación garantizada de todo metadato. Error en lenguaje simple. Prueba de PNG grande sintético y simulación de metadatos de navegador; no se incorpora foto personal al repo ni se afirma haber reproducido en Safari físico. Validación pendiente. Traslado de pasos y Coach se renumeran 035/036.

Entrega 034 publicada: dee5e0e7, Cloudflare ec29b58d, 233/233 pruebas, CI 49459434528.

## Entrega 035 — meta de pasos en Salud
Traslado del único editor de pasos desde Mi perfil a Actividad en Salud, con acceso desde Inicio. Edición desplegable, guardado explícito y actualización inmediata del objetivo en la pantalla. Se conserva API anterior por compatibilidad, valor guardado, datos importados y predeterminado; sin migraciones. Salud incluye pasos manuales cuando falta un registro sincronizado para el mismo día, con la misma prioridad que Inicio; no se suman ambos y cero no se trata como ausencia. Días sin registros se excluyen del denominador de cumplimiento. Se elimina texto redundante en nombre de perfil. Coach transversal acordado: propuesta explicable, modificable, sin escrituras automáticas, integración gradual por módulo; entrega 036 será ampliación para pasos, no implementación integral. Pruebas pendientes.

Revisión 035: CI 49460251837: 154 unitarias + 8 respaldos + 71 de 72 navegador. Falló prueba desktop de vencimiento de sesión por desmontaje del formulario al llegar una lectura simultánea tras logout, no la prueba nueva de pasos. Ajuste del test: revocar sesión real justo al interceptar PUT, verificar 401 real y reingreso a misma cuenta sin pesajes. No se cambia protección ni código productivo en esta revisión. Nuevo Plan Coach/Gym documentado; usuario decide posponer Coach hasta bloque correspondiente y volver a B03 al publicar 035.

Entrega 035 publicada: 6bf243fe, Cloudflare b5238b5a, 234/234 pruebas, CI 49461249248. Refs y check Workers Builds exactos verificados al retomar.

## Entrega 036 — informe de importación por categoría
B03 / REBUILD-012. Conservación por clave, no igualdad semántica ni merge de campos. Contabilizar filas e hijos omitidos, configuración completa y bloques legacy guardados por importación. Compatibilidad de counts anteriores: campos ausentes se muestran como desconocidos, receipt repetido es resultado histórico, no una nueva importación. No se modifican escrituras, índices, esquema ni reglas de concurrencia. La prelectura de claves no bloquea otra escritura: una colisión concurrente puede abortar el batch D1; reintentar el mismo archivo, sin afirmar atomicidad con fotos R2. No se resuelve todavía identidad posicional, exportación/restore ni datos no mapeados. Pruebas sintéticas de valores por cuenta y claves, recibo antiguo, parcial, repetición y UI. CI pendiente.

Revisión 036: CI 49462429986, TypeScript y una prueba Worker fallaron por import faltante de mapFullPayload en test/api.test.ts; 154/155 Vitest y 8/8 fixtures. Se agrega el import sin modificar código productivo ni reducir cobertura. Revalidación completa pendiente.

Entrega 036 publicada: 8cf34435, Cloudflare ea3c39a3-d913-4ea1-a805-10a963099e88, 235/235 pruebas, CI 49462656509. Protocolo: aviso explícito de publicación confirmada, acceso directo a la app y checklist físico en teléfono. B09: onboarding adaptado a iPhone/Android y navegador, instrucciones opcionales de agregar a inicio; no mostrar en escritorio ni en modo instalado, sin adelantar implementación.

## Entrega 037 — totales nutricionales históricos (REBUILD-016, primera etapa)
Dieta e Inicio usan el mismo cálculo por nutriente: declaración guardada prevalece, subtotal conocido se muestra separado, cero explícito no es ausencia, cobertura parcial visible. No se suman declaración y alimentos ni se altera declaración al editar/agregar/quitar alimentos o guardar check-in. Conservación de los campos numéricos API antiguos: Dieta totals sigue siendo subtotal del desglose; Inicio kcal/protein mantiene valores numéricos compatibles (fallback cero únicamente en campo anterior). La UI usa intake con null explícito. Sin migración ni escrituras nuevas. No se declara cierre REBUILD-016: falta selección explícita/reversible de fuente y revisar consumo de datos por Coach e informes, así como cobertura por comida. Pruebas con importación sintética, dos cuentas, discrepancia, cero, null, edición/borrado y navegador. CI pendiente.

Revisión 037 por devolución del propietario: interfaz minimalista, español rioplatense natural, sin explicaciones de persistencia, cobertura o implementación en pantalla. Un solo rótulo «Del respaldo» cuando ambos valores son históricos; «Comidas cargadas» con sus cifras solo si hay alimentos; «Incompleto» cuando faltan datos. Confirmaciones breves y sin texto repetido. Criterio transversal obligatorio: explicar solo lo necesario para decidir o evitar pérdida de datos, mantener tecnicismos en documentación, revisar copy en cada entrega y en B10/B11. Se preservan los contratos, lógica y pruebas de integridad; se actualizan las comprobaciones UI al nuevo texto. Revalidación completa pendiente.

Entrega 037 publicada: cc3f239f, Cloudflare 7b1f69d9-c926-41a9-bf31-a50e5c2e4034, 238/238 pruebas, CI 49464051831. Confirmación exacta de Workers Builds; comprobación física pendiente.

## Entrega 038 — elección reversible de totales (REBUILD-016)
Preferencia nullable independiente de datos importados (0008 aditiva), nunca reescribe intake_kcal, protein_g, adherence o extra. Elige comidas solo si ambas métricas están registradas en todas las filas y no son negativas; UPDATE comprueba usuario, fecha y condiciones en una única sentencia; no crea días ni acepta una elección desde un respaldo. Tras editar/borrar, se mantiene la elección sin fallback silencioso al original. Inicio reutiliza el mismo cálculo y Dieta permite volver al respaldo incluso sin comidas. La selección no reevalúa días históricos cerrados; Coach e informes históricos quedan para sus bloques. Pruebas de migración con datos previos, escritor anterior, cuenta ajena, importación repetida, cancelación y reversión. No publicar hasta CI y verificación explícita del circuito D1 Time Travel/migración; no restaurar producción automáticamente. CI pendiente.

Revisión 038: CI 49464786733: TypeScript/lint/build, 158/158 Vitest y 8/8 respaldos aprobados; 70/74 Playwright. Cuatro fallos (dos recorridos generales por teléfono/escritorio) por claves React duplicadas al agregar key={date} a Totals, hermano de CheckinForm. Se distinguen ambas claves por componente y fecha, manteniendo reinicio de estado por día. No se modifica la lógica nutricional, migración ni pruebas. Revalidación completa obligatoria.

Entrega 038 publicada: 45d03f53, Cloudflare 8062f08d-0c07-4e86-94c7-f19eea812cf2, 240/240 pruebas, CI 49465194994. Confirmación exacta de Workers Builds, no inspección directa de D1 ni aceptación física.

## Entrega 039 — meta principal al importar (REBUILD-024)
Preparación paralela de bloques siguientes autorizada por el propietario: diseños, auditorías y prototipos aislados; incorporar cambios solo en orden y tras publicación previa confirmada. Regla de importación: conservar filas previas completas, importar metas nuevas sin bandera principal, promover únicamente candidata abierta inequívoca del respaldo si no hay principal abierta existente. Promoción condicional dentro del mismo batch D1, no prelectura de bandera; evita carreras con selección ordinaria. No cambia historial cerrado ni elige entre banderas antiguas contradictorias; Inicio y Progreso usan regla compartida única, lista invita a elegir si no hay principal y hay metas abiertas. Los flags históricos ambiguos solo se normalizan al guardar una elección explícita; no se afirma restricción única a nivel de base ni cierre de futuras exportaciones. Respaldo original en legacyBlobs conserva intención histórica. Sin migración. Prototipo SQLite aislado 8/8; pruebas API/Playwright nuevas pendientes de CI.

Entrega 039 publicada: 6285ff5d, Cloudflare dfcad780-2b7c-4a24-a673-58cdd77015c0, 243/243 pruebas, CI 49465839379. Confirmación exacta Workers Builds; comprobación física pendiente.

## Entrega 040 — cobertura de comidas históricas (REBUILD-016)
Subtotales por comida utilizan el mismo cálculo explícito que Inicio y Dieta, conservan cero real, muestran ausencia con raya e indican Incompleto por datos faltantes. Valores negativos de respaldos antiguos no se suman en el nuevo resumen ni habilitan elección de comidas; se mantienen filas crudas y se conserva contrato numérico antiguo totals. Editor de fila importada deja campos obligatorios ausentes en blanco. Sin migraciones, sin cambios de datos históricos. Precisión de proteinG declarada: mapDaily redondea a entero, queda pendiente recuperar decimales de fuentes originales de forma verificable; no se reimporta ni modifica producción automáticamente. Coach e informes siguen pendientes para sus bloques. Validación API y navegador pendiente.

Entrega 040 publicada: fd424a26, Cloudflare 044b4255-8c5a-4f51-82e1-06b9c36c750b, 246/246 pruebas, CI 49466479416. Confirmación exacta Workers Builds; comprobación física pendiente.

## Entrega 041 — precisión declarada verificable (REBUILD-016)
Conservar columnas integer históricas y contrato log crudo; recuperar en lectura de intake los escalares de la fuente legacy del mismo userId e importId, fecha y clave. Solo aceptar número no negativo finito o texto decimal explícito cuyo Math.round coincida con el valor entero almacenado; sin fuente, JSON inválido, nulo o discrepancia se conserva valor registrado. No reimportar, no UPDATE, no migración. Importaciones futuras por mapeador V10.6 conservan precisión a través del mismo respaldo adjunto, no se promete recuperación si el cliente no envió blob. Inicio y Dieta usan helper común, decimales hasta una cifra en pantalla; datos crudos e historial intactos. B04 debe reutilizar regla para contexto, B08 informes y exportación/restauración B03 deben conservar vínculo al blob. Pruebas añadidas: cuentas A/B/C, redondeo, coma, cero fraccional, valor booleano rechazado, contradicción, ausencia, JSON inválido, segunda importación, selección reversible, igualdad de registros. Rendimiento de extracción JSON en D1 remoto no medido. Validación CI pendiente.

Revalidación 041: CI 49467415101, 160/161 Vitest y 8/8 fixtures. Único fallo compara el envoltorio D1 (duración, last_row_id, tamaño global) en lugar de las filas; las filas no difieren. Se comparan todas las columnas de results en los tres snapshots. No cambia lógica productiva ni se reduce cobertura de conservación. Revalidar suite completa.

Entrega 041 publicada: 2712b91f, Cloudflare e1bce8f0-6b2c-43a6-8049-054e6d8b8f4d, 247/247 pruebas, CI 49467572198. Confirmación exacta Workers Builds; comprobación física pendiente.

## Entrega 042 — fechas y conciliación dentro de un envío Salud (REBUILD-023)
Valida fechas reales en pesajes/rango y fecha local con timestamp completo y offset en importación. Fecha sola compatible; formatos horarios sin offset no aceptados. Dedupe de instante y valor normalizado idénticos en un envío; conflicto de valor en mismo instante o mezcla fecha sola/horaria omite grupo día/métrica sin sustituir registro previo; otras métricas válidas siguen. Para no aditivas, orden cronológico real en lugar de orden del array; aditivas mantienen suma de puntos distintos (no prueba de ausencia de solapamiento de intervalos; configuración recomendada agregación diaria). Conserva ceros, rechaza sumas no finitas y >100000 pasos. Sin migraciones en esta entrega. Separar procedencia de pesajes y conciliación entre envíos en siguiente entrega: timestamp de intervalo no equivale a fecha de generación del agregado, no bloquear actualizaciones diarias legítimas por igualdad de medianoche. No inferir origen de pesajes anteriores. Estado actual sigue dando prioridad a cualquier pesaje existente. Pruebas de parser y API; CI pendiente.

Entrega 042 publicada: 3d6b33ad, Cloudflare 24bdb75e-5252-4e12-a6c2-d9d2b46f74ca, 251/251 pruebas, CI 49468201817. Confirmación exacta Workers Builds; comprobación física pendiente.

## Entrega 043 — procedencia y orden de pesajes sincronizados (REBUILD-023)
Migración 0009 añade dos campos integer anulables (sin backfill): timestamp recibido de pesaje sincronizado en health_daily y marca de procedencia de pesaje corporal. Pruebas SQLite previas 10/10 de la estrategia; prueba de migración poblada añadida. Para peso, sólo reemplazar por timestamp estrictamente mayor; empate, ausencia posterior o envío atrasado conservan Health. Timestamp es el informado por exportador, no garantía de hora real de medición. No atribuir procedencia a registros históricos ni a fecha sin hora; manual/importado/indeterminado conservado. Edición manual borra marca. Actualizar cuerpo sólo si antiguo peso y marca concuerdan con observación Health previa y sin otros campos corporales ni importId; evitar recrear pesaje borrado si Health previo existe. Una transacción D1 con escrituras corporales antes de Health, parámetros vinculados, grupos de 9 (81 binds máximo en health). No preservar hora de generación de agregados diarios: pasos/otras métricas mantienen reemplazo por envío, no inferir antigüedad a partir de medianoche; riesgo residual de agregados atrasados. Date-only inicial puede quedar conservado aunque llegue hora posterior; sin reconciliación automática de viejos registros. Antiguo Worker tolera nuevos campos, pero rollback a código viejo puede perder semántica de procedencia; no restaurar D1 ni ejecutar rollback automático. Pruebas de API, aislamiento, migración y regresión pendientes de CI. Exportación/restauración debe preservar marcas o declarar origen desconocido.

Entrega 043 publicada: 2dbb08c1, Cloudflare 676f67ef-ef7a-4180-be82-fedeefed4bf6, 254/254 pruebas, CI 49637558832. Confirmación exacta Workers Builds del pipeline; sin inspección independiente D1, comprobación física pendiente.

## Entrega 044 — integridad de fotografías en reintentos (REBUILD-006/011/012)
El recibo D1 no prueba existencia/integridad de R2. En reintento verificar propiedad, clave canónica, hash, tamaño, tipo y metadatos exactos de fila antes de tocar objeto; conflicto 409 sin mutar fila. Comprueba tamaño/tipo y compara bytes originales (hasta límite existente 4 MiB); si ausente, dañado o tipo erróneo, restaura únicamente objeto canónico del usuario, sin duplicar filas ni modificar fecha/vista. Recupera objeto compartido por distintas vistas, admite objeto de intento anterior sin fila, mantiene convergencia concurrente. No inspeccionar bucket real ni borrar huérfanos automáticamente; R2/D1 siguen sin transacción distribuida. Sin migración ni cambios UI. Reintento requiere original válido. Pruebas de archivo ausente, corrupción mismo tamaño, MIME, conservación de todas las columnas, vistas compartidas y aislamiento, conflicto de metadatos, regresión concurrencia. CI pendiente.

Entrega 044 publicada: c80a4302319ebb25ba49cde0371415e994a6e024, Cloudflare 44112bbc-1f4f-4ac7-9056-5aef357d5c42, build cfba086d-f57f-44d1-97de-45944236d194, check 152985059191 completed/success, CI 49664630962 256/256 (170+8+78). Sin inspección independiente D1/R2 ni prueba física.

## Entrega 045 — recibo durable de registros y reintento concurrente (REBUILD-006)
GET /import/:fileSha256 autenticado y acotado a cuenta, hash válido, no-store; devuelve recibo original o null, no prueba estado actual de filas ni fotos. Consultar tras preflight; mostrar informe original antes de confirmar; si lectura falla no asumir archivo nuevo. Repetir fotos con original válido; si se pierde respuesta POST de registros después de confirmar fotos, consultar recibo sin repetir escritura. D1 batch conserva atomicidad; ante error, sólo si existe recibo del mismo usuario/hash devolver conteos ganadores. Sin migración ni datos sensibles adicionales guardados en navegador. No resuelve todavía avance durable de fotos, conflicto entre respaldos diferentes, ni vinculación de hash declarado con payload canónico. Pruebas de recibo/aislamiento/401/400/no-store, concurrencia y respuesta perdida, recarga; CI pendiente. Decisión de Salud registrada en plan.

Entrega 045 publicada: 1404611e4107c1939135596aafc48613d173458b, Cloudflare 038c2879-dd25-45f5-9a0d-429a08025cf1, build 909c2f38-fa63-4dda-96b8-7fdc70a2bf8c, check 152989357409 completed/success, CI 49668604004 260/260 (172+8+80). Confirmación pipeline; sin inspección de datos reales ni prueba física.

## Entrega 046 — avance durable de fotos de respaldo (REBUILD-006/011/012)
Migración aditiva 0010: intentos por cuenta/hash y posiciones acotadas por cantidad fija, reserva identidad de metadatos y bytes antes de R2, photo_id anulable hasta confirmación, claves foráneas compuestas impiden cruce de cuentas. Repetir cada foto incluso si existe recibo, verificar/reparar bytes con 044; escritura ordinaria sin contexto no cambia. GET autenticado no-store muestra avance histórico, no garantiza integridad actual; no atribuir fotos anteriores a respaldos sin vínculo. Si se pierde respuesta de foto, volver a elegir el archivo y recuperar avance; si falla confirmación después de guardar foto, reintento idempotente. D1/R2 no tienen transacción distribuida. Sin guardar frase o archivo en almacenamiento del navegador; no backfill ni borrado de huérfanos. Hash declarado por cliente no acredita identidad criptográfica de todo el payload, pendiente para otros conflictos. Cantidad fija y slots preservan duplicados lógicos sin duplicar fotos físicas. Prototipo SQLite preliminar 14/14 (modelo de FK/slots con foto_id obligatorio); modelo final incluye reserva pendiente y requiere pruebas específicas. CI pendiente.

Revisión previa a CI: consulta de avance incluso si el mapeo actual produce cero fotos, para detectar discrepancia con intento anterior. Modelo SQL final contrastado localmente con 13/13 comprobaciones (SQLite, tablas previas mínimas pobladas, FK, reserva, UPDATE RETURNING y recuento). No equivale a pruebas D1/R2. POST de registros conserva compatibilidad con clientes anteriores: no exige recibo de fotos a nivel servidor; el cliente actual verifica cada una antes de enviarlo. Pendiente vinculación integral de manifiesto y registros.

Entrega 046 publicada: 98bdd8de85c647bf1dfb6149c24a677cf117b912, Cloudflare 02927e53-3bf1-4046-af01-4606030dbd09, build 4a5eb7ab-3f4e-4d33-b1a3-44180036bf33, check 152993909787 completed/success, CI 49670164835 264/264 (174+8+82). Pipeline incluye migración 0010; no inspección independiente D1/R2 ni prueba física.

## Entrega 047 — comparación de registros conservados (REBUILD-006/007/016)
Clasificar coincidencias de clave según campos mapeados y colecciones de hijos, no igualdad de respaldo bruto ni identidad histórica. Lecturas acotadas al usuario y claves, hijos por sesión/fecha/rutina, conservar orden explícito mediante multiconjunto de filas proyectadas; JSON de objetos independiente del orden de propiedades, arrays internos conservan orden; nulo distinto de cero, campo ausente o no comparable queda sin verificar. Recibo guarda contadores por categoría, histórico sin comparación sigue legible; no alterar filas, claves ni blobs, ni cambiar prioridad de existentes. Comparación es de valores leídos antes del batch, no snapshot transaccional de estado actual; no garantiza campos legacy omitidos, precisión original ni procedencia nueva. No resuelve colisiones de claves posicionales ni concurrencia entre respaldos diferentes, ni hash declarado frente a payload. Pruebas puras y ampliación de prueba API de 13 tablas. Sin migraciones. CI pendiente.

Entrega 047: CI 49671275019, 269/269 (177+8+84), promoción a9e0aa6bb69534878c5a94553763180d2e41a9fb confirmada; Cloudflare aún sin check ni status registrado. No declarar publicada hasta confirmación exacta.

## Entrega 048 — claves duplicadas y concurrencia entre respaldos
Preflight compartido cliente/servidor rechaza claves repetidas en diez colecciones con restricción única D1 antes de subir fotos o escribir registros; mensaje sin valor privado. No elimina duplicados silenciosamente ni altera claves históricas. Tras batch fallido, consultar recibo exacto primero; si no existe y aparece una clave prevista para inserción en esta cuenta (incluida configuración), recalcular todo y reintentar una sola vez. No convertir fallos arbitrarios en éxito, ni usar ON CONFLICT DO NOTHING para ocultar filas parciales. Atomicidad D1, no distribuida con R2. Comparación de valores sigue siendo observación previa al batch. No resuelve diferencias posicionales entre archivos ni colisiones de hash declarado; pendiente manifiesto integral. Pruebas API de claves repetidas y concurrencia de archivos distintos, navegador antes de subida. Sin migración. Candidato aislado; no promover mientras 047 no tenga confirmación de Cloudflare. CI pendiente.

Entrega 048: CI 49672466832 completed/success (179+8+86 = 273/273), promoción 5493ca9e438005dbb168223552c526019c777010 confirmada. Cloudflare todavía no confirmado al iniciar 049.

## Entrega 049 — fase A, identidad de contenido mapeado
Helper compartido de manifiesto versionado: hash de solicitud validada sin fileSha256 declarado, orden canónico de propiedades, arrays conservan orden y multiplicidad, blobs verbatim; identidad de cada foto compatible exactamente con 046, bytes/MIME/metadatos; huella final une registros y secuencia de slots. Reusar helper en Worker sin cambiar protocolo. Pruebas unitarias nuevas. Fase A no es implementación integral: no registrar manifiestos nuevos en D1 ni cambiar interfaz/recibos hasta fase B; no promover separadamente. Pendiente vincular manifiesto por cuenta/hash mediante reserva atómica, verificar slots y registros antes de confirmar, impedir bypass por clientes viejos una vez vinculados, preservar recibos antiguos sin adjudicarles evidencia retrospectiva, distinguir 409 de pérdida de respuesta. No prueba autenticidad ni identidad del archivo cifrado original. CI pendiente.

Entrega 047 publicada: a9e0aa6bb69534878c5a94553763180d2e41a9fb, check 153000049239 success, build 4cf9dc52-499f-448d-9a66-4eb6b1dd1f4f, versión 08ad376e-3f26-4af3-849d-fbae45d31d8c.
Entrega 048 publicada: 5493ca9e438005dbb168223552c526019c777010, check 153001955200 success, build 6123a398-4252-46ce-84a8-03aa72ef0eed, versión 2a1bb77d-218a-4c16-8527-6678c2c68b4f. Sin migración nueva ni inspección independiente de datos reales.

049A CI 49673216198: baseline 153002595314 falló TS2345 en import-manifest.ts:17, Uint8Array<ArrayBufferLike> no asignable a BufferSource. Corrección en firma decodePhoto: Uint8Array<ArrayBuffer>, que refleja la asignación real de Uint8Array.from, sin cast, copia adicional, cambios de bytes ni desactivar comprobaciones. Revalidar CI completo. No publicar 049A por separado.
