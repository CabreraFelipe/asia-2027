# Estado actual de Metele V12.0 — 2/12/2026
Rama autorizada: draft/metele-cardio-order. [Maestro histórico](https://github.com/CabreraFelipe/asia-2027/blob/2d3d37ccd621b123742e39416fa3f980345c85e8/staging/METELE_CONTINUIDAD_2026-12-01.md). Leer AGENTS.md y este estado antes de trabajar. [Continuidad actualizada](METELE_CONTINUIDAD_2026-12-02.md).

## Referencia estable verificada
- Código candidato: d3eb8cc9c0e1130420f5071d6e934cf6389007fb; [CI 46988765720 SUCCESS](https://github.com/CabreraFelipe/asia-2027/actions/runs/46988765720), ambos jobs completos.
- main V10.6 061bb34dc3735d38dfd14eeb77f1054f34b63578 y development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe, intactas y protegidas.
- Piloto sintético: [acceso](https://asia-v1142-candidate-staging.cabrerafelipe2003.workers.dev/v11.42/index.html). Último despliegue confirmado b742d1a, [run 46057920827](https://github.com/CabreraFelipe/asia-2027/actions/runs/46057920827), 27/11. No se comprobó la huella remota en esta sesión.
- MET-001/003 aprobadas e implementadas; MET-002 después de V12.0. Auditoría dos veces al día; trabajar en lotes de commits compatibles, CI conjunta y controles secuenciales en operaciones sensibles. Codex solo para trabajo técnico permitido, no sortear restricciones.

## Cierres automatizados
- Rutina importada con notas generales y por ejercicio, Gym guiado; CI 46965538170. Adherencia nutricional con cobertura y ausencia explícita; CI 46966583945. Proveedor real/host privado y casos complejos pendientes.
- Informes de metas v1/v2, nutrición opcional, PDF Blob y restauración mixta; CI 46967545007, 46968914253, 46971823552. No equivale a recuperación de todos los datos ni guardado PDF físico.
- Personalización deportiva/Running/Coach manual con decisiones explícitas; CI 46970340326, 46972746655, 46973940384. Pruebas de persistencia corregidas para usar diario aislado en db56c66, CI 46977613145 verde.
- Avatares: catálogo y verificación de manifest, selector y herramienta de exportación, categorías (189d659, a559e2e, d890602, 56ab59d); CI 46975098882, 46976431646, 46979107815. Manifest vacío: los retratos no están instalados. El propietario pidió personajes originales imaginarios, nueva lámina generada en conversación. No recortar usando coordenadas de la lámina anterior sin recalibración. Variantes de cabello y carga privada de imagen propia pendientes.
- Cinco SVG de marca aportados por propietario en 82bed4d, sin redibujar, directorio staging/source/V11.42-INTEGRACION/web/brand-v12. CI verde no demuestra visualización definitiva. PNG de instalación aportados pero no incorporados; integración de logo/login rechazada por control explícito.

## Prioridades y bloqueos
1. Completar identidad visual sin alterar logos aprobados; resolver técnicamente exportación de 20 personajes/variantes y PNG oficiales. Mantener referencias personales separadas del icono público.
2. Propietario solicita versiones navegables periódicas. Preparar revisión del próximo piloto sintético y aprobación específica, sin cambios a ramas protegidas ni despliegue desde este chat. No prometer versión completa mientras existan bloqueos.
3. Preservar absolutamente todos los datos V10.6: [matriz](METELE_PRESERVACION_INTEGRA_V106.md), Xiaomi/capturas/18 indicadores, gráficas, informes, diario, Coach, preferencias, 12 módulos IndexedDB y Salud remota. Inventario real no realizado. No migrar.
4. Bloqueos explícitos: Vacaciones, presupuesto Coach, Salud/Novedades, prueba de paridad portátil, regresión de gráficas, integración visual login/encabezado. No reintentar ni delegar para eludir. Consultar revisión autorizada.
5. Proveedores reales, entorno aislado, actualización segura, aceptación física, seguridad, backup y preservación íntegra antes de V12.0 y beta con amigos. No reducir alcance ni activar datos reales en piloto.

## Preparación del próximo piloto — 2/12/2026
[Preflight y comparación exacta](METELE_PREFLIGHT_PILOTO_2026-12-02.md). Base 67b17bf, código validado 82bed4d. La CI auxiliar incorpora el modo Chrome lento existente sin modificar código de aplicación, workflow de despliegue, ramas protegidas ni disparadores. Verificar resultado remoto por SHA antes de proponer actualización. Sin autorización, publicación, acceso a datos reales ni migraciones. No confundir CI con aceptación física.

## Protección de identidad original — 2/12/2026
Base 8d2c08f, CI 46984282918 en curso en la última consulta. CI 46983585652 de 67b17bf completada SUCCESS. Nuevo test metele-brand-assets.test.mjs comprueba los cinco SVG originales registrados en 82bed4d por tamaño y hash de blob Git, archivos regulares, conjunto exacto SVG, paridad byte a byte entre fuente y paquete, y controles negativos de modificación y truncamiento. Ejecutado por package.test.mjs en CI, todavía sin resultado; no ejecutado localmente. No modifica recursos, UI, integración visual bloqueada, PNG, despliegue, ni datos. No equivale a aprobación visual ni a completitud de la marca. Siguiente: confirmar ambos SHA por separado, corregir regresiones y revisar preflight del piloto.

## Detalle de informes en pantalla — 2/12/2026
Base 950138e; CI 46984801027 y 46984282918 SUCCESS completos (Chrome normal y lento incluidos). La vista de revisión e historial muestra la fecha objetivo, peso inicial/final con fechas, duración y ritmo Running, registros clásicos y métricas PRO sin sumar fuentes, tiempo/perfiles deportivos y ausencia explícita de indicadores. Reutiliza exclusivamente el snapshot validado, no recalcula ni altera datos, PDF, persistencia o esquemas. Ampliación del caso Chromium de cierre y reapertura sintéticos, conservando comprobaciones de no escritura. CI pendiente; no ejecutado localmente. No modifica operaciones bloqueadas ni producción.

## Coherencia del editor de importación — 2/12/2026
Base 93c1f1e (CI 46986304214 en curso al iniciar); referencia previa 950138e CI 46984801027 SUCCESS. Corrección de presentación: el nombre editado de un día actualiza su encabezado y las opciones de asignación semanal, sin cambiar valores seleccionados; el nombre de un plan actualiza el nombre de programa sugerido mientras no se haya editado manualmente. Prueba Chromium de importación sintética ampliada para renombrado, asignación conservada y edición manual. No altera proveedores, consentimiento, almacenamiento, esquemas, datos reales ni ramas protegidas. Sin pruebas locales; CI pendiente.

## Navegación del seguimiento de dieta — 2/12/2026
Base ddf84f6, CI 46987291857 SUCCESS (build, package, Chrome normal/lento, inspector). Se muestra el día tipo asignado y se añaden controles anterior/siguiente/hoy en el seguimiento existente, respetando límites del dominio y sin habilitar registros futuros. Se limpia feedback al cambiar fecha y se evita mostrar confirmaciones/errores de otro día durante guardado asíncrono. Prueba sintética de navegación, fechas límite, fecha vacía, vuelta a hoy, vista futura y ausencia de escritura; CI pendiente, no ejecutada localmente. No altera dominio, esquema, persistencia, proveedores, datos reales ni despliegue.

## Punto estable consolidado — 2/12/2026
Código d3eb8cc9c0e1130420f5071d6e934cf6389007fb, [CI 46988765720](https://github.com/CabreraFelipe/asia-2027/actions/runs/46988765720) SUCCESS: ambos jobs, build, package, Chrome normal y lento e inspector. Evidencia anterior: 67b17bf/46983585652 continuidad; 8d2c08f/46984282918 doble Chrome; 950138e/46984801027 protección exacta SVG; 93c1f1e/46986304214 detalle de informes; ddf84f6/46987291857 nombres de planes y calendario; d3eb8cc/46988765720 navegación dieta. Todas SUCCESS. No pruebas físicas ni locales en esta revisión. Nuevo bloqueo documentado: escritura de control adicional del paquete piloto rechazada explícitamente; no reintentar ni delegar para eludir. Ramas protegidas main 061bb34 y development/multiuser 524f0ea intactas.

Prioridad de aceptación añadida: historia única en vistas nativas sin etiquetas de importación de V10.6. Matriz y gate actualizados; pendiente validación, no datos reales.
