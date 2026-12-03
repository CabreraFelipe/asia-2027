# Metele — matriz de aceptación física del próximo piloto sintético
Preparación 2/12/2026. No constituye autorización de publicación, migración, acceso a datos reales ni cambio de permisos.

## Referencias y condiciones de entrada
- Código de referencia 0edafda8f24141c54c35b449736c9f1f856d9416; [CI 47001914649](https://github.com/CabreraFelipe/asia-2027/actions/runs/47001914649) SUCCESS: ambos jobs, build, package, Chrome normal/lento e inspector. Revalidar el SHA exacto elegido si cambia.
- Último piloto publicado confirmado b742d1ad80c9e7b119f25db6ca5c7bf2930df385. No se ha comprobado huella remota actual.
- Primero completar revisión de paquete/destino y autorización específica de la actualización conforme a METELE_PREFLIGHT_PILOTO_2026-12-02.md y al procedimiento gestionado vigente; no editar disparadores ni ejecutar este documento como instrucciones de publicación.
- Confirmar SHA y huella de la publicación por la vía autorizada antes de evaluar la nueva versión. Si no coinciden, detener la evaluación de ese candidato.
- Solo identidades de prueba A/B previamente autorizadas y datos ficticios; nunca cuenta o exportación personal V10.6, credenciales en capturas o secretos en Git. No crear un sucesor de perfil ni cambiar configuración del acceso gestionado para esta matriz sin la autorización específica que corresponda.
- Mantener V10.6 y sus datos intactos. No resolver operaciones rechazadas mediante esta evaluación. No habilitar servicios reales, proveedores, wearables, notificaciones o permisos adicionales.
- Usar ventanas/perfiles de navegador de prueba separados. No borrar almacenamiento para simular alta nueva si hay registros que conservar. Si un dispositivo, identidad o función no está disponible, registrar NO EJECUTADO o BLOQUEADO.

## Plataformas
W: Windows Chrome; I: iPhone Safari y PWA instalada cuando proceda; A: Android Chrome y PWA instalada cuando proceda. Registrar modelo genérico, versión SO/navegador, modo navegador/standalone y candidato. Repetir las comprobaciones aplicables en cada plataforma, sin asumir que Chrome de CI sustituye a dispositivo físico.

| ID | Flujo | Acción sintética | Criterio observable de aceptación |
|---|---|---|---|
| F01 | Entrada y acceso | Abrir el origen de piloto autorizado; comprobar versión; entrar con identidad de prueba autorizada | Entrada correcta, botón Google usable, sin HTTP 400 ni ciclo de acceso; mensajes de carga/error legibles; no se confunde con producción |
| F02 | Alta nueva | Usar un perfil de prueba realmente vacío ya autorizado | Sin metas, rutinas, peso, dieta, contador ni datos de otra cuenta preseleccionados; no exigir crear sucesor para esta prueba |
| F03 | Navegación | Abrir inicio, calendario, diario, fuerza, Running, nutrición, deporte e informes que existan en el candidato | Secciones y retorno accesibles; sin bloqueo de navegación ni contenido cortado; el nombre elegido aparece donde corresponde |
| F04 | Personalización | En A fijar apodo y tema de prueba; guardar, cerrar y reabrir | Valores propios conservados; ninguna modificación de B; no sustituir logos/avatares oficiales ausentes |
| F05 | Diario/Gym | Crear una rutina ficticia con un día con cardio y otro sin cardio; elegir antes/después y cambiarlo solo para una sesión; completar una sesión | Orden persistido según regla aprobada; control de orden solo en día con cardio; cambio puntual no modifica el default ni duplica actividad |
| F06 | Running | Registrar carrera ficticia de 5 km en 30 min, con tipo, esfuerzo y nota | Aparece una sola carrera, ritmo 6:00/km, detalle y fecha conservados al reabrir; consulta sin escritura |
| F07 | Nutrición | Configurar metas propias de prueba, registrar un día y consultar informe de semana | No muestra metas ajenas; guarda y presenta evaluación según fuentes disponibles, sin confundir falta de registro con incumplimiento |
| F08 | Rendimiento deportivo | Crear meta/perfil ficticio; consultar agenda y registrar una medición de prueba | Previsto, realizado y medición diferenciados; fecha, unidad y contexto correctos; registro visible al reabrir |
| F09 | Metas e informes | Cerrar una meta sintética que no necesite servicios reales, elegir indicadores y abrir PDF | Vista e informe coherentes con selección guardada; PDF legible y descarga/compartir disponible según plataforma; no recalcular reporte congelado |
| F10 | Importación documental | Si existe ruta sintética autorizada, revisar una rutina/dieta ficticia con fixture permitido y cancelar antes de confirmar; repetir con revisión aprobada | Cancelación no crea registros; revisión explícita antes de guardar; no enviar documentos a proveedor externo. Si solo existe ruta real, BLOQUEADO |
| F11 | Reapertura y sincronización | Tras guardado confirmado en A, cerrar sesión y abrir A en otro dispositivo autorizado | Registros sintéticos exactos, fechas, notas y preferencias; ningún dato duplicado; no solicita frase en cada apertura si el perfil gestionado válido no la necesita |
| F12 | Aislamiento | Cerrar A, abrir B autorizado en perfil de navegador separado y volver a A | B no ve datos ni PDFs de A; A recupera los propios; no usar sesión real o ruta de acceso alternativa |
| F13 | Pérdida de red | En sesión de prueba, desconectar red durante consulta/edición ficticia, observar estado y reconectar | Mensaje comprensible; no declarar guardado inexistente ni duplicar registros; conflicto no se resuelve perdiendo datos. Si el estado es incierto, detener escritura y documentar |
| F14 | PWA | En iOS/Android, usar opción nativa de instalación del piloto y abrir de nuevo | Entrada/standalone, teclado, safe area, foco, accesibilidad y retorno; registrar icono o marca pendiente como discrepancia, no como aprobación |
| F15 | Cierre de sesión | Cerrar sesión y volver a entrada pública; verificar flujo normal sin sesión | No muestra diario privado tras cierre; no se reutiliza información de A en B; no inspeccionar credenciales ni probar mecanismos de evasión |

## Registro de evidencia por ejecución
- ID / plataforma / fecha y hora local / SHA y huella verificados / cuenta ficticia A o B (sin correo) / estado PASS, FAIL, NO EJECUTADO o BLOQUEADO / pasos y resultado / referencia de captura saneada si aplica.
- Registrar valores esperados y observados para los ejemplos sintéticos. No guardar sesiones, tokens, correos, claves o datos privados.
- Si aparece error de acceso, pérdida, contaminación entre cuentas, duplicación o persistencia incierta: detener las escrituras de ese flujo; conservar el estado y evidencias; no borrar perfiles ni repetir publicación. Elevar al responsable para revisión.
- La matriz queda pendiente: no se ha ejecutado ninguna fila física. Un fallo no se oculta; una función no probada o bloqueada no recibe PASS.

## Límites de cierre
Esta matriz amplía la aceptación física existente de GATE_ACEPTACION_V12.md y PILOTO_Y_MIGRACION.md, sin cambiar sus gates. No acredita paridad portable, regresión de gráficas bloqueada, migración histórica real, seguridad exhaustiva, marca definitiva, integración de Vacaciones/Coach/Salud/Novedades ni operación de servicios reales. Es posible revisar el candidato sintético sin afirmar aptitud para V12.0 ni invitar amigos. Los requisitos restantes y la aceptación de datos históricos en vistas nativas siguen siendo obligatorios.
