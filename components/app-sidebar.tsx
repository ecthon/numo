"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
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
  useSidebar,
} from "@/components/ui/sidebar"

const navegacao = [
  { titulo: "Comandas", icone: ReceiptTextIcon, href: "/" },
  { titulo: "Caixa", icone: Cash01Icon, href: "/caixa" },
  { titulo: "Fiado", icone: Coins01Icon, href: null },
  { titulo: "Produtos", icone: PackageIcon, href: "/produtos" },
] as const

export function AppSidebar() {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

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
              {navegacao.map((item) => {
                const ativo =
                  item.href !== null &&
                  (item.href === "/"
                    ? pathname === "/" || pathname.startsWith("/comandas/")
                    : pathname.startsWith(item.href))
                return (
                  <SidebarMenuItem key={item.titulo}>
                    <SidebarMenuButton
                      isActive={ativo}
                      disabled={item.href === null}
                      tooltip={item.titulo}
                      className="h-11 text-[15px] [&_svg]:size-5"
                      render={
                        item.href ? (
                          <Link
                            href={item.href}
                            onClick={() => setOpenMobile(false)}
                          />
                        ) : undefined
                      }
                    >
                      <HugeiconsIcon icon={item.icone} strokeWidth={1.8} />
                      <span>{item.titulo}</span>
                    </SidebarMenuButton>
                    {item.href === null && (
                      <SidebarMenuBadge className="text-sidebar-foreground/50">
                        em breve
                      </SidebarMenuBadge>
                    )}
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  )
}
