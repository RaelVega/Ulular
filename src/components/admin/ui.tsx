"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Piezas compartidas del panel (mismo lenguaje en Hoy, Reservas, Eventos y
 * Ajustes). Monocromo según DESIGN.md: énfasis por inversión (bone/ink),
 * bordes y forma; el acento del tema solo para datos que piden atención.
 */

export function AdminPageHeader({
  eyebrow,
  title,
  actions,
}: {
  eyebrow: string;
  title: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
      <div className="min-w-0">
        <p className="font-label-caps text-ash">{eyebrow}</p>
        <h1 className="font-display-title text-4xl sm:text-5xl mt-2">{title}</h1>
      </div>
      {actions && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Acciones">
          {actions}
        </div>
      )}
    </header>
  );
}

export interface AdminStat {
  label: string;
  value: string;
  hint?: string;
  href?: string;
  /** Pide atención (p. ej. pendientes > 0). */
  strong?: boolean;
}

export function AdminStats({ items }: { items: AdminStat[] }) {
  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 border-t border-l border-tolex">
      {items.map((k) => {
        const body = (
          <>
            <dt className="font-mono-specs text-[10px] uppercase tracking-[0.14em] text-ash">{k.label}</dt>
            <dd className={`font-display-title text-3xl sm:text-4xl mt-1 ${k.strong ? "text-accent" : "text-bone"}`}>
              {k.value}
            </dd>
            {k.hint && <dd className="font-mono-specs text-[11px] text-ash mt-1 truncate">{k.hint}</dd>}
          </>
        );
        return (
          <div key={k.label} className="border-r border-b border-tolex min-w-0">
            {k.href ? (
              <Link href={k.href} className="block p-4 hover:bg-ink-2 transition-colors">
                {body}
              </Link>
            ) : (
              <div className="p-4">{body}</div>
            )}
          </div>
        );
      })}
    </dl>
  );
}

type Variant = "primary" | "secondary" | "quiet";

const VARIANT: Record<Variant, string> = {
  primary: "bg-bone text-ink border border-bone hover:opacity-90 font-semibold",
  secondary: "bg-ink-2 text-bone border border-tolex hover:border-bone",
  quiet: "bg-transparent text-ash border border-tolex hover:text-bone hover:border-bone",
};

export function adminButtonClass(variant: Variant = "secondary", extra = ""): string {
  return `inline-flex items-center justify-center gap-2 h-11 px-4 font-mono-specs text-[11px] sm:text-xs uppercase tracking-[0.08em] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT[variant]} ${extra}`.trim();
}

export function AdminButton({
  variant = "secondary",
  className = "",
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button type={type} className={adminButtonClass(variant, className)} {...rest} />;
}

export function AdminLinkButton({
  href,
  variant = "secondary",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={adminButtonClass(variant, className)}>
      {children}
    </Link>
  );
}

/** Aviso de error/estado: borde blanco 2px + "!" (DESIGN.md §2.1, sin rojo). */
export function AdminAlert({
  children,
  onClose,
  tone = "error",
}: {
  children: ReactNode;
  onClose?: () => void;
  tone?: "error" | "info";
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`p-3 bg-ink-2 font-mono-specs text-xs text-bone flex items-start justify-between gap-3 ${
        tone === "error" ? "border-2 border-white" : "border border-tolex border-l-2 border-l-bone"
      }`}
    >
      <span>
        {tone === "error" ? "! " : ""}
        {children}
      </span>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-ash hover:text-bone cursor-pointer"
          aria-label="Cerrar aviso"
        >
          ✕
        </button>
      )}
    </div>
  );
}

/** Contenedor de sección con título (formularios desplegables, listas). */
export function AdminPanel({
  eyebrow,
  title,
  children,
  aside,
  id,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  aside?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="border border-tolex bg-ink-2" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-tolex px-4 sm:px-5 py-3">
        <div>
          {eyebrow && (
            <p className="font-mono-specs text-[10px] uppercase tracking-[0.14em] text-ash">{eyebrow}</p>
          )}
          <h2 className="font-display-title text-2xl text-bone">{title}</h2>
        </div>
        {aside}
      </div>
      <div className="p-4 sm:p-5 space-y-5">{children}</div>
    </section>
  );
}

/** Clases de campos de formulario del panel. */
export const adminInputClass =
  "min-h-[44px] px-3 bg-ink border border-tolex text-bone font-mono-specs text-sm sm:text-xs focus:border-bone focus:outline-none";
export const adminLabelClass = "font-mono-specs text-[10px] uppercase tracking-[0.12em] text-ash";
