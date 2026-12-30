import { mkdirSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { DatabaseSync } from "node:sqlite"

import {
  ehEstadoSomenteSeed,
  ESTADO_VAZIO,
  temConteudo,
  validarEstado,
  type EstadoNumo,
  type MetaBanco,
} from "../estado"
import type { AjusteEspecie } from "../ajustes-especie"
import type { Comanda } from "../comandas"
import type { PagamentoFiado } from "../fiado"
import type { FundoCaixa } from "../fundos-caixa"
import type { LancamentoSaidaCaixa } from "../lancamentos-caixa"
import type { Produto } from "../produtos"
import type { VendaAvulsa } from "../vendas-avulsas"

/**
 * Banco local do Numo (Fase 1 do modo local): SQLite embutido no Node
 * (`node:sqlite`, sem compilação nativa no Windows), um arquivo só no
 * PC da cantina — padrão `dados/numo.db`, sobrescrevível com a
 * variável de ambiente NUMO_DB_PATH.
 *
 * Tabelas relacionais por coleção; itens da comanda e linhas de
 * pagamento são colunas JSON porque são snapshots que só são lidos e
 * gravados junto do registro pai (nunca consultados sozinhos), o que
 * mantém a integridade sem tabelas-filhas para sincronizar.
 *
 * Toda escrita do estado acontece numa transação só, com revisão
 * crescente: quem grava informa a revisão que leu e, se outra aba
 * gravou no meio, recebe conflito em vez de sobrescrever em silêncio.
 */

/**
 * v1: produtos, comandas, pagamentos_fiado, lancamentos_caixa.
 * v2: + fundos_caixa (fundo de troco inicial por dia).
 * v3: + ajustes_especie (adicionar/retirar notas e moedas da gaveta).
 * v4: comanda cancelada registrada (status 'cancelada' + cancelada_em),
 *     para o PDF das comandas do dia mostrar as canceladas à parte.
 * v5: + vendas_avulsas (venda rápida sem comanda, cancelável).
 * A migração cria o que falta sem perder dados: tabelas novas com
 * IF NOT EXISTS e, na v4, reconstrução da tabela de comandas
 * copiando todas as linhas (o CHECK antigo não aceitava o status
 * novo e CHECK não se altera com ALTER TABLE).
 */
export const VERSAO_SCHEMA = 5

export interface EstadoComMeta {
  estado: EstadoNumo
  meta: MetaBanco
}

export class ConflitoRevisaoError extends Error {
  constructor() {
    super(
      "Os dados mudaram em outra aba ou janela. Recarregue a página para ver a versão mais recente."
    )
    this.name = "ConflitoRevisaoError"
  }
}

export class BancoJaInicializadoError extends Error {
  constructor() {
    super("O banco local já tem dados; a migração não sobrescreve nada.")
    this.name = "BancoJaInicializadoError"
  }
}

function caminhoBanco(): string {
  const configurado = process.env.NUMO_DB_PATH?.trim()
  return resolve(/* turbopackIgnore: true */ configurado || "dados/numo.db")
}

/**
 * v4: banco antigo tem comandas sem a coluna cancelada_em e com o
 * CHECK de status sem 'cancelada'. Reconstrói a tabela copiando
 * todas as linhas; banco novo (ou já migrado) não faz nada.
 */
function migrarComandasCanceladas(db: DatabaseSync) {
  const tabela = db
    .prepare(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'comandas'"
    )
    .get() as unknown as { sql: string } | undefined
  if (!tabela || tabela.sql.includes("'cancelada'")) return
  const colunas = db
    .prepare("PRAGMA table_info(comandas)")
    .all() as unknown as { name: string }[]
  const temCanceladaEm = colunas.some((c) => c.name === "cancelada_em")
  db.exec(`
    BEGIN IMMEDIATE;
    CREATE TABLE comandas_nova (
      id TEXT PRIMARY KEY,
      cliente TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('aberta', 'paga', 'fiado', 'cancelada')),
      itens_json TEXT NOT NULL,
      pagamentos_json TEXT NOT NULL,
      entregue_dinheiro_centavos INTEGER,
      troco_centavos INTEGER NOT NULL DEFAULT 0,
      aberta_em TEXT NOT NULL,
      fechada_em TEXT,
      cancelada_em TEXT,
      ordem INTEGER NOT NULL
    );
    INSERT INTO comandas_nova (id, cliente, status, itens_json,
      pagamentos_json, entregue_dinheiro_centavos, troco_centavos,
      aberta_em, fechada_em, cancelada_em, ordem)
    SELECT id, cliente, status, itens_json, pagamentos_json,
      entregue_dinheiro_centavos, troco_centavos, aberta_em, fechada_em,
      ${temCanceladaEm ? "cancelada_em" : "NULL"}, ordem
    FROM comandas;
    DROP TABLE comandas;
    ALTER TABLE comandas_nova RENAME TO comandas;
    COMMIT;
  `)
}

let banco: DatabaseSync | null = null
let caminhoAberto: string | null = null

function abrirBanco(): DatabaseSync {
  const caminho = caminhoBanco()
  if (banco && caminhoAberto === caminho) return banco
  if (banco) {
    banco.close()
    banco = null
    caminhoAberto = null
  }
  mkdirSync(dirname(caminho), { recursive: true })
  let db: DatabaseSync
  try {
    db = new DatabaseSync(caminho)
  } catch (erro) {
    throw new Error(
      `Não consegui abrir o banco local em ${caminho}. Confira se a pasta existe e pode ser gravada. (${erro instanceof Error ? erro.message : String(erro)})`
    )
  }
  db.exec("PRAGMA journal_mode = WAL")
  db.exec("PRAGMA foreign_keys = ON")
  db.exec("PRAGMA busy_timeout = 5000")
  db.exec(`
    CREATE TABLE IF NOT EXISTS meta (
      chave TEXT PRIMARY KEY,
      valor TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS produtos (
      id TEXT PRIMARY KEY,
      nome TEXT NOT NULL,
      preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
      categoria TEXT NOT NULL,
      ativo INTEGER NOT NULL CHECK (ativo IN (0, 1)),
      ordem INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS comandas (
      id TEXT PRIMARY KEY,
      cliente TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('aberta', 'paga', 'fiado', 'cancelada')),
      itens_json TEXT NOT NULL,
      pagamentos_json TEXT NOT NULL,
      entregue_dinheiro_centavos INTEGER,
      troco_centavos INTEGER NOT NULL DEFAULT 0,
      aberta_em TEXT NOT NULL,
      fechada_em TEXT,
      cancelada_em TEXT,
      ordem INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS pagamentos_fiado (
      id TEXT PRIMARY KEY,
      cliente TEXT NOT NULL,
      valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
      pagamentos_json TEXT NOT NULL,
      entregue_dinheiro_centavos INTEGER,
      troco_centavos INTEGER NOT NULL DEFAULT 0,
      pago_em TEXT NOT NULL,
      ordem INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS fundos_caixa (
      dia TEXT PRIMARY KEY,
      valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
      lancado_em TEXT NOT NULL,
      corrigido_em TEXT
    );
    CREATE TABLE IF NOT EXISTS ajustes_especie (
      id TEXT PRIMARY KEY,
      tipo TEXT NOT NULL CHECK (tipo IN ('adicionar', 'retirar')),
      valor_centavos INTEGER NOT NULL CHECK (
        (tipo = 'adicionar' AND valor_centavos > 0) OR
        (tipo = 'retirar' AND valor_centavos < 0)
      ),
      motivo TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      ordem INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS vendas_avulsas (
      id TEXT PRIMARY KEY,
      itens_json TEXT NOT NULL,
      pagamentos_json TEXT NOT NULL,
      entregue_dinheiro_centavos INTEGER,
      troco_centavos INTEGER NOT NULL DEFAULT 0,
      criada_em TEXT NOT NULL,
      cancelada_em TEXT,
      ordem INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lancamentos_caixa (
      id TEXT PRIMARY KEY,
      tipo TEXT NOT NULL CHECK (tipo IN ('retirada', 'despesa')),
      valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
      forma TEXT NOT NULL CHECK (forma IN ('pix', 'cartao', 'dinheiro')),
      motivo TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      ordem INTEGER NOT NULL
    );
  `)
  migrarComandasCanceladas(db)
  const agora = new Date().toISOString()
  const inserirMeta = db.prepare(
    "INSERT OR IGNORE INTO meta (chave, valor) VALUES (?, ?)"
  )
  inserirMeta.run("versao_schema", String(VERSAO_SCHEMA))
  inserirMeta.run("criado_em", agora)
  inserirMeta.run("revisao", "0")
  // Migração de schema: as tabelas acima nascem com IF NOT EXISTS,
  // então banco antigo ganha só o que falta; aqui a versão registrada
  // acompanha. Rodar de novo não muda nada (idempotente).
  const versaoRegistrada = db
    .prepare("SELECT valor FROM meta WHERE chave = 'versao_schema'")
    .get() as unknown as { valor: string } | undefined
  if (Number(versaoRegistrada?.valor ?? 0) < VERSAO_SCHEMA) {
    db.prepare(
      "INSERT INTO meta (chave, valor) VALUES ('versao_schema', ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor"
    ).run(String(VERSAO_SCHEMA))
  }
  banco = db
  caminhoAberto = caminho
  return db
}

/** Fecha a conexão (testes que simulam reiniciar o servidor). */
export function fecharBanco() {
  if (banco) {
    banco.close()
    banco = null
    caminhoAberto = null
  }
}

function lerMeta(db: DatabaseSync): MetaBanco {
  const linhas = db
    .prepare("SELECT chave, valor FROM meta")
    .all() as unknown as { chave: string; valor: string }[]
  const mapa = new Map(linhas.map((linha) => [linha.chave, linha.valor]))
  return {
    caminho: caminhoAberto ?? caminhoBanco(),
    versaoSchema: Number(mapa.get("versao_schema") ?? VERSAO_SCHEMA),
    inicializado: mapa.get("inicializado_em") !== undefined,
    origem: mapa.get("origem") ?? null,
    criadoEm: mapa.get("criado_em") ?? null,
    inicializadoEm: mapa.get("inicializado_em") ?? null,
    revisao: Number(mapa.get("revisao") ?? 0),
  }
}

function gravarMeta(db: DatabaseSync, chave: string, valor: string) {
  db.prepare(
    "INSERT INTO meta (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor"
  ).run(chave, valor)
}

function lerEstado(db: DatabaseSync): EstadoNumo {
  const produtos = (
    db
      .prepare(
        "SELECT id, nome, preco_centavos, categoria, ativo FROM produtos ORDER BY ordem"
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): Produto => ({
      id: String(linha.id),
      nome: String(linha.nome),
      precoCentavos: Number(linha.preco_centavos),
      categoria: linha.categoria as Produto["categoria"],
      ativo: Number(linha.ativo) === 1,
    })
  )
  const comandas = (
    db
      .prepare(
        `SELECT id, cliente, status, itens_json, pagamentos_json,
                entregue_dinheiro_centavos, troco_centavos, aberta_em,
                fechada_em, cancelada_em
         FROM comandas ORDER BY ordem`
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): Comanda => ({
      id: String(linha.id),
      cliente: String(linha.cliente),
      status: linha.status as Comanda["status"],
      itens: JSON.parse(String(linha.itens_json)),
      pagamentos: JSON.parse(String(linha.pagamentos_json)),
      entregueDinheiroCentavos:
        linha.entregue_dinheiro_centavos === null
          ? null
          : Number(linha.entregue_dinheiro_centavos),
      trocoCentavos: Number(linha.troco_centavos),
      abertaEm: String(linha.aberta_em),
      fechadaEm: linha.fechada_em === null ? null : String(linha.fechada_em),
      canceladaEm:
        linha.cancelada_em === null ? null : String(linha.cancelada_em),
    })
  )
  const pagamentosFiado = (
    db
      .prepare(
        `SELECT id, cliente, valor_centavos, pagamentos_json,
                entregue_dinheiro_centavos, troco_centavos, pago_em
         FROM pagamentos_fiado ORDER BY ordem`
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): PagamentoFiado => ({
      id: String(linha.id),
      cliente: String(linha.cliente),
      valorCentavos: Number(linha.valor_centavos),
      pagamentos: JSON.parse(String(linha.pagamentos_json)),
      entregueDinheiroCentavos:
        linha.entregue_dinheiro_centavos === null
          ? null
          : Number(linha.entregue_dinheiro_centavos),
      trocoCentavos: Number(linha.troco_centavos),
      pagoEm: String(linha.pago_em),
    })
  )
  const lancamentosCaixa = (
    db
      .prepare(
        `SELECT id, tipo, valor_centavos, forma, motivo, criado_em
         FROM lancamentos_caixa ORDER BY ordem`
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): LancamentoSaidaCaixa => ({
      id: String(linha.id),
      tipo: linha.tipo as LancamentoSaidaCaixa["tipo"],
      valorCentavos: Number(linha.valor_centavos),
      forma: linha.forma as LancamentoSaidaCaixa["forma"],
      motivo: String(linha.motivo),
      criadoEm: String(linha.criado_em),
    })
  )
  const fundosCaixa = (
    db
      .prepare(
        "SELECT dia, valor_centavos, lancado_em, corrigido_em FROM fundos_caixa ORDER BY dia"
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): FundoCaixa => ({
      dia: String(linha.dia),
      valorCentavos: Number(linha.valor_centavos),
      lancadoEm: String(linha.lancado_em),
      corrigidoEm:
        linha.corrigido_em === null ? null : String(linha.corrigido_em),
    })
  )
  const ajustesEspecie = (
    db
      .prepare(
        "SELECT id, tipo, valor_centavos, motivo, criado_em FROM ajustes_especie ORDER BY ordem"
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): AjusteEspecie => ({
      id: String(linha.id),
      tipo: linha.tipo as AjusteEspecie["tipo"],
      valorCentavos: Number(linha.valor_centavos),
      motivo: String(linha.motivo),
      criadoEm: String(linha.criado_em),
    })
  )
  const vendasAvulsas = (
    db
      .prepare(
        `SELECT id, itens_json, pagamentos_json,
                entregue_dinheiro_centavos, troco_centavos, criada_em,
                cancelada_em
         FROM vendas_avulsas ORDER BY ordem`
      )
      .all() as unknown as Record<string, unknown>[]
  ).map(
    (linha): VendaAvulsa => ({
      id: String(linha.id),
      itens: JSON.parse(String(linha.itens_json)),
      pagamentos: JSON.parse(String(linha.pagamentos_json)),
      entregueDinheiroCentavos:
        linha.entregue_dinheiro_centavos === null
          ? null
          : Number(linha.entregue_dinheiro_centavos),
      trocoCentavos: Number(linha.troco_centavos),
      criadaEm: String(linha.criada_em),
      canceladaEm:
        linha.cancelada_em === null ? null : String(linha.cancelada_em),
    })
  )
  return {
    produtos,
    comandas,
    pagamentosFiado,
    lancamentosCaixa,
    fundosCaixa,
    ajustesEspecie,
    vendasAvulsas,
  }
}

/** Substitui todas as coleções. Chamar dentro de uma transação. */
function gravarEstado(db: DatabaseSync, estado: EstadoNumo) {
  db.exec(
    "DELETE FROM produtos; DELETE FROM comandas; DELETE FROM pagamentos_fiado; DELETE FROM lancamentos_caixa; DELETE FROM fundos_caixa; DELETE FROM ajustes_especie; DELETE FROM vendas_avulsas;"
  )
  const inserirProduto = db.prepare(
    "INSERT INTO produtos (id, nome, preco_centavos, categoria, ativo, ordem) VALUES (?, ?, ?, ?, ?, ?)"
  )
  estado.produtos.forEach((produto, ordem) => {
    inserirProduto.run(
      produto.id,
      produto.nome,
      produto.precoCentavos,
      produto.categoria,
      produto.ativo ? 1 : 0,
      ordem
    )
  })
  const inserirComanda = db.prepare(
    `INSERT INTO comandas (id, cliente, status, itens_json, pagamentos_json,
       entregue_dinheiro_centavos, troco_centavos, aberta_em, fechada_em,
       cancelada_em, ordem)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
  estado.comandas.forEach((comanda, ordem) => {
    inserirComanda.run(
      comanda.id,
      comanda.cliente,
      comanda.status,
      JSON.stringify(comanda.itens),
      JSON.stringify(comanda.pagamentos),
      comanda.entregueDinheiroCentavos,
      comanda.trocoCentavos,
      comanda.abertaEm,
      comanda.fechadaEm,
      comanda.canceladaEm,
      ordem
    )
  })
  const inserirPagamento = db.prepare(
    `INSERT INTO pagamentos_fiado (id, cliente, valor_centavos, pagamentos_json,
       entregue_dinheiro_centavos, troco_centavos, pago_em, ordem)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
  estado.pagamentosFiado.forEach((pagamento, ordem) => {
    inserirPagamento.run(
      pagamento.id,
      pagamento.cliente,
      pagamento.valorCentavos,
      JSON.stringify(pagamento.pagamentos),
      pagamento.entregueDinheiroCentavos,
      pagamento.trocoCentavos,
      pagamento.pagoEm,
      ordem
    )
  })
  const inserirLancamento = db.prepare(
    `INSERT INTO lancamentos_caixa (id, tipo, valor_centavos, forma, motivo, criado_em, ordem)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
  estado.lancamentosCaixa.forEach((lancamento, ordem) => {
    inserirLancamento.run(
      lancamento.id,
      lancamento.tipo,
      lancamento.valorCentavos,
      lancamento.forma,
      lancamento.motivo,
      lancamento.criadoEm,
      ordem
    )
  })
  const inserirFundo = db.prepare(
    `INSERT INTO fundos_caixa (dia, valor_centavos, lancado_em, corrigido_em)
     VALUES (?, ?, ?, ?)`
  )
  estado.fundosCaixa.forEach((fundo) => {
    inserirFundo.run(
      fundo.dia,
      fundo.valorCentavos,
      fundo.lancadoEm,
      fundo.corrigidoEm
    )
  })
  const inserirAjuste = db.prepare(
    `INSERT INTO ajustes_especie (id, tipo, valor_centavos, motivo, criado_em, ordem)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
  estado.ajustesEspecie.forEach((ajuste, ordem) => {
    inserirAjuste.run(
      ajuste.id,
      ajuste.tipo,
      ajuste.valorCentavos,
      ajuste.motivo,
      ajuste.criadoEm,
      ordem
    )
  })
  const inserirVenda = db.prepare(
    `INSERT INTO vendas_avulsas (id, itens_json, pagamentos_json,
       entregue_dinheiro_centavos, troco_centavos, criada_em,
       cancelada_em, ordem)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
  estado.vendasAvulsas.forEach((venda, ordem) => {
    inserirVenda.run(
      venda.id,
      JSON.stringify(venda.itens),
      JSON.stringify(venda.pagamentos),
      venda.entregueDinheiroCentavos,
      venda.trocoCentavos,
      venda.criadaEm,
      venda.canceladaEm,
      ordem
    )
  })
}

function emTransacao<T>(db: DatabaseSync, operacao: () => T): T {
  db.exec("BEGIN IMMEDIATE")
  try {
    const resultado = operacao()
    db.exec("COMMIT")
    return resultado
  } catch (erro) {
    try {
      db.exec("ROLLBACK")
    } catch {
      // Transação já encerrada; o erro original é o que importa.
    }
    throw erro
  }
}

function validarOuLancar(valor: unknown): EstadoNumo {
  const resultado = validarEstado(valor)
  if (!resultado.ok) throw new Error(resultado.erro)
  return resultado.estado
}

export function obterEstado(): EstadoComMeta {
  const db = abrirBanco()
  const meta = lerMeta(db)
  return {
    estado: meta.inicializado ? lerEstado(db) : ESTADO_VAZIO,
    meta,
  }
}

/**
 * Primeira gravação do banco: migração do navegador ou seed.
 * Banco já inicializado recusa — com uma única exceção, a rede de
 * segurança da migração: se o banco nasceu só do seed de exemplo
 * (origem 'seed', os 5 produtos intocados e nenhum outro registro)
 * e chegam dados antigos reais do navegador, a migração substitui
 * o seed. Isso cobre abrir primeiro por um endereço sem os dados
 * antigos (127.0.0.1 em vez de localhost, por exemplo) e só depois
 * pelo endereço onde eles estão. Banco com qualquer dado real —
 * inclusive preço de produto editado — nunca é sobrescrito.
 */
export function inicializarBanco(
  valor: unknown,
  origem: "migracao" | "seed"
): EstadoComMeta {
  const estado = validarOuLancar(valor)
  const db = abrirBanco()
  return emTransacao(db, () => {
    const meta = lerMeta(db)
    if (meta.inicializado) {
      const podeSubstituirSeed =
        origem === "migracao" &&
        meta.origem === "seed" &&
        ehEstadoSomenteSeed(lerEstado(db)) &&
        temConteudo(estado) &&
        !ehEstadoSomenteSeed(estado)
      if (!podeSubstituirSeed) throw new BancoJaInicializadoError()
      gravarEstado(db, estado)
      gravarMeta(db, "inicializado_em", new Date().toISOString())
      gravarMeta(db, "origem", "migracao")
      gravarMeta(db, "revisao", String(meta.revisao + 1))
      return { estado: lerEstado(db), meta: lerMeta(db) }
    }
    gravarEstado(db, estado)
    gravarMeta(db, "inicializado_em", new Date().toISOString())
    gravarMeta(db, "origem", origem)
    gravarMeta(db, "revisao", "1")
    return { estado: lerEstado(db), meta: lerMeta(db) }
  })
}

/**
 * Grava o estado completo se a revisão confere com a que o cliente leu.
 * É a escrita normal do dia a dia (uma pessoa operando, estado pequeno,
 * transação atômica: ou grava tudo, ou não grava nada).
 */
export function salvarEstado(
  valor: unknown,
  revisaoEsperada: number
): EstadoComMeta {
  const estado = validarOuLancar(valor)
  const db = abrirBanco()
  return emTransacao(db, () => {
    const meta = lerMeta(db)
    if (!meta.inicializado) throw new BancoJaInicializadoError()
    if (meta.revisao !== revisaoEsperada) throw new ConflitoRevisaoError()
    gravarEstado(db, estado)
    gravarMeta(db, "revisao", String(meta.revisao + 1))
    return { estado: lerEstado(db), meta: lerMeta(db) }
  })
}

/** Importação de backup: substitui tudo, em transação, marcando a origem. */
export function importarEstado(valor: unknown): EstadoComMeta {
  const estado = validarOuLancar(valor)
  const db = abrirBanco()
  return emTransacao(db, () => {
    const meta = lerMeta(db)
    gravarEstado(db, estado)
    if (!meta.inicializado) {
      gravarMeta(db, "inicializado_em", new Date().toISOString())
    }
    gravarMeta(db, "origem", "importacao")
    gravarMeta(db, "revisao", String(meta.revisao + 1))
    return { estado: lerEstado(db), meta: lerMeta(db) }
  })
}
