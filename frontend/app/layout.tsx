import type { Metadata, Viewport } from "next";
import dynamic from "next/dynamic";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { AppStoreProvider } from "@/lib/app-store";
import { AppShell } from "@/components/app-shell";

const HyperspaceTunnel = dynamic(
  () => import("@/components/fx/hyperspace-tunnel").then((m) => m.HyperspaceTunnel)
);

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
                var raw = localStorage.getItem('meshmat:v2:store');
                var v2 = null;
                if (raw) {
                  try {
                    v2 = JSON.parse(raw);
                    if (!v2 || typeof v2 !== 'object' || Array.isArray(v2)) {
                      localStorage.removeItem('meshmat:v2:store');
                      window.__MESHMAT_STORAGE_NOTICE__ = 'Corrupted local data was detected and reset to defaults.';
                      v2 = null;
                    } else if ((typeof v2.schemaVersion === 'number' && v2.schemaVersion < 2) || (typeof v2.version === 'number' && v2.version < 2 && v2.schemaVersion === undefined)) {
                      v2.schemaVersion = 2;
                      v2.version = 2;
                      v2.simulate = Object.assign({}, v2.simulate || {}, { opponentStrength: (v2.simulate && v2.simulate.opponentStrength) || 'strong' });
                      localStorage.setItem('meshmat:v2:store', JSON.stringify(v2));
                      window.__MESHMAT_STORAGE_NOTICE__ = 'Saved data was updated from an older schema.';
                    }
                  } catch (err) {
                    localStorage.removeItem('meshmat:v2:store');
                    window.__MESHMAT_STORAGE_NOTICE__ = 'Corrupted local data was detected and reset to defaults.';
                  }
                }
                var theme = (v2 && v2.theme) || localStorage.getItem('meshmat_theme') || 'dark';
                document.documentElement.setAttribute('data-theme', theme);
                var langRaw = (v2 && v2.language ? String(v2.language) : '').trim().toLowerCase();
                var isRtl = /^(ar|arabic|العربية|ur|urdu|اردو|he|hebrew|עברית|fa|persian|فارسی|ku|kurdish|ps|pashto|sd|sindhi)/.test(langRaw);
                if (isRtl) {
                  document.documentElement.setAttribute('dir', 'rtl');
                }
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body
        style={{
          fontFamily:
            'var(--font-inter, Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Nirmala UI", "Noto Sans", "Noto Sans Arabic", "Noto Nastaliq Urdu", "Leelawadee UI", Tahoma, Arial, sans-serif)',
        }}
        className="antialiased min-h-screen bg-background text-foreground flex flex-col overflow-x-hidden"
      >
        <AppStoreProvider>
          <AuthProvider>
            <AppShell>{children}</AppShell>
            <HyperspaceTunnel />
          </AuthProvider>
        </AppStoreProvider>
      </body>
    </html>
  );
}
