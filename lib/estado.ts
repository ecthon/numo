import type { AjusteEspecie } from "./ajustes-especie"
import type { Comanda, ItemComanda } from "./comandas"
import { ehChaveDiaValida, type FundoCaixa } from "./fundos-caixa"
import type { PagamentoFiado } from "./fiado"
import type { LancamentoSaidaCaixa } from "./lancamentos-caixa"
import {
  ehFormaPagamento,
  ehPagamentoAplicado,
  montarPagamentoRecebido,
  totalPagamentos,
  validarPagamentoRecebido,
  type PagamentoAplicado,
} from "./pagamentos"
import { CATEGORIAS, PRODUTOS_INICIAIS, type Produto } from "./produtos"
import type { VendaAvulsa } from "./vendas-avulsas"

/**
 * Estado completo do Numo — as coleções que vivem no banco SQLite
 * local (Fase 1; fundo de troco e ajustes de espécie entraram
 * depois, já no banco).
 * É também o conteúdo do arquivo de backup exportável, base do
 * backup na nuvem da Fase 2.
 */
export interface EstadoNumo {
  produtos: Produto[]
  comandas: Comanda[]
  pagamentosFiado: PagamentoFiado[]
  lancamentosCaixa: LancamentoSaidaCaixa[]
  fundosCaixa: FundoCaixa[]
  ajustesEspecie: AjusteEspecie[]
  vendasAvulsas: VendaAvulsa[]
}

/** Metadados do banco local que acompanham o estado (revisão, origem…). */
export interface MetaBanco {
  caminho: string
  versaoSchema: number
  /** false = banco recém-criado, aguardando migração ou seed. */
  inicializado: boolean
  /** 'migracao' (veio do navegador), 'seed' (primeira abertura) ou 'importacao'. */
  origem: string | null
  criadoEm: string | null
  inicializadoEm: string | null
  revisao: number
}

/** Listas vazias estáveis (referência constante para as telas). */
export const PRODUTOS_VAZIOS: Produto[] = []
export const COMANDAS_VAZIAS: Comanda[] = []
export const PAGAMENTOS_FIADO_VAZIOS: PagamentoFiado[] = []
export const LANCAMENTOS_VAZIOS: LancamentoSaidaCaixa[] = []
export const FUNDOS_VAZIOS: FundoCaixa[] = []
export const AJUSTES_ESPECIE_VAZIOS: AjusteEspecie[] = []
export const VENDAS_AVULSAS_VAZIAS: VendaAvulsa[] = []

export const ESTADO_VAZIO: EstadoNumo = {
  produtos: [],
  comandas: [],
  pagamentosFiado: [],
  lancamentosCaixa: [],
  fundosCaixa: [],
  ajustesEspecie: [],
  vendasAvulsas: [],
}

/** Alguma coleção tem registro? (Estado totalmente vazio não migra.) */
export function temConteudo(estado: EstadoNumo): boolean {
  return (
    estado.produtos.length > 0 ||
    estado.comandas.length > 0 ||
    estado.pagamentosFiado.length > 0 ||
    estado.lancamentosCaixa.length > 0 ||
    estado.fundosCaixa.length > 0 ||
    estado.ajustesEspecie.length > 0 ||
    estado.vendasAvulsas.length > 0
  )
}

/**
 * O estado é só o seed de exemplo, intocado? Só os 5 produtos
 * semeados, exatamente como nasceram, e nenhuma comanda, pagamento
 * de fiado ou lançamento. É a rede de segurança da migração: banco
 * assim ainda pode receber os dados antigos do navegador (ex.: a
 * primeira abertura foi por 127.0.0.1, origem diferente de
 * localhost, e semeou antes de ver os dados reais). Qualquer
 * diferença — preço editado, produto a mais ou a menos, qualquer
 * registro — já é dado real e não é substituído.
 */
