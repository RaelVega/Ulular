import type { Metadata } from "next";
import HomePage from "../page";
import { BtnProposalActivate } from "@/components/site/BtnProposal";

// TEMPORAL: propuesta de botones 1 (sistema actual). Ver BtnProposal.tsx.
export const metadata: Metadata = {
  title: "Propuesta de botones 1",
  robots: { index: false, follow: false },
};

export default function PropuestaBotones1() {
  return (
    <>
      <BtnProposalActivate n={1} />
      <HomePage />
    </>
  );
}
