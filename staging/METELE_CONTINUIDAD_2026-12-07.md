# Metele V12.0 — continuidad consolidada · 7/12/2026 (Uruguay)

Este documento actualiza el estado y las decisiones de [maestro del 3/12](https://github.com/CabreraFelipe/asia-2027/blob/3c5d074d44cc5b2308a4cf166ec6400df72e81e7/staging/METELE_MAESTRO_CONTINUIDAD_CONSOLIDACION_CODEX_2026-12-03.md) y [checkpoint del 4/12](METELE_CHECKPOINT_CI_VERDE_PILOTO_2026-12-04.md). Leer AGENTS.md. No volver a aplicar cambios ya incorporados. El propietario desea acciones concretas, preservar V10.6, publicar un piloto navegable cuanto antes, no solicitar más Codex, y avisar al aproximarse un cambio de chat. Las aprobaciones de nuevas mejoras no levantan restricciones ni autorizan publicación.

## Referencias exactas
- Candidato estable congelado draft/metele-cardio-order eb37f260281eee245d964b5347f332298ef62921; árbol 503bc810dbab034e4ee51efec3fae5d76f81ca40; [CI 47255629652](https://github.com/CabreraFelipe/asia-2027/actions/runs/47255629652) completada SUCCESS, ambos jobs, paquete y Chromium normal/lento; 110 originales y 244 recursos verificados en logs. No artefacto descargable ni huella exacta del entry.js verificada. Esta CI NO corresponde al nuevo candidato.
- Rama de mejoras draft/metele-import-calendar-polish-v12 81267dd72d9285d8ee310ecb45083ed1f11e1e5b; 18 commits por delante, 0 por detrás, 19 blobs modificados (8 src y 11 tests/adaptación), 1328 archivos en ambas referencias, 1309 idénticos, 0 altas/bajas. Todo delta dentro de staging/source/V11.42-INTEGRACION. Sin cambios SQL/workflows/originales. No ejecución CI para este SHA; no promoción. Verificar nuevamente las cabezas y evidencia remota antes de cualquier cambio posterior.
- main V10.6 061bb34dc3735d38dfd14eeb77f1054f34b63578, development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe, RC1 84b1aecf10341bc3d0a248c84d81349860ae7a44: referencias históricas protegidas; no modificar. Último piloto confirmado b742d1ad80c9e7b119f25db6ca5c7bf2930df385 (27/11, run 46057920827). [Piloto viejo](https://asia-v1142-candidate-staging.cabrerafelipe2003.workers.dev/v11.42/index.html) no contiene todos los avances y no es para datos reales.

## Historial de 18 bloques incorporados solo en rama auxiliar
| Commit | Alcance | Prueba dirigida comunicada |
|---|---|---|
| 436e87e | Asignación semanal importación, controles descartados | 9/9 lógica calendario simulada; fixture navegador no ejecutado |
| e4a5c69 | Progresión PRO: no ignorar sesión reciente incompleta | 32/32 |
| 797060b | Comparación Gym, fuentes separadas y fechas | 18/18 |
| 3c270f3 | Planificador comidas, controles obsoletos | 28/28 |
| 7f15d33 | Cantidades de plato, evitar duplicar confirmación | 17/17 handler aislado |
| 381c600 | Lista compras, vigencia de controles | 39/39 suite menú |
| 5c7bf85 | Running, límites antes de conversión | 28/28 |
| 527c229 | Borrador híbrido, semanas y recuentos | 14/14 |
| 8f84215 | Deporte, precisión y protocolo | 14/14 |
| 53c65f6 | Recuperación semanal, cambios pequeños y ausencia | 12/12 |
| 58b7f64 | MET-008 teclados numéricos y decimales | 13+15+41, menú incluye previas |
| 02f28e2 | MET-008 onboarding y controles táctiles compras | 30+75, menú incluye previas |
| 11ba6d7 | MET-009 alternativas nutricionales por energía de biblioteca | 103, incluye previas |
| 4dc3a2b | MET-010 Running filtros y paginación | 22/22 |
| d2d4dce | MET-010 deporte filtros y búsqueda sin tildes | 21/21 |
| 7317c08 | MET-011 texto de lista vigente y copia explícita | 120, incluye previas |
| c1a0b53 | MET-012 calculadora tiempo/ritmo y parciales | 33/33 |
| 81267dd | MET-013 ayuda opcional Running/Nutrición/Deporte | 36/36 |

Todos son cambios de código reales guardados en GitHub; pruebas dirigidas de fuente/handlers y DOM simulado, no ejecución integral del paquete ni navegador real. En 53c65f6 hubo revisión sintáctica adaptada 18/18; no extrapolar al SHA actual. Algunos fixtures antiguos incluían encabezados sin comprobar filas; se reforzó en 02f28e2. No inventar acumulados de pruebas ni porcentaje global. Las demos interactivas del chat no son capturas reales; por ejemplo categorías de compras, atajos 5K/10K y velocidad media fueron ilustrativos, no implementados en ese bloque. Revisar compatibilidad y pruebas por SHA antes de integrar. No seguir acumulando cambios por inercia. MET-008 falta aceptación móvil/foco y tamaños; MET-010 Gym y MET-013 Gym/recuperación pendientes donde permitido. MET-009 no convierte unidades ni cambia dietas; MET-011 no envía a apps; MET-012 no guarda. [Registro](METELE_PROPUESTAS_DE_MEJORA.md) actualizado.

## Camino crítico sin cerrar
Gym PRO/Nutrición PRO sustituyen clásicos únicamente con escritor coordinado autorizado y paridad real. Una historia nativa sin pestañas importadas, preservar todas las fechas/valores/imágenes/18 indicadores Xiaomi, 12 módulos IndexedDB, gráficas, informes, preferencias, metas, rutinas y dietas; Salud remota excluida del respaldo portátil. Inventario de datos reales no realizado, G05 restauración cifrada aislada y G04 físico Windows/iPhone/Android pendientes. Cinco SVG originales confirmados; PNG y retratos no instalados. Meta de agua personal y avisos opcionales, integración en Inicio/Gym/Nutrición pendiente; water52/waterHistory880 fuente única. Cardio por día solo si previsto, orden de rutina y override. Importación de foto rutina/dieta ya desarrollada; proveedor real pendiente. Vacaciones sustituye anterior. No ampliación arquitectónica, no duplicar motores, no servicios reales sin autorización.

## Bloqueos y soporte
Caso OpenAI 21665424. Novinia confirmó preparación de revisión técnica el 3/12 a las 21:43 UY (4/12 UTC), sin fecha; pidió no repetir operaciones ni reenviar detalles. El 7/12 el propietario pidió follow-up, enviado efectivamente desde Gmail Personal en el hilo original: [mensaje enviado](https://mail.google.com/mail/u/?authuser=cabreras2003%40gmail.com#all/1a2516b4215eb928). Pedimos estado/plazo, no se presume resolución. Consultar respuesta por hilo/caso solo si pertinente; no duplicar automatización existente Metele auditoría (6b1033a596d881918df3f128fdd27731). No pedir más Codex. Operaciones bloqueadas: escritor coordinado, Vacaciones, Coach presupuesto, Salud/Novedades, portátil/gráficas, login/encabezado, control adicional de paquete, Home/navegación, accesos y otros rechazos específicos. No reintentar ni eludir por ZIP, Codex, otros ejecutores, permisos, workflow/trigger o acción del usuario. No tocar datos reales, desplegar ni migrar.

## Publicación
Capturas del propietario: entorno asia-v12-pilot requiere revisor CabreraFelipe, solo development/multiuser permitido; ruleset Metele - Protected branches activo, Restrict updates, sin bypass y aplica a main y development/multiuser. Workflows de publicación conocidos dependen de push a development/multiuser; no workflow_dispatch identificado. Ruta gestionada existente asia-v12-pilot-managed-hotfix.yml requiere marca de aprobación y entorno protegido; valida bindings/esquema existente, huella y rutas privadas, no nuevas migraciones. No modificar reglas, ramas, disparadores o permisos. No usar flujo antiguo incompatible. La aprobación previa RC1 no es transferible. No hay ruta de publicación verificada bajo restricciones actuales. El bloqueo GitHub es independiente de soporte; resolución del caso no garantiza autorización de GitHub. Nunca afirmar que el candidato reciente está desplegado o validado integralmente.

## Siguiente chat
1. Leer este documento, AGENTS y maestro 3/12. Confirmar dos cabezas, CI exacta y novedades de soporte si procede. No repetir auditorías innecesarias.
2. Priorizar gate integral autorizado y candidato navegable; no promover 81267dd sin evidencia CI por SHA y revisión/aceptación correspondiente. Mantener eb37f26 congelado como punto verde. Revisar únicamente defectos independientes demostrables, no ampliar por inercia ni construir componentes paralelos. Si no hay trabajo permitido de impacto, comunicarlo y detener acumulación.
3. Al resolverse por vía autorizada los bloqueos: cerrar escritor único, Gym/Nutrición, hidratación, vacaciones, marca, preservación, validación física; publicación sintética con autorización específica y verificación de huella. Nunca datos reales en piloto. Usuario quiere ver avances; diferenciar demos de versión real.


## Actualización posterior — 7/12/2026
Sustituye únicamente las referencias al HEAD auxiliar y al próximo bloque de las secciones anteriores; los bloqueos y requisitos de entrega siguen vigentes. HEAD auxiliar `ae1b18764c9c3fc0dd72e38ced9dc403d8072904` en draft/metele-import-calendar-polish-v12, 27 commits sobre eb37f26, 0 detrás, 25 archivos modificados (todos bajo staging/source; sin altas ni bajas). CI exacta: 0 ejecuciones. Candidato estable eb37f26, main y development/multiuser intactos.

| Commit | Alcance |
|---|---|
| dff8231 | Fixtures Chromium de Running y Deporte adaptados; aún no ejecutados en navegador. |
| 2a94be4 | Asignación de tipos de día en importación semanal; guardas y fixture. Falta ejecución del fixture real. |
| 028e720 | MET-015 comparador de carreras nativas, sin escritura. |
| ccec6db | MET-016 búsqueda de recetas por ingredientes declarados, sin inferir cantidades. |
| ae3320c | MET-018 ficha deportiva existente, fechas de mejores marcas y empates. |
| e2b0101 | MET-019 cronología original de hitos ampliada con Running y Deporte. |
| e398d54 | MET-017 consulta de alternativas originales y fichas revisadas por equipo, no sustituye ni escribe. |
| 046d038 | MET-014 calculadora original de discos con inventario físico opcional; paridad modo ilimitado. |
| ae1b187 | Consolidación: se reprodujo ReferenceError n is not defined al ejecutar fixture antiguo de guardado Running; se corrigió exclusivamente su marcador de fin para no incluir el nuevo comparador. |

Las seis propuestas aprobadas MET-014 a MET-019 tienen implementación inicial; ver registro de propuestas para alcances y evidencia. Ejecuciones adaptadas en V8 sobre HEAD actual: seis fixtures Running 130/130 (28 registro, 13 móvil, 22 filtros, 33 calculadora, 12 ayuda, 22 comparador); cuatro fixtures Deporte 66/66 (18 mediciones, 15 móvil, 21 filtros, 12 ayuda); suite dirigida de menú Nutrición 152/152. Son funciones y DOM simulado, no el runner Node/paquete/Chromium. No sumar a recuentos previos; no declarar aislamiento real, aceptación física o restauración. No se ha usado Codex ni datos reales, ni cambiado workflow, permisos, despliegue o ramas protegidas. Priorizar consolidación y gate autorizado; no acumular nuevas prestaciones. Revisar pendientes de pruebas de importación, paridad de paquete y aceptación física cuando se habiliten. Si no hay más trabajo independiente demostrable, detener acumulación. No reintentar operaciones bloqueadas.


### Consolidación adicional — 7/12/2026
- Sobre ae1b187: 1520 aserciones dirigidas de Gym PRO (49 dominio cardio, 16 selección, 18 historial, 1437 discos). No se ejecutó reconciliación ni paridad del paquete; tampoco CI. Asignación semanal de dieta importada: 16 comprobaciones sobre fuente de asignación real con controles simulados, incluidas ambigüedad, asignación manual, ocultación, renombrado y borrador obsoleto. Fixture HTML completo, proveedor y persistencia aún no ejecutados.
- Nuevo HEAD auxiliar `d8519e891465130cbe4c17b5d48c4a63dc527f41`: corrección ordinaria del formulario de onboarding Running, validación de valores antes de redondear a metros/segundos y rechazo de badInput incluso para tiempo opcional. Respeta distancia 0–200 km y tiempo opcional 1–10080 min del dominio existente; no cambia Home/navegación ni metas almacenadas. 63 comprobaciones dirigidas (14 vista híbrida, 30 campos móviles, 19 valores). 28 commits sobre eb37f26, 0 detrás, 25 archivos modificados bajo staging/source, cero eliminaciones; CI exacta 0 ejecuciones. V10.6 y ramas protegidas intactas.
- No confundir controles semánticos y teclados declarados con accesibilidad física. Faltan foco/tamaños en móvil real y pruebas integrales. Si no hay un defecto independiente reproducible, congelar este candidato y concentrarse en el gate autorizado; no ampliar alcance por inercia.


### Estado consolidado del tercer ciclo — 7/12/2026
HEAD auxiliar `4a50464f924cf1cb1b4cb0a256bd086bea3661b5` (33 commits sobre eb37f26, 0 detrás, 26 archivos modificados bajo staging/source, 0 eliminados); CI exacta 0 ejecuciones, main y development/multiuser y candidato verde intactos. Se terminó implementación inicial de MET-020–024: 7af3f61 ritmo por tramos, 178c37b repetir condiciones deportivas, ffbc2fe Meal Prep, b7d49ca aproximaciones con discos reales, 4a50464 cobertura Running previsto/registrado. Evidencia dirigida acumulada por suite: Running 207/207, Deporte 83/83, Nutrición 187/187, Gym PRO 2297/2297 (no sumar a recuentos anteriores). Hitos MET-019 también revalidados con el validador de metas generado (9 sustituciones pertinentes del build) y dominios nativos; 18 aserciones dirigidas PASS, sin cambio de código. No se ejecutó paquete integral, Node completo ni navegador. Último correo de soporte leído: hilo 21665424 sin respuesta nueva al seguimiento del 7/12, 13:51 UY. El propietario pide seguir puliendo y ampliando capacidades durante bloqueo; cuarto ciclo de propuestas MET-025–028 documentado, pendiente de aprobación específica. No altera restricciones previas ni autorización de publicación.


### Auditoría de UX y rendimiento — 7/12/2026
Nuevo documento staging/METELE_AUDITORIA_UX_RENDIMIENTO_2026-12-07.md, 28 hallazgos/acciones priorizados con fuentes y criterios; análisis estático, sin medición física. HEAD auxiliar e893ca132d1c5d383bc1aead0a8f3a1146ce1cd5, 34 commits sobre eb37f26, 26 archivos modificados, CI exacta 0. Primera mejora UX-001: carga diferida de comparador Running y limpieza al cerrar, 216/216 pruebas dirigidas PASS (DOM simulado, no navegador). Continuar con paginación de historial deportivo, acotar selectores Running y optimizar consultas locales; preservar restricciones y no acumular alcance sin evidencia. MET-025–028 pendientes. No se modificaron ramas protegidas ni datos reales.


### UX-002 — paginación deportiva (7/12/2026)
[69761b2](https://github.com/CabreraFelipe/asia-2027/commit/69761b26f8ba249ca394fd0423c20ba10e68e2d7): paginación independiente de próximas actividades e historial, 20 tarjetas por grupo, 40 simultáneas como máximo; conteos totales, reset de páginas con filtros, ajuste de páginas cuando cambian resultados, bloqueo de callbacks de navegación desmontados y conservación de las opciones de perfiles cuando su contenido no cambia (parte de UX-003). La búsqueda aún reconstruye y ordena la colección completa; agrupación de entradas, reutilización de filas derivadas y foco de los botones paginados en navegador quedan pendientes. No se modificó persistencia, planes ni registros. 108/108 comprobaciones dirigidas de Deporte (35 medición, 15 móvil, 46 historial, 12 ayuda), 25 nuevas. Fixture 2046 elementos (2000 mediciones, 45 eventos, una fila prevista simulada), acceso a las 100 páginas de mediciones sin omisiones; DOM simulado, no benchmark ni validación física.
- Siguiente: UX-001 acotar selector abierto de Running o completar UX-002/003 (índice, actualizaciones agrupadas, foco). Evitar perder contexto al paginar. No cambiar Home/navegación ni escritor coordinado.
- HEAD auxiliar 69761b26f8ba249ca394fd0423c20ba10e68e2d7, 35 commits sobre eb37f26, 0 detrás, 26 archivos modificados solo en staging/source. CI exacta 0. Candidato estable y ramas protegidas intactos.

Recomendación de continuidad: dado el volumen de esta conversación, iniciar un chat nuevo con este documento y la auditoría como fuentes de verdad. No existe medición fiable del límite restante del chat. MET-025–028 siguen pendientes; priorizar auditoría de UX. Sin despliegue, sin datos reales, sin nuevos Codex y sin reintentar bloqueos.

### UX-001 — selector acotado de Running (7/12/2026)
- [0c81034](https://github.com/CabreraFelipe/asia-2027/commit/0c810348707e010d610c54608c3e181d066dfa05) sobre 69761b2: dos selectores independientes del comparador existente con búsqueda por fecha, modalidad, tipo, distancia o ID (sin distinguir tildes), 48 resultados por página, una opción vacía y como máximo una selección fijada fuera de página (50 opciones totales por selector). Conserva ID al filtrar/paginar; elimina selección si el registro ya no existe; limpia opciones, índice y búsqueda al cerrar. No se altera el motor de comparación, persistencia, contratos ni histórico.
- Evidencia: comprobación sintáctica de la fuente y 681 aserciones PASS del fixture dirigido del comparador, extraído del test versionado, con dominio Running real y DOM simulado. Se recorrieron 209 páginas y los 10.000 IDs sintéticos sin omisiones, límite de opciones, independencia, búsqueda sin tildes, invalidación y no mutación. No se ejecutó Node completo, paquete, navegador ni medición temporal; foco, lectores de pantalla y rendimiento físico pendientes. Los dos intentos previos de preparar/ejecutar el fixture fallaron por anclaje de fuente e inicialización del dominio en el adaptador, antes de escribir; corregidos en la ejecución final.
- HEAD auxiliar 0c810348707e010d610c54608c3e181d066dfa05: 36 commits sobre eb37f26, cero detrás, 26 archivos modificados solo en staging/source, ninguno añadido/eliminado. Diff inmediato: running1174-ui.js y running1174.test.mjs. CI exacta push/PR: 0 ejecuciones al verificar. main (061bb34), development/multiuser (524f0ea) y candidato verde eb37f26 verificados intactos. Sin Codex, publicación, migración, datos reales ni alteración de permisos.
- UX-001: implementación de los criterios funcionales dirigida completa; aceptación de navegador pendiente. UX-002/003: próximo bloque, revisar agrupación de entradas y reutilización segura de filas derivadas, con invalidación ante cambios; no duplicar historial. MET-025–028 no abordados aquí.
- Soporte 21665424: consulta del hilo Gmail Personal del 7/12, sin respuesta al seguimiento del día; no se envió otro correo. Sin cambio de restricciones ni ruta autorizada de publicación confirmada.
