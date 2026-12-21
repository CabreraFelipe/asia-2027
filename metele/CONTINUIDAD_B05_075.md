# Metele V12.0 — B05 075 publicada y cerrada

21/12/2026. Entrega anterior documentada en CONTINUIDAD_B05_075_CANDIDATA.md.

- Candidata: 1bbd5ed8ed173427130b6b37c88067f39352d23b.
- CI aislado 50919672506, resultado success; jobs 157184943046 (385 unit/worker + 8 fixtures), 157184943727 (138 Playwright, teléfono y escritorio). Total 531/531. Logs verificados por SHA.
- Producción: d2b2f971b4e6dec3d110e5fdd07672e5140caba5. Árbol raíz 89b0e1fcbbc8ca08def3d0ad19ce10caebde80db; metele 08538aabe0dc07b6d9dadbd49551c7a2d16908d3. Cloudflare Workers Builds: metele, check 157199794937 completed/success por SHA exacto.

## Criterio transversal solicitado
No usar alert/confirm/prompt del navegador para decisiones propias de Metele, ni en iOS, ni en Android, ni en escritorio. Botones y diálogos propios con tokens vigentes y español rioplatense uruguayo; sin nuevos colores ni mensajes largos. Los permisos obligatorios del sistema (cámara, notificaciones, etc.) no son sustituibles por un diálogo propio. Validación física de Safari/iOS y Android pendiente; Playwright ejecuta Chrome con tamaños teléfono y escritorio, no equivale a hardware real.

Inventario completo de llamadas directas confirm/alert/prompt en los archivos TS/TSX/JS de src del árbol 075: 11 confirmaciones restantes:
- src/modules/gym/routes.tsx: 2
- src/modules/dieta/routes.tsx: 5
- src/modules/dieta/meta.tsx: 1
- src/modules/gym/history.tsx: 1
- src/modules/progreso/goals.tsx: 1
- src/modules/salud/routes.tsx: 2

Próximo: 076 completar Gym (reemplazo de borrador, archivar rutina, borrar sesión) con preservación de lock, revisión y aislamiento; luego migrar Dieta, Salud, Progreso en tandas separadas. Retomar resumen posterior al entrenamiento al cerrar migraciones. No modificar main, evitar regresiones y desplegar de a poco.
