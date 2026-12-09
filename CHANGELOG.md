# Changelog — Ulular Sala de Ensayo

Registro de cambios y actualizaciones relevantes del proyecto.

---

## [Unreleased]
- **Botones del header en 3D:** tema, acento y menú llevan la misma sombra dura desplazada que el botón principal, pero en gris (`.ulular-btn-3d`), sin cambiar sus colores; se levantan al pasar el mouse y se hunden al presionarlos.
- **Botón principal sin animación:** se quitaron los anillos (hero, header y barra del celular); queda el bloque de acento con sombra dura. En tema oscuro el texto y la flecha van en blanco sobre morado, azul y rojo (oscuro sobre ámbar, verde y monocromo); en claro no cambia. Hero sin «Querétaro, Centro». La banda infinita suma «transporte de equipo de audio».
- **Cartelera con eventos reales de ejemplo:** 10 eventos pasados tomados de los flyers de Ulular (Acoustic Live Sessions de Jr. Willy, Fher Rodríguez, Dojua y Los Susodichos; DJ Set de J.i; Jess Hernz y Las Flores; El Culto al Borrego Vol. 2; Econocturno; Segundo Aniversario; Angel Yael) + las mismas 10 fechas en 2027 como próximos de ejemplo (`src/lib/sample-events.ts`, cargados también en Supabase). Próximos se ordenan del más cercano al más lejano. Se borran con `supabase/seed/borrar_ejemplos.sql`. Flyers en `public/eventos/<evento>.jpg` (optimizados a 1200 px, ~150–400 KB); Jr. Willy y Fher Rodríguez con la reseña de la segunda imagen de su carrusel.
- **Acento por tema:** al entrar, el sitio arranca en oscuro + morado; al pasar a claro el acento cambia a rojo. Si la persona elige otro color, se respeta. En el sitio público la elección dura la visita (sessionStorage); el panel la recuerda. Nombres de color cortos: Morado, Rojo, Azul, Ámbar, Verde, Monocromo.
- **Botones legibles en modo claro:** el texto sobre el acento usa el nuevo token `accent-contrast` (oscuro en tema oscuro, blanco en claro) en lugar de `text-white`, que en claro se volvía negro. Botón principal sin halo ni brillo: se eligió la propuesta 5 (bloque de acento con borde y sombra dura desplazada). Los anillos animados son rectángulos blancos tenues que salen del borde del botón y se desvanecen; en el header y la barra del celular crecen poco a los lados para no tocar los botones vecinos; son continuos (dos ondas desfasadas que nacen y mueren transparentes) y van en el botón del hero, el del header (escritorio) y la barra flotante del celular; los demás botones llevan el estilo sin animación. Sin anillos con «reducir movimiento». También se quitó el halo del botón del recorrido 360°. Se quitó la flecha duplicada en «Elegir hora de inicio» y «Continuar a tus datos».
- **Ajustes de contenido (8 dic):** título de la pestaña «Ulular · Sala de Ensayo» (sin «en Querétaro | $150/h»). En «la sala», el orden ahora es recorrido 360° → «equipamiento.» → resumen + $150 MXN / hora → lineamientos. La vista previa del catálogo muestra 5 equipos + una celda «todo el catálogo.» con las 5 categorías y sus cantidades y el botón «ver catálogo completo». «Reseñas reales de músicos…». Menú: «nuestra pizzería». Se quitó «multicámara / audio por canal» (no tenía respaldo); live sessions ahora dice que la sesión se entrega editada o en 360° interactivo. En transporte el número es texto (ya no un segundo link al mismo WhatsApp) y se quitaron los íconos sueltos de Facebook junto a los botones de cotizar.
- **Páginas propias por servicio:** nuevas `/backline` (hero con collage de equipos, «todo para tu escenario.» con íconos, catálogo completo con filtros y cierre para cotizar) y `/live-sessions` (hero con la vista 360°, formatos multicámara / 360° / foto, las 4 sesiones y cierre). `/eventos` suma anillos de fondo y el bloque de Napule Pizza + canal. Cada página tiene su título y descripción para buscadores y para compartir.
- **Inicio con vistas previas (mismo orden):** backline muestra 6 equipos (uno o dos por categoría) + «ver los 21 equipos del catálogo»; live sessions 2 videos + «ver todas las sesiones»; cartelera 3 eventos + «ver cartelera completa». Menú y footer apuntan a las páginas nuevas.
- **Títulos de una palabra sin acento:** «equipamiento.», «horarios.» y «reseñas.» van en el color de texto del tema (blanco en oscuro, negro en claro). Regla anotada en los anti-patrones de `DESIGN.md`.
- **Página de transporte rediseñada:** sin numeraciones, antetítulos ni textos chicos (se quitaron la placa de specs y los pies de foto). Secciones: pregunta del flyer + foto, «qué transportamos.», bloque de caja cerrada (Querétaro y alrededores · local y foráneo · cotizaciones por mensaje), «ideal para…», promesas y cierre «tu equipo merece un traslado cuidadoso.». Se conserva todo el texto del flyer.
- **Hero:** se quitó la línea «$150 la hora · aparta tu horario en línea».
- **WhatsApp de la sala en todo el sitio:** `442 406 7325` sustituye al número de pruebas (constantes, `.env.local`); si algún navegador tenía guardado el de pruebas, se corrige solo.
- **Menos antetítulos:** se quitaron los antetítulos de las secciones (sala, servicios, backline, live sessions, 360°, horarios, cartelera, canal, reseñas, ubicación, transporte y reservar). Títulos nuevos: «equipamiento.», «horarios.», «reseñas.», «redes y contacto.». El hero dice «Querétaro, Centro» con un pin de ubicación.
- **Sin «mínimo 1 h»:** se quitó de hero, sala, servicios, reservar y metadatos; el hero ahora dice «$150 la hora · aparta tu horario en línea».
- **Redes:** los nombres largos ya no se cortan por abajo ni con «…» (tarjetas en 3 columnas y texto que puede bajar de línea).
- **Transporte:** «Ver servicio» → «Más información»; las fotos se muestran a su tamaño real (3 columnas, foto principal máx. 520 px) para que no se pixeleen. Reseñas: sin «productores» ni la nota de orden automático.
- **Color por banda (solo panel):** cada banda tiene un color pastel propio y estable en el calendario, la lista de reservas y los pendientes; las bandas nuevas toman un color libre sin cambiar el de las existentes. El estado se sigue leyendo por forma. Excepción documentada en `DESIGN.md §2.1`.
- **"Completada" más distinguible:** ahora es gris con una barra gruesa del color de la banda (antes era un tinte parecido a "por confirmar"); la leyenda separa "no llegó" de "bloqueo". Datos de ejemplo con un caso de cada estado (`UL-EJ0021` = no llegó).
- **Panel con un solo estilo:** Hoy, Reservas, Eventos y Ajustes usan las mismas piezas (`src/components/admin/ui.tsx`: encabezado, indicadores, botones, avisos y paneles). Se quitaron verde/rojo/azul fijos: estados por forma (✓ relleno, ◷ punteado, × tachado, rayado) e íconos de marca en gris.
- **Bloqueos más fáciles:** tocar un hueco del calendario ofrece "Reserva manual aquí" o "Bloquear este horario" con día y hora ya puestos; el formulario confirma qué quedó bloqueado. Atajos `?bloquear=1&fecha=AAAA-MM-DD&hora=H`.
- **Minicalendario semanal en vivo:**
  - `/reservar` (paso 1): cuadrícula de 7 días × horas con libre / ocupado / no disponible / cerrado, sin nombres de bandas. Tocar un cuadro libre elige día y hora y pasa al paso 2. Navegación por semanas hasta `maxDaysAhead`.
  - Panel: componente `AgendaBoard` con un bloque por banda (✓ confirmada, ◷ por confirmar con borde punteado, bloqueos rayados), línea de la hora actual, resumen de la semana y detalle con acciones (confirmar y avisar por WhatsApp, marcar pagado, cancelar, quitar bloqueo). En celular muestra un día a la vez.
  - Tiempo real con Supabase Realtime (`src/lib/data/live.ts`): el sitio escucha `busy_slots` y el panel `bookings`/`blackout_dates`; respaldo por consulta cada 30 s y al volver a la pestaña. Indicador "En vivo".
  - Migración `supabase/migrations/0005_realtime_busy_slots.sql`: tabla espejo `busy_slots` (solo horarios, ids con hash) mantenida por triggers, lectura pública y publicación `supabase_realtime`.
  - `/api/bookings/availability` y `/api/calendar/freebusy` aceptan `days` (1–14).
  - Lógica en `src/lib/agenda-grid.ts` con 12 tests.
