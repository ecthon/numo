"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { Search01Icon } from "@hugeicons/core-free-icons"

import { Input } from "@/components/ui/input"

/** Busca das listas (comandas, produtos, fiado): lupa + campo alto. */
export function CampoBusca({
  valor,
  onMudar,
  placeholder,
  ariaLabel,
}: {
  valor: string
  onMudar: (valor: string) => void
  placeholder: string
  ariaLabel: string
}) {
  return (
    <div className="relative">
      <HugeiconsIcon
        icon={Search01Icon}
        size={20}
        strokeWidth={1.8}
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        value={valor}
        onChange={(e) => onMudar(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-11 pl-10 text-base"
      />
    </div>
  )
}
