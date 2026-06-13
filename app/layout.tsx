import type { Metadata } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "ShelterNav — Find Help Now",
  description: "A free, private resource finder for people experiencing homelessness. No account required.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${atkinson.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-[#f7fafc] font-[var(--font-atkinson),sans-serif]">
        {children}
      </body>
    </html>
  );
}