- **Panel rediseñado:** la consola ahora es "Hoy": indicadores útiles (por confirmar, ensayos de hoy y el siguiente, por cobrar en 24 h, eventos), acciones rápidas, pendientes (máx. 3) y la agenda semanal. Reservas tiene vista Calendario / Lista y atajos por URL (`?q=`, `?filtro=pending`, `?nueva=1`, `?bloquear=1`). Navegación: Hoy · Reservas · Eventos · Ajustes y equipo · Ver sitio.
- **Roles en español:** Desarrollador, Administrador y Staff (antes "OWNER + STAFF" y nombres técnicos), con descripción de permisos al dar de alta.
- **Datos de ejemplo:** 20 reservas `UL-EJ####` (nota interna `[EJEMPLO]`) y un bloqueo para el 7–19 dic 2026 en Supabase; se borran con `supabase/seed/borrar_ejemplos.sql`.
- **Supabase (agenda única para todos los dispositivos):** con `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` el sitio deja el `localStorage` y usa la BD; sin ellas sigue en modo demo.
  - API pública `/api/bookings` (crear), `/api/bookings/availability` (horarios ocupados sin datos personales), `/api/bookings/[code]` (estado) y `/api/bookings/[code]/cancel`. El servidor recalcula horario, precio y código; el `EXCLUDE` de la BD resuelve carreras (409). Límite de 3 reservas por confirmar por WhatsApp.
  - Cancelar desde la página de estado pide los **últimos 4 dígitos del WhatsApp**; los códigos nuevos tienen 6 caracteres (`UL-XXXXXX`) generados con `crypto`.
  - Panel admin con **Google OAuth real** (`/auth/callback`) y allowlist por correo en la tabla `staff_members`; el PIN y el selector de cuentas quedan solo en modo demo. Reservas, bloqueos, ajustes, staff y eventos se leen/escriben con RLS.
  - `/api/calendar/sync` con Supabase exige sesión de staff y recibe solo `bookingId`; las `pending` vencidas se expiran en la BD (`expire_stale_pending_bookings()`) y se quita su evento del calendario.
  - Migración `supabase/migrations/0003_supabase_live.sql` (staff por correo verificado, roles, RLS de staff/ajustes, expiración). Validada con PGlite: 38 comprobaciones de RLS/roles/EXCLUDE.
  - Migración `supabase/migrations/0004_api_grants.sql`: GRANTs explícitos para `anon`, `authenticated` y `service_role` (los proyectos nuevos de Supabase ya no los dan por defecto). Probado contra el proyecto real: crear, traslape (409), consultar y cancelar con últimos 4 dígitos.
