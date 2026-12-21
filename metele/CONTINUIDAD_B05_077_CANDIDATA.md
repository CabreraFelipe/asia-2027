# Metele V12.0 — B05 077 candidata

21/12/2026. Base 076 publicada y verificada: 535/535 y Cloudflare check 157207388811. Mismo sistema de confirmaciones y paleta, en todos los dispositivos.

- Producción: 8acc0a11df2f3ac875fd667b859d9458a1196078.
- Candidata: ce76450937624588421cec1822e07cbb0c35f136.
- Árbol raíz: 8ee6756bb8899e11912fdc155fa592a0cf929c07; metele: f95b622fe1444a506d9ae44dcb0a9080352d5661.
- CI: https://github.com/CabreraFelipe/asia-2027/actions/runs/50926833580 (en curso); 537 esperadas = 385 unit/worker + 8 fixtures + 144 Playwright. No aprobadas aún.

## Alcance
- metele/e2e/account-isolation.spec.ts
- metele/e2e/coach-proposals.spec.ts
- metele/e2e/import.spec.ts
- metele/e2e/modules.spec.ts
- metele/src/modules/dieta/meta.tsx
- metele/src/modules/dieta/routes.tsx

Dieta completa: elegir totales de comidas/respaldo; quitar alimento del día, favorito y receta; aplicar plan; deshacer ajuste exacto del Coach. Se conserva API por cuenta, mutaciones e id de destino, sin cambios de datos ni de cálculos. Coral para quitar; ámbar para elegir origen, aplicar o deshacer. Cancelar no llama API; unmount resuelve false; los diálogos de día se desmontan cuando se cambia de fecha. Copia rioplatense breve. Pruebas adaptadas para totales, plan y deshacer sin llamadas nativas, nuevas pruebas para cancelar/confirmar eliminar entradas sin perder historial ni otras entradas. No quedan llamadas directas confirm/alert/prompt en src/modules/dieta auditado.

Próximo: esperar la CI completa, corregir cualquier fallo, verificar logs por SHA y promover exclusivamente el árbol exacto tras éxito; confirmar Cloudflare. Luego 078 reemplazar tres confirmaciones nativas pendientes en Salud (pesaje y rotar clave) y Progreso (cerrar meta), auditar todo src y retomar resumen post entrenamiento. Validación en iOS/Android físicos y WebKit pendiente; no confundir Chrome responsive con Safari real.
