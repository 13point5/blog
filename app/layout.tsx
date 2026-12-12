import type { Metadata } from "next";
import "@fontsource-variable/newsreader/standard.css";
import "@fontsource-variable/newsreader/wght-italic.css";
import "@fontsource-variable/geist";
import "@fontsource/opendyslexic/400.css";
import "@fontsource/opendyslexic/400-italic.css";
import "@fontsource/opendyslexic/700.css";
import "@fontsource/opendyslexic/700-italic.css";
import "./globals.css";
import "./site.css";
import { ThemeProvider } from "./providers/theme-provider";
import { Header } from "./components/header";
import { Footer } from "./components/footer";

export const metadata: Metadata = {
  title: {
    default: "Sriraam",
    template: "%s | Sriraam",
  },
  description:
    "Applied Researcher on the post-training team at Chakra Labs. Building RL environments for foundation labs.",
  metadataBase: new URL("https://www.sriraam.me"),
  icons: {
    icon: "/art/owl.png",
    shortcut: "/art/owl.png",
    apple: "/art/owl.png",
  },
  openGraph: {
    title: "Sriraam",
    description:
      "Applied Researcher on the post-training team at Chakra Labs. Building RL environments for foundation labs.",
    url: "https://www.sriraam.me",
    siteName: "Sriraam",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sriraam",
    description:
      "Applied Researcher on the post-training team at Chakra Labs. Building RL environments for foundation labs.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                const root = document.documentElement;
                root.classList.toggle("dark", localStorage.getItem("theme") === "dark");
                root.dataset.font = localStorage.getItem("fontFamily") || "serif";
              } catch {}
            `,
          }}
        />
      </head>
      <body className="antialiased">
        <ThemeProvider>
          <a className="skip-link" href="#main">Skip to content</a>
          <Header />
          <main id="main">{children}</main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
