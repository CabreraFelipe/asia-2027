# Metele · Registro de propuestas de mejora

Registro abierto el 2 de diciembre de 2026. Cada encabezado identifica una propuesta. El estado refleja la decisión del propietario. Para aprobar una implementación, registrar aquí la fecha, la referencia de la aprobación explícita y su alcance. Al implementarla, añadir el commit y sus pruebas. Los esquemas visuales siguientes son ilustrativos.

| Identificador | Propuesta | Estado | Prioridad recomendada |
|---|---|---|---|
| MET-001 | Comparar el reparto semanal del plan antes de aceptarlo | implementada | Alta · V12.0 |
| MET-002 | Explorar Metele con un diario ficticio antes del registro | pospuesta | Posterior a V12.0 |
| MET-003 | Comparar una indicación editada con su transcripción | implementada | Media |

## MET-001 · Comparar el reparto semanal del plan antes de aceptarlo

| Campo | Detalle |
|---|---|
| Problema u oportunidad | En la revisión del asistente híbrido, fuerza y Running aparecen en grupos separados. Para entender la carga conjunta del miércoles, la persona tiene que relacionar las dos listas. Es una observación del código. Falta observar su uso en un teléfono. |
| Solución propuesta | Añadir a la revisión una lista cronológica compacta de los días previstos con su disciplina. Conservar los detalles existentes y señalar qué días pertenecen al borrador. |
| Beneficio esperado | Poder decidir si el plan cabe en una semana real antes de confirmarlo. |
| Ejemplo | Quien dispone de lunes, miércoles y sábado vería qué día tiene fuerza, qué día corre y si ambas actividades coinciden. |
| Comparación visual | Hoy, esquema simplificado: **Fuerza** · lunes y sábado / **Running** · miércoles. Propuesta: **Lun** · Fuerza → **Mié** · Running → **Sáb** · Fuerza. En móvil, una fila por día con etiquetas de texto. |
| Complejidad estimada | Media. Combinar las fechas del borrador y comprobar lectura en pantallas pequeñas y con lector de pantalla. |
| Riesgos y dependencias | Podría confundirse con la agenda completa de la cuenta. Delimitar qué incluye el borrador y reutilizar las fechas del planificador sin recalcular sesiones. |
| Impacto sobre V12.0 | Incluida en V12.0 por aprobación explícita del propietario. |
| Prioridad recomendada | Alta dentro del bloque de planificación híbrida de V12.0. |
| Estado | implementada en el candidato · aprobación explícita del propietario el 2 de diciembre de 2026. [Implementación y prueba de integración](https://github.com/CabreraFelipe/asia-2027/commit/9db6e8309b17229bb30cd8c7e54d90e8ddbc8156). Prueba específica en Chromium de orden, agrupación, coincidencias y cambio de año aprobada. |

[Vista de revisión que sustenta la observación](https://github.com/CabreraFelipe/asia-2027/blob/bc945d0231b1abbab847eaaf0874fa10b97f0fbf/staging/source/V11.42-INTEGRACION/src/onboard1176-ui.js#L25-L29)

## MET-002 · Explorar Metele con un diario ficticio antes del registro

| Campo | Detalle |
|---|---|
| Problema u oportunidad | Quien aún evalúa la aplicación necesita conocer sus flujos antes de crear una cuenta. El propietario ya pidió conservar esta idea para después de V12.0. |
| Solución propuesta | Ofrecer una demostración interactiva sin registro, con datos ficticios, almacenamiento aislado y Coach IA simulado. |
| Beneficio esperado | Entender cómo se relacionan la planificación, el registro y el progreso antes de aportar datos propios. |
| Ejemplo | Abrir una semana de muestra, revisar una sesión ficticia y salir al acceso habitual. |
| Comparación visual | Hoy: **Acceso → Iniciar sesión**. Esquema propuesto: **Acceso → Explorar ejemplo → Volver al acceso** junto al inicio de sesión habitual. |
| Complejidad estimada | Alta. Requiere diseñar el aislamiento y probar entrada, salida y posterior alta. |
| Riesgos y dependencias | Confusión entre registros de muestra y reales, o persistencia de datos ficticios. Depende de cerrar y validar el aislamiento de cuentas. |
| Impacto sobre V12.0 | Fuera de esta entrega por decisión explícita del propietario. |
| Prioridad recomendada | Retomar después de V12.0. |
| Estado | pospuesta · el propietario aprobó conceptualmente este alcance el 2 de diciembre de 2026 y reservó su implementación para después de V12.0. |

[Decisión de continuidad](https://github.com/CabreraFelipe/asia-2027/blob/6bc1226a81be0c75413a6971579386b4715fd23e/staging/METELE_CONTINUIDAD_2026-12-01.md)

## MET-003 · Comparar una indicación editada con su transcripción

| Campo | Detalle |
|---|---|
| Problema u oportunidad | Al editar las indicaciones generales de una importación, el campo reemplaza el texto previo. La persona pierde la referencia que le permitiría detectar una omisión antes de confirmar. |
| Solución propuesta | Mientras esté abierto el borrador, ofrecer la transcripción inicial para consulta y restauración junto a las indicaciones editadas. |
| Beneficio esperado | Recuperar una indicación borrada por error sin repetir el análisis ni volver a enviar el archivo. |
| Ejemplo | Al corregir una nota de una dieta, la persona descubre que quitó una excepción para un día y puede recuperar la frase antes de guardar. |
| Comparación visual | Hoy: **Indicaciones editables**. Propuesta, después de una edición: **Indicaciones editadas** y debajo **Ver transcripción inicial** con la acción **Restaurar texto**. |
| Complejidad estimada | Baja. El cambio puede limitarse al borrador en memoria. |
| Riesgos y dependencias | Etiquetar claramente que la referencia es una transcripción automática. Verificar que cancelar, cambiar de archivo o cerrar el diario borre ambas versiones. |
| Impacto sobre V12.0 | Opcional. La conservación de indicaciones en el modelo nativo sigue sujeta al contrato de importación existente. |
| Prioridad recomendada | Media, después de resolver las indicaciones de rutina que la plantilla nativa aún no admite. |
| Estado | implementada en el candidato · aprobada explícitamente por el propietario el 2 de diciembre de 2026. [Commit y prueba de regresión](https://github.com/CabreraFelipe/asia-2027/commit/f694792b2fde0d43348874f8085b4b7e9b63f0ef). Chromium verificó edición, restauración, valor ausente, cambio de documento y descarte con datos sintéticos de rutina y dieta. |
