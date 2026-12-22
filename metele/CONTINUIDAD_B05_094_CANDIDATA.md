# METELE — continuidad B05 · entrega 094 candidata

Fecha: 22/12/2026 (Uruguay).

## Producción confirmada
- 093: `8cfc8970fd033417100996c5a5e85098abe2a2b7` (rama `metele-v12`).
- Cloudflare Workers Builds check 157678141865: success.
- 629 pruebas verificadas: 447 Vitest, 8 fixtures, 174 navegador.
- 092: navegación interna y pantalla inicial de Gym separada de Mis rutinas; 093: origen de rutina confirmado y recuperable, no inferido por nombre.

## 094 candidata, NO publicada
- Rama: `validation/metele-claude-baseline`.
- Commit: `9872ff66074736578680cd77cfc899b4aea65ca2`; árbol: `5743802e771484652425083aabd412671c9b42cb`.
- GitHub Actions: https://github.com/CabreraFelipe/asia-2027/actions/runs/51068327139 (en cola al redactar).
- Configuración persistente por cuenta: por días (lunes–domingo, días libres) o por orden (lista sin duplicados, inicio elegido). GET /api/gym/plan?day=YYYY-MM-DD, PUT /api/gym/plan con revisión esperada. Nunca consume pasos al consultar; una rutina archivada requiere revisión, no salto automático.
- Motor puro para proyectar Hoy y comprobar asignación antes de avanzar. **Aún no se integra en la UI ni en el guardado real**. El servidor deberá enlazar asignación con borrador y operación idempotente, validar fecha/rutina/revisión/cursor y confirmar el avance en la MISMA batch D1 que guarda la sesión y su recibo. Rotar la revisión al avanzar o exigir estado esperado equivalente para no pisar un avance desde un editor viejo. No avanzar por entrenamientos manuales, fallidos, duplicados o descartados.
- Nueva preferencia `meteleGymPlanV1`; snapshot verifica referencias y remapea con revisión nueva; recuperación selectiva exige rutinas elegidas o coincidencias exactas. Se mantienen otras preferencias.
- Migración 0018 (solo trigger, sin nuevas tablas): planificación independiente del Coach; apply/undo modifica únicamente targetSource. Validar migración, guardas y compatibilidad antes de promoción. 
- 12 pruebas agregadas (esperadas 459 Vitest + 8 fixtures + 174 navegador = 641, sujetas a CI).
- Se preserva V10.6, paleta, tono rioplatense, cuenta de cada persona.

## Próximas entregas
1. Confirmar CI 094, corregir cualquier falla; promoción CAS, confirmar Cloudflare y ejecución de migración. Entrega pequeña, no apilar cambios sin validar.
2. Integrar avance real atómico (guardar sesión con asignación, reintentos, progreso confirmado y no doble avance), luego UI visible: configuración de Mi planificación y tarjeta Hoy, descanso, completado y revisar si archivada. Mantener elegir manualmente y borrador activo prioritario. Criterios: faltar lunes en modo orden mantiene primer paso el martes; por días respeta martes; manual no avanza.
3. Revisar experiencia de máquina ocupada y recomendaciones alternativas, medios por ejercicio y deportes, pulido transversal de iconos, ilustraciones y animaciones; mantener coherencia y accesibilidad. No introducir datos externos sin autorización.
