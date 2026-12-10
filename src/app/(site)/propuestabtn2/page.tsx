import type { Metadata } from "next";
import HomePage from "../page";
import { BtnProposalActivate } from "@/components/site/BtnProposal";

// TEMPORAL: propuesta de botones 2 (como estaban antes). Ver BtnProposal.tsx.
export const metadata: Metadata = {
  title: "Propuesta de botones 2",
  robots: { index: false, follow: false },
};

export default function PropuestaBotones2() {
  return (
    <>
      <BtnProposalActivate n={2} />
      <HomePage />
    </>
  );
}
