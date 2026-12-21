# Metele — lineamiento de experiencia y evolución visual (21/12/2026)
Solicitud explícita: mejorar mucho la interfaz, recuperar funcionalidades faltantes y mantenerla intuitiva/simple; en el futuro incorporar animaciones para reconocer hitos, por ejemplo confeti al superar el récord de peso de un ejercicio. La siguiente secuencia y criterios son una propuesta de implementación, no funcionalidades ya presentes.

## Principios transversales
- Mantener identidad existente (Manrope, noche #0B1422, tarjetas #152235, línea #243450, acento #FFB037, texto #F2F5FA, secundario #9BADC3), lenguaje rioplatense uruguayo, un solo Coach transversal, sin duplicar módulos.
- Mobile-first: una acción principal visible en cada estado; información habitual a simple vista, opciones avanzadas a demanda. Evitar que recuperar V10.6 signifique llenar una pantalla de botones. Sin ocultar funciones esenciales ni reemplazar funcionalidad con decoración.
- Diseñar navegación de cada flujo antes de extenderlo: estados vacío, cargando, error, guardado, borrador, sin conexión y cuenta nueva; comprobar uso real en viewport angosto, accesibilidad, contraste, áreas táctiles, lector de pantalla y navegación por teclado.
- Gym: priorizar próxima experiencia activa: ejercicio actual, progreso de sesión, anterior/siguiente/salto a cualquier ejercicio, descanso legible, referencia verificada de la vez pasada; vista general y detalles (técnica, discos, aproximaciones, notas) sin saturar. Al finalizar, resumen breve con datos reales, luego opciones de historial. No inventar una rutina de hoy si no existe agenda.
- No cerrar B05 con una revisión funcional estática: contrastar inventario y recorrer flujos en móvil/escritorio, preservar aislamiento, borradores/recibos, exactitud, backup/restore si cambia persistencia. Entregas pequeñas, pruebas específicas y suite completa, publicación Cloudflare antes de la siguiente.
 
## Hitos y animaciones (fase futura)
- Primer candidato: récord personal de carga real de un ejercicio, comparado con series efectivas válidas de esa misma identidad. Separar récord de carga, estimación 1RM y récord de repeticiones/volumen. No atribuir récord por aproximaciones, datos incompletos, redondeo, comparación entre ejercicios distintos, importación o simple edición del historial. Primer registro establece referencia, no es superación.
- Mostrar celebración una sola vez cuando se confirma el resultado del guardado y existe superación estricta demostrable; no repetir por recarga, reintento, cambio de pestaña/cuenta o fallo de red. Probar concurrencia y privacidad. Resolver identidad estable y exactitud de récords antes de habilitar.
- Animación breve, no tapa controles ni atrapa foco, no interfiere con el cronómetro ni obliga a esperar. Acompañar con texto de logro (p. ej. «¡Nuevo récord! 80 kg → 82,5 kg» y nombre de ejercicio). Respetar prefers-reduced-motion y permitir desactivación; no depender solo de color/sonido. Usar animaciones ligeras, evitar dependencias pesadas y evitar comunicaciones manipulativas.
- Otras propuestas para evaluar: transición suave al siguiente ejercicio o al descanso, indicador de sesión completada, pequeños reconocimientos de constancia voluntaria o progreso de técnica/entrenamiento sin presión, retroalimentación clara de guardado. No celebrar pérdida de peso, restricción alimentaria ni entrenar pese a dolor/descanso; no usar rankings ni rachas punitivas por defecto.
- Medir y revisar: el hito debe ser cierto, comprensible y útil. No mostrar cifras inventadas; las celebraciones de récords se agregan después de la lógica de registros/PR y del diseño de navegación; las microinteracciones de UI pueden empezar antes. 

## Sistema de movimiento de toda la app (ampliación solicitada 21/12)
El usuario precisa que las animaciones deben estar presentes en **toda Metele**, no solo Gym ni celebraciones: abrir/cerrar pestañas y paneles, transiciones y sensaciones de fluidez e intuitividad. Propuesta transversal, sin copiar otra aplicación.

### Secuencia de desarrollo
1. **B05 ahora:** primeras primitivas reutilizables de movimiento (transiciones rápidas, entrada de contenido, apertura/cierre, progreso y reduced-motion) y primera aplicación en Gym. Mejorar navegación real, evitar animación ornamental. Introducir la transición de secciones de Shell en su propia entrega pequeña después de validar foco.
2. **Siguientes bloques funcionales:** aplicar el mismo sistema cuando se recuperen funciones de cada módulo, no esperar al final ni rehacer dos veces. Animaciones específicas solo con datos/acciones verificables y estados consistentes. Reservar celebraciones de récords hasta corregir identidad y métricas.
3. **Fase transversal de pulido antes del cierre V12.0:** auditoría y revisión de toda la experiencia móvil/escritorio, transiciones e interacción, accesibilidad, consistencia visual, rendimiento y regresiones. Agregar animaciones finales/hitos donde correspondan. Es una etapa UX de aceptación, no un bloque numerado nuevo ni reemplazo del alcance original de los bloques. Revisar con el usuario cuando se aproxime.

### Inventario de microinteracciones por apartado (propuesto)
| Área | Movimiento útil |
|---|---|
| Shell / navegación | Transición breve al cambiar sección y estado activo de pestaña; preservar scroll/foco y no remontar formularios ni mostrar contenido viejo de otra cuenta. |
| Inicio | Entrada sutil de tarjetas cuando corresponda, progreso de tareas/acciones reales, desplegables de información. |
| Gym | Foco entre ejercicios, overview y detalles que abren/cierran, feedback de serie hecha, progreso de sesión, descanso estable, recap y récord confirmado. |
| Running/cardio | Inicio, pausa y fin claros; cuenta regresiva/ring de tiempo, vuelta o intervalo con feedback discreto y actualizaciones sin distracciones al entrenar; resumen solo con datos confirmados. |
| Nutrición/Dieta | Añadir/editar alimento y total actualizado, desplegables de comidas y búsqueda, guardado visible; no celebrar restricciones o pérdida de peso ni generar ansiedad. |
| Salud | Confirmación al guardar, expansión de formularios y tendencias; valores exactos, nada que confunda información clínica, sin gamificar métricas de salud. |
| Progreso | Cambio de filtros y períodos, aparición de gráficos y métricas con cifras finales claras; hitos deportivos válidos y sin exagerar cambios. |
| Agenda/planes | Cambio de fecha, abrir día y actividades, mover un evento con confirmación real. No inventar planificación. |
| Coach único | Mensajes/propuestas que aparecen y se expanden de forma agradable, feedback de flujo en curso, error/cancelación, aplicación confirmada; no simular latencia o procesamiento ni duplicar coaches. |
| Ajustes, historial y respaldos | Paneles, navegación y confirmación de acciones; indicador de fases reales de importación/exportación/restauración, sin anunciar éxito prematuro. |

### Reglas de movimiento
- Tokens comunes para microinteracción (~120–160 ms), panel/transición (~180–220 ms), easing natural; CSS nativo, sin dependencia pesada. Entrada y salida cuando aporten orientación; no retrasar navegación ni bloquear interacción.
- Respetar prefers-reduced-motion y plantear preferencia propia de app más adelante. Sin parpadeo, rebotes intensos, scroll forzado ni animación por cada tick de temporizador/consulta; foco y lectores de pantalla intactos. El estado final debe estar disponible sin esperar al efecto. Solo animar cuando el significado cambia, no en cada render.
- Probar ancho angosto, teclado, cambio rápido, modo de movimiento reducido y que no interfiera con registros, cronómetro, aislamiento, guardados ni reintentos. Nada de animaciones de despedida de datos privados al cambiar cuenta.


## Feedback de uso real — Gym y biblioteca audiovisual (21/12/2026)
El usuario muestra iPhone: acciones de aproximación, agregar y quitar serie apiladas, poco claras, estética no satisfactoria. "La vez pasada" repite demasiados números. Pide español rioplatense uruguayo, frases breves, sin explicaciones que no aporten. Priorizar en la próxima entrega de UX tras cerrar la copia segura:
- Aproximaciones y series efectivas diferenciadas; controles compactos −/+ por sección, misma área táctil mínima y accesibilidad; no apilar tres/cuatro botones independientes. Mantener protección de serie/aproximación hecha y datos guardados. Evitar textos repetidos; si no hay aproximaciones, no presentar tabla vacía.
- Referencia anterior: agrupar valores iguales, leer de un vistazo (por ejemplo «4 series de 8 reps · 64 kg»); cuando varía, resumen breve y detalle desplegable, RIR opcional bajo demanda. No mostrar filas incompletas o aproximaciones como referencia efectiva. No afirmar identidad estable por nombre; resolverla en fase de catálogo y métricas. Revisar altura sticky del descanso en una entrega independiente.
- El usuario también quiere fotos y enlace a video para los ejercicios, y señala que habrá ejercicios de Running y de distintos deportes. No crear una biblioteca aislada de Gym. Acordado como estrategia: diseñar modelo y puntos de acceso compartidos conforme se desarrollen cada módulo; recuperar técnica y enlaces existentes verificados, sin duplicar ni falsear datos. Dejar curación/carga de imágenes y videos completos más cerca de fase transversal de contenido, una vez estén definidas las taxonomías de Gym, Running y deportes; antes de aceptación V12.0, incluir accesibilidad, derechos y respaldo/restore si aplica. No afirmar una etapa numérica nueva ni agregar placeholders multimedia sin utilidad. La entrega inmediata prioriza los controles y la lectura rápida.
