# Metele V12.0 — continuidad operativa 3/12/2026, 15:38 UY

## Referencias verificadas
- Desarrollo: draft/metele-cardio-order, SHA 21c51bad72741fdf9c15510ead6a62fc8e6c75d1, [CI 47174366789 SUCCESS](https://github.com/CabreraFelipe/asia-2027/actions/runs/47174366789), ambos jobs, build, package, Chrome normal/lento e inspector.
- RC1: draft/metele-v12-rc1-2026-12-03, SHA 84b1aecf10341bc3d0a248c84d81349860ae7a44, [CI 47149422658 SUCCESS](https://github.com/CabreraFelipe/asia-2027/actions/runs/47149422658). Congelado y autorizado exclusivamente para piloto sintético sujeto a controles protegidos. No está desplegado.
- Comparación desarrollo/RC1: 47 commits por delante, 0 por detrás, 18 archivos staging, 0 eliminados; sin cambios de workflows ni SQL. main 061bb34dc3735d38dfd14eeb77f1054f34b63578 y development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe verificados intactos.
- Último despliegue confirmado b742d1a, 27/11; [CI 46057920827](https://github.com/CabreraFelipe/asia-2027/actions/runs/46057920827). Huella remota no comprobada. Piloto anterior 3ef86e1, PR #1 no fusionada según última revisión; no promover ni sustituir automáticamente.

## Trabajo adicional aprobado
Ver [registro de mejoras](METELE_PROPUESTAS_DE_MEJORA.md), actualización 410d4537d904dae467b34ab2467f716f0fe4c63c.
| Bloque | Evidencia | Pendiente |
|---|---|---|
| MET-004 | 61c6bac / CI 47164203590 SUCCESS | Flujo PRO equivalente, aceptación física |
| MET-005 | d3032a6 / CI 47167018936 SUCCESS | Aceptación física |
| MET-006 | b22abfa / CI 47172560229 SUCCESS | Aceptación física y PDF real |
| MET-007 | 21c51ba / CI 47174366789 SUCCESS | Integrar preferencias/UI y rutas autorizadas; motor no activo en producto |
No ampliar funcionalidades fuera de estas decisiones. No solicitar tareas adicionales a Codex: límite de uso agotado según propietario. No afirmar que el motor MET-007 ya es accesible. MET-002 pospuesta.

## Gates y bloqueos
- G01: CI de RC1 y del nuevo candidato verde; evidencia específica por SHA.
- G02: auditoría local de dos paquetes reales para RC1 comunicada por Codex, con huellas locales y preservación de registros sintéticos; no repetir sin cambio de alcance. Dispositivo físico pendiente. No extrapolar a candidato ampliado.
- G03: publicación RC1 sintética autorizada por propietario, no completada; controles protegidos, paquete exacto y destino pendientes. Caso OpenAI 21665424; automatización de respuesta activa. No cambiar workflows, disparadores, permisos, secretos ni utilizar otro ejecutor para sortear controles.
- G04: aceptación física Windows Chrome, iPhone Safari/PWA, Android Chrome/PWA pendiente.
- G05: inventario y restauración aislada de copia cifrada V10.6, comparación 12 módulos IndexedDB y diario/valores/fotos/18 indicadores Xiaomi/gráficas/informes/preferencias/Salud remota. Ningún acceso ni migración de datos reales. Historia única nativa sin etiquetas de importación.
- G06: servicios reales/credenciales/consentimiento y entorno autorizado, pendientes.
- G07: identidad y retratos; cinco SVG originales presentes, PNG/retratos reales no instalados. Bloqueos Vacaciones, Coach presupuesto, Salud/Novedades, paridad de portable y gráficas, login/encabezado, control adicional del paquete, Home/navegación afectada. No reintentar ni delegar para eludir.
- G08: publicación final, recuperación verificada, beta real y aceptación pendientes.
Ver [gate de aceptación](GATE_ACEPTACION_V12.md), [preservación íntegra](METELE_PRESERVACION_INTEGRA_V106.md), [aceptación física](METELE_ACEPTACION_FISICA_PILOTO.md) y [preflight](METELE_PREFLIGHT_PILOTO_2026-12-02.md).

## Próximas prioridades
1. Resolver el alcance restante de MET-004 por vía permitida, reutilizando motor existente sin duplicar lógica o alterar persistencia.
2. MET-007 queda parcialmente implementado; no utilizar una superficie alternativa para sortear un bloqueo. Preparar contrato y aceptación, sin simular cierre funcional.
3. Revisar resolución de soporte por canal autorizado, y completar publicación sintética del RC1 exacto con procedimiento protegido, cuando sea posible.
4. Mantener pruebas, inventario, preservación y aceptación separados de código publicado. Nunca confundir CI verde con una versión desplegada.
5. Avisar aproximadamente antes de agotar el chat, sin inventar contador. Usar este archivo y el [maestro anterior](METELE_CONTINUIDAD_2026-12-02.md) para continuidad. No se cambia código, datos ni despliegue en esta actualización.

## Decisión posterior del propietario — módulos únicos
Gym PRO y Nutrición PRO deben sustituir las interfaces clásicas en V12.0. No aceptar coexistencia visible ni dos escritores de registro. Ver [Gym único](METELE_GYM_UNIFICADO_V12.md) (b2071e3557196f77b1efdd0387685eb9cb22468e) y [Nutrición única](METELE_NUTRICION_UNIFICADA_V12.md) (6787d07d58a5537d7c98b4307d86fd7b04c2a306). Esta decisión prevalece sobre los planes de coexistencia previos. La compatibilidad interna y las fuentes originales se conservan; ningún dato se elimina. Los puentes antiguos no demuestran preservación completa: legacySessions84 omite slots personalizados/no mapeados y RIR; importFoods84 omite campos enriquecidos y no concilia totales. Inventario y proyección no destructiva sintéticos primero; resolver identidades antes de deduplicar. No reintroducir diarios de laboratorio ni ampliar el alcance a otros módulos sin aprobación. Integración UI y navegación bajo restricciones vigentes; no eludirlas. La aceptación final exige ambos módulos únicos; RC1 exacto sigue congelado y su aprobación es solo para piloto sintético. Desarrollo actual 80cfda1ae48f5f48b4f83033ff286e1f048fff3c, CI 47177420678 en ejecución en última consulta; adaptador PRO de revisión de historial sin UI activa. Último candidato verde 21c51ba. Sin despliegue, migración, acceso a datos reales ni cambios de permisos.
