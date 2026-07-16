import type React from "react"
import { Suspense } from "react"
import type { Metadata, Viewport } from "next"
import { Geist } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import { ThemeProvider } from "@/components/theme-provider"
import { OrganizationsProvider } from "@/hooks/use-organizations"
import { CubeSightUIProvider } from "@/hooks/use-cubesight-ui"
import { AuthProvider } from "@/contexts/auth-context"
import { AuthGuard } from "@/components/auth/auth-guard"
import { ClientSubscriptionGate } from "@/components/auth/client-subscription-gate"
import { ReduxProvider } from "@/components/providers/redux-provider"
import { NotificationsSocketProvider } from "@/components/notifications-socket-provider"
import { CacheWarmup } from "@/components/cache-warmup"
import { RouteTitleManager } from "@/components/route-title-manager"
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import { Toaster as RadixToaster } from "@/components/ui/toaster"
import { BackendUnavailableOverlay } from "@/components/backend-unavailable-overlay"
import "./globals.css"
import "./cubeintel/components/threat-landscape/threat-landscape-dashboard.css"

const geist = Geist({
  subsets: ["latin"],
  display: "swap",
  preload: true,
  variable: "--font-geist",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
}

export const metadata: Metadata = {
  title: "CyberCube - Home Page",
  description: "Comprehensive security dashboard for managing your external attack surface",
  generator: "v0.app",
  icons: {
    icon: [
      {
        url: "/cybercube-logo-console.svg",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/cybercube-logo-console.svg",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/cybercube-logo-console.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/cybercube-logo-console.svg",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geist.variable} font-sans antialiased`} suppressHydrationWarning>
        <div id="cybercube-app-root">
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
            themes={["dark", "cyber-light", "cyber-cube"]}
            disableTransitionOnChange
          >
            <ReduxProvider>
              <AuthProvider>
                <AuthGuard>
                  <ClientSubscriptionGate>
                  <NotificationsSocketProvider />
                  <OrganizationsProvider>
                    <CubeSightUIProvider>
                      <CacheWarmup>
                        <Suspense fallback={null}>
                          {children}
                        </Suspense>
                        <Analytics />
                      </CacheWarmup>
                    </CubeSightUIProvider>
                  </OrganizationsProvider>
                  {/* After page subtree so title updates run after Next metadata; avoids home title flash between modules */}
                  <RouteTitleManager />
                  </ClientSubscriptionGate>
                </AuthGuard>
              </AuthProvider>
            </ReduxProvider>
          </ThemeProvider>
        </div>
        <BackendUnavailableOverlay />
        <SonnerToaster />
        <RadixToaster />
      </body>
    </html>
  )
}
