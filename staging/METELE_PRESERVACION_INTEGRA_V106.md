# Metele V12.0 — preservación íntegra de V10.6
2/12/2026. Requisito explícito del propietario. Referencia original: 061bb34dc3735d38dfd14eeb77f1054f34b63578.
Esta matriz establece aceptación, no autoriza acceso a datos reales, operaciones de migración, despliegues ni cambios en controles de seguridad.

## Inventario comprobado en código original
| Superficie | Evidencia de origen | Criterio de aceptación | Estado |
|---|---|---|---|
| Diario clásico | index.html, accounts106.js, clave asia2027-v1 | Todas las claves de fecha, campos y valores conservados; registros de medición, dieta, fuerza, diario, fotos, ajustes y extensiones | Sin inventario real |
| Xiaomi S400 | index.html: fields, bodyForm, loadBody, bodyRender | Cada medición, fecha y captura guardada; 18 campos del listado inferior; nulos/ausentes no convertidos en ceros | Sin inventario real |
| Evolución e informes | progress54.js, progress818.js, v4.js | Series, períodos, puntos, promedio móvil, comparaciones, coberturas, exportación e informes reproducibles según reglas históricas | Sin comparación real |
| Preferencias y Coach | prefs830.mjs, backup844.mjs, accounts106.js | Todas las preferencias y las cuatro claves de historial/memoria/chat/informe IA; preservar contenido y asociación de cuenta | Sin inventario real |
| IndexedDB | store84.mjs: MODULES, readPair | Inventariar individualmente los 12 módulos y todas las filas; distinguir vacío de no leído; ningún módulo omitido | Sin inventario real |
| Datos remotos de Salud | backup844.mjs: aviso explícito de exclusión de Salud en D1 | Inventario autorizado de origen remoto, cobertura, procedencia, fechas, valores y comparación independiente | Pendiente |
| Copias históricas | backup844.mjs, restore846.mjs | Identificar y conservar versiones existentes; comprobar lectura de copia independiente; no reemplazar ni borrar origen | Pendiente |

### Indicadores de composición y perímetros (18)
weight, fat, fatMass, muscle, skeletal, visceral, water, protein, bmr, waist, hip896, chest896, arm896, thigh896, bmi, bone, bodyAge, bodyScore.
Preservar el valor exacto almacenado, unidades originales y captura photo de cada fecha. Una captura comprimida ya guardada no equivale a recuperar el archivo original que nunca se conservó. No volver a calcular ni completar campos ausentes mediante IA.

### IndexedDB (12)
En V10.6, [store84.mjs](../store84.mjs) abre `asia2027-v84-dev` versión 1. Usa un único almacén `modules` con clave `name`. Cada fila contiene `{name, revision, payload}`. La lectura de una clave ausente devuelve revisión 0 y objeto vacío. Una fila escrita puede tener payload vacío y revisión positiva. Una lectura fallida no permite clasificar la fila como ausente. Las escrituras comparan la revisión esperada y la incrementan en una transacción. El payload admite objetos de datos de hasta 512 KiB con límites de profundidad y tamaño y rechazo de campos de credenciales.

| Clave | Fuente y consumidores en el código V10.6 | Respaldo portátil V10.6 | Archivo integral V11.35 |
|---|---|---|---|
| gym | Gym PRO escribe el esquema de `gym84.mjs`: biblioteca, rutinas, sesiones, sesión activa, planificación y descanso. Lo usan `gym84_lab.mjs`, `gym826-ui.js` y `ultimate84.mjs`. | Sí, valida el esquema y exige finalizar la sesión activa. | Sí |
| preferences | `model84.mjs` define el estado de bienestar, mediciones, alimentos, biblioteca, planes, preferencias, hilos, recordatorios e historial. Lo usan, entre otros, `ultimate84.mjs`, `library89.mjs`, `history810.mjs`, `nutrition827-ui.js` y `coach815.mjs`. | Sí, valida el estado. | Sí |
| nutrition | Contrato genérico. La biblioteca nutricional de `nutrition827-ui.js` consulta preferences. | Fuera del par | Sí |
| progress | Contrato genérico. Las series del diario tienen sus fuentes en `progress54.js` y `progress818.js`. | Fuera del par | Sí |
| security | Contrato genérico. La política de exclusión de credenciales se aplica también a esta clave. | Fuera del par | Sí |
| automation | Contrato genérico. Los recordatorios tienen consumidores separados en `reminders821.js` y `reminders845.js`. | Fuera del par | Sí |
| planner | Contrato genérico. El planificador del diario se encuentra en `planner820.js`. | Fuera del par | Sí |
| recovery | Contrato genérico. El cálculo de recuperación del diario se encuentra en `recovery819.js`. | Fuera del par | Sí |
| coach | Contrato genérico. La memoria aprobada que lee `coach815.mjs` reside en preferences; `backup844.mjs` trata además las claves clásicas de Coach. | Fuera del par | Sí |
| adaptive | Contrato genérico. El diario calcula los períodos en `adaptive823.js`. | Fuera del par | Sí |
| visual | Contrato genérico. El diario tiene una superficie visual en `visual824.js`; las fotos del diario requieren inventario también en su fuente. | Fuera del par | Sí |
| simulator | Contrato genérico. El simulador del diario se encuentra en `simulator825.js`. | Fuera del par | Sí |

