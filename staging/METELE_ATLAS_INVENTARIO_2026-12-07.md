# Metele V12.0 — inventario del Atlas y matriz de entrega

Fecha de corte: 7/12/2026. Candidato exacto: bd501dc06d27da9b150fad79835ce1ed2c0c463b. Documento de preparación, NO Atlas PDF ni aceptación de producto. Sin capturas del candidato. Las cinco pestañas de V10.6 son Inicio, Dieta, Gym, Salud y Progreso (index.html); el empaquetado V12 añade superficies y puede reordenarlas. Verificar jerarquía final en navegador autorizado, no inventarla.

## Inventario de superficies y estados para el Atlas
D = fuente existente con revisión dirigida de algún flujo; P = parcial o pendiente de integración/aceptación; I = componente aislado; R = restringido, no alterar ni rodear; O = original a conservar, pendiente paridad dinámica. Estas etiquetas pueden coexistir y no certifican funcionamiento global.

| ID | Área | Páginas, subpáginas o estados a representar | Fuente de referencia (nombres de archivo; ruta src/ bajo V11.42 salvo original raíz) | Evidencia/estado |
|---|---|---|---|---|
| A01 | Acceso | Bienvenida, primer ingreso exclusivamente con Google, verificación automática, sesión recordada y reapertura automática mientras sea válida, acceso confirmado, recuperación de cuenta Google y errores; sin frase ni contraseña adicional | web/index.html, web/entry.js, managed-entry1153.mjs | R/P |
| A02 | Bienvenida inicial | Intro, tutorial pasos 1–5 y sexto condicional de feedback, anterior/siguiente, saltear, finalizar, reabrir | metele-welcome-v12.mjs, metele-welcome-ui-v12.mjs | I; sin montaje ni decisión persistida |
| A03 | Inicio | Tu día, objetivos, progreso, balance, orientación, recordatorios, recuperación y accesos rápidos | index.html, v42.js, personal822.js, metele-quick-actions-v12.mjs | O/R; acciones rápidas motor aislado |
| A04 | Perfil y apariencia | Nombre, avatar, preferencias de indicadores, accesos rápidos, densidad, personalización y cuenta | profile100.js, personal822.js, layout541.js, metele-portraits.mjs, build.mjs | O/P/R; cinco SVG preservados, PNG/retratos pendientes |
| A05 | Metas | Crear/editar, seleccionar principal, estado y fecha; cierre, extensión, bloqueos futuros, reflexión e indicadores, historial filtrado | goals101.js, metele-goal-lifecycle-ui-v12.mjs, metele-goal-review-v12.mjs, metele-goal-history-v12.mjs | D/P; guardado integral pendiente |
| A06 | Plan personal | Meta, fuerza, Running, nutrición opcional, semanas del borrador híbrido, revisión y aplicación | onboard1176-ui.js, onboard1176.js | D/P |
| A07 | Dieta | Registro diario, objetivos, comidas, detalle de ingesta, alternativas y evaluación | index.html, nutrition52.js, nutrition103.js, v44.js | O/R/P |
| A08 | Biblioteca nutricional | Alimentos favoritos, fichas, recetas, ingredientes, búsqueda y registros PRO | nutrition52.js, nutrition827-ui.js, nutrition827.mjs, food-lookup.mjs | O/P/R |
| A09 | Planificar comidas | Estrategia de referencia, alternativas por comida, comparación de menús, validación, limpiar borrador | nutrition-menu-ui.js, nutrition-menu.js | D |
| A10 | Herramientas nutricionales | Sustituciones por energía, búsqueda por ingredientes, Meal Prep y porciones, compras por día/semana/rango, omisiones, checklist y texto para copiar | nutrition-menu-ui.js, nutrition-shopping-v12.mjs | D; no registra consumo |
| A11 | Importar dieta | Seleccionar PDF/foto, consentimiento, análisis, guía de pendientes, edición, vista previa, asignación semanal y calendario, revisión de guardado | document-import-ui.js, document-plan-import.mjs, document-diet-plan.mjs | D/P; proveedor real y escritor pendientes |
| A12 | Seguimiento dieta importada | Fecha, menús previstos, alternativas, seguimiento declarado, compras, guardado | document-import-ui.js, document-diet-plan.mjs | P; integración y persistencia por validar |
| A13 | Hidratación | Registro de agua, meta personal, historial, avisos y accesos en Inicio/Gym/Nutrición | water52/waterHistory880 (contratos documentados), metele-quick-actions-v12.mjs | O/R/P; meta/avisos/integración pendientes; fuente única |
| A14 | Gym clásico | Rutina del día, ejercicios, series, repeticiones, carga, RIR, aproximaciones, superseries, cronómetro, cardio, historial y análisis | index.html, gym53.js, gym571.js, gym826-ui.js, adaptive823.js | O/R |
| A15 | Gym PRO | Biblioteca, editor, sesión activa, series, descanso, finalización, métricas, historial y comparación, transición clásico/PRO | gym84.mjs, gym84_lab.mjs, active812-ui.mjs, history810-ui.mjs, metele-gym-active-parity-v12.mjs | O/P/R; escritor único/paridad |
| A16 | Consultas Gym | Progresión por evidencia, discos por lado y stock limitado, aproximaciones alcanzables, calculadoras, técnica y registros incompletos | metele-pro-progression-v12.mjs, tests/patch-pro-cardio-v12.mjs | D/P; consulta, no cambia sesión |
| A17 | Cardio | Activación por día, antes/después por rutina, modificación de un día, no mostrar si no previsto | parche PRO y contratos de continuidad | P; comprobar integración real y precedencia |
| A18 | Catálogo | Búsqueda, filtros, fichas revisadas/no revisadas, gimnasio ocupado y alternativas sin equivalencia | catalog1178-ui.js, catalog1178.template.js | D; catálogo completo empaquetado pendiente |
| A19 | Importar rutina | PDF/foto, consentimiento, ejercicios existentes/nuevos, series, repeticiones, descanso, cardio, plantillas y programación opcional | document-import-ui.js, document-plan-import.mjs | D/P; proveedor y guardado real pendientes |
| A20 | Running | Resumen 7 días, objetivo, registro, historial filtrado, comparación, calculadora/parciales, estrategia por tramos, bloque, nutrición opcional, recuperación, previsto frente a registrado, próximas sesiones | running1174-ui.js, running1174.js | D/P; guardado coordinado y navegador |
| A21 | Deporte | Perfil, eventos, plan de hasta 4 semanas, reducción futura, registro, medición, protocolo, ficha de marcas, evolución por fecha, repetir medición, biblioteca y filtros | sport1177-ui.js, sport1177.js | D/P |
| A22 | Agenda | 14 días, fecha y navegación, previsto/registrado/eventos, fuente PRO desconocida, coincidencias y recuperación | calendar1198-ui.js, calendar1198.js | D/P; navegación asíncrona física |
| A23 | Salud | Apple Salud, actividad por fecha, registro manual, comparación/conciliación, otras fuentes, Coach Salud, novedades | index.html, health828-ui.js, health-source-ui.mjs, health-ingestion-v12.mjs | O/R/P; no datos remotos reales |
| A24 | Bienestar y recuperación | Sueño, fatiga, recuperación percibida, recuperación muscular, cobertura semanal, ausencias | recovery819.js, metele-weekly-recovery-v12.mjs | D/O/P |
| A25 | Progreso | Peso, Xiaomi S400, composición, gráficos, estadísticas, historial por fecha, comparaciones por período, informe inteligente | index.html, progress54.js, progress818.js | O/R/P; 18 indicadores Xiaomi a preservar |
| A26 | Fotos | Historial visual, comparador, privacidad, recuperación de imágenes | progress54.js, store84.mjs | O/R; paridad y respaldo pendiente |
| A27 | Logros | Mis logros, hitos, medidas y registros de Running/Deporte derivados | v44.js, features896.js y parche documentado | O/P; no duplicar historia |
| A28 | Vacaciones | Período, mantenimiento flexible, rutina opcional, sustitución del apartado antiguo | v44.js, continuidad V12 | O/R/P; reemplazo autorizado pendiente de vía permitida |
| A29 | Informes | Semanal, carga, nutrición, Running, Gym separado, recuperación, peso, composición, revisión y exportación; informe privado de meta | metele-weekly-report-v12.js/css, metele-goal-pdf-v12.mjs, metele-goal-lifecycle-ui-v12.mjs | D/P; PDF real y render pendientes |
| A30 | Coach | Conversación, consulta y contexto, planificación híbrida, intake, propuestas y revisión, aceptación o descarte, cuota y estado no disponible | coach-conversation1185-ui.mjs, coach-hybrid1188-ui.mjs, coach-intake11991-ui.mjs, coach-actions1179-ui.js, coach-bundle1180-ui.js | P/R; proveedor/presupuesto y escritor |
| A31 | Avisos | Recordatorios locales, tipos y horarios, zona horaria, permisos, suscripción, agenda, estado y preferencias | reminders821.js, reminders845.js, notification-calendar-v12.mjs, notification-browser-v12.mjs | D/P; recepción física no comprobada |
| A32 | Datos y cuenta | Estado local, diagnóstico, exportaciones, respaldo cifrado, recuperación, sincronización, conciliación y borrado explícito cuando corresponda | index.html, migration88-ui.mjs, restore811-ui.mjs, restore846-ui.mjs, model84.mjs, store84.mjs | O/R/P; G05 y 12 módulos |
| A33 | Ayuda | Guía de uso original y ayudas contextuales, unidades y conceptos | help.js, Running/Deporte/Nutrición UI | D/O/P |
| A34 | Reportes y sugerencias | Acceso previsto, tipo error/mejora, texto contextual, captura, revisión, cancelar/descartar; revisión propietaria, análisis IA, decisión | metele-feedback-contract-v12.mjs, metele-feedback-ui-v12.mjs, metele-feedback-review-ui-v12.mjs | I; solo metadatos, informe simulado, no transporte/IA/roles/decisión real |

