# Gym único V12.0 — decisión del propietario, 3/12/2026

**Requisito obligatorio:** Gym PRO nació para sustituir al gimnasio clásico. No ofrecer dos gimnasios, dos entradas de entrenamiento o dos historiales al usuario. El código y los datos anteriores pueden permanecer internamente para compatibilidad y recuperación. No eliminar registros ni reescribir historia. La decisión modifica el alcance de integración autorizado, no elimina restricciones de herramientas ni autoriza migración real o despliegue. RC1 congelado conserva su autorización de piloto sintético, no es aceptación de Gym final.

## Revisión de fuentes en 80cfda1
- release831.mjs: puente de solo lectura, no monta diario PRO paralelo. No confundir esta situación actual con sustitución lograda.
- gym84.mjs y gym84_lab.mjs: dominio PRO y laboratorio con rutinas, series efectivas y calentamientos, RIR, molestias, descansos, superseries, récords, agenda, discos. Falta verificar ruta nativa final y paridad. El parche existente patch-pro-cardio-v12.mjs incorpora orden y minutos reales de cardio al PRO.
- gym53.js y gym826.js: consumidor clásico con sesión enfocada por ejercicio, temporizadores, pausas/saltos, descarte con recuperación del estado previo, alternativas por sesión, historial editable, biblioteca personal, fotos y rutinas por slot; muchas funciones conectadas al diario y metas existentes.
- integration84.mjs: legacySessions84 solo reconoce slots 0–3 y nombres exactos; descarta no mapeados, omite RIR histórico y usa solo series hechas. history84 identifica coincidencia fecha/rutina, NO demuestra identidad. Inadecuado como migración integral. No reutilizar como importador destructivo.
- gym826.js sessionCandidate/exportSelected convierte ciertas sesiones PRO hacia formato anterior, no satisface el objetivo de sustitución. Revisar marcadores pro826 y watchId43/watchId84 antes de decidir deduplicación.
- metele-pro-progression-v12.mjs: adaptador conservador, no UI activa. PRO no registra confirmación estructurada de técnica; no inventarla. CI 47177420678 pendiente al registrar.

## Matriz mínima de equivalencia funcional
| Capacidad | Situación comprobada en fuentes | Requisito de cierre |
|---|---|---|
| Entrada Gym y continuar sesión | Puente, vistas anteriores y laboratorio separados | Una ruta Gym PRO; resolver sesión anterior activa sin descarte automático |
| Rutinas y agenda | Slots/plantillas clásicas y IDs/planes PRO distintos | Mapeo estable de originales y personalizadas, importación desde foto y objetivos; conservar ajustes por día |
| Catálogo/variantes | Bibliotecas diferentes; sustitución clásica antes de registro | Identidad verificable por ejercicio, carga independiente, sustituciones, fotos/referencias intactas |
| Series | PRO efectivas/calentar/RIR y clásico campos históricos | Misma semántica y datos, sin transformar un valor desconocido en cero o una serie incompleta en realizada |
| Técnica/molestias/progresión | Confirmación técnica clásica, molestias PRO | Incorporar confirmación explícita y versionada; conservar ausencia histórica; sugerencias sin autoaplicar |
| Ejecución y descanso | PRO reloj descanso y superserie, clásico sesión enfocada y controles adicionales | Duración, pausa, sumar/restar/omitir, reanudar y recuperación de sesión, recap y descarte |
| Cardio | Parche PRO por rutina y día planificado; flujo clásico y reloj existentes | Antes/después/omitir solo cuando previsto, temporizador/minutos y persistencia sin duplicación |
| Historial y estadísticas | Puente parcial y consumidores clásicos | Una historia cronológica nativa, todos los ejercicios/slots y detalles; edición de histórico bajo contrato, no nueva sesión |
| Recuperación, progreso, metas, informes/PDF | Consumidores de ambas fuentes, lecturas separadas | Consumidores sobre proyección única, sin sumar representaciones duplicadas ni alterar otras disciplinas |
| Watch, notificaciones, exportación, sync | Integraciones anteriores y PRO parcialmente separadas | Mantener vínculos reales, protección multiusuario, recuperación/offline, paridad completa sin nuevas llamadas externas |
| Accesos rápidos | Motor puro sin interfaz | Una acción continuar sesión/abrir Gym; preferencias explícitas; navegación pendiente de resolución autorizada |

## Orden de ejecución
1. Inventariar contratos y muestras sintéticas de todos los campos (incluidos slots personalizados, variantes, fotos, series incompletas, técnica, RIR, cardio, duración, vínculos y marcadores de procedencia). No tocar datos reales.
2. Construir lectura/proyección unificada no destructiva, conservar payloads fuente. Identidad explícita antes de deduplicar; coincidencias por fecha son candidatos a revisión, no duplicados demostrados. No ocultar registros no mapeados. Mantener revisiones y separación de cuentas.
3. Validar el dominio PRO y su paridad de ejecución con el anterior; ampliar consumidores de métricas solo después de definir contrato estable. No crear segundo formulario o escritor.
4. Integrar una sola interfaz Gym PRO cuando las operaciones correspondientes estén autorizadas; mantener ruta de compatibilidad interna, no dos menús. Bloqueos Home/navegación, Salud, etc. no se levantan por esta decisión.
5. Aceptación sintética, restauración aislada y comparación íntegra V10.6, pruebas físicas, revisión del propietario y autorización específica antes del corte. No migrar datos reales ni desplegar ahora.

## Criterio de aceptación
Una persona con historial V10.6 ve sus entrenamientos completos, como si siempre hubiesen estado en Gym PRO; una cuenta nueva empieza vacía. No hay registros duplicados, nuevos defaults personales, pérdida de campos ni sesión paralela. Comparar inventario de fuentes, identidad y contenido antes/después, consumidores y gráficas, reinicio, offline, cambio de cuenta y rollback. Si falta una correspondencia o existe una colisión, conservar la evidencia y detener el corte; nunca descartar. Los ejemplos y casos de prueba son sintéticos. V10.6, main, development/multiuser y RC1 permanecen protegidos.
