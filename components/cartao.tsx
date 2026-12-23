"use client"

import type * as React from "react"

import { cn } from "@/lib/utils"

/**
 * Cartão simples das telas: a superfície `rounded-xl bg-muted/50
 * px-4 py-4` que se repetia nos resumos. O layout interno (flex,
 * gap) entra pelo `className`; `como="section"` preserva o
 * elemento e o `aria-label` onde o cartão é uma seção nomeada.
 * Linhas de lista (py-3, hover, altura mínima) não usam este
 * cartão: elas variam demais para caber aqui sem mudar o visual.
 */
export function Cartao({
  como: Elemento = "div",
  ariaLabel,
  className,
  children,
}: {
  como?: "div" | "section"
  ariaLabel?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Elemento
      aria-label={ariaLabel}
      className={cn("rounded-xl bg-muted/50 px-4 py-4", className)}
    >
      {children}
    </Elemento>
  )
}
