"use client"

import { HugeiconsIcon } from "@hugeicons/react"

import { ICONES_FORMA } from "@/components/formas-pagamento"
import type { ResumoCaixa } from "@/lib/caixa"
import { formatarPreco } from "@/lib/formatacao"
import { FORMAS_PAGAMENTO, ROTULOS_PAGAMENTO } from "@/lib/pagamentos"

interface QuebraFormasProps {
  resumo: ResumoCaixa
}

export function QuebraFormas({ resumo }: QuebraFormasProps) {
  return (
    <section
      aria-label="Recebido por forma de pagamento"
      className="flex flex-col gap-2"
    >
      <h3 className="text-sm font-medium text-muted-foreground">
        Por forma de pagamento
      </h3>
      <ul className="grid gap-2 sm:grid-cols-3">
        {FORMAS_PAGAMENTO.map((forma) => {
          const total = resumo.porForma[forma]
          return (
            <li
              key={forma}
              className="flex items-center gap-3 rounded-xl bg-muted/50 px-4 py-3"
            >
              <HugeiconsIcon
                icon={ICONES_FORMA[forma]}
                size={22}
                strokeWidth={1.8}
                className="shrink-0 text-muted-foreground"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm text-muted-foreground">
                  {ROTULOS_PAGAMENTO[forma]}
                  {total.quantidade > 0 && ` · ${total.quantidade}x`}
                </span>
                <span className="text-[15px] font-semibold tabular-nums">
                  {formatarPreco(total.totalCentavos)}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
