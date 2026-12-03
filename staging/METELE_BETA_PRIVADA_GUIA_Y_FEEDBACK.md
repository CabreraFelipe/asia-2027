# Metele V12.0 — guía de beta privada y recepción de incidencias
Preparada 3/12/2026. No es una invitación activa ni autorización de lanzamiento.
 
## Condiciones de entrada
La beta privada solicitada por el propietario será completa y con datos propios de cada usuario, no un piloto sintético ofrecido a terceros ni una versión recortada. RC1 84b1aecf10341bc3d0a248c84d81349860ae7a44 tiene CI y auditoría local sintética aprobadas; su publicación sintética está autorizada por el propietario, aún pendiente de controles técnicos. No invitar a terceros ni habilitar datos reales hasta completar aceptación física, paridad y recuperación V10.6, funciones pendientes, entorno y servicios reales autorizados, privacidad y gate final. La guía es para la futura beta aprobada, no describe capacidades disponibles ahora.
 
## Propuesta de incorporación
Primera cohorte: 3–5 personas voluntarias elegidas por el propietario, sin alta ni contacto en esta preparación. Acordar disponibilidad de dispositivos y perfiles de uso (fuerza, running/deporte, nutrición y seguimiento corporal), no pedir datos de salud para seleccionarlas. Confirmar instrucciones de privacidad, canal de soporte, consentimiento cuando corresponda, alcance del uso y mecanismo autorizado de baja/exportación. La aceptación física propia precede a esta cohorte. Ampliar solo tras revisión del propietario.
 
## Mensaje de bienvenida — borrador para después de la aprobación
¡Gracias por ayudarme a probar Metele! Es una aplicación de entrenamiento, nutrición y seguimiento de objetivos. La idea es que puedas personalizarla y usarla según tus propias metas, sin que tengas que seguir una rutina o un plan que no elegiste. Antes de empezar te voy a compartir cómo acceder, cómo se manejan tus datos y dónde avisarme si encontrás algo que no funciona. Si aparece información que no es tuya o un registro desaparece, dejá de usar esa función y avisame enseguida. No me mandes contraseñas, frases de cifrado ni capturas con información privada. Gracias por ayudarme a mejorarla.
 
## Guía de primera sesión (una vez aprobada la beta)
1. Acceder por el enlace oficial que se entregue en ese momento; verificar que la cuenta y el nombre sean los propios. No compartir enlaces de sesión ni credenciales.
2. Configurar preferencias y objetivos elegidos. Una cuenta nueva no debe heredar metas, peso, rutinas ni dietas del propietario.
3. Elegir un flujo relevante: crear rutina con cardio opcional antes/después; registrar una carrera; organizar dieta y metas; o registrar una medición corporal. No exigir todos los módulos a todos los usuarios.
4. Guardar, cerrar y reabrir. Comprobar que el registro, fecha, unidades y preferencias coincidan. Consultar calendario/historial y un informe pertinente.
5. Cuando exista una actualización autorizada, comprobar aviso, aplazamiento durante edición y reapertura. No provocar publicaciones adicionales para probarla.
6. Reportar experiencia y errores por el canal que apruebe el propietario. Para fotos, Salud, Coach u otros servicios, seguir los permisos y condiciones específicos aprobados; no usar proveedores no autorizados.
 
## Plantilla de incidencia para copiar
- Versión mostrada / fecha y hora:
- Dispositivo, sistema y navegador o PWA:
- Sección y acción que intentaba realizar:
- Qué esperaba / qué ocurrió:
- Pasos para reproducir / frecuencia:
- ¿El guardado estaba confirmado? ¿Había conexión?:
- ¿Pude continuar sin perder información?:
- Captura opcional con información privada ocultada:
 
Nunca solicitar datos clínicos, dieta concreta, fotografías corporales, contraseñas, frases de cifrado, identificadores de sesión ni exportaciones completas para una incidencia ordinaria. Usar ejemplo ficticio equivalente cuando sea necesario. No publicar información personal en GitHub. Si se necesita evidencia sensible, detener y acordar canal y autorización específicos.
 
## Clasificación y decisión
| Nivel | Ejemplo | Acción |
|---|---|---|
| P0 crítico | Datos de otra cuenta, pérdida o corrupción de registros, exposición privada | Detener flujo y nuevas invitaciones; preservar evidencia mínima, revisar estado por canal autorizado; no borrar ni reintentar automáticamente |
| P1 bloqueante | No permite acceder, guardar, reabrir o completar un flujo principal | No ampliar cohorte; reproducir con datos ficticios y revisar antes de nuevo candidato |
| P2 funcional | Cálculo o comportamiento incorrecto con alternativa disponible | Registrar versión y pasos, priorizar según impacto |
| P3 experiencia | Texto, legibilidad, navegación incómoda, detalle visual | Agrupar mejoras, no alterar RC1 por incidencias no reproducidas ni cambiar alcance bloqueado |
 
Propuesta de revisión: observar primera sesión y reapertura, recoger feedback tras 3–7 días de uso, clasificar cada incidencia, asignar estado abierto/reproducido/corregido/validado/cerrado. No considerar cerrada por commit sin prueba de regresión. Cero P0/P1 abiertos y evidencia de gates obligatorios antes de ampliar la beta. Este criterio propuesto no reemplaza aprobación del propietario ni aceptación funcional completa. No se crea formulario externo, automatización, cuenta o canal, no se envían invitaciones y no se recopilan datos.
