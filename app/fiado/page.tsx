"use client"

import * as React from "react"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowRight01Icon,
  BanknoteIcon,
  CheckmarkCircle01Icon,
  Coins01Icon,
  CreditCardIcon,
  QrCodeIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons"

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
import {
  ROTULOS_PAGAMENTO,
  assinarComandas,
  formatarHorario,
  interpretarComandas,
  lerComandasBruto,
  lerComandasServidor,
  totalComanda,
  type FormaPagamento,
} from "@/lib/comandas"
import {
  agruparFiado,
  assinarFiado,
  buscarClientesFiado,
  criarPagamentoFiado,
  formatarData,
  interpretarPagamentosFiado,
  lerFiadoBruto,
  lerFiadoServidor,
  salvarPagamentosFiado,
  validarPagamentoFiado,
  type ClienteFiado,
} from "@/lib/fiado"
import { campoParaCentavos, formatarPreco, precoParaCampo } from "@/lib/produtos"
import { cn } from "@/lib/utils"

const ICONES_FORMA: Record<FormaPagamento, typeof QrCodeIcon> = {
  pix: QrCodeIcon,
  cartao: CreditCardIcon,
  dinheiro: BanknoteIcon,
}

const FORMAS: FormaPagamento[] = ["pix", "cartao", "dinheiro"]

function resumoItens(cliente: ClienteFiado, indice: number): string {
  return cliente.comandas[indice].itens
    .map((item) =>
      item.quantidade > 1 ? `${item.quantidade}x ${item.nome}` : item.nome
    )
    .join(", ")
}

