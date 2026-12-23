"use client"

import { usePathname } from "next/navigation"

import { Separator } from "@/components/ui/separator"
import { SidebarTrigger } from "@/components/ui/sidebar"

const TITULOS: Record<string, string> = {
  "/": "Comandas",
  "/comandas": "Comandas",
  "/caixa": "Caixa",
  "/fiado": "Fiado",
  "/produtos": "Produtos",
  "/configuracoes": "Configurações",
}

export function AppHeader() {
  const pathname = usePathname()
  const titulo =
    TITULOS[pathname] ??
    Object.entries(TITULOS).find(
      ([rota]) => rota !== "/" && pathname.startsWith(rota)
    )?.[1] ??
    "Numo"

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <SidebarTrigger
        className="-ml-1 size-11 [&_svg]:size-5"
        aria-label="Abrir ou fechar o menu"
      />
      <Separator orientation="vertical" className="mr-1 h-5" />
      <h1 className="text-base font-medium">{titulo}</h1>
    </header>
  )
}
