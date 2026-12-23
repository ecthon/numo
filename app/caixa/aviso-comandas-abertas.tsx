"use client"

import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowRight01Icon, ReceiptTextIcon } from "@hugeicons/core-free-icons"

import type { ResumoCaixa } from "@/lib/caixa"
import { formatarPreco } from "@/lib/formatacao"

interface AvisoComandasAbertasProps {
  resumo: ResumoCaixa
}

export function AvisoComandasAbertas({ resumo }: AvisoComandasAbertasProps) {
  if (resumo.abertasQuantidade === 0) return null
  return (
      <Link
        href="/"
        className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-muted/50 px-4 py-3 transition-colors hover:bg-muted"
      >
        <HugeiconsIcon
          icon={ReceiptTextIcon}
          size={20}
          strokeWidth={1.8}
          className="shrink-0 text-muted-foreground"
        />
        <span className="text-sm">
          {resumo.abertasQuantidade}{" "}
          {resumo.abertasQuantidade === 1
            ? "comanda ainda aberta"
            : "comandas ainda abertas"}
          {" · "}
          {formatarPreco(resumo.abertasTotalCentavos)} em aberto
        </span>
        <span className="ml-auto flex items-center gap-1 text-sm font-medium">
          Ver comandas
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={16}
            strokeWidth={1.8}
          />
        </span>
      </Link>
  )
}