Los 34 IDs agrupan superficies y recorridos, NO son 34 rutas ni total definitivo de pantallas. Cada lámina debe indicar el ID, estado (captura real solo cuando verificada, maqueta si no), fuente exacta, propósito, acceso, campos y unidades, acciones, error/ausencia/cancelación, efectos sobre datos, dependencias, casos de prueba y pendiente. Estados de cuenta y formularios sensibles solo con datos ficticios. Pantallas de propietario y usuario diferenciadas. No afirmar navegación final del candidato a partir de index.html original. Mantener cinco SVG originales; no inventar arte definitivo. Voseo natural en todo el Atlas.

## Matriz de evidencia de entrega
| Bloque | Evidencia actual | Condición de cierre |
|---|---|---|
| Integridad Git | 1293 blobs idénticos, 35 modificados, 9 añadidos, 0 eliminados respecto a eb37f26; 94 adelante, 0 detrás; todos staging/source | Paridad dinámica de V10.6 y 110 originales/244 recursos en paquete exacto; no extrapolar CI histórica |
| Auditoría dirigida B1–B5 | Pruebas documentadas por SHA; correcciones 4f584f6, d57fd2f, 363f559, a7bc14b, 87cf7fd, bd501dc | Repetir suite nativa completa sobre exacto SHA; sin sumar reejecuciones como pruebas distintas |
| MET-030/031 | 231 aserciones aisladas sobre f34ca91; cinco módulos no montados y cuatro suites fuera de referencia directa del gate | Integración autorizada, estado por cuenta, consentimiento/archivo real, permisos propietario, agente y decisión manual; pruebas |
| MET-007 | Selección e invocación local con guardas, no montaje | Integrar rutas/preferencias nativas autorizadas |
| MET-025/026/028 | Propuestas aprobadas para revisión; esta consolidación no acredita implementación específica | Confirmar equivalencia existente o aceptación explícita de alcance; no sumar funciones automáticamente |
| Escritor único, Gym/Nutrición PRO | Consultas parciales y contratos | Paridad, guardado coordinado, sesión activa, reemplazo de clásico sin duplicar |
| Restauración de historia | Inventario real no autorizado/realizado | G05: inventario autorizado, copia cifrada aislada, 12 módulos IndexedDB, 18 indicadores, fechas/valores/fotos/gráficas/informes en vistas habituales; Salud remota excluida |
| Identidad, Home, acceso, hidratación, vacaciones | Parcial/restringido | Validación autorizada y aceptación de propietario |
| IA y notificaciones | Contratos, revisiones locales, mocks | Proveedor, consentimiento, permisos, cuotas, entrega real, privacidad; no enviar sin autorización |
| Rendimiento, idioma y accesibilidad | Pruebas dirigidas; revisión estática de 18 fuentes UI/informes y 9 raíz | G04 Windows/iPhone/Android, Chromium normal/lento, medición real, teclado/foco/lectores/legibilidad, eliminar residuos lingüísticos, validar PDF |
| Paquete y publicación | CI exacta 0 push/0 PR; verde solo eb37f26, no artefacto/huella exacta nueva | Gate autorizado, paquete/huella, revisión, piloto sintético autorizado, no migración/datos reales |
| Atlas | Inventario fuente aquí | Maquetas identificadas, posterior cotejo con capturas verificadas, cobertura de flujos y estados |
| Congelamiento V12.0 | NO autorizado ni alcanzado | Todos los criterios de aceptación y decisión expresa del propietario |

