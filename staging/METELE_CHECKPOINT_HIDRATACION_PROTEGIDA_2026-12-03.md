# Metele V12.0 — checkpoint de hidratación protegida, 03/12/2026 (hora Uruguay)

Complementa el [maestro de continuidad](https://github.com/CabreraFelipe/asia-2027/blob/4e67e3b9e8cf95b5cfaa9b6ec3a039cedf1c1abc/staging/METELE_MAESTRO_CONTINUIDAD_HIDRATACION_2026-12-03.md) y el [checkpoint Gym/compras](METELE_CHECKPOINT_GYM_COMPRAS_2026-12-03.md). Prevalece para SHA/CI y tareas ya realizadas; no cambia alcance ni autorizaciones.

## Estado comprobado
- Último verde fa725444ee042bf1e57cbb9f48c59ed1176c3be0, CI [47234198299](https://github.com/CabreraFelipe/asia-2027/actions/runs/47234198299) completed/success exacto; ambos jobs y todos los pasos aprobados, incluidas pruebas Chrome normal/lenta.
- Rama draft/metele-cardio-order promovida sin force desde fa72544 a 098b597c67bdef8e4780d315c75bbad0ef1bce32, árbol 6f78931f3857fcb2acf33903e68babe3acf4cf87. CI [47235627388](https://github.com/CabreraFelipe/asia-2027/actions/runs/47235627388) queued al consultar, NO verde todavía. Padres fa72544 y b52f97f620971f81d6b34c1a73594252785188a9. Verificar exacta antes de avanzar.
- main 061bb34dc3735d38dfd14eeb77f1054f34b63578, development/multiuser 524f0ea079b4ec3c60dd3ad225ffea81f18e7cbe, RC1 congelado 84b1aecf10341bc3d0a248c84d81349860ae7a44 intactos. Última publicación confirmada b742d1a (27/11), no publicación V12 ampliada. 

## Consolidado desde checkpoint Gym/compras
- 6d4495c CI 47223468278 verde: compras conserva marcas al reabrir lista, descarta estado obsoleto y comprueba período antes de repetir opción.
- d02ae81 CI 47224788750 verde: resumen del agua con fecha y total; fecha inválida sin edición. 1cd9683 CI 47226314323 verde: details abierto por defecto, fecha del diario bajo acción explícita, bloqueo futuro, respeta plegado manual durante sesión.
- 64c1bd3 CI 47227751089 falló por regex del fixture, corregido exclusivamente en test por 7548a96 (CI 47229804339 verde). No desactivar pruebas.
- 0f6948c CI 47231249242 verde: extrae inspectHydrationRecordV12 de inventario nutricional, reutiliza función pura en resumen nativo mediante patch de candidato; 14 escenarios de paridad. No escritor nuevo. 
- fa72544 CI 47234198299 verde: recordatorio no bloqueante incluido en confirmación existente de cierre nutricional si hoy no tiene agua registrada; no aparece en históricos, no impone meta ni modifica agua. 12 escenarios aislados y CI integral. f6f4532 ya integrado.
- 098b597: protección visual de registros con estado review-required. No ofrece acciones de añadir/restar/fijar/borrar ni controles de edición de movimientos. Conserva total válido visible y permite navegar por fechas. Seis escenarios de render aislado aprobados, CI integral pendiente. b52f97f ya integrado. No garantiza protección transaccional fuera de la UI; no se cambió escritor antiguo. Si se detecta un error, corregir sin debilitar pruebas.

## Pendientes reales, no confundir con CI verde
- Priorizar unión efectiva de Gym PRO y Nutrición PRO, no duplicar vistas. La hidratación vive en Nutrición nativa; Inicio/Gym no conectados, meta personal configurable y avisos opcionales persistentes no implementados. No sumar otro motor aislado. Aviso de cierre solo es recordatorio de ausencia, no motor de metas.
- Home/navegación y escritor ordinario coordinado bloqueados. No reutilizar commits específicos de sync, recuperación, rekey o Coach como atajo. Mantener una sola fuente (water52/waterHistory880), sin sumas con Xiaomi/Salud. Falta origen durable del cierre/reapertura, persistencia coordinada y recuperación, pruebas G04 físicas y G05 copia cifrada V10.6 aislada. 
- Continúan restricciones del maestro: Vacaciones, Coach presupuesto, Salud/Novedades, portable/gráficas, login/encabezado, control adicional del paquete, Home/navegación, acceso y operaciones bloqueadas. Caso soporte 21665424. No sortear por otra herramienta, ejecutor, workflow, trigger o permiso. No Codex, no despliegue/migración ni datos reales. Autorización piloto RC1 exacta no transferible. No duplicar automatizaciones. 
- Próximo paso: verificar CI 47235627388, ambos jobs y cabeza exacta; continuar únicamente por ruta permitida de integración concreta. No acumular preparadores redundantes. Si no existe ruta autorizada, declarar bloqueo y conservar candidato. 
