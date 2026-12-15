# Plan de desarrollo: Coach común y recuperación de entrenamiento

Decisión del usuario (15/12/2026): no adelantar el Coach por encima del Plan Maestro. Cerrar 035, retomar B03 conservación y recuperación de datos. Continuar B04/B05 y restantes según sus dependencias; integrar el Coach en los momentos previstos. La numeración de entregas no obliga a implementar el Coach inmediatamente después de 035.

## Coach transversal (diseño, no implementación)
- Un contexto por cuenta, con fuentes explícitas, fecha, cobertura y ausencia de datos; usar pasos sincronizados o manuales conforme Inicio/Salud, no ambos. Excluir hoy incompleto cuando corresponda.
- Motor común de recomendaciones tipadas, validación determinista, límites de uso realmente compartidos (reservar cuota antes de invocar IA), auditoría y consentimiento explícito. No usar IA para escribir directamente en datos.
- Propuestas por tipo, estado, origen, versión de contexto, caducidad, motivo, antes/después. Aplicación transaccional y comprobación de vigencia y cuenta; idempotencia, rechazo, edición por usuario y deshacer cuando no sobrescriba cambios posteriores.
- Privacidad: minimizar datos; no nombres, emails, fotos, backups ni texto libre innecesario; aislamiento estricto; no decisiones médicas, no proponer cargas riesgosas ni metas de pérdida de peso para menores. Ausencia de IA no impide uso manual.
- C01 fundamento común; C02 pasos; C03 integrar nutrición existente sin perder historial; C04 entrenamiento; C05 deportes/calendario/vacaciones; C06 progreso; C07 centro de propuestas; C08 auditoría. No son entregas consecutivas obligatorias. Implementar conforme B04-B11, una vez disponibles los datos fiables.
- Actual: worker/modules/coach.ts usa Workers AI, propuestas nutricionales, aprobación/rechazo/deshacer. Límites actuales cuentan propuestas exitosas; revisar concurrencia y fallos antes de compartir presupuesto. No alterar producción por esta planificación.
- UI breve, español rioplatense, paleta original, propuestas locales más centro común futuro. Aceptar/modificar/rechazar; mostrar qué cambia, por qué y datos faltantes.

## B05 entrenamiento: diagnóstico preliminar, no auditoría exhaustiva
Referencia histórica fija: 061bb34dc3735d38dfd14eeb77f1054f34b63578. Referencia actual: 547e9a83b33208db589024ffaaf3c3cbdc15fbea.
- Actual: metele/src/modules/gym/routes.tsx, train.tsx, history.tsx, worker/modules/gym.ts: rutinas, catálogo por cuenta, series/reps/kg/RIR, aproximaciones, superseries, descansos, discos, cardio/cierre, historial, guardado seguro y revisiones. No retirar lo que funciona.
- V10.6: gym53.js (sesión enfocada, sustitución, cardio y resumen); gym571.js (fotos/técnica); gym816.js (historia, comparativas, cargas, aproximación, récords, fatiga, rendimiento); gym826.js y gym826-ui.js (biblioteca y rutinas); gym84.mjs, gym84_catalog.mjs, gym84_lab.mjs (motor avanzado, catálogo, planificación y métricas); training102.js (generación y activación de programas). Se inspeccionaron funciones y estructura, no cada rama ni todos los archivos históricos.
- Antes de B05: matriz funcional por comportamiento y dato, revisar dependencias de calendario/deportes, recuperación de catálogo base sin datos personales, equivalencia de cálculos y sesiones, verificar que cada función tenga pruebas y diseño móvil. Un solo Gym, no restaurar Gym clásico como módulo duplicado. No clonar datos personales históricos a nuevos usuarios.
- Priorizar sesión activa fluida y guardado robusto, catálogo/biblioteca con técnica y alternativas, creación/importación de programas, progresión y rendimiento, cardio antes/después, historial y reportes; integrar planificación y Coach cuando corresponda. Validar con datos sintéticos y pruebas móviles.
- La comparación es inicial; ausencia de una función en los extractos no acredita ausencia total. Inventariar exhaustivamente antes de declarar paridad.
