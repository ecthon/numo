import { semAcento, totalComanda, type Comanda } from "./comandas"
import {
  interpretarPagamentoSalvo,
  montarPagamentoRecebido,
  totalPagamentos,
  type PagamentoAplicado,
} from "./pagamentos"

/**
 * Um pagamento de fiado: o cliente acertou (parte ou tudo) do que devia.
 * É registro próprio, separado da comanda — a comanda continua "fiado"
 * (foi assim que ela fechou) e o saldo é comandas em fiado menos
 * pagamentos. O pagamento entra no caixa do dia em que foi feito.
 */
export interface PagamentoFiado {
  id: string
  cliente: string
  /** Total aplicado na baixa (soma das linhas); troco não entra. */
  valorCentavos: number
  /** Linhas aplicadas por forma (uma no simples, várias no dividido). */
  pagamentos: PagamentoAplicado[]
  /** Quanto o cliente entregou em espécie; null se não houve troco. */
  entregueDinheiroCentavos: number | null
  /** Troco devolvido ao cliente; nunca é receita do caixa. */
  trocoCentavos: number
  pagoEm: string
}

export const CHAVE_FIADO = "numo:fiado:v1"

/**
 * Identidade do cliente no fiado: o nome normalizado, para "João",
 * "joao" e " JOÃO " caírem no mesmo saldo.
 */
export function chaveCliente(nome: string): string {
  return semAcento(nome.trim()).replace(/\s+/g, " ")
}

export interface ClienteFiado {
  chave: string
  /** Grafia mais recente do nome (comanda ou pagamento mais novo). */
  nome: string
  /** Comandas em fiado menos pagamentos; zero = quitado. */
  saldoCentavos: number
  totalFiadoCentavos: number
  totalPagoCentavos: number
  /** Comandas fechadas em fiado, da mais recente pra mais antiga. */
  comandas: Comanda[]
  /** Pagamentos já feitos, do mais recente pro mais antigo. */
  pagamentos: PagamentoFiado[]
  /** Fechamento da comanda em fiado mais antiga (desde quando deve). */
  desdeEm: string | null
}

/**
 * Agrupa comandas em fiado e pagamentos por cliente. Inclui quem já
 * quitou (saldo zero) — a tela filtra quem ainda deve. Ordena pelo
 * maior saldo; em empate, pela dívida mais antiga.
 */
export function agruparFiado(
  comandas: Comanda[],
  pagamentos: PagamentoFiado[]
): ClienteFiado[] {
  const porCliente = new Map<
    string,
    {
      nome: string
      nomeEm: string
      comandas: Comanda[]
      pagamentos: PagamentoFiado[]
    }
  >()

  function garantir(cliente: string, em: string) {
    const chave = chaveCliente(cliente)
    let grupo = porCliente.get(chave)
    if (!grupo) {
      grupo = { nome: cliente.trim(), nomeEm: em, comandas: [], pagamentos: [] }
      porCliente.set(chave, grupo)
    } else if (em >= grupo.nomeEm) {
      // Grafia mais recente vence na exibição.
      grupo.nome = cliente.trim()
      grupo.nomeEm = em
    }
    return grupo
  }

  for (const comanda of comandas) {
    if (comanda.status !== "fiado") continue
    garantir(comanda.cliente, comanda.fechadaEm ?? comanda.abertaEm).comandas.push(
      comanda
    )
  }
  for (const pagamento of pagamentos) {
    // Pagamento de quem não tem comanda em fiado não vira devedor;
    // só entra se o cliente tiver fiado registrado.
    const grupo = porCliente.get(chaveCliente(pagamento.cliente))
    if (!grupo) continue
    if (pagamento.pagoEm >= grupo.nomeEm) {
      grupo.nome = pagamento.cliente.trim()
      grupo.nomeEm = pagamento.pagoEm
    }
    grupo.pagamentos.push(pagamento)
  }

  const clientes: ClienteFiado[] = []
  for (const [chave, grupo] of porCliente) {
    const comandasOrdenadas = [...grupo.comandas].sort((a, b) =>
      (b.fechadaEm ?? "").localeCompare(a.fechadaEm ?? "")
    )
    const pagamentosOrdenados = [...grupo.pagamentos].sort((a, b) =>
      b.pagoEm.localeCompare(a.pagoEm)
    )
    const totalFiadoCentavos = comandasOrdenadas.reduce(
      (soma, comanda) => soma + totalComanda(comanda),
      0
    )
    const totalPagoCentavos = pagamentosOrdenados.reduce(
      (soma, pagamento) => soma + pagamento.valorCentavos,
      0
    )
    clientes.push({
      chave,
      nome: grupo.nome,
      saldoCentavos: totalFiadoCentavos - totalPagoCentavos,
      totalFiadoCentavos,
      totalPagoCentavos,
      comandas: comandasOrdenadas,
      pagamentos: pagamentosOrdenados,
      desdeEm:
        comandasOrdenadas[comandasOrdenadas.length - 1]?.fechadaEm ?? null,
    })
  }

  return clientes.sort((a, b) => {
    if (b.saldoCentavos !== a.saldoCentavos) {
      return b.saldoCentavos - a.saldoCentavos
    }
    return (a.desdeEm ?? "").localeCompare(b.desdeEm ?? "")
  })
}

