# Criterio obligatorio de notificaciones V12.0
Estado: BLOQUEANTE PARA PRODUCCIÓN Y MIGRACIÓN REAL. Piloto sintético únicamente.
## Invariantes
- No editar ni sustituir los archivos de V10.6, su Service Worker, cron de pesaje, secretos, suscripciones, Worker REST ni agendas actuales. No disparar su workflow manual de prueba desde el piloto.
- No usar tokens históricos ni importar suscripciones push del origen anterior. Push depende del origen, del Service Worker y del dispositivo. El nuevo origen requiere consentimiento y suscripción propios.
- Las preferencias de horario, canales, rutina y agenda contenidas en el diario cifrado se conservan al importar y sincronizar. No enviar registros médicos o nutricionales al servicio de avisos: solo tipos, vencimientos y datos técnicos de entrega.
- El reloj local y la señal de fin de descanso no dependen de red. Pausar, reanudar, sumar/restar tiempo, omitir, finalizar y descartar deben programar/cancelar correctamente sin avisos obsoletos. La entrega push con app cerrada requiere backend.
## Inventario de paridad
- Recordatorio de pesaje diario, calendario original, reducción en vacaciones y revisión semanal; evitar duplicados entre cron histórico y agenda nueva.
- Agenda inteligente: pesaje, Gym, dieta y control semanal; horarios Uruguay, canales optativos, renovación, consulta, cancelación, historial, prueba y diagnóstico.
- Avisos contextuales locales: bienestar, estrategias, tendencia de peso, navegación al registro correcto.
- Gym clásico y PRO: cuenta regresiva, persistencia de relojes, pausa/reanudación, extensión/reducción, omisión, cancelación, fin de sesión, aviso visible y vibración donde soportada.
- Web Push: entrega con pantalla bloqueada y app cerrada, notificación pulsable que abre acción correcta sin saltarse autenticación; Apple Watch si el dispositivo y la configuración de duplicación de avisos lo permiten.
## Diseño requerido antes de activar push
Servicio nuevo aislado por cuenta y dispositivo; suscripción propia y revocación por cuenta/dispositivo; identidad verificada, CSRF, revisión monotónica y cancelaciones idempotentes. Cola durable con vencimientos y deduplicación, pruebas de reconexión, sustitución de agenda y revocación. No envío a destinatarios no autorizados ni datos privados en pantalla bloqueada por defecto. No compartir el backend REST personal.
## Evidencia obligatoria
- CI de fuentes, Worker, Chrome normal y lento; pruebas de temporizadores con reloj controlado y callback de planificación sintético (no acredita entrega push).
- Pruebas de servidor: dos cuentas/dos dispositivos, CAS de revisiones, cancelación y reintentos, vencimientos, revocación, no duplicados, permisos, rechazo de destino no autorizado.
- Pruebas físicas: iPhone instalado en pantalla de inicio, Android instalado y Apple Watch vinculado; app abierta, segundo plano, cerrada y pantalla bloqueada; aviso diario de prueba, descanso, pausa, reanudación, extensión y cancelación. Comprobar que toca abrir el destino correcto. La aceptación por proveedor no equivale a recepción.
- La migración y el reemplazo de V10.6 están prohibidos hasta que todos estos requisitos estén verificados y el usuario apruebe una transición explícita sin duplicados. Mantener V10.6 activa hasta entonces.
## Situación actual
El SW piloto solo cachea el aviso offline; no tiene handler push. CSP del diario bloquea transporte histórico. Los controles originales se conservan pero entrega remota no habilitada. Ninguna afirmación de paridad de push real está justificada todavía.

## Personalización e independencia obligatorias
- Cuenta nueva: avisos contextuales y push desactivados hasta elección explícita; horas sugeridas visibles no constituyen agenda activa. Temporizadores de entrenamiento locales siguen funcionando al iniciarlos. Sin agenda personal del propietario, ni suscripción, tokens, historial de entrega o consentimiento heredado de otra cuenta.
- Cada cuenta elige tipo, hora, canal, activación y desactivación, con persistencia cifrada y sincronización de preferencias propias. La zona horaria debe ser configurable por cuenta antes de producción (el piloto conserva Uruguay). No confundir preferencias con permiso real del dispositivo o programación confirmada.
- Importación explícita: conservar preferencias explícitas de la cuenta origen, nunca convertir defaults ausentes en consentimiento push. Renovación o reactivación requiere permiso y nueva suscripción vinculada a la cuenta actual. La configuración original y sus entregas quedan intactas hasta transición explícita.
- Dispositivo compartido: al cambiar de cuenta no reutilizar destinatario sin revocar la vinculación previa; no enviar recordatorios de A a B. Validar cambios de horario de A, reapertura, sincronización y nueva cuenta B sin herencia, además de cancelaciones y aislamiento del backend.

## Agenda de notificaciones con zona horaria — 2/12/2026
Se incorpora un adaptador puro no montado para convertir fechas/horas explícitas del usuario y zona IANA a eventos de la cola existente, con consentimiento obligatorio, filtros por canal, horizonte de 14 días, deduplicación por tipo/día y exclusión de vencidos. No recibe diario ni datos personales. Horas inexistentes o repetidas por cambio de horario se devuelven como pendientes de revisión, sin desplazarlas ni duplicar avisos. Pruebas sintéticas de Uruguay, India, horario de verano de Nueva York, opt-in y límites; añadidas a CI de paquete. No modifica V10.6 ni integra ajustes de zona, rutas, SW, permisos, suscripción, proveedor o scheduler. Falta conectar preferencias por cuenta y probar entrega física; no equivale a activación ni paridad de push. No ejecutado localmente, CI pendiente. Base b95b9f8; badf856/47018161474 SUCCESS, 234b80a y b95b9f8 todavía en validación en consulta inicial.

## Preferencias de zona horaria — 2/12/2026
Base fdf84a9, CI 47019260191 pendiente; 234b80a/47018522080 SUCCESS incluyendo Chrome normal/lento y recarga de dos huellas sintéticas. Adaptación únicamente de copias del candidato: campo de zona IANA en preferencias de avisos del diario, validación de zona, reloj local, navegación/revisión semanal y borrador de agenda según zona explícita; calendario histórico v1 conserva Uruguay. Fechas ambiguas/inexistentes no se programan en el borrador. No altera suscripción, transporte, permisos, rutas, scheduler, servicios o V10.6. Prueba unitaria de preferencias, calendario histórico, cambio de día y horario de verano agregada a suite existente; no ejecutada localmente. Falta validación de persistencia física y conectar la cola nueva con el adaptador de servidor; CI pendiente. No afirmar entrega push ni activar servicio real.
