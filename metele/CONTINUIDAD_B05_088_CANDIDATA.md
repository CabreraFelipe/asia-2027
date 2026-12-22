# Metele V12.0 — B05, entrega 088 candidata (22/12/2026)

**Producción permanece en 087** — `cb1fd90bf45e512ad8f827846b8139e39bdbb425`, Cloudflare check 157603781706 successful, 591/591 pruebas.
Candidata sin publicar: `f668298e0feb400151d8021964e5890bc57237f7`; raíz `9981393cc5a1161bbadb0ca69a33fd6afcb0a09b`, subárbol metele `09719bf978e5c282fa71072154a2dfaccfc3b83c`. Rama `validation/metele-claude-baseline`.
CI: [51045687881](https://github.com/CabreraFelipe/asia-2027/actions/runs/51045687881). Esperado 426 unitarios/Worker + 8 fixtures + 164 Playwright = 598. No declarar aprobado hasta logs exactos de ambos jobs.

## Cambios
- Calculadora de discos independiente y dentro de la sesión: panel «Discos disponibles», pares finitos para pesos estándar de 25 a 1,25 kg, validación 0–50 pares por peso. Modo estándar anterior intacto (pares ilimitados); «Guardar discos», «Volver a discos estándar». Preferencia local por cuenta/dispositivo, no se sincroniza ni incluye en backup, peso de barra sigue editable por cálculo. Datos malformados de almacenamiento se ignoran; error al guardar se informa.
- Algoritmo acotado de búsqueda de mayor carga menor o igual al objetivo, mínimo de discos por lado para esa carga. No supera stock. Aproximaciones 40/60/80 existentes se calculan según la carga efectiva alcanzable y los mismos pares, sin usar una serie imposible. Presentación clara con peso total, discos por lado agrupados por cantidad y aproximaciones en filas. Voseo uruguayo, paleta Metele, solo barra libre. No carga real ni inserta filas automáticamente.
- 6 archivos exclusivos de metele; sin schema, backup, Worker, IA ni V10.6. Smoke local verificó 681 objetivos con combinaciones exhaustivas, además del caso estándar y aproximaciones. CI completa pendiente. E2E cubre stock, validación de cantidades, recarga, sesión activa, aislamiento misma computadora/navegador y reset.
- Limitaciones: pesos estándar listados, no discos personalizados de otros tamaños ni libras; no stock centralizado, no sincronización entre dispositivos y no pruebas físicas iOS/Android.

## Siguiente
Validar SHA exacto, promover con CAS solo tras ambos jobs exitosos y confirmar Cloudflare. Luego 089: botón explícito de aplicar aproximaciones sugeridas a las filas vacías de la sesión (nunca borrar/sobrescribir datos, no marcar hechas); no automatizar prescripción. Revisar restantes filas B05 (notas de sesión, cardio por fase, alternativas según material, catálogo/media, evolución). Animaciones integrales en etapa dedicada, conservar preferencias de movimiento reducido.

[Entrega 087](https://github.com/CabreraFelipe/asia-2027/blob/f748320d112a7fcd8e2ac03d21adbe9fd740657e/metele/CONTINUIDAD_B05_087.md).
