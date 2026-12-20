import type { Metadata } from "next";
import { Bebas_Neue, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ConvexClientProvider from "@/components/ConvexClientProvider";
import { SITE_URL } from "@/lib/site";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Police des titres et des textes en majuscules du site (voir globals.css)
const bebas = Bebas_Neue({
  variable: "--font-bebas",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  // Base des adresses absolues (aperçus de lien, référencement)
  metadataBase: new URL(SITE_URL),
  title: "Théo Hamel",
  description: "Portfolio photo & vidéo de Théo Hamel",
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "Théo Hamel",
    description: "Portfolio photo & vidéo de Théo Hamel",
    type: "website",
    url: "/",
    siteName: "Théo Hamel",
    locale: "fr_FR",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} ${bebas.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-black text-white">
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
