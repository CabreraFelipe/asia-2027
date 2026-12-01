# Persistencia de vacaciones — contrato auxiliar
- Depende del validador de dominio vacationBook y del inspector real del diario; pruebas aisladas usan dobles sintéticos, no el paquete.
- Campo propuesto personalVacationsV12, versión 1. Guardar únicamente el libro, no ejecutar una propuesta ni cambiar calendarios, nutrición, sesiones, avisos o datos históricos.
- Crear, editar y cancelar únicamente períodos futuros; cancelar conserva el registro. Edición de vacaciones en curso queda pendiente de contrato específico.
- Revisión y confirmación separadas, cuenta fija, fecha local, revisión del diario y de PRO; invalidar ante cambio de sesión, revisión o borrador. Reusar commitCoachDiary y el fence coordinado, sin almacenar datos por fuera de la bóveda existente. Confirmación local no equivale a sincronización remota.
- Antes de montar: conectar validador real, incorporar campo a validación compilada/recuperación/exportación/restauración, probar A/B, CAS, cierre de sesión y flujos DOM. No migrar ni activar la app instalada.

## Integración de prueba
- El mismo vacationBook se genera en los validadores del diario, shell y Worker. No se altera el código raíz. El adaptador se incluye en el shell privado, aún sin montar en el controlador.
- Recuperación conserva la política existente: ante libros distintos o desaparición de historial, conflicto explícito; no mezclar ediciones/cancelaciones automáticamente. Prueba con inspector y respaldo cifrado compilados y CAS sintético A/B; todavía no equivale a persistencia real del navegador.

## Validación real en navegador (candidato)
- La interfaz reutiliza el encabezado plegable original. El bloque de Chrome anterior fue corregido y validado en ed41fed.
- Ampliar Chrome con alta, revisión sin escritura, cambio que invalida revisión, edición, cancelación, reapertura después de conciliación y sync sintéticos. Ninguna migración o publicación real.
- Durante confirmación deshabilitar controles de vacaciones; no descartar revisiones de otro módulo por abrir un formulario nuevo. Distinguir guardado local confirmado de fallo al repintar.