Para las diez claves con contrato genérico, la revisión de llamadas de la aplicación original no identificó un productor o lector de dominio que seleccione esa clave en `store84`. La tabla identifica superficies relacionadas cuando existen. La fuente comprobada para cada clave es su fila modular; el nombre de una pantalla no permite inferir dónde guarda sus datos. El contenido real de las doce claves sigue sin inventariar.

- **Portátil histórico.** [backup844.mjs](../backup844.mjs) construye el par con `readPair()` y añade diario, presentación y Coach clásico. [restore846.mjs](../restore846.mjs) restaura el par con control de revisiones. Una copia antigua de este formato no contiene las otras diez filas modulares.
- **Archivo integral del candidato.** [full-archive.mjs](source/V11.35-INTEGRACION/src/full-archive.mjs) recibe explícitamente los objetos de origen y recorre las doce claves. Conserva presencia, revisión de origen y payload, contrasta el par con el respaldo original y repite las lecturas antes de sellar la captura cifrada. El lector comprueba integridad y consistencia. Al preparar un destino vacío conserva los payloads presentes e inicia sus revisiones en 1. El [controlador](source/V11.40-INTEGRACION/src/controller.mjs) consume el lector. Esta cobertura corresponde a las fuentes locales conocidas; Salud remota requiere su propio inventario.
- **Almacenamiento del candidato.** [encrypted-module-store.mjs](source/V11.28-INTEGRACION/src/encrypted-module-store.mjs) valida el nombre, cuenta y revisiones, cifra el mapa de módulos y conserva las claves ajenas a cada escritura. [offline-session.mjs](source/V11.37-INTEGRACION/src/offline-session.mjs) entrega ese contrato al diario. [sync.mjs](source/V11.36-INTEGRACION/src/sync.mjs) consulta las doce claves y toma las de revisión positiva. La sincronización opera por cuenta. La aceptación requiere además una copia independiente.

## Evidencia requerida por cada superficie
- Fuente y alcance autorizado; contar registros y campos, fechas extremas, bytes de imágenes, diferencias y campos desconocidos sin publicar contenido personal.
- Copia cifrada independiente y verificación de lectura antes de cualquier modificación; mantener V10.6 operativa.
- Comparación de inventario antes/después con mismo conjunto de fechas y unidades. Cada discrepancia queda pendiente hasta explicación y aceptación; no declarar vacío cuando la fuente no fue inspeccionada.
- Reconstrucción de gráficas y reportes por período idéntico, verificando valores y ausencia de datos; distinguir cambios legítimos de presentación de cambios de cálculo. Archivos de informes efectivamente guardados deben inventariarse también.
- Verificación por cuenta, reapertura en dos dispositivos, recuperación y aceptación del propietario. Cualquier dato histórico no recuperado impide el corte; no borrar o sustituir el origen automáticamente.

## Estado y límites
Los 110 archivos de V10.6 se verifican en builds previos, pero eso no verifica los datos personales. No se ha accedido al almacenamiento personal ni a D1 real. La escritura de una prueba sintética de paridad portátil fue bloqueada por un control de seguridad; continúa pendiente de revisión autorizada, sin reintento ni sustitución por otro ejecutor. Este documento registra la exigencia del propietario y no implementa ni ejecuta esa operación. La publicación de V12.0 requiere evidencia real y aprobación explícita.

