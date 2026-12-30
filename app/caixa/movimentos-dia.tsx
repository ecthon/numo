"use client"

import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  Cash01Icon,
  Delete02Icon,
} from "@hugeicons/core-free-icons"

import { EstadoVazio } from "@/components/estado-vazio"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { AjusteEspecie } from "@/lib/ajustes-especie"
import type { ResumoCaixa } from "@/lib/caixa"
import { quantidadeItens } from "@/lib/comandas"
import {
  formatarComSinal,
  formatarHorario,
  formatarPreco,
} from "@/lib/formatacao"
import {
  ROTULOS_SAIDA,
  type LancamentoSaidaCaixa,
} from "@/lib/lancamentos-caixa"
import { ROTULOS_PAGAMENTO, rotuloPagamentos } from "@/lib/pagamentos"
import {
  resumoItensVenda,
  type VendaAvulsa,
} from "@/lib/vendas-avulsas"

interface MovimentosDiaProps {
  resumo: ResumoCaixa
  deslocamento: number
  onExcluirSaida: (saida: LancamentoSaidaCaixa) => void
  onExcluirAjuste: (ajuste: AjusteEspecie) => void
  onCancelarVendaAvulsa: (venda: VendaAvulsa) => void
}

export function MovimentosDia({
  resumo,
  deslocamento,
  onExcluirSaida,
  onExcluirAjuste,
  onCancelarVendaAvulsa,
}: MovimentosDiaProps) {
  return (
    <section
      aria-label="Movimentos do dia"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-muted-foreground">
          Movimentos do dia
        </h3>
        {(resumo.quantidadeFechadas > 0 ||
          resumo.quantidadeVendasAvulsas > 0) && (
          <p className="text-sm text-muted-foreground">
            {[
              resumo.quantidadeFechadas > 0 &&
                `${resumo.quantidadeFechadas} ${resumo.quantidadeFechadas === 1 ? "comanda fechada" : "comandas fechadas"}`,
              resumo.quantidadeVendasAvulsas > 0 &&
                `${resumo.quantidadeVendasAvulsas} ${resumo.quantidadeVendasAvulsas === 1 ? "venda avulsa" : "vendas avulsas"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>

      {resumo.movimentos.length === 0 ? (
        <EstadoVazio
          icone={Cash01Icon}
          titulo="Nenhum movimento neste dia"
          texto={
            deslocamento === 0
              ? "Quando fechar uma comanda, fazer uma venda rápida, receber um fiado, lançar uma saída ou movimentar espécie, aparece aqui."
              : "Nenhuma comanda foi fechada, venda avulsa feita, fiado recebido, saída ou ajuste de espécie lançado neste dia."
          }
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {resumo.movimentos.map((movimento) =>
            movimento.tipo === "ajuste-especie" ? (
              <li
                key={movimento.ajuste.id}
                className="flex min-h-16 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3"
              >
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {formatarHorario(movimento.ocorridoEm)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-medium">
                    {movimento.ajuste.motivo}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {movimento.ajuste.tipo === "adicionar"
                      ? "Espécie adicionada à gaveta"
                      : "Espécie retirada da gaveta"}
                  </span>
                </div>
                <Badge variant="outline">Espécie</Badge>
                <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                  {formatarComSinal(movimento.totalCentavos)}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onExcluirAjuste(movimento.ajuste)}
                  aria-label={`Excluir ajuste de espécie ${movimento.ajuste.motivo}`}
                  className="size-11 shrink-0 text-destructive hover:text-destructive [&_svg]:size-5"
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.8} />
                </Button>
              </li>
            ) : movimento.tipo === "saida-caixa" ? (
              <li
                key={movimento.lancamento.id}
                className="flex min-h-16 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3"
              >
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {formatarHorario(movimento.ocorridoEm)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-medium">
                    {movimento.lancamento.motivo}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {ROTULOS_SAIDA[movimento.lancamento.tipo]} ·{" "}
                    {ROTULOS_PAGAMENTO[movimento.lancamento.forma]}
                  </span>
                </div>
                <Badge variant="outline">
                  {ROTULOS_SAIDA[movimento.lancamento.tipo]}
                </Badge>
                <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                  −{formatarPreco(movimento.totalCentavos)}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onExcluirSaida(movimento.lancamento)}
                  aria-label={`Excluir saída ${movimento.lancamento.motivo}`}
                  className="size-11 shrink-0 text-destructive hover:text-destructive [&_svg]:size-5"
                >
                  <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.8} />
                </Button>
              </li>
            ) : movimento.tipo === "venda-avulsa" ? (
              <li
                key={movimento.venda.id}
                className="flex min-h-16 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3"
              >
                <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                  {formatarHorario(movimento.ocorridoEm)}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span
                    className={
                      movimento.venda.canceladaEm
                        ? "truncate text-[15px] font-medium text-muted-foreground line-through"
                        : "truncate text-[15px] font-medium"
                    }
                  >
                    Venda avulsa
                  </span>
                  <span className="truncate text-sm text-muted-foreground">
                    {resumoItensVenda(movimento.venda)}
                    {movimento.venda.trocoCentavos > 0 &&
                      ` · troco ${formatarPreco(movimento.venda.trocoCentavos)}`}
                  </span>
                </div>
                {movimento.venda.canceladaEm ? (
                  <Badge variant="outline">Cancelada</Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="bg-lime-200 text-neutral-900"
                  >
                    {rotuloPagamentos(movimento.venda.pagamentos)}
                  </Badge>
                )}
                <span
                  className={
                    movimento.venda.canceladaEm
                      ? "shrink-0 text-[15px] font-semibold text-muted-foreground tabular-nums line-through"
                      : "shrink-0 text-[15px] font-semibold tabular-nums"
                  }
                >
                  {formatarPreco(movimento.totalCentavos)}
                </span>
                {!movimento.venda.canceladaEm && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => onCancelarVendaAvulsa(movimento.venda)}
                    aria-label={`Cancelar venda avulsa de ${formatarPreco(movimento.totalCentavos)}`}
                    className="size-11 shrink-0 text-destructive hover:text-destructive [&_svg]:size-5"
                  >
                    <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.8} />
                  </Button>
                )}
              </li>
            ) : movimento.tipo === "pagamento-fiado" ? (
              <li key={movimento.pagamento.id}>
                <Link
                  href="/fiado"
                  className="flex min-h-16 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3 transition-colors hover:bg-muted"
                >
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {formatarHorario(movimento.ocorridoEm)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-medium">
                      {movimento.pagamento.cliente}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      Pagamento de fiado
                      {movimento.pagamento.trocoCentavos > 0 &&
                        ` · troco ${formatarPreco(movimento.pagamento.trocoCentavos)}`}
                    </span>
                  </div>
                  <Badge variant="secondary" className="bg-lime-200 text-neutral-900">
                    {rotuloPagamentos(movimento.pagamento.pagamentos)}
                  </Badge>
                  <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                    {formatarPreco(movimento.totalCentavos)}
                  </span>
                </Link>
              </li>
            ) : (
              <li key={movimento.comanda.id}>
                <Link
                  href={`/comandas/${movimento.comanda.id}`}
                  className="flex min-h-16 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3 transition-colors hover:bg-muted"
                >
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {formatarHorario(movimento.ocorridoEm)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[15px] font-medium">
                      {movimento.comanda.cliente}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {quantidadeItens(movimento.comanda)}{" "}
                      {quantidadeItens(movimento.comanda) === 1
                        ? "item"
                        : "itens"}
                      {movimento.comanda.trocoCentavos > 0 &&
                        ` · troco ${formatarPreco(movimento.comanda.trocoCentavos)}`}
                    </span>
                  </div>
                  {movimento.comanda.status === "paga" ? (
                    <Badge variant="secondary" className="bg-lime-200 text-neutral-900">
                      {rotuloPagamentos(movimento.comanda.pagamentos)}
                    </Badge>
                  ) : (
                    <Badge variant="outline">Fiado</Badge>
                  )}
                  <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                    {formatarPreco(movimento.totalCentavos)}
                  </span>
                </Link>
              </li>
            )
          )}
        </ul>
      )}
    </section>
  )
}
