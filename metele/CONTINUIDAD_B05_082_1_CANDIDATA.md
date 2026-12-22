# B05 — 082.1 candidata
22/12/2026 (Uruguay). No publicada.
- 082 `266ec996335398e17717290913324b9af8447628`, CI 50964924180: baseline 157336117169 falló typecheck (TS2551 en tests de marcas) y lint (aria-label en div genérico); build, 405/405 unit/Worker y fixtures exitosos. No promover ese SHA. Browser todavía en curso al preparar la corrección.
- 082.1 `a75144df3b8339bc9bbee452d425e529d914213e`, raíz `5871ae5b2d8aed34f4edf7f156da006e860bbdb9`, metele `4e0809ecdba636a7ab8b4a87b7b7b9bcf941726f`, CI 50965390307. Cuatro archivos: tipo de identidad de marca explícito (propiedades opcionales), role group para opciones del catálogo con nombre accesible, dos imports de respaldo corregidos. No se reducen controles ni tests. 
- Pendiente verificar ambos jobs y logs de candidata exacta, 567 pruebas esperadas; promoción CAS únicamente si todo pasa, Cloudflare exacto y cierre de continuidad. Producción sigue 081.1 `66ff0c52ecbc055334c3050c24ec1520e03a1a10`. No pruebas físicas.
