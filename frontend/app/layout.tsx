import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MeshMat — Football Intelligence Graph",
  description: "Connect player struggle reports into team tactical patterns",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen bg-slate-950 text-slate-50">
        {children}
      </body>
    </html>
  );
}
