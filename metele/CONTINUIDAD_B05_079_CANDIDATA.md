# Metele V12.0 — B05 079 candidata: resumen después de entrenar

21/12/2026, Uruguay. 078.1 publicada, 541/541 y check 157225235392. Migración de diálogos cerrada en código, física pendiente. Se retoma B05 funcional por solicitud del usuario.

- Producción: b4013070ac9f522a4321fa79f24abb848a978525.
- Candidata: f88e049a272ee2a5ff8ec983b6f83b4f9e34cac0; parent 951761e765ea3062e9accd1dbb05ee4dbcffa344.
- Árbol raíz: bf1e2027ffad4957fe941ec60b2af11ff7f45e42; metele: 2d89b0405eb7abb22587a12215d0216f8b045a8f. Coincide con borrador verificado en CONTINUIDAD_B05_078_1_079_BORRADOR.md.
- CI: https://github.com/CabreraFelipe/asia-2027/actions/runs/50931984425 (en curso); 543 esperadas = 385 unit/worker + 8 fixtures + 150 Playwright. No afirmar aprobadas aún.

## Alcance
- metele/e2e/account-isolation.spec.ts
- metele/e2e/modules.spec.ts
- metele/src/modules/gym/history.tsx
- metele/src/modules/gym/routes.tsx
- metele/src/modules/gym/summary.tsx
- metele/src/modules/gym/train.tsx

Resumen del entrenamiento guardado usando id de respuesta POST/RPC idempotente, GET por cuenta y reintento solo lectura, no re-guardar. Carga con abort/key por id, error seguro sin revelar sesión ajena. Muestra duración, ejercicios realizados, series de trabajo completas y válidas, resumen de carga/reps por ejercicio, cardio si existe. Excluye aproximaciones y series no completadas; no agrupa posiciones duplicadas por nombre. Acceso a Gym/historial y resumen en sesiones app del historial. Mantiene paleta y estilo simples, sin récords/celebraciones todavía. Pruebas existentes adaptadas a ruta exacta y conservan persistencia/reintentos/identidad; prueba nueva de sesión homónima señuelo, error de lectura, refresh/reapertura, cuenta ajena y exclusiones. No cambia API ni guardado.

Próximo: validar CI, corregir cualquier fallo, promover árbol exacto únicamente si éxito y confirmar Cloudflare. Después récords: auditar identidad de ejercicio y comparaciones válidas por métrica, evitar nombres ambiguos y redondeo antes de comparar; separar lógica de celebraciones. Seguir matriz de B05. Pruebas físicas iOS/Android y WebKit pendientes.
