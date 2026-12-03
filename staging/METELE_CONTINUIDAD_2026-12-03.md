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


## Traspaso al próximo chat — unificación funcional (última actualización 3/12/2026)

Esta sección prevalece sobre referencias anteriores de candidato y próximos pasos. El propietario pidió continuar autónomamente y avisar antes de agotar el chat; se recomienda cambiar ahora, sin afirmar un contador exacto.

### SHA y pruebas comprobados
- Último candidato verde: 80cfda1ae48f5f48b4f83033ff286e1f048fff3c, [CI 47177420678 SUCCESS](https://github.com/CabreraFelipe/asia-2027/actions/runs/47177420678). Ambos jobs completos, build, package, Chrome normal/lento, inspector. Incluye adaptador conservador de revisión PRO y presentación de datos, solo dominio/pruebas; no UI activa. No inventar confirmación técnica ni recomendaciones de subida.
- Rama de desarrollo draft/metele-cardio-order: 9a5c96aa55616fbdebbb85b1923c5a56c4225d17, [CI 47179152719](https://github.com/CabreraFelipe/asia-2027/actions/runs/47179152719) en curso en última consulta (build e inspector success, paquete en curso, Chrome pendiente). No acumular otro bloque hasta verificar SHA exacto y resultado completo. Si falla, investigar y corregir el defecto antes de integrar.
- Inventario Gym: rama draft/metele-unified-history-v12, commits 87f77a8d3af16e170742e33114b45c1a5fba2247 y 4b30e30900458031f573f3dd649859a874dc56b3 incorporados al candidato 9a5c96a. src/metele-gym-history-inventory-v12.mjs (blob 44c33ffff3269cdbac8303d5fe67095c40cf3a1d) y tests/metele-gym-history-inventory-v12.test.mjs (a3df058c9794b5c87e6cfe1d5b74db15cd41723f) bajo staging/source/V11.42-INTEGRACION; package.test.mjs añade ejecución aislada. Lectura sintética completa de registros work y sesiones PRO y activa; preserva slots personalizados, variantes, datos desconocidos y marcadores pro826. Igualdad de snapshot indica procedencia, no equivalencia de representación editable. No deduplicar por fecha/nombre, no sumar sesiones, no afirmar que cubre todas las configuraciones Gym: ampliar inventario de biblioteca/rutinas/plan/descanso y ajustes históricos antes de migración.
- Inventario Nutrición: rama draft/metele-nutrition-history-v12 basada en 80cfda1, cabeza 6d5c95449bd45475a4c357d59886992ec4ebaae8. Commits f1e95016de8decc591fd98cc479f390fb1ee4e27 (src/metele-nutrition-history-inventory-v12.mjs) y 6d5c954 (tests/metele-nutrition-history-inventory-v12.test.mjs), únicos dos archivos añadidos. Sin CI ni integración todavía. Conserva records diet completos, macros/categorías/procedencia, total oficial y cierre separados de suma detalle, preferencias payload completo, settings, importedDietV12, papelera y marcador legacyMigration84 sin inferir identidad. combinedIntake permanece null. Fixtures sintéticos; no acceso a datos reales.
- RC1 congelado draft/metele-v12-rc1-2026-12-03 84b1aecf10341bc3d0a248c84d81349860ae7a44, CI 47149422658 SUCCESS y aprobación específica del propietario SOLO piloto sintético. No desplegado. Última publicación confirmada b742d1a (27/11), huella remota no verificada. main y development/multiuser verificadas intactas en revisión previa, mantenerlas. Soporte OpenAI 21665424; automatizaciones activas, no duplicar ni pedir más tareas Codex.

### Decisiones vigentes
- Gym PRO y Nutrición PRO sustituyen las interfaces clásicas; experiencia y escritor únicos; historia nativa sin apartados de importación, conservar originales internamente y recuperación.
- Leer [plan Gym](METELE_GYM_UNIFICADO_V12.md), [plan Nutrición](METELE_NUTRICION_UNIFICADA_V12.md), [auditoría de solapamientos](METELE_AUDITORIA_SOLAPAMIENTOS_V12.md) (36e81f0bf539a99a4fe54dd778dcc2f57fd1f4e2). DUP-01/02 aprobados. DUP-03–12 identificados, propuestas pendientes de aprobación, no asumir que están visibles ni eliminarlos. No reintroducir diarios de laboratorio.
- Mantener MET-004 a 007 dentro de V12. MET-005/006 CI verde, aceptación física pendiente. MET-004 y MET-007 dominio parcialmente validado, UI no cerrada. No asignar porcentajes globales ficticios.

### Siguiente tarea concreta
1. Consultar CI 47179152719 por SHA 9a5c96a y verificar cabeza de rama. Si green, comprobar delta de Nutrición (exactamente 2 archivos desde 80cfda1). Crear merge de dos padres sobre 9a5c96a con esos blobs exactos y añadir una sola ejecución aislada de metele-nutrition-history-inventory-v12.test.mjs tras la de Gym en package.test.mjs. Verificar diff (2 adiciones de archivos y una línea, ninguna eliminación); avanzar referencia con expected_sha, sin force, solo rama auxiliar autorizada. Verificar CI nueva. Si falla, corregir; no omitir pruebas.
2. Revisar inventario ampliado Gym (configuraciones, biblioteca, fotos, rutina/plan/descanso, sesión anterior activa) y contratos de nutrición (lecturas validadas y no verificables, identidad/revisión, conservar null y campos ajenos). Proyección única no destructiva, distinguir conflictos de duplicados verificados. No ocultar filas no mapeadas. No declarar migración completa.
3. Diseñar y probar escritor único y consumidores coherentes antes de retirar interfaz clásica; las operaciones de Home/navegación y demás bloqueos permanecen sujetos a resolución autorizada. No usar vías alternativas para eludir.
4. Actualizar registro y gate con evidencia real. No desplegar nuevo candidato, activar servicios, acceder/migrar datos reales ni cambiar permisos. Autorización RC1 no se transfiere.

Toda referencia a CI en curso se debe reconsultar al retomar. Este traspaso es documentación, no aprobación de release, no prueba nueva, no modificación de producto.
