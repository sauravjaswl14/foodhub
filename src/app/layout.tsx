import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import { getTenant, hexToRgbTriplet, onBrandTriplet, toPublicTenant } from "@/lib/tenant";
import { getCurrentUser } from "@/lib/auth/session";
import { Providers } from "@/components/providers";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTenant();
  return {
    title: { default: `${t.name} — food delivery`, template: `%s · ${t.name}` },
    description: t.tagline ?? "Order food from local restaurants and track it live.",
  };
}

export const viewport: Viewport = { themeColor: "#F3F5E6", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenantRow = await getTenant();
  const user = await getCurrentUser();
  const tenant = toPublicTenant(tenantRow);

  return (
    <html lang="en" style={{ ["--brand" as string]: hexToRgbTriplet(tenant.brandColor), ["--on-brand" as string]: onBrandTriplet(tenant.brandColor) }}>
      <body>
        <Providers tenant={tenant} user={user}>
          <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[200] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-paper">
            Skip to content
          </a>
          <Navbar />
          <main id="main">{children}</main>
          <Footer tenant={tenant} />
        </Providers>
      </body>
    </html>
  );
}
