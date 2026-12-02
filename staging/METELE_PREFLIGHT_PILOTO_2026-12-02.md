# Preflight del próximo piloto sintético — 2/12/2026
Registro de preparación, NO autorización de publicación.
## Referencias comprobadas
- Última publicación confirmada: b742d1ad80c9e7b119f25db6ca5c7bf2930df385, [run 46057920827](https://github.com/CabreraFelipe/asia-2027/actions/runs/46057920827), 27/11. Huella remota no comprobada.
- Base de este lote: 67b17bffeb68ca8fceaca8d50e1deb174b443b7d; código funcional recuperable 82bed4df1a50a877d816ed11d4291f2a86ee09ac, [CI verde](https://github.com/CabreraFelipe/asia-2027/actions/runs/46981179879). El commit de continuidad solo modifica dos documentos. [CI de continuidad](https://github.com/CabreraFelipe/asia-2027/actions/runs/46983585652): in_progress/pendiente en la consulta.
- [Comparación](https://github.com/CabreraFelipe/asia-2027/compare/b742d1ad80c9e7b119f25db6ca5c7bf2930df385...67b17bffeb68ca8fceaca8d50e1deb174b443b7d): 67 commits por delante, 0 por detrás, 112 archivos. Incluye dos SQL propuestos (0017 y 0018), no aplicar. No hay cambios al workflow de actualización del piloto ni a su archivo disparador en esa comparación; sí hay cambios documentales históricos a PILOT_MANAGED_HOTFIX_APPROVED.md, que no constituyen autorización actual.
- main 061bb34dc3735d38dfd14eeb77f1054f34b63578 y development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe, protegidas.
## Cierre de preparación
1. La CI auxiliar ejecuta ahora los dos modos del navegador existentes, normal y ASIA_SLOW_DIARY=1, sin tocar el script de paridad bloqueado ni habilitar servicios. No ampliar timeout ni eliminar aserciones. Verificar por SHA exacto ambos modos, paquete e inspector. No afirmar éxito hasta conclusión.
2. Revisar diff final y contenido empaquetado; confirmar flags sintéticos, destino único, exclusión de nuevas migraciones y proveedores. Aún no se ha realizado esa revisión completa ni la verificación remota de huella.
3. Identidad: cinco SVG originales están en Git; PNG oficiales y favicon no confirmados, manifest ilustrado vacío. Búsqueda en Biblioteca no localizó el ZIP ni la nueva lámina por nombre. No sustituirlos con exploraciones anteriores, no redibujar, no reintentar integración visual bloqueada.
4. La actualización del piloto no migra datos: [matriz obligatoria](METELE_PRESERVACION_INTEGRA_V106.md) exige inventario real autorizado, respaldo independiente, restauración y comparación íntegra. Mantener todos los datos de V10.6 en origen. No introducirlos en piloto.
5. Solicitar autorización específica para un SHA y diff final, después de CI completa y revisión. El workflow existente exige además aprobación de entorno protegido; no editar disparador, no promover ramas, no desplegar desde este chat. El propietario podrá probar el piloto solo cuando se confirme publicación y huella.
## Estado
Preparación de CI y comparación efectuada, no aceptación de piloto ni V12.0. Quedan bloqueos registrados en continuidad y pruebas físicas. No se ha ejecutado ninguna prueba local de este lote.
