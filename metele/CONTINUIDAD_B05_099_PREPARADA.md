# METELE · continuidad B05 099 preparada (098 en revalidación)

22/12/2026, Uruguay.

## Estado 098
- Producción **097** `90cd5927973fa4cca70e725b9decbd861602d92a` (665/665, Cloudflare success 158145052893).
- 098 candidata `6a3376f6d6200a6ce11c975c5488f8d889cef74e` árbol `0e90c3c375eaad4da149c8db2a2971293ddf18c9`, CI https://github.com/CabreraFelipe/asia-2027/actions/runs/51201936694. Delta exacto de cinco archivos previstos.
- Primer intento: baseline completo OK (474 Vitest + 8 fixtures), navegador 187/188. Falló test preexistente «only one tab can edit a workout and a second tab resumes the latest data» en signIn, no en lógica de entrenamiento: logs muestran D1 local SQLITE_BUSY al insertar sesión. Ambos proyectos del recorrido nuevo 098 pasaron. Reejecución del job browser iniciada (intento 2). No promover hasta CI completo y Cloudflare. Si recurre el bloqueo local, aislar/serializar proyectos en CI sin quitar pruebas; mantener los tests de concurrencia dentro del mismo escenario.
 
## 099 lista para iniciar validación después de publicar 098
- Rama separada `draft/metele-b05-099-media`, commit `d56866d52b091c2aeeda46e455ee44e43884eb2c`, árbol `38e08e6371dfe0d919f029321c15673e57b88e66`, padre exacto 098 candidata. NO es la rama de validación todavía; no se despliega.
- Seis archivos bajo metele/: worker/modules/gym.ts, src/icons.tsx, src/modules/gym/guide.tsx, src/modules/gym/routes.tsx, test/gym.test.ts, e2e/account-isolation.spec.ts.
- Reordena catálogo: filtros horizontales por músculo, búsqueda, una sola ficha desplegada, iconos de mancuerna/foto/video, formulario de nuevo ejercicio bajo acción discreta (no siempre visible), y guardado con protección contra doble envío. Guía compartida entre catálogo y entrenamiento, botón «Fotos y video», técnica, CTA de video seguro (href existente http/https, sin incrustar), galería navegable.
- Fotos: recupera únicamente imágenes privadas ya importadas que tienen kind=exercise, del usuario autenticado, nombre exacto de ejercicio importado y único entre los nombres normalizados de su catálogo; máximo seis recientes. Las fotos heredadas carecían de ID de ejercicio: para evitar atribuciones erróneas no se vinculan a ejercicio nuevo ni homónimo. Se muestran como «De tu respaldo», no como instrucciones verificadas. Sin fotos indica «Sin fotos por ahora». No se modifica el respaldo ni la base de datos, y se mantiene CSP y autorización por cuenta del endpoint /api/photos/:id. No se usa el imageRef heredado como URL externa.
- Fuente auditada: https://github.com/yuhonas/free-exercise-db/blob/main/README.md distingue datos liberados de imágenes cuyo derecho no está garantizado; no reutilizar automáticamente imágenes referenciadas por slugs heredados. Catálogo público de fotos y videos todavía pendiente; los videos heredados se conservan como vínculos (no se verificó todo su contenido).
- 1 test Worker de aislamiento y homónimos, 1 prueba E2E (dos proyectos; catálogo, búsqueda/filtro, galería, video, ejercicio nuevo y guía durante sesión). Conserva pruebas existentes con cambio de etiquetas. Esperados tras 098: 475 Vitest + 8 fixtures + 190 navegador = 673. **Aún no ejecutados.**
- Cuando 098 esté publicada: confirmar que 099 sigue siendo descendiente directo del árbol validado; CAS rama validation/metele-claude-baseline de 098 a 099. Validar typecheck, lint, build, pruebas, delta y Cloudflare antes de promoción.

## Próximos pasos
- Desarrollar una biblioteca de medios universales con referencias/licencias verificadas, almacenamiento propio, mapas de identidad explícitos y contenido técnico revisable. Incluir running y otros deportes, no limitarse a rutina de fuerza.
- Evaluar vínculo explícito de fotos propias con ID estable durante respaldo/restauración (no inventar asociaciones por nombre ambiguo).
- Mantener interfaz intuitiva, paleta, navegación, animaciones con movimiento reducido, lenguaje rioplatense uruguayo y entregas pequeñas.
