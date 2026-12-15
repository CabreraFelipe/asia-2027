# Informes de publicación de metele.

A partir del 14/12/2026, cada despliegue debe acompañarse de un aviso explícito al propietario y un informe concreto en español rioplatense: versión, cambios disponibles, lugar donde encontrarlos, pasos de prueba, resultado de validaciones y limitaciones. Diferenciar cambios visibles de mejoras internas. Solo afirmar que está publicado tras una confirmación de Cloudflare; distinguir comprobación directa en el sitio de un build exitoso. No pedir autorización para cada despliegue ordinario validado. Las migraciones y recuperaciones de datos requieren controles separados.

## Identidad visual — 3925350a
Confirmada por el propietario en la web. Logo original en ingreso y encabezado; favicon vectorial original; nombre metele. en pestaña y metadatos de instalación. PNG de instalación aún pendientes de originales.

## Próxima entrega — actualizaciones y caché
Candidato aislado: no modifica servidor, base de datos, autenticación ni lógica de Gym. Aviso de nueva versión cuando el navegador detecte un service worker en espera; terminar y guardar, cerrar todas las ventanas y volver a abrir. Si se abre sin conexión, se muestra un aviso genérico con opción de reintentar al recuperar conexión. No se conservan páginas HTML ni respuestas de API en la caché del service worker nuevo. No es un modo offline completo. La primera transición desde el worker antiguo puede requerir cerrar todas las ventanas. La versión real y el resultado de publicación se registran en continuidad después de comprobarlos.
