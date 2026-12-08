import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mazy — AI Voice Interview Coach for University Students",
  description:
    "Practice technical and internship interviews aloud with Mazy, an original AI voice interview coach featuring Prep, Mock, and Tough modes with instant rubric reports.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#070b14] text-slate-100 antialiased selection:bg-indigo-500/30 selection:text-indigo-100">
        {children}
      </body>
    </html>
  );
}
