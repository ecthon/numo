import { totalComanda, type Comanda } from "./comandas"
import type { FormaPagamento, PagamentoAplicado } from "./pagamentos"
import type { PagamentoFiado } from "./fiado"
import { fundoDoDia, type FundoCaixa } from "./fundos-caixa"
import type { LancamentoSaidaCaixa } from "./lancamentos-caixa"

export interface TotalFormaPagamento {
  quantidade: number
  totalCentavos: number
}

/**
 * Um movimento do caixa: comanda fechada no dia, pagamento de fiado
 * recebido no dia ou saída lançada no dia (retirada/despesa). O
 * pagamento de fiado entra no caixa do dia em que o cliente acertou,
 * não no dia em que a comanda fechou. A saída não diminui o Recebido:
 * a venda aconteceu, o dinheiro só saiu depois.
 */
export type MovimentoCaixa =
  | {
      tipo: "comanda"
      comanda: Comanda
      ocorridoEm: string
      totalCentavos: number
    }
  | {
      tipo: "pagamento-fiado"
      pagamento: PagamentoFiado
      ocorridoEm: string
      totalCentavos: number
    }
  | {
      tipo: "saida-caixa"
      lancamento: LancamentoSaidaCaixa
      ocorridoEm: string
      totalCentavos: number
    }

