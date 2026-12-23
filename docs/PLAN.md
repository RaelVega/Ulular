# Plan de Implementación y Arquitectura — Ulular Sala de Ensayo

Sitio público (marketing + SEO local) y web app de administración para reservas de **una sala de ensayo** en Querétaro (Cerro del Tigre #50, Col. Las Américas). Incluye sincronización **bidireccional** con Google Calendar, avisos **solo por WhatsApp y por la propia página** (sin emails), un mini-anuncio de **Ulular Napule Pizza** y una dirección visual que sale del logo.

---

## Decisiones confirmadas

| Tema | Decisión |
|---|---|
| WhatsApp de la sala | **442 406 7325** → `https://wa.me/524424067325` |
| Canal de difusión | [Grupo de WhatsApp](https://chat.whatsapp.com/LUIiBmdEUHS29vQSUsjmR5) → botón "Únete al canal" en el home, en el footer y en la pantalla de reserva recibida |
| Cancelación | 24h de anticipación |
| Color | Base monocroma (negro, hueso, grises) + **un acento** elegible (morado por defecto en oscuro, rojo en claro). Decidido el 2026-12-23, ver `DESIGN.md §2.1` |
| SEO | **Fase SEO pospuesta** hasta tener acceso al GBP. Solo entra lo básico que viene con Next.js (títulos, `lang="es-MX"`, sitemap), sin trabajo dedicado |
| Galería de coberturas | **Descartada** (2026-12-23): Instagram cumple esa función. Si se retoma, manual desde el panel y con Supabase Storage |

### Horarios
| Día | Horario | Reserva online |
|---|---|---|
| Martes–Viernes | 5:00–11:00 p.m. | ✅ bloques de 1h (último inicio 10 p.m.) |
| Sábado | 11:00 a.m.–11:00 p.m. | ✅ |
| Domingo | 11:00 a.m.–8:00 p.m. | ✅ |
| **Lunes** | **Solo con reserva anticipada** | ❌ no hay slots directos → botón de WhatsApp |

- En el sitio, en lugar de "Cerrado" dirá: *"Lunes: solo con reserva anticipada"*.
- Debajo de la tabla de horarios y en el selector de reserva: *"¿Necesitas un horario especial? Escríbenos por WhatsApp"*, con un mensaje prellenado ("Hola, quiero preguntar por un horario especial: [día/hora]").
- Si eligen un lunes en el calendario de reserva, aparece ese mismo mensaje en lugar de las horas.
- El admin puede crear reservas manuales en lunes o fuera de horario desde el panel.

---

## Reglas de negocio (confirmadas)

| Regla | Valor |
|---|---|
| Sala | 1 |
| Precio | **$150 MXN / hora** (editable por developer/superadmin) |
| Duración | mínimo 1h, bloques de 1h |
| Pago | en sitio o transferencia, **antes de entrar al ensayo**. No hay pago en línea |
| Horas no usadas | se cobran igual; se muestra al reservar como aviso que hay que aceptar |
| Cancelación | mínimo **24h** antes; si cancelan con menos tiempo, en el panel queda marcado "cancelación tardía" |
| Horarios | Mar–Vie 5–11 p.m. · Sáb 11 a.m.–11 p.m. · Dom 11 a.m.–8 p.m. · Lun solo con reserva anticipada (vía WhatsApp) |
| Estado inicial | `pending` → el admin confirma. El horario queda apartado 24h; si nadie confirma, se libera solo |

---

## Notificaciones sin email

```mermaid
sequenceDiagram
  participant B as Banda
  participant Web as Página
  participant Adm as Admin (PWA)
  B->>Web: Reserva (nombre/banda + WhatsApp)
  Web-->>B: Pantalla "Recibida" + link único /reserva/[código]
  Web-->>B: Botón "Enviar a Ulular por WhatsApp" (mensaje prellenado con fecha/hora/código)
  Web-->>Adm: Notificación push "Nueva reserva: Banda X, sáb 18:00"
  Adm->>Web: Confirmar
  Web-->>Adm: Abre WhatsApp con mensaje prellenado a la banda ("Confirmado ✅ ... recuerda pagar antes de entrar")
  B->>Web: Consulta /reserva/[código]: estado, total, cancelar
```

- **Página de estado `/reserva/[código]`:** la banda ve si está pendiente o confirmada, el total, las reglas y un botón para cancelar (según la política). También puede descargar el evento a su calendario (`.ics`). Funciona sin cuenta.
- **WhatsApp por links `wa.me`:** gratis y sin aprobaciones. El panel genera los mensajes; el admin solo presiona enviar.
- **Push del panel (Web Push en la PWA):** gratis y llega al celular del admin y del staff. En iPhone funciona si instalan la PWA en la pantalla de inicio (iOS 16.4+).

---

## Stack

| Capa | Elección |
|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** |
| Estilos | **Tailwind CSS v4** + tokens propios en `docs/design/DESIGN.md` |
| BD + Auth | **Supabase** (Postgres, RLS, **Google Sign-In** para admin y staff) |
| Calendar | **Google Calendar API vía Service Account** |
| Anti-spam | Cloudflare Turnstile + rate limit por IP y por teléfono |
| Push | Web Push (VAPID) + Service Worker de la PWA |
| Hosting | Vercel (+ cron jobs) |
| Validación | Zod |
| Tests | Vitest + Playwright |

### Google Calendar con Gmail personal: ¿por qué Service Account?
Con OAuth y una app de Google sin verificar, los refresh tokens **caducan cada 7 días** y la conexión se cae en silencio. Para quitarlo habría que pasar el proceso de verificación de Google.
**Solución:** se crea una Service Account en Google Cloud (gratis) y el dueño **comparte su calendario** con el correo de la cuenta con permiso *"Hacer cambios en eventos"*. Es un paso único y no caduca.
- Web → Calendar: crea, actualiza o borra eventos (`[PENDIENTE] Banda X` → `✅ Banda X`).
- Calendar → Web: `freeBusy` al calcular disponibilidad, para que lo que el dueño bloquee en Calendar desaparezca de la web. Además, webhook `events.watch` (renovado por cron) para detectar eventos de reservas que se borraron o movieron.

---

## Arquitectura

```mermaid
flowchart LR
  U["Banda (móvil/desktop)"] --> W["Next.js en Vercel"]
  A["Admin/Staff PWA (login Google)"] --> W
  W <--> S[("Supabase Postgres + RLS")]
  W -->|"Service Account: eventos"| G["Google Calendar del dueño"]
  G -->|"webhook cambios"| W
  W -->|"freeBusy"| G
  W -->|"Web Push"| A
  W -.->|"links wa.me"| WA["WhatsApp"]
```

---

## Modelo de datos

Definido en las migraciones SQL:
- `supabase/migrations/0001_init.sql` (esquema + RLS + EXCLUDE)
- `supabase/migrations/0002_staff_roles.sql` (roles `developer | superadmin | admin` + helpers RLS `is_staff()` y `is_superadmin()`)
- `supabase/migrations/0003_supabase_live.sql` (staff por correo, expiración de pending)
- `supabase/migrations/0004_api_grants.sql` (permisos de tabla para la Data API)
- `supabase/migrations/0005_realtime_busy_slots.sql` (espejo público `busy_slots` + Realtime)

La constraint `EXCLUDE USING gist (tstzrange(starts_at, ends_at) with &&) WHERE (status IN ('pending','confirmed'))` hace **imposible la doble reserva** a nivel de base de datos.

---

## Dirección de diseño (desde el logo)

Logo original en `public/brand/ulular-original.png` y SVG en `public/brand/ulular-mark.svg`.

**Concepto: *"Dentro de la bocina"***. El sitio se siente como mirar dentro del cono de un amplificador: oscuro, hipnótico, vibrante. Rock por actitud, sin caer en clichés.

| Archivo | Contenido |
|---|---|
| `docs/design/DESIGN.md` | Concepto, tokens, reglas de uso del motivo de anillos, componentes clave, anti-patrones |
| `docs/brand/VOICE.md` | Tono en español mexicano, ejemplos de microcopy |
| `docs/design/moodboard/` | Referencias visuales |
| `AGENTS.md` | Reglas operativas para agentes de IA en este repo |

---

## Fases

| Fase | Entregable | Estado |
|---|---|---|
| 0. Marca | Logo SVG, `DESIGN.md`, `VOICE.md`, `AGENTS.md` | ✅ Completada |
| 1. Base | Scaffold Next.js + Tailwind + Supabase, tokens, componentes base, motivo de anillos | ✅ Completada |
| 2. Sitio público | Home, Sala, Servicios, Contacto, pizzería, WhatsApp, Reseñas | ✅ Completada (reseñas con placeholders) |
| 3. Reservas | Disponibilidad, formulario, página de estado, expiración de pendientes | ✅ Completada (modo local) |
| 4. Panel admin | Login Google, roles (`developer`/`superadmin`/`admin`), agenda, acciones + WhatsApp, ajustes | ✅ Completada (modo local) |
| 5. Google Calendar | Service Account, eventos, `freeBusy`, webhook | 🟡 Código listo, falta Service Account |
| 6. Galería coberturas | Galería manual desde panel admin | ❌ Descartada (2026-12-23), ver `STATUS.md` |
| 7. Producción | Supabase real, Google OAuth, dominio, Vercel, variables de entorno | ⏳ Pendiente |
| ⏸ SEO | JSON-LD, landing `/sala-de-ensayo-queretaro`, Search Console, GBP | ⏸ Pospuesta hasta acceso al GBP |

---

## Plan de Verificación

### Automated Tests
- `npm run lint && npm run typecheck && npm test && npm run build`
- **Vitest:** cálculo de disponibilidad, cálculo de total y cancelación, roles de staff, WhatsApp, Google Calendar, eventos, reseñas.
- **Playwright** (viewport móvil y desktop): reserva completa, flujo admin, permisos por rol.

### Manual Verification
- Reservar desde el celular, confirmar en `/admin` y comprobar el evento en Google Calendar y el mensaje de WhatsApp.
- Bloquear un horario directo en Google Calendar y comprobar que desaparece de la web.
- Instalar el panel como PWA en Android e iPhone.
