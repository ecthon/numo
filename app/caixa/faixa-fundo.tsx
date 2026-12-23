"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { BanknoteIcon } from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import type { FundoCaixa } from "@/lib/fundos-caixa"
import { formatarPreco } from "@/lib/formatacao"

interface FaixaFundoProps {
  fundoAtual: FundoCaixa | null
  deslocamento: number
  onAbrirFundo: () => void
}

export function FaixaFundo({
  fundoAtual,
  deslocamento,
  onAbrirFundo,
}: FaixaFundoProps) {
  return (
    <section
      aria-label="Fundo de troco inicial do dia"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-muted/50 px-4 py-3"
    >
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <HugeiconsIcon icon={BanknoteIcon} size={18} strokeWidth={1.8} />
        Fundo de troco inicial
      </span>
      {fundoAtual ? (
        <span className="text-[15px] font-semibold tabular-nums">
          {formatarPreco(fundoAtual.valorCentavos)}
        </span>
      ) : (
        <span className="text-sm text-muted-foreground">
          Não lançado neste dia
          {deslocamento === 0 &&
            " — conte o dinheiro da gaveta e lance como valor inicial"}
        </span>
      )}
      <Button
        variant="secondary"
        onClick={onAbrirFundo}
        className="ml-auto h-11 px-4 text-[15px]"
      >
        {fundoAtual ? "Corrigir fundo" : "Lançar fundo"}
      </Button>
    </section>
  )
}
