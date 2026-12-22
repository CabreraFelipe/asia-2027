# METELE · continuidad B05 097 candidata

22/12/2026, Uruguay.

## Producción
- **096 publicada**: `948a489eb62dbfb0ed71a7c39380a1bee58b0199`; árbol `ba1048ab3e0479856cae6941979070897e6a4727` idéntico al de la candidata 096.3.
- CI https://github.com/CabreraFelipe/asia-2027/actions/runs/51194212373: typecheck, lint, build, 466 Vitest + 8 fixtures + 184 navegador (teléfono y escritorio), **658/658**.
- Cloudflare Workers Builds: metele, check 158124413067, conclusión success. Solo diez archivos bajo metele/ difieren de 095; V10.6 intacta.
- Gym inicial prioriza entrenamiento en curso, hoy/semana, planificación separada y elección manual. Mantener navegación propia y tono uruguayo.

## 097 — Máquina ocupada
- Candidata `d96baa0d920894dc0b7b21886a8b88c0bffe600a`, árbol `da04e27c2326e1ad7c426fd76e8f5bd2367d3803`, rama validation/metele-claude-baseline. CI https://github.com/CabreraFelipe/asia-2027/actions/runs/51195724476, todavía pendiente al crear este documento.
- El cambio previo de ejercicios se mantiene como búsqueda manual. Acción directa «Máquina ocupada», icono de intercambio, hasta cuatro sugerencias por movimiento nombrado + músculo compartido, priorizando otro equipamiento explícito. No recomienda por homónimo, técnica libre ni solo músculo; si no hay datos suficientes indica que no encontró alternativas claras. No inventa equipamiento ni carga equivalente.
- Lee exclusivamente el catálogo de la cuenta por ID exacto. Solo cambia el entrenamiento en curso; se conservan rutina, estructura de series y descanso; no se trasladan cargas. No sustituye una vez anotadas series o notas (optar por dividir las series restantes más adelante, sin migrar datos anteriores).
- 5 tests unitarios añadidos, un flujo nuevo de navegador ejecutado en 2 proyectos; se conservan los tests previos del cambio, bloqueo de registros y homónimos (ajuste de etiquetas de UI). Esperados: 471 Vitest + 8 fixtures + 186 navegador = **665**. Smoke local básico de ranking OK; cifra completa aún no confirmada.
- No promover hasta confirmar CI completo (incl. logs) y verificar delta limitado a los cinco archivos previstos; confirmar Cloudflare después. Si falla, corregir y repetir.

## Siguientes pasos
1. Validar/publicar 097 en entrega pequeña independiente. Revisar la pantalla Gym en móvil real con el usuario.
2. Permitir resolver máquina ocupada después de registrar series preservando el historial, con un flujo de series pendientes explícito.
3. Catálogo/media de ejercicios (Gym, running y otros deportes); recursos fiables, no equivalencias inventadas.
4. Continuar mejoras visuales de toda la app, navegación discreta, ilustraciones útiles y animaciones con movimiento reducido; después revisar cobertura y accesibilidad.
