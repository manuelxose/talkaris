# Talkaris: roadmap para un producto viable

Actualización 2026-10-27: existe un candidato de recuperación protegido con restore aislado de la base; la consistencia con archivos, compatibilidad de la aplicación y rollback integral siguen sin verificar. M0 sigue parcial. Evidencia: `evidence/m0-windows-20261027/recovery-continuation-20261027.md`.

Fecha de referencia: 22 de octubre de 2026.
Estado: **M0 parcial para el árbol local actual; G0 histórico; M1-M8 pendientes**.
El head final del PR #2 `3201fc6741ffae894543468ec5a2ca0246fb80b1` pasó CI M0 y development checks; el PR sigue en borrador y sin fusionar. El release sigue bloqueado por checkout de producción sucio, SHA de artefacto y migraciones desconocidos, y backup/restore y rollback sin verificar. M1 no se ha iniciado.
El primer flujo completo con el nuevo lanzador aislado pasó en el snapshot `a6526dea0a7260cc40774228e16cae417bcbcf61c6e13df17a42af7b4ff0e0ea`; comprobar por separado la ejecución del árbol final y CI real tras los ajustes de revisión. Véase `docs/m0/report.md`.
Revisión anterior 2026-10-27: la prueba negativa de la entrada pasó y el comando normal se detenía antes de las etapas; en ese momento seguían pendientes el lanzador aislado, su integración en CI y la ejecución completa del árbol final. El estado posterior del PR se indica arriba.
Revisión de release: el árbol de producción contiene cambios y su artefacto y migraciones no están verificados. El guard propuesto bloquea despliegues con checkout sucio o SHA distinto y exige preparar el commit exacto antes del workflow; CI remoto, backup/restore y rollback siguen siendo gates independientes.
Este documento sustituye como plan de ejecución al roadmap histórico V1/V1.5/V2/V3. No certifica como terminadas las funcionalidades que ese documento marcaba con un check.

## 1. Objetivo y definición de producto viable

Entregar una plataforma de chat con conocimiento propio que un cliente pueda configurar, publicar y operar sin intervención continua del desarrollador, con aislamiento entre empresas y resultados verificables.

El recorrido mínimo que debe funcionar es:

1. Un administrador accede con Google o contraseña, crea un workspace e invita a un compañero.
2. Crea un bot desde una web, confirma idioma y páginas y observa el avance real de la ingesta.
3. Prueba respuestas con referencias y publica el snippet en un dominio autorizado.
4. Un visitante conversa, deja un lead, valora la respuesta o solicita atención humana.
5. El equipo consulta conversaciones/documentos, atiende la escalación, recibe avisos y exporta sus datos.
6. Puede actualizar fuentes manualmente o programarlas y conectar su backend mediante API keys/webhooks.
7. La operación dispone de límites de consumo, diagnóstico, copia de seguridad y restauración probada.

**Alcance comercial inicial propuesto:** SaaS asistido para pequeñas empresas, centrado en widget web, webs públicas y documentos. Alta de clientes, selección de plan y cobro pueden gestionarse manualmente durante el piloto. No se exige desarrollar suscripciones automáticas para validar el producto.

**Regla para capacidades avanzadas:** una integración solo se ofrece como disponible cuando existe una prueba completa con su proveedor. Las que no la tengan se identifican como experimentales o se ocultan de la oferta estable. Esto no permite aplazar seguridad ni dejar un botón estable que falle silenciosamente.

## 2. Línea base y reglas de ejecución

La auditoría del 22 de octubre identificó 26 hallazgos: 15 P1 y 11 P2. Se inspeccionaron 27 rutas y se realizaron 100 comprobaciones. Hay 22 pruebas automatizadas que pasan, pero no cubren los fallos encontrados. La plataforma existente y su arquitectura son el punto de partida: **no se plantea reescribirla**.

Fuente detallada: informe `auditoria-2026-10-22/INFORME.md` del workspace de Talkaris. Los IDs F01–F26 de este plan corresponden a ese informe.

- Mantener el sistema actual de PostgreSQL, API Express, worker y portal Angular.
- Añadir la menor implementación que complete cada flujo; reutilizar servicios y dependencias existentes.
- Corregir los endpoints realmente registrados: `main.ts` antepone algunos handlers a los de `runtime-base.ts`.
- Crear una prueba de regresión que reproduzca el fallo antes de corregirlo cuando exista lógica o seguridad implicada.
- Separar diagnóstico en producción de pruebas con escrituras en un entorno aislado.
- No usar copias con secretos reales en CI ni subir fixtures con datos de clientes.
- Un hito termina con evidencias de aceptación, no porque compile o tenga un formulario.
- Mantener un único estado de tareas en este documento hasta que exista una herramienta de seguimiento adoptada. Cada tarea puede convertirse en issue conservando su ID.

## 3. Hitos, dependencias y esfuerzo

Estimación inicial para **una persona full stack con dedicación completa**, acceso al servidor y disponibilidad de las cuentas de proveedores. Un día significa una jornada de ingeniería, no tiempo de espera de terceros. Los rangos se revisarán al terminar M0 y M1; no son fechas comprometidas.

| Hito | Resultado | Esfuerzo | Dependencias |
|---|---|---:|---|
| M0 | Entorno reproducible y pruebas de los fallos | 2–3 días | Ninguna |
| M1 | Aislamiento y superficies de acceso seguros | 4–6 días | M0 |
| M2 | Dashboard utilizable, errores visibles y móvil | 4–6 días | M0; M1 antes de publicar |
| M3 | Crear bot, ingerir y desplegar de extremo a extremo | 5–7 días | M1, M2 |
| M4 | Conversaciones, leads, CSAT y atención humana operables | 4–7 días | M1, M2; M3 para aceptación completa |
| M5 | Equipos y API programática funcionales | 3–5 días | M1, M2 |
| M6 | Ingestas programadas, webhooks y avisos ejecutándose | 5–8 días | M1, M3, M4, M5 |
| M7 | Preparación de producción y candidato de lanzamiento | 3–5 días | M1–M6 |
| M8 | Piloto con clientes y decisión de lanzamiento | 2–3 días de ingeniería + 10 laborables de observación | M7 |

**Total estimado: 32–50 días de ingeniería**, más la ventana del piloto. Con la hipótesis anterior, reservar aproximadamente **9–12 semanas naturales** para el recorrido completo; cambios de alcance, disponibilidad parcial y verificaciones externas pueden ampliarlo. Reestimar tras los dos primeros hitos con tiempos observados.

M2 puede prepararse mientras se cierran casos de M1. M4 y M5 no dependen entre sí. Con una sola persona, estas posibilidades no implican capacidad adicional. M7 contiene verificaciones finales; sus tareas de observabilidad y despliegue empiezan desde M0.

Responsabilidad por defecto: ingeniería implementa y verifica; producto/operación valida los recorridos y decide alcance comercial. No se presuponen personas adicionales asignadas.

## 4. M0 — Base reproducible y cobertura de regresión

**Salvaguarda, estado anterior 2026-10-27:** la ejecución predeterminada antigua se detenía antes de las etapas sin el modo experimental de namespace; la prueba negativa pasó. La variable por sí sola no establece aislamiento. En ese momento faltaban el lanzador reproducible y su integración en CI; el estado posterior del PR se indica arriba.

