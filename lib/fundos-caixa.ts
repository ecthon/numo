/**
 * Fundo de troco inicial (abertura de caixa): o dinheiro em espécie
 * que já está na gaveta quando o dia começa, contado e lançado a
 * cada abertura — não é valor fixo.
 *
 * Um fundo por dia local. Lançar de novo no mesmo dia corrige o
 * valor, guardando quando foi lançado e quando foi corrigido. Zero é
 * um lançamento válido ("abri sem fundo") e é diferente de não ter
 * lançado nada naquele dia.
 *
 * O fundo nunca é receita: não entra no Recebido, na quebra por
 * forma, no ticket médio nem no Saldo do dia. Ele só compõe o
 * "Dinheiro esperado na gaveta" daquele dia.
 */
export interface FundoCaixa {
  /** Dia local a que o fundo pertence: "2026-12-23". */
  dia: string
  valorCentavos: number
  /** Quando foi lançado (pode ser depois do dia do fundo, retroativo). */
  lancadoEm: string
  /** Última correção do valor; null se nunca foi corrigido. */
  corrigidoEm: string | null
}

/** "2026-12-23" é uma chave de dia de verdade (data que existe)? */
export function ehChaveDiaValida(valor: unknown): valor is string {
  if (typeof valor !== "string") return false
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  if (!partes) return false
  const ano = Number(partes[1])
  const mes = Number(partes[2])
  const dia = Number(partes[3])
  const data = new Date(ano, mes - 1, dia)
  return (
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia
  )
}

/** O fundo lançado para aquele dia, ou null se ninguém lançou. */
export function fundoDoDia(
  fundos: FundoCaixa[],
  chaveDia: string
): FundoCaixa | null {
  return fundos.find((fundo) => fundo.dia === chaveDia) ?? null
}

/**
 * Lança (ou corrige) o fundo de um dia. Correção preserva o
 * `lancadoEm` original e marca `corrigidoEm`; os fundos dos outros
 * dias ficam como estão. Lista ordenada por dia.
 */
export function lancarFundo(
  fundos: FundoCaixa[],
  chaveDia: string,
  valorCentavos: number,
  agora: Date = new Date()
): FundoCaixa[] {
  const existente = fundoDoDia(fundos, chaveDia)
  const fundo: FundoCaixa = existente
    ? {
        ...existente,
        valorCentavos,
        corrigidoEm: agora.toISOString(),
      }
    : {
        dia: chaveDia,
        valorCentavos,
        lancadoEm: agora.toISOString(),
        corrigidoEm: null,
      }
  return [
    ...fundos.filter((item) => item.dia !== chaveDia),
    fundo,
  ].sort((a, b) => a.dia.localeCompare(b.dia))
}

/** Valida o valor digitado; retorna o erro ou null (zero é válido). */
export function validarValorFundo(
  valorCentavos: number | null
): string | null {
  if (valorCentavos === null) {
    return "Informe um valor válido, ex.: 50,00. Se abriu sem fundo, lance 0."
  }
  if (!Number.isInteger(valorCentavos) || valorCentavos < 0) {
    return "O fundo não pode ser negativo."
  }
  return null
}
