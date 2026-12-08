# Metele V12.0 — inventario del Atlas y matriz de entrega

Fecha de corte: 7/12/2026. Candidato exacto: bd501dc06d27da9b150fad79835ce1ed2c0c463b. Documento de preparación, NO Atlas PDF ni aceptación de producto. Sin capturas del candidato. Las cinco pestañas de V10.6 son Inicio, Dieta, Gym, Salud y Progreso (index.html); el empaquetado V12 añade superficies y puede reordenarlas. Verificar jerarquía final en navegador autorizado, no inventarla.

## Inventario de superficies y estados para el Atlas
D = fuente existente con revisión dirigida de algún flujo; P = parcial o pendiente de integración/aceptación; I = componente aislado; R = restringido, no alterar ni rodear; O = original a conservar, pendiente paridad dinámica. Estas etiquetas pueden coexistir y no certifican funcionamiento global.

| ID | Área | Páginas, subpáginas o estados a representar | Fuente de referencia (nombres de archivo; ruta src/ bajo V11.42 salvo original raíz) | Evidencia/estado |
|---|---|---|---|---|
| A01 | Acceso | Bienvenida de acceso, Google, desbloqueo, frase de cifrado, recuperación de cuenta y errores | web/index.html, web/entry.js, managed-entry1153.mjs | R/P |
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