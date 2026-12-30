"use client"

import * as React from "react"
import Link from "next/link"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  ArrowLeft01Icon,
  CheckmarkCircle01Icon,
  FlashIcon,
  MinusSignIcon,
  PackageIcon,
} from "@hugeicons/core-free-icons"

import { CampoBusca } from "@/components/campo-busca"
import { EstadoVazio } from "@/components/estado-vazio"
import {
  FiltroCategorias,
  type FiltroCategoria,
} from "@/components/filtro-categorias"
import { SeletorPagamento } from "@/components/seletor-pagamento"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { ItemComanda } from "@/lib/comandas"
import { atualizarEstado, useDados } from "@/lib/dados-cliente"
import { PRODUTOS_VAZIOS, VENDAS_AVULSAS_VAZIAS } from "@/lib/estado"
import { formatarPreco } from "@/lib/formatacao"
import {
  rotuloPagamentos,
  type PagamentoRecebido,
} from "@/lib/pagamentos"
import { CATEGORIAS, type Produto } from "@/lib/produtos"
import { semAcento } from "@/lib/texto"
import {
  adicionarItemVenda,
  alterarQuantidadeVenda,
  criarVendaAvulsa,
  totalItensVenda,
  type VendaAvulsa,
} from "@/lib/vendas-avulsas"
import { cn } from "@/lib/utils"

type Etapa = "itens" | "pagamento" | "sucesso"

/**
 * Venda rápida: vender sem abrir comanda. Toca nos produtos, escolhe
 * o pagamento (dividido e troco, igual ao fechamento de comanda) e
 * confirma — entra direto no Caixa como venda avulsa, sem comanda,
 * sem fiado e sem entrar no PDF de comandas. Cancelar no meio não
 * registra nada; depois de confirmar, dá pra emendar outra venda.
 */
export function DialogoVendaRapida({
  aberto,
  onAbertoChange,
}: {
  aberto: boolean
  onAbertoChange: (aberto: boolean) => void
}) {
  const { estado } = useDados()
  const produtos = estado?.produtos ?? PRODUTOS_VAZIOS
  const vendasAvulsas = estado?.vendasAvulsas ?? VENDAS_AVULSAS_VAZIAS

  const [etapa, setEtapa] = React.useState<Etapa>("itens")
  const [itens, setItens] = React.useState<ItemComanda[]>([])
  const [busca, setBusca] = React.useState("")
  const [filtro, setFiltro] = React.useState<FiltroCategoria>("Todas")
  const [pagamento, setPagamento] =
    React.useState<PagamentoRecebido | null>(null)
  const [ultimaVenda, setUltimaVenda] = React.useState<VendaAvulsa | null>(
    null
  )

  function limpar() {
    setEtapa("itens")
    setItens([])
    setBusca("")
    setFiltro("Todas")
    setPagamento(null)
    setUltimaVenda(null)
  }

  function mudarAberto(novoAberto: boolean) {
    // Abrir sempre começa uma venda nova; fechar no meio descarta o
    // carrinho sem registrar nada.
    if (novoAberto) limpar()
    onAbertoChange(novoAberto)
  }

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
  const termo = semAcento(busca.trim())
  const produtosVisiveis = ativos.filter(
    (produto) =>
      (filtro === "Todas" || produto.categoria === filtro) &&
      (!termo || semAcento(produto.nome).includes(termo))
  )
  const total = totalItensVenda(itens)
  const quantidade = itens.reduce((soma, item) => soma + item.quantidade, 0)

  function tocarProduto(produto: Produto) {
    setItens((atuais) => adicionarItemVenda(atuais, produto))
  }

  function confirmarVenda() {
    if (!pagamento || itens.length === 0) return
    const venda = criarVendaAvulsa(itens, pagamento)
    atualizarEstado({ vendasAvulsas: [...vendasAvulsas, venda] })
    setUltimaVenda(venda)
    setEtapa("sucesso")
  }

  return (
    <Dialog open={aberto} onOpenChange={mudarAberto}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HugeiconsIcon
              icon={FlashIcon}
              size={20}
              strokeWidth={1.8}
              className="text-lime-700"
            />
            Venda rápida
          </DialogTitle>
          <DialogDescription>
            {etapa === "sucesso"
              ? "Venda registrada no Caixa, sem abrir comanda."
              : "Venda sem comanda: toque nos itens, escolha o pagamento e confirme. Cai direto no Caixa."}
          </DialogDescription>
        </DialogHeader>

        {etapa === "sucesso" && ultimaVenda ? (
          <div className="flex flex-col items-center gap-3 py-4 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-lime-100 text-lime-700">
              <HugeiconsIcon
                icon={CheckmarkCircle01Icon}
                size={30}
                strokeWidth={1.6}
              />
            </span>
            <p className="text-lg font-medium">
              {formatarPreco(totalItensVenda(ultimaVenda.itens))} ·{" "}
              {rotuloPagamentos(ultimaVenda.pagamentos)}
            </p>
            <p className="text-sm text-muted-foreground">
              {ultimaVenda.itens
                .map((item) => `${item.quantidade}× ${item.nome}`)
                .join(", ")}
              {ultimaVenda.trocoCentavos > 0 &&
                ` · troco de ${formatarPreco(ultimaVenda.trocoCentavos)}`}
            </p>
          </div>
        ) : ativos.length === 0 ? (
          <EstadoVazio
            icone={PackageIcon}
            titulo="Nenhum produto ativo"
            texto="Ative ou cadastre produtos para vender."
            className="py-10"
          >
            <Button
              nativeButton={false}
              render={<Link href="/produtos" />}
              onClick={() => onAbertoChange(false)}
              className="h-11 px-5 text-[15px]"
            >
              Ir para Produtos
            </Button>
          </EstadoVazio>
        ) : etapa === "itens" ? (
          <div className="flex flex-col gap-3">
            <CampoBusca
              valor={busca}
              onMudar={setBusca}
              placeholder="Buscar produto…"
              ariaLabel="Buscar produto para a venda rápida"
            />
            {categoriasPresentes.length > 1 && (
              <FiltroCategorias
                categorias={categoriasPresentes}
                filtro={filtro}
                onMudar={setFiltro}
                ariaLabel="Filtrar produtos por categoria"
              />
            )}
            {produtosVisiveis.length === 0 ? (
              <p className="rounded-xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">
                Nenhum produto bate com essa busca.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {produtosVisiveis.map((produto) => {
                  const noCarrinho = itens
                    .filter((item) => item.produtoId === produto.id)
                    .reduce((soma, item) => soma + item.quantidade, 0)
                  return (
                    <button
                      key={produto.id}
                      type="button"
                      onClick={() => tocarProduto(produto)}
                      aria-label={`Adicionar ${produto.nome}, ${formatarPreco(produto.precoCentavos)}`}
                      className={cn(
                        "relative flex min-h-20 flex-col items-start justify-between gap-2 rounded-xl px-4 py-3 text-left transition-colors",
                        noCarrinho > 0
                          ? "bg-lime-100 hover:bg-lime-100 active:bg-lime-200"
                          : "bg-muted/50 hover:bg-muted active:bg-muted"
                      )}
                    >
                      <span className="text-[15px] leading-tight font-medium">
                        {produto.nome}
                      </span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {formatarPreco(produto.precoCentavos)}
                      </span>
                      {noCarrinho > 0 && (
                        <span className="absolute top-2 right-2 flex size-6 items-center justify-center rounded-full bg-lime-300 text-xs font-semibold text-neutral-900 tabular-nums">
                          {noCarrinho}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}

            {itens.length > 0 && (
              <ul
                className="flex flex-col gap-2"
                aria-label="Itens da venda"
              >
                {itens.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center gap-2 rounded-xl bg-muted/50 px-4 py-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                      {item.nome}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="secondary"
                        size="icon"
                        onClick={() =>
                          setItens((atuais) =>
                            alterarQuantidadeVenda(atuais, item.id, -1)
                          )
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
                          setItens((atuais) =>
                            alterarQuantidadeVenda(atuais, item.id, 1)
                          )
                        }
                        aria-label={`Aumentar ${item.nome}`}
                        className="size-11 [&_svg]:size-5"
                      >
                        <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
                      </Button>
                    </div>
                    <span className="w-20 shrink-0 text-right text-[15px] font-semibold tabular-nums">
                      {formatarPreco(item.precoCentavos * item.quantidade)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="rounded-xl bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
              {itens
                .map((item) => `${item.quantidade}× ${item.nome}`)
                .join(", ")}{" "}
              — total de{" "}
              <strong className="text-foreground">
                {formatarPreco(total)}
              </strong>
              . Pode dividir entre formas e calcular o troco.
            </p>
            <SeletorPagamento
              key={aberto ? "aberto" : "fechado"}
              valorDevidoCentavos={total}
              onMudar={setPagamento}
              idPrefixo="venda-rapida"
            />
          </div>
        )}

        {etapa === "sucesso" ? (
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onAbertoChange(false)}
              className="h-11 px-5 text-[15px]"
            >
              Fechar
            </Button>
            <Button
              type="button"
              onClick={limpar}
              className="h-11 px-5 text-[15px] [&_svg]:size-5"
            >
              <HugeiconsIcon icon={FlashIcon} strokeWidth={1.8} />
              Nova venda rápida
            </Button>
          </DialogFooter>
        ) : (
          ativos.length > 0 && (
            <DialogFooter className="items-center gap-2 sm:justify-between">
              <div className="flex flex-col px-1">
                <span className="text-xs text-muted-foreground">
                  {quantidade === 0
                    ? "Total"
                    : `Total · ${quantidade} ${quantidade === 1 ? "item" : "itens"}`}
                </span>
                <span className="w-fit rounded-lg bg-lime-300 px-2 text-xl font-semibold text-neutral-900 tabular-nums">
                  {formatarPreco(total)}
                </span>
              </div>
              <div className="flex gap-2">
                {etapa === "itens" ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => onAbertoChange(false)}
                      className="h-11 px-5 text-[15px]"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        setPagamento(null)
                        setEtapa("pagamento")
                      }}
                      disabled={itens.length === 0}
                      className="h-11 px-5 text-[15px]"
                    >
                      Pagamento
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setEtapa("itens")}
                      className="h-11 px-5 text-[15px] [&_svg]:size-5"
                    >
                      <HugeiconsIcon
                        icon={ArrowLeft01Icon}
                        strokeWidth={1.8}
                      />
                      Itens
                    </Button>
                    <Button
                      type="button"
                      onClick={confirmarVenda}
                      disabled={!pagamento}
                      className="h-11 px-5 text-[15px]"
                    >
                      {pagamento && pagamento.trocoCentavos > 0
                        ? `Confirmar · troco ${formatarPreco(pagamento.trocoCentavos)}`
                        : `Confirmar ${formatarPreco(total)}`}
                    </Button>
                  </>
                )}
              </div>
            </DialogFooter>
          )
        )}
      </DialogContent>
    </Dialog>
  )
}
