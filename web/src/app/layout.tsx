import type { Metadata, Viewport } from "next";
import { Geist, Instrument_Serif, Noto_Sans_Myanmar } from "next/font/google";
import "./globals.css";

// Self-hosted fonts: a variable sans for UI and a single-weight serif used
// for one accent word per headline. Mono uses the system stack (zero bytes).
const sans = Geist({
  variable: "--font-sans-src",
  subsets: ["latin"],
  display: "swap",
});

const display = Instrument_Serif({
  variable: "--font-display-src",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
});

// Myanmar script. Not preloaded, and its @font-face is limited to Myanmar
// code points, so English visitors never download it.
const myanmar = Noto_Sans_Myanmar({
  variable: "--font-myanmar-src",
  subsets: ["myanmar"],
  weight: ["400", "600"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: { default: "AP Hust: IELTS, SAT and HSK practice", template: "%s · AP Hust" },
  description:
    "Full-length mock exams and focused practice for IELTS, SAT and HSK, with instant band scores and feedback on every answer.",
};

export const viewport: Viewport = {
  themeColor: "#f5f2ea",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${myanmar.variable} h-full`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
