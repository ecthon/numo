import {
  totalComanda,
  type Comanda,
  type FormaPagamento,
} from "./comandas"

export interface TotalFormaPagamento {
  quantidade: number
  totalCentavos: number
}

export interface ResumoCaixa {
  /** Comandas fechadas no dia, da mais recente pra mais antiga. */
  movimentos: Comanda[]
  /** Soma das comandas pagas no dia — dinheiro que entrou. */
  recebidoCentavos: number
  porForma: Record<FormaPagamento, TotalFormaPagamento>
  /**
   * Soma das comandas fechadas em fiado no dia. Não é dinheiro que
   * entrou: é valor a receber, gerado naquele dia.
   */
  fiadoGeradoCentavos: number
  quantidadePagas: number
  quantidadeFiado: number
  quantidadeFechadas: number
  /** Média das comandas pagas, em centavos; null se nenhuma foi paga. */
  ticketMedioCentavos: number | null
  /** Comandas ainda abertas agora (independe do dia selecionado). */
  abertasQuantidade: number
  abertasTotalCentavos: number
}

/** Chave do dia no fuso local do aparelho: "2026-12-22". */
export function chaveDiaLocal(data: Date): string {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, "0")
  const dia = String(data.getDate()).padStart(2, "0")
  return `${ano}-${mes}-${dia}`
}

/**
 * Desloca o dia mantendo o calendário local (virada de mês/ano e
 * horário de verão ficam por conta do construtor de Date).
 */
export function deslocarDia(data: Date, dias: number): Date {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dias)
}

function fechouNoDia(comanda: Comanda, chaveDia: string): boolean {
  if (comanda.status === "aberta" || comanda.fechadaEm === null) return false
  const fechadaEm = new Date(comanda.fechadaEm)
  if (Number.isNaN(fechadaEm.getTime())) return false
  return chaveDiaLocal(fechadaEm) === chaveDia
}

/** Movimentos do caixa do dia, do mais recente pro mais antigo. */
export function movimentosDoDia(comandas: Comanda[], dia: Date): Comanda[] {
  const chaveDia = chaveDiaLocal(dia)
  return comandas
    .filter((comanda) => fechouNoDia(comanda, chaveDia))
    .sort((a, b) => (b.fechadaEm ?? "").localeCompare(a.fechadaEm ?? ""))
}

export function resumirCaixa(comandas: Comanda[], dia: Date): ResumoCaixa {
  const movimentos = movimentosDoDia(comandas, dia)
  const porForma: Record<FormaPagamento, TotalFormaPagamento> = {
    pix: { quantidade: 0, totalCentavos: 0 },
    cartao: { quantidade: 0, totalCentavos: 0 },
    dinheiro: { quantidade: 0, totalCentavos: 0 },
  }

  let recebidoCentavos = 0
  let fiadoGeradoCentavos = 0
  let quantidadePagas = 0
  let quantidadeFiado = 0

  for (const comanda of movimentos) {
    const total = totalComanda(comanda)
    if (comanda.status === "paga") {
      recebidoCentavos += total
      quantidadePagas += 1
      if (comanda.formaPagamento !== null) {
        porForma[comanda.formaPagamento].quantidade += 1
        porForma[comanda.formaPagamento].totalCentavos += total
      }
    } else if (comanda.status === "fiado") {
      fiadoGeradoCentavos += total
      quantidadeFiado += 1
    }
  }

  const abertas = comandas.filter((comanda) => comanda.status === "aberta")

  return {
    movimentos,
    recebidoCentavos,
    porForma,
    fiadoGeradoCentavos,
    quantidadePagas,
    quantidadeFiado,
    quantidadeFechadas: movimentos.length,
    ticketMedioCentavos:
      quantidadePagas > 0
        ? Math.round(recebidoCentavos / quantidadePagas)
        : null,
    abertasQuantidade: abertas.length,
    abertasTotalCentavos: abertas.reduce(
      (soma, comanda) => soma + totalComanda(comanda),
      0
    ),
  }
}

const formatoDiaExtenso = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

/** "Terça-feira, 22 de dezembro de 2026" */
export function formatarDiaExtenso(data: Date): string {
  const texto = formatoDiaExtenso.format(data)
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}
