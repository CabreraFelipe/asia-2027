# B05 — Entrega 082 (candidata)

Fecha: 22/12/2026 (Uruguay). **Pendiente de CI, E2E y despliegue.**

## Base y referencias exactas
- Producción 081.1: `66ff0c52ecbc055334c3050c24ec1520e03a1a10`; Cloudflare Workers Builds check 157333137193, success; 557 pruebas aprobadas. Ver CONTINUIDAD_B05_081_1.md.
- Validación anterior: `273dc9e989abf381a7329cb1e0ccb5119f79c772`.
- Candidata 082: `266ec996335398e17717290913324b9af8447628`; árbol raíz `f0b9e7e79c61e65df33de5338d4282b3ec2affe9`; árbol metele `a674537a06ae16ba0e849ddecc7f59799bfdf096`. Un commit, 23 archivos; sin cambio de rama de producción.
- Workflow push al momento de documentar: [{"id":50964924180,"name":"Metele release candidate (isolated)","status":"in_progress","conclusion":null}].

## Alcance
- Editor de rutinas: selector propio de catálogo con nombre y contexto; permite texto libre sin vincular y desvincular expresamente. No datalist nativo. Conserva ID en duplicación, borradores, series de aproximación y efectivas, edición y persistencia.
- API verifica identidad y propiedad en la cuenta; clientes anteriores no pueden borrar vínculos por omisión al editar datos vinculados. Se mantiene formato y hash de solicitudes antiguas. Una sesión nueva iniciada por un cliente antiguo puede quedar sin vínculo; no se infiere por nombre.
- Última vez y Progreso: ID de catálogo para vinculados, nombre exacto independiente para legado. Historial previo sin cambios ni vinculación automática.
- Respaldo y recuperación: remapea IDs y conserva vínculos. Reutiliza una coincidencia existente inequívoca y verificada; no adopta por nombre ni por ID de otra cuenta; si una coincidencia no se puede verificar exige revisión. Se habilita ruta pública de recuperación de vínculos en candidata solamente. No nueva migración.
- Sin animaciones, celebración de récord, fotos ni videos en esta entrega. El siguiente paso B05 dependerá de cerrar 082 primero.

## Verificación
- Smoke local acotado de recuperación en JS: reutilización de coincidencia verificada sin duplicar catálogo, rechazo de contenido distinto con el mismo nombre, compatibilidad de grupos vinculados y preparación de procedencia. No sustituye CI ni typecheck.
- Cambios de tests unitarios/Worker, respaldo y aislamiento E2E. Objetivo estimado 567 pruebas (405 unit/Worker, 8 fixtures, 154 browser); confirmar recuento real en logs. No dar por aprobada candidata hasta CI y E2E completos de SHA exacto. No se probaron iOS/Android físicos ni WebKit.
- Política: no publicar hasta verificar controles, SHA/árbol, estado producción y promoción por lease sobre la rama metele-v12; confirmar check exacto de Cloudflare y registrar continuidad de cierre. No enviar solicitudes reales al coach ni usar datos reales.