## Regla de continuidad
Caso 21665424 y reglas GitHub son restricciones independientes. No consultar soporte de nuevo sin pertinencia, no pedir más Codex, no ZIP/ejecutor alternativo, no cambiar permisos/ramas/workflows/disparadores, no desplegar/migrar ni usar datos reales. Priorizar resolución autorizada y no acumular cambios de bajo impacto. Atlas preliminar de maquetas puede documentar el estado actual sin simular una ejecución; Atlas final requiere contrastar paquete navegable. Siguiente bloque: elaboración del Atlas documental con fuentes e inventario anteriores y estados explícitos. No declarar auditoría cerrada en sentido integral ni congelar.

### Aclaración del propietario posterior al Atlas
El ingreso y la reapertura habituales de Metele deben funcionar únicamente con la cuenta de Google, también en otro dispositivo, sin pedir creación, repetición o ingreso de una frase de cifrado ni contraseña adicional de Metele. A01.03 y A01.04 representan verificación automática y acceso confirmado, no pasos adicionales. La recuperación del acceso usa Google. El cifrado de datos y la protección de archivos históricos o respaldos independientes pertenecen a G05, no al flujo de inicio de sesión; no se promete recuperar archivos antiguos sin la protección necesaria. No borrar ni crear un perfil vacío automáticamente para resolver un fallo de acceso. El PDF corregido en el chat mantiene 80 páginas y sustituye textos de las páginas 5, 6 y 71. Son maquetas, no evidencia de funcionamiento. Acceso/encabezado continúan restringidos y la aceptación física pendiente; no se modifica el código ni se habilita ninguna operación bloqueada.