export function ehEstadoSomenteSeed(estado: EstadoNumo): boolean {
  if (
    estado.comandas.length > 0 ||
    estado.pagamentosFiado.length > 0 ||
    estado.lancamentosCaixa.length > 0 ||
    estado.fundosCaixa.length > 0 ||
    estado.ajustesEspecie.length > 0 ||
    estado.vendasAvulsas.length > 0 ||
    estado.produtos.length !== PRODUTOS_INICIAIS.length
  ) {
    return false
  }
  return estado.produtos.every((produto, indice) => {
    const seed = PRODUTOS_INICIAIS[indice]
    return (
      produto.id === seed.id &&
      produto.nome === seed.nome &&
      produto.precoCentavos === seed.precoCentavos &&
      produto.categoria === seed.categoria &&
      produto.ativo === seed.ativo
    )
  })
}

export const FORMATO_BACKUP = "numo-backup"
/**
 * Versão atual do backup. A v2 incluiu os fundos de troco, a v3 os
 * ajustes de espécie, a v4 as comandas canceladas registradas e a
 * v5 as vendas avulsas (venda rápida); backups v1–v4 continuam
 * importáveis.
 */
export const VERSAO_BACKUP = 5
const VERSOES_BACKUP_SUPORTADAS = [1, 2, 3, 4, VERSAO_BACKUP]

export interface BackupNumo {
  formato: typeof FORMATO_BACKUP
  versao: typeof VERSAO_BACKUP
  exportadoEm: string
  dados: EstadoNumo
}

export function montarBackup(
  estado: EstadoNumo,
  agora: Date = new Date()
): BackupNumo {
  return {
    formato: FORMATO_BACKUP,
    versao: VERSAO_BACKUP,
    exportadoEm: agora.toISOString(),
    dados: estado,
  }
}

type ResultadoValidacao =
  | { ok: true; estado: EstadoNumo }
  | { ok: false; erro: string }

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
}

function textoNaoVazio(valor: unknown): valor is string {
  return typeof valor === "string" && valor.trim().length > 0
}

function inteiroPositivo(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isInteger(valor) && valor > 0
}

function dataValida(valor: unknown): valor is string {
  return typeof valor === "string" && !Number.isNaN(new Date(valor).getTime())
}

function idsUnicos(itens: { id: string }[]): boolean {
  return new Set(itens.map((item) => item.id)).size === itens.length
}

function validarProdutos(valor: unknown): Produto[] | null {
  if (!Array.isArray(valor)) return null
  const produtos: Produto[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    if (
      !textoNaoVazio(bruto.id) ||
      !textoNaoVazio(bruto.nome) ||
      !inteiroPositivo(bruto.precoCentavos) ||
      typeof bruto.categoria !== "string" ||
      !(CATEGORIAS as readonly string[]).includes(bruto.categoria) ||
      typeof bruto.ativo !== "boolean"
    ) {
      return null
    }
    produtos.push({
      id: bruto.id,
      nome: bruto.nome.trim(),
      precoCentavos: bruto.precoCentavos,
      categoria: bruto.categoria as Produto["categoria"],
      ativo: bruto.ativo,
    })
  }
  return idsUnicos(produtos) ? produtos : null
}

function validarItens(valor: unknown): ItemComanda[] | null {
  if (!Array.isArray(valor)) return null
  const itens: ItemComanda[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    if (
      !textoNaoVazio(bruto.id) ||
      !textoNaoVazio(bruto.produtoId) ||
      !textoNaoVazio(bruto.nome) ||
      !inteiroPositivo(bruto.precoCentavos) ||
      !inteiroPositivo(bruto.quantidade)
    ) {
      return null
    }
    itens.push({
      id: bruto.id,
      produtoId: bruto.produtoId,
      nome: bruto.nome.trim(),
      precoCentavos: bruto.precoCentavos,
      quantidade: bruto.quantidade,
    })
  }
  return idsUnicos(itens) ? itens : null
}

/**
 * Valida as linhas de pagamento contra o devido e devolve o registro
 * normalizado (ordem canônica, troco recalculado). Null se inválido.
 */
