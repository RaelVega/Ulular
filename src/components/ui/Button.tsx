"use client";

import Link from "next/link";
import {
  useRef,
  type ButtonHTMLAttributes,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

/**
 * Sistema de botones del sitio (ver DESIGN.md §6):
 * - primary: la acción más importante de la pantalla (uno visible a la vez).
 * - secondary: acciones de apoyo (cotizar, ver más, abrir en YouTube…).
 */
export type ButtonVariant = "primary" | "secondary";

interface BaseProps {
  variant?: ButtonVariant;
  withLed?: boolean;
  /** Ícono opcional antes del texto (p. ej. el de WhatsApp). */
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLink = BaseProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
    external?: boolean;
  };

export type ButtonProps = ButtonAsButton | ButtonAsLink;

function spawnSonarRipple(el: HTMLElement, clientX: number, clientY: number) {
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return;
  }
  const rect = el.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;

  for (let k = 0; k < 2; k++) {
    const span = document.createElement("span");
    span.className =
      k === 1 ? "ulular-ripple ulular-ripple-delayed" : "ulular-ripple";
    span.style.left = `${x}px`;
    span.style.top = `${y}px`;
    el.appendChild(span);
    window.setTimeout(() => span.remove(), 900);
  }
}

/**
 * Botón de Ulular:
 * - primary: bloque de acento con borde y sombra dura desplazada (3D), texto grande y flecha.
 * - secondary: contorno de acento con fondo tenue, letra mono; se rellena de acento en hover
 *   (sin flecha; suele llevar el ícono del destino: WhatsApp, YouTube…).
 * La flecha del principal indica el destino: → dentro del sitio, ↗ fuera (WhatsApp, YouTube, Maps).
 */
export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    withLed = false,
    icon,
    children,
    className = "",
    ...rest
  } = props;

  const ref = useRef<HTMLElement | null>(null);

  const isExternal =
    "href" in rest &&
    typeof rest.href === "string" &&
    ((rest as ButtonAsLink).external || /^https?:/.test(rest.href));

  const baseClasses =
    variant === "primary"
      ? // En celular: menos relleno y espaciado, y el texto puede bajar de línea
        // si aun así no cabe (antes se cortaba: «ARTAR HORARIO», «otiza por WhatsApp»).
        "group relative overflow-hidden inline-flex items-center justify-center gap-3 whitespace-nowrap max-sm:whitespace-normal max-sm:text-center max-sm:leading-snug max-sm:py-2.5 min-h-[54px] px-7 max-sm:px-5 font-display font-black text-[0.82rem] tracking-[0.15em] max-sm:tracking-[0.1em] uppercase transition-all duration-200 cursor-pointer select-none active:scale-[0.98] ulular-btn-buzz"
      : "group relative overflow-hidden inline-flex items-center justify-center gap-2.5 min-h-[48px] px-4 py-3 font-mono-specs text-xs tracking-[0.12em] uppercase transition-colors duration-200 cursor-pointer select-none active:scale-[0.98]";

  const variantClasses =
    variant === "primary"
      ? // Bloque de acento con borde y sombra dura desplazada (sin difuminar).
        "bg-accent-fill text-accent-contrast border-2 border-bone shadow-[5px_5px_0_0_var(--color-bone)] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[7px_7px_0_0_var(--color-bone)] active:translate-x-[5px] active:translate-y-[5px] active:shadow-none"
      : "border border-accent bg-accent-soft text-bone hover:bg-accent-fill hover:text-accent-contrast";

  const arrow = isExternal ? "↗" : "→";

  const content = (
    <>
      {withLed && (
        <span className="relative inline-flex items-center justify-center w-3.5 h-3.5 shrink-0">
          <span
            aria-hidden="true"
            style={{ borderRadius: "9999px" }}
            className="absolute inset-0 rounded-full bg-current animate-ping opacity-60"
          />
          <span
            aria-hidden="true"
            style={{ borderRadius: "9999px" }}
            className="relative w-2.5 h-2.5 rounded-full bg-current transition-transform duration-200 group-hover:scale-125"
          />
        </span>
      )}
      {icon && (
        <span aria-hidden="true" className="relative z-10 inline-flex shrink-0">
          {icon}
        </span>
      )}
      <span className="relative z-10">{children}</span>
      {variant === "primary" && (
        <span
          aria-hidden="true"
          className={`ulular-btn__arrow relative z-10 font-mono-specs text-sm leading-none transition-transform duration-200 ${
            isExternal
              ? "group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              : "group-hover:translate-x-1"
          }`}
        >
          {arrow}
        </span>
      )}
    </>
  );

  if ("href" in rest && typeof rest.href === "string") {
    const { href, external, onClick, ...anchorRest } = rest;
    const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
      if (ref.current) {
        spawnSonarRipple(ref.current, e.clientX, e.clientY);
      }
      onClick?.(e);
    };

    if (external || href.startsWith("http") || href.startsWith("https://wa.me")) {
      return (
        <a
          ref={(node) => {
            ref.current = node;
          }}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleClick}
          className={`ulular-btn ulular-btn--${variant} ${baseClasses} ${variantClasses} ${className}`.trim()}
          {...anchorRest}
        >
          {content}
        </a>
      );
    }

    return (
      <Link
        ref={(node) => {
          ref.current = node;
        }}
        href={href}
        onClick={handleClick}
        className={`ulular-btn ulular-btn--${variant} ${baseClasses} ${variantClasses} ${className}`.trim()}
        {...anchorRest}
      >
        {content}
      </Link>
    );
  }

  const { onClick, type = "button", ...buttonRest } = rest as ButtonAsButton;

  return (
    <button
      ref={(node) => {
        ref.current = node;
      }}
      type={type}
      onClick={(e) => {
        if (ref.current) {
          spawnSonarRipple(ref.current, e.clientX, e.clientY);
        }
        onClick?.(e);
      }}
      className={`ulular-btn ulular-btn--${variant} ${baseClasses} ${variantClasses} ${className}`.trim()}
      {...buttonRest}
    >
      {content}
    </button>
  );
}
