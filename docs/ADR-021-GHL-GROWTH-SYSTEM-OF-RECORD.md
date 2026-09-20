# ADR-021: GHL como fuente de registro del Growth Command

- Estado: aceptada
- Fecha: 20-sep-2026
- Alcance: `/viral`, `/growth` y recursos Growth dentro de `api/brain-chat`

## Contexto

El Growth Command necesita una fuente operativa para Social Planner, métricas, conversaciones, oportunidades y calendario. La primera entrega nombraba Metricool como integración futura, pero la decisión vigente es concentrar esas funciones en la subcuenta GHL correcta. La aplicación sigue siendo privada y toda salida requiere supervisión humana.

Guardar un token en el navegador, inferir “conectado” por su presencia o habilitar una acción genérica de publicación crearía riesgos de privacidad, destino equivocado y salidas irreversibles. Además, los datos demo no pueden mezclarse con respuestas reales del proveedor.

## Decisión

1. GHL reemplaza a Metricool como fuente de registro prevista para Social Planner, métricas agregadas, conversaciones, oportunidades y calendarios.
2. Toda comunicación GHL ocurre desde el servidor con base URL fija, token de Private Integration y Location ID guardados como variables server-side.
3. El navegador recibe únicamente preparación, estados por capacidad y agregados sanitizados. No recibe tokens, mensajes, contactos, contenido, PII ni identificadores remotos.
4. `configured` significa solo variables presentes. `verified` exige una lectura real y fechada. Una capacidad puede quedar bloqueada sin inventar un cero ni ocultar que las demás funcionan.
5. El único write preparado crea `status=draft`, requiere una bandera server-side y una aprobación humana identificable, y no se reintenta automáticamente.
6. No existe endpoint de publicar, programar, aprobar o borrar posts. `publicationAuthorized` siempre es `false`.
7. Radar mantiene fuentes públicas. GHL Social Listening puede usarse como fuente manual mientras no exista un endpoint documentado e implementado; la UI no lo presenta como sincronización automática.
8. Google Drive permanece como fuente futura de activos y Supabase Growth como persistencia/auditoría futura.

## Permisos mínimos esperados

- `socialplanner/account.readonly`
- `socialplanner/post.readonly`
- `socialplanner/statistics.readonly`
- `conversations.readonly`
- `opportunities.readonly`
- permisos de calendarios en lectura
- `socialplanner/post.write` únicamente cuando se habiliten pruebas de borradores

Los permisos exactos se validan en una lectura real de la subcuenta; su selección en GHL no prueba por sí sola que funcionen.

## Consecuencias

- Una credencial ausente o inválida produce un estado visible y recuperable, no actividad simulada.
- Activar borradores no activa publicación.
- Los agentes pueden razonar sobre resúmenes sanitizados, pero no llaman GHL ni ven conversaciones/contactos sin una decisión de producto posterior.
- La atribución a ventas seguirá siendo una hipótesis hasta que reglas de identidad, ventana y reconciliación se acuerden y se persistan en Supabase Growth.
- Una operación futura de publicación requeriría otro ADR, idempotencia, destino/horario confirmados, evidencia del Consejo, auditoría y recuperación probada.

## Alternativas descartadas

- Mantener Metricool y duplicar calendario/métricas entre proveedores: agrega reconciliación y dos fuentes de verdad.
- Llamar GHL desde el navegador: expone credenciales y datos privados.
- Tratar la existencia del token como prueba de conexión: confunde configuración con evidencia.
- Crear posts programados o publicados desde el mismo endpoint de borradores: amplía de forma peligrosa una capacidad reversible.

## Verificación

- `npm run test:growth:readiness`
- `npm run test:growth:ghl`
- `npm run test:growth:agents`
- `npm run test:growth:ui`
- `npm run build`
- comprobación autenticada posterior al despliegue y revisión responsive
