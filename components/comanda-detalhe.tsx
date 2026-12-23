"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  ArrowLeft01Icon,
  Cancel01Icon,
  Coins01Icon,
  Delete02Icon,
  MinusSignIcon,
  PackageIcon,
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
import { SeletorPagamento } from "@/components/seletor-pagamento"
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
import {
  adicionarItem,
  alterarQuantidade,
  assinarComandas,
  cancelarComanda,
  fecharComanda,
  formatarHorario,
  interpretarComandas,
  lerComandasBruto,
  lerComandasServidor,
  quantidadeItens,
  removerItem,
  rotuloPagamentos,
  salvarComandas,
  substituirComanda,
  totalComanda,
  type Comanda,
  type PagamentoRecebido,
} from "@/lib/comandas"
import {
  CATEGORIAS,
  assinarProdutos,
  formatarPreco,
  interpretarProdutos,
  lerProdutosBruto,
  lerProdutosServidor,
  semearSePreciso,
  type Categoria,
  type Produto,
} from "@/lib/produtos"
import { useMontado } from "@/hooks/use-montado"
import { cn } from "@/lib/utils"

type FiltroCategoria = Categoria | "Todas"
type ModoFechamento = "pagar" | "fiado"

export function ComandaDetalhe({ id }: { id: string }) {
  const router = useRouter()
  const montado = useMontado()

  const brutoComandas = React.useSyncExternalStore(
    assinarComandas,
    lerComandasBruto,
    lerComandasServidor
  )
  const comandas = React.useMemo(
    () => interpretarComandas(brutoComandas),
    [brutoComandas]
  )
  const comanda = comandas.find((c) => c.id === id)

  const brutoProdutos = React.useSyncExternalStore(
    assinarProdutos,
    lerProdutosBruto,
    lerProdutosServidor
  )
  const produtos = React.useMemo(
    () => interpretarProdutos(brutoProdutos),
    [brutoProdutos]
  )

  React.useEffect(() => {
    semearSePreciso()
  }, [])

  const [filtro, setFiltro] = React.useState<FiltroCategoria>("Todas")
  const [fecharAberto, setFecharAberto] = React.useState(false)
  const [modoFechamento, setModoFechamento] =
    React.useState<ModoFechamento>("pagar")
  const [pagamento, setPagamento] =
    React.useState<PagamentoRecebido | null>(null)
  const [cancelarAberto, setCancelarAberto] = React.useState(false)

  const ativos = React.useMemo(
    () =>
      produtos
        .filter((p) => p.ativo)
        .sort((a, b) => {
          const porCategoria =
            CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria)
          return porCategoria !== 0
            ? porCategoria
            : a.nome.localeCompare(b.nome, "pt-BR")
        }),
    [produtos]
  )
  const categoriasPresentes = CATEGORIAS.filter((categoria) =>
    ativos.some((p) => p.categoria === categoria)
  )
  const produtosVisiveis =
    filtro === "Todas"
      ? ativos
      : ativos.filter((p) => p.categoria === filtro)

  function atualizar(atualizada: Comanda) {
    salvarComandas(substituirComanda(comandas, atualizada))
  }

  function tocarProduto(produto: Produto) {
    if (!comanda || comanda.status !== "aberta") return
    atualizar(adicionarItem(comanda, produto))
  }

  function confirmarFechamento() {
    if (!comanda) return
    if (modoFechamento === "pagar" && !pagamento) return
    atualizar(
      fecharComanda(
        comanda,
        modoFechamento === "fiado"
          ? { tipo: "fiado" }
          : {
              tipo: "paga",
              pagamentos: (pagamento as PagamentoRecebido).pagamentos,
              entregueDinheiroCentavos: (pagamento as PagamentoRecebido)
                .entregueDinheiroCentavos,
            }
      )
    )
    setFecharAberto(false)
    router.push("/")
  }

  function confirmarCancelamento() {
    salvarComandas(cancelarComanda(comandas, id))
    setCancelarAberto(false)
    router.push("/")
  }

  if (!montado) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
        <p className="text-sm text-muted-foreground">Carregando comanda…</p>
      </div>
    )
  }

  if (!comanda) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-16 text-center">
        <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
          <HugeiconsIcon icon={ReceiptTextIcon} size={28} strokeWidth={1.6} />
        </div>
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-medium">Comanda não encontrada</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Ela pode ter sido cancelada ou aberta em outro aparelho.
          </p>
        </div>
        <Button
          nativeButton={false}
          render={<Link href="/" />}
          className="h-11 px-5 text-[15px] [&_svg]:size-5"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.8} />
          Voltar às comandas
        </Button>
      </div>
    )
  }

  const total = totalComanda(comanda)
  const aberta = comanda.status === "aberta"

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          nativeButton={false}
          render={<Link href="/" aria-label="Voltar às comandas" />}
          className="size-11 shrink-0 [&_svg]:size-5"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={1.8} />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate text-xl font-semibold tracking-tight">
            {comanda.cliente}
          </h2>
          <p className="text-sm text-muted-foreground">
            {aberta
              ? `Aberta às ${formatarHorario(comanda.abertaEm)}`
              : comanda.fechadaEm
                ? `Fechada às ${formatarHorario(comanda.fechadaEm)}`
                : "Fechada"}
          </p>
        </div>
        {!aberta &&
          (comanda.status === "paga" ? (
            <Badge variant="secondary">
              Pago · {rotuloPagamentos(comanda.pagamentos)}
            </Badge>
          ) : (
            <Badge variant="outline">Fiado</Badge>
          ))}
      </div>

      {aberta && (
        <section className="flex flex-col gap-3" aria-label="Adicionar itens">
          {ativos.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl bg-muted/50 px-6 py-10 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-background text-muted-foreground">
                <HugeiconsIcon icon={PackageIcon} size={28} strokeWidth={1.6} />
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-medium">Nenhum produto ativo</h3>
                <p className="max-w-sm text-sm text-muted-foreground">
                  Ative ou cadastre produtos para montar a comanda.
                </p>
              </div>
              <Button
                nativeButton={false}
                render={<Link href="/produtos" />}
                className="h-11 px-5 text-[15px]"
              >
                Ir para Produtos
              </Button>
            </div>
          ) : (
            <>
              {categoriasPresentes.length > 1 && (
                <div
                  className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
                  role="group"
                  aria-label="Filtrar produtos por categoria"
                >
                  {(["Todas", ...categoriasPresentes] as FiltroCategoria[]).map(
                    (categoria) => (
                      <Button
                        key={categoria}
                        type="button"
                        variant={filtro === categoria ? "default" : "secondary"}
                        onClick={() => setFiltro(categoria)}
                        aria-pressed={filtro === categoria}
                        className="h-11 shrink-0 rounded-full px-4 text-[15px]"
                      >
                        {categoria}
                      </Button>
                    )
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {produtosVisiveis.map((produto) => {
                  const naComanda = comanda.itens
                    .filter((item) => item.produtoId === produto.id)
                    .reduce((soma, item) => soma + item.quantidade, 0)
                  return (
                    <button
                      key={produto.id}
                      type="button"
                      onClick={() => tocarProduto(produto)}
                      aria-label={`Adicionar ${produto.nome}, ${formatarPreco(produto.precoCentavos)}`}
                      className="relative flex min-h-20 flex-col items-start justify-between gap-2 rounded-xl bg-muted/50 px-4 py-3 text-left transition-colors hover:bg-muted active:bg-muted"
                    >
                      <span className="text-[15px] leading-tight font-medium">
                        {produto.nome}
                      </span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {formatarPreco(produto.precoCentavos)}
                      </span>
                      {naComanda > 0 && (
                        <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums">
                          {naComanda}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </section>
      )}

      <section className="flex flex-col gap-2" aria-label="Itens da comanda">
        <h3 className="text-sm font-medium text-muted-foreground">
          Itens · {quantidadeItens(comanda)}
        </h3>
        {comanda.itens.length === 0 ? (
          <p className="rounded-xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
            {aberta
              ? "Toque num produto acima para adicionar o primeiro item."
              : "Nenhum item nesta comanda."}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {comanda.itens.map((item) => (
              <li
                key={item.id}
                className="flex items-center gap-2 rounded-xl bg-muted/50 px-4 py-3"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-medium">
                    {item.nome}
                  </span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {formatarPreco(item.precoCentavos)} cada
                  </span>
                </div>

                {aberta ? (
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      onClick={() =>
                        atualizar(alterarQuantidade(comanda, item.id, -1))
                      }
                      aria-label={`Diminuir ${item.nome}`}
                      className="size-11 [&_svg]:size-5"
                    >
                      <HugeiconsIcon icon={MinusSignIcon} strokeWidth={2} />
                    </Button>
                    <span
                      className="w-8 text-center text-[15px] font-semibold tabular-nums"
                      aria-label={`Quantidade: ${item.quantidade}`}
                    >
                      {item.quantidade}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="icon"
                      onClick={() =>
                        atualizar(alterarQuantidade(comanda, item.id, 1))
                      }
                      aria-label={`Aumentar ${item.nome}`}
                      className="size-11 [&_svg]:size-5"
                    >
                      <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => atualizar(removerItem(comanda, item.id))}
                      aria-label={`Remover ${item.nome} da comanda`}
                      className="size-11 text-destructive hover:text-destructive [&_svg]:size-5"
                    >
                      <HugeiconsIcon icon={Delete02Icon} strokeWidth={1.8} />
                    </Button>
                  </div>
                ) : (
                  <span className="shrink-0 text-[15px] tabular-nums">
                    × {item.quantidade}
                  </span>
                )}

                <span className="w-20 shrink-0 text-right text-[15px] font-semibold tabular-nums">
                  {formatarPreco(item.precoCentavos * item.quantidade)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {aberta && (
        <>
          <div className="sticky bottom-4 mt-auto flex items-center gap-3 rounded-xl bg-background/95 p-3 shadow-sm ring-1 ring-border backdrop-blur">
            <div className="flex min-w-0 flex-1 flex-col px-1">
              <span className="text-xs text-muted-foreground">Total</span>
              <span className="truncate text-xl font-semibold tabular-nums">
                {formatarPreco(total)}
              </span>
            </div>
            <Button
              onClick={() => {
                setModoFechamento("pagar")
                setPagamento(null)
                setFecharAberto(true)
              }}
              disabled={comanda.itens.length === 0}
              className="h-12 px-6 text-base"
            >
              Fechar comanda
            </Button>
          </div>

          <Button
            type="button"
            variant="ghost"
            onClick={() => setCancelarAberto(true)}
            className="h-11 self-center px-5 text-[15px] text-destructive hover:text-destructive [&_svg]:size-5"
          >
            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.8} />
            Cancelar comanda
          </Button>
        </>
      )}

      {!aberta && (
        <div className="flex flex-col gap-2 rounded-xl bg-muted/50 px-4 py-4">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-medium">Total</span>
            <span className="text-xl font-semibold tabular-nums">
              {formatarPreco(total)}
            </span>
          </div>
          {comanda.status === "paga" && (
            <div className="flex flex-col gap-1 text-sm text-muted-foreground">
              {comanda.pagamentos.map((linha) => (
                <span
                  key={linha.forma}
                  className="flex items-center justify-between tabular-nums"
                >
                  <span>{rotuloPagamentos([linha])}</span>
                  <span>{formatarPreco(linha.valorCentavos)}</span>
                </span>
              ))}
              {comanda.trocoCentavos > 0 && (
                <span className="flex items-center justify-between tabular-nums">
                  <span>
                    Troco
                    {comanda.entregueDinheiroCentavos !== null &&
                      ` (entregou ${formatarPreco(comanda.entregueDinheiroCentavos)} em dinheiro)`}
                  </span>
                  <span>{formatarPreco(comanda.trocoCentavos)}</span>
                </span>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog open={fecharAberto} onOpenChange={setFecharAberto}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Fechar comanda de {comanda.cliente}</DialogTitle>
            <DialogDescription>
              Total de {formatarPreco(total)}. Pagar agora — pode dividir
              entre formas e calcular o troco — ou deixar no fiado.
            </DialogDescription>
          </DialogHeader>

          <div
            className="grid grid-cols-2 gap-2"
            role="radiogroup"
            aria-label="Pagar agora ou deixar no fiado"
          >
            <button
              type="button"
              role="radio"
              aria-checked={modoFechamento === "pagar"}
              onClick={() => setModoFechamento("pagar")}
              className={cn(
                "flex min-h-11 items-center justify-center rounded-xl px-4 py-3 text-[15px] font-medium transition-colors",
                modoFechamento === "pagar"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 hover:bg-muted"
              )}
            >
              Pagar agora
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={modoFechamento === "fiado"}
              onClick={() => setModoFechamento("fiado")}
              className={cn(
                "flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-3 text-[15px] font-medium transition-colors",
                modoFechamento === "fiado"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 hover:bg-muted"
              )}
            >
              <HugeiconsIcon icon={Coins01Icon} size={20} strokeWidth={1.8} />
              Fiado
            </button>
          </div>

          {modoFechamento === "pagar" ? (
            <SeletorPagamento
              key={fecharAberto ? "aberto" : "fechado"}
              valorDevidoCentavos={total}
              onMudar={setPagamento}
              idPrefixo="fechamento"
            />
          ) : (
            <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
              {formatarPreco(total)} fica a receber de {comanda.cliente} e
              aparece na tela de Fiado para baixar depois.
            </p>
          )}

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFecharAberto(false)}
              className="h-11 px-5 text-[15px]"
            >
              Voltar
            </Button>
            <Button
              type="button"
              onClick={confirmarFechamento}
              disabled={modoFechamento === "pagar" && !pagamento}
              className="h-11 px-5 text-[15px]"
            >
              {modoFechamento === "fiado"
                ? `Deixar ${formatarPreco(total)} no fiado`
                : pagamento && pagamento.trocoCentavos > 0
                  ? `Confirmar · troco ${formatarPreco(pagamento.trocoCentavos)}`
                  : `Confirmar ${formatarPreco(total)}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={cancelarAberto} onOpenChange={setCancelarAberto}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancelar esta comanda?</AlertDialogTitle>
            <AlertDialogDescription>
              A comanda de {comanda.cliente}
              {total > 0 ? `, com ${formatarPreco(total)} em itens,` : ""}{" "}
              é apagada de vez e não entra no caixa nem no fiado.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="h-11 px-5 text-[15px]">
              Voltar
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={confirmarCancelamento}
              className="h-11 px-5 text-[15px]"
            >
              Cancelar comanda
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
