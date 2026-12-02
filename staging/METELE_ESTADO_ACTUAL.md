# Estado de Metele V12.0

Rama de trabajo: draft/metele-cardio-order. Candidato en desarrollo. [Historial y bloqueos vigentes](https://github.com/CabreraFelipe/asia-2027/blob/docs/metele-continuidad-2026-12-01/staging/METELE_CONTINUIDAD_2026-12-01.md).

| Últimos commits validados | Evidencia |
|---|---|
| 3187b2a · revisión reversible de dudas al importar documentos | [CI aprobada](https://github.com/CabreraFelipe/asia-2027/actions/runs/46950412297) |
| 95fdad9 · paridad móvil en Chromium | [CI aprobada](https://github.com/CabreraFelipe/asia-2027/actions/runs/46913088862) |
| e58dcde · preferencias personales y aislamiento de borradores | [CI aprobada](https://github.com/CabreraFelipe/asia-2027/actions/runs/46911982605) |

## Próximos cierres verificables

1. Verificar la CI de f694792 (MET-003) y de 9db6e83. Pasaron las pruebas específicas de la revisión reversible de dudas en rutinas/dietas y de MET-001. También pasó package-browser.mjs del paquete compilado. GitHub todavía no devuelve una ejecución integral para 9db6e83. Mantener 3187b2a como referencia estable hasta confirmar Actions por SHA.
2. Importación: 6f6c45a pasó las pruebas específicas de notas, alternativas, citas y adherencia de dietas. La prueba de restauración cifrada de 85ac9af recuperó el diario sintético completo, incluidas notas y alternativas. Las rutinas siguen bloqueando indicaciones no representables, comprobado con un tempo sintético. Pendiente resolver su representación compatible en las plantillas Gym y validar la CI por SHA.
3. Aceptación móvil: probar en dispositivos físicos cuando estén disponibles. [Propuestas y decisiones](METELE_PROPUESTAS_DE_MEJORA.md), incluida MET-002 pospuesta.
