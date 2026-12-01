# Metele — continuidad | 2026-12-01
## Estado verificado
- main: 061bb34dc3735d38dfd14eeb77f1054f34b63578 (V10.6), intacta.
- development/multiuser: a2b6ac3bcd9554417315a608a5cf9f7f3af06dc4 (commit 205). CI verde: PWA 46704902675, D1/R2 46704902861, fuentes 46704902754, Chrome normal y lento 46704902785. No equivale a aceptación física ni despliegue.
- draft/metele-avatars: 891ff45e2f2b2f70e4440bb4b92060922aa7c0c5. 20 diseños, 100 variantes previstas, 15 comprobaciones aisladas; manifest vacío. Faltan activos individuales y variantes, selector visual y carga propia cifrada. Rebasar sobre candidato verde y revisar antes de integrar.
- draft/personal-vacations: 4036d1b583618260420783af2dc2b531d760f2a7. 38 comprobaciones aisladas (15+11+12), últimas 12 con código nativo y parche de calendario en memoria, datos sintéticos. Pendiente prueba Node del paquete real, Gym PRO, persistencia cifrada, interfaz, recomendaciones completas y regreso al plan. No integrado.
## Decisiones
- Ver staging/METELE_BRIEF_MARCA_Y_ROADMAP.md: marca Metele, lema Por vos., wordmark metele., isotipo m., icono m. oscuro sobre claro. Punto separado. Paleta #0B1422 #152235 #FFB037 #F2F5FA #9BADC3 #FFBD55. Nombre/apodo sustituye Mi progreso; meta editable separada; avatar superior izquierdo y privado. No redibujar logos aprobados.
- Agrupar 4–5 mejoras coherentes por commit. Corregir regresiones, repetir pruebas y adelantar en ramas auxiliares. Confirmar CI por SHA con actions/runs?head_sha=; no depender del listado que filtra PR.
- Migración solo con autorización expresa: respaldo cifrado, inventario, restauración aislada, comparar hashes/registros y aceptación personal. V10.6 operativa. Preservar Asia 2027 y vacaciones 26/12/2026–07/01/2027, retorno 08/01/2027, rutina original, nutrición flexible, avisos y actividad true/false/ausente. Ver METELE_VACACIONES_Y_MIGRACION.md. No transferir credenciales ni inventar registros. Verificar Salud y servicios externos por separado.
## Próximo orden
1. Recursos aprobados de marca y avatares, variantes, revisión visual y pruebas; integrar en bloque aislado.
2. Vacaciones: persistencia, vista previa, calendario, PRO, recuperación, intensidad, equipo, avisos, aislamiento y restauración; no ejecutar un borrador.
3. Home, novedades y actualización segura, cierre/metas e informes, Coach y servicios reales, validación física y beta según brief. Conservar funcionalidades.
4. No modificar main, datos personales ni desplegar sin autorización. V12.0 no liberada.