Aclaración posterior del propietario: el login ilustrado en A01 corresponde al primer acceso o reautenticación necesaria, no a cada apertura. Reapertura habitual con sesión válida/renovable: acceso automático a cuenta correcta, sin volver a elegir Google. Logout explícito y revocación se respetan; no se guardan contraseñas. F19 verifica este requisito. No implica montaje aprobado.


## Cotejo de integración posterior al piloto local — 9/12/2026

Corte documental posterior a la aceptación visual del propietario y diagnóstico local fix3. Base remota de fuente d1dc6c6b70f19a4b0928ea2615c3790cbef0682b; paquete local corregido no disponible directamente en Git (huella comunicada en maestro, checkpoint local). Este cotejo no sustituye G04/G05 ni declara cierre de la auditoría. Evidencia: inventarios locales comunicados por propietario (121 fuentes, 334 archivos de paquete; 57 ausencias por nombre, 43 sin indicios por símbolo, 5 coincidencias por símbolo, 9 revisión manual); lectura del constructor remoto tests/build.mjs (en particular líneas 59–68, 112–123, 156–195, 196–212, 238–242, 275–286) y de los puntos de montaje de las UIs seleccionadas. Ver [maestro actualizado](METELE_CONTINUIDAD_2026-12-07.md) para resultados y restricciones exactas. El constructor y las UIs indican montaje previsto, no ejecución verificada de todos los controles de fix3.

