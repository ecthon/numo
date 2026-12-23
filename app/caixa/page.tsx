"use client"

import * as React from "react"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BanknoteIcon,
  Cash01Icon,
  Coins01Icon,
  CreditCardIcon,
  QrCodeIcon,
  ReceiptTextIcon,
} from "@hugeicons/core-free-icons"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { deslocarDia, formatarDiaExtenso, resumirCaixa } from "@/lib/caixa"
import {
  ROTULOS_PAGAMENTO,
  assinarComandas,
  formatarHorario,
  interpretarComandas,
  lerComandasBruto,
  lerComandasServidor,
  quantidadeItens,
  rotuloPagamentos,
  type FormaPagamento,
} from "@/lib/comandas"
import {
  assinarFiado,
  interpretarPagamentosFiado,
  lerFiadoBruto,
  lerFiadoServidor,
} from "@/lib/fiado"
import { useMontado } from "@/hooks/use-montado"
import { formatarPreco } from "@/lib/produtos"

const ICONES_FORMA: Record<FormaPagamento, typeof QrCodeIcon> = {
  pix: QrCodeIcon,
  cartao: CreditCardIcon,
  dinheiro: BanknoteIcon,
}

const FORMAS: FormaPagamento[] = ["pix", "cartao", "dinheiro"]

export default function Caixa() {
  const bruto = React.useSyncExternalStore(
    assinarComandas,
    lerComandasBruto,
    lerComandasServidor
  )
  const comandas = React.useMemo(() => interpretarComandas(bruto), [bruto])
  const brutoFiado = React.useSyncExternalStore(
    assinarFiado,
    lerFiadoBruto,
    lerFiadoServidor
  )
  const pagamentosFiado = React.useMemo(
    () => interpretarPagamentosFiado(brutoFiado),
    [brutoFiado]
  )

  // 0 = hoje, -1 = ontem… O dia em si só existe no aparelho (fuso local),
  // então o resumo nasce depois de montar, igual às "Fechadas hoje" da home.
  const [deslocamento, setDeslocamento] = React.useState(0)
  const montado = useMontado()
  const dia = montado ? deslocarDia(new Date(), deslocamento) : null
  const resumo = React.useMemo(
    () => (dia ? resumirCaixa(comandas, dia, pagamentosFiado) : null),
    [comandas, dia, pagamentosFiado]
  )

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Caixa</h2>
        <p className="text-sm text-muted-foreground">
          O que entrou no dia, por forma de pagamento.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          onClick={() => setDeslocamento((atual) => atual - 1)}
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
            onClick={() => setDeslocamento(0)}
            className="h-11 px-4 text-[15px]"
          >
            Voltar pra hoje
          </Button>
        )}
        <Button
          variant="secondary"
          onClick={() =>
            setDeslocamento((atual) => Math.min(atual + 1, 0))
          }
          disabled={deslocamento === 0}
          className="size-11 [&_svg]:size-5"
          aria-label="Próximo dia"
        >
          <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={1.8} />
        </Button>
      </div>

      {resumo && resumo.abertasQuantidade > 0 && (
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
      )}

      {resumo && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            <section
              aria-label="Recebido no dia"
              className="flex flex-col gap-1 rounded-xl bg-muted/50 px-4 py-4"
            >
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <HugeiconsIcon
                  icon={Cash01Icon}
                  size={18}
                  strokeWidth={1.8}
                />
                Recebido
              </span>
              <span className="text-3xl font-semibold tracking-tight tabular-nums">
                {formatarPreco(resumo.recebidoCentavos)}
              </span>
              <span className="text-sm text-muted-foreground">
                {resumo.quantidadePagas}{" "}
                {resumo.quantidadePagas === 1
                  ? "comanda paga"
                  : "comandas pagas"}
                {resumo.ticketMedioCentavos !== null &&
                  ` · ticket médio de ${formatarPreco(resumo.ticketMedioCentavos)}`}
                {resumo.quantidadePagamentosFiado > 0 &&
                  ` · inclui ${formatarPreco(resumo.recebidoFiadoCentavos)} de fiado recebido`}
              </span>
            </section>

            <section
              aria-label="Fiado gerado no dia"
              className="flex flex-col gap-1 rounded-xl bg-muted/50 px-4 py-4"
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
            </section>
          </div>

          <section
            aria-label="Recebido por forma de pagamento"
            className="flex flex-col gap-2"
          >
            <h3 className="text-sm font-medium text-muted-foreground">
              Por forma de pagamento
            </h3>
            <ul className="grid gap-2 sm:grid-cols-3">
              {FORMAS.map((forma) => {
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

          <section
            aria-label="Movimentos do dia"
            className="flex flex-col gap-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-muted-foreground">
                Movimentos do dia
              </h3>
              {resumo.quantidadeFechadas > 0 && (
                <p className="text-sm text-muted-foreground">
                  {resumo.quantidadeFechadas}{" "}
                  {resumo.quantidadeFechadas === 1
                    ? "comanda fechada"
                    : "comandas fechadas"}
                </p>
              )}
            </div>

            {resumo.movimentos.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
                <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
                  <HugeiconsIcon
                    icon={Cash01Icon}
                    size={28}
                    strokeWidth={1.6}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-medium">
                    Nenhum movimento neste dia
                  </h3>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    {deslocamento === 0
                      ? "Quando fechar uma comanda ou receber um fiado, aparece aqui com a forma de pagamento."
                      : "Nenhuma comanda foi fechada nem fiado recebido neste dia."}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {resumo.movimentos.map((movimento) =>
                  movimento.tipo === "pagamento-fiado" ? (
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
                        <Badge variant="secondary">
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
                          <Badge variant="secondary">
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
        </>
      )}

      <p className="text-xs text-muted-foreground">
        Os movimentos ficam salvos neste aparelho por enquanto.
      </p>
    </div>
  )
}
