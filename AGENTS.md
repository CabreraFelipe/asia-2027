# Desarrollo de Metele hacia V12.0

Estas instrucciones rigen en la rama auxiliar autorizada `draft/metele-cardio-order`. El objetivo es entregar un candidato multiusuario, personalizable y validado que preserve las funcionalidades de V10.6. La calidad y la posibilidad de recuperar el último estado estable tienen prioridad sobre la velocidad.

## Continuidad y alcance

Empezar por el [estado actual](staging/METELE_ESTADO_ACTUAL.md). El [maestro vigente](https://github.com/CabreraFelipe/asia-2027/blob/docs/metele-continuidad-2026-12-01/staging/METELE_CONTINUIDAD_2026-12-01.md) es la fuente histórica de instrucciones, restricciones, decisiones y contratos. La [versión anteriormente copiada aquí](https://github.com/CabreraFelipe/asia-2027/blob/8e4535f2585c042cc031a7ce88fa198a29aaded8/staging/METELE_CONTINUIDAD_2026-12-01.md) permanece recuperable. Prevalecen las decisiones más recientes del propietario.

Trabajar sobre lo ya desarrollado y consolidar solo integraciones autorizadas. Mantener el modo demostración para después de V12.0. Consultar antes de ampliar el alcance o introducir cambios arquitectónicos, visuales o funcionales significativos. Preservar los recursos visuales aprobados y los datos históricos. Verificar que las cuentas nuevas comiencen sin objetivos ni datos personales ajenos.

## Política permanente de innovación y mejora continua

Durante el desarrollo y la revisión de cada bloque, examinar las oportunidades que surjan en funcionalidades, diseño e identidad visual, UI y UX, navegación y facilidad de uso, personalización, inteligencia artificial, rendimiento, accesibilidad, diferenciación frente a otras aplicaciones y experiencia móvil. Se pueden cuestionar decisiones previas y recomendar alternativas fundamentadas. Partir de una necesidad observable, comprobar el roadmap y los antecedentes, y explicar qué ganaría la persona que usa Metele. Evitar duplicados y propuestas de relleno.

Mantener el [registro central de propuestas](staging/METELE_PROPUESTAS_DE_MEJORA.md) actualizado en GitHub para las auditorías independientes. Cada entrada lleva un identificador estable y nombre, problema u oportunidad, solución, beneficio, ejemplo, comparación visual cuando corresponda y sea viable, complejidad, riesgos y dependencias, impacto en V12.0, prioridad recomendada y estado. Los estados admitidos son pendiente, aprobada, pospuesta, rechazada e implementada. Conservar fecha y referencia de las decisiones y enlazar commit y pruebas al registrar una implementación.

La implementación de cualquier propuesta nueva y de toda modificación significativa del diseño requiere aprobación explícita del propietario para ese alcance. El silencio mantiene la propuesta pendiente. Mientras espera decisión, continuar las tareas autorizadas del roadmap y priorizar la entrega de V12.0. Las correcciones de errores y mejoras técnicas ordinarias pueden continuar autónomamente cuando respeten la experiencia, el alcance y la arquitectura aprobados.

## Controles de cada bloque

1. Registrar el SHA estable de partida y la evidencia de sus pruebas. Conservarlo recuperable en Git después de cada bloque. Trabajar en commits pequeños, descriptivos, coherentes y reversibles. Agrupar cuatro o cinco mejoras relacionadas cuando tenga sentido, sin añadir tareas de relleno.
2. Identificar qué requisitos del roadmap y qué flujos de V10.6 toca el cambio. Comparar el comportamiento anterior y el nuevo, incluidos los consumidores del módulo, el paquete generado, la compatibilidad histórica y el aislamiento entre cuentas cuando correspondan.
3. Validar cada bloque antes de acumular más cambios. Conservar las aserciones que detectan regresiones. Corregir la causa de los fallos y repetir las pruebas. Ante una regresión grave, detener inmediatamente el bloque afectado, conservar el último SHA estable y documentar el impacto antes de corregirlo.
4. Revisar críticamente el diff propio antes de dar el bloque por terminado. Comprobar rutas reales de entrada, cancelación, errores, persistencia y posibles regresiones. Registrar el resultado de la revisión, las pruebas ejecutadas y las limitaciones.
5. Publicar regularmente los avances autorizados en GitHub en la rama auxiliar, mediante commits descriptivos. Verificar HEAD remoto y CI por SHA exacto. Avanzar a un bloque dependiente solo después de superar las pruebas del anterior. Si hay un impedimento, continuar con trabajo independiente autorizado.
6. Mantener el documento maestro actualizado para las auditorías externas dos veces al día, según la frecuencia solicitada por el propietario. Indicar por bloque el SHA de partida y el de resultado, alcance, decisiones técnicas y motivos, comparación con V10.6 y roadmap, pruebas locales y CI enlazada, regresiones corregidas, pendientes y siguiente paso. Distinguir evidencia sintética, aceptación física y servicios operativos.

## Límites de autorización

Mantener intactas main y development/multiuser. Conservar ramas, archivos y funcionalidades necesarias. Respetar permisos, controles de seguridad y bloqueos explícitos documentados, incluidas las operaciones afectadas de Vacaciones, presupuesto del Coach y Salud/Novedades. Para reanudar una operación bloqueada se requiere resolución autorizada. No acceder, alterar ni migrar datos personales reales. No desplegar en producción, ejecutar migraciones reales, activar servicios o proveedores externos ni generar gastos sin autorización. Preparar el procedimiento de aceptación y migración y solicitar revisión final antes de ejecutarlo. El cierre de V12.0 requiere evidencia de todos los requisitos verificables.

## Uso de recursos

Dividir el desarrollo en objetivos parciales con una condición de cierre verificable. Leer solo archivos, contratos y cambios del maestro relevantes para el bloque. Durante la implementación ejecutar las pruebas específicas del comportamiento modificado. Usar GitHub Actions para la validación integral. Reutilizar evidencia vigente para el mismo SHA, configuración y alcance; repetir al cambiar esas condiciones o al investigar un fallo. Mantener el estado breve con enlaces y el historial en el maestro. Comunicar resultados, pendientes y decisiones de forma concisa. Priorizar mejoras funcionales sin reducir cobertura, revisión ni aprobaciones.
