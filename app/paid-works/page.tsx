import type { Metadata } from "next";
import PaidWorksPage from "@/app/paid-works/paid-works-page";

export const metadata: Metadata = {
  title: "Paid Works — VARAD.EXE",
  description: "Video editing and web development services, packages, and starting prices by Varad.",
};

export default function Page() {
  return <PaidWorksPage />;
}
