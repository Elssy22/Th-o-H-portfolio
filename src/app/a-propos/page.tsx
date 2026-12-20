import type { Metadata } from "next";
import Header from "@/components/Header";
import AboutContent from "@/components/AboutContent";

export const metadata: Metadata = {
  title: "À propos · Théo Hamel",
  description: "Théo Hamel, photographe et vidéaste : parcours, univers et collaborations",
};

export default function APropos() {
  return (
    <>
      <Header />
      <AboutContent />
    </>
  );
}
