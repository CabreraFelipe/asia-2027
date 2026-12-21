# Metele V12.0 — B05 entrega 075 (candidata)

Fecha: 21/12/2026. Prioridad solicitada: sustituir las confirmaciones nativas de navegador por diálogos propios de Metele, respetar el diseño actual y la paleta exacta, sin textos largos.

- Producción verificada 074: d2c1f74f8a9636df3a6c96842d207642856fbab6 (527/527; Cloudflare OK).
- Candidata 075: 1bbd5ed8ed173427130b6b37c88067f39352d23b
- Árbol raíz: 89b0e1fcbbc8ca08def3d0ad19ce10caebde80db; árbol metele: 08538aabe0dc07b6d9dadbd49551c7a2d16908d3
- CI aislado: https://github.com/CabreraFelipe/asia-2027/actions/runs/50919672506 (en curso al registrar; 531 pruebas esperadas, no verificadas aún).

## Alcance
Tres confirmaciones del entrenamiento activo: guardar, descartar sesión, descartar borrador pendiente por conflicto. Componente reutilizable con dialog HTML estilizado, foco inicial en Cancelar, teclado y Escape seguro, restauración de foco, cancelación al desmontar. Se revalida identidad del borrador y lease tras la confirmación asincrónica. Sin cambios de API ni datos. El resto de confirmaciones nativas permanece y deberá migrar por entregas pequeñas.

Paleta original por tokens CSS: noche #0B1422, tarjeta #152235, borde #243450, texto #F2F5FA, secundario #9BADC3, ámbar #FFB037, coral #FF8A7A. Animación breve con respeto a movimiento reducido. Contrastes texto/tarjeta 14.65:1, secundario/tarjeta 6.98:1, noche/ámbar 10.13:1, noche/coral 8.06:1. No se añadió ningún color nuevo. Prueba física iPhone pendiente.

## Próximo paso
Verificar los resultados completos y logs por SHA; corregir cualquier regresión; promover solamente el árbol candidato exacto si todo está aprobado, confirmar Cloudflare por SHA, cerrar continuidad. No desplegar 075 antes de terminar la validación. Continuar migración de diálogos y después retomar resumen de sesión guardada e identidad exacta para récords. Política: no acumular entregas, no mezclar cambios fuera de metele.
