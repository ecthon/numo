import { Suspense } from "react";
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

import { AppHeader } from "@/components/app-header";
import { ProvedorDados } from "@/components/provedor-dados";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

// Inter pela legibilidade na tela do caixa: nomes de clientes e preços
// lidos rápido, com números claros (tabular-nums nos valores).
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Numo",
  description: "Comandas, caixa e produtos da cantina",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} h-full antialiased`}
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
              <main className="flex flex-1 flex-col p-4 sm:p-6">
                <ProvedorDados>{children}</ProvedorDados>
              </main>
            </SidebarInset>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
