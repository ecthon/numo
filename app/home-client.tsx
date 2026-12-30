"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  ArrowRight01Icon,
  DownloadIcon,
  FlashIcon,
  ReceiptTextIcon,
  Search01Icon,
} from "@hugeicons/core-free-icons"

import { CampoBusca } from "@/components/campo-busca"
import { DialogoVendaRapida } from "@/components/venda-rapida"
import { EstadoVazio } from "@/components/estado-vazio"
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
  buscarComandas,
  comandaAbertaComNome,
  comandasAbertas,
  criarComanda,
  fechadasHoje,
  nomesSugeridos,
  quantidadeItens,
  totalComanda,
} from "@/lib/comandas"
import { formatarHorario, formatarPreco } from "@/lib/formatacao"
import { rotuloPagamentos } from "@/lib/pagamentos"
import { semAcento } from "@/lib/texto"
import { chaveDiaLocal } from "@/lib/caixa"
import { gerarPdfComandasDoDia } from "@/lib/pdf-comandas"
import { relatorioComandasDoDia } from "@/lib/relatorio-comandas"
import { atualizarEstado, useDados } from "@/lib/dados-cliente"
import {
  COMANDAS_VAZIAS,
  PAGAMENTOS_FIADO_VAZIOS,
  VENDAS_AVULSAS_VAZIAS,
} from "@/lib/estado"
import {
  resumoItensVenda,
  totalVendaAvulsa,
} from "@/lib/vendas-avulsas"
import { useMontado } from "@/hooks/use-montado"

export default function Home() {
  const router = useRouter()
  const { estado } = useDados()
  const comandas = estado?.comandas ?? COMANDAS_VAZIAS
  const pagamentosFiado = estado?.pagamentosFiado ?? PAGAMENTOS_FIADO_VAZIOS
  const vendasAvulsas = estado?.vendasAvulsas ?? VENDAS_AVULSAS_VAZIAS

  const [busca, setBusca] = React.useState("")
  const [diaPdf, setDiaPdf] = React.useState(() => chaveDiaLocal(new Date()))
  const [novaAberta, setNovaAberta] = React.useState(false)
  const [vendaRapidaAberta, setVendaRapidaAberta] = React.useState(false)
  const [nome, setNome] = React.useState("")
  const [erroNome, setErroNome] = React.useState<string | null>(null)

  const abertas = React.useMemo(() => comandasAbertas(comandas), [comandas])
  const visiveis = React.useMemo(
    () => buscarComandas(abertas, busca),
    [abertas, busca]
  )
  // "Hoje" só existe no aparelho; no servidor a lista já nasce vazia.
  const montado = useMontado()
  const fechadas = React.useMemo(
    () => (montado ? fechadasHoje(comandas) : []),
    [comandas, montado]
  )
  // Pagamento de fiado entra no recebido do dia em que o cliente acertou.
  const pagamentosHoje = React.useMemo(
    () =>
      montado
        ? pagamentosFiado
            .filter(
              (pagamento) =>
                chaveDiaLocal(new Date(pagamento.pagoEm)) ===
                chaveDiaLocal(new Date())
            )
            .sort((a, b) => b.pagoEm.localeCompare(a.pagoEm))
        : [],
    [pagamentosFiado, montado]
  )
  // Venda avulsa de hoje (cancelada não conta): o recebido da home
  // bate com o do Caixa.
  const vendasHoje = React.useMemo(
    () =>
      montado
        ? vendasAvulsas
            .filter(
              (venda) =>
                venda.canceladaEm === null &&
                chaveDiaLocal(new Date(venda.criadaEm)) ===
                  chaveDiaLocal(new Date())
            )
            .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm))
        : [],
    [vendasAvulsas, montado]
  )
  const recebidoHoje =
    fechadas
      .filter((c) => c.status === "paga")
      .reduce((soma, c) => soma + totalComanda(c), 0) +
    pagamentosHoje.reduce((soma, p) => soma + p.valorCentavos, 0) +
    vendasHoje.reduce((soma, v) => soma + totalVendaAvulsa(v), 0)
  const fiadoHoje = fechadas
    .filter((c) => c.status === "fiado")
    .reduce((soma, c) => soma + totalComanda(c), 0)

  const duplicada = comandaAbertaComNome(comandas, nome)
  const sugestoes = React.useMemo(() => {
    const termo = semAcento(nome.trim())
    return nomesSugeridos(comandas)
      .filter((sugestao) => semAcento(sugestao) !== termo)
      .filter((sugestao) => !termo || semAcento(sugestao).includes(termo))
      .slice(0, 8)
  }, [comandas, nome])

  function abrirNovaComanda(cliente: string) {
    const comanda = criarComanda(cliente)
    atualizarEstado({ comandas: [...comandas, comanda] })
    setNovaAberta(false)
    setNome("")
    setErroNome(null)
    router.push(`/comandas/${comanda.id}`)
  }

  function baixarPdfDoDia() {
    const relatorio = relatorioComandasDoDia(comandas, diaPdf)
    const bytes = gerarPdfComandasDoDia(relatorio)
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: "application/pdf",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `numo-comandas-${diaPdf}.pdf`
    link.click()
    URL.revokeObjectURL(url)
  }

  function confirmarNova(evento: React.FormEvent) {
    evento.preventDefault()
    if (!nome.trim()) {
      setErroNome("Informe o nome do cliente.")
      return
    }
    abrirNovaComanda(nome)
  }

  function tocarSugestao(sugestao: string) {
    // Se já tem comanda aberta com esse nome, mostra o aviso em vez de
    // criar outra sem querer; senão abre direto, em poucos toques.
    if (comandaAbertaComNome(comandas, sugestao)) {
      setNome(sugestao)
      setErroNome(null)
      return
    }
    abrirNovaComanda(sugestao)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold tracking-tight">Comandas</h2>
          <p className="text-sm text-muted-foreground">
            {abertas.length === 0
              ? "Nenhuma comanda aberta agora."
              : `${abertas.length} ${abertas.length === 1 ? "comanda aberta" : "comandas abertas"} · ${formatarPreco(abertas.reduce((soma, c) => soma + totalComanda(c), 0))} em aberto`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => setVendaRapidaAberta(true)}
            className="h-11 bg-lime-300 px-5 text-[15px] text-neutral-900 hover:bg-lime-300 [&_svg]:size-5"
          >
            <HugeiconsIcon icon={FlashIcon} strokeWidth={1.8} />
            Venda rápida
          </Button>
          <Button
            onClick={() => {
              setNome("")
              setErroNome(null)
              setNovaAberta(true)
            }}
            className="h-11 px-5 text-[15px] [&_svg]:size-5"
          >
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
            Nova comanda
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Label htmlFor="comandas-dia-pdf" className="text-sm">
          Comandas do dia
        </Label>
        <Input
          id="comandas-dia-pdf"
          type="date"
          value={diaPdf}
          max={chaveDiaLocal(new Date())}
          onChange={(e) => setDiaPdf(e.target.value)}
          className="h-11 w-auto text-base"
        />
        <Button
          type="button"
          variant="secondary"
          onClick={baixarPdfDoDia}
          disabled={!diaPdf}
          className="h-11 px-5 text-[15px] [&_svg]:size-5"
        >
          <HugeiconsIcon icon={DownloadIcon} strokeWidth={1.8} />
          Baixar PDF do dia
        </Button>
      </div>

      {abertas.length > 0 && (
        <CampoBusca
          valor={busca}
          onMudar={setBusca}
          placeholder="Buscar pelo nome do cliente…"
          ariaLabel="Buscar comanda pelo nome do cliente"
        />
      )}

      {abertas.length === 0 ? (
        <EstadoVazio
          icone={ReceiptTextIcon}
          titulo="Nenhuma comanda aberta"
          texto="Quando um cliente pedir, abra a comanda dele pelo nome e vá tocando nos itens."
        >
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => setVendaRapidaAberta(true)}
              className="h-11 bg-lime-300 px-5 text-[15px] text-neutral-900 hover:bg-lime-300 [&_svg]:size-5"
            >
              <HugeiconsIcon icon={FlashIcon} strokeWidth={1.8} />
              Venda rápida
            </Button>
            <Button
              onClick={() => setNovaAberta(true)}
              className="h-11 px-5 text-[15px] [&_svg]:size-5"
            >
              <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
              Nova comanda
            </Button>
          </div>
        </EstadoVazio>
      ) : visiveis.length === 0 ? (
        <EstadoVazio
          icone={Search01Icon}
          titulo="Nada encontrado"
          texto="Nenhuma comanda aberta bate com essa busca."
        >
          <Button
            variant="secondary"
            onClick={() => setBusca("")}
            className="h-11 px-5 text-[15px]"
          >
            Limpar busca
          </Button>
        </EstadoVazio>
      ) : (
        <ul className="flex flex-col gap-2">
          {visiveis.map((comanda) => (
            <li key={comanda.id}>
              <Link
                href={`/comandas/${comanda.id}`}
                className="flex min-h-16 items-center gap-3 rounded-xl bg-muted/50 px-4 py-3 transition-colors hover:bg-muted"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-[15px] font-medium">
                    {comanda.cliente}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Aberta às {formatarHorario(comanda.abertaEm)} ·{" "}
                    {quantidadeItens(comanda)}{" "}
                    {quantidadeItens(comanda) === 1 ? "item" : "itens"}
                  </span>
                </div>
                <span className="shrink-0 text-[15px] font-semibold tabular-nums">
                  {formatarPreco(totalComanda(comanda))}
                </span>
                <HugeiconsIcon
                  icon={ArrowRight01Icon}
                  size={20}
                  strokeWidth={1.8}
                  className="shrink-0 text-muted-foreground"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {(fechadas.length > 0 ||
        pagamentosHoje.length > 0 ||
        vendasHoje.length > 0) && (
        <section className="flex flex-col gap-2" aria-label="Fechadas hoje">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">
              Fechadas hoje
            </h3>
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-lime-700">
                {formatarPreco(recebidoHoje)}
              </span>{" "}
              recebidos
              {fiadoHoje > 0 && ` · ${formatarPreco(fiadoHoje)} no fiado`}
            </p>
          </div>
          <ul className="flex flex-col gap-2">
            {[
              ...fechadas.map((comanda) => ({
                chave: comanda.id,
                em: comanda.fechadaEm ?? "",
                cliente: comanda.cliente,
                selo:
                  comanda.status === "paga"
                    ? rotuloPagamentos(comanda.pagamentos)
                    : "Fiado",
                trocoCentavos: comanda.trocoCentavos,
                seloVariante:
                  comanda.status === "paga"
                    ? ("secondary" as const)
                    : ("outline" as const),
                totalCentavos: totalComanda(comanda),
              })),
              ...vendasHoje.map((venda) => ({
                chave: venda.id,
                em: venda.criadaEm,
                cliente: `Venda avulsa · ${resumoItensVenda(venda)}`,
                selo: rotuloPagamentos(venda.pagamentos),
                trocoCentavos: venda.trocoCentavos,
                seloVariante: "secondary" as const,
                totalCentavos: totalVendaAvulsa(venda),
              })),
              ...pagamentosHoje.map((pagamento) => ({
                chave: pagamento.id,
                em: pagamento.pagoEm,
                cliente: pagamento.cliente,
                selo: `Fiado pago · ${rotuloPagamentos(pagamento.pagamentos)}`,
                trocoCentavos: pagamento.trocoCentavos,
                seloVariante: "secondary" as const,
                totalCentavos: pagamento.valorCentavos,
              })),
            ]
              .sort((a, b) => b.em.localeCompare(a.em))
              .map((linha) => (
                <li
                  key={linha.chave}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-4 py-2"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="truncate text-[15px]">
                      {linha.cliente}
                    </span>
                    <Badge
                      variant={linha.seloVariante}
                      className={
                        linha.seloVariante === "secondary"
                          ? "bg-lime-200 text-neutral-900"
                          : undefined
                      }
                    >
                      {linha.selo}
                    </Badge>
                    {linha.trocoCentavos > 0 && (
                      <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                        troco {formatarPreco(linha.trocoCentavos)}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 text-sm text-muted-foreground">
                    {linha.em ? formatarHorario(linha.em) : ""}
                  </span>
                  <span className="shrink-0 text-[15px] font-medium tabular-nums">
                    {formatarPreco(linha.totalCentavos)}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}

      <p className="text-xs text-muted-foreground">
        As comandas ficam salvas neste aparelho por enquanto.
      </p>

      <DialogoVendaRapida
        aberto={vendaRapidaAberta}
        onAbertoChange={setVendaRapidaAberta}
      />

      <Dialog open={novaAberta} onOpenChange={setNovaAberta}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Nova comanda</DialogTitle>
            <DialogDescription>
              Pelo nome do cliente, como no papel.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={confirmarNova}
            className="flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-2">
              <Label htmlFor="comanda-cliente">Nome do cliente</Label>
              <Input
                id="comanda-cliente"
                value={nome}
                onChange={(e) => {
                  setNome(e.target.value)
                  setErroNome(null)
                }}
                placeholder="Ex.: Maria"
                aria-invalid={!!erroNome}
                className="h-11 text-base"
                autoComplete="off"
                autoFocus
              />
              {erroNome && (
                <p className="text-sm text-destructive">{erroNome}</p>
              )}
            </div>

            {sugestoes.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="text-sm text-muted-foreground">
                  Clientes recentes — toque para abrir:
                </span>
                <div className="flex flex-wrap gap-2">
                  {sugestoes.map((sugestao) => (
                    <Button
                      key={sugestao}
                      type="button"
                      variant="secondary"
                      onClick={() => tocarSugestao(sugestao)}
                      className="h-11 rounded-full px-4 text-[15px]"
                    >
                      {sugestao}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {duplicada && (
              <div className="flex flex-col gap-2 rounded-xl bg-muted/50 px-4 py-3">
                <p className="text-sm">
                  Já existe uma comanda aberta para{" "}
                  <strong>{duplicada.cliente}</strong>, desde às{" "}
                  {formatarHorario(duplicada.abertaEm)} (
                  {formatarPreco(totalComanda(duplicada))}).
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => router.push(`/comandas/${duplicada.id}`)}
                  className="h-11 px-5 text-[15px]"
                >
                  Abrir a existente
                </Button>
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setNovaAberta(false)}
                className="h-11 px-5 text-[15px]"
              >
                Cancelar
              </Button>
              <Button type="submit" className="h-11 px-5 text-[15px]">
                {duplicada ? "Abrir outra comanda" : "Abrir comanda"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