export interface ResumoCaixa {
  /** Movimentos do dia, do mais recente pro mais antigo. */
  movimentos: MovimentoCaixa[]
  /**
   * Dinheiro que entrou no dia: comandas pagas mais pagamentos de
   * fiado recebidos no dia.
   */
  recebidoCentavos: number
  /** Parte do recebido que veio de pagamentos de fiado. */
  recebidoFiadoCentavos: number
  porForma: Record<FormaPagamento, TotalFormaPagamento>
  /**
   * Soma das comandas fechadas em fiado no dia. Não é dinheiro que
   * entrou: é valor a receber, gerado naquele dia.
   */
  fiadoGeradoCentavos: number
  /** Saídas do dia (retiradas + despesas); não mexem no Recebido. */
  saidasCentavos: number
  saidasRetiradaCentavos: number
  saidasDespesaCentavos: number
  /** Parte das saídas que saiu em espécie (mexe na gaveta). */
  saidasDinheiroCentavos: number
  quantidadeSaidas: number
  /** Recebido menos saídas do dia. O fundo não entra aqui. */
  saldoDiaCentavos: number
  /**
   * Fundo de troco lançado para o dia, em centavos; null = ninguém
   * lançou (diferente de lançar zero, "abri sem fundo"). O fundo não
   * é receita: não mexe em recebido, quebra por forma, ticket médio
   * nem saldo do dia.
   */
  fundoCentavos: number | null
  /** Dinheiro aplicado recebido no dia (parte da gaveta). */
  dinheiroRecebidoCentavos: number
  /**
   * Fundo inicial do dia + dinheiro aplicado recebido − saídas em
   * dinheiro. Sem fundo lançado, é só o movimento do dia (e a tela
   * avisa) — pode ficar negativo se retirar antes de vender.
   */
  dinheiroGavetaCentavos: number
  quantidadePagas: number
  quantidadePagamentosFiado: number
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

function noDiaLocal(iso: string | null, chaveDia: string): boolean {
  if (iso === null) return false
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return false
  return chaveDiaLocal(data) === chaveDia
}

/** Movimentos do caixa do dia, do mais recente pro mais antigo. */
export function movimentosDoDia(
  comandas: Comanda[],
  dia: Date,
  pagamentosFiado: PagamentoFiado[] = [],
  lancamentosCaixa: LancamentoSaidaCaixa[] = []
): MovimentoCaixa[] {
  const chaveDia = chaveDiaLocal(dia)
  const movimentos: MovimentoCaixa[] = []

  for (const comanda of comandas) {
    if (comanda.status === "aberta") continue
    if (!noDiaLocal(comanda.fechadaEm, chaveDia)) continue
    movimentos.push({
      tipo: "comanda",
      comanda,
      ocorridoEm: comanda.fechadaEm as string,
      totalCentavos: totalComanda(comanda),
    })
  }
  for (const pagamento of pagamentosFiado) {
    if (!noDiaLocal(pagamento.pagoEm, chaveDia)) continue
    movimentos.push({
      tipo: "pagamento-fiado",
      pagamento,
      ocorridoEm: pagamento.pagoEm,
      totalCentavos: pagamento.valorCentavos,
    })
  }

  for (const lancamento of lancamentosCaixa) {
    if (!noDiaLocal(lancamento.criadoEm, chaveDia)) continue
    movimentos.push({
      tipo: "saida-caixa",
      lancamento,
      ocorridoEm: lancamento.criadoEm,
      totalCentavos: lancamento.valorCentavos,
    })
  }

  return movimentos.sort((a, b) => b.ocorridoEm.localeCompare(a.ocorridoEm))
}

export function resumirCaixa(
  comandas: Comanda[],
  dia: Date,
  pagamentosFiado: PagamentoFiado[] = [],
  lancamentosCaixa: LancamentoSaidaCaixa[] = [],
  fundosCaixa: FundoCaixa[] = []
): ResumoCaixa {
  const movimentos = movimentosDoDia(
    comandas,
    dia,
    pagamentosFiado,
    lancamentosCaixa
  )
  const porForma: Record<FormaPagamento, TotalFormaPagamento> = {
    pix: { quantidade: 0, totalCentavos: 0 },
    cartao: { quantidade: 0, totalCentavos: 0 },
    dinheiro: { quantidade: 0, totalCentavos: 0 },
  }

  let recebidoCentavos = 0
  let recebidoFiadoCentavos = 0
  let recebidoComandasCentavos = 0
  let fiadoGeradoCentavos = 0
  let quantidadePagas = 0
  let quantidadePagamentosFiado = 0
  let quantidadeFiado = 0
  let quantidadeFechadas = 0
  let saidasCentavos = 0
  let saidasRetiradaCentavos = 0
  let saidasDespesaCentavos = 0
  let saidasDinheiroCentavos = 0
  let quantidadeSaidas = 0

  function somarPorForma(pagamentos: PagamentoAplicado[]) {
    for (const pagamento of pagamentos) {
      porForma[pagamento.forma].quantidade += 1
      porForma[pagamento.forma].totalCentavos += pagamento.valorCentavos
    }
  }

  for (const movimento of movimentos) {
    const total = movimento.totalCentavos
    if (movimento.tipo === "pagamento-fiado") {
      // Dinheiro que entrou hoje, mesmo a comanda sendo de outro dia.
      // Só o aplicado por forma conta; troco não é receita.
      recebidoCentavos += total
      recebidoFiadoCentavos += total
      quantidadePagamentosFiado += 1
      somarPorForma(movimento.pagamento.pagamentos)
      continue
    }
    if (movimento.tipo === "saida-caixa") {
      // Saída não é venda negativa: Recebido e quebra por forma de
      // vendas ficam intactos; ela entra só nas saídas/saldo/gaveta.
      saidasCentavos += total
      quantidadeSaidas += 1
      if (movimento.lancamento.tipo === "retirada") {
        saidasRetiradaCentavos += total
      } else {
        saidasDespesaCentavos += total
      }
      if (movimento.lancamento.forma === "dinheiro") {
        saidasDinheiroCentavos += total
      }
      continue
    }
    quantidadeFechadas += 1
    const { comanda } = movimento
    if (comanda.status === "paga") {
      recebidoCentavos += total
      recebidoComandasCentavos += total
      quantidadePagas += 1
      // Pagamento dividido soma cada linha na sua forma; troco fora.
      somarPorForma(comanda.pagamentos)
    } else if (comanda.status === "fiado") {
      fiadoGeradoCentavos += total
      quantidadeFiado += 1
    }
  }

  const abertas = comandas.filter((comanda) => comanda.status === "aberta")
  const fundo = fundoDoDia(fundosCaixa, chaveDiaLocal(dia))

  return {
    movimentos,
    recebidoCentavos,
    recebidoFiadoCentavos,
    porForma,
    fiadoGeradoCentavos,
    saidasCentavos,
    saidasRetiradaCentavos,
    saidasDespesaCentavos,
    saidasDinheiroCentavos,
    quantidadeSaidas,
    saldoDiaCentavos: recebidoCentavos - saidasCentavos,
    fundoCentavos: fundo ? fundo.valorCentavos : null,
    dinheiroRecebidoCentavos: porForma.dinheiro.totalCentavos,
    dinheiroGavetaCentavos:
      (fundo ? fundo.valorCentavos : 0) +
      porForma.dinheiro.totalCentavos -
      saidasDinheiroCentavos,
    quantidadePagas,
    quantidadePagamentosFiado,
    quantidadeFiado,
    quantidadeFechadas,
    // Ticket médio é das comandas pagas; pagamento de fiado não entra.
    ticketMedioCentavos:
      quantidadePagas > 0
        ? Math.round(recebidoComandasCentavos / quantidadePagas)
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
