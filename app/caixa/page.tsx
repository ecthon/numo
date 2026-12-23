"use client"

import * as React from "react"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  BanknoteIcon,
  Cash01Icon,
  Coins01Icon,
  CreditCardIcon,
  Delete02Icon,
  MinusSignIcon,
  QrCodeIcon,
  ReceiptTextIcon,
} from "@hugeicons/core-free-icons"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import {
  ROTULOS_SAIDA,
  assinarLancamentosCaixa,
  criarLancamentoSaida,
  excluirLancamentoSaida,
  interpretarLancamentosCaixa,
  lerLancamentosCaixaBruto,
  lerLancamentosCaixaServidor,
  salvarLancamentosCaixa,
  validarSaidaCaixa,
  type LancamentoSaidaCaixa,
  type TipoSaidaCaixa,
} from "@/lib/lancamentos-caixa"
import { useMontado } from "@/hooks/use-montado"
import { campoParaCentavos, formatarPreco } from "@/lib/produtos"
import { cn } from "@/lib/utils"

const ICONES_FORMA: Record<FormaPagamento, typeof QrCodeIcon> = {
  pix: QrCodeIcon,
  cartao: CreditCardIcon,
  dinheiro: BanknoteIcon,
}

const FORMAS: FormaPagamento[] = ["pix", "cartao", "dinheiro"]

const SUGESTOES_MOTIVO: Record<TipoSaidaCaixa, string[]> = {
  retirada: ["Comprar refrigerante", "Comprar insumos", "Troco", "Depósito"],
  despesa: ["Fornecedor", "Comprar refrigerante", "Comprar insumos", "Manutenção"],
}

interface FormularioSaida {
  tipo: TipoSaidaCaixa
  valor: string
  forma: FormaPagamento
  motivo: string
}

