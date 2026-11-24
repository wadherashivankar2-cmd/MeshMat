import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";
import { AppStoreProvider } from "@/lib/app-store";
import { TopNav } from "@/components/top-nav";

export const metadata: Metadata = {
  title: "MeshMat — Tactical Intelligence & Match Simulator",
  description: "Connected football tactical intelligence and ML match simulation powered by Relate graph and Cypher",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    shortcut: "/favicon.svg",
    apple: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#0B0D10",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              try {
                var theme = localStorage.getItem('meshmat_theme') || 'dark';
                document.documentElement.setAttribute('data-theme', theme);
              } catch (e) {}
            `,
          }}
        />
      </head>
      <body className="antialiased min-h-screen bg-background text-foreground flex flex-col overflow-x-hidden">
        <AppStoreProvider>
          <AuthProvider>
            <TopNav />
            <div className="flex-1 w-full overflow-x-hidden">{children}</div>
          </AuthProvider>
        </AppStoreProvider>
      </body>
    </html>
  );
}
