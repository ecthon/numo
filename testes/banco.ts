/**
 * Testes do banco local (Fase 1) com arquivo temporário.
 * Rode com `npm run teste:banco`. Não toca em dados/numo.db.
 */
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { DatabaseSync } from "node:sqlite"

import { chaveDiaLocal, resumirCaixa } from "../lib/caixa"
import { criarComanda, fecharComanda } from "../lib/comandas"
import { lancarFundo } from "../lib/fundos-caixa"
import {
  ehEstadoSomenteSeed,
  ESTADO_VAZIO,
  montarBackup,
  validarBackup,
  type EstadoNumo,
} from "../lib/estado"
import { criarPagamentoFiado } from "../lib/fiado"
import { criarLancamentoSaida } from "../lib/lancamentos-caixa"
import { PRODUTOS_INICIAIS } from "../lib/produtos"
import {
  BancoJaInicializadoError,
  ConflitoRevisaoError,
  fecharBanco,
  importarEstado,
  inicializarBanco,
  obterEstado,
  salvarEstado,
} from "../lib/servidor/banco"

const pasta = mkdtempSync(join(tmpdir(), "numo-teste-"))
process.env.NUMO_DB_PATH = join(pasta, "numo.db")

let passaram = 0
function teste(nome: string, fn: () => void) {
  fn()
  passaram += 1
  console.log(`ok - ${nome}`)
}

function estadoDeExemplo(): EstadoNumo {
  const comandaPaga = fecharComanda(
    {
      ...criarComanda("Maria", new Date("2026-12-22T15:00:00.000Z"), "c1"),
      itens: [
        {
          id: "i1",
          produtoId: "seed-almoco",
          nome: "Almoço",
          precoCentavos: 1800,
          quantidade: 1,
        },
        {
          id: "i2",
          produtoId: "seed-refrigerante",
          nome: "Refrigerante",
          precoCentavos: 600,
          quantidade: 1,
        },
      ],
    },
    {
      tipo: "paga",
      pagamentos: [
        { forma: "pix", valorCentavos: 1000 },
        { forma: "dinheiro", valorCentavos: 1400 },
      ],
      entregueDinheiroCentavos: 2000,
    },
    new Date("2026-12-22T15:30:00.000Z")
  )
  const comandaFiado = fecharComanda(
    {
      ...criarComanda("João", new Date("2026-12-22T16:00:00.000Z"), "c2"),
      itens: [
        {
          id: "i3",
          produtoId: "seed-almoco",
          nome: "Almoço",
          precoCentavos: 1800,
          quantidade: 1,
        },
      ],
    },
    { tipo: "fiado" },
    new Date("2026-12-22T16:30:00.000Z")
  )
  return {
    produtos: PRODUTOS_INICIAIS,
    comandas: [comandaPaga, comandaFiado],
    pagamentosFiado: [
      criarPagamentoFiado(
        "João",
        [{ forma: "dinheiro", valorCentavos: 800 }],
        1000,
        new Date("2026-12-22T17:00:00.000Z"),
        "f1"
      ),
    ],
    fundosCaixa: [
      {
        dia: "2026-12-22",
        valorCentavos: 10000,
        lancadoEm: "2026-12-22T11:00:00.000Z",
        corrigidoEm: null,
      },
    ],
    lancamentosCaixa: [
      criarLancamentoSaida(
        "retirada",
        5000,
        "dinheiro",
        "Comprar refrigerante",
        new Date("2026-12-22T18:00:00.000Z"),
        "l1"
      ),
    ],
  }
}

