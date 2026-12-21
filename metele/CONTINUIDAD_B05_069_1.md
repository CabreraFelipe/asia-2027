# B05 — cierre 069.1 (21/12/2026)

## Producción confirmada
- Candidato: f90d6f2a8d34f8e4c7a31cf02e9bba973c49c19e (069 + corrección semántica 069.1).
- Producción anterior: db78d7929ce668ca287142cedc4fc8034907ec38 (068).
- Producción publicada: b3df47504ccfd0af4b026e95276079c1a0b86e95 (rama metele-v12).
- Árbol raíz exacto validado: 0106bd75b300d96e8ab1228315b8702bc95bafab; subtree metele: 820dd445e0f5b0eb8980b3c06d02ad233aa5ed5d. Fuera de metele no cambió ningún archivo.
- Cloudflare Workers Builds: metele, check 157154127138, head exacto, completed success.
- CI 50908900564: intento 1 baseline success (typecheck/lint/build, 369 internas, 8 fixtures); browser 123/124 por bloqueo local D1 SQLITE_BUSY al crear un usuario sintético en el login, antes de editar. Sin modificaciones ni desactivar tests, intento 2 browser job 157150799993: 124/124 (3.4m), conclusión agregada success. Total 501/501 (369+8+124) para el mismo SHA. Primer candidato 069 tuvo una infracción de lint semántica corregida en 069.1.
- Sin datos privados reales, llamadas a IA real ni migraciones. Sin comprobación manual en dispositivo físico.

## Alcance
Una vista enfocada por ejercicio, navegación anterior/siguiente, resumen desplegable y salto directo, mantener todos los datos del borrador, selección del ejercicio con error oculto y reanudar en el primer ejercicio no terminado. Primitivas compartidas de movimiento de 150/200 ms con curva común, animación de entrada, progreso y apertura/cierre; respeta reducción de movimiento. No cambios de API, esquema ni respaldos. No se persiste la selección visual manual.

## Siguiente entrega 070 (separada)
Transición breve al cambiar de sección de Shell, sin remount de Outlet, sin conservar captura de contenido privado, sin efecto en revalidaciones/cambio de cuenta o primera carga; indicador de sección activa con transición y preferencia de movimiento reducido. Validar en móvil y escritorio, borrador de Gym conservado y navegación sin demora. Preparación no es publicación: candidato separado después de cerrar 069.1. Mantener paleta/Manrope y UX transversal definida en UX_PRODUCTO_METELE.md. Luego retomar recuperación de funcionalidades Gym por entregas independientes. No desplegar sin conjunto verde y comprobar Cloudflare.
