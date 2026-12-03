# Nutrición única V12.0 — decisión del propietario, 3/12/2026

**Requisito obligatorio:** Nutrición PRO sustituye a Nutrición clásica, igual que Gym PRO sustituye al gimnasio clásico. Una sola experiencia de registro, consulta, metas, recetas y estadísticas; ninguna pestaña o diario nutricional paralelo. Conservar datos originales, compatibilidad interna y recuperación. No implica autorización de migración real, despliegue, eliminación ni levantamiento de restricciones.

## Evidencia de revisión (80cfda1)
- nutrition52.js conserva el ledger foods52, porciones/base, kcal/proteína/carbohidratos/grasas, y extensiones fiber830, barcode830, meal830, origin830 de extras830.js. Favoritos, recetas y porciones históricas, hidratación y su historial, objetivos históricos. El total oficial intakeKcal/proteinG e intakeComplete puede diferir legítimamente del detalle; existe confirmación explícita de reemplazo y se reabre el día. Nunca sumar ambos.
- model84.mjs: foods PRO con ID, día, comida, nombre, origen, macros y fibra; biblioteca por 100 g, barcode, porciones, copia y papelera. totals84 retorna null si no se conoce un nutriente en todas las filas. El módulo preferences contiene también datos ajenos a nutrición, que deben quedar intactos.
- ultimate84.mjs: diario PRO independiente de laboratorio, no arquitectura final. El botón de copia del detalle antiguo usa importFoods84 de integration84.mjs, que asigna Otro y fibra null, trunca texto, conserva algunas referencias, no concilia totales oficiales, ni recoge categoría, fibra, barcode u origen enriquecido. No usarlo como importación integral de V10.6. legacyMigration84 guarda día y cantidad, no prueba identidad de cada fila ni coincidencia exacta de la versión de origen.
- document-diet-plan.mjs y UI: plan prescrito/importado, alternativas y adherencia declarada independientes de la ingesta real. nutrition-menu.js, nutrition-shopping-v12.mjs y UI: recetas, menú y lista de compras bajo demanda, no equivalen a consumo. No perder funciones de imagen, escaneo o importación autorizada ni activar proveedores reales.

## Contrato de equivalencia
| Capacidad | Requisito de cierre |
|---|---|
| Diario por día y comida | Vista nativa única; fecha, identidad, alimento, base, categoría, cantidad cuando registrada, macros, fibra, origen, barcode; preservar ausentes y registros incompletos |
| Totales y cierre | Una fuente oficial por día, conservar total histórico y estado completo/abierto; detalle separado semánticamente cuando no coincide; no sumar ni sobrescribir sin revisión explícita |
| Favoritos, recetas y productos | Identidades estables, rendimiento/porciones, etiquetas, edición sin cambiar ingestas antiguas, búsqueda y preparación sin registro automático |
| Agua y bienestar | Conservar water52, waterHistory880 y campos del día; no sumar snapshot y eventos ni mezclar escalas de bienestar |
| Foto, etiqueta y código | Mantener flujo de revisión y consentimiento antes de guardar; proveedores reales pendientes, sin nuevas llamadas externas |
| Metas y estrategia | Objetivos actuales e históricos, nutrition103, nutritionGoal880, evaluación/adherencia; cuenta nueva sin metas ajenas |
| Dieta y menú | Mantener planes, asignaciones, alternativas, notas y adherencia; no contabilizar como comida consumida; listas bajo demanda con elecciones explícitas |
| Gráficas, informes y Coach | Una definición de totales, fechas y cobertura; no duplicar fuentes ni cambiar resultados históricos sin evidencia |
| Edición, copia y recuperación | No perder filas iguales realmente distintas; mantener papelera/historial y módulos ajenos a nutrición; control de revisión y cuenta |
| Accesos y UI | Una sola entrada Nutrición PRO, con formularios nativos; accesos rápidos, móvil y foco, integración solo por rutas autorizadas |

## Ejecución
1. Inventario sintético de fuentes, contratos y consumidores; verificar campos actuales, versiones y colisiones; conservar cada payload fuente.
2. Lectura unificada de solo lectura: distinguir detalle real, total declarado, plan, biblioteca y estado de cierre. Si fuentes se superponen, exigir identidad explícita o revisión; nombre, fecha o igualdad de macros no prueban duplicación. No tratar ausencia como cero. La proyección puede mostrar registros sin conciliación, pero no generar un total combinado no verificable.
3. Definir un escritor único para ingestas nuevas y edición explícita de historia, con control de cuenta/revisión. Preservar compatibilidad y rollback. No escribir dos veces ni generar dos diarios. Revisar también compras y menús ya validados.
4. Comparación sintética de totales, filas, nulos, hidratación, recetas, planes, metas y gráficas antes/después; comprobar casos de copia anterior con marcadores parciales, papelera, datos no mapeables, dos cuentas y offline.
5. Integrar interfaz final por vía autorizada y validar dispositivos físicos; inventario real y restauración cifrada aislada requieren autorización y controles específicos. No migrar ahora.

**Aceptación:** historia completa como si siempre hubiese pertenecido a Nutrición PRO; ninguna pérdida ni doble conteo. Una cuenta nueva empieza vacía. Gym y Nutrición únicos son requisitos de V12.0, no dos experiencias ni una versión reducida. RC1 congelado se conserva exclusivamente para piloto sintético; bloqueos vigentes y protección de ramas intactos.