try {
  teste("banco novo nasce não inicializado e vazio", () => {
    const { estado, meta } = obterEstado()
    assert.equal(meta.inicializado, false)
    assert.deepEqual(estado, ESTADO_VAZIO)
    assert.equal(meta.revisao, 0)
  })

  teste("seed inicializa uma única vez com os 5 produtos", () => {
    const { estado, meta } = inicializarBanco(
      { ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS },
      "seed"
    )
    assert.equal(meta.inicializado, true)
    assert.equal(meta.origem, "seed")
    assert.equal(estado.produtos.length, 5)
    assert.throws(
      () => inicializarBanco(ESTADO_VAZIO, "migracao"),
      BancoJaInicializadoError
    )
  })

  teste("gravar e reler depois de reiniciar (nova conexão)", () => {
    const exemplo = estadoDeExemplo()
    const { meta } = salvarEstado(exemplo, 1)
    assert.equal(meta.revisao, 2)
    fecharBanco()
    const relido = obterEstado()
    assert.deepEqual(relido.estado, exemplo)
    assert.equal(relido.meta.revisao, 2)
  })

  teste("revisão velha não sobrescreve (conflito entre abas)", () => {
    assert.throws(() => salvarEstado(ESTADO_VAZIO, 1), ConflitoRevisaoError)
    assert.equal(obterEstado().estado.comandas.length, 2)
  })

  teste("escrita inválida é rejeitada sem tocar nos dados", () => {
    const antes = obterEstado()
    assert.throws(() =>
      salvarEstado(
        { ...antes.estado, produtos: [{ id: "x" }] },
        antes.meta.revisao
      )
    )
    assert.throws(() =>
      salvarEstado(
        {
          ...antes.estado,
          comandas: antes.estado.comandas.map((c) =>
            c.id === "c1"
              ? { ...c, pagamentos: [{ forma: "pix", valorCentavos: 1 }] }
              : c
          ),
        },
        antes.meta.revisao
      )
    )
    assert.deepEqual(obterEstado().estado, antes.estado)
  })

  teste("exportar e importar em banco vazio reproduz tudo", () => {
    const backup = montarBackup(obterEstado().estado)
    const validado = validarBackup(JSON.parse(JSON.stringify(backup)))
    assert.equal(validado.ok, true)

    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "outro.db")
    assert.equal(obterEstado().meta.inicializado, false)
    if (validado.ok) {
      const importado = importarEstado(validado.estado)
      assert.deepEqual(importado.estado, backup.dados)
      assert.equal(importado.meta.origem, "importacao")
    }
  })

  teste("backup inválido é rejeitado sem tocar nos dados", () => {
    const antes = obterEstado()
    for (const lixo of [
      null,
      {},
      { formato: "outro", versao: 1, exportadoEm: "2026-12-22", dados: {} },
      {
        formato: "numo-backup",
        versao: 99,
        exportadoEm: "2026-12-22T00:00:00.000Z",
        dados: ESTADO_VAZIO,
      },
      {
        formato: "numo-backup",
        versao: 1,
        exportadoEm: "2026-12-22T00:00:00.000Z",
        dados: { produtos: [{ id: "x" }] },
      },
    ]) {
      assert.equal(validarBackup(lixo).ok, false)
    }
    assert.deepEqual(obterEstado().estado, antes.estado)
  })

  teste("migração: banco vazio aceita dados antigos do navegador", () => {
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "migracao.db")
    const antigos = estadoDeExemplo()
    const { estado, meta } = inicializarBanco(antigos, "migracao")
    assert.equal(meta.origem, "migracao")
    assert.deepEqual(estado, antigos)
    // E nunca sobrescreve depois de inicializado.
    assert.throws(
      () => inicializarBanco(ESTADO_VAZIO, "seed"),
      BancoJaInicializadoError
    )
    assert.deepEqual(obterEstado().estado, antigos)
  })

  teste("armadilha de origem: seed-only ainda aceita a migração", () => {
    // Primeira abertura pelo endereço sem os dados antigos (ex.:
    // 127.0.0.1): o banco nasce só com o seed de exemplo...
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "armadilha.db")
    const semeado = inicializarBanco(
      { ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS },
      "seed"
    )
    assert.equal(semeado.meta.origem, "seed")
    assert.equal(ehEstadoSomenteSeed(semeado.estado), true)
    // ...e ao abrir pelo endereço certo (localhost), os dados antigos
    // reais substituem o seed em vez de a migração nunca acontecer.
    const antigos = estadoDeExemplo()
    const migrado = inicializarBanco(antigos, "migracao")
    assert.equal(migrado.meta.origem, "migracao")
    assert.equal(migrado.meta.revisao, semeado.meta.revisao + 1)
    assert.deepEqual(migrado.estado, antigos)
    // Depois de migrar, volta a ser intocável.
    assert.throws(
      () => inicializarBanco(estadoDeExemplo(), "migracao"),
      BancoJaInicializadoError
    )
    assert.deepEqual(obterEstado().estado, antigos)
  })

  teste("banco com dado real recusa a migração por cima do seed", () => {
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "real.db")
    inicializarBanco({ ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS }, "seed")
    // Operador já usou o banco semeado: qualquer registro real fecha
    // a porta da migração.
    const emUso = estadoDeExemplo()
    salvarEstado(emUso, 1)
    assert.equal(ehEstadoSomenteSeed(obterEstado().estado), false)
    assert.throws(
      () => inicializarBanco(estadoDeExemplo(), "migracao"),
      BancoJaInicializadoError
    )
    assert.deepEqual(obterEstado().estado, emUso)
  })

  teste("preço de produto editado já é dado real e recusa migração", () => {
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "editado.db")
    inicializarBanco({ ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS }, "seed")
    const editado: EstadoNumo = {
      ...ESTADO_VAZIO,
      produtos: PRODUTOS_INICIAIS.map((produto) =>
        produto.id === "seed-almoco"
          ? { ...produto, precoCentavos: 2000 }
          : produto
      ),
    }
    salvarEstado(editado, 1)
    assert.equal(ehEstadoSomenteSeed(obterEstado().estado), false)
    assert.throws(
      () => inicializarBanco(estadoDeExemplo(), "migracao"),
      BancoJaInicializadoError
    )
    assert.deepEqual(obterEstado().estado, editado)
  })

  teste("fundo de troco: grava, relê, corrige e é um por dia", () => {
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "fundo.db")
    inicializarBanco({ ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS }, "seed")
    const comFundo: EstadoNumo = {
      ...ESTADO_VAZIO,
      produtos: PRODUTOS_INICIAIS,
      fundosCaixa: lancarFundo(
        [],
        "2026-12-23",
        7500,
        new Date("2026-12-23T11:00:00.000Z")
      ),
    }
    salvarEstado(comFundo, 1)
    fecharBanco()
    assert.deepEqual(obterEstado().estado.fundosCaixa, comFundo.fundosCaixa)

    // Corrigir o mesmo dia substitui o valor, preserva o lançamento
    // e marca a correção — continua um fundo só naquele dia.
    const corrigido: EstadoNumo = {
      ...comFundo,
      fundosCaixa: lancarFundo(
        comFundo.fundosCaixa,
        "2026-12-23",
        8000,
        new Date("2026-12-23T12:00:00.000Z")
      ),
    }
    salvarEstado(corrigido, 2)
    const fundos = obterEstado().estado.fundosCaixa
    assert.equal(fundos.length, 1)
    assert.equal(fundos[0].valorCentavos, 8000)
    assert.equal(fundos[0].lancadoEm, "2026-12-23T11:00:00.000Z")
    assert.equal(fundos[0].corrigidoEm, "2026-12-23T12:00:00.000Z")

    // Servidor recusa fundo duplicado no dia, negativo ou dia inválido.
    const revisao = obterEstado().meta.revisao
    for (const fundosInvalidos of [
      [...fundos, { ...fundos[0] }],
      [{ ...fundos[0], valorCentavos: -100 }],
      [{ ...fundos[0], valorCentavos: 10.5 }],
      [{ ...fundos[0], dia: "2026-02-30" }],
      [{ ...fundos[0], dia: "23/12/2026" }],
    ]) {
      assert.throws(() =>
        salvarEstado({ ...corrigido, fundosCaixa: fundosInvalidos }, revisao)
      )
    }
    assert.deepEqual(obterEstado().estado.fundosCaixa, fundos)
  })

  teste("fundo entra na gaveta e não mexe em recebido nem saldo", () => {
    const exemplo = estadoDeExemplo()
    const dia = new Date("2026-12-22T15:30:00.000Z")
    const chave = chaveDiaLocal(dia)
    const fundos = lancarFundo([], chave, 10000, dia)

    const semFundo = resumirCaixa(
      exemplo.comandas,
      dia,
      exemplo.pagamentosFiado,
      exemplo.lancamentosCaixa,
      []
    )
    const comFundo = resumirCaixa(
      exemplo.comandas,
      dia,
      exemplo.pagamentosFiado,
      exemplo.lancamentosCaixa,
      fundos
    )
    const fundoZero = resumirCaixa(
      exemplo.comandas,
      dia,
      exemplo.pagamentosFiado,
      exemplo.lancamentosCaixa,
      lancarFundo([], chave, 0, dia)
    )

    // Recebido 2400 (comanda) + 800 (fiado); saída 5000 em dinheiro.
    assert.equal(semFundo.recebidoCentavos, 3200)
    assert.equal(semFundo.saldoDiaCentavos, -1800)
    assert.equal(semFundo.fundoCentavos, null)
    assert.equal(semFundo.dinheiroRecebidoCentavos, 2200)
    assert.equal(semFundo.dinheiroGavetaCentavos, 2200 - 5000)

    assert.equal(comFundo.recebidoCentavos, semFundo.recebidoCentavos)
    assert.equal(comFundo.saldoDiaCentavos, semFundo.saldoDiaCentavos)
    assert.equal(comFundo.ticketMedioCentavos, semFundo.ticketMedioCentavos)
    assert.deepEqual(comFundo.porForma, semFundo.porForma)
    assert.equal(comFundo.fundoCentavos, 10000)
    assert.equal(comFundo.dinheiroGavetaCentavos, 10000 + 2200 - 5000)

    // Zero lançado é diferente de não lançado.
    assert.equal(fundoZero.fundoCentavos, 0)
    assert.equal(
      fundoZero.dinheiroGavetaCentavos,
      semFundo.dinheiroGavetaCentavos
    )
  })

  teste("migração de schema: banco v1 com dados ganha fundos sem perder nada", () => {
    fecharBanco()
    const caminho = join(pasta, "schema-v1.db")
    // Banco como a Fase 1 criou (schema v1, sem fundos_caixa), já
    // inicializado e com dado real dentro.
    const antigo = new DatabaseSync(caminho)
    antigo.exec(`
      CREATE TABLE meta (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
      CREATE TABLE produtos (
        id TEXT PRIMARY KEY, nome TEXT NOT NULL,
        preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
        categoria TEXT NOT NULL,
        ativo INTEGER NOT NULL CHECK (ativo IN (0, 1)),
        ordem INTEGER NOT NULL
      );
      CREATE TABLE comandas (
        id TEXT PRIMARY KEY, cliente TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('aberta', 'paga', 'fiado')),
        itens_json TEXT NOT NULL, pagamentos_json TEXT NOT NULL,
        entregue_dinheiro_centavos INTEGER,
        troco_centavos INTEGER NOT NULL DEFAULT 0,
        aberta_em TEXT NOT NULL, fechada_em TEXT, ordem INTEGER NOT NULL
      );
      CREATE TABLE pagamentos_fiado (
        id TEXT PRIMARY KEY, cliente TEXT NOT NULL,
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        pagamentos_json TEXT NOT NULL,
        entregue_dinheiro_centavos INTEGER,
        troco_centavos INTEGER NOT NULL DEFAULT 0,
        pago_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      CREATE TABLE lancamentos_caixa (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK (tipo IN ('retirada', 'despesa')),
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        forma TEXT NOT NULL CHECK (forma IN ('pix', 'cartao', 'dinheiro')),
        motivo TEXT NOT NULL, criado_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      INSERT INTO meta VALUES
        ('versao_schema', '1'),
        ('criado_em', '2026-12-23T03:00:00.000Z'),
        ('inicializado_em', '2026-12-23T03:00:00.000Z'),
        ('origem', 'migracao'),
        ('revisao', '7');
      INSERT INTO produtos VALUES
        ('p1', 'Almoço', 2000, 'Refeição', 1, 0);
    `)
    antigo.close()

    process.env.NUMO_DB_PATH = caminho
    const migrado = obterEstado()
    assert.equal(migrado.meta.versaoSchema, 2)
    assert.equal(migrado.meta.revisao, 7)
    assert.equal(migrado.meta.origem, "migracao")
    assert.deepEqual(migrado.estado.produtos, [
      {
        id: "p1",
        nome: "Almoço",
        precoCentavos: 2000,
        categoria: "Refeição",
        ativo: true,
      },
    ])
    assert.deepEqual(migrado.estado.fundosCaixa, [])

    // E o fundo já pode ser lançado no banco migrado; reabrir de novo
    // não muda nada (migração idempotente).
    salvarEstado(
      {
        ...migrado.estado,
        fundosCaixa: lancarFundo([], "2026-12-23", 5000),
      },
      7
    )
    fecharBanco()
    const relido = obterEstado()
    assert.equal(relido.meta.versaoSchema, 2)
    assert.equal(relido.estado.fundosCaixa[0].valorCentavos, 5000)
    assert.equal(relido.estado.produtos.length, 1)
  })

  teste("backup com fundos exporta/importa e backup antigo v1 importa", () => {
    const exemplo = estadoDeExemplo()
    const backup = montarBackup(exemplo)
    assert.equal(backup.versao, 2)
    const validado = validarBackup(JSON.parse(JSON.stringify(backup)))
    assert.equal(validado.ok, true)
    if (validado.ok) assert.deepEqual(validado.estado, exemplo)

    // Backup da Fase 1 (v1, sem fundosCaixa nos dados): importa com
    // fundos vazios, o resto igual.
    const dadosV1 = { ...exemplo } as Record<string, unknown>
    delete dadosV1.fundosCaixa
    const backupV1 = {
      formato: "numo-backup",
      versao: 1,
      exportadoEm: "2026-12-23T03:00:00.000Z",
      dados: dadosV1,
    }
    const validadoV1 = validarBackup(JSON.parse(JSON.stringify(backupV1)))
    assert.equal(validadoV1.ok, true)
    if (validadoV1.ok) {
      assert.deepEqual(validadoV1.estado.fundosCaixa, [])
      assert.deepEqual(validadoV1.estado.comandas, exemplo.comandas)
      const importado = importarEstado(validadoV1.estado)
      assert.deepEqual(importado.estado.fundosCaixa, [])
    }
  })

  console.log(`\n${passaram} testes do banco passaram.`)
} finally {
  fecharBanco()
  rmSync(pasta, { recursive: true, force: true })
}
