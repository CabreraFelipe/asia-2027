# Metele V12.0 — B05 078 candidata

21/12/2026. Producción 077 confirmada (537/537, Cloudflare 157211622210). Usuario pide finalizar esta mejora y retomar B05 funcional.

- Producción: 0974ff181d7e7b4e91207c66d2093ad321a323c1.
- Candidata: 29f408ec021656be9a6dcfe7ffac24754ce208cc.
- Árbol raíz: 14e6e3b9ff21bc4ac38e210ff462422c1529829e; metele: 67cb71d54b5a7fc0901171edc5336cbd0339a88b.
- CI: https://github.com/CabreraFelipe/asia-2027/actions/runs/50927839991 (en curso); 541 esperadas = 385 unit/worker + 8 fixtures + 148 Playwright. No afirmar aprobación hasta verificar.

## Alcance
- metele/e2e/account-isolation.spec.ts
- metele/src/modules/progreso/goals.tsx
- metele/src/modules/salud/routes.tsx

Tres confirmaciones restantes: borrar pesaje, generar clave nueva (invalida anterior, primera generación no requiere confirmación), cerrar meta. Se mantiene API por cuenta y datos originales; guard de reentrada para rotación. Las nuevas pruebas teléfono/escritorio comprueban cancelar y confirmar sin alertas nativas, conservación de otros pesajes, una sola rotación tras confirmación, huella de clave sintética (no plaintext), formulario y meta activa preservados al cancelar, cierre exacto al confirmar. Coral destructivo, paleta sin cambios. Auditoría de los 31 archivos TS/TSX/JS/JSX de src en el árbol base más patch de 078: cero llamadas directas confirm/alert/prompt. Los permisos/diálogos del SO se mantienen. Dispositivo físico iOS/Android no probado, Chrome responsive no es Safari real.

## Reanudar B05 (sin desvíos estéticos)
Tras validar 078 y confirmar Cloudflare exacto, próxima entrega 079: resumen post guardado. Train.finish() ya recibe result.id en POST /gym/sessions y conserva el recibo idempotente; navega hoy a /gym/historial. Usar el id exacto devuelto, ruta de resumen independiente, obtener GET /gym/sessions/:id vía useAccountApi; tratar inexistente/cuenta ajena y errores sin inventar datos ni arriesgar guardado, comprobar también reintento de respuesta perdida. Resumen breve de sesión guardada; historial accesible, no recalcular récords por nombres ni confeti prematuro. Después métricas de récords/identidad de ejercicio y demás filas pendientes de CONTINUIDAD_B05_APERTURA.md. Verificar regresiones y despliegue frecuente. Validación WebKit/dispositivo queda anotada para etapa de calidad, no ampliar este desvío sin solicitud.