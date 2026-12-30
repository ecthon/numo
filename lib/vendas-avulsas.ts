import { novoIdComanda, type ItemComanda } from "./comandas"
import {
  montarPagamentoRecebido,
  type PagamentoAplicado,
  type PagamentoRecebido,
} from "./pagamentos"
import type { Produto } from "./produtos"

/**
 * Venda avulsa ("venda rápida"): o cliente compra e paga na hora, sem
 * abrir comanda no nome dele. Entra direto no Caixa como venda —
 * recebido, quebra por forma, ticket médio e gaveta (só o dinheiro
 * aplicado; troco nunca é receita) — mas não é comanda: não aparece
 * na lista de comandas, não entra no PDF do dia e nunca vira fiado.
 * Fiado continua exigindo comanda no nome do cliente.
 *
 * Lançou errado? Cancela nos movimentos do Caixa: a venda fica
 * registrada como cancelada (com `canceladaEm`), visível no dia em
 * que foi lançada, e sai de todos os totais e da gaveta — o mesmo
 * padrão da comanda cancelada.
 */
export interface VendaAvulsa {
  id: string
  /** Snapshot de nome e preço, igual ao item da comanda. */
  itens: ItemComanda[]
  /** Linhas aplicadas por forma (uma no simples, várias no dividido). */
  pagamentos: PagamentoAplicado[]
  /** Quanto o cliente entregou em espécie; null se não houve troco. */
  entregueDinheiroCentavos: number | null
  /** Troco devolvido ao cliente; nunca é receita do caixa. */
  trocoCentavos: number
  criadaEm: string
  /** Quando foi cancelada; null enquanto a venda vale. */
  canceladaEm: string | null
}

export function novoIdVendaAvulsa(): string {
  return novoIdComanda()
}

/** Adiciona 1 unidade ao carrinho, com snapshot de nome e preço. */
export function adicionarItemVenda(
  itens: ItemComanda[],
  produto: Produto
): ItemComanda[] {
  const existente = itens.find(
    (item) =>
      item.produtoId === produto.id &&
      item.nome === produto.nome &&
      item.precoCentavos === produto.precoCentavos
  )
  if (existente) {
    return itens.map((item) =>
      item.id === existente.id
        ? { ...item, quantidade: item.quantidade + 1 }
        : item
    )
  }
  return [
    ...itens,
    {
      id: novoIdComanda(),
      produtoId: produto.id,
      nome: produto.nome,
      precoCentavos: produto.precoCentavos,
      quantidade: 1,
    },
  ]
}

/** Ajusta a quantidade no carrinho; chegar a zero remove a linha. */
export function alterarQuantidadeVenda(
  itens: ItemComanda[],
  itemId: string,
  delta: number
): ItemComanda[] {
  return itens
    .map((item) =>
      item.id === itemId
        ? { ...item, quantidade: item.quantidade + delta }
        : item
    )
    .filter((item) => item.quantidade > 0)
}

export function totalItensVenda(itens: ItemComanda[]): number {
  return itens.reduce(
    (soma, item) => soma + item.precoCentavos * item.quantidade,
    0
  )
}

export function totalVendaAvulsa(venda: VendaAvulsa): number {
  return totalItensVenda(venda.itens)
}

export function quantidadeItensVenda(venda: VendaAvulsa): number {
  return venda.itens.reduce((soma, item) => soma + item.quantidade, 0)
}

/** "2× Refrigerante, 1× Bombom" — resumo pros movimentos do Caixa. */
export function resumoItensVenda(venda: VendaAvulsa): string {
  return venda.itens
    .map((item) => `${item.quantidade}× ${item.nome}`)
    .join(", ")
}

export function criarVendaAvulsa(
  itens: ItemComanda[],
  pagamento: PagamentoRecebido,
  agora: Date = new Date(),
  id: string = novoIdVendaAvulsa()
): VendaAvulsa {
  const recebido = montarPagamentoRecebido(
    pagamento.pagamentos,
    pagamento.entregueDinheiroCentavos
  )
  return {
    id,
    itens,
    pagamentos: recebido.pagamentos,
    entregueDinheiroCentavos: recebido.entregueDinheiroCentavos,
    trocoCentavos: recebido.trocoCentavos,
    criadaEm: agora.toISOString(),
    canceladaEm: null,
  }
}

/**
 * Cancelar mantém a venda registrada como cancelada (visível nos
 * movimentos do dia em que foi lançada), mas ela sai do recebido, da
 * quebra por forma, do ticket médio e da gaveta. Cancelar de novo
 * não muda nada.
 */
export function cancelarVendaAvulsa(
  vendas: VendaAvulsa[],
  id: string,
  agora: Date = new Date()
): VendaAvulsa[] {
  return vendas.map((venda) =>
    venda.id === id && venda.canceladaEm === null
      ? { ...venda, canceladaEm: agora.toISOString() }
      : venda
  )
}