| ID | Evidencia de integración / discrepancia | Criterio siguiente de aceptación sintética |
|---|---|---|
| A01 | Shell existente; sesión Google y legado requieren aceptación; acceso restringido | Alta, reapertura, cierre/cambio de cuenta; nunca frase habitual, sin datos ajenos |
| A02 | MET-031: dos fuentes sin archivo ni símbolos en fix3; ausencia visual reportada; no confundir con A06 | Primera bienvenida, saltear/finalizar/reabrir, persistir decisión por cuenta |
| A03 | Home original con parches; MET-007 sin archivo/símbolos y ausencia visual reportada | Accesos reales, estado activo, preferencias por cuenta, no acciones obsoletas |
| A04 | Parches de perfil y avatar en build; metele-portraits.mjs ausente por nombre/símbolos, no prueba ausencia total de avatar | Perfil, nombre, avatar, preferencias; activos aprobados y persistencia por cuenta |
| A05 | Contrato de historial generado; build copia módulos e incluye script lifecycle; UI depende de host y persist | Alta, cierre, extensión, revisión e informe; conservar eventos y vigencia |
| A06 | onboard1176.js/UI copiados y script incluido; UI agrega Configurar un plan personal a home42 | Borrador, descartar, previsualizar, aplicación autorizada; no sustituye A02 |
| A07 | Original y parches nutricionales; política de metas propias en constructor | Cuenta sin objetivos no recibe prescripción ajena; registro y paridad |
| A08 | Original/PRO; food-lookup.mjs sin indicios en paquete local | Biblioteca y búsqueda, origen de datos, receta y guardado autorizado |
| A09 | Motor/UI de menús copiados y scripts incluidos; UI monta en nutrition103 si dependencias presentes | Comparar, cantidades, biblioteca vigente, cancelar y no registrar consumo |
| A10 | UI nutricional montable; nutrition-shopping-v12.mjs localizado por símbolos 2/2, no archivo | Porciones, sustituciones, Meal Prep, compras y copia, sin duplicar datos |
| A11 | UI importación copiada e incluida; contratos dieta/importación integrados en extras830; transporte/inspector/proveedor sin indicios | Fuente sintética, consentimiento, errores, revisión semanal; sin proveedor real hasta autorización |
| A12 | Mismo contrato y UI; 11/11 símbolos dieta, sin prueba de persistencia | Día previsto, seguimiento, alternativas, compras, recarga por cuenta |
| A13 | Agua original; accesos rápidos no integrados; meta/avisos dependen del alcance restringido | Fuente única, objetivo personal, accesos coherentes y sin metas ajenas |
| A14 | Original en paquete; MET-ISO-001 confirmado en catálogo compartido y slotOK | Cuenta nueva vacía, propietario histórico operativo, preservar IDs y registros |
| A15 | Original PRO y parches; contratos paridad/inventario/escritor sin indicios; no implica ausencia de Gym PRO | Sesión activa, finalización y edición sin duplicación; escritor autorizado |
| A16 | metele-pro-progression-v12.mjs sin indicios; constructor aplica parches PRO, no equivale a ausencia de toda calculadora | Discos reales, aproximaciones y progresión; confirmar consumidor y datos utilizados |
| A17 | Build aplica patchCardioOrderV12 y patchProCardioV12; no implica aceptación | No cardio si no previsto, orden por rutina y override por día, preservar sesión |
| A18 | Constructor genera catalog1178.js con metadata y bibliotecas, copia/incluye UI; ausencias de plantilla/JSON esperables | Filtros, alternativas, ficha revisada/no revisada y catálogo general sin rutinas privadas |
| A19 | Contrato de rutina 7/7 símbolos; UI copiada/incluida; transporte sin indicios | Foto/PDF sintético o fixture permitido, revisión, cancelación, asignación propia; proveedor pendiente |
| A20 | Dominio concatenado en extras830 y UI incluida; UI monta details running1174 | Historial, filtros, comparador, calculadora, objetivos y retorno; guardado autorizado |
| A21 | Dominio concatenado en extras830 y UI incluida; panel sport1177 | Perfil, historial, eventos, medición, filtros, marcas y cambio de perfil |
| A22 | Motor/UI calendario copiados e incluidos; UI añade panel en calendario o training | 14 días, coincidencias, cambiar fecha y retorno, invalidación y fuente PRO desconocida |
| A23 | health-source-ui incluido y requiere grant; tres módulos avanzados sin indicios | Fuentes solo con permiso; estados ausente/no disponible, sin usar Salud remota real |
| A24 | Recuperación original y weekly-recovery incorporado por transformación (2/2 símbolos) | Cobertura y ausencias, no confundir falta de datos con cero, verificar semanal |
| A25 | Original y parches de tendencia; sin evidencia visual completa de gráfica/Xiaomi | 18 indicadores, fechas, gráficas, informes; G05 autorizado |
| A26 | Original; sin prueba de restauración de imágenes | Privacidad, comparador, fechas y paridad de archivos; G05 autorizado |
| A27 | Original e hitos documentados; integración local detallada no acreditada en inventario de ausencias | Hitos nativos, no duplicar registros, ausencia de datos personales ajenos |
| A28 | Build parchea v44 para limitar vacaciones históricas de referencia; sustitución nueva no acreditada | Período flexible propio, rutina opcional y ausencia de fechas ajenas; integración restringida |
| A29 | Build incorpora informe semanal JS/CSS y recuperación en v4; lifecycle/PDF de meta incluidos | Vista previa, impresión real, datos de cuenta, fechas, ausencia de datos, maquetación |
| A30 | Varios UI/contratos Coach copiados/incluidos; review aislado sin indicios, proveedor/presupuesto/escritor pendientes | Revisión y descarte, estado proveedor no disponible, sin ejecución/gasto no autorizado |
| A31 | Build parchea recordatorios locales y agenda; 15 módulos de notificación avanzada sin nombre/símbolos | Opt-in por cuenta, zona Uruguay, cancelación, no prometer push/entrega real |
| A32 | Shell, migración, recuperación y contratos originales; reconciliación/proyección/escritor sin indicios | G05: historia única, 12 módulos y 18 indicadores, sin datos reales hasta autorización |
| A33 | Ayuda original y ayudas contextuales en fuentes UI incluidas, no aceptación dinámica | Abrir/cerrar y volver, voseo consistente, teclado, accesibilidad |
| A34 | MET-030: tres fuentes sin archivo ni símbolos; ausencia visual reportada | Botón contextual, textos error/mejora, cancelar/captura; envío, roles, IA y decisión humana autorizados |

