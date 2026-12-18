"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function InstagramIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="2" y="2" width="20" height="20" rx="5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
      <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9h4v12H3V9zm7 0h3.6v1.64h.05c.5-.95 1.73-1.95 3.56-1.95 3.81 0 4.51 2.5 4.51 5.76V21h-4v-5.5c0-1.31-.02-3-1.83-3-1.83 0-2.11 1.43-2.11 2.9V21h-4V9z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="2.5" y="4.5" width="19" height="15" rx="2" />
      <path d="M3 6l9 7 9-7" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 10.5 12 3l8.5 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1V9.5" />
    </svg>
  );
}

function AboutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5" />
    </svg>
  );
}

export default function Header() {
  const pathname = usePathname();
  const onHome = pathname === "/";
  const aboutActive = pathname === "/a-propos";

  return (
    <header className="header-fade-in sticky top-0 z-50 flex items-center justify-between px-5 py-4 border-b border-[#3a0d12] bg-black/90 backdrop-blur">
      <div className="flex items-center gap-4">
        {/* Sur l'accueil : remonte en haut ; ailleurs : ramène à l'accueil */}
        {onHome ? (
          <button
            aria-label="Retour en haut"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex items-center justify-center w-6 text-white hover:opacity-70 transition-opacity"
          >
            <HomeIcon />
          </button>
        ) : (
          <Link
            href="/"
            aria-label="Accueil"
            className="flex items-center justify-center w-6 text-white hover:opacity-70 transition-opacity"
          >
            <HomeIcon />
          </Link>
        )}
        <Link
          href="/a-propos"
          aria-label="À propos"
          aria-current={aboutActive ? "page" : undefined}
          className="flex items-center gap-2 text-white transition-opacity hover:opacity-70"
        >
          <span className="md:hidden">
            <AboutIcon />
          </span>
          <span
            className={`hidden md:inline text-[11px] uppercase tracking-[0.25em] border-b pb-0.5 ${
              aboutActive ? "border-white" : "border-transparent"
            }`}
          >
            À propos
          </span>
        </Link>
      </div>
      <Link href="/" className="text-sm tracking-[0.3em] uppercase font-serif absolute left-1/2 -translate-x-1/2">
        Théo Hamel
      </Link>
      <div className="flex items-center gap-4 text-white">
        <a
          href="https://instagram.com/_hamelthe_"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram"
          className="hover:opacity-70 transition-opacity"
        >
          <InstagramIcon />
        </a>
        <a
          href="https://www.linkedin.com/in/hamelthe"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="LinkedIn"
          className="hover:opacity-70 transition-opacity"
        >
          <LinkedInIcon />
        </a>
        <Link href="/contact" aria-label="Contact" className="hover:opacity-70 transition-opacity">
          <MailIcon />
        </Link>
      </div>
    </header>
  );
}
