"use client";

import { useEffect } from "react";

/**
 * TEMPORAL: comparador de propuestas de botones.
 * - /propuestabtn1 · sistema actual (3D de acento + secundario de contorno).
 * - /propuestabtn2 · como estaban los botones antes de unificarlos (halo, LED, ghost).
 * - /propuestabtn3 · diseño: principal sólido hueso/tinta, alto contraste.
 * - /propuestabtn4 · consola: acento solo como indicador de canal (barras).
 * Entrar a una ruta activa esa propuesta para toda la sesión (se guarda en
 * sessionStorage), así se puede recorrer todo el sitio con ella. Los estilos
 * viven en globals.css bajo `[data-btn="N"]` y se enganchan a las clases
 * ulular-btn--primary/--secondary/--small, ulular-chip, ulular-btn-3d y
 * ulular-link-arrow. Al elegir una, se borra este archivo, las rutas y los estilos.
 */
const KEY = "ulular_btn_proposal";
const PROPOSALS = [1, 2, 3, 4] as const;
type Proposal = (typeof PROPOSALS)[number];

function apply(n: Proposal | null) {
  if (n) document.documentElement.setAttribute("data-btn", String(n));
  else document.documentElement.removeAttribute("data-btn");
}

function read(): Proposal | null {
  const v = Number(window.sessionStorage.getItem(KEY));
  return PROPOSALS.includes(v as Proposal) ? (v as Proposal) : null;
}

/** Se monta en /propuestabtnN: activa esa propuesta para la sesión. */
export function BtnProposalActivate({ n }: { n: Proposal }) {
  useEffect(() => {
    window.sessionStorage.setItem(KEY, String(n));
    apply(n);
  }, [n]);
  return null;
}

/** Se monta en el layout del sitio: reaplica la propuesta guardada al recargar. */
export function BtnProposalSync() {
  useEffect(() => {
    apply(read());
  }, []);
  return null;
}
