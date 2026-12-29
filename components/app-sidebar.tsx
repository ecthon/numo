"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cash01Icon,
  Coins01Icon,
  PackageIcon,
  ReceiptTextIcon,
  Settings01Icon,
} from "@hugeicons/core-free-icons"

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

const navegacao = [
  { titulo: "Comandas", icone: ReceiptTextIcon, href: "/" },
  { titulo: "Caixa", icone: Cash01Icon, href: "/caixa" },
  { titulo: "Fiado", icone: Coins01Icon, href: "/fiado" },
  { titulo: "Produtos", icone: PackageIcon, href: "/produtos" },
] as const

export function AppSidebar() {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-4 py-4">
        <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
          <span className="text-lg font-semibold tracking-tight">
            Numo<span className="text-lime-500">.</span>
          </span>
          <span className="text-xs text-sidebar-foreground/60">Cantina</span>
        </div>
        <span className="hidden text-lg font-semibold group-data-[collapsible=icon]:block">
          N<span className="text-lime-500">.</span>
        </span>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navegacao.map((item) => {
                const ativo =
                  item.href === "/"
                    ? pathname === "/" || pathname.startsWith("/comandas/")
                    : pathname.startsWith(item.href)
                return (
                  <SidebarMenuItem key={item.titulo}>
                    <SidebarMenuButton
                      isActive={ativo}
                      tooltip={item.titulo}
                      className="h-11 text-[15px] data-active:bg-lime-200 data-active:text-neutral-900 data-active:hover:bg-lime-200 [&_svg]:size-5"
                      render={
                        <Link
                          href={item.href}
                          onClick={() => setOpenMobile(false)}
                        />
                      }
                    >
                      <HugeiconsIcon icon={item.icone} strokeWidth={1.8} />
                      <span>{item.titulo}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              isActive={pathname.startsWith("/configuracoes")}
              tooltip="Configurações"
              className="h-11 text-[15px] data-active:bg-lime-200 data-active:text-neutral-900 data-active:hover:bg-lime-200 [&_svg]:size-5"
              render={
                <Link
                  href="/configuracoes"
                  onClick={() => setOpenMobile(false)}
                />
              }
            >
              <HugeiconsIcon icon={Settings01Icon} strokeWidth={1.8} />
              <span>Configurações</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  )
}