const FORMULARIO_SAIDA_VAZIO: FormularioSaida = {
  tipo: "retirada",
  valor: "",
  forma: "dinheiro",
  motivo: "",
}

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
  const brutoLancamentos = React.useSyncExternalStore(
    assinarLancamentosCaixa,
    lerLancamentosCaixaBruto,
    lerLancamentosCaixaServidor
  )
  const lancamentos = React.useMemo(
    () => interpretarLancamentosCaixa(brutoLancamentos),
    [brutoLancamentos]
  )

  const [saidaAberta, setSaidaAberta] = React.useState(false)
  const [formSaida, setFormSaida] = React.useState<FormularioSaida>(
    FORMULARIO_SAIDA_VAZIO
  )
  const [errosSaida, setErrosSaida] = React.useState<{
    valor?: string
    motivo?: string
  }>({})
  const [saidaParaExcluir, setSaidaParaExcluir] =
    React.useState<LancamentoSaidaCaixa | null>(null)

  // 0 = hoje, -1 = ontem… O dia em si só existe no aparelho (fuso local),
  // então o resumo nasce depois de montar, igual às "Fechadas hoje" da home.
  const [deslocamento, setDeslocamento] = React.useState(0)
  const montado = useMontado()
  const dia = montado ? deslocarDia(new Date(), deslocamento) : null
  const resumo = React.useMemo(
    () =>
      dia ? resumirCaixa(comandas, dia, pagamentosFiado, lancamentos) : null,
    [comandas, dia, pagamentosFiado, lancamentos]
  )

  function abrirNovaSaida() {
    setFormSaida(FORMULARIO_SAIDA_VAZIO)
    setErrosSaida({})
    setSaidaAberta(true)
  }

  function salvarSaida(evento: React.FormEvent) {
    evento.preventDefault()
    const valorCentavos = campoParaCentavos(formSaida.valor)
    const erros = validarSaidaCaixa(valorCentavos, formSaida.motivo)
    setErrosSaida(erros)
    if (erros.valor || erros.motivo || valorCentavos === null) return
    // Lançamento é sempre de agora: entra no caixa de hoje, mesmo se o
    // operador estiver conferindo outro dia no seletor.
    salvarLancamentosCaixa([
      ...lancamentos,
      criarLancamentoSaida(
        formSaida.tipo,
        valorCentavos,
        formSaida.forma,
        formSaida.motivo
      ),
    ])
    setSaidaAberta(false)
    setDeslocamento(0)
  }

  function excluirSaida() {
    if (!saidaParaExcluir) return
    salvarLancamentosCaixa(
      excluirLancamentoSaida(lancamentos, saidaParaExcluir.id)
    )
    setSaidaParaExcluir(null)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">Caixa</h2>
          <p className="text-sm text-muted-foreground">
            O que entrou e saiu no dia, por forma de pagamento.
          </p>
        </div>
        <Button
          onClick={abrirNovaSaida}
          className="h-11 px-4 text-[15px] [&_svg]:size-5"
        >
          <HugeiconsIcon icon={Add01Icon} strokeWidth={1.8} />
          Nova saída
        </Button>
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

            <section
              aria-label="Saídas do dia"
              className="flex flex-col gap-1 rounded-xl bg-muted/50 px-4 py-4"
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
                Dinheiro esperado na gaveta:{" "}
                <strong className="font-semibold text-foreground tabular-nums">
                  {formatarPreco(resumo.dinheiroGavetaCentavos)}
                </strong>{" "}
                (sem fundo de troco inicial)
              </span>
            </section>

            <section
              aria-label="Saldo do dia"
              className="flex flex-col gap-1 rounded-xl bg-muted/50 px-4 py-4"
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
                      ? "Quando fechar uma comanda, receber um fiado ou lançar uma saída, aparece aqui."
                      : "Nenhuma comanda foi fechada, fiado recebido ou saída lançada neste dia."}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {resumo.movimentos.map((movimento) =>
                  movimento.tipo === "saida-caixa" ? (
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
                        onClick={() =>
                          setSaidaParaExcluir(movimento.lancamento)
                        }
                        aria-label={`Excluir saída ${movimento.lancamento.motivo}`}
                        className="size-11 shrink-0 text-destructive hover:text-destructive [&_svg]:size-5"
                      >
                        <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.8} />
                      </Button>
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

      <Dialog open={saidaAberta} onOpenChange={setSaidaAberta}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova saída do caixa</DialogTitle>
            <DialogDescription>
              Retirada é o dinheiro que sai da gaveta (comprar fora, troco,
              depósito). Despesa é compra ou fornecedor pago pelo caixa. A
              saída não diminui o recebido de vendas.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={salvarSaida} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label>Tipo</Label>
              <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de saída">
                {(["retirada", "despesa"] as TipoSaidaCaixa[]).map((tipo) => (
                  <Button
                    key={tipo}
                    type="button"
                    variant={formSaida.tipo === tipo ? "default" : "secondary"}
                    aria-pressed={formSaida.tipo === tipo}
                    onClick={() => setFormSaida({ ...formSaida, tipo })}
                    className="h-11 text-[15px]"
                  >
                    {ROTULOS_SAIDA[tipo]}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="saida-valor">Valor (R$)</Label>
              <Input
                id="saida-valor"
                value={formSaida.valor}
                onChange={(e) =>
                  setFormSaida({ ...formSaida, valor: e.target.value })
                }
                placeholder="50,00"
                inputMode="decimal"
                aria-invalid={!!errosSaida.valor}
                className="h-11 text-base"
                autoComplete="off"
              />
              {errosSaida.valor && (
                <p className="text-sm text-destructive">{errosSaida.valor}</p>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label>Forma</Label>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Forma da saída">
                {FORMAS.map((forma) => (
                  <Button
                    key={forma}
                    type="button"
                    variant={formSaida.forma === forma ? "default" : "secondary"}
                    aria-pressed={formSaida.forma === forma}
                    onClick={() => setFormSaida({ ...formSaida, forma })}
                    className="h-11 px-2 text-[15px] [&_svg]:size-5"
                  >
                    <HugeiconsIcon
                      icon={ICONES_FORMA[forma]}
                      strokeWidth={1.8}
                    />
                    {ROTULOS_PAGAMENTO[forma]}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="saida-motivo">Motivo</Label>
              <Input
                id="saida-motivo"
                value={formSaida.motivo}
                onChange={(e) =>
                  setFormSaida({ ...formSaida, motivo: e.target.value })
                }
                placeholder="Ex.: comprar refrigerante"
                aria-invalid={!!errosSaida.motivo}
                className="h-11 text-base"
                autoComplete="off"
              />
              {errosSaida.motivo && (
                <p className="text-sm text-destructive">{errosSaida.motivo}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {SUGESTOES_MOTIVO[formSaida.tipo].map((sugestao) => (
                  <Button
                    key={sugestao}
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setFormSaida({ ...formSaida, motivo: sugestao })
                    }
                    className={cn(
                      "h-11 rounded-full px-4 text-sm",
                      formSaida.motivo === sugestao &&
                        "bg-primary text-primary-foreground hover:bg-primary/90"
                    )}
                  >
                    {sugestao}
                  </Button>
                ))}
              </div>
            </div>

            <p className="text-xs text-muted-foreground">
              O lançamento é de agora e entra no caixa de hoje
              {deslocamento !== 0
                ? " — ao salvar, a tela volta pra hoje pra você conferir."
                : "."}
            </p>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSaidaAberta(false)}
                className="h-11 px-5 text-[15px]"
              >
                Cancelar
              </Button>
              <Button type="submit" className="h-11 px-5 text-[15px]">
                Lançar saída
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={saidaParaExcluir !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setSaidaParaExcluir(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir esta saída?</AlertDialogTitle>
            <AlertDialogDescription>
              {saidaParaExcluir
                ? `${ROTULOS_SAIDA[saidaParaExcluir.tipo]} de ${formatarPreco(saidaParaExcluir.valorCentavos)} (${saidaParaExcluir.motivo}) sai dos movimentos. Se foi só o valor ou o motivo errado, exclua e lance de novo.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-11 px-5 text-[15px]">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={excluirSaida}
              className="h-11 px-5 text-[15px]"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <p className="text-xs text-muted-foreground">
        Os movimentos ficam salvos neste aparelho por enquanto.
      </p>
    </div>
  )
}
