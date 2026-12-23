import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Numo",
  description: "Comandas, caixa e produtos da cantina",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <TooltipProvider>
          <SidebarProvider>
            {/* Sidebar e header leem a URL (usePathname): o Suspense deixa
                o shell prerenderizar nas rotas dinâmicas, ex. /comandas/[id]. */}
            <Suspense
              fallback={
                <div
                  aria-hidden
                  className="hidden w-64 shrink-0 bg-sidebar md:block"
                />
              }
            >
              <AppSidebar />
            </Suspense>
            <SidebarInset>
              <Suspense
                fallback={<div aria-hidden className="h-14 shrink-0 border-b" />}
              >
                <AppHeader />
              </Suspense>
              <main className="flex flex-1 flex-col p-4 sm:p-6">{children}</main>
            </SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
