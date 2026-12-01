# Metele — calendario y recordatorios personales
Rama independiente de auditoría funcional desde candidato 211; no integra módulos bloqueados ni cambia datos reales.
- Los lunes personales permiten abrir informe semanal sin depender de fechas Asia; en agenda futura solo planificación. No se crea obligación de registrar.
- Recordatorios semanales independientes y opt-in local/nube; revisión manual de lunes válidos 1900–2199, conserva días antiguos; cola móvil de 14 días, excluye revisados y sin consentimiento. No se habilita push ni se usa proveedor real.
- La agenda muestra objetivos configurados exclusivamente; no hereda 2000 kcal, 150 g, 8000 pasos en cuentas sin objetivo.
- Aviso genérico legado y detección de estancamiento 72 kg restringidos a referencia original; no se aplica esa detección al personal. La detección personal deberá tener su propio criterio.
- Conserva originales en main y test de regresión de agenda legacy. No incluye vacaciones personalizadas aún, ni el nuevo rediseño semanal o nuevo validador weeklyReview896 (en ramas separadas); apertura del informe usa motor de candidato 211. Integrar conjuntamente solo con autorización y CI. Pruebas de compatibilidad y escenarios sintéticos. No se modifica configuración de cuenta ni se realiza migración.