function validarPagamentos(
  bruto: Record<string, unknown>,
  devidoCentavos: number
): {
  pagamentos: PagamentoAplicado[]
  entregueDinheiroCentavos: number | null
  trocoCentavos: number
} | null {
  if (!Array.isArray(bruto.pagamentos)) return null
  if (!bruto.pagamentos.every(ehPagamentoAplicado)) return null
  const entregue =
    bruto.entregueDinheiroCentavos === null ||
    bruto.entregueDinheiroCentavos === undefined
      ? null
      : bruto.entregueDinheiroCentavos
  if (entregue !== null && !inteiroPositivo(entregue)) return null
  if (
    validarPagamentoRecebido(devidoCentavos, bruto.pagamentos, entregue) !==
    null
  ) {
    return null
  }
  return montarPagamentoRecebido(bruto.pagamentos, entregue)
}

function validarComandas(valor: unknown): Comanda[] | null {
  if (!Array.isArray(valor)) return null
  const comandas: Comanda[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    const itens = validarItens(bruto.itens)
    if (
      !textoNaoVazio(bruto.id) ||
      !textoNaoVazio(bruto.cliente) ||
      itens === null ||
      (bruto.status !== "aberta" &&
        bruto.status !== "paga" &&
        bruto.status !== "fiado" &&
        bruto.status !== "cancelada") ||
      !dataValida(bruto.abertaEm) ||
      (bruto.fechadaEm !== null && !dataValida(bruto.fechadaEm))
    ) {
      return null
    }
    const base: Comanda = {
      id: bruto.id,
      cliente: bruto.cliente.trim(),
      itens,
      status: bruto.status,
      pagamentos: [],
      entregueDinheiroCentavos: null,
      trocoCentavos: 0,
      abertaEm: bruto.abertaEm,
      fechadaEm: bruto.fechadaEm as string | null,
      canceladaEm: null,
    }
    if (bruto.status === "aberta") {
      if (base.fechadaEm !== null || bruto.canceladaEm) return null
      comandas.push(base)
      continue
    }
    if (bruto.status === "cancelada") {
      // Cancelada fica registrada para o relatório do dia, mas não
      // foi fechada: sem fechadaEm, com canceladaEm válido.
      if (base.fechadaEm !== null || !dataValida(bruto.canceladaEm)) {
        return null
      }
      comandas.push({ ...base, canceladaEm: bruto.canceladaEm })
      continue
    }
    if (bruto.canceladaEm) return null
    if (base.fechadaEm === null || itens.length === 0) return null
    if (bruto.status === "fiado") {
      comandas.push(base)
      continue
    }
    const total = itens.reduce(
      (soma, item) => soma + item.precoCentavos * item.quantidade,
      0
    )
    const recebido = validarPagamentos(bruto, total)
    if (!recebido) return null
    comandas.push({ ...base, ...recebido })
  }
  return idsUnicos(comandas) ? comandas : null
}

function validarPagamentosFiado(valor: unknown): PagamentoFiado[] | null {
  if (!Array.isArray(valor)) return null
  const pagamentos: PagamentoFiado[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    if (
      !textoNaoVazio(bruto.id) ||
      !textoNaoVazio(bruto.cliente) ||
      !inteiroPositivo(bruto.valorCentavos) ||
      !dataValida(bruto.pagoEm)
    ) {
      return null
    }
    const recebido = validarPagamentos(bruto, bruto.valorCentavos)
    if (!recebido) return null
    if (totalPagamentos(recebido.pagamentos) !== bruto.valorCentavos) {
      return null
    }
    pagamentos.push({
      id: bruto.id,
      cliente: bruto.cliente.trim(),
      valorCentavos: bruto.valorCentavos,
      ...recebido,
      pagoEm: bruto.pagoEm,
    })
  }
  return idsUnicos(pagamentos) ? pagamentos : null
}

