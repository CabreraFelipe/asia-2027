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
gym, nutrition, progress, security, automation, preferences, planner, recovery, coach, adaptive, visual, simulator.
El respaldo integral make844 utiliza readPair (preferences y gym) más diario, presentación y Coach clásico. Los otros diez módulos definidos en store84 no están demostrados como cubiertos por ese camino. Esto es una brecha de cobertura a comprobar; no demuestra que tengan datos ni que otros mecanismos no los cubran. No migrar credenciales, tokens ni permisos antiguos; identificar y preservar los registros asociados por vías autorizadas. Los nombres de módulos no son una autorización de copiar secretos.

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
