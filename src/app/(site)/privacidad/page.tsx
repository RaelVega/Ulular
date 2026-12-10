import type { Metadata } from "next";
import Link from "next/link";
import { WHATSAPP_DISPLAY, WHATSAPP_NUMBER } from "@/lib/constants";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Aviso de privacidad",
  description:
    "Cómo Ulular Sala de Ensayo usa y protege los datos que nos das al reservar un ensayo o escribirnos por WhatsApp.",
  alternates: { canonical: "/privacidad" },
};

/**
 * Aviso de privacidad integral (Ley Federal de Protección de Datos Personales
 * en Posesión de los Particulares). Plantilla: revisar con asesoría legal y
 * completar los datos del responsable en src/lib/legal.ts.
 */
export default function PrivacidadPage() {
  const responsible = LEGAL.responsibleName
    ? `${LEGAL.responsibleName}, con nombre comercial ${LEGAL.tradeName}`
    : LEGAL.tradeName;
  const contact = LEGAL.privacyEmail ? (
    <>
      el correo <a href={`mailto:${LEGAL.privacyEmail}`}>{LEGAL.privacyEmail}</a>
    </>
  ) : (
    <>
      WhatsApp al{" "}
      <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer">
        {WHATSAPP_DISPLAY}
      </a>
    </>
  );

  return (
    <article className="mx-auto w-full max-w-3xl px-5 sm:px-8 pt-[calc(6.5rem+env(safe-area-inset-top))] pb-24">
      <p className="font-mono-specs text-xs uppercase tracking-[0.16em] text-ash">
        Última actualización: {LEGAL.updatedAt}
      </p>
      <h1 className="mt-3 font-display-title text-[clamp(2.5rem,8vw,4.5rem)] leading-[0.95] text-bone">
        aviso de <span className="text-accent">privacidad.</span>
      </h1>

      <div className="ulular-legal mt-10 space-y-8 text-bone leading-relaxed">
        <section>
          <h2>1. Quién es responsable de tus datos</h2>
          <p>
            {responsible}, con domicilio en {LEGAL.address}, es responsable del uso y protección de
            tus datos personales, conforme a la Ley Federal de Protección de Datos Personales en
            Posesión de los Particulares.
          </p>
        </section>

        <section>
          <h2>2. Qué datos usamos</h2>
          <p>Cuando reservas un ensayo o nos escribes, usamos:</p>
          <ul>
            <li>Nombre de tu banda o proyecto y nombre de la persona de contacto.</li>
            <li>Número de WhatsApp.</li>
            <li>Día, hora y duración de tu reserva, notas que nos dejes y estado del pago.</li>
            <li>
              Datos técnicos de tu conexión (dirección IP y una verificación anti-robots), solo
              para evitar abusos del sistema de reservas.
            </li>
          </ul>
          <p>No pedimos datos sensibles ni datos bancarios: el pago se hace en la sala.</p>
        </section>

        <section>
          <h2>3. Para qué los usamos</h2>
          <p>Finalidades necesarias para darte el servicio:</p>
          <ul>
            <li>Apartar, confirmar, cambiar o cancelar tu horario de ensayo.</li>
            <li>Contactarte por WhatsApp sobre tu reserva.</li>
            <li>Llevar el control de pagos, asistencia y la agenda de la sala.</li>
            <li>Proteger el sitio contra reservas falsas o abusivas.</li>
          </ul>
          <p>
            No usamos tus datos para publicidad ni los vendemos. Si te unes por tu cuenta a nuestro
            canal de difusión de WhatsApp, esa suscripción la controlas tú desde WhatsApp.
          </p>
        </section>

        <section>
          <h2>4. Con quién los compartimos</h2>
          <p>
            No compartimos tus datos con terceros para sus propios fines. Para operar el sitio
            usamos proveedores que los tratan solo por nuestra cuenta: alojamiento y base de datos
            (Supabase y Vercel), calendario de reservas (Google Calendar), verificación anti-robots
            (Cloudflare Turnstile), mensajería (WhatsApp) y reporte de errores técnicos del sitio
            (Sentry, que no recibe tu nombre, teléfono ni correo). Cuando llega una reserva, el equipo
            de la sala recibe un aviso cifrado con el nombre de la banda, el día y el horario, a
            través del servicio de notificaciones de su navegador (Apple, Google o Mozilla). Algunos de estos servicios guardan
            información fuera de México. Solo entregaríamos datos a una autoridad cuando la ley lo
            exija.
          </p>
        </section>

        <section>
          <h2>5. Cuánto tiempo los guardamos</h2>
          <p>
            Conservamos los datos de cada reserva mientras sean necesarios para la operación y el
            control de la sala, y como máximo 24 meses después del ensayo; después los borramos o
            los dejamos anónimos.
          </p>
        </section>

        <section>
          <h2>6. Tus derechos (ARCO) y cómo ejercerlos</h2>
          <p>
            Puedes pedirnos acceder a tus datos, rectificarlos si están mal, cancelarlos u oponerte
            a su uso, así como revocar tu consentimiento o limitar su uso. Escríbenos por {contact}{" "}
            indicando tu nombre, el código de tu reserva (si lo tienes) y lo que solicitas. Te
            responderemos en un máximo de 20 días hábiles.
          </p>
          <p>
            Si consideras que no atendimos tu solicitud, puedes acudir a la autoridad en materia de
            protección de datos personales.
          </p>
        </section>

        <section>
          <h2>7. Datos guardados en tu navegador</h2>
          <p>
            El sitio guarda en tu navegador solo preferencias de visualización (modo claro u
            oscuro, color de acento y modo para daltonismo). No usamos cookies de publicidad ni de
            rastreo. La verificación anti-robots de Cloudflare puede usar datos técnicos de tu
            navegador para distinguir personas de programas automáticos.
          </p>
        </section>

        <section>
          <h2>8. Cambios a este aviso</h2>
          <p>
            Si cambiamos este aviso, publicaremos la versión nueva en esta misma página con su
            fecha de actualización.
          </p>
        </section>
      </div>

      <p className="mt-12 font-mono-specs text-xs text-ash">
        <Link href="/reservar" className="underline underline-offset-4 hover:text-bone">
          ← Volver a reservar
        </Link>
      </p>
    </article>
  );
}