## Migración transparente en las vistas nativas — decisión del propietario, 2/12/2026
Al pasar de V10.6 a Metele, todos los datos históricos deben aparecer como si siempre hubieran estado en la aplicación. Es criterio obligatorio de aceptación, no una nueva función separada: sin pestañas de datos importados, etiquetas de migración por registro, filtros especiales obligatorios, históricos paralelos o reinicio de fechas. La procedencia técnica necesaria se conserva para auditoría y recuperación, no como distinción en la experiencia cotidiana; no ocultar avisos de seguridad, permisos ni discrepancias durante el proceso de recuperación.
- Diario, nutrición, entrenamiento clásico/PRO, composición corporal (los 18 indicadores y capturas Xiaomi), fotos, progreso, objetivos, informes, Coach, preferencias y demás módulos deben mostrarse en sus vistas habituales con valores, fechas, unidades, relaciones, orden y comportamiento conservados. Los nuevos registros continúan el mismo historial. No duplicar registros ni volver a calcular valores originales para ocultar diferencias.
- Verificar continuidad cronológica, filtros por período, comparaciones y gráficas que abarcan ambos lados del corte; búsqueda, edición y exportación según las mismas reglas que los registros creados en Metele. Mantener restricciones legítimas de los informes históricos congelados. Validar reapertura, respaldo/restauración y sincronización por cuenta; cuentas nuevas permanecen vacías.
- Distinguir la migración histórica de la funcionalidad ya aprobada de analizar una nueva rutina/dieta PDF o foto, que mantiene revisión y consentimiento propios. No eliminar esa función ni crear un repositorio paralelo de datos migrados.
- Inventario de origen, copia cifrada independiente, verificación de equivalencia y aprobación del propietario antes del corte. Si alguna superficie solo puede verse como archivo externo o histórico separado, o presenta pérdidas/duplicados, no aprobar V12.0. Mantener origen operativo. No autoriza acceso a datos reales, migración, despliegue ni reintentos de operaciones bloqueadas. Evidencia de este criterio aún pendiente.

## Preparación operativa de la migración y recuperación — 3/12/2026

Revisión de solo lectura del SHA RC1 84b1aecf10341bc3d0a248c84d81349860ae7a44: full-archive.mjs líneas 22–54 y controller.mjs líneas 69–76. La captura integral recibe explícitamente storage/store del origen; no abre ni descubre por sí misma el almacenamiento original. Exige contexto confirmado, frase de cifrado y ausencia de entrenamientos/relojes activos; vuelve a leer claves portátiles y módulos antes de aceptar la captura. La importación comprueba integridad, sesión, lista de claves permitidas y destino vacío; el plan exige confirmación, origen conservado e inventario revisado antes de inicializar. Controller exige mantenimiento y conciliación previa de cambios pendientes. El diario se serializa como JSON; los payloads modulares y presencia se preservan, pero las revisiones del destino comienzan en 1. No exigir igualdad de revisiones ni bytes cifrados entre origen V10.6 y nuevo destino; exigir equivalencia de contenido y presencia, conservando revisiones de origen como evidencia. No confundir con la igualdad de bytes/revisiones observada por Codex en actualización de una cuenta RC1.

Orden de trabajo futuro, sujeto a autorización específica de cada operación y resolución de los bloqueos:
1. Confirmar origen correcto por dispositivo/cuenta y alcance de datos locales/remotos; identificar fuentes no inspeccionadas, no clasificarlas como vacías. No usar el piloto sintético como destino real.
2. Obtener inventario autorizado sin escrituras, incluyendo las 12 filas modulares, 18 indicadores Xiaomi, capturas, diario, Coach, informes y Salud remota. Conservar fuera de Git únicamente evidencia mínima y no identificable. Registrar presencia, conteos, fechas extremas, campos, unidades, imágenes y revisión de origen.
3. Finalizar actividades/relojes y coordinar un período sin escrituras ni cambios concurrentes antes de capturar. Obtener respaldo integral cifrado independiente y verificar recuperación en entorno autorizado aislado. El respaldo portátil histórico por sí solo no cubre diez filas modulares ni Salud remota. No introducir frases, tokens o datos personales en documentación.
4. Verificar destino real autorizado, vacío y vinculado a la identidad correcta. Si hay contenido o cambios pendientes, detener; no borrar, sobrescribir ni crear otra cuenta automáticamente. Revisar inventario y plan antes de confirmar; resolver Salud remota por su procedimiento autorizado específico.
5. Comparar contenido y presencia por superficie y probar vistas nativas: fechas, valores, unidades, fotos, orden, filtros, gráficas, reportes y continuidad con registros nuevos, reapertura y sincronización. Registrar diferencias justificadas (revisiones reiniciadas, cifrado, serialización) separadamente de pérdidas reales; cualquier campo perdido, duplicación o dato ajeno impide aprobar.
6. Recuperación: conservar V10.6 y copia independiente. Si falla verificación o el resultado de escritura es incierto, detener nuevas escrituras y publicaciones, preservar evidencia, comprobar estado por vía autorizada y acordar reconciliación antes de reintentar. No asumir que restaurar código revierte datos ni aplicar restauración destructiva. No retirar origen antes de aceptación expresa.

Estado: preparación documental únicamente; cero inventarios, copias, importaciones o verificaciones físicas reales ejecutadas. No se accedió a datos personales. Pruebas de paridad y gráfica previamente bloqueadas no se reintentan. Los módulos remotos y controles de destino requieren su propia aceptación. RC1 y piloto congelados no modificados. Un enlace histórico a staging/PILOTO_Y_MIGRACION.md no se pudo recuperar en el SHA consultado (404); esta preparación se fundamenta en el código citado y en esta matriz, no en dicho archivo.
