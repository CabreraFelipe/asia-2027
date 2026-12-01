# Protocolo de prevención de regresiones Metele
## Aprendizajes de fallos verificados
- 203–205: pruebas de igualdad de código legado deben permitir únicamente los cambios exactos aprobados; revisar TODOS los escritores de un mismo estado, incluidos renderizadores posteriores, inicialización y reapertura. No corregir solo la etiqueta.
- 206: cambiar un contrato implica revisar todos sus consumidores, incluidas pruebas D1/R2 y harnesses. Autorización no se relaja para hacer pasar un test.
- 207: un nuevo módulo fuente no existe automáticamente en dist. Registrar cada dependencia explícita en el build, verificar imports de pruebas contra el paquete generado y mantener secretos/servicios fuera de activos públicos.
## Gate por bloque
1. Leer CI del SHA activo y los logs de cualquier fallo. No mezclar funcionalidad nueva en la rama activa con correcciones críticas.
2. Antes de cambiar un contrato, inventariar consumidores directos e indirectos en src, tests, build, Worker y adaptadores. Si se agrega un archivo, revisar empaquetado y dependencias transitivas, manifest y ruta real. Si cambia persistencia, revisar esquema, validación, sync, reconciliación, export/import y compatibilidad.
3. Ejecutar comprobaciones reproducibles disponibles antes del commit. Distinguir pruebas aisladas, de paquete, runtime y físicas. Si no se dispone de entorno de ejecución, consignar explícitamente qué queda sin ejecutar; no afirmar éxito.
4. Guardar 4–5 mejoras coherentes cuando sean compatibles; las correcciones de un gate no necesitan funcionalidades de relleno. Confirmar SHA y CI completa de ese SHA; si falla, corregir antes de promover. Adelantar trabajo independiente solo en ramas auxiliares.
5. Mantener main V10.6 intacta, datos personales sin migrar y piloto sin activar servicios reales o desplegar sin autorización. Documentar decisiones, fallos y evidencia.
