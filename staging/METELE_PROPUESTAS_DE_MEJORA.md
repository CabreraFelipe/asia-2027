# Metele · Registro de propuestas de mejora

Registro abierto el 2 de diciembre de 2026. Cada encabezado identifica una propuesta. El estado refleja la decisión del propietario. Para aprobar una implementación, registrar aquí la fecha, la referencia de la aprobación explícita y su alcance. Al implementarla, añadir el commit y sus pruebas. Los esquemas visuales siguientes son ilustrativos.

| Identificador | Propuesta | Estado | Prioridad recomendada |
|---|---|---|---|
| MET-001 | Comparar el reparto semanal del plan antes de aceptarlo | implementada | Alta · V12.0 |
| MET-002 | Explorar Metele con un diario ficticio antes del registro | pospuesta | Posterior a V12.0 |
| MET-003 | Comparar una indicación editada con su transcripción | implementada | Media |
| MET-004 | Sugerencia de progresión por ejercicio | aprobada | Alta · V12.0 |
| MET-005 | Lista de compras desde menú confirmado | implementada | Media · V12.0 |
| MET-006 | Revisión semanal de carga y recuperación explicable | implementada | Alta · V12.0 |
| MET-007 | Registro rápido contextual | aprobada | Alta · V12.0 |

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

## Ampliación de V12.0 — 3/12/2026
El propietario pidió adelantar trabajo y corrigió expresamente el alcance: las cuatro mejoras MET-004–007 pertenecen a V12.0, no a versiones posteriores. Se aprueba su incorporación funcional por separado; RC1 permanece congelado para el piloto sintético. No se extiende automáticamente la autorización de despliegue de RC1 a futuros candidatos ni se levantan restricciones previas. Revisión de fuentes del SHA 84b1aec: gym84.mjs ya contiene series efectivas/calentamiento, RIR, descanso, volumen, récords y estimación 1RM; recovery819.js ya resume carga y recuperación con cobertura y datos manuales; ultimate84.mjs ya tiene dashboard configurable, estrategias y recordatorios; nutrition-menu.js ya genera alternativas desde recetas/biblioteca; ROADMAP_RUNNING_V12.md ya contempla carga, planes híbridos y wearable. No recrear estas capacidades. La revisión es parcial y deberá comprobar consumidores y solapamientos antes de implementar. No activar Coach real, Salud, proveedores ni operaciones bloqueadas.

### MET-004 · Sugerencia de progresión por ejercicio
- Problema: los récords y series previas informan, pero convertirlos en una decisión de carga puede requerir cálculo manual. Comprobar primero las recomendaciones ya existentes en las vistas clásicas y PRO; no crear un segundo motor.
- Solución: propuesta de solo lectura junto a la serie, a partir del mismo ejercicio/variante y sesiones terminadas, objetivo de repeticiones explícito, RIR conocido y saltos de carga disponibles. Reutilizar records/sessionMetrics y contrato Gym. No modificar plan, carga ni objetivos sin aceptación explícita.
- Ejemplo visual: **Última sesión: 60 kg · 3×10 · RIR 2** / **Próxima: revisar 62,5 kg** (ejemplo de interfaz, no regla universal). Mostrar evidencia y motivo; con datos insuficientes o dolor declarado no sugerir incremento. Permitir mantener carga y descartar. No inferir RIR ausente ni tratar calentamiento, ejercicios diferentes o registros incompletos como series comparables.
- Beneficio: menos cálculo manual y decisiones transparentes.
- Complejidad: media; depende de revisar historial y recomendaciones existentes, unidades y equipamiento. Riesgo de progresión excesiva y duplicación clásica/PRO. Casos mínimos: sin historial, RIR ausente, calentamiento, cambios de variante, carga disponible, objetivo cambiado, sesión incompleta, cuenta nueva y aislamiento.
- Impacto: V12.0, sin modificar RC1. Prioridad alta. Estado aprobada por el propietario el 3/12/2026; implementación y pruebas pendientes.

### MET-005 · Lista de compras desde menú confirmado
- Problema: el menú actual ofrece combinaciones desde recetas y biblioteca; convertirlas en compras puede implicar transcripción manual. Revisar primero si alguna superficie ya exporta ingredientes.
- Solución: derivar una lista editable solo desde recetas/menús elegidos, sin duplicar catálogo ni modificar dieta. Agrupar únicamente ingredientes identificables con misma unidad compatible, multiplicar por porciones; dejar cantidades desconocidas para revisión. No convertir gramos a mililitros sin equivalencia ni inventar ingredientes de fichas sin receta.
- Ejemplo visual: **Menú elegido → Lista de compras**; arroz 300 g, pollo 600 g (cantidades ficticias), un alimento sin cantidad → revisar. Marcar comprado localmente o exportar bajo decisión del usuario; sin compra automática.
- Beneficio: llevar el plan nutricional a la práctica y reducir transcripción.
- Complejidad: media; identificación de ingredientes, porciones, unidades, recetas y persistencia requieren contrato. Riesgo de duplicados, alergias y cantidades erróneas; conservar restricciones declaradas, no inferir seguridad alimentaria. Pruebas: porciones fraccionarias, unidades incompatibles, receta sin cantidad, edición/cancelación, aislamiento y ausencia de objetivos.
- Impacto: V12.0, fuera de RC1; prioridad media. Estado aprobada el 3/12/2026; implementación pendiente.

