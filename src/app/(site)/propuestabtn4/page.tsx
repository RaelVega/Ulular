import type { Metadata } from "next";
import HomePage from "../page";
import { BtnProposalActivate } from "@/components/site/BtnProposal";

// TEMPORAL: propuesta de botones 4 (consola). Ver BtnProposal.tsx.
export const metadata: Metadata = {
  title: "Propuesta de botones 4",
  robots: { index: false, follow: false },
};

export default function PropuestaBotones4() {
  return (
    <>
      <BtnProposalActivate n={4} />
      <HomePage />
    </>
  );
}
