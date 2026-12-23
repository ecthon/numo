import {
  interpretarPagamentoSalvo,
  montarPagamentoRecebido,
  type PagamentoAplicado,
} from "./pagamentos"
import type { Produto } from "./produtos"

export type StatusComanda = "aberta" | "paga" | "fiado"

export {
  FORMAS_PAGAMENTO,
  ROTULOS_PAGAMENTO,
  rotuloPagamentos,
  type FormaPagamento,
  type PagamentoAplicado,
  type PagamentoRecebido,
} from "./pagamentos"

export interface ItemComanda {
  id: string
  produtoId: string
  /**
   * Snapshot do nome e do preço no momento em que o item entrou.
   * Mudar o cadastro depois não altera comanda já aberta.
   */
  nome: string
  precoCentavos: number
  quantidade: number
}

export interface Comanda {
  id: string
  cliente: string
  itens: ItemComanda[]
  status: StatusComanda
  /**
   * Linhas aplicadas por forma quando status é "paga" (uma linha no
   * pagamento simples, várias no dividido). Aberta/fiado: lista vazia.
   */
  pagamentos: PagamentoAplicado[]
  /** Quanto o cliente entregou em espécie; null se não houve troco. */
  entregueDinheiroCentavos: number | null
  /** Troco devolvido ao cliente; nunca é receita do caixa. */
  trocoCentavos: number
  abertaEm: string
  fechadaEm: string | null
}

export const CHAVE_COMANDAS = "numo:comandas:v1"

export function semAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
}