**Inspección de producción de solo lectura 2026-10-27:** el checkout del servidor está en `a23eab97df894e3ee3a4a9eaa7d9083b92be8788` con cambios locales, por lo que el SHA de los artefactos en ejecución sigue sin demostrarse. API, worker, widget y portal están activos; health de API/portal y frame del widget respondieron correctamente. Esto no verifica migraciones, proveedores, backup ni rollback.

**Continuación de aislamiento 2026-10-27:** dos ejecuciones completas pasaron en un namespace Docker Linux limitado a loopback, con migraciones fresh/repeat/populated, regresiones, build y navegador; sus huellas de navegador coincidieron. La aplicación local se ejecutó con una base sintética separada. La entrada y CI existentes aún no exigen ese aislamiento, falta revisión independiente y el SHA del artefacto desplegado sigue sin verificar. M0 permanece parcial; ver `evidence/m0-windows-20261027/isolation-local-20261027.md` y `docs/m0/report.md`.

**Continuación 2026-10-27:** G0 sigue siendo histórico para `fdababf429180af41478858c5d6e6577f2a49262`; el árbol local modificado en `b4ec793d42b02b217381de77d95759310481a656` permanece parcial. Las pruebas unitarias y el build en copia aislada pasaron, pero faltan el flujo M0 completo, migraciones, navegador y revisión del árbol propuesto. El PR #1 se fusionó y el workflow de despliegue terminó correctamente para el merge; eso no verifica la versión efectiva en producción. Véase `evidence/m0-windows-20261027/handoff-20261027.md` y `continuation.md`. Los resultados históricos siguientes se conservan sin reinterpretarlos como una ejecución actual.