/** Quem ainda deve (saldo maior que zero), já na ordem da tela. */
export function clientesDevendo(
  comandas: Comanda[],
  pagamentos: PagamentoFiado[]
): ClienteFiado[] {
  return agruparFiado(comandas, pagamentos).filter(
    (cliente) => cliente.saldoCentavos > 0
  )
}

/** Busca devedor pelo nome, sem diferenciar acento nem caixa. */
export function buscarClientesFiado(
  clientes: ClienteFiado[],
  termo: string
): ClienteFiado[] {
  const busca = semAcento(termo.trim())
  if (!busca) return clientes
  return clientes.filter((cliente) => semAcento(cliente.nome).includes(busca))
}

/**
 * Valida o valor da baixa: maior que zero e no máximo o saldo
 * (excesso em espécie vira troco, não crédito). Retorna o erro ou null.
 */
export function validarPagamentoFiado(
  valorCentavos: number | null,
  saldoCentavos: number
): string | null {
  if (valorCentavos === null) return "Informe um valor válido, ex.: 25,00."
  if (valorCentavos <= 0) return "O valor precisa ser maior que zero."
  if (valorCentavos > saldoCentavos) {
    return "O valor é maior que o saldo devedor."
  }
  return null
}

export function novoIdPagamento(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `fiado-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function criarPagamentoFiado(
  cliente: string,
  pagamentos: PagamentoAplicado[],
  entregueDinheiroCentavos: number | null = null,
  agora: Date = new Date(),
  id: string = novoIdPagamento()
): PagamentoFiado {
  const recebido = montarPagamentoRecebido(
    pagamentos,
    entregueDinheiroCentavos
  )
  return {
    id,
    cliente: cliente.trim(),
    valorCentavos: totalPagamentos(recebido.pagamentos),
    pagamentos: recebido.pagamentos,
    entregueDinheiroCentavos: recebido.entregueDinheiroCentavos,
    trocoCentavos: recebido.trocoCentavos,
    pagoEm: agora.toISOString(),
  }
}

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
})

/** "22/12/2026" */
export function formatarData(iso: string): string {
  return formatoData.format(new Date(iso))
}

/* ------------------------------------------------------------------ */
/* Persistência local (mesmo padrão de lib/comandas.ts)                */
/* ------------------------------------------------------------------ */

/**
 * Normaliza um registro salvo. Aceita o formato antigo (formaPagamento
 * única) e o novo (linhas em `pagamentos` + troco), para o histórico
 * já salvo no aparelho continuar aparecendo.
 */
function normalizarPagamentoFiado(valor: unknown): PagamentoFiado | null {
  if (typeof valor !== "object" || valor === null) return null
  const p = valor as Record<string, unknown>
  if (
    typeof p.id !== "string" ||
    typeof p.cliente !== "string" ||
    typeof p.valorCentavos !== "number" ||
    !Number.isInteger(p.valorCentavos) ||
    p.valorCentavos <= 0 ||
    typeof p.pagoEm !== "string"
  ) {
    return null
  }
  const recebido = interpretarPagamentoSalvo(p, p.valorCentavos)
  if (!recebido) return null
  return {
    id: p.id,
    cliente: p.cliente,
    valorCentavos: p.valorCentavos,
    pagamentos: recebido.pagamentos,
    entregueDinheiroCentavos: recebido.entregueDinheiroCentavos,
    trocoCentavos: recebido.trocoCentavos,
    pagoEm: p.pagoEm,
  }
}

/** Lê o conteúdo bruto salvo; qualquer coisa inválida vira lista vazia. */
export function interpretarPagamentosFiado(
  bruto: string | null
): PagamentoFiado[] {
  if (bruto === null) return []
  try {
    const dados: unknown = JSON.parse(bruto)
    if (!Array.isArray(dados)) return []
    return dados
      .map(normalizarPagamentoFiado)
      .filter(
        (pagamento): pagamento is PagamentoFiado => pagamento !== null
      )
  } catch {
    return []
  }
}

const ouvintes = new Set<() => void>()

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function assinarFiado(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  const aoMudarOutraAba = (evento: StorageEvent) => {
    if (evento.key === CHAVE_FIADO) ouvinte()
  }
  window.addEventListener("storage", aoMudarOutraAba)
  return () => {
    ouvintes.delete(ouvinte)
    window.removeEventListener("storage", aoMudarOutraAba)
  }
}

/** Snapshot bruto; no servidor é `null` (a tela mostra o estado inicial). */
export function lerFiadoBruto(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_FIADO)
  } catch {
    return null
  }
}

export function lerFiadoServidor(): string | null {
  return null
}

export function salvarPagamentosFiado(pagamentos: PagamentoFiado[]) {
  try {
    window.localStorage.setItem(CHAVE_FIADO, JSON.stringify(pagamentos))
  } catch {
    // Aparelho sem espaço/permissão: a lista continua na tela nesta sessão.
  }
  avisar()
}