- **Nuevo servicio · Transporte de equipo de audio:** página `/transporte` (fotos B/N de la camioneta en `public/transporte/`, lista de lo que movemos, cotización por WhatsApp), tarjeta en Servicios del home y links en menú y footer.
- **`npm run dev` sin `--turbopack`:** con Next 15.5 Turbopack daba 500 al cargar `next/font/google`.
- **Tests:** `booking-service.test.ts` (14) y `supabase-backend.test.ts` (5) — 52 tests en total.
- **Fix · lint:** `npm run lint` fallaba con ~10k problemas porque ESLint analizaba `.next/`; ahora se ignoran los artefactos generados.
- **Fix · reservas que cruzan medianoche:** `buildQueretaroIso` generaba un ISO inválido para horas > 24 (p. ej. reserva manual 22:00 + 6 h → `T28:00`), y la reserva se guardaba con fechas `NaN` saltándose la validación de traslape. `createNewBooking` ahora rechaza horarios inválidos.
- **Fix · ajustes ignorados:** `/reservar` mostraba siempre $150 aunque la reserva se guardaba con el precio de Ajustes; `pendingTtlHours` y `cancelNoticeHours` no se aplicaban.
- **Fix · mensaje de WhatsApp tras reservar:** usaba el día seleccionado en pantalla en lugar del de la reserva creada.
- **Fix · seguridad `/api/calendar/*`:** validación Zod, JSON inválido → 400, se ignora `calendarId` del cliente y se verifica que el evento pertenezca a la reserva antes de editarlo o borrarlo; si se borró en Google Calendar, se recrea.
- **Fix · migraciones:** se eliminó `0001_ulular_schema.sql` (duplicado sin RLS que chocaba con `0001_init.sql`); `0002` redefine `is_owner()` (antes fallaba con el enum nuevo y bloqueaba la edición de ajustes); `bookings.source` con `check`.
- **Tests:** suite de regresión `src/lib/__tests__/bugfixes-regression.test.ts` (31 tests en total).
- **Documentación en repo:** Se movieron y centralizaron el plan de arquitectura ([`docs/PLAN.md`](docs/PLAN.md)), el estado del proyecto ([`docs/STATUS.md`](docs/STATUS.md)) y este historial de cambios (`CHANGELOG.md`) dentro del repositorio.
- **Decisión confirmada:** La galería de coberturas será manual desde el panel admin.

