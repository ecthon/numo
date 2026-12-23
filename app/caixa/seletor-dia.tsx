"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { formatarDiaExtenso } from "@/lib/formatacao"

interface SeletorDiaProps {
  dia: Date | null
  deslocamento: number
  onDiaAnterior: () => void
  onProximoDia: () => void
  onVoltarParaHoje: () => void
}

export function SeletorDia({
  dia,
  deslocamento,
  onDiaAnterior,
  onProximoDia,
  onVoltarParaHoje,
}: SeletorDiaProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="secondary"
        onClick={onDiaAnterior}
        className="size-11 [&_svg]:size-5"
        aria-label="Dia anterior"
      >
        <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.8} />
      </Button>
      <p className="min-w-0 flex-1 text-center text-[15px] font-medium sm:text-left">
        {dia ? formatarDiaExtenso(dia) : " "}
        {deslocamento === 0 && (
          <span className="text-muted-foreground"> · hoje</span>
        )}
      </p>
      {deslocamento !== 0 && (
        <Button
          variant="secondary"
          onClick={onVoltarParaHoje}
          className="h-11 px-4 text-[15px]"
        >
          Voltar pra hoje
        </Button>
      )}
      <Button
        variant="secondary"
        onClick={onProximoDia}
        disabled={deslocamento === 0}
        className="size-11 [&_svg]:size-5"
        aria-label="Próximo dia"
      >
        <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={1.8} />
      </Button>
    </div>
  )
}
