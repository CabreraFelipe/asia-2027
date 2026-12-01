# Vacaciones V12 — orientación diaria durante el viaje
- Proyección de solo lectura sobre el libro del usuario. Descanso, regreso, alternativa, protección o sin actividad compatible.
- El límite se ancla a bloques de siete días desde la salida. Por prudencia, los días anteriores con planificación original o registros se reservan (no se consideran cumplidos). No se vuelve a rellenar automáticamente un día libre por ausencia de registros.
- Se consultan los módulos originales, Gym PRO, eventos y contexto seguro. Sin verificación de PRO, no hay propuesta. El retorno no cambia planes ni metas.
- Pendiente montaje en la tarjeta existente y validación de Chrome; no modifica el calendario ni añade registros.
- Pruebas de dominio ejecutadas contra código recuperado del repositorio (19 casos sintéticos), pruebas nativas añadidas y pendientes de CI.

## Integración en paquete consolidado
- CI aislada 46729295807 y consolidación previa 46730074717: jobs verdes por SHA exacto.
- Orientación en tarjeta existente; revisión explícita, lectura puntual de Gym PRO, confirmación temporal de espacio seguro y descarte de respuesta si cambian diario/fecha/sesión. Para períodos futuros se etiqueta como vista previa del primer día; no hay ejecución ni registro automático.
- Se conservan pruebas de calendario, nutrición, persistencia y controles plegables. Prueba Chrome añadida sobre período sintético guardado, consulta de descanso, cierre, cancelación y ausencia de escrituras.
- Pendiente CI de este nuevo SHA y aceptación física; rutina alternativa ejecutable y registro real aún pendientes.

## Rutina reducida — siguiente bloque
- CI anterior 46732077446 verde. Vista previa estructurada de solo lectura, ligada a la sesión original; running caminata conversacional, deporte solo ejercicios originales de bajo impacto y dosis reducida, fuerza clásica subconjunto exacto de nombres con material individual conocido. No presupone máquinas, bancos, anclajes ni sustituciones. Confirmación actual de material/espacio/técnica; presupuesto de tiempo incluye entrada en calor, descansos y vuelta a la calma. No ejecuta ni registra aún. Pruebas nuevas de dominio incorporadas a paquete, CI pendiente; cobertura Chrome de alternativa con actividad y pruebas nativas específicas aún necesarias.

## Registro de actividad declarada
- CI f05ed90 verde (46733353616). Nuevo libro independiente vacationActivityV12, registro explícito de minutos reales solo del día con alternativa compatible, referencia al período, sin marcar completada la sesión original, dedupe por fecha y reserva de capacidad. Validador compartido en build y acción tipada vacationActivity en coordinador existente con revisión de Gym PRO real, CAS y comparación de vista. No montado todavía; pruebas nativas de paquete y backup añadidas, CI pendiente. El registro futuro en UI requiere confirmación explícita y no se puede inferir de una vista previa.

## Interfaz de registro
- CI a858f5d verde (46734587132). En la tarjeta existente se incorpora registro explícito tras realizar la actividad, minutos sin valor supuesto, confirmación y revisión CAS con contexto vigente, invalidación por cambios, estado visible e historial independiente por período. No se expone registro futuro, en descanso, ni sin rutina compatible. Corrige botón de retorno obsoleto si el día inicia otro período. Prueba Chrome negativa de descanso futuro ampliada; la aceptación positiva de actividad en fecha real sigue pendiente, motor y CAS nativos ya verdes. No hay cronómetro de ejecución ni cambios al plan habitual.

- Ampliada prueba positiva Chrome con cuenta D descartable, datos sintéticos iniciales construidos por motores nativos y fachada autorizada; reabre antes de registrar. Revisa ausencia de material y confirmación, invalida cambios de minutos, confirma registro real por CAS, comprueba delta exacto del diario, duplicado, historial al reabrir y aislamiento C. No se siembran registros reales ni se modifica el producto para pruebas. CI pendiente.

- CI 46738219986: compilación y paquete aprobados, Chrome alcanzó la prueba posterior de rekey y falló en unified-repository.initialize: La cuenta ya contiene datos. Causa identificada: cuenta D de vacaciones tenía mismo acct_d… que fixture de rekey existente. Separado ID sintético D a acct_9… (sin cambiar ids de meta/período ni pruebas), conservando toda cobertura. CI correctiva pendiente.
