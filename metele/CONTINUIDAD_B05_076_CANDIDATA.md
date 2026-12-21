# Metele V12.0 — B05 076 candidata

21/12/2026. Continúa 075 publicada (531/531; Cloudflare check 157199794937). Criterio: diálogos propios en todos los dispositivos, incluidos iOS y Android; no reemplazar permisos obligatorios del sistema. Paleta y tipografía originales, sin cambios.

- Producción: d2b2f971b4e6dec3d110e5fdd07672e5140caba5
- Candidata: 3bc32e84567a7daa3f1bf5b67c62ce1e7823f62b
- Árbol raíz: 4946525ba4ca8629ae3c2073774f55acf27fb01d, metele: 95b17c5d212b3612dd7f34e1d853087243811802
- CI: https://github.com/CabreraFelipe/asia-2027/actions/runs/50924530799 (en curso); 535 pruebas esperadas (385 unit/worker, 8 fixtures, 142 Playwright). No afirmar aprobadas hasta validar.

## Cambios
- metele/e2e/account-isolation.spec.ts
- metele/src/modules/gym/history.tsx
- metele/src/modules/gym/routes.tsx

Completa Gym: al empezar otra rutina con borrador, al archivar una rutina y al borrar una sesión guardada, reutiliza el diálogo de 075. Conserva el lock asíncrono mientras espera decisión, revalida identidad del borrador, si pending no lo reemplaza; componente de detalle por id para cancelar al cambiar ruta. Borrado mantiene If-Match por revisión y API por cuenta. Cancelación conserva datos. Nuevas pruebas teléfono/escritorio: bloqueo durante reemplazo, cancelación y continuación; cancelar/confirmar archivar y borrar sin eliminar sesiones al archivar. Comprueba no invocar diálogos nativos de navegador.

No quedan llamadas confirm/alert/prompt directas en los archivos src/modules/gym auditados. Restan 9 confirmaciones directas: Dieta 6, Salud 2 y Progreso 1. El inventario anterior enumeró 12 en realidad, no 11; se corrige aquí.

Próximo: verificar CI completa, corregir cualquier fallo y promover exclusivamente su árbol si todo ok; confirmar Cloudflare exacto. Continuar migración de otras secciones con el mismo componente. Dispositivos físicos no probados.
