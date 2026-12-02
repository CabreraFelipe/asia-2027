# Metele — continuidad 2/12/2026
Complementa, no reemplaza, el [maestro de 1/12](https://github.com/CabreraFelipe/asia-2027/blob/2d3d37ccd621b123742e39416fa3f980345c85e8/staging/METELE_CONTINUIDAD_2026-12-01.md). Decisiones recientes del propietario prevalecen. [Estado breve](METELE_ESTADO_ACTUAL.md), AGENTS.md y [gate](GATE_ACEPTACION_V12.md).

## Punto de recuperación
Código 82bed4df1a50a877d816ed11d4291f2a86ee09ac; CI 46981179879 SUCCESS exacta. Rama draft/metele-cardio-order. main 061bb34dc3735d38dfd14eeb77f1054f34b63578; development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe, protegidas. No despliegue ni migración.

## Cambios y evidencia
| Commit | Alcance | CI aprobada |
|---|---|---|
| 4ec536a | Rutinas importadas con notas, Gym guiado | 46965538170 |
| 7b803e5 | Cobertura nutrición importada | 46966583945 |
| 6a9c869 / 3917800 | Cierre de metas con nutrición opcional y prueba PDF navegador | 46967545007 / 46968914253 |
| 8ac379a | Deporte: tipo, prueba, lado, unidades explícitos | 46970340326 |
| c9802b1 | Restauración mixta de informes v1/v2, validador anterior rechaza v2 intacto | 46971823552 |
| 2d84c14 | Running: modalidad, tipo, hora, fecha editable | 46972746655 |
| 93606d5 | Planificación manual: acciones y dosis explícitas | 46973940384 |
| 189d659 | Catalogación y verificación de retratos | 46975098882 |
| a559e2e / d890602 / 7de0550 | Selector, exportación y gate de preservación integral | 46976431646 conjunta |
| db56c66 | 17 comparaciones de almacenamiento corregidas y 4 controles positivos | 46977613145 |
| 56ab59d | Categorías de retratos y carga | 46979107815 |
| 82bed4d | Cinco SVG oficiales sin redibujar | 46981179879 |

## Identidad y adjuntos
El propietario aportó Metele_Logos.zip y después archivos separados. Los cinco SVG (wordmark claro/oscuro, isotipo claro/oscuro, app icon) están en web/brand-v12 del candidato, tamaños textuales 8309/8309/1187/1187/2138 bytes; se comprobaron trazados, paleta y geometría idéntica entre versiones. Los PNG 180/192/512 y favicon fueron aportados, pero el acceso a bytes originales no se consiguió: no afirmar que estén en Git. No rediseñar. Usar claro sobre oscuro y oscuro sobre claro. Header, login, PWA y PDF definitivos pendientes. Escritura de integración visual rechazada explícitamente: no reintentar ni cambiar de ejecutor para eludir.
El usuario confirmó que los avatares deben ser imaginarios y creados por nosotros. Lámina nueva de veinte retratos cómic fitness generada en esta conversación, archivo a_clean_crisp_vector_style_comic_cartoon_illustra.png. No confundir con la lámina anterior; la herramienta portrait-preview.py tiene coordenadas anteriores, requieren ajuste y revisión. 20 originales, variantes de cabello cuando visible, no asignar logo personal a todos. Los manifest están vacíos, no hay PNG definitivos en Git. Procesamiento de archivos es limitación técnica independiente de bloqueos de seguridad; Codex puede ayudar con tareas permitidas si tiene acceso a los archivos.

## Bloqueos y preservación
Vacaciones 657589f CI 46739215914 verde aislada; integración bloqueada. Coach presupuesto 595cbb8; Salud/Novedades 25f85c3/d54dbac; pruebas de paridad portátil y gráfica; integración de logo en login/encabezado: rechazo explícito de herramienta, causa interna desconocida. No delegar para eludir, requiere resolución autorizada. Mantener servicios externos inactivos.
Requisito explícito: TODOS los datos existentes de V10.6. Ver matriz METELE_PRESERVACION_INTEGRA_V106.md. No equiparar 110 fuentes preservadas con datos; verificar fuentes, fechas, valores, imágenes, informes, series, cuentas, preferencias, Coach, IndexedDB (12 módulos definidos; respaldo readPair cubre preferences/gym), datos remotos Salud. No afirmar que los otros módulos contienen datos sin inventario. Copia independiente cifrada, comparación real autorizada, recuperación reversible y aceptación antes de corte. No copiar tokens ni permisos. No se ha accedido a datos reales.

## Piloto visible — necesidad del propietario
URL registrada: https://asia-v1142-candidate-staging.cabrerafelipe2003.workers.dev/v11.42/index.html. Última actualización confirmada b742d1ad80c9e7b119f25db6ca5c7bf2930df385, CI/deploy 46057920827 SUCCESS 27/11/2026. Huella remota actual no comprobada. El propietario quiere volver a ver avances navegables regularmente; preparar siguiente actualización exclusivamente sintética, idealmente identidad definitiva si desbloqueada. Separar código validado de publicado. El workflow asia-v12-pilot-update.yml se activa por modificación de staging/PILOT_UPDATE_APPROVED.md en development/multiuser; no editar ese disparador ni la rama protegida. Se requiere autorización específica, revisión del diff y destino, validación Chrome normal/lento y gate de entorno protegido; no cambiar secretos, recursos, flags o esquema. No desplegar desde este chat. No introducir datos personales ni invitar amigos al piloto.

## Forma de trabajo
Lotes de commits coherentes, 4–5 mejoras cuando corresponda; CI conjunta de cambios compatibles, validaciones secuenciales para migración/seguridad/almacenamiento. Revisar diff y SHA remoto; corregir fallos antes de dependencias. Auditoría dos veces por día. ChatGPT commits ordinarios; Codex diagnóstico y procesamiento local permitido, instrucciones concretas cuando disponible. No prometer trabajo en segundo plano. Consultar al propietario antes de cambios significativos, nuevos servicios o despliegue. MET-001/003 aprobadas, MET-002 pospuesta. V12.0 requiere funcionalidad completa, datos íntegros y aceptación; no beta reducida.

## Punto estable consolidado — 2/12/2026
Código d3eb8cc9c0e1130420f5071d6e934cf6389007fb, [CI 46988765720](https://github.com/CabreraFelipe/asia-2027/actions/runs/46988765720) SUCCESS: ambos jobs, build, package, Chrome normal y lento e inspector. Evidencia anterior: 67b17bf/46983585652 continuidad; 8d2c08f/46984282918 doble Chrome; 950138e/46984801027 protección exacta SVG; 93c1f1e/46986304214 detalle de informes; ddf84f6/46987291857 nombres de planes y calendario; d3eb8cc/46988765720 navegación dieta. Todas SUCCESS. No pruebas físicas ni locales en esta revisión. Nuevo bloqueo documentado: escritura de control adicional del paquete piloto rechazada explícitamente; no reintentar ni delegar para eludir. Ramas protegidas main 061bb34 y development/multiuser 524f0ea intactas.

Nueva decisión del propietario: migración transparente obligatoria en vistas nativas, como si los datos siempre hubiesen estado allí. Ver matriz y gate; no implica ejecutar la migración ni sortear bloqueos.

## Consolidación de historiales y evidencia — 2/12/2026
Último código estable 359af44c2d13a41bdcec3797cb23da0d70ead1ca, [CI 46991350215 SUCCESS](https://github.com/CabreraFelipe/asia-2027/actions/runs/46991350215). 37c6515/46990117906 continuidad y preservación, deb8bd9/46990432046 evaluación nutricional semanal y 7a12204/46990706692 historial Running: SUCCESS. 359af44/46991350215 agenda e historial deportivo: completed/success al comprobar. Reproducción local en Chromium 144.0.7559.96 de los renderers copiados del código 359af44 con dependencias simuladas y datos sintéticos: 16/16 comprobaciones PASS (41 carreras, páginas 20/20/1, orden, apertura de detalle, límites, retorno, vacío y ausencia de mutación; dos perfiles deportivos, orden agenda/historial, diferencia de plan/evento/registro, detalle, medición, vacío y ausencia de mutación). No es ejecución del paquete completo ni prueba de migración, sincronización o aceptación física. No presentar una simulación de DOM como Chromium. Los tests integrales siguen siendo el gate. No hubo acceso a datos reales ni despliegue.

## Siguiente punto de cierre
No ampliar alcance. Comparación a 359af44: 76 commits por delante del piloto b742d1a, 0 por detrás, 114 archivos, ninguna eliminación reportada; único cambio de workflow es CI auxiliar. Huella y entorno remoto no comprobados. Pendientes de lanzamiento: identidad visual definitiva y retratos originales; resolución autorizada de bloqueos documentados (Vacaciones, Coach, Salud/Novedades, paridad y gráfica, logo, control adicional de paquete); servicios reales, entorno separado, actualización segura, inventario y recuperación íntegra con vistas nativas, pruebas físicas y aceptación. No aplicar SQL ni activar servicios. El piloto sintético necesita revisión de paquete/destino y aprobación específica, no implica migración ni beta con datos reales.

## Inventario permanente de identidad — 2/12/2026
[Inventario de 39 originales y ZIP](METELE_IDENTIDAD_RECURSOS.md). Confirmados cinco SVG en Git con tamaño/huella; 34 variantes adicionales localizadas por metadatos, no archivadas todavía. La extracción de bytes del ZIP y de cinco archivos individuales no fue autorizada. No redibujar, no confundir inventario con copia real, no reintentar accesos rechazados. Sin cambios en activos, UI o despliegue.

## Regresión de historial largo Running — 2/12/2026
Base 336ab0a (documentación de identidad; CI 46993360833 pendiente al iniciar), código d65ce28/46992708229 SUCCESS confirmado. Se incorpora al Chrome normal/lento un caso reproducible del UI Running empaquetado y dominio fuente en documento anónimo about:blank, 41 sesiones sintéticas creadas con R.addSession, botones de navegación, límites, detalle antiguo, estado vacío tras refrescar y comprobaciones de ausencia de mutación/guardado. No entra en sesión, no modifica cuenta ni persistencia, no reintenta operaciones bloqueadas. No se han ejecutado estas nuevas pruebas; CI pendiente. El caso no equivale a aceptación real ni migración. Identidad: cinco SVG confirmados en Git, los otros formatos originales están localizados en inventario pero acceso a bytes no autorizado; el propietario pidió no volver a solicitar archivos.
