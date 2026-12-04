import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";

export const metadata: Metadata = {
  title: "Mentions légales · Théo Hamel",
  description: "Mentions légales et politique de confidentialité du portfolio de Théo Hamel",
};

// Les passages entre crochets sont à compléter avec les informations de Théo
// avant la mise en ligne de cette page.
const CONTACT = "hamelthe@icloud.com";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="uppercase tracking-widest text-xs text-white/50">{title}</h2>
      <div className="mt-4 space-y-3 text-sm leading-relaxed text-white/75">{children}</div>
    </section>
  );
}

export default function MentionsLegales() {
  return (
    <>
      <Header />
      <main className="flex-1 px-6 py-16">
        <div className="mx-auto max-w-2xl">
          <h1 className="font-serif text-3xl md:text-4xl">Mentions légales</h1>

          <Section title="Éditeur du site">
            <p>
              Carré Croix, [forme juridique : SAS ?] au capital de [montant] €
              <br />
              RCS Caen 939 863 882
              <br />
              Siège : 28 rue de l&apos;Église, Cesny-Bois-Halbout, 14220 Cesny-les-Sources
              <br />
              Contact :{" "}
              <a href={`mailto:${CONTACT}`} className="underline underline-offset-4 hover:opacity-70">
                {CONTACT}
              </a>
            </p>
            <p>Directeur de la publication : Théo Hamel, directeur général.</p>
          </Section>

          <Section title="Hébergement">
            <p>
              Site hébergé par Vercel Inc., [adresse à confirmer], États-Unis.
              <br />
              Base de données et fichiers hébergés par Convex, Inc., [adresse à confirmer], [pays et région de
              stockage à confirmer].
            </p>
          </Section>

          <Section title="Propriété intellectuelle">
            <p>
              Les photos et vidéos présentées sur ce site sont la propriété de Théo Hamel, de Carré Croix ou de leurs clients. Toute
              reproduction ou réutilisation sans autorisation écrite est interdite.
            </p>
          </Section>

          <Section title="Données personnelles">
            <p>
              Ce site ne collecte aucune donnée sur ses visiteurs : pas de formulaire, pas de compte, pas de mesure
              d&apos;audience ni de cookie publicitaire.
            </p>
            <p>
              Les seules données personnelles publiées sont les images des personnes photographiées et les noms des
              personnes créditées sur un shoot, avec leur accord. Elles restent en ligne tant que le shoot est publié.
            </p>
            <p>
              Vous apparaissez sur une photo ou dans des crédits et souhaitez qu&apos;ils soient modifiés ou retirés ?
              Écrivez à{" "}
              <a href={`mailto:${CONTACT}`} className="underline underline-offset-4 hover:opacity-70">
                {CONTACT}
              </a>{" "}
              : la demande sera traitée rapidement. Vous pouvez aussi adresser une réclamation à la CNIL (cnil.fr).
            </p>
            <p>
              Les hébergeurs pouvant être situés hors de l&apos;Union européenne, certaines données peuvent y être
              stockées, dans le cadre de leurs garanties contractuelles.
            </p>
          </Section>

          <p className="mt-16 text-xs text-white/40">
            <Link href="/" className="hover:text-white">
              Retour au portfolio
            </Link>
          </p>
        </div>
      </main>
    </>
  );
}
