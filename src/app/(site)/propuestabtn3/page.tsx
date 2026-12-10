import type { Metadata } from "next";
import HomePage from "../page";
import { BtnProposalActivate } from "@/components/site/BtnProposal";

// TEMPORAL: propuesta de botones 3 (propuesta de diseño). Ver BtnProposal.tsx.
export const metadata: Metadata = {
  title: "Propuesta de botones 3",
  robots: { index: false, follow: false },
};

export default function PropuestaBotones3() {
  return (
    <>
      <BtnProposalActivate n={3} />
      <HomePage />
    </>
  );
}
