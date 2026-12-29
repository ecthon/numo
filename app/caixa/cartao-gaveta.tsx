"use client"

import { HugeiconsIcon } from "@hugeicons/react"
import { BanknoteIcon } from "@hugeicons/core-free-icons"

import { Cartao } from "@/components/cartao"
import type { ResumoCaixa } from "@/lib/caixa"
import {
  formatarComSinal,
  formatarDiaCurto,
  formatarPreco,
} from "@/lib/formatacao"

interface CartaoGavetaProps {
  resumo: ResumoCaixa
  deslocamento: number
}

export function CartaoGaveta({ resumo, deslocamento }: CartaoGavetaProps) {
  return (
    <Cartao
      como="section"
      ariaLabel="Dinheiro na gaveta"
      className="flex flex-col gap-1"
    >
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <HugeiconsIcon
          icon={BanknoteIcon}
          size={18}
          strokeWidth={1.8}
          className="text-lime-700"
        />
        {deslocamento === 0
          ? "Dinheiro na gaveta agora"
          : "Dinheiro na gaveta ao fim deste dia"}
      </span>
      <span className="w-fit rounded-lg bg-lime-300 px-2 text-3xl font-semibold tracking-tight text-neutral-900 tabular-nums">
        {formatarPreco(resumo.dinheiroGavetaCentavos)}
      </span>
      <span className="text-sm text-muted-foreground">
        {resumo.gavetaBaseCentavos !== null &&
        resumo.gavetaBaseDia !== null ? (
          <>
            Valor inicial contado de{" "}
            {formatarDiaCurto(resumo.gavetaBaseDia)}:{" "}
            {formatarPreco(resumo.gavetaBaseCentavos)} · entradas em
            dinheiro desde então:{" "}
            {formatarPreco(resumo.gavetaEntradasDinheiroCentavos)} ·
            saídas em dinheiro:{" "}
            {formatarPreco(resumo.gavetaSaidasDinheiroCentavos)}
            {resumo.gavetaAjustesCentavos !== 0 &&
              ` · ajustes de espécie: ${formatarComSinal(resumo.gavetaAjustesCentavos)}`}
          </>
        ) : (
          <>
            Sem valor inicial contado lançado — o saldo conta só os
            movimentos em espécie registrados (entradas{" "}
            {formatarPreco(resumo.gavetaEntradasDinheiroCentavos)},
            saídas {formatarPreco(resumo.gavetaSaidasDinheiroCentavos)}
            {resumo.gavetaAjustesCentavos !== 0 &&
              `, ajustes ${formatarComSinal(resumo.gavetaAjustesCentavos)}`}
            ). Conte as notas e moedas e lance o fundo pra base ficar
            certa.
          </>
        )}
      </span>
      <span className="text-sm text-muted-foreground">
        Só espécie: Pix e cartão não entram aqui, e o troco já está
        descontado. Pra pôr ou tirar notas/moedas sem ser venda, use
        Movimentar espécie.
      </span>
    </Cartao>
  )
}
