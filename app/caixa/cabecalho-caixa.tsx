"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { Add01Icon, BanknoteIcon } from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"

interface CabecalhoCaixaProps {
  onMovimentarEspecie: () => void
  onNovaSaida: () => void
}

export function CabecalhoCaixa({
  onMovimentarEspecie,
  onNovaSaida,
}: CabecalhoCaixaProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Caixa</h2>
        <p className="text-sm text-muted-foreground">
          O que entrou e saiu no dia, por forma de pagamento.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={onMovimentarEspecie}
          className="h-11 px-4 text-[15px] [&_svg]:size-5"
        >
          <HugeiconsIcon icon={BanknoteIcon} strokeWidth={1.8} />
          Movimentar espécie
        </Button>
        <Button
          onClick={onNovaSaida}
          className="h-11 px-4 text-[15px] [&_svg]:size-5"
        >
          <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
          Nova saída
        </Button>
      </div>
    </div>
  )
}
