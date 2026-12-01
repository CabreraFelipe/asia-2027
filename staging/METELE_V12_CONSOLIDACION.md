# Validación consolidada de Metele V12.0
Base intacta: candidato 211 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe. Rama aislada validation/metele-v12-consolidated; no despliegue, migración ni cambio de datos personales.
## Primera integración: Novedades
Fuente exacta dbc8f9e194a7d3e607414e6c54fe4296ebc55f6f, CI 46737940947 verde incluyendo Chrome. Archivos de Novedades y archivos compartidos sin divergencia del candidato se copian como blobs exactos. package.test.mjs conserva pruebas de ingestión y repositorio Salud de candidato 211 y agrega cuatro suites de Novedades. Workflow read-only con historial completo, sin credenciales persistentes ni despliegue. Validación completa de la combinación pendiente. Vacaciones e informes se integran únicamente tras confirmar CI respectivas.
