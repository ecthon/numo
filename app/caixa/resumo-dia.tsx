"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cash01Icon,
  Coins01Icon,
  MinusSignIcon,
} from "@hugeicons/core-free-icons"

import { Cartao } from "@/components/cartao"
import type { ResumoCaixa } from "@/lib/caixa"
import { formatarPreco } from "@/lib/formatacao"

interface ResumoDiaProps {
  resumo: ResumoCaixa
}

export function ResumoDia({ resumo }: ResumoDiaProps) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <Cartao
        como="section"
        ariaLabel="Recebido no dia"
        className="flex flex-col gap-1"
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon
            icon={Cash01Icon}
            size={18}
            strokeWidth={1.8}
            className="text-lime-700"
          />
          Recebido — total das entradas
        </span>
        <span className="w-fit rounded-lg bg-lime-300 px-2 text-3xl font-semibold tracking-tight text-neutral-900 tabular-nums">
          {formatarPreco(resumo.recebidoCentavos)}
        </span>
        <span className="text-sm text-muted-foreground">
          Pix + dinheiro + cartão juntos. {resumo.quantidadePagas}{" "}
          {resumo.quantidadePagas === 1
            ? "comanda paga"
            : "comandas pagas"}
          {resumo.quantidadeVendasAvulsas > 0 &&
            ` · ${resumo.quantidadeVendasAvulsas} ${resumo.quantidadeVendasAvulsas === 1 ? "venda avulsa" : "vendas avulsas"}`}
          {resumo.ticketMedioCentavos !== null &&
            ` · ticket médio de ${formatarPreco(resumo.ticketMedioCentavos)}`}
          {resumo.quantidadePagamentosFiado > 0 &&
            ` · inclui ${formatarPreco(resumo.recebidoFiadoCentavos)} de fiado recebido`}
        </span>
      </Cartao>

      <Cartao
        como="section"
        ariaLabel="Fiado gerado no dia"
        className="flex flex-col gap-1"
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon
            icon={Coins01Icon}
            size={18}
            strokeWidth={1.8}
          />
          Fiado gerado
        </span>
        <span className="text-3xl font-semibold tracking-tight tabular-nums">
          {formatarPreco(resumo.fiadoGeradoCentavos)}
        </span>
        <span className="text-sm text-muted-foreground">
          {resumo.quantidadeFiado}{" "}
          {resumo.quantidadeFiado === 1 ? "comanda" : "comandas"} a
          receber — ainda não entrou no caixa
        </span>
      </Cartao>

      <Cartao
        como="section"
        ariaLabel="Saídas do dia"
        className="flex flex-col gap-1"
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon
            icon={MinusSignIcon}
            size={18}
            strokeWidth={1.8}
          />
          Saídas
        </span>
        <span className="text-3xl font-semibold tracking-tight tabular-nums">
          {resumo.saidasCentavos > 0 ? "−" : ""}
          {formatarPreco(resumo.saidasCentavos)}
        </span>
        <span className="text-sm text-muted-foreground">
          {resumo.quantidadeSaidas === 0
            ? "Nenhuma retirada ou despesa hoje"
            : `Retiradas ${formatarPreco(resumo.saidasRetiradaCentavos)} · despesas ${formatarPreco(resumo.saidasDespesaCentavos)}`}
        </span>
        <span className="text-sm text-muted-foreground">
          {resumo.saidasDinheiroCentavos > 0
            ? `${formatarPreco(resumo.saidasDinheiroCentavos)} saiu em espécie e já descontou do dinheiro na gaveta.`
            : "Nenhuma saída em espécie neste dia."}
        </span>
      </Cartao>

      <Cartao
        como="section"
        ariaLabel="Saldo do dia"
        className="flex flex-col gap-1"
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon
            icon={Cash01Icon}
            size={18}
            strokeWidth={1.8}
          />
          Saldo do dia
        </span>
        <span className="text-3xl font-semibold tracking-tight tabular-nums">
          {formatarPreco(resumo.saldoDiaCentavos)}
        </span>
        <span className="text-sm text-muted-foreground">
          Recebido menos saídas — a saída não diminui o recebido de
          vendas
        </span>
      </Cartao>
    </div>
  )
}
