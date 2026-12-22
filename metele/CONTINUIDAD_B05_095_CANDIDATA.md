# METELE — continuidad B05 · entrega 095 candidata

22/12/2026 (Uruguay).

## Producción confirmada

- 094: `c94f315569611597e4d91f5ac3ef0ba627430649` (rama `metele-v12`); Cloudflare Workers Builds check 157687278216 success; versión 07de6932-743b-4068-8bd2-4db55d46c1cb.
- CI 51068327139: 459 Vitest + 8 fixtures + 174 Playwright = 641 pruebas aprobadas. Migración 0018 validada localmente; el despliegue informado por Cloudflare terminó correctamente.
- Por días y por orden guardados en la cuenta con respaldo, revisiones y protección de las demás preferencias. Todavía sin pantalla de configuración pública.
- 093 ya publicada anteriormente: identidad estable de rutina en sesiones.

## 095 candidata, NO publicada

- Rama `validation/metele-claude-baseline`; commit `111764ee24c576527906165e375195e0eac7a7b9`; árbol `f108888c4397c8c8232d304bc2aec5eb88422356`.
- CI: https://github.com/CabreraFelipe/asia-2027/actions/runs/51070026877 (en cola al redactar).
- Nueva asignación opcional exacta (revisión, fecha, rutina, cursor). El guardado antiguo conserva su hash; la asignación se incluye solo cuando existe. Requiere operación idempotente.
- Guardado y avance en una sola batch D1 con recibo NOT NULL guardado condicionalmente contra configuración y rutina activa. Si falla cualquier parte, no consume paso ni guarda recibo/sesión parcial. Revisión rota al avanzar; un editor abierto antes no puede pisar el progreso.
- Reintento idéntico retorna la sesión original. Distintas operaciones para la misma asignación: una gana y la otra debe guardar manualmente solo con consentimiento. No avance para manual, fallo, descarte, edición histórica. No se revierte automáticamente el orden al borrar historia; el usuario podrá ajustar su posición en la planificación.
- Borrador y pendiente duradero conservan asignación; si ya cambió, diálogo propio «Cambió tu planificación», «Guardar aparte» permite recuperar la sesión sin avance, con nueva operación. Quitar un vínculo inválido quita también la asignación. No modifica fotos, rutinas antiguas, V10.6 ni datos reales.
- 6 nuevas pruebas Worker y 2 casos navegador en teléfono y escritorio (4 ejecuciones). Total esperado 651 (465+8+178), pendiente de validación.
- Tests navegador siembran asignación como datos sintéticos antes de conectar el inicio real.

## Próximo (096, prioridad visible)

Tras validar y confirmar publicación 095:
- Crear página Mi planificación con selector «Por días» / «Por orden», asignar rutinas/días libres, ordenar mediante controles táctiles claros y elegir inicio; permitir desactivar planificación con confirmación propia. No llenar automáticamente con una rutina ajena ni reordenar sin consentimiento. Si se retoma plan existente, respetar posición actual.
- Gym Hoy: priorizar borrador; luego resultado de GET plan con fecha local real, mostrar nombre y ejercicios, acción principal «Empezar entrenamiento» con assignment exacto, acción de elegir otra rutina manual sin assignment; día de descanso, entrenamiento de hoy listo y revisión de rutina archivada. En error no fingir que no hay plan. No llenar de listas la pantalla inicial; mantener Mis rutinas, Historial y Herramientas. Recargar asignación al entrar y al cambiar día; no usar un token de día anterior ni autoavanzar. Mantener paleta night/card/accent, español rioplatense uruguayo, navegación propia y movimiento reducido.
- Probar plan por días (lunes no implica martes), por orden (lunes faltó, martes primer paso), configurar, guardar y reanudar borrador, completar día, manual, días libres, cuenta aislada, responsive móvil/desktop.
- Luego seguir con recomendación de alternativas por máquina ocupada, medios de ejercicios/running/deportes, UI visual transversal y animaciones.
