# B05 — 070 candidata (21/12/2026)

Producción 069.1 confirmada en b3df47504ccfd0af4b026e95276079c1a0b86e95, 501/501, check Workers Builds 157154127138. No intercalar otras entregas.
Candidato 070: 97a0c90c1f9c346241d6ab61258614e7a1048d6b, parent f90d6f2a8d34f8e4c7a31cf02e9bba973c49c19e, raíz f32674a392cc1cfdd5bf516dea6ee239013a17e1, subtree metele 0ae4d0e78566d81ac5ca38dcadfda4dbc48ccf54. Rama validation/metele-claude-baseline, CI 50911029590; inicialmente queued. Producción sigue 069.1.

## Cambios
- Shell: efecto de opacidad 0.88→1 al cambiar pathname comprometido dentro de la misma cuenta, tokens compartidos de 069.1, sin retraso, sin remount de Outlet, sin captura de ruta vieja y sin transform en main. No actúa en primera carga, revalidación, cambios de cuenta ni movimiento reducido. Cancela efecto previo y al activar reducción.
- Pestañas inferiores: indicador de selección visible, animación breve de color/opacidad/escala, mismo tamaño táctil, paleta/Manrope. Pseudo elemento sin transición en reducción de movimiento.
- Nueva prueba e2e en móvil/escritorio: cuenta sintética, borrador activo, cambio Dieta/Gym/Inicio, conteo de animaciones sobre main sin reemplazar DOM, indicador aria-current, reducción de movimiento, valores kg/reps y serie hecha preservados, ancho viewport. Solamente tres archivos: src/routes/shell.tsx, src/styles.css, e2e/account-isolation.spec.ts. Sin datos reales, cambios API, migraciones ni nuevas dependencias.
- Esperado 503 pruebas (369 internas + 8 backup + 126 browser); no afirmar resultado antes de confirmar logs. Comprobar CI completo, comparar árbol y CAS de producción, confirmar nuevo Workers Builds exacto en caso de promoción. Si fallo, corregir causa antes de publicar, no relajar pruebas. Después retomar faltantes funcionales de Gym.
