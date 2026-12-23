"use client"

import type * as React from "react"
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react"

import { cn } from "@/lib/utils"

/**
 * Estado vazio das telas: círculo com ícone, título, texto e uma
 * ação opcional (botão/link passado como filho). As variações de
 * respiro/largura de cada tela entram pelo `className` (ex.:
 * `flex-1`, `py-10`, `mx-auto w-full max-w-3xl`); `tituloComo`
 * preserva o nível do título onde a tela é a página inteira (h2).
 */
export function EstadoVazio({
  icone,
  titulo,
  texto,
  tituloComo: Titulo = "h3",
  className,
  children,
}: {
  icone: IconSvgElement
  titulo: string
  texto: React.ReactNode
  tituloComo?: "h2" | "h3"
  className?: string
  children?: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center",
        className
      )}
    >
      <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
        <HugeiconsIcon icon={icone} size={28} strokeWidth={1.6} />
      </div>
      <div className="flex flex-col gap-1">
        <Titulo className="text-lg font-medium">{titulo}</Titulo>
        <p className="max-w-sm text-sm text-muted-foreground">{texto}</p>
      </div>
      {children}
    </div>
  )
}