### MET-006 · Revisión semanal de carga y recuperación explicable
- Problema: ya existe resumen descriptivo muscular y bienestar; falta verificar si la revisión integrada de fuerza/running y cobertura semanal evita fragmentación. No sustituir recovery819.js ni añadir un puntaje arbitrario.
- Solución: reutilizar métricas existentes, presentar por semana sesiones registradas, series efectivas, minutos de Running, sueño registrado, fatiga y cobertura por fuente; separar observaciones de recomendaciones. No mezclar unidades en un total artificial ni sumar duplicados de wearable.
- Ejemplo visual: **Semana: 3 sesiones de fuerza / 2 carreras / sueño registrado 4 de 7 días**. Mostrar comparación solo si ambas semanas tienen cobertura comparable; sin datos suficientes, mostrar esa limitación. No afirmar diagnóstico ni preparación médica.
- Beneficio: detectar patrones y preparar una conversación informada con el Coach sin dependencia de IA.
- Complejidad: media-alta, requiere reconciliar fuentes, fechas, disciplinas, deduplicación y privacidad. Pruebas: semana incompleta, datos nulos, cruce de año, actividades manuales y duplicadas, cuentas separadas; no activar integración Salud bloqueada.
- Impacto: V12.0, prioridad alta, estado aprobada el 3/12/2026. Implementación pendiente; no introducir puntuaciones clínicas.

### MET-007 · Registro rápido contextual
- Problema: dashboard y accesos existentes deben revisarse en teléfono antes de asumir fricción; una acción repetida puede requerir demasiados pasos.
- Solución: acceso contextual a las acciones nativas elegidas por la persona, sin crear un segundo formulario ni ruta de persistencia: continuar sesión activa, registrar carrera, comida o medición según preferencia explícita. Priorizar el estado activo y permitir desactivar. No inferir datos ni guardar al abrir.
- Ejemplo visual: **Continuar entrenamiento** cuando haya sesión activa; en otro caso, **Registrar comida · Carrera · Medición**, según acciones configuradas. Reutilizar navegación, accesibilidad y guardas de diario desbloqueado.
- Beneficio: reducir interacciones sin sacrificar validación.
- Complejidad: media, depende de mapa de navegación y aceptación física; riesgo de duplicar entradas, mostrar datos tras bloqueo o romper foco/teclado. Pruebas: cuenta nueva, sesión activa, cierre, offline, cambios pendientes, navegación de regreso, móvil y lector de pantalla.
- Impacto: V12.0, fuera de RC1, prioridad alta; estado aprobada el 3/12/2026. Implementación pendiente. No modificar las operaciones de Home, identidad visual o navegación sujetas a restricciones vigentes.

Orden recomendado: MET-004 primero por reutilización de Gym; MET-007 tras observar uso físico; MET-005 y MET-006 según feedback y dependencias. Las otras ideas del roadmap (IA proactiva, foto de comidas, voz, wearables y observabilidad) requieren revisión de alcance, privacidad, costes y aprobación específica antes de incorporarlas; no darlas por ausentes ni aprobadas. El presente registro es diseño y deduplicación, no código de producto, cambios de CI, despliegue o acceso a datos.

### Revisión adicional MET-004 — motor ya existente
La fuente original adaptive823.js (SHA 84b1aec) implementa progression gym(): historial reciente de hasta tres sesiones comparables, rango explícito, técnica confirmada, RIR por serie y agregado, descanso/bienestar, propuesta de repeticiones, subida solo tras dos sesiones al máximo del rango con margen e incremento disponible ≤5%, detección descriptiva de tres sesiones iguales, y preparación reversible sin marcar ni guardar series. El wrapper de navegador consulta además la advertencia de recuperación. gym84.mjs ya calcula volumen y 1RM; gym84_lab.mjs presenta historial y registros PRO. MET-004 debe mejorar la presentación y comprobar cobertura del flujo PRO, reutilizando la lógica existente; no implementar otro algoritmo ni rebajar requisitos de seguridad. Falta revisar el empaquetado y los consumidores reales de RC1, después definir el cambio y pruebas. Las recomendaciones médicas y servicios bloqueados quedan fuera de esta autorización. La demo MET-002 conserva su aplazamiento previo. Las demás ideas generales se desglosarán antes de comprometer alcance, sin retrasar publicación del piloto RC1. 


