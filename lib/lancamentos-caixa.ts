import type { FormaPagamento } from "./pagamentos"

/**
 * Saída do caixa: dinheiro que sai depois da venda, sem apagar a venda.
 * - `retirada` (sangria): sai da gaveta para comprar fora, depósito, troco…
 * - `despesa`: compra/fornecedor pago pelo caixa.
 * Nos dois casos o Recebido do dia continua sendo só o que entrou de
 * vendas e fiados recebidos; a saída aparece à parte no resumo.
 */
export type TipoSaidaCaixa = "retirada" | "despesa"

export const ROTULOS_SAIDA: Record<TipoSaidaCaixa, string> = {
  retirada: "Retirada",
  despesa: "Despesa",
}

export interface LancamentoSaidaCaixa {
  id: string
  tipo: TipoSaidaCaixa
  valorCentavos: number
  forma: FormaPagamento
  motivo: string
  criadoEm: string
}

export const CHAVE_LANCAMENTOS_CAIXA = "numo:lancamentos-caixa:v1"

const FORMAS: FormaPagamento[] = ["pix", "cartao", "dinheiro"]

/** Valida a saída; retorna os erros por campo (vazio = válido). */
export function validarSaidaCaixa(
  valorCentavos: number | null,
  motivo: string
): { valor?: string; motivo?: string } {
  const erros: { valor?: string; motivo?: string } = {}
  if (valorCentavos === null) {
    erros.valor = "Informe um valor válido, ex.: 50,00."
  } else if (valorCentavos <= 0) {
    erros.valor = "O valor precisa ser maior que zero."
  }
  if (!motivo.trim()) {
    erros.motivo = "Informe o motivo da saída."
  }
  return erros
}

export function novoIdLancamento(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }
  return `saida-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function criarLancamentoSaida(
  tipo: TipoSaidaCaixa,
  valorCentavos: number,
  forma: FormaPagamento,
  motivo: string,
  agora: Date = new Date(),
  id: string = novoIdLancamento()
): LancamentoSaidaCaixa {
  return {
    id,
    tipo,
    valorCentavos,
    forma,
    motivo: motivo.trim(),
    criadoEm: agora.toISOString(),
  }
}

/** Remove um lançamento lançado errado; os demais ficam como estão. */
export function excluirLancamentoSaida(
  lancamentos: LancamentoSaidaCaixa[],
  id: string
): LancamentoSaidaCaixa[] {
  return lancamentos.filter((lancamento) => lancamento.id !== id)
}

function normalizarLancamento(valor: unknown): LancamentoSaidaCaixa | null {
  if (typeof valor !== "object" || valor === null) return null
  const l = valor as Record<string, unknown>
  if (
    typeof l.id !== "string" ||
    (l.tipo !== "retirada" && l.tipo !== "despesa") ||
    typeof l.valorCentavos !== "number" ||
    !Number.isInteger(l.valorCentavos) ||
    l.valorCentavos <= 0 ||
    typeof l.forma !== "string" ||
    !FORMAS.includes(l.forma as FormaPagamento) ||
    typeof l.motivo !== "string" ||
    !l.motivo.trim() ||
    typeof l.criadoEm !== "string" ||
    Number.isNaN(new Date(l.criadoEm).getTime())
  ) {
    return null
  }
  return {
    id: l.id,
    tipo: l.tipo,
    valorCentavos: l.valorCentavos,
    forma: l.forma as FormaPagamento,
    motivo: l.motivo,
    criadoEm: l.criadoEm,
  }
}

/** Lê o conteúdo bruto salvo; qualquer coisa inválida vira lista vazia. */
export function interpretarLancamentosCaixa(
  bruto: string | null
): LancamentoSaidaCaixa[] {
  if (bruto === null) return []
  try {
    const dados: unknown = JSON.parse(bruto)
    if (!Array.isArray(dados)) return []
    return dados
      .map(normalizarLancamento)
      .filter(
        (lancamento): lancamento is LancamentoSaidaCaixa =>
          lancamento !== null
      )
  } catch {
    return []
  }
}

/* ------------------------------------------------------------------ */
/* Persistência local (mesmo padrão de lib/fiado.ts)                   */
/* ------------------------------------------------------------------ */

const ouvintes = new Set<() => void>()

function avisar() {
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function assinarLancamentosCaixa(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  const aoMudarOutraAba = (evento: StorageEvent) => {
    if (evento.key === CHAVE_LANCAMENTOS_CAIXA) ouvinte()
  }
  window.addEventListener("storage", aoMudarOutraAba)
  return () => {
    ouvintes.delete(ouvinte)
    window.removeEventListener("storage", aoMudarOutraAba)
  }
}

/** Snapshot bruto; no servidor é `null` (a tela mostra o estado inicial). */
export function lerLancamentosCaixaBruto(): string | null {
  try {
    return window.localStorage.getItem(CHAVE_LANCAMENTOS_CAIXA)
  } catch {
    return null
  }
}

export function lerLancamentosCaixaServidor(): string | null {
  return null
}

export function salvarLancamentosCaixa(lancamentos: LancamentoSaidaCaixa[]) {
  try {
    window.localStorage.setItem(
      CHAVE_LANCAMENTOS_CAIXA,
      JSON.stringify(lancamentos)
    )
  } catch {
    // Aparelho sem espaço/permissão: a lista continua na tela nesta sessão.
  }
  avisar()
}