export default function Fiado() {
  const brutoComandas = React.useSyncExternalStore(
    assinarComandas,
    lerComandasBruto,
    lerComandasServidor
  )
  const brutoFiado = React.useSyncExternalStore(
    assinarFiado,
    lerFiadoBruto,
    lerFiadoServidor
  )
  const comandas = React.useMemo(
    () => interpretarComandas(brutoComandas),
    [brutoComandas]
  )
  const pagamentos = React.useMemo(
    () => interpretarPagamentosFiado(brutoFiado),
    [brutoFiado]
  )

  const [busca, setBusca] = React.useState("")
  const [selecionado, setSelecionado] = React.useState<string | null>(null)
  const [recebendo, setRecebendo] = React.useState(false)
  const [valor, setValor] = React.useState("")
  const [forma, setForma] = React.useState<FormaPagamento>("pix")
  const [erroValor, setErroValor] = React.useState<string | null>(null)

  const todos = React.useMemo(
    () => agruparFiado(comandas, pagamentos),
    [comandas, pagamentos]
  )
  const devedores = React.useMemo(
    () => todos.filter((cliente) => cliente.saldoCentavos > 0),
    [todos]
  )
  const visiveis = React.useMemo(
    () => buscarClientesFiado(devedores, busca),
    [devedores, busca]
  )
  const totalAReceber = devedores.reduce(
    (soma, cliente) => soma + cliente.saldoCentavos,
    0
  )

  // O cliente do diálogo é derivado dos dados: baixa parcial atualiza
  // o saldo na hora, sem fechar a tela.
  const cliente =
    todos.find((c) => c.chave === selecionado) ?? null

  function abrirCliente(chave: string) {
    setSelecionado(chave)
    setRecebendo(false)
    setErroValor(null)
  }

  function fecharDialogo() {
    setSelecionado(null)
    setRecebendo(false)
    setErroValor(null)
  }

  function comecarReceber() {
    if (!cliente) return
    setValor(precoParaCampo(cliente.saldoCentavos))
    setForma("pix")
    setErroValor(null)
    setRecebendo(true)
  }

  function confirmarRecebimento(evento: React.FormEvent) {
    evento.preventDefault()
    if (!cliente) return
    const valorCentavos = campoParaCentavos(valor)
    const erro = validarPagamentoFiado(valorCentavos, cliente.saldoCentavos)
    if (erro || valorCentavos === null) {
      setErroValor(erro)
      return
    }
    salvarPagamentosFiado([
      ...pagamentos,
      criarPagamentoFiado(cliente.nome, valorCentavos, forma),
    ])
    if (valorCentavos >= cliente.saldoCentavos) {
      // Quitou: sai da lista de devedores e o diálogo fecha.
      fecharDialogo()
    } else {
      setRecebendo(false)
      setErroValor(null)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold tracking-tight">Fiado</h2>
        <p className="text-sm text-muted-foreground">
          Quem está devendo e quanto falta acertar.
        </p>
      </div>

      <section
        aria-label="Total a receber"
        className="flex flex-col gap-1 rounded-xl bg-muted/50 px-4 py-4"
      >
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon icon={Coins01Icon} size={18} strokeWidth={1.8} />
          Total a receber
        </span>
        <span className="text-3xl font-semibold tracking-tight tabular-nums">
          {formatarPreco(totalAReceber)}
        </span>
        <span className="text-sm text-muted-foreground">
          {devedores.length === 0
            ? "Nenhum cliente devendo."
            : `${devedores.length} ${devedores.length === 1 ? "cliente devendo" : "clientes devendo"}`}
        </span>
      </section>

      {devedores.length > 0 && (
        <div className="relative">
          <HugeiconsIcon
            icon={Search01Icon}
            size={20}
            strokeWidth={1.8}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar pelo nome do cliente…"
            aria-label="Buscar devedor pelo nome do cliente"
            className="h-11 pl-10 text-base"
          />
        </div>
      )}

      {devedores.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
            <HugeiconsIcon
              icon={CheckmarkCircle01Icon}
              size={28}
              strokeWidth={1.6}
            />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-medium">Ninguém devendo</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              Quando uma comanda fechar no fiado, o cliente aparece aqui com o
              saldo a receber.
            </p>
          </div>
        </div>
      ) : visiveis.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
            <HugeiconsIcon icon={Search01Icon} size={28} strokeWidth={1.6} />
          </div>
          <div className="flex flex-col gap-1">
            <h3 className="text-lg font-medium">Nada encontrado</h3>
            <p className="max-w-sm text-sm text-muted-foreground">
              Nenhum devedor bate com essa busca.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => setBusca("")}
            className="h-11 px-5 text-[15px]"
          >
            Limpar busca
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {visiveis.map((devedor) => (
            <li key={devedor.chave}>
              <button
                type="button"
                onClick={() => abrirCliente(devedor.chave)}
                className="flex min-h-16 w-full items-center gap-3 rounded-xl bg-muted/50 px-4 py-3 text-left transition-colors hover:bg-muted"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-medium">
                    {devedor.nome}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {devedor.comandas.length}{" "}
                    {devedor.comandas.length === 1
                      ? "comanda no fiado"
                      : "comandas no fiado"}
                    {devedor.desdeEm &&
                      ` · desde ${formatarData(devedor.desdeEm)}`}
                  </span>
                </div>
                <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                  {formatarPreco(devedor.saldoCentavos)}
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={20}
                  strokeWidth={1.8}
                  className="shrink-0 text-muted-foreground"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        O fiado fica salvo neste aparelho por enquanto.
      </p>

      <Dialog
        open={cliente !== null}
        onOpenChange={(aberto) => {
          if (!aberto) fecharDialogo()
        }}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          {cliente && !recebendo && (
            <>
              <DialogHeader>
                <DialogTitle>{cliente.nome}</DialogTitle>
                <DialogDescription>
                  Saldo a receber de{" "}
                  <strong className="text-foreground">
                    {formatarPreco(cliente.saldoCentavos)}
                  </strong>
                  {cliente.totalPagoCentavos > 0 &&
                    ` · já pagou ${formatarPreco(cliente.totalPagoCentavos)} de ${formatarPreco(cliente.totalFiadoCentavos)}`}
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-4">
                <section
                  aria-label="Comandas no fiado"
                  className="flex flex-col gap-2"
                >
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Comandas no fiado
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {cliente.comandas.map((comanda, indice) => (
                      <li key={comanda.id}>
                        <Link
                          href={`/comandas/${comanda.id}`}
                          className="flex min-h-11 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3 transition-colors hover:bg-muted"
                        >
                          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                            <span className="truncate text-[15px]">
                              {resumoItens(cliente, indice)}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              {comanda.fechadaEm
                                ? `${formatarData(comanda.fechadaEm)} às ${formatarHorario(comanda.fechadaEm)}`
                                : ""}
                            </span>
                          </div>
                          <span className="shrink-0 text-[15px] font-medium tabular-nums">
                            {formatarPreco(totalComanda(comanda))}
                          </span>
                          <HugeiconsIcon
                            icon={ArrowRight01Icon}
                            size={18}
                            strokeWidth={1.8}
                            className="shrink-0 text-muted-foreground"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>

                {cliente.pagamentos.length > 0 && (
                  <section
                    aria-label="Pagamentos já feitos"
                    className="flex flex-col gap-2"
                  >
                    <h3 className="text-sm font-medium text-muted-foreground">
                      Pagamentos já feitos
                    </h3>
                    <ul className="flex flex-col gap-2">
                      {cliente.pagamentos.map((pagamento) => (
                        <li
                          key={pagamento.id}
                          className="flex min-h-11 items-center gap-3 rounded-xl px-4 py-2"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span className="text-sm text-muted-foreground">
                              {formatarData(pagamento.pagoEm)} às{" "}
                              {formatarHorario(pagamento.pagoEm)}
                            </span>
                            <Badge variant="secondary">
                              {ROTULOS_PAGAMENTO[pagamento.formaPagamento]}
                            </Badge>
                          </div>
                          <span className="shrink-0 text-[15px] font-medium tabular-nums">
                            {formatarPreco(pagamento.valorCentavos)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              <DialogFooter className="gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={fecharDialogo}
                  className="h-11 px-5 text-[15px]"
                >
                  Fechar
                </Button>
                <Button
                  type="button"
                  onClick={comecarReceber}
                  disabled={cliente.saldoCentavos <= 0}
                  className="h-11 px-5 text-[15px]"
                >
                  Receber {formatarPreco(cliente.saldoCentavos)}
                </Button>
              </DialogFooter>
            </>
          )}

          {cliente && recebendo && (
            <>
              <DialogHeader>
                <DialogTitle>Receber de {cliente.nome}</DialogTitle>
                <DialogDescription>
                  Saldo de {formatarPreco(cliente.saldoCentavos)}. Receba tudo
                  ou uma parte — o pagamento entra no caixa de hoje.
                </DialogDescription>
              </DialogHeader>

              <form
                onSubmit={confirmarRecebimento}
                className="flex flex-col gap-4"
                noValidate
              >
                <div className="flex flex-col gap-2">
                  <Label htmlFor="fiado-valor">Valor (R$)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="fiado-valor"
                      value={valor}
                      onChange={(e) => {
                        setValor(e.target.value)
                        setErroValor(null)
                      }}
                      placeholder="Ex.: 25,00"
                      inputMode="decimal"
                      aria-invalid={!!erroValor}
                      className="h-11 flex-1 text-base"
                      autoComplete="off"
                      autoFocus
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        setValor(precoParaCampo(cliente.saldoCentavos))
                        setErroValor(null)
                      }}
                      className="h-11 shrink-0 px-4 text-[15px]"
                    >
                      Receber tudo
                    </Button>
                  </div>
                  {erroValor && (
                    <p className="text-sm text-destructive">{erroValor}</p>
                  )}
                </div>

                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Forma de pagamento"
                >
                  {FORMAS.map((opcao) => {
                    const selecionada = forma === opcao
                    return (
                      <button
                        key={opcao}
                        type="button"
                        role="radio"
                        aria-checked={selecionada}
                        onClick={() => setForma(opcao)}
                        className={cn(
                          "flex min-h-20 flex-col items-start justify-between gap-2 rounded-xl px-4 py-3 text-left transition-colors",
                          selecionada
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted/50 hover:bg-muted"
                        )}
                      >
                        <HugeiconsIcon
                          icon={ICONES_FORMA[opcao]}
                          size={22}
                          strokeWidth={1.8}
                        />
                        <span className="text-[15px] font-medium">
                          {ROTULOS_PAGAMENTO[opcao]}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <DialogFooter className="gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setRecebendo(false)
                      setErroValor(null)
                    }}
                    className="h-11 px-5 text-[15px]"
                  >
                    Voltar
                  </Button>
                  <Button type="submit" className="h-11 px-5 text-[15px]">
                    Confirmar recebimento
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
