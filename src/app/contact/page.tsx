import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import ContactForm from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact · Théo Hamel",
  description: "Contacter Théo Hamel, photographe et vidéaste",
};

const EMAIL = "hamelthe@icloud.com";

export default function Contact() {
  return (
    <>
      <Header />
      <main className="flex-1 px-6 py-16 md:py-24">
        <div className="mx-auto flex max-w-xl flex-col items-center">
          <p className="uppercase tracking-widest text-sm text-white/50">Contact</p>
          <h1 className="mt-4 mb-14 text-center font-serif text-3xl md:text-4xl">Parlons de votre projet</h1>
          <ContactForm email={EMAIL} />
          <p className="mt-16 text-center text-sm text-white/50">
            Ou directement par mail :{" "}
            <a href={`mailto:${EMAIL}`} className="text-white hover:opacity-70 transition-opacity">
              {EMAIL}
            </a>
          </p>
          <p className="mt-10 text-[11px] uppercase tracking-widest text-white/35">
            <Link href="/mentions-legales" className="hover:text-white transition-colors">
              Mentions légales
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