---

## [`646f07c`] — Roles de usuario, Google Auth y entorno de pruebas
- Sistema de roles de staff actualizado a `developer`, `superadmin` y `admin` (migración `supabase/migrations/0002_staff_roles.sql` y permisos en `src/lib/bookings-store.ts`).
- Botón de **Iniciar sesión con Google** en `/admin` (OAuth con Supabase cuando esté configurado, selector local en modo demo).
- Banner de **Solo Lectura** y bloqueo de edición en `/admin/ajustes` para rol `admin`.
- Configuración de pruebas para `raelvega33@gmail.com` (Google Calendar) y `524425628121` (WhatsApp).
- Suite de tests unitarios para roles (`src/lib/__tests__/staff-roles.test.ts`).

---

## [`b4a5113`] — Botones flotantes, Room 360 HD, Reseñas y Favicons
- Botones flotantes móviles 100% flotantes sin barra negra de fondo y detección de scroll con `#hero-cta-anchor`.
- Reemplazo de iframe 360° por imagen HD (`public/brand/sala-360-hd.jpg`) + enlace directo a YouTube.
- Sección de reseñas de Google Maps (`src/components/site/GoogleReviewsSection.tsx`, `src/lib/reviews-store.ts`, `/api/reviews/google`).
- Favicons adaptables (`favicon-dark-lines.png` y `favicon-light-lines.png`) según `prefers-color-scheme`.

---

## [`c04ff5a`] — Tema, CTA, Catálogo Backline limpio y Auth Gate
- Sincronización en tiempo real de `ThemeToggle` entre header y footer.
- Rediseño del componente `Button` con halo luminoso, LED pulsante y destello al hover.
- Limpieza del catálogo backline (`public/backline/clean/`).
- Auth gate para el panel `/admin`.

---

## [`14cfa99`] — Base del proyecto (Fases 0–5)
- Sitio público completo (`/` , `/reservar`, `/reserva/[code]`, `/eventos`), catálogo backline, sección Ulular Napule Pizza y sistema de anillos (`<Rings />`).
- Motor de reservas, cálculo de disponibilidad, integración con Google Calendar (modo simulado / Service Account) y links de WhatsApp (`wa.me`).
- Panel de administración `/admin` (reservas, eventos, ajustes).
- Esquema inicial de Supabase (`supabase/migrations/0001_ulular_schema.sql`).