## Roadmap maestro revisado — alcance obligatorio antes de V12.0
Esta matriz sustituye la lista resumida de pendientes, no los contratos detallados. Fuente: brief de marca, ROADMAP_RUNNING_V12, ROADMAP_RENDIMIENTO_DEPORTIVO_V12, contratos de paridad, acceso/Coach, importación, salud/wearables y notificaciones; decisiones recientes de vacaciones, migración y avatares. La CI verde certifica el candidato sintético, no la paridad completa ni proveedores reales. Estados conservadores.
| Bloque | Alcance y condición de cierre | Estado |
|---|---|---|
| Acceso y datos | Google habitual sin frase repetitiva, alta/recuperación, sesión persistente y revocación, protección de claves/KEK, cifrado, aislamiento A/B, sync y conflictos, restauración, continuidad offline; no afirmar E2EE exclusiva. | Base sintética validada; aceptación real pendiente |
| Marca y Home | 3 logos aprobados, punto separado, Por vos., paleta acordada, activos finales verificados, nombre/apodo donde decía Mi progreso, meta editable separada, cuenta regresiva de la meta elegida visible desde personalización; navegación y accesibilidad móvil sin eliminar controles V10.6. | Parcial |
| Avatares | Presets básicos e ilustrados, original de 20 personajes, variantes rubias/castañas/oscuras/rojizas/canas y diversidad según diseño, selector por personaje/variante, subir foto/logo propio, iniciales, borrado, privacidad, sync/restore. Logo muscular personal jamás heredado. | Básicos en candidato; recursos e integración pendientes |
| Metas y onboarding | Metas libres/múltiples, fechas opcionales, manual o IA; propuesta editable, aceptación única configura módulos seleccionados, rechazo sin cambios, countdown, no metas heredadas. | Parcial |
| Gym clásico y PRO | Paridad rutinas, series, cargas, fotos, descansos, pausa/reanudar/extender/omitir, sesión activa, historial y progreso; catálogo ampliado, ajustes futuros de Coach con vista previa, guardas y rollback. | Parcial; pruebas reales pendientes |
| Running | 5K/10K/media/maratón/personalizado, ritmo y unidades, exterior/cinta/pista, registros manuales, plan por nivel, progresión, recuperación, calidad, replanificación híbrida, métricas y Coach. Verificar corrección de formato reportado en UI. | Parcial |
| Rendimiento deportivo | Multideporte, posición, nivel, material editable (conos, tapas, bandas, mancuernas, etc.), capacidades, fuerza explosiva/pliometría, coordinación con partidos y Gym/Running, métricas y técnica. | Parcial |
| Nutrición | Dieta por cuenta, objetivos no impuestos, cálculo, menú/alternativas, comidas, adherencia sin ingesta inventada, alimentos/recetas, escáner, integración Open Food Facts, nutrición alrededor de entrenamientos. | Parcial |
| Catálogo multimedia | Biblioteca común, IDs estables, fotos y videos con fuentes/licencia verificada, técnica, alternativas y equipamiento. | Parcial |
| Importación de planes | PDF digital/escaneado o imagen, analizador real aislado, proveedor multimodal, cantidades ausentes explícitas, revisión y mapeo, alta/agenda Gym o dieta nativa, seguimiento y reversión. | Contratos y UI preparados; extracción real no habilitada |
| Vacaciones | Períodos propios, descanso/mantenimiento, disciplinas/equipo/tiempo, propuesta ligada a planes reales, eventos/PRO, nutrición flexible, avisos y retorno sin compensación; no alterar históricos. | Rama auxiliar, 38 comprobaciones aisladas; pendiente UI, persistencia, pruebas del paquete y ejecución |
| Coach IA | Proveedor real servidor (adaptador OpenAI existente, ruta no montada en piloto sintético), conversación inicial/manual opcional, memoria y contexto mínimo por consentimiento, acciones tipadas para metas/Gym/Running/deporte/nutrición/vacaciones, edición/rechazo/aceptación, CAS/idempotencia, cuotas/coste, límites y errores. No enviar salud/fotos sin permiso independiente, no afirmar que simulación sea inferencia. | Infraestructura y contratos preparados; conexión real pendiente |
| Salud y wearables | Conservar Apple Salud/Health Auto Export, evaluar puente HealthKit nativo iOS, Health Connect Android, relojes vía fuentes compatibles o APIs oficiales autorizadas Garmin/Fitbit/etc., importación y registro manual; permisos, revocación, origen, unidades, zona horaria, deduplicación, preferencias por métrica. Pasos, distancia, energía, FC/VFC, sueño, VO2, entrenos, peso según fuente; conservar Xiaomi e informes. PWA no lee directamente HealthKit. | Modelo/proyección y lectura de prueba; conectores reales pendientes |
| Notificaciones | Opt-in por cuenta/dispositivo, agenda individual, horarios/zona horaria, push real con cola/cancelación/dedupe, alertas descanso Gym clásico/PRO, pesaje, dieta, running, recuperación, revisiones y vacaciones. Prueba iPhone/Android, pantalla bloqueada, cierre, Watch si compatible. Permisos Salud independientes. | Entrega real pendiente |
| Novedades y PWA | Campana superior derecha, patch notes, leído/no leído sincronizado, mensajes importantes, detección de versión, actualización segura al reabrir o guardar, sin interrumpir sesión, no reinstalación ni borrado de caché/datos forzado. | Pendiente |
| Ciclo de metas | Aviso al vencer, extensión/cierre anticipado, criterios alcanzado/parcial/no alcanzado/no evaluable, informe reproducible con cobertura, métricas y fotos opcionales, IA solo consentida, archivo y PDF, meta nueva sin pérdida. | Cierre base existente; experiencia/informe completo pendiente |
| Migración personal | Inventario real en instalación iPhone exacta (no borrar PWA/Safari), respaldo integral cifrado y restauración comprobada, diarios, cuerpo, comidas, fotos, Gym clásico/PRO, memoria/conversaciones Coach, metas, calendario, preferencias, todos los módulos y almacenes adicionales; reconciliar ramas pendientes; Asia 2027 y vacaciones 26/12–07/01 con regreso 08/01, actividad y rutina originales. Salud/avisos externos requieren autorización propia; no copiar credenciales. Comparación de hashes y contenido, aceptación personal y coexistencia. No prometer descifrado sin frase/clave necesaria. | No ejecutada |
| Beta/lanzamiento | Paridad funcional y visual control por control de V10.6 con rediseño aprobado, Windows, PWA iPhone y Android, dos cuentas/dispositivos, backup y restore, servicios reales, permisos, auditoría privacidad/seguridad, términos, costes, pruebas reales de conectores, aprobación explícita. Solo piloto multiusuario validado según autorización; no main ni datos reales en sintético. | Pendiente |
### Plan de ejecución y dependencias
1. Cerrar personalización/Home y recursos gráficos, integrar en candidato verde por bloques de 4–5 cambios, ejecutar CI y corregir.
2. En paralelo preparar vacaciones, centro de novedades/actualización y cierre de metas en ramas auxiliares, sin mezclar gates.
3. Preparar conexión real de Coach IA e importación (secreto servidor, consentimiento, costes, analizador aislado) y Salud/wearables (adaptadores por plataforma, permisos), más push real; no activar proveedores o infraestructura sin autorización requerida. Trabajar en paralelo cuando no dependa de módulos aún inestables.
4. Cerrar flujos nativos, probar paridad, dispositivos físicos, restauración y seguridad; verificar requisitos de infraestructura, no asumir disponibilidad de tokens o APIs.
5. Migración explícita con datos autorizados a entorno apropiado, aceptación del propietario y beta cerrada. No ejecutar migración ni publicar por número de versión.
### Fuentes detalladas
- staging/source/contrato/CONTRATO_PARIDAD_Y_PRESERVACION_IOS_ANDROID.md
- staging/source/contrato/CONTRATO_ACCESO_Y_COACH_INICIAL_V12.md
- staging/source/contrato/CONTRATO_IMPORTACION_PLANES_V12.md
- staging/source/contrato/CONTRATO_SALUD_WEARABLES_V12.md
- staging/source/contrato/CONTRATO_NOTIFICACIONES_V12.md
- staging/source/contrato/AUDITORIA_PROGRAMA_MULTIUSUARIO_V12.md
- staging/ROADMAP_RUNNING_V12.md y staging/ROADMAP_RENDIMIENTO_DEPORTIVO_V12.md
- staging/METELE_BRIEF_MARCA_Y_ROADMAP.md y documentos de ramas auxiliares
