# Metele V12.0 — B05 / 080 candidata
Fecha local: 21/12/2026. **No publicada.**
- Candidata: a7b06b4b40814b2854b0bdf49bba1ccb7d4bafb3
- Rama: validation/metele-claude-baseline
- Padre validado 079: f88e049a272ee2a5ff8ec983b6f83b4f9e34cac0
- Árbol raíz: dd3570acd92af0baa9e643f4d0ead9d464233922
- Subárbol metele: e3f16f8591378fae0fc743802aae77d857e46a32
- Producción permanece en 47cf1f7d7ccef5f0a0507eda50080bbe8353583a; check Cloudflare 157229005647 success para el SHA exacto.
- CI aislada push: 50933290604, inicialmente queued. Esperado 550 (390 de unidad/Worker, 8 fixtures, 152 navegador). Verificar logs, conteos y SHA antes de promoción, luego verificar check Cloudflare del SHA de producción por CAS.
## Alcance
6 archivos en un único commit (shared/progreso.ts, worker/modules/progreso.ts, src/modules/progreso/routes.tsx y sus pruebas shared/progreso.test.ts, test/progreso.test.ts, e2e/account-isolation.spec.ts). Máximo peso realmente registrado separado del 1RM estimado; este último usa series de 1–10 reps y se compara sin redondear. Excluye aproximaciones, no completadas y valores inválidos; desempate determinista. Cálculos previos de volumen intactos; nueva propiedad aditiva de API loadPrs; se mantiene prs. Misma paleta, detalle de estimación desplegable. Series históricas agrupadas por nombre exacto, sin normalizar ni unir alias. Sin cambio de esquema, sin avisos de récord ni animación. Pruebas agregadas para orden/redondeo, elegibilidad, aislamiento y visualización.
## Seguimiento
Si falla la CI, corregir candidata exclusivamente y volver a validar. Si pasa, promover exactamente el árbol probado al ref de producción con CAS, guardar evidencia y confirmar despliegue. Luego 081: diseñar vinculación estable y aditiva al catálogo, no asociar automáticamente nombres ambiguos; conservar historial sin ID, importación, respaldo/restauración, sesiones y recibos. Antes de celebrar récords, verificar identidad y computar comparación histórica segura. Sin pruebas físicas de iOS/Android ni WebKit. No abrir nuevos bloques ni acumular cambios antes de confirmar publicación.