Prioridades y límites:
- P0: MET-ISO-001 bloquea aceptación multiusuario; no modificar de forma global slotOK ni ocultar rutinas como falsa solución de privacidad. No ejecutar sobre datos reales.
- P1: MET-030/031/007 y notificaciones/Vacaciones tienen evidencia de integración ausente o no acreditada; montaje y dependencias restringidos solo por vía autorizada. No copiar indiscriminadamente módulos al dist, ni habilitar servicios.
- P2: A09/A10/A18/A20/A21/A22/A33 son candidatos para aceptación sintética localizada de lo que ya se incluye, sin modificar navegación, escritura ni permisos; detectar defectos independientes y reproducibles antes de proponer cambios. A05/A06/A11/A12/A17/A19/A24/A29: evaluar lecturas y borradores permitidos, no aplicar operaciones restringidas. No repetir gate integral de fix3 ni pruebas ya superadas sin motivo.
- P3: G04 física (incluye doble scroll, controles técnicos, idioma rioplatense, foco, teclado, tamaños y render PDF) y G05 de recuperación autorizada. No acreditar aceptación por el mero montaje de un script.
- No se ejecutaron nuevas pruebas ni se modificó el código funcional en este cotejo. Las 34 filas están clasificadas a nivel de evidencia disponible, no verificadas de punta a punta. Siguiente trabajo: aceptación visual/funcional sintética de recorridos ya montables y permitidos, o una corrección independiente reproducible. Si una acción está bloqueada, registrar y continuar por vía autorizada, no recurrir a Kimi u otro ejecutor para sortearla.