### Evidencia de implementación — 3/12/2026, 15:38 UY

- **MET-004 — aprobada, implementación parcial validada:** 61c6bac (CI [47164203590](https://github.com/CabreraFelipe/asia-2027/actions/runs/47164203590) SUCCESS), explicación de evidencia de progresión clásica mediante pruebas VM y Chrome del paquete; no nuevo algoritmo ni incremento automático. Pendiente cobertura equivalente del flujo PRO y aceptación física. No declarar cierre global.
- **MET-005 — implementada (validación automatizada):** d3032a6 ([47167018936](https://github.com/CabreraFelipe/asia-2027/actions/runs/47167018936) SUCCESS). Lista bajo demanda para hoy, semana calendario, próximos siete días o rango hasta 31 días; menú comparado y dieta importada, elección explícita por día/comida, agrupación compatible y cantidades pendientes visibles, sin compra ni cambios en ingesta. No persistencia de marcas ni exportación nueva; aceptación física pendiente. Respetar requerimiento de no mostrarla sin solicitud.
- **MET-006 — implementada (validación automatizada):** 2299a92 ([47171168480](https://github.com/CabreraFelipe/asia-2027/actions/runs/47171168480) SUCCESS), b22abfa ([47172560229](https://github.com/CabreraFelipe/asia-2027/actions/runs/47172560229) SUCCESS). Informe semanal existente: Running por modalidad, Gym PRO finalizado/series efectivas mediante lectura verificada bajo demanda, fatiga y sueño con cobertura, comparación manual solo con 7/7 días válidos en ambas semanas por indicador. Fuentes separadas, no inferencia clínica, no mutación. Corrección de paridad exacta de v4.js, sin deshabilitar aserciones. PDF en dispositivo físico pendiente.
- **MET-007 — aprobada, implementación parcial validada:** 21c51ba ([47174366789](https://github.com/CabreraFelipe/asia-2027/actions/runs/47174366789) SUCCESS). Motor puro y pruebas de selección, prioridad de sesión activa, exclusión por bloqueo/ambigüedad y revalidación de cuenta/contexto al invocar. NO incorporado al paquete UI, ni conectado a preferencias persistentes o rutas reales. Integración de Home/navegación bajo restricciones: no reintentar ni rodear. Pendiente aceptación física, foco/accesibilidad y retorno.

El candidato ampliado 21c51bad72741fdf9c15510ead6a62fc8e6c75d1 conserva RC1 como ancestro (47 commits, 18 archivos, 0 eliminaciones; únicamente staging, sin workflows ni SQL). CI de ambos jobs SUCCESS. RC1 84b1aec permanece congelado y la autorización específica de piloto no se extiende a 21c51ba. No añadir alcance. Las pruebas automatizadas no demuestran migración, servicios reales ni funcionamiento físico.

## Ampliación aprobada — 7/12/2026 (Uruguay)
El propietario respondió «Excelente, comencemos a implementar esas mejoras! Avisame cuando el chat se esté por terminar» a las seis propuestas siguientes, en el orden recomendado. La aprobación se limita al alcance descrito y a operaciones permitidas; no autoriza cambios en Home/navegación bloqueada, escritura coordinada, servicios, permisos, producción, datos reales ni despliegue. Mantener los originales y el candidato verde eb37f26. La rama auxiliar draft/metele-import-calendar-polish-v12 incluye diez bloques previos consolidados en 53c65f6 (sin CI integral). La entrega del piloto sigue siendo prioritaria; no promover sin gate.

| ID | Propuesta | Alcance y beneficio | Riesgo y pruebas | Prioridad/estado |
|---|---|---|---|---|
| MET-008 | Optimización móvil | Formularios existentes; teclados correctos, controles legibles, foco y errores. Ejemplo: 5,75 km con teclado decimal, 145 lpm con entero. Sin nueva navegación. | Comprobar teclado, accesibilidad, móvil real y validación sin cambios de registros. Complejidad media. | Alta; aprobada, parcial: [58b7f64](https://github.com/CabreraFelipe/asia-2027/commit/58b7f64fd922e3426b12b4f6a4b4e1c1fa47c7d7). 13 Running + 15 deporte + 41 suite menú (incluye aserciones previas), DOM simulado; CI y físico pendientes. |
| MET-009 | Sustituciones nutricionales | Comparar alternativas de biblioteca y cantidades con energía y macros declarados; ejemplo arroz/papa. Sin modificar dieta/ingesta. | No inferir macros ausentes, alergias ni equivalencia clínica; bases compatibles, cantidades y no mutación. Complejidad media. | Alta; aprobada, pendiente de revisión de solapamientos e implementación permitida. |
| MET-010 | Buscadores y filtros de historial | Encontrar sesiones por fecha, rutina, modalidad, distancia, ejercicio/medición según vista. Ejemplo carreras exteriores de noviembre. | Mantener historial completo, paginación, aislamiento y filtros reversibles; no escribir ni alterar vistas bloqueadas. Complejidad baja-media. | Alta; aprobada, pendiente. |
| MET-011 | Compartir lista de compras | Copiar texto de lista vigente a elección explícita; ejemplo ingredientes y cantidades pendientes. Sin enviar automáticamente. | Confirmar revisión vigente, datos y cantidades exactas, cancelación y clipboard no disponible; no revelar otra cuenta. Complejidad baja. | Alta; aprobada, pendiente. |
| MET-012 | Calculadora de ritmo Running | Cálculo local de ritmo, tiempo y parciales; horas/minutos/segundos; ejemplo 10 km en 50 min = 5:00/km. | Unidades, redondeos, cero/inválidos, parciales sin confundir cálculo con pronóstico. Sin cambiar sesiones. Complejidad baja. | Media; aprobada, pendiente. |
| MET-013 | Ayuda contextual | Explicaciones optativas en controles existentes (RIR, volumen, ritmo, 1RM, macros, recuperación). | No duplicar definiciones ni prescripción clínica; verificar legibilidad, accesibilidad y ausencia de cambios en cálculos. Complejidad baja. | Media; aprobada, pendiente. |

Orden acordado: MET-008, 009, 010, 011, 012, 013. Revisar funcionalidades existentes antes de añadir, no duplicar motores ni fuentes. Mantener cambios pequeños y reversibles; cada bloque debe distinguir prueba dirigida, CI, aceptación real y publicación. Próximo: continuar optimización móvil en superficies permitidas, después sustituciones nutricionales. Avisar cuando convenga cambiar de chat sin afirmar un contador exacto.

## Evidencia del ciclo de usabilidad — 7/12/2026
La rama auxiliar draft/metele-import-calendar-polish-v12 queda en 81267dd72d9285d8ee310ecb45083ed1f11e1e5b, 18 commits por delante de eb37f26, sin CI propia. No promover ni publicar. MET-008: teclados de Running/deporte/nutrición 58b7f64, teclado onboarding y objetivos táctiles de menú/compras 02f28e2 (30 onboarding, 75 menú con previas). MET-009: 11ba6d7, comparación de energía con biblioteca y macros, sin escrituras, 103 aserciones de menú incluidas previas. MET-010: 4dc3a2b Running (22), d2d4dce deporte (21); Gym pendiente de superficie definitiva, no duplicar laboratorio. MET-011: 7317c08 copia explícita de texto de lista vigente, alternativa manual, 120 aserciones de menú incluidas previas; sin envío externo ni categorías inventadas. MET-012: c1a0b53 calculadora de tiempo/ritmo/parciales, 33; no cambia metas ni registros. MET-013: 81267dd ayuda contextual en Running/Nutrición/Deporte, 36 aserciones; Gym (RIR, volumen, 1RM) y recuperación pendiente de completar donde permitido. Las cifras corresponden a pruebas aisladas con fixtures sintéticos/DOM simulado y, cuando se indica, incluyen comprobaciones anteriores: no sumar como suite única, no afirmar Chromium, CI o aceptación física. Las seis mejoras tienen implementación inicial en las superficies permitidas; no declarar cierre global. Continuar desde [maestro actualizado](METELE_CONTINUIDAD_2026-12-07.md).


## Ampliación aprobada — 7/12/2026, segundo ciclo
El propietario aprobó las seis propuestas y pidió comprobar primero la calculadora de discos de Gym PRO, seguir puliendo lo existente y evitar duplicaciones. No es autorización de despliegue, migración, cambios de ramas protegidas, escritor coordinado, Home/navegación bloqueados ni otros controles explícitos.

| ID | Propuesta | Alcance, beneficio y dependencia | Estado |
|---|---|---|---|
| MET-014 | Discos con existencias limitadas | El motor original gym84.mjs:plates y gym84_lab.mjs:toolPanel ya calculan discos por lado, pero suponen disponibilidad ilimitada. Mejorar ese mismo comportamiento con pares reales por peso, sin exceder objetivo, conservar modo original, sin cierres ni cambios de carga automáticos. Complejidad media, casos sin discos, pares insuficientes, redondeo y límites. Integración solo donde autorizada, no modificar originales V10.6. | Aprobada; pendiente de revisión de integración PRO y controles vigentes. |
| MET-015 | Comparador Running | Dos registros de historial nativo, diferencias descriptivas; no calcular duración comparativa con distancias distintas ni ritmo/FC/RPE entre modalidades o tipos distintos. Ausencia explícita, sin escrituras. | Implementación inicial [028e720](https://github.com/CabreraFelipe/asia-2027/commit/028e72035a83bf36cd8790e36665bad7a35de4e5); 22 comprobaciones dirigidas V8/DOM simulado PASS, no CI. |
| MET-016 | Recetas según ingredientes | Selección explícita de nombres exactos de ingredientes de recetas guardadas, coincidencias y faltantes, conservar bases; no inferir cantidades suficientes, equivalencias ni alergias. Complejidad baja-media; solo consulta. | Implementación inicial [ccec6db](https://github.com/CabreraFelipe/asia-2027/commit/ccec6dbcb5bb427cc740c55062bfac46bc8a3e2b); 152 aserciones suite dirigida adaptada (incluye previas), PASS; sin CI. |
| MET-017 | Gimnasio ocupado | Reutilizar catálogo unificado 1178 y fichas técnicas revisadas; candidatos según equipo y patrón/músculos realmente verificables, no sustitución automática, sin nuevo escritor. No considerar coincidencia de músculo una equivalencia. Complejidad media. | Aprobada; pendiente revisión de datos y superficie permitida. |
| MET-018 | Ficha deportiva | En comparación nativa por perfil y condiciones, añadir fecha de mejor marca, empates, recuento y tipos sin registro. No crear un segundo motor ni combinar condiciones. | Implementación inicial [ae3320c](https://github.com/CabreraFelipe/asia-2027/commit/ae3320c3cb21ba5051f32f6948fee6415a75493d); 18 comprobaciones dirigidas de UI/DOM simulado PASS, no CI. |
| MET-019 | Logros personales | Derivar hitos verificables de registros nativos, sin escribir otra historia ni penalizar descanso, distinguir fuentes. Primera fase en superficies permitidas; no Home bloqueado. Complejidad media. | Aprobada; pendiente de revisión de métricas existentes. |

Consolidación anterior: dff8231 adapta pruebas Chromium Running/Deporte; 2a94be4 corrige asignación semanal importada y fixture, aún no ejecutado en navegador. Ejecuciones dirigidas adaptadas sobre 2a94be4: Nutrición 132/132, recuperación semanal 35/35. No sumar con suites posteriores. Candidato auxiliar actual ae3320c3cb21ba5051f32f6948fee6415a75493d; 23 commits por delante de eb37f26, 21 archivos modificados; CI exacta sin ejecuciones (consulta por SHA). El candidato estable eb37f26 permanece congelado. No se ha accedido a datos reales ni desplegado ni utilizado Codex. No presentar estas pruebas como suite oficial ni como aceptación física. Siguiente: revisar alternativas del catálogo y logros nativos; preservar prioridad de CI/piloto. No reintentar operaciones bloqueadas.


### Continuación del segundo ciclo — 7/12/2026
- MET-019: ya existe Mis hitos y medidas corporales (features896.js). Ampliación del parche generado V12, sin tocar original: [e2b0101](https://github.com/CabreraFelipe/asia-2027/commit/e2b01011032d2dcc5ee85a90be3006be3f9a6d2c). Hitos de carreras, kilómetros acumulados, sesiones y primera medición deportiva, solo registros validados y no futuros, sin escritura ni rachas. 12 comprobaciones dirigidas PASS sobre fuente original con parches aplicados y dominios reales en V8; no CI.
- MET-017: alternativas53 y gym53.js ya implementan sustitución explícita de sesión. Se conserva ese flujo, se añade consulta en catálogo existente: [e398d54](https://github.com/CabreraFelipe/asia-2027/commit/e398d548d39bbc6de0b3abcadf505d6f64336922). Muestra alternativa original cuando existe y fichas de fuerza revisadas con todos los grupos declarados del ejercicio de referencia y equipo exacto confirmado. No afirma equivalencia de patrón, no aplica sustitución, no escribe, no cambia cargas. Equipamiento de alternativa histórica debe verificarse por usuario. 34 comprobaciones dirigidas, incluidas previas de navegación del catálogo, V8/DOM simulado PASS con 391 entradas reales del catálogo estático. No se probó Chrome ni paquete integral.
- MET-014 sigue pendiente de revisión de integración de Gym PRO; no duplicar calculadora ni modificar V10.6. No ampliar alcance mientras falta validación. Candidato auxiliar e398d548d39bbc6de0b3abcadf505d6f64336922, 25 commits sobre eb37f26, 25 archivos modificados. CI por SHA: 0 ejecuciones. No desplegado, no datos reales, no Codex, ramas protegidas y candidato verde intactos.


### Cierre de implementación inicial de las seis propuestas — 7/12/2026
- MET-014: ampliada la calculadora de discos existente de Gym PRO en el parche de generación V12, sin modificar gym84.mjs ni gym84_lab.mjs originales. [046d038](https://github.com/CabreraFelipe/asia-2027/commit/046d038739d24740db83832b8034f7299b37dac0). Modo ilimitado conservado; modo opcional de cantidades físicas totales por peso, utiliza pares completos y elige la carga máxima que no supere el objetivo, minimizando discos. No guarda inventario ni cambia cargas de sesión. 1437 aserciones dirigidas PASS en V8 (704 casos de oráculo exhaustivo de inventario pequeño con dos aserciones por caso, compatibilidad, validación e interfaz simulada). No CI integral ni prueba Chromium. Conservada la infraestructura de paridad de los módulos existentes; no se ejecutó paquete ni desplegó.
- Las seis propuestas MET-014 a MET-019 cuentan con implementación inicial. No declarar aceptación integral. Candidato auxiliar 046d038739d24740db83832b8034f7299b37dac0, 26 commits por delante de eb37f26, 25 archivos modificados, 0 eliminaciones, CI exacta 0 ejecuciones. Ramas protegidas y candidato estable sin cambios. Próximo: consolidación de regresiones y revisión de coherencia entre superficies permitidas, no ampliar alcance ni acumular cambios por inercia. Mantener bloqueos explícitos, no Codex, no publicación ni datos reales.


## Tercer ciclo de propuestas — 7/12/2026
El propietario prefiere seguir puliendo y aumentando capacidades diferenciadoras mientras no exista una versión desplegable autorizada. No supone autorización para eludir bloqueos ni para implementar una propuesta significativa sin delimitar y aprobar su alcance. Revisión de fuentes d8519e8: calculadora Running ya incluye parciales a ritmo constante; deporte ya compara marcas por protocolo exacto, superficie y lado; recetas ya tienen factor de porción y compras; Gym PRO ya tiene warmups y plates con inventario limitado; Running ya muestra cobertura de fechas de 14 días. Las propuestas reutilizan esos motores, no crean módulos o escritores nuevos.

| ID | Oportunidad, solución y ejemplo | Complejidad, riesgos y pruebas | Prioridad y estado |
|---|---|---|---|
| MET-020 | Estrategia de ritmo por tramos: ampliar calculadora Running existente para introducir tramos y ritmos o tiempos explícitos y comprobar suma frente a objetivo; ejemplo 10 km en 50 min con 5 km a 5:10 y 5 km a 4:50. | Media. Unidades, límites, redondeo, tramos incompletos, no sugerir intensidad automáticamente ni pronosticar marca; sin escritura. | Alta, pendiente de aprobación específica; V12 candidata. |
| MET-021 | Repetir una medición deportiva comparable: desde ficha de marcas, copiar explícitamente protocolo, tipo de prueba, superficie y lado al formulario nativo del mismo perfil; resultado siempre vacío y fecha de registro revisada. | Baja-media. Revalidar perfil y prueba, no copiar valor anterior, no guardar automáticamente; pruebas de cambio de perfil y cancelación. | Alta, pendiente; V12 candidata. |
| MET-022 | Preparación de comidas por tandas: ampliar recetas y menú existentes para revisar ingredientes para número de porciones elegido, mostrando cantidades/bases exactas y las no escalables por separado; ejemplo preparar cuatro porciones a partir de receta de dos. | Media. Reutilizar cálculo de porción y cantidades de compras, no inventar conversiones ni fechas de conservación ni modificar ingestas. | Alta, pendiente; V12 candidata. |
| MET-023 | Aproximaciones de fuerza con discos reales: consulta opcional que combina warmups y plates ya existentes, muestra cargas inferiores alcanzables y pares por lado; ejemplo objetivo 80 kg con barra y stock confirmado. | Media. No alterar motor de prescripción ni sesión activa, eliminar aproximaciones repetidas, indicar si objetivo no es alcanzable, conservar modo original, sin escrituras. | Alta, pendiente; V12 candidata. |
| MET-024 | Running previsto frente a registrado: ampliar cobertura nativa con minutos previstos por día y minutos de registros reales en columnas separadas; ejemplo 30 min previstos y 28 min registrados, sin afirmar que pertenecen a la misma sesión. | Baja-media. Sin registros no es incumplimiento; no sumar disciplinas, no vincular automáticamente sesiones; limitar período y respetar fechas y replanificación. | Media, pendiente; V12 candidata. |

Todo el alcance propuesto es local y no necesita IA conectada, nuevos servicios o migración. Revisión integral y aceptación física siguen pendientes. Priorizar correcciones ordinarias demostrables y, tras aprobación de alcance, bloques independientes pequeños. No reintentar operaciones restringidas.


### Tercer ciclo — primera implementación
El propietario respondió «Sigamos!» inmediatamente después de las cinco propuestas MET-020–024. Se interpreta como aprobación del alcance propuesto, no de nuevas superficies, permisos, despliegue o cambios de datos.
- MET-020 [7af3f61](https://github.com/CabreraFelipe/asia-2027/commit/7af3f617e073f32a75fda8341ee7353e20e7f99a): estrategia dentro de la calculadora Running existente, entre 2 y 12 tramos, ritmo o tiempo por tramo, acumulados y ritmo promedio ponderado; comparación de tiempo solo si coincide distancia total. Sin persistencia ni recomendación de intensidad. 41 nuevas comprobaciones y las 130 anteriores de UI Running, 171/171 dirigidas PASS.
- MET-021 [178c37b](https://github.com/CabreraFelipe/asia-2027/commit/178c37b3f2a4f491a32a007cff56f388eb157a85): repetir condiciones de grupo comparable en el formulario deportivo nativo, mismo perfil, protocolo, superficie, lado, fecha actual editable y resultado vacío. Revalidación de grupo y vista; confirmación para descartar resultado sin guardar. Sin escritura automática. 17 aserciones nuevas incluidas en las 83 dirigidas PASS de Deporte (35 medición, 15 móvil, 21 filtros, 12 ayuda).
- MET-022/023/024 pendientes. HEAD auxiliar 178c37b3f2a4f491a32a007cff56f388eb157a85, 30 commits sobre eb37f26, 0 detrás, 25 archivos modificados solo en staging/source. CI exacta 0 ejecuciones; pruebas adaptadas V8 y DOM simulado, no aceptación integral. Se mantienen restricciones y prioridad de Preview autorizada.


### Tercer ciclo — Meal Prep
- MET-022 [ffbc2fe](https://github.com/CabreraFelipe/asia-2027/commit/ffbc2fe75b94dc19fbe951850edec4c484c5e059): preparación de 1 a 50 porciones de una receta guardada desde el planificador nutricional existente. Reutiliza biblioteca validada y fracciones exactas del motor de compras. Solo escala bases explícitamente numéricas en g, kg, ml, l o unidades; conserva texto y multiplicador exacto cuando la base necesita revisión; no convierte unidades, no infiere cantidades, no modifica recetas/ingestas, no indica conservación ni alergias. Invalida controles obsoletos y resultados al cambiar campos, cerrar la herramienta o cambiar la biblioteca. Suite dirigida de Nutrición 187/187 PASS, 35 comprobaciones nuevas (incluidas regresiones de interfaz); ejecución adaptada en V8 con DOM simulado, no navegador ni CI integral.
- Pendientes MET-023 (aproximaciones con discos disponibles) y MET-024 (previsto frente a registrado). HEAD auxiliar ffbc2fe75b94dc19fbe951850edec4c484c5e059, 31 commits sobre eb37f26, 0 detrás, 25 archivos modificados únicamente bajo staging/source; CI exacta 0 ejecuciones. Ramas protegidas intactas; no despliegue, datos reales ni cambios de permisos.


### Tercer ciclo — aproximaciones de fuerza
- MET-023 [b7d49ca](https://github.com/CabreraFelipe/asia-2027/commit/b7d49cace7827e6ed0332802f8fb0bd6c8766da3): consulta desde la calculadora de discos existente Gym PRO. Reutiliza warmups y plates; calcula escalones inferiores alcanzables con pares de discos, omite duplicados e informa si la carga de trabajo no es alcanzable o no hay escalones. No altera prescripción ni añade series, no guarda datos. 2297 comprobaciones dirigidas PASS, de las cuales 777 nuevas de aproximaciones y 1520 anteriores de cardio, selección, historial y discos. Fuentes generadas en V8 y DOM simulado; sin paquete integral/Chromium ni validación física.
- MET-024 pendiente. HEAD auxiliar b7d49cace7827e6ed0332802f8fb0bd6c8766da3, 32 commits sobre eb37f26, 0 detrás, 25 archivos modificados únicamente bajo staging/source; CI exacta 0 ejecuciones. Ramas protegidas y V10.6 intactas. No despliegue, migración, datos reales ni cambios de permisos.


### Tercer ciclo — Running previsto y registrado
- MET-024 [4a50464](https://github.com/CabreraFelipe/asia-2027/commit/4a50464f924cf1cb1b4cb0a256bd086bea3661b5): amplía el seguimiento existente con comparación descriptiva de los últimos 14 días completos. Motor compartido con coverage, cuyo contrato anterior se conserva. Unión de fechas de planificación efectiva y registros, duración prevista en minutos y duración real agregada en segundos, sin inferir cumplimiento ni relacionar automáticamente las sesiones. Excluye hoy y fechas futuras, respeta reemplazos del plan y no escribe datos. Interfaz real en tabla semántica, no gráfico. 207/207 comprobaciones dirigidas PASS (36 nuevas y 171 previas), incluidas replanificación, cambio de año, ausencia de registros, fechas sin plan, y render simulado. Sin paquete integral/Chromium ni validación física.
- MET-020 a MET-024: implementación dirigida completada; falta aceptación integral. HEAD auxiliar 4a50464f924cf1cb1b4cb0a256bd086bea3661b5, 33 commits sobre eb37f26, 0 detrás, 26 archivos modificados únicamente bajo staging/source; CI exacta 0 ejecuciones. No despliegue, migración, datos reales, cambios de permisos ni ramas protegidas. Mantener el candidato estable y priorizar validación autorizada del conjunto.


## Cuarto ciclo propuesto — 7/12/2026
El propietario desea seguir mejorando capacidades mientras no se resuelva la entrega de Preview. Revisadas las fuentes de 4a50464: progress818/progress54 ya comparan períodos generales cerrados; recovery819 ya muestra carga muscular clásica por ventanas de 7 días; Gym PRO ya compara sesiones y tiene catálogo de grupos principales; sport1177 agrupa mejores marcas por condiciones; nutrition817 permite calcular receta por 100 g de peso cocido declarado; nutrition-menu compara energía equivalente y factores de porción. No duplicar esos motores. Nuevas propuestas delimitadas a consultas nativas, sin IA ni escritura:

| ID | Propuesta y ejemplo | Alcance, límites y pruebas | Estado |
|---|---|---|---|
| MET-025 | Auditoría comparativa de rutinas Gym PRO. Elegir dos rutinas guardadas y ver ejercicios exclusivos/comunes, series previstas totales y series por grupos principales declarados (p.ej. torso A vs torso B). | Reutilizar validateGym, catálogo y editor existente; solo plantillas, no actividad real ni dosis óptima. Una serie puede pertenecer a varios grupos; no sumar grupos como total; indicar sin clasificación y variantes por ID, no inferir equivalencias. No tocar editor, persistencia ni reemplazo clásico/PRO. | Alta, pendiente aprobación específica. |
| MET-026 | Evolución Running por períodos equivalentes. Ampliar el resumen de siete días con 7/14/28 días completos frente al período anterior, por modalidad y tipo elegido: distancia, tiempo, frecuencia, ritmo ponderado y cobertura de registros. | Reutilizar agregación nativa metrics; no mezclar cinta/pista/exterior en comparación de ritmo, no inferir mejora causal, datos faltantes o falta de entrenamiento; períodos sin registro no equivalen a cero rendimiento. No cambiar objetivos ni calendario. | Alta, pendiente. |
| MET-027 | Evolución de mediciones deportivas comparables. Dentro de la ficha de rendimiento, abrir serie temporal de mejores intentos por fecha del grupo ya validado; tabla accesible y gráfico opcional si es viable. | Reutilizar agrupación exacta perfil/prueba/unidad/protocolo/superficie/lado de metricComparisons y lógica de mejor intento diario. Sin unir grupos, extrapolar tendencias, inventar puntos, sugerir pruebas máximas ni guardar. Cobertura de empates, una sola fecha, valores precisos y cambios de perfil. | Alta, pendiente. |
| MET-028 | Comparar fichas alimentarias en una base común explícita. Desde sustituciones, comparación de 100 g con 100 g, 100 ml con 100 ml o una unidad con una unidad según bases numéricas válidas. Ejemplo: ficha de yogur 125 g vs 200 g normalizadas a 100 g. | Reutilizar library y reglas de lectura de base de Meal Prep. Convertir solo unidades de la misma dimensión si la relación es exacta, no mezclar peso/volumen/unidades ni deducir peso cocido. No tratar ausencia de macro como cero, no comparar unidades de tamaño no comparable sin advertencia. No declarar producto saludable/seguro ni cambiar dietas. | Media-alta, pendiente. |

Orden recomendado: MET-027, MET-026, MET-025 y MET-028. Todas las propuestas requieren aprobación de alcance; si se detecta funcionalidad equivalente, extenderla o descartar, no duplicar. No ampliar superficies bloqueadas ni solicitar Codex. Preview sigue prioridad de entrega; ninguna prueba dirigida sustituye CI, aceptación física o restauración. 