export function novoIdComanda(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `comanda-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function criarComanda(
  cliente: string,
  agora: Date = new Date(),
  id: string = novoIdComanda()
): Comanda {
  return {
    id,
    cliente: cliente.trim(),
    itens: [],
    status: "aberta",
    pagamentos: [],
    entregueDinheiroCentavos: null,
    trocoCentavos: 0,
    abertaEm: agora.toISOString(),
    fechadaEm: null,
  }
}

/**
 * Adiciona 1 unidade do produto, com snapshot de nome e preço.
 * Se já houver linha do mesmo produto com o mesmo snapshot, soma nela;
 * se o preço do cadastro mudou, abre uma linha nova com o preço novo.
 */
export function adicionarItem(comanda: Comanda, produto: Produto): Comanda {
  const existente = comanda.itens.find(
    (item) =>
      item.produtoId === produto.id &&
      item.nome === produto.nome &&
      item.precoCentavos === produto.precoCentavos
  )

  if (existente) {
    return {
      ...comanda,
      itens: comanda.itens.map((item) =>
        item.id === existente.id
          ? { ...item, quantidade: item.quantidade + 1 }
          : item
      ),
    }
  }

  return {
    ...comanda,
    itens: [
      ...comanda.itens,
      {
        id: novoIdComanda(),
        produtoId: produto.id,
        nome: produto.nome,
        precoCentavos: produto.precoCentavos,
        quantidade: 1,
      },
    ],
  }
}

/** Ajusta a quantidade; chegar a zero remove a linha. */
export function alterarQuantidade(
  comanda: Comanda,
  itemId: string,
  delta: number
): Comanda {
  return {
    ...comanda,
    itens: comanda.itens
      .map((item) =>
        item.id === itemId
          ? { ...item, quantidade: item.quantidade + delta }
          : item
      )
      .filter((item) => item.quantidade > 0),
  }
}

export function removerItem(comanda: Comanda, itemId: string): Comanda {
  return {
    ...comanda,
    itens: comanda.itens.filter((item) => item.id !== itemId),
  }
}

export function totalComanda(comanda: Comanda): number {
  return comanda.itens.reduce(
    (soma, item) => soma + item.precoCentavos * item.quantidade,
    0
  )
}

export function quantidadeItens(comanda: Comanda): number {
  return comanda.itens.reduce((soma, item) => soma + item.quantidade, 0)
}

export type Fechamento =
  | {
      tipo: "paga"
      pagamentos: PagamentoAplicado[]
      entregueDinheiroCentavos?: number | null
    }
  | { tipo: "fiado" }

export function fecharComanda(
  comanda: Comanda,
  fechamento: Fechamento,
  agora: Date = new Date()
): Comanda {
  if (fechamento.tipo === "fiado") {
    return {
      ...comanda,
      status: "fiado",
      pagamentos: [],
      entregueDinheiroCentavos: null,
      trocoCentavos: 0,
      fechadaEm: agora.toISOString(),
    }
  }
  const recebido = montarPagamentoRecebido(
    fechamento.pagamentos,
    fechamento.entregueDinheiroCentavos ?? null
  )
  return {
    ...comanda,
    status: "paga",
    pagamentos: recebido.pagamentos,
    entregueDinheiroCentavos: recebido.entregueDinheiroCentavos,
    trocoCentavos: recebido.trocoCentavos,
    fechadaEm: agora.toISOString(),
  }
}

export function substituirComanda(
  comandas: Comanda[],
  atualizada: Comanda
): Comanda[] {
  return comandas.map((c) => (c.id === atualizada.id ? atualizada : c))
}

/** Cancelar apaga a comanda: ela não entra nas fechadas nem no caixa. */
export function cancelarComanda(comandas: Comanda[], id: string): Comanda[] {
  return comandas.filter((c) => c.id !== id)
}

export function comandasAbertas(comandas: Comanda[]): Comanda[] {
  return comandas
    .filter((c) => c.status === "aberta")
    .sort((a, b) => a.abertaEm.localeCompare(b.abertaEm))
}

function mesmoDiaLocal(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/** Fechadas (pagas ou fiado) no dia de `agora`, da mais recente pra antiga. */
export function fechadasHoje(
  comandas: Comanda[],
  agora: Date = new Date()
): Comanda[] {
  return comandas
    .filter(
      (c) =>
        c.status !== "aberta" &&
        c.fechadaEm !== null &&
        mesmoDiaLocal(new Date(c.fechadaEm), agora)
    )
    .sort((a, b) => (b.fechadaEm ?? "").localeCompare(a.fechadaEm ?? ""))
}

/** Busca pelo nome do cliente, sem diferenciar acento nem caixa. */
export function buscarComandas(comandas: Comanda[], termo: string): Comanda[] {
  const busca = semAcento(termo.trim())
  if (!busca) return comandas
  return comandas.filter((c) => semAcento(c.cliente).includes(busca))
}

/** Comanda aberta com esse nome exato (ignorando acento/caixa), se houver. */
export function comandaAbertaComNome(
  comandas: Comanda[],
  nome: string
): Comanda | undefined {
  const alvo = semAcento(nome.trim())
  if (!alvo) return undefined
  return comandas.find(
    (c) => c.status === "aberta" && semAcento(c.cliente) === alvo
  )
}

/**
 * Nomes de clientes já usados, do mais recente pro mais antigo,
 * sem repetir (ignorando acento/caixa) — pra abrir em poucos toques.
 */
export function nomesSugeridos(comandas: Comanda[]): string[] {
  const ordenadas = [...comandas].sort((a, b) =>
    (b.fechadaEm ?? b.abertaEm).localeCompare(a.fechadaEm ?? a.abertaEm)
  )
  const vistos = new Set<string>()
  const nomes: string[] = []
  for (const comanda of ordenadas) {
    const chave = semAcento(comanda.cliente)
    if (!chave || vistos.has(chave)) continue
    vistos.add(chave)
    nomes.push(comanda.cliente)
  }
  return nomes
}

const formatoHorario = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
})

export function formatarHorario(iso: string): string {
  return formatoHorario.format(new Date(iso))
}

/* ------------------------------------------------------------------ */
/* Persistência local (mesmo padrão de lib/produtos.ts)                */
/* ------------------------------------------------------------------ */

function ehItem(valor: unknown): valor is ItemComanda {
  if (typeof valor !== "object" || valor === null) return false
  const item = valor as Record<string, unknown>
  return (
    typeof item.id === "string" &&
    typeof item.produtoId === "string" &&
    typeof item.nome === "string" &&
    typeof item.precoCentavos === "number" &&
    Number.isInteger(item.precoCentavos) &&
    typeof item.quantidade === "number" &&
    Number.isInteger(item.quantidade) &&
    item.quantidade > 0
  )
}

/**
 * Normaliza um registro salvo. Aceita o formato antigo (formaPagamento
 * única nas comandas pagas) e o novo (linhas em `pagamentos` + troco),
 * para o histórico já salvo no aparelho continuar aparecendo.
 */
function normalizarComanda(valor: unknown): Comanda | null {
  if (typeof valor !== "object" || valor === null) return null
  const c = valor as Record<string, unknown>
  if (
    typeof c.id !== "string" ||
    typeof c.cliente !== "string" ||
    !Array.isArray(c.itens) ||
    !c.itens.every(ehItem) ||
    (c.status !== "aberta" && c.status !== "paga" && c.status !== "fiado") ||
    typeof c.abertaEm !== "string" ||
    (c.fechadaEm !== null && typeof c.fechadaEm !== "string")
  ) {
    return null
  }

  const base: Comanda = {
    id: c.id,
    cliente: c.cliente,
    itens: c.itens,
    status: c.status,
    pagamentos: [],
    entregueDinheiroCentavos: null,
    trocoCentavos: 0,
    abertaEm: c.abertaEm,
    fechadaEm: c.fechadaEm as string | null,
  }
  if (c.status !== "paga") return base

  const recebido = interpretarPagamentoSalvo(c, totalComanda(base))
  if (!recebido) return null
  return {
    ...base,
    pagamentos: recebido.pagamentos,
    entregueDinheiroCentavos: recebido.entregueDinheiroCentavos,
    trocoCentavos: recebido.trocoCentavos,
  }
}

/** Lê o conteúdo bruto salvo; qualquer coisa inválida vira lista vazia. */
export function interpretarComandas(bruto: string | null): Comanda[] {
  if (bruto === null) return []
  try {
    const dados: unknown = JSON.parse(bruto)
    if (!Array.isArray(dados)) return []
    return dados
      .map(normalizarComanda)
      .filter((comanda): comanda is Comanda => comanda !== null)
  } catch {
    return []
  }
}

const ouvintes = new Set<() => void>()

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function assinarComandas(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  const aoMudarOutraAba = (evento: StorageEvent) => {
    if (evento.key === CHAVE_COMANDAS) ouvinte()
  }
  window.addEventListener("storage", aoMudarOutraAba)
  return () => {
    ouvintes.delete(ouvinte)
    window.removeEventListener("storage", aoMudarOutraAba)
  }
}

/** Snapshot bruto; no servidor é `null` (a tela mostra o estado inicial). */
export function lerComandasBruto(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_COMANDAS)
  } catch {
    return null
  }
}

export function lerComandasServidor(): string | null {
  return null
}

export function salvarComandas(comandas: Comanda[]) {
  try {
    window.localStorage.setItem(CHAVE_COMANDAS, JSON.stringify(comandas))
  } catch {
    // Aparelho sem espaço/permissão: a lista continua na tela nesta sessão.
  }
  avisar()
}
