# Metele V12.0 — B05, entrega 087 candidata (22/12/2026)

**Producción permanece en 086** — `6ea47b55b730699d15bb7095af661e5eb2a71932`, Cloudflare check 157599383907 successful, 586/586 pruebas.
Candidata sin publicar: `3a18fbbb30cddd769ee5f32b66900b612cd52b65`; raíz `305f4d771a21b84d5e71bc6fba7863c34f4bc264`, subárbol metele `6a9e61f1d7d77b1947fba98495b1c737db523133`. Rama `validation/metele-claude-baseline`.
CI: [51044395786](https://github.com/CabreraFelipe/asia-2027/actions/runs/51044395786). Esperado 421 unitarios/Worker + 8 fixtures + 162 Playwright = 591. No declarar aprobado hasta logs exactos de ambos jobs.

## Cambios
- Dentro de «Ver rutina», modo «Ordenar ejercicios» con flechas accesibles arriba/abajo; «Pronto» oculta esta edición. Diseño móvil, paleta y voseo uruguayo. Sin arrastre aún, para evitar gestos ambiguos durante entrenamiento.
- Mueve objetos completos de la sesión, nunca reatribuye valores. Las superseries contiguas son bloques indivisibles; los bloques con cualquier dato (incluido 0, aproximaciones y valores parciales) o grupos no contiguos, quedan fijos. Solo se intercambian bloques adyacentes que no empezaron. El ejercicio activo sigue seleccionado por referencia exacta incluso con homónimos y se mantiene la navegación; foco en control movido, o fila si no puede seguir moviéndose.
- Usa lock, persistencia y control de borrador ya vigentes; no modifica temporizador, rutina original, metadatos, historial anterior ni otras cuentas. Reordenamiento persistente tras recarga y exerciseOrder en sesión guardada.
- 4 archivos exclusivos de metele; sin cambios schema, backup, Workers, IA ni V10.6. Smoke local del helper aprobado; CI completa pendiente. E2E cubre bloque agrupado, serie hecha, valor parcial 0, selección activa, descanso, recarga, orden guardado y rutina intacta.
- Limitación deliberada: no reordenar bloques empezados ni grupos legacy disjuntos; no pruebas físicas iOS/Android.
- Próximo: validar SHA exacto, si ambos jobs aprueban promover con CAS y confirmar Cloudflare. Si falla, corregir causa exacta. Después inventario de discos configurable y aproximaciones, alternativas según equipamiento (sin inventar metadatos), multimedia y deportes; animaciones integrales planificadas en etapa dedicada.

[Entrega 086](https://github.com/CabreraFelipe/asia-2027/blob/57c5e09af99dc1c4c83c5803a63bdbedeb7b211a/metele/CONTINUIDAD_B05_086.md).