function validarLancamentosCaixa(
  valor: unknown
): LancamentoSaidaCaixa[] | null {
  if (!Array.isArray(valor)) return null
  const lancamentos: LancamentoSaidaCaixa[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    if (
      !textoNaoVazio(bruto.id) ||
      (bruto.tipo !== "retirada" && bruto.tipo !== "despesa") ||
      !inteiroPositivo(bruto.valorCentavos) ||
      !ehFormaPagamento(bruto.forma) ||
      !textoNaoVazio(bruto.motivo) ||
      !dataValida(bruto.criadoEm)
    ) {
      return null
    }
    lancamentos.push({
      id: bruto.id,
      tipo: bruto.tipo,
      valorCentavos: bruto.valorCentavos,
      forma: bruto.forma,
      motivo: bruto.motivo.trim(),
      criadoEm: bruto.criadoEm,
    })
  }
  return idsUnicos(lancamentos) ? lancamentos : null
}

function validarFundosCaixa(valor: unknown): FundoCaixa[] | null {
  // Backup antigo (v1) e estado sem a coleção: fundos vazios.
  if (valor === undefined) return []
  if (!Array.isArray(valor)) return null
  const fundos: FundoCaixa[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    if (
      !ehChaveDiaValida(bruto.dia) ||
      typeof bruto.valorCentavos !== "number" ||
      !Number.isInteger(bruto.valorCentavos) ||
      bruto.valorCentavos < 0 ||
      !dataValida(bruto.lancadoEm) ||
      (bruto.corrigidoEm !== null &&
        bruto.corrigidoEm !== undefined &&
        !dataValida(bruto.corrigidoEm))
    ) {
      return null
    }
    fundos.push({
      dia: bruto.dia,
      valorCentavos: bruto.valorCentavos,
      lancadoEm: bruto.lancadoEm,
      corrigidoEm: (bruto.corrigidoEm as string | null | undefined) ?? null,
    })
  }
  // Um fundo por dia, sem exceção.
  const dias = fundos.map((fundo) => fundo.dia)
  if (new Set(dias).size !== dias.length) return null
  return fundos.sort((a, b) => a.dia.localeCompare(b.dia))
}

function validarAjustesEspecie(valor: unknown): AjusteEspecie[] | null {
  // Backup antigo (v1/v2) e estado sem a coleção: ajustes vazios.
  if (valor === undefined) return []
  if (!Array.isArray(valor)) return null
  const ajustes: AjusteEspecie[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    if (
      !textoNaoVazio(bruto.id) ||
      (bruto.tipo !== "adicionar" && bruto.tipo !== "retirar") ||
      typeof bruto.valorCentavos !== "number" ||
      !Number.isInteger(bruto.valorCentavos) ||
      bruto.valorCentavos === 0 ||
      // Sinal coerente com o tipo: adicionar soma, retirar subtrai.
      (bruto.tipo === "adicionar" && bruto.valorCentavos < 0) ||
      (bruto.tipo === "retirar" && bruto.valorCentavos > 0) ||
      !textoNaoVazio(bruto.motivo) ||
      !dataValida(bruto.criadoEm)
    ) {
      return null
    }
    ajustes.push({
      id: bruto.id,
      tipo: bruto.tipo,
      valorCentavos: bruto.valorCentavos,
      motivo: bruto.motivo.trim(),
      criadoEm: bruto.criadoEm,
    })
  }
  return idsUnicos(ajustes) ? ajustes : null
}

function validarVendasAvulsas(valor: unknown): VendaAvulsa[] | null {
  // Backup antigo (v1–v4) e estado sem a coleção: vendas vazias.
  if (valor === undefined) return []
  if (!Array.isArray(valor)) return null
  const vendas: VendaAvulsa[] = []
  for (const bruto of valor) {
    if (!ehObjeto(bruto)) return null
    const itens = validarItens(bruto.itens)
    if (
      !textoNaoVazio(bruto.id) ||
      itens === null ||
      itens.length === 0 ||
      !dataValida(bruto.criadaEm) ||
      (bruto.canceladaEm !== null &&
        bruto.canceladaEm !== undefined &&
        !dataValida(bruto.canceladaEm))
    ) {
      return null
    }
    const total = itens.reduce(
      (soma, item) => soma + item.precoCentavos * item.quantidade,
      0
    )
    const recebido = validarPagamentos(bruto, total)
    if (!recebido) return null
    vendas.push({
      id: bruto.id,
      itens,
      ...recebido,
      criadaEm: bruto.criadaEm,
      canceladaEm: (bruto.canceladaEm as string | null | undefined) ?? null,
    })
  }
  return idsUnicos(vendas) ? vendas : null
}

