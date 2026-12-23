import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cash01Icon,
  Coins01Icon,
  PackageIcon,
  ReceiptTextIcon,
} from "@hugeicons/core-free-icons"

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"

const navegacao = [
  { titulo: "Comandas", icone: ReceiptTextIcon, ativo: true },
  { titulo: "Caixa", icone: Cash01Icon, ativo: false },
  { titulo: "Fiado", icone: Coins01Icon, ativo: false },
  { titulo: "Produtos", icone: PackageIcon, ativo: false },
]

export function AppSidebar() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-4 py-4">
        <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
          <span className="text-lg font-semibold tracking-tight">Numo</span>
          <span className="text-xs text-sidebar-foreground/60">Cantina</span>
        </div>
        <span className="hidden text-lg font-semibold group-data-[collapsible=icon]:block">
          N
        </span>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navegacao.map((item) => (
                <SidebarMenuItem key={item.titulo}>
                  <SidebarMenuButton
                    isActive={item.ativo}
                    disabled={!item.ativo}
                    tooltip={item.titulo}
                    className="h-11 text-[15px] [&_svg]:size-5"
                    render={item.ativo ? <Link href="/" /> : undefined}
                  >
                    <HugeiconsIcon icon={item.icone} strokeWidth={1.8} />
                    <span>{item.titulo}</span>
                  </SidebarMenuButton>
                  {!item.ativo && (
                    <SidebarMenuBadge className="text-sidebar-foreground/50">
                      em breve
                    </SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
