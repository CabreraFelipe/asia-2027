# Metele — continuidad | 2026-12-01
## Estado verificado
- main: 061bb34dc3735d38dfd14eeb77f1054f34b63578 (V10.6), intacta.
- development/multiuser: a2b6ac3bcd9554417315a608a5cf9f7f3af06dc4 (commit 205). CI verde: PWA 46704902675, D1/R2 46704902861, fuentes 46704902754, Chrome normal y lento 46704902785. No equivale a aceptación física ni despliegue.
- draft/metele-avatars: 891ff45e2f2b2f70e4440bb4b92060922aa7c0c5. 20 diseños, 100 variantes previstas, 15 comprobaciones aisladas; manifest vacío. Faltan activos individuales y variantes, selector visual y carga propia cifrada. Rebasar sobre candidato verde y revisar antes de integrar.
- draft/personal-vacations: 4036d1b583618260420783af2dc2b531d760f2a7. 38 comprobaciones aisladas (15+11+12), últimas 12 con código nativo y parche de calendario en memoria, datos sintéticos. Pendiente prueba Node del paquete real, Gym PRO, persistencia cifrada, interfaz, recomendaciones completas y regreso al plan. No integrado.
## Decisiones
- Ver staging/METELE_BRIEF_MARCA_Y_ROADMAP.md: marca Metele, lema Por vos., wordmark metele., isotipo m., icono m. oscuro sobre claro. Punto separado. Paleta #0B1422 #152235 #FFB037 #F2F5FA #9BADC3 #FFBD55. Nombre/apodo sustituye Mi progreso; meta editable separada; avatar superior izquierdo y privado. No redibujar logos aprobados.
- Agrupar 4–5 mejoras coherentes por commit. Corregir regresiones, repetir pruebas y adelantar en ramas auxiliares. Confirmar CI por SHA con actions/runs?head_sha=; no depender del listado que filtra PR.
- Migración solo con autorización expresa: respaldo cifrado, inventario, restauración aislada, comparar hashes/registros y aceptación personal. V10.6 operativa. Preservar Asia 2027 y vacaciones 26/12/2026–07/01/2027, retorno 08/01/2027, rutina original, nutrición flexible, avisos y actividad true/false/ausente. Ver METELE_VACACIONES_Y_MIGRACION.md. No transferir credenciales ni inventar registros. Verificar Salud y servicios externos por separado.
## Próximo orden
1. Recursos aprobados de marca y avatares, variantes, revisión visual y pruebas; integrar en bloque aislado.
2. Vacaciones: persistencia, vista previa, calendario, PRO, recuperación, intensidad, equipo, avisos, aislamiento y restauración; no ejecutar un borrador.
3. Home, novedades y actualización segura, cierre/metas e informes, Coach y servicios reales, validación física y beta según brief. Conservar funcionalidades.
4. No modificar main, datos personales ni desplegar sin autorización. V12.0 no liberada.
