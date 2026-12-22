# METELE · continuidad B05 098 candidata

22/12/2026, Uruguay.

## Producción
- **097 publicada**: `90cd5927973fa4cca70e725b9decbd861602d92a`, árbol `da04e27c2326e1ad7c426fd76e8f5bd2367d3803`, idéntico a la candidata 097.
- CI https://github.com/CabreraFelipe/asia-2027/actions/runs/51195724476: typecheck, lint, build, 471 Vitest + 8 fixtures + 186 navegador (teléfono y escritorio), **665/665**.
- Cloudflare Workers Builds: metele check 158145052893, success. Comparación de árboles: exactamente los 5 archivos previstos bajo metele/. No se modificó V10.6.
- El botón «Máquina ocupada» sugiere alternativas conservadoras por identidad exacta de catálogo, movimiento, músculos y equipamiento explícito; búsqueda manual separada.

## 098 — Cambio de las series que faltan
- Candidata `6a3376f6d6200a6ce11c975c5488f8d889cef74e`, árbol `0e90c3c375eaad4da149c8db2a2971293ddf18c9`, rama validation/metele-claude-baseline. CI https://github.com/CabreraFelipe/asia-2027/actions/runs/51201936694, pendiente de finalización.
- Reutiliza el selector y conserva el reemplazo completo previo. Si un ejercicio individual tiene un prefijo de series efectivas válidas marcadas hechas y las restantes completamente vacías, permite cambiar únicamente las pendientes.
- Inserta otra posición del ejercicio inmediatamente después del original, con ID exacto y series vacías, sin copiar carga, aproximaciones, RIR ni notas del original. Preserva el descanso en curso, rutina original, identidad de sesión, planificación, notas de ejercicios, orden posterior, y total de series. Pasa al ejercicio nuevo al guardar bajo el mismo Web Lock; al reabrir, la sesión empieza en su primer ejercicio pendiente.
- Si hay valores sin terminar, series fuera de orden, superserie iniciada o 60 posiciones, se mantiene la restricción. No cambia lógica de descanso compartido. Tampoco divide si solo hubo aproximaciones/notas y no una efectiva válida terminada. No se borra información.
- 3 tests unitarios nuevos + 1 flujo de navegador en 2 proyectos (series, aproximaciones, notas, pausa, navegación, recarga, guardado y rutina). Esperados 474 Vitest + 8 fixtures + 188 navegador = **670**; no confirmados todavía. Smoke local de las funciones extraídas OK.
- No promover hasta confirmar CI completo y delta de cinco archivos (shared/gym.ts, shared/gym.test.ts, src/modules/gym/train.tsx, src/modules/gym/substitution.tsx, e2e/account-isolation.spec.ts). Confirmar Cloudflare antes de declarar despliegue.

## Siguientes pasos
1. Validar/publicar 098. Revisar Gym en móvil con el usuario.
2. Evaluar cómo resolver reemplazos en superseries sin alterar la ronda ni la identidad histórica (no forzar esta implementación).
3. Medios del catálogo (Gym, running y deportes); auditar fichas existentes, usar imágenes y videos fiables y autorizados.
4. Continuar el trabajo visual, navegación intuitiva, iconos e ilustraciones útiles y animaciones transversales respetando movimiento reducido. Seguir despliegues incrementales y lenguaje rioplatense uruguayo.
