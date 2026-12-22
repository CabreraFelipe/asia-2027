# METELE · continuidad B05 096 candidata

22/12/2026 (Uruguay).

## Producción confirmada
- 095: `1645b0e80e97d7c7c10ab80cc55e763e0af64d97` (rama `metele-v12`).
- Cloudflare Workers Builds 158112693459 success, versión 41505a1c-8c8a-4015-b2f6-03e05252eff0.
- CI 51070026877: 465 Vitest + 8 fixtures + 178 Playwright = 651 pruebas aprobadas.
- Guardado y avance atómicos, sin avance por reintento/entrenamiento manual/descarte, revisión rotada, fallback de borrador seguro.

## 096 candidata (NO publicada todavía)
- Rama `validation/metele-claude-baseline`, commit `55cdcbdc0f8a498807ae70dcc49e3f842aa37c70`, tree `c39d4b18aba4089f0835ce9550331a1892b4cf6a`.
- CI: https://github.com/CabreraFelipe/asia-2027/actions/runs/51193097028.
- Gym Hoy: rutina correspondiente y botón Empezar entrenamiento; días libres y semana compacta por días, próxima rutina por orden, completado, revisión si rutina archivada, error real/recargar; borrador activo prioridad; acceso a elegir manual. No lista de rutinas en la portada.
- Inicio planificado: verifica token y fecha local, datos frescos y rutina activa dentro del Web Lock por cuenta; no reemplaza borrador. Se conserva guardado anterior y modo manual. Actualiza datos al volver a la app o cambiar día.
- Mi planificación (/gym/planificacion), controles propios y táctiles, por días/orden, días descansos, agregar, subir/bajar/quitar, elegir próxima rutina, guardar con revisión esperada y confirmación propia para desactivar. Flechas internas y guardas al salir. Paleta vigente, es-UY, iconos originales, movimiento reducido.
- Al reorganizar un plan ya completado ese día, conserva lastDoneDay y respeta nueva próxima posición; no reabre la sesión de hoy. Sin migración. Desactivar/rearmar es explícito.
- 1 nueva prueba Worker y 3 casos Playwright (6 ejecuciones). Mujeres/hombres no diferencias en esta funcionalidad; no se tocaron datos reales. Total esperado: 466 + 8 + 184 = 658, pendiente de CI.
- Pruebas cubren calendario, descanso, desactivar modal propio, orden, inicio manual que no mueve plan, reanudar y completar plan, archivada, cambios sin guardar y ancho disponible móvil. No se afirma inspección visual manual ni producción de la 096 hasta verificación.

## Siguiente
1. Validar 096 completa; si falla, corregir solo causa. Promoción CAS y confirmación Cloudflare. Dar acceso visible al usuario para revisión. 
2. B05 continuar «Máquina ocupada»: alternativas relevantes y explicación breve, acceso desde ejercicio en entrenamiento sin perder series/identidad/historial. Verificar módulo existente de sustituciones antes de implementar para no repetir trabajo. 
3. Revisar iconografía y pulido transversal, calculadora de discos, imágenes/video por ejercicio y por modalidades deportivas (running y deportes), animaciones transversales accesibles. Preservar V10.6, español rioplatense uruguayo, deploy frecuente y pruebas controladas.
