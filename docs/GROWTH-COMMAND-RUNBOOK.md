# Growth Command: procedimiento operativo y activación

## Lo primero que Nicolás debe hacer

1. Entrar a `https://empresa-os.vercel.app/viral` con su cuenta administradora.
2. Mantener seleccionado **Demo** y abrir **Hoy**.
3. Abrir **Fuentes y radar**, pulsar **Actualizar ahora** y verificar fecha, cuentas, ranking y transcripciones. Los datos públicos son reales; las señales debajo siguen rotuladas como demo.
4. Abrir **Agentes en vivo**, leer el brief recomendado basado en `research`, ejecutar **Ejecutar los 9 agentes** y esperar 9/9. Gerencia corre primero y el Consejo de Calidad, al final.
5. Abrir cada resultado y revisar dictamen, modelo, score, evidencia, supuestos, riesgos y próxima acción. Una inferencia real aparece como `anthropic`; `fixture-local` es solo una prueba de interfaz.
6. Corregir el brief y reejecutar individualmente cualquier agente con error o dictamen **Requiere revisión**. No confundir el score de estructura con garantía de desempeño.
7. Después revisar Radar, Aprobación y Consejo de Calidad en ese orden. No usar los números ni creatividades de la muestra como material real.
8. En Calendario, usar **Exportar paquete manual** para revisar la estructura de entrega. El archivo no autoriza publicación.

El resultado del primer recorrido debe ser una lista concreta de datos reales que reemplazarán la muestra, los tres hallazgos abiertos que deben corregirse y una persona responsable de conseguir cada acceso externo.

## Estado actual verificable

- Supabase Auth: operativo para acceso privado; requiere usuario activo con rol `admin` y respeta MFA.
- Investigación pública: operativa para Instagram, TikTok y YouTube a nivel de perfil; YouTube incluye ranking visible y transcripciones públicas. No equivale a analítica privada.
- Supabase Growth: no activado; el escenario y las decisiones viven en el navegador.
- Google Drive: no configurado; los activos se muestran como ausentes.
- GHL: su estado se obtiene del servidor. `Configurado` solo confirma variables; `Verificado` exige lecturas reales. La publicación permanece bloqueada en todos los estados.

El producto consulta preparación desde servidor después de autenticar. Un estado **Configurado · sin prueba** no significa conectado.

### Bloqueo de activación comprobado el 20-sep-2026

El proyecto productivo `rental-profits/empresa-os` no contiene todavía `GHL_PRIVATE_INTEGRATION_TOKEN` ni `GHL_LOCATION_ID`. Por eso la entrega puede publicar el adaptador seguro y su guía, pero GHL debe aparecer **No configurado** y no se ejecutan lecturas ni borradores reales. La corrección requiere crear/verificar la Private Integration de la subcuenta y cargar esas dos variables directamente en Vercel; ningún valor se solicita en la UI ni se guarda en el repositorio.

## Qué está funcionando en los agentes

- La ejecución usa Anthropic desde el servidor y exige una sesión administradora.
- Los nueve agentes tienen misión, modelo y contrato propios; reciben el mismo brief y solo el contexto previo necesario.
- Las salidas se guardan en este navegador y se pueden exportar o borrar.
- Ningún agente publica, modifica Supabase, abre Drive ni escribe en GHL. Recibe resúmenes fechados y sanitizados que ya están en el snapshot; no navega ni amplía la investigación por su cuenta.
- Si una corrida falla, se conserva el error visible y puede reintentarse. No se debe avanzar a aprobación con menos de 9/9 resultados revisados.

## Batería de aceptación

1. Usar un brief que incluya objetivo, público, oferta, periodo y restricciones.
2. Ejecutar la batería completa sin cambiar de pestaña ni recargar.
3. Confirmar 9/9 resultados y que todos indiquen `anthropic`.
4. Comprobar que Producción usa los ángulos propuestos y que Conversaciones/Nutrición siguen el CTA sin fingir conversaciones reales.
5. Comprobar que Analítica distingue métricas demo de evidencia y propone medición futura.
6. Aceptar el cierre solo si el Consejo de Calidad identifica brechas concretas, asigna próximos pasos y evita garantías absolutas.
7. Exportar resultados para la revisión humana; el paquete no autoriza publicar.

## Activar Google Drive

1. Crear o elegir una cuenta de servicio con el mínimo permiso necesario.
2. Crear la carpeta raíz de Growth y compartirla solo con esa cuenta.
3. Cargar en Vercel, sin copiar valores en tickets o commits: `GOOGLE_DRIVE_CLIENT_EMAIL`, `GOOGLE_DRIVE_PRIVATE_KEY`, `GOOGLE_DRIVE_ROOT_FOLDER_ID`.
4. Hacer un redeploy controlado.
5. Implementar y pasar una prueba de lectura de metadatos y permisos antes de habilitar enlaces en piezas.
6. Probar un archivo temporal, confirmar versión/propietario y retirarlo de forma recuperable.

## Activar GHL de forma segura

1. En la subcuenta correcta, crear una Private Integration con permisos mínimos: cuentas/posts/estadísticas de Social Planner, conversaciones, oportunidades y calendarios en lectura; `socialplanner/post.write` solo si se probarán borradores.
2. Guardar en Vercel, nunca en el navegador, tickets o commits: `GHL_PRIVATE_INTEGRATION_TOKEN` y `GHL_LOCATION_ID`. `GHL_CALENDAR_ID` es opcional para eventos.
3. Hacer un redeploy controlado y, en **Hoy → Conexiones**, pulsar **Probar lectura GHL**.
4. Confirmar por separado cuentas/posts, conversaciones, oportunidades y calendarios. Una capacidad bloqueada no debe impedir ver las demás ni convertirse en cero inventado.
5. Mantener `GHL_DRAFT_WRITES_ENABLED` ausente o `false` hasta validar subcuenta, canales y flujo de aprobación persistente.
6. Para una prueba controlada, fijar `GHL_DRAFT_WRITES_ENABLED=true`: el endpoint exige administrador y decisión humana identificable, fuerza `status=draft` y no reintenta la escritura.
7. Revisar el borrador directamente en GHL. La aplicación no programa ni publica; esas acciones siguen bloqueadas incluso si todas las lecturas son verdes.

GHL Social Listening puede aportar tendencias manuales al Radar, junto con las fuentes públicas actuales. El tablero es de consulta y no se simula como una API conectada.

## Activar Supabase Growth

1. Aprobar el modelo de semanas, señales, piezas, activos, decisiones, publicaciones, métricas, aprendizajes y evidencias de calidad.
2. Crear una migración versionada y reversible con RLS de administrador.
3. Probar aislamiento por rol y auditoría de cada cambio.
4. Definir `GROWTH_SUPABASE_SCHEMA_VERSION` y solo entonces `GROWTH_SUPABASE_ENABLED=true`.
5. Migrar primero el escenario de prueba; no importar datos operativos del piloto.

## Criterio para habilitar publicación

La publicación no existe como operación en esta versión. GHL y Drive verificados, un activo real/versionado, aprobación humana y Consejo sin hallazgos son precondiciones necesarias, pero no habilitan publicar por sí solos. Ningún control garantiza viralidad ni elimina todo riesgo de fallo.