Ejecución 2026-10-22: **M0 completado; Gate G0 GO para la base de ingeniería**, sin aprobación de seguridad/lanzamiento. Rama `codex/m0-baseline`, base `a23eab97df894e3ee3a4a9eaa7d9083b92be8788`, implementación verificada `fdababf429180af41478858c5d6e6577f2a49262`; cierre documental en commit posterior. [PR #1](https://github.com/manuelxose/tecnoria-chat-platform/pull/1) abierta, sin merge ni despliegue. Dos ejecuciones completas limpias aprobadas en el mismo SHA: [39824730685](https://github.com/manuelxose/tecnoria-chat-platform/actions/runs/39824730685) y [39824738406](https://github.com/manuelxose/tecnoria-chat-platform/actions/runs/39824738406). Cada una: 25 controles, 32 defectos conocidos exactos, 3 pruebas del harness, 20 existentes, migraciones fresh/repeat/populated, build completo, 163 observaciones de navegador equivalentes y limpieza correcta. Revisión independiente final: GO, sin bloqueadores de implementación M0. Evidencia, riesgos y comandos en `docs/m0/report.md`, `README.md` y `audit-source.md`. Versión/migraciones de producción y proveedores permanecen sin verificar por la regla localhost. Los defectos siguen pendientes; **M1 no ejecutado**.

**Resultado:** poder demostrar cada reparación sin arriesgar producción.

- [ ] **M0.1 Inventario vigente.** Confirmar versión desplegada, migraciones aplicadas, rutas activas y configuración no secreta. Registrar qué funcionalidades están estables, incompletas o sin verificar. Pendiente: la identidad del artefacto desplegado y las migraciones aplicadas no están verificadas.
- [x] **M0.2 Entorno de pruebas aislado.** Crear tenants A/B, usuarios superadmin/admin/editor/viewer y visitantes; bots, conversaciones, leads, documentos y jobs ficticios. Configurar receptores locales de correo y webhooks.
- [x] **M0.3 Regresiones críticas.** Convertir las reproducciones de F01–F12 y F16–F18 en pruebas ejecutables. Incluir datos en las tablas; no probar únicamente estados vacíos.
- [x] **M0.4 Navegador.** Preparar recorridos autenticados para las 27 rutas, enlaces directos, recarga y vistas de 390/768/1440 px. Capturar errores de consola y fallos de red.
- [x] **M0.5 Contrato de entrega.** Checklist por cambio: migración, compatibilidad, prueba, rollback y evidencia. Establecer baseline de errores y tiempos antes de fijar mejoras de rendimiento.

**Aceptación:** los casos de seguridad fallan contra la versión actual por la razón esperada; las tablas con registros reproducen los errores; las pruebas pueden ejecutarse de nuevo con los mismos resultados. Ningún correo ni webhook de prueba alcanza a terceros.

**Entregables:** fixtures sanitizados, comandos de ejecución y matriz de cobertura. **Gate G0:** se puede empezar a cerrar hallazgos con evidencia.

## 5. M1 — Seguridad y autorización coherente

**Hallazgos:** F01, F02, F03, F04 y F06. **Bloquea incorporar nuevos clientes.**

- [ ] **M1.1 Aislamiento de conversaciones.** Resolver conversación y proyecto dentro del tenant antes de leer/escribir handover o rating. Revisar todos los endpoints que reciben IDs de recursos. *2026-12-03, implementado localmente sin commit:* GET/PUT handover y GET rating del portal filtran por `projects.tenant_id`; PUT handover exige rol de escritura. Las regresiones F01 pasan a controles en `scripts/m0/regressions.mjs`. Verificado: typecheck, tests de chat-api 10/10, SQL contra la base local en transacción revertida y 401 sin sesión. M0 completo `evidence/talkaris-m0-482a107d-802`: migraciones, regresiones (32 pass, 26 defectos conocidos, 0 inesperados; los 5 controles F01 pasan), tests y build OK; la etapa de navegador falla solo por deriva de layout/axe del rediseño del portal sin commit frente a la línea base del 22-oct (54 recortes desaparecen, 12 recortes y 14 `scrollable-region-focusable` nuevos; sin cambios HTTP/consola). Capturas revisadas: la única regresión real era `.ck-table-wrap` sin foco de teclado (axe `scrollable-region-focusable`), corregida con `tabindex="0" role="region" aria-label` en las 18 tablas; las tablas vacías ya estaban así antes del rediseño (F05/F17). Nueva línea base del navegador aprobada (SHA-256 `0811b61f911bc8bcb7eab7b5e4e2a39ea2f9314a035390bc90d4a686b7a92da6`, solo menos recortes a 390 px). Ejecución de confirmación `evidence/talkaris-m0-ac8e253e-f61`: **M0 completo en verde** (exit 0). *2026-12-04, PR #6:* tras el reestilizado Corbel del portal, M0 `evidence/talkaris-m0-d950e312-644` completa las 163 observaciones; correcciones: CSAT fallido se muestra como «Ratings unavailable», path SVG vacío, `aria-label` de columnas con el texto visible, bloques `<pre>` enfocables, botones Refresh/Approve sin recorte a 390 px y selección de workspace estable al recargar (`[selected]`). Línea base aprobada (SHA-256 `9dce8ff64c9d55ef5ac42684feda782f118482b5dbb6d2ee9d18e1cbefa05cc3`); único evento nuevo aceptado: «No prior week yet» junto al 500 conocido de satisfacción (F09), texto correcto con datos de una semana. El resto de rutas con IDs filtran por tenant; `POST .../crawl` permite a viewer lanzar crawls (M1.2/M1.5).
- [ ] **M1.2 Roles.** Centralizar comprobaciones: superadmin tiene gestión global; admin gestiona equipo y credenciales; editor modifica bots/contenido y opera conversaciones; viewer solo lee datos permitidos. Denegar por defecto operaciones no definidas. *2026-12-04, rama `feat/m1-2-roles` (sin commit):* guardias únicas `requireTenantRead/Write/Admin` en `runtime-base.ts` (superadmin pasa todas sin membresía, F06); miembros, invitaciones, API keys, webhooks y preferencias de notificación exigen admin; programación de ingesta, test-chat y crawl exigen editor; se eliminaron 12 comprobaciones de rol en línea y las guardias duplicadas de `main.ts`. `tenant-roles.test.ts` falla si una ruta de tenant no declara guardia, si una escritura usa la de lectura o si reaparece una comprobación en línea. Arreglado de paso: el primer `PUT notification-prefs` de un tenant sin fila devolvía 500 (NULL en columnas NOT NULL). M0: F06 pasa a controles y se añade una matriz de 9 denegaciones (editor/viewer/outsider → 403); las regresiones SSRF de crawl (F03) pasan a rol editor y siguen como defecto M1.5. M0 completo en verde `evidence/talkaris-m0-184e0f34-8e5` (45 pass, 22 defectos conocidos, 0 inesperados); línea base del navegador actualizada solo por la clave de API extra del superadmin en `/app/settings/api-keys` (SHA-256 `5dc278204701db7d382366cbbcbb1eae771f9d8ceaab8e7d1ff2ff9120475f97`). Pendiente: la UI del portal no oculta controles por rol; los listados de credenciales siguen legibles para viewer hasta la redacción de M1.6.
- [ ] **M1.3 Documentos privados.** Separar originales privados de assets públicos. Definir cómo los obtiene el worker y cómo descarga un miembro autorizado. Usar acceso autenticado o enlaces firmados de caducidad corta, según el consumidor; no URLs públicas permanentes. *2026-12-04, rama `feat/m1-3-private-citations` (sin commit; apilada sobre M1.2):* la base ya estaba en `main` (`7d9fbb9`, `bb9293d`): los originales viven en `assets/documents` y se sirven solo con sesión y membresía del tenant propietario (también rutas planas heredadas), con `no-store`; los logos siguen públicos e inmutables en `assets/logos`; el worker descarga por `/v1/internal/ingestion/:jobId/asset` con JWT HS256 de 60 s ligado a job/fuente/proyecto, secreto distinto de `JWT_SECRET`, solo con el job en `running` y sin seguir redirecciones; nginx no sirve ficheros estáticos. Cubierto por `scripts/m0/private-assets.test.mjs` (workflow `private-assets.yml`) y los controles F02 de M0. Hueco cerrado ahora: las citas del widget, la API pública y los canales devolvían la URL del original privado a visitantes anónimos (401 al abrirla, pero revelaba tenant y nombre de fichero); la recuperación devuelve `canonicalUrl` nulo para documentos privados y las citas los omiten, sin dejar de usar su contenido para responder. El listado del portal conserva el enlace para miembros. Nuevo control M0 `F02-private-original-not-cited`. M0 completo en verde `evidence/talkaris-m0-10b94638-94d` (46 pass, 22 defectos conocidos, 0 inesperados); una ejecución previa se detuvo en el navegador por «Tenant context failed to initialize» sin ninguna petición HTTP en `/app/settings/api-keys@1440`, intermitente y ajeno a este cambio. Operación pendiente: purgar en Cloudflare `/api/v1/assets/documents/*` por si quedan copias de cuando esos ficheros se servían con caché pública.
- [ ] **M1.4 Migración de archivos existentes.** Inventariar originales privados, moverlos al almacenamiento protegido, actualizar referencias y comprobar que las URLs antiguas dejan de servirlos. Evaluar cachés si hubo exposición; no limitar el cambio a nuevas subidas. *2026-12-04, rama `feat/m1-4-legacy-assets` (sin commit; apilada sobre M1.3):* nuevo `apps/chat-api/src/migrate-private-assets.ts` (`npm run migrate:private-assets -w @tecnoria-chat/chat-api`, simulación por defecto, `--apply` para ejecutar). Inventaría `assets/documents/<fichero>` plano, resuelve el propietario por `sources.entry_url`/`documents.canonical_url` igual que la ruta de descarga, copia a `documents/<tenant>/<proyecto>/`, reescribe ambas referencias en una transacción y después borra el original (un fallo deja un duplicado, nunca una referencia rota). Informa huérfanos (sin referencia: se dejan), ambiguos (varios propietarios), conflictos (destino ya existe) y entradas inesperadas en `assets/`; sale con 2 si alguno requiere revisión. Es idempotente. La ruta de descarga ya no sirve rutas planas: una URL antigua da 404 aunque no se haya migrado. Verificado: M0 migra los originales sembrados de A y B (`M1.4-dry-run-changes-nothing`, `M1.4-legacy-original-migrated`; la URL antigua da 404, la nueva sirve al propietario y los controles F02 siguen pasando) en `evidence/talkaris-m0-8fa48cf5-f63` (48 pass, 22 defectos conocidos, 0 inesperados, navegador sin cambios); `private-assets.test.mjs` migra un original heredado y comprueba anónimo 401, ajeno 404 y propietario 200, pasado en local contra un Postgres desechable. Producción: ejecutar en simulación, revisar el informe, copia de seguridad y `--apply` **antes** de activar esta versión, porque los originales sin migrar dejan de descargarse e ingerirse (el worker ya solo aceptaba rutas por tenant/proyecto). Las citas antiguas guardadas en `messages.citations` conservan la URL previa (ahora 404). Sigue pendiente purgar Cloudflare (ver M1.3).
- [ ] **M1.5 Crawler seguro.** Aplicar una política compartida a análisis, aprovisionamiento y fetch de fuentes: HTTP(S), resolución DNS, bloqueo de IP/red privada/loopback/link-local y validación de cada redirección. Incorporar timeout y límites de bytes/páginas. *2026-12-04, rama `feat/m1-5-safe-fetch` (sin commit; apilada sobre M1.4):* política única `safeFetch`/`assertSafeUrl` en `packages/infrastructure/src/net/safe-fetch.ts` (undici, ya instalado vía cheerio, ahora dependencia directa). Solo http(s), sin credenciales en la URL, sin `localhost`/`*.localhost`; bloquea loopback, privadas, CGNAT, link-local/metadata, reservadas, multicast, ULA, IPv6 mapeadas y 6to4. La IP se comprueba **al conectar** con un `lookup` propio (todas las respuestas DNS deben ser públicas), así que el DNS rebinding no lo salta; redirecciones manuales (máx. 5), cada una revalidada y sin reenviar cabeceras a otro origen; timeout global y límite de bytes por respuesta. Aplicada a: análisis de sitio (`/crawl`, CheerioCrawler, 2 MiB), aprovisionamiento (`website-integration`, descubrimiento robots/sitemap), alta de fuentes (validación sintáctica en `sourceSchema`) y fetch del worker (html/sitemap/pdf/markdown, `api_endpoint`, `gemini_file`; `FETCH_MAX_BYTES` 20 MiB, `CRAWL_MAX_PAGES` 500). Las subidas siguen por el servicio interno firmado. Errores de política → 400 `INVALID_INPUT`; `/crawl` comprueba el proyecto (404). Tests: `apps/chat-api/src/safe-fetch.test.ts` (rangos, DNS al conectar con `localhost.`, redirección a red privada, bucle de redirecciones, tamaño, timeout, cabeceras entre orígenes). M0: las 7 regresiones F03 pasan a controles más IPv6, IPv6 mapeada, credenciales, proyecto inexistente y fuente privada (el receptor local no recibe ninguna petición); `F03-additional-boundaries` deja de estar bloqueado. M0 completo en verde `evidence/talkaris-m0-1cb2c3ec-a88` (60 pass, 15 defectos conocidos, 0 inesperados). Línea base del navegador: una fila menos en Knowledge e Ingestions porque el `website-integration` a loopback ya no crea fuente ni ingesta (SHA-256 `59cd54c10c27dd71c9540a913a8016beb2bd244c9d63cdea58a374be1d0c089d`). Dos ejecuciones previas fallaron en el navegador por incidencias intermitentes ajenas («Requests still in flight» en `/app/dashboard@390`, y la ya vista «Tenant context failed to initialize»). Fuera de alcance: webhooks, `lead_sink` y prueba de webhook siguen llamando a URLs del tenant sin esta política (pendiente).
- [ ] **M1.6 Secretos de conectores.** Redactar tokens y headers sensibles en respuestas. Mostrar `configured` en lugar del valor. Impedir lectura a viewers y acceso entre tenants. Revisar logs y almacenamiento de secretos. *2026-12-04, rama `feat/m1-6-connector-secrets` (sin commit; apilada sobre M1.5):* `apps/chat-api/src/connector-redaction.ts` sustituye por `{configured: true}` los valores de claves sensibles (token, secret, password, authorization, api key, cookie, credential, private/access key, bearer, signature, session) y **todos** los valores de `headers`, a cualquier profundidad, sin mutar el original. Se aplica a `GET /sources` y a la respuesta de `POST /sources` (portal y `/v1/admin/sources`) para todos los roles; el valor almacenado no cambia, así que el worker sigue usándolo. Revisado: webhooks y API keys ya no devolvían secretos (solo hash/prefijo; el secreto del webhook se muestra una vez al crearlo), canales exponen solo `has_token`, `lead_sink` no guarda secretos, los logs del worker solo registran id y clave de fuente, y M1.5 impide credenciales en URLs. Tests: `connector-redaction.test.ts`. M0: F04 pasa a controles (viewer, admin y superadmin no ven el secreto sembrado; token de Notion; respuesta de escritura redactada con el valor intacto en BD; tenant ajeno 403). M0 completo en verde `evidence/talkaris-m0-e00d6163-b42` (66 pass, 13 defectos conocidos, 0 inesperados); línea base del navegador con una fuente más en Knowledge por el nuevo control (SHA-256 `2383d0f221a793bf7bc89ef881984b9c392e1326dfd0854fd2784cfec8c7f0b9`). Una ejecución previa se bloqueó en `/app/dashboard@768` por «Requests still in flight» (fallo intermitente del navegador, ya visto en M1.3 y M1.5). Pendiente: los secretos siguen en claro en `sources.source_config` y `channels.config` (sin cifrado en reposo); reenviar una fuente con la misma clave sustituye su configuración completa; la firma de webhooks usa `secret_hash` como clave HMAC, que el cliente no conoce.
- [ ] **M1.7 Pruebas negativas.** Ejecutar matriz de roles, tenant incorrecto, UUID ajeno, usuario deshabilitado, origen no autorizado y archivo privado sin sesión. *2026-12-05, rama `feat/m1-7-negative-tests` (sin commit; apilada sobre M1.6):* 34 controles nuevos `M1.7-*` en `scripts/m0/regressions.mjs`, que se suman a los existentes (roles M1.2, usuario deshabilitado y sesión revocada, original privado sin sesión F02). Tenant incorrecto: el admin de A recibe 403 sin datos de B en 12 lecturas y 3 escrituras sobre el tenant B. UUID ajeno: ids de webhook, programación, API key, handover, miembro y proyecto de B por rutas de A devuelven 404 (o 204 sin efecto en los DELETE) y se comprueba que B no cambia. Viewer: 7 escrituras más (proyecto, ingesta, ai-config, features, handover, canal) devuelven 403. Origen del widget: origen ajeno, `*`, dominio parecido (`localhost.evil.example`) y siteKey desconocido devuelven 403 sin conversación; el origen permitido crea sesión (el control la borra después para no alterar la línea base del navegador). **Arreglado:** un id malformado (`not-a-uuid`) o un JSON roto daban 500 con el texto de Postgres/parser; el manejador de errores (`errorHandler`, registrado también al final de `main.ts`, porque sus rutas quedaban detrás del de `runtime-base.ts`) responde 400 `INVALID_INPUT`, y en producción los 500 ya no incluyen `message`. M0 completo verde en `evidence/talkaris-m0-42e11f73-f55`: 100 pass, 13 defectos conocidos, 0 inesperados; navegador sin cambios. **Limitación:** el origen del widget lo declara el propio cliente en el cuerpo (`origin`), así que solo impide incrustaciones honestas en sitios no autorizados; no es una barrera frente a llamadas directas a la API.

**Aceptación:** todos los casos F01–F04 quedan rechazados; los recursos ajenos devuelven una respuesta controlada sin datos; ningún viewer puede escribir ni obtener secretos. El superadmin puede realizar las operaciones legítimas de F06 sin asignarse membresías manuales. Web pública y logos siguen disponibles; los originales privados no.

**Evidencia de cierre:** resultados por rol/tenant y prueba de migración/rollback de archivos. **Gate G1:** cero hallazgos de seguridad conocidos sin corregir para el alcance estable.

## 6. M2 — Dashboard fiable y accesible

**Hallazgos:** F05, F17, F23, F24, F25 y F26.

- [ ] **M2.1 Renderizado.** Importar los pipes requeridos en cada componente standalone. Probar conversaciones, documentos, leads, ingestas, miembros, solicitudes, dashboard, API keys y gráficos con registros. *2026-12-06:* sin cambios necesarios: en la línea base del navegador (27 rutas × 3 anchos × directa/recarga, con datos sembrados) ninguna ruta presenta errores de pipe (NG0302) ni `seeded-record-not-visible` en listados; las tablas pobladas muestran sus centinelas.
- [ ] **M2.2 Contexto de workspace.** Esperar o reaccionar a la disponibilidad del tenant en playground y detalle. Manejar recarga, URL directa, tenant vacío y recurso inexistente. Evitar respuestas tardías del workspace anterior al cambiar de empresa. *2026-12-06, rama `feat/m2-2-workspace-context` (sin commit; apilada sobre M1.7):* detalle de conversación y playground leían el tenant una sola vez en `ngOnInit`, antes de que existiera en URL directa o recarga, y se quedaban en el skeleton o en «Runtime unavailable». Ahora cargan con un `effect` sobre `activeTenantId` (el patrón del resto de páginas), descartan respuestas si el tenant cambió mientras cargaban y distinguen recurso inexistente (404) de fallo genérico con un mensaje visible en lugar de un estado vacío. Desaparecen `data:seeded-record-not-visible` y `runtime:unavailable` en los 12 casos; línea base actualizada. M0 completo verde en `evidence/talkaris-m0-9af82299-3e0` (100 pass, 13 defectos conocidos, 0 inesperados). **Pendiente:** las demás páginas recargan al cambiar de tenant pero no descartan respuestas tardías del anterior.
- [ ] **M2.3 Estados visibles.** Separar loading, vacío, éxito y error en las páginas. Añadir reintento donde proceda, evitar dobles envíos y mostrar confirmación real al guardar. Un 500 nunca debe presentarse como «no hay datos». *2026-12-07, rama `feat/m2-3-visible-states` (sin commit; apilada sobre M2.2):* nuevo componente compartido `ck-load-error` (alerta `role="alert"` con botón Reintentar). Doce páginas de listado y ajustes (cola en vivo, programaciones, API keys, miembros, webhooks, notificaciones, bots, despliegues, documentos, ingestas, leads, conversaciones) capturan el fallo de carga y muestran la alerta en lugar del estado vacío o del skeleton infinito. Dashboard: fallo de datos del workspace o de las gráficas con alerta y reintento; la puntuación dice «Score unavailable» en vez de «No score yet». Notificaciones: un guardado fallido muestra error (antes fallaba en silencio) y la confirmación se anuncia con `role="status"`. El harness solo marca `server-failure-presented-as-empty` si hay un 5xx, texto de vacío y ningún fallo visible (alerta o «unavailable»/«could not be loaded»). Desaparecen ese evento y `console:ERROR` en la cola en vivo y el dashboard; línea base actualizada. M0 completo `evidence/talkaris-m0-aadb68bd-9ed`: 100 pass, 13 defectos conocidos, 0 inesperados; el navegador solo cambia por esas desapariciones. **Pendiente:** en las tablas, un reintento fallido deja visibles las filas anteriores bajo la alerta; los 500 de origen (F09 satisfacción, F10 cola) siguen siendo defectos de servidor de otros hitos.
- [ ] **M2.4 Estado de plataforma.** Retirar el «Operational» fijo o sustituirlo por señales reales, timestamp y estado desconocido/degradado. No mostrar salud de búsqueda o worker si no se mide. *2026-12-07, rama `feat/m2-4-platform-status` (sin commit; apilada sobre M2.3):* la tarjeta «Platform status» del dashboard mostraba «Operational» fijo en cuatro servicios y «All systems nominal». Ahora la fila API refleja lo que la propia página midió al cargar el workspace («Checking», «Responding» o «Not responding») con la hora de la comprobación; Widget CDN, worker de ingesta y búsqueda muestran «Not monitored» con punto neutro, porque no hay señal de salud para ellos. M0 completo verde en `evidence/talkaris-m0-d663c133-ce6` (100 pass, 13 defectos conocidos, 0 inesperados; navegador sin cambios). **Pendiente:** exponer señales reales de worker (último latido/job), búsqueda y CDN si se quiere mostrar su salud.
- [ ] **M2.5 Móvil.** Corregir anchos mínimos y rejillas, navegación y acciones fuera de pantalla. Tablas con desplazamiento contenido o presentación adaptable; formularios y modales operables a 390 px. *2026-12-07, rama `feat/m2-5-mobile` (sin commit; apilada sobre M2.4):* la línea base marcaba botones recortados a 390 px (conocimiento, ingestas, analítica, tenants, usuarios) y a 768 px (conocimiento, usuarios). Causa: al colapsar `.ck-grid-sidebar` a una columna `1fr`, los hijos del grid conservaban `min-width: auto` y la tabla ancha ensanchaba la columna, empujando los formularios contiguos fuera de pantalla. Una regla `min-width: 0` en los hijos de `.ck-grid-sidebar/-two/-three` (la tabla ya desplaza dentro de `.ck-table-wrap`) y `flex-wrap` en las pestañas de analítica. Desaparecen los 14 eventos `layout:clipped-header-or-actions`; no hay `horizontal-page-overflow`. M0 `evidence/talkaris-m0-4525e2aa-6d0`: 100 pass, 13 defectos conocidos, 0 inesperados; navegador solo cambia por esas desapariciones; línea base actualizada. **Pendiente:** revisión manual de modales y navegación a 390 px (el harness no los abre).
- [ ] **M2.6 Accesibilidad.** Labels asociados, nombres de controles, foco de modales, retorno del foco, teclado y mensajes anunciados. Ejecutar Playwright y axe con sesión autenticada; revisar manualmente teclado. *2026-12-07, rama `feat/m2-6-a11y` (sin commit; apilada sobre M2.5):* la línea base tenía incidencias axe críticas `select-name` (12 rutas) y `label` (4). Los controles tenían una etiqueta visible `ck-label` sin asociar. Cada select/input/textarea del cockpit recibe `aria-label` con el texto de su etiqueta visible (cumple WCAG 2.5.3); los que no tenían etiqueta (búsquedas, filtros, selector de bot, campos hex de color, nombre/cron de programación, email de invitación, URL de webhook) reciben un nombre explícito. 19 ficheros. Desaparecen los 84 eventos `axe:critical` (72 `select-name`, 12 `label`); cero incidencias axe críticas en el alcance probado; el resto de la línea base idéntico. M0 `evidence/talkaris-m0-dd14b5c2-f9a`: 100 pass, 13 defectos conocidos, 0 inesperados; línea base actualizada. **Pendiente:** foco y retorno de foco en modales, recorrido completo por teclado y mensajes anunciados (revisión manual; el harness no lo cubre).
- [ ] **M2.7 Navegación coherente.** Alinear accesos a Live Queue y Playground, títulos, textos y traducciones de los recorridos principales; no anunciar como «Soon» un flujo ya disponible. *2026-12-07, rama `feat/m2-7-navigation` (sin commit; apilada sobre M2.6):* Conversaciones mostraba la pestaña deshabilitada «Live ·Soon» aunque la cola ya existe; ahora es un enlace a `/app/conversations/live` («History» marcado como página actual). La cola se llamaba «Live Handover Queue» (H1), «Live queue» (menú) y «Live Queue» (título de ruta): ahora «Live queue» en los tres. Playground: H1 «Playground» como sus botones, y acceso directo desde cada fila del listado de bots (antes solo desde Studio y el asistente). M0 completo verde en `evidence/talkaris-m0-99254580-694` (100 pass, 13 defectos conocidos, 0 inesperados; navegador sin cambios). Traducciones: el cockpit está solo en inglés, sin capa de i18n que alinear.

**Aceptación:** las 27 rutas se inspeccionan sin errores Angular no controlados; el número de filas coincide con el conjunto paginado recibido; las URLs directas cargan su recurso. No se ocultan acciones fuera del viewport de prueba. Cero incidencias axe críticas/graves en el alcance probado y recorrido principal completo por teclado.

**Gate G2:** dashboard apto para uso interno diario, aunque todavía no certifica todos los servicios de fondo.

## 7. M3 — Onboarding, conocimiento y publicación

**Hallazgos:** F18, F19, F21 y F22. Añade validación real del flujo principal.

- [ ] **M3.1 Asistente honesto.** Detectar y confirmar nombre, idioma y páginas. Persistir `language`/`languageMode`; guardar la selección de páginas como restricción efectiva de ingesta, no solo metadata.
- [ ] **M3.2 Análisis y guardado.** Manejar web inaccesible, sitemap inválido, errores parciales, cancelación y reintento. Eliminar temporizadores que sobrevivan a un error. No generar bots duplicados por reintentos. *2026-12-09, rama `feat/m3-2-analysis-save` (sin commit; apilada sobre M3.5):* **seguridad:** `POST /v1/portal/tenants/:tenantId/projects` hacía upsert sobre `project_key` (único global) con `tenant_id = EXCLUDED.tenant_id`, así que un editor podía mover a su tenant el bot de otro tenant enviando su clave; ahora responde 409 `PROJECT_KEY_TAKEN` y nunca cambia el tenant. Cada guardado regeneraba `site_key` (rompía el widget instalado) y reseteaba `language`/`languageMode` a `es`/`fixed`; ahora se conservan salvo que se envíen. El asistente de nuevo bot fallaba al analizar porque el crawl exigía un bot ya existente: nueva ruta `POST /v1/portal/tenants/:tenantId/crawl` (mismos guardas de rol y SSRF). Asistente: el temporizador de progreso se limpia también en error, cancelación y al salir; botón «Cancel»; los resultados de un análisis cancelado o superado se descartan; sin páginas encontradas no avanza; los errores muestran el mensaje del servidor y el botón pasa a «Try again». Guardado: la primera creación envía `mustCreate` y un `siteKey` fijo del asistente, así que un reintento actualiza el mismo bot y una clave ya usada recibe sufijo numérico en vez de sobrescribir otro bot. Controles M0 `M3.2-project-save-safe` y `M3.2-tenant-crawl-guarded`. M0 completo en verde: `evidence/talkaris-m0-c838454f-5e0` (105 pass, 12 defectos conocidos, browser sin cambios). Pendiente: la cancelación no aborta la petición HTTP en curso (solo descarta su resultado).
- [ ] **M3.3 Estado de ingesta.** Diferenciar éxito, parcial, fallo y ausencia de cambios; mostrar páginas descubiertas/obtenidas/indexadas y errores. Un job con todas las URLs fallidas no termina en éxito. *2026-12-07, rama `feat/m3-3-ingestion-status` (sin commit; apilada sobre M2.7):* nuevo `apps/ingest-worker/src/job-outcome.ts` clasifica cada job terminado en `success`, `partial`, `failed` o `unchanged` y lo guarda en `summary.outcome` (la columna `status` solo admite queued/running/done/failed, así que no hace falta migración). Si fallan todas las URLs, el job termina en `failed` con «All N URLs failed to fetch or index». Las cinco salidas del worker usan `finishWithOutcome`. El worker gana script `test` y test unitario. La página de ingestas muestra «partial»/«no changes», los recuentos descubiertas/obtenidas/indexadas/fallidas y el `errorText`. F18 pasa de defecto conocido a control. M0 completo verde en `evidence/talkaris-m0-d7c3665b-45b`: 101 pass, 12 defectos conocidos, 0 inesperados; navegador sin cambios. **Pendiente:** listar qué URLs fallaron (hoy solo el número).
- [ ] **M3.4 Cola recuperable.** Revisar exclusión al reclamar jobs, reinicio durante una ingesta, límites de trabajo y recuperación de jobs atascados. Mostrar fecha y causa del último estado. *2026-12-07, rama `feat/m3-4-recoverable-queue` (sin commit; apilada sobre M3.3):* la exclusión al reclamar ya usaba `FOR UPDATE SKIP LOCKED` y los límites ya existían (`CRAWL_MAX_PAGES`, `FETCH_MAX_BYTES`, `FETCH_TIMEOUT_MS`). Nuevo: el worker toma un advisory lock de sesión por job dentro de la transacción de reclamo; antes de cada ciclo, los jobs `running` cuyo lock nadie mantiene (worker caído o reiniciado) pasan a `failed` con `finished_at` y la causa «The worker stopped before finishing this job; queue it again». Un job retenido por un worker vivo no se toca. El bucle `--watch` ya no muere ante un error de base de datos. La página de ingestas muestra «Last change» (Queued/Started/Finished + fecha) en vez de la fecha de creación etiquetada como inicio. Control M0 `M3.4-abandoned-running-job-recovered`. M0 completo en verde: `evidence/talkaris-m0-029d04c1-1f0` (102 pass, 12 defectos conocidos, browser sin cambios). Pendiente: un worker vivo pero colgado conserva su lock y no se recupera (no hay timeout por job).
- [ ] **M3.5 Listados completos.** Paginación y búsqueda en servidor de documentos; total real y filtros. Revisar también conversaciones, leads y jobs para que el límite de respuesta no se convierta en pérdida de acceso desde la interfaz. *2026-12-09, rama `feat/m3-5-complete-listings` (sin commit; apilada sobre M3.4):* los listados de documentos, leads, jobs y conversaciones aceptan `offset`, ordenan con desempate por id y devuelven el total real en la cabecera `X-Total-Count` (expuesta por CORS); el cuerpo sigue siendo un array, así que los clientes existentes no cambian. Documentos: búsqueda (`q`, título o URL, `%`/`_` literales), filtro por bot y tipo (`docType`) en servidor, paginación anterior/siguiente y total real en la cabecera de la página; la lista de bots del filtro sale de los proyectos del tenant, no de la página cargada. Leads, conversaciones y jobs: total real y botón «Load more». Control M0 `M3.5-documents-paged-searched-counted`. M0 completo en verde: `evidence/talkaris-m0-018e6fc5-49d` (103 pass, 12 defectos conocidos, browser sin cambios). Pendiente: en leads, conversaciones y jobs la búsqueda/filtros y los contadores por estado siguen aplicándose solo a las filas cargadas; una página más allá del final informa total 0.
- [ ] **M3.6 Fuentes estables.** Verificar sitemap/HTML y documentos TXT/Markdown/PDF con archivos y sitios controlados, actualización, deduplicación y contenido eliminado. Mantener separación de visibilidad y tenant.
- [ ] **M3.7 Fuentes avanzadas.** Verificar individualmente API Endpoint, YouTube, Notion y Gemini con cuentas de prueba y límites. Si no se validan, mostrarlas como experimentales o deshabilitadas en el lanzamiento estable.
- [ ] **M3.8 Publicación.** Validar snippet real en una web controlada, dominios autorizados, bots draft/disabled, cambios de configuración, caché y carga del widget. Mostrar «snippet generado», «contenido listo» e «instalación verificada» como estados diferentes.

**Aceptación:** un operador crea un bot desde cero, excluye una página, confirma idioma, termina la ingesta, encuentra un documento antiguo mediante búsqueda y conversa desde una web externa de prueba. La página excluida no aparece en el corpus. Reintentar no duplica bot ni documentos; deshabilitar el bot tiene efecto verificable.

**Objetivo de producto propuesto:** primer bot útil en menos de 15 minutos con una web pequeña y accesible, medido en el piloto. No incluye tiempos arbitrarios de proveedores o webs de gran volumen.

## 8. M4 — Conversaciones, leads y calidad verificables

**Hallazgos:** F08, F09, F10, F11 y F16.

- [ ] **M4.1 Historial y exportación.** Corregir consultas sobre el esquema actual; exportar conversaciones, leads y analítica con filtros y fechas. Validar CSV con comillas, saltos de línea, caracteres internacionales y neutralización de fórmulas.
- [ ] **M4.2 CSAT.** Reparar conflicto de inserción y agregación activa. Probar sin ratings, primer rating, actualización y varios scores; comprobar media/distribución/total contra un conjunto conocido.
- [ ] **M4.3 Handover.** Reparar cola y transiciones pendientes/asignadas/cerradas. Registrar actor y fechas; impedir dos asignaciones incompatibles y escrituras de viewers.
- [ ] **M4.4 Alcance de atención humana.** Para el MVP web, definir aviso al operador, toma de solicitud, respuesta humana visible al visitante y resolución. Puede usarse polling con límites; no hace falta añadir WebSockets. Si se decide ofrecer solo una solicitud asíncrona de contacto, cambiar explícitamente el contrato y los textos de «Live» antes de lanzar.
- [ ] **M4.5 Leads.** Verificar captura, validación, almacenamiento, consentimiento/copy, entrega y reintento; distinguir capturado de entregado. No perder el lead si falla el receptor.
- [ ] **M4.6 Playground y test-chat.** Elegir el runtime canónico ya utilizado por el widget. Reparar el endpoint de test existente si sigue formando parte del contrato, o retirarlo documentadamente sin mantener dos motores de respuesta. Identificar conversaciones de prueba para no contaminar métricas comerciales.
- [ ] **M4.7 Evaluación RAG.** Preparar al menos 30 preguntas por bot piloto: respondibles, fuera de alcance, ambiguas y con contenido adversarial. Evaluar respuesta, cita, fallback e idioma con un criterio reproducible.
- [ ] **M4.8 Analítica.** Contrastar contadores, resolución, duración y periodos con fixtures conocidos; distinguir cero de desconocido. Acordar qué cuenta como conversación resuelta y evitar equiparar automáticamente «sin fallback» a resolución real.

**Aceptación:** el visitante conversa, deja lead, puntúa y solicita atención; el operador ve el historial, recibe/gestiona la solicitud y obtiene exportaciones válidas. El score mostrado coincide con la base de prueba. Se comprueba el flujo humano acordado hasta su resultado, no solo el cambio de un badge.

**Objetivos RAG propuestos para el gate:** al menos 90% de respuestas evaluadas como correctas en preguntas cubiertas, cero invenciones críticas y al menos 90% de citas pertinentes cuando se incluyen. Son objetivos iniciales que se deben medir; no resultados ya alcanzados.

## 9. M5 — Equipos y API externa utilizables

**Hallazgos:** F07 y F12; autorización de M1 como prerequisito.

- [ ] **M5.1 Invitaciones.** Corregir el conflicto SQL; implementar envío, aceptación, caducidad, reenvío y revocación. No activar acceso de un correo distinto al invitado ni permitir que un token sea reutilizado.
- [ ] **M5.2 Identidades.** Verificar invitación con usuario nuevo y existente, Google y contraseña, email normalizado y usuario deshabilitado. Conservar identidad/roles al vincular proveedores; no duplicar usuarios para el mismo acceso legítimo.
- [ ] **M5.3 Gestión de miembros.** Proteger al último admin y evitar pérdida accidental de administración. Mostrar operaciones de acuerdo con el rol; validar permisos otra vez en servidor.
- [ ] **M5.4 Contrato de API keys.** Definir y documentar endpoints admitidos y nombres canónicos de scopes. Empezar por los accesos anunciados en el panel: lectura de conversaciones/leads/analítica y operaciones de conocimiento que se decida exponer.
- [ ] **M5.5 Autenticación de keys.** Resolver hash, tenant, scopes, caducidad y revocación; mostrar el secreto una sola vez. Diferenciar una key de un JWT de sesión y no aceptar una credencial como alternativa silenciosa a otra inválida.
- [ ] **M5.6 Ejemplos ejecutables.** Añadir un ejemplo de llamada por capacidad expuesta, más respuestas de error y límites. No crear un SDK antes de validar que la API básica se usa.

**Aceptación:** invitación aceptada desde una sesión nueva termina con acceso al workspace correcto; un token caducado/revocado/reutilizado se rechaza. Una key válida puede ejecutar su operación; key revocada, caducada, de otro tenant o sin scope falla. El superadmin puede gestionar todos estos recursos legítimamente.

## 10. M6 — Automatización que realmente ejecuta

**Hallazgos:** F13, F14, F15 y F20.

- [ ] **M6.1 Horarios válidos.** Validar cron y zona horaria, pertenencia de todas las fuentes y existencia de recursos. Persistir próxima/última ejecución. Usar una dependencia mantenida si las instaladas no resuelven el cron; no escribir un parser propio.
- [ ] **M6.2 Ejecutor de programaciones.** Integrarlo en el worker/proceso apropiado con reclamación atómica, una ejecución por vencimiento y política de recuperación tras reinicio. No añadir un sistema de colas nuevo si PostgreSQL cubre el volumen inicial.
- [ ] **M6.3 Catálogo de eventos.** Elegir nombres canónicos, versionar payloads y alinear selector, productores y documentación. Incluir los eventos ofrecidos; retirar nombres sin semántica definida, por ejemplo fin de conversación sin una regla de cierre.
- [ ] **M6.4 Entrega de webhooks.** Firmar con HMAC conforme al contrato, cifrar/proteger el secreto recuperable que requiera la firma, establecer timeout, reintentos persistidos, `eventId` y trazas por entrega. Proteger también destinos y redirecciones frente a SSRF.
- [ ] **M6.5 Notificaciones.** Conectar leads, fallos de ingesta y baja confianza a preferencias por tenant; implementar digest diario/semanal. Evitar duplicados, aplicar límites y mostrar estado de entrega sin registrar datos sensibles innecesarios.
- [ ] **M6.6 Diagnóstico.** Mostrar próxima ejecución, último resultado, próximos reintentos y prueba de configuración. Diferenciar «guardado» de «entregado» y «test recibido» de «evento real recibido».

**Aceptación:** pruebas con reloj controlado demuestran ejecución única, pausa, reanudación y recuperación de horarios; cron inválido y fuente ajena se rechazan. Un receptor que falla recibe el reintento y valida firma/eventId. Cada evento anunciado llega a un receptor de prueba. Alertas y digest llegan a un buzón de prueba según preferencias; desactivarlas evita el envío.

## 11. M7 — Candidato listo para producción

**Resultado:** poder vender y mantener el alcance definido, no solo realizar una demo.

- [ ] **M7.1 Proveedores externos.** Comprobar claves, cuotas, timeout y errores de cada proveedor LLM ofrecido. Verificar consumo por tenant/bot. Telegram y WhatsApp solo se anuncian estables tras pruebas reales de entrada/salida, firma/verificación y desconexión.
- [ ] **M7.2 Límites y coste.** Medir mensajes/tokens/ingestas/almacenamiento disponibles y completar lo que falte para límites mínimos por tenant. Aplicar límites en servidor, avisar al operador y definir comportamiento al agotarlos. Sin facturación automática en este hito.
- [ ] **M7.3 Operación.** Logs correlacionados, errores API/worker, jobs atascados, correo/webhooks fallidos, disco y disponibilidad. Notificar incidencias accionables; no generar avisos por cada estado normal.
- [ ] **M7.4 Copias y recuperación.** Verificar backup de DB, archivos y configuración protegida; restaurar en un entorno separado y medir pérdida máxima/tiempo de recuperación. Definir objetivos y procedimiento con esos datos.
- [ ] **M7.5 Entrega reversible.** CI ejecuta regresiones de API/UI, aislamiento, contratos y builds. Probar migración de una copia existente, smoke posterior al despliegue y rollback compatible. Validar la versión compilada que realmente se publica.
- [ ] **M7.6 Producto y soporte.** Alinear funcionalidades/precios/FAQ con lo implementado; documentar límites, privacidad/retención, tratamiento de datos y canal de soporte. Revisar requisitos legales con quien corresponda, sin dar por certificada la conformidad por tener una página pública.
- [ ] **M7.7 Repaso completo.** Repetir las 27 rutas y los 100 casos de auditoría, ampliados con nuevas regresiones. Revisar mensajes, pérdida de datos y errores silenciosos.

**Aceptación:** cero P1 conocidos abiertos dentro del alcance estable; ninguna capacidad estable ficticia. Restauración y rollback demostrados. El recorrido principal no depende de ejecutar SQL manual ni consultar logs para completar una tarea habitual.

**Gate G3:** candidato de lanzamiento apto para piloto externo. Cualquier integración sin validación queda fuera de la oferta estable, con estado explícito.

## 12. M8 — Piloto y lanzamiento

- [ ] **M8.1 Reclutar 2–3 organizaciones piloto** con contenido y necesidades distintas; no usar únicamente los bots internos.
- [ ] **M8.2 Onboarding observado.** Medir tiempo hasta primer bot útil, pasos con ayuda, errores y abandono. Registrar problemas reproducibles y priorizar bloqueo de tareas frente a retoques cosméticos.
- [ ] **M8.3 Diez días laborables.** Observar ingestas programadas, entregas, coste, respuestas RAG, conversaciones y uso del dashboard. Mantener un registro de incidencias y cambios de configuración relevantes.
- [ ] **M8.4 Validación de valor.** Confirmar que cada organización mantiene al menos un bot publicado y logra su objetivo acordado: soporte, captación o consulta de conocimiento. Registrar intención de pago o continuidad; no confundir ausencia de errores con validación comercial.
- [ ] **M8.5 Decisión.** Lanzar, prolongar piloto o reducir alcance según métricas y bloqueos. Dejar explícitos los defectos menores aceptados, su impacto y su fecha de revisión.

**Criterios de lanzamiento propuestos:**

- Cero incidentes de aislamiento o exposición de datos y cero P1 sin resolver.
- 100% de los recorridos críticos automatizados pasan en el candidato desplegado.
- Menos de 1% de respuestas HTTP 5xx en operaciones válidas del piloto, excluyendo sondeos negativos controlados. Si la muestra es pequeña, informar también recuentos absolutos y verificar cada caso.
- Al menos dos organizaciones terminan onboarding y usan un bot publicado sin intervención del desarrollador para tareas habituales.
- Cumplir el objetivo de primer bot útil y los criterios RAG acordados, con evidencias por organización.
- Entregas y trabajos finalizan o muestran fallo recuperable dentro del presupuesto de reintentos; ninguna pérdida silenciosa de leads.
- Coste observado compatible con la tarifa y límites propuestos; si aún no se puede medir, no declarar viabilidad económica.

**Gate G4:** producto viable para el alcance validado. Expansión comercial solo después de revisar operación, calidad y valor del piloto.

## 13. Trazabilidad completa de la auditoría

| Hallazgo | Corrección principal | Hito responsable |
|---|---|---|
| F01 | Aislamiento de handover/rating y escritura de viewers | M1 |
| F02 | Originales privados protegidos y migración de existentes | M1 |
| F03 | Crawler y fetch de URLs con protección SSRF | M1 |
| F04 | Redacción y permisos de secretos de fuentes | M1 |
| F05 | Pipes y tablas con datos reales | M2 |
| F06 | Autorización coherente de superadmin | M1 |
| F07 | Invitaciones completas | M5 |
| F08 | Persistencia de valoraciones | M4 |
| F09 | Agregación y visualización CSAT | M4 |
| F10 | Cola y operación de atención humana | M4 |
| F11 | Exportaciones de conversaciones/leads/analítica | M4 |
| F12 | Consumo real de API keys y scopes | M5 |
| F13 | Ejecutor de ingestas programadas | M6 |
| F14 | Alertas y digest enviados | M6 |
| F15 | Eventos y entregas reales de webhooks | M6 |
| F16 | Contrato de test-chat/runtime canónico | M4 |
| F17 | Contexto disponible en deep links y recargas | M2 |
| F18 | Fallo total/parcial de ingestas veraz | M3 |
| F19 | Paginación, totales y búsqueda completa | M3 |
| F20 | Cron válido y fuentes del tenant correcto | M6 |
| F21 | Selección de páginas aplicada al corpus | M3 |
| F22 | Idioma detectado/elegido persistido | M3 |
| F23 | Estados de error separados de vacíos | M2 |
| F24 | Salud de plataforma real o estado desconocido | M2 |
| F25 | Layout y navegación móvil utilizables | M2 |
| F26 | Nombres accesibles, teclado y foco | M2 |

M0 crea la cobertura inicial y M7 verifica el cierre integrado. Ningún hallazgo se considera corregido por aparecer asignado a un hito.

## 14. Mejoras posteriores al producto viable

Estas iniciativas no bloquean el MVP definido. Requieren demanda, uso medido y mantenimiento asumible.

| Prioridad posterior | Mejora | Condición de inicio |
|---|---|---|
| 1 | Facturación y suscripciones automáticas | Clientes que pagan y proceso manual con fricción demostrada |
| 1 | Telegram/WhatsApp estables si quedaron experimentales | Clientes piloto que necesitan el canal y prueba completa con proveedor |
| 2 | HubSpot nativo | Al menos dos clientes con necesidad concreta y mapeo de datos acordado |
| 2 | Nuevas fuentes como Google Drive/Zendesk | Corpus de clientes que no puede incorporarse con las fuentes estables |
| 2 | Analítica de conversión y evaluación RAG más profunda | Uso suficiente y preguntas de negocio que las métricas actuales no resuelven |
| 3 | SSO/SAML, auditoría avanzada y marca blanca completa | Contrato enterprise que justifique alcance y soporte |
| 3 | SDK, Zapier/Make, Slack/Teams | API y eventos estables, demanda y responsable de mantenimiento |
| Aplazar | Voz, constructor visual de flujos, marketplace y orquestación multiagente | Validación comercial independiente; no necesarios para reparar la plataforma |

El registro mínimo de actor y cambios sensibles de M1/M4/M7 sí forma parte de la operación inicial; la auditoría avanzada de esta tabla no lo sustituye.

## 15. Seguimiento y decisiones pendientes

Antes de ejecutar M0, el responsable puede adoptar este alcance propuesto o ajustar cuatro decisiones de producto: público objetivo, atención humana asíncrona frente a respuesta dentro del widget, fuentes/canales que se venderán como estables y modelo de cobro manual del piloto. Estas decisiones no bloquean iniciar las correcciones de seguridad y tablas.

Formato de cierre por tarea: **ID, estado, cambio, prueba ejecutada, evidencia, versión desplegada y riesgo pendiente**. Estados: pendiente, en curso, bloqueada por dependencia, en validación y completada. Una capacidad deshabilitada para el MVP se registra como aplazada, no como implementada.

Primer lote recomendado: M0.1–M0.3 y M1.1–M1.3. Después, M1.5–M1.7 y M2.1–M2.3. Evitar empezar nuevos conectores mientras esos bloqueos sigan abiertos.

## Regla de ejecución y entrega por milestone

Todas las pruebas de ingeniería de M0-M8 se realizarán en localhost, con servicios aislados, datos sintéticos y receptores locales de correo/webhooks. En CI, los servicios serán locales al runner. No se ejecutarán pruebas contra producción, staging ni sistemas de clientes; las verificaciones externas incompatibles con esta regla se registrarán como bloqueadas. La observación del piloto no autoriza pruebas sobre sistemas de clientes.

Cada milestone tendrá su propia rama codex/, commits acotados y al menos una PR con sus IDs de tareas, pruebas locales ejecutadas/resultados, revisión independiente, riesgos y rollback. Tras verificar localmente, se harán los commits, se publicará la rama y se creará/actualizará la PR; estas acciones quedan autorizadas por la instrucción del usuario. Antes de cerrar el hito se registrarán los SHA y la URL de la PR en este seguimiento y en el estado de ejecución. No se hará merge ni despliegue automático.