/**
 * Validação estrita do estado completo. Diferente da leitura antiga do
 * localStorage (que descartava registro inválido em silêncio), aqui
 * qualquer problema rejeita o todo: o servidor nunca grava estado
 * pela metade nem aceita payload adulterado.
 */
export function validarEstado(valor: unknown): ResultadoValidacao {
  if (!ehObjeto(valor)) {
    return { ok: false, erro: "Os dados enviados estão em formato inválido." }
  }
  const produtos = validarProdutos(valor.produtos)
  if (produtos === null) {
    return { ok: false, erro: "A lista de produtos está inválida." }
  }
  const comandas = validarComandas(valor.comandas)
  if (comandas === null) {
    return { ok: false, erro: "A lista de comandas está inválida." }
  }
  const pagamentosFiado = validarPagamentosFiado(valor.pagamentosFiado)
  if (pagamentosFiado === null) {
    return { ok: false, erro: "A lista de pagamentos de fiado está inválida." }
  }
  const lancamentosCaixa = validarLancamentosCaixa(valor.lancamentosCaixa)
  if (lancamentosCaixa === null) {
    return { ok: false, erro: "A lista de saídas do caixa está inválida." }
  }
  const fundosCaixa = validarFundosCaixa(valor.fundosCaixa)
  if (fundosCaixa === null) {
    return { ok: false, erro: "A lista de fundos de troco está inválida." }
  }
  const ajustesEspecie = validarAjustesEspecie(valor.ajustesEspecie)
  if (ajustesEspecie === null) {
    return { ok: false, erro: "A lista de ajustes de espécie está inválida." }
  }
  const vendasAvulsas = validarVendasAvulsas(valor.vendasAvulsas)
  if (vendasAvulsas === null) {
    return { ok: false, erro: "A lista de vendas avulsas está inválida." }
  }
  return {
    ok: true,
    estado: {
      produtos,
      comandas,
      pagamentosFiado,
      lancamentosCaixa,
      fundosCaixa,
      ajustesEspecie,
      vendasAvulsas,
    },
  }
}

/** Valida um arquivo de backup exportado (formato + versão + dados). */
export function validarBackup(valor: unknown): ResultadoValidacao {
  if (!ehObjeto(valor) || valor.formato !== FORMATO_BACKUP) {
    return {
      ok: false,
      erro: "Este arquivo não é um backup do Numo.",
    }
  }
  if (
    typeof valor.versao !== "number" ||
    !VERSOES_BACKUP_SUPORTADAS.includes(valor.versao)
  ) {
    return {
      ok: false,
      erro: `Versão de backup não suportada (${String(valor.versao)}). Atualize o Numo e tente de novo.`,
    }
  }
  if (!dataValida(valor.exportadoEm)) {
    return { ok: false, erro: "O backup está sem data de exportação válida." }
  }
  const resultado = validarEstado(valor.dados)
  if (!resultado.ok) {
    return { ok: false, erro: `Backup inválido: ${resultado.erro}` }
  }
  return resultado
}

export function estadoTemDados(estado: EstadoNumo): boolean {
  return (
    estado.produtos.length > 0 ||
    estado.comandas.length > 0 ||
    estado.pagamentosFiado.length > 0 ||
    estado.lancamentosCaixa.length > 0 ||
    estado.fundosCaixa.length > 0 ||
    estado.ajustesEspecie.length > 0 ||
    estado.vendasAvulsas.length > 0
  )
}
