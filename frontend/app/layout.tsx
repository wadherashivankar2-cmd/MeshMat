import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { AppStoreProvider } from "@/lib/app-store";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "https://meshmat.vercel.app"),
  title: "MeshMat — Tactical Intelligence & Match Simulator",
  description: "Connected football tactical intelligence and ML match simulation powered by Relate graph and Cypher",
  manifest: "/manifest.json",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MeshMat",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://meshmat.vercel.app",
    siteName: "MeshMat",
    title: "MeshMat — Tactical Intelligence & Match Simulator",
    description: "Connected football tactical intelligence and ML match simulation powered by Relate graph and Cypher",
    images: [
      {
        url: "/favicon.svg",
        width: 1200,
        height: 630,
        alt: "MeshMat Tactical Graph Engine",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "MeshMat — Tactical Intelligence & Match Simulator",
    description: "Connected football tactical intelligence and ML match simulation powered by Relate graph and Cypher",
    images: ["/favicon.svg"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#060d18",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var v2Raw = localStorage.getItem('meshmat:v2:store');
                var v2 = v2Raw ? JSON.parse(v2Raw) : null;
                var theme = (v2 && v2.theme) || localStorage.getItem('meshmat_theme') || 'dark';
                document.documentElement.setAttribute('data-theme', theme);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="antialiased min-h-screen bg-background text-foreground flex flex-col overflow-x-hidden">
        <AppStoreProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
        </AppStoreProvider>
      </body>
    </html>
  );
}
