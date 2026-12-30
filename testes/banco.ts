/**
 * Testes do banco local (Fase 1) com arquivo temporário.
 * Rode com `npm run teste:banco`. Não toca em dados/numo.db.
 */
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { DatabaseSync } from "node:sqlite"

import { criarAjusteEspecie } from "../lib/ajustes-especie"
import { chaveDiaLocal, resumirCaixa } from "../lib/caixa"
import {
  cancelarComanda,
  criarComanda,
  fecharComanda,
  type Comanda,
} from "../lib/comandas"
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
import { gerarPdfComandasDoDia } from "../lib/pdf-comandas"
import { PRODUTOS_INICIAIS } from "../lib/produtos"
import { relatorioComandasDoDia } from "../lib/relatorio-comandas"
import {
  cancelarVendaAvulsa,
  criarVendaAvulsa,
  type VendaAvulsa,
} from "../lib/vendas-avulsas"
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
    ajustesEspecie: [
      criarAjusteEspecie(
        "adicionar",
        2000,
        "Troco miúdo",
        new Date("2026-12-22T18:30:00.000Z"),
        "a1"
      ),
      criarAjusteEspecie(
        "retirar",
        500,
        "Retirada de notas",
        new Date("2026-12-22T19:00:00.000Z"),
        "a2"
      ),
    ],
    vendasAvulsas: [],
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
    const fundos = lancarFundo(
      [],
      chave,
      10000,
      new Date("2026-12-22T11:00:00.000Z")
    )

    const semFundo = resumirCaixa(
      exemplo.comandas,
      dia,
      exemplo.pagamentosFiado,
      exemplo.lancamentosCaixa,
      [],
      exemplo.ajustesEspecie
    )
    const comFundo = resumirCaixa(
      exemplo.comandas,
      dia,
      exemplo.pagamentosFiado,
      exemplo.lancamentosCaixa,
      fundos,
      exemplo.ajustesEspecie
    )
    const fundoZero = resumirCaixa(
      exemplo.comandas,
      dia,
      exemplo.pagamentosFiado,
      exemplo.lancamentosCaixa,
      lancarFundo([], chave, 0, new Date("2026-12-22T11:00:00.000Z")),
      exemplo.ajustesEspecie
    )

    // Recebido 2400 (comanda) + 800 (fiado); saída 5000 em dinheiro;
    // ajustes +2000 −500. Ajuste não mexe em recebido nem saldo.
    assert.equal(semFundo.recebidoCentavos, 3200)
    assert.equal(semFundo.saldoDiaCentavos, -1800)
    assert.equal(semFundo.saidasCentavos, 5000)
    assert.equal(semFundo.fundoCentavos, null)
    assert.equal(semFundo.dinheiroRecebidoCentavos, 2200)
    assert.equal(semFundo.ajustesEspecieCentavos, 1500)
    assert.equal(semFundo.gavetaBaseCentavos, null)
    assert.equal(semFundo.dinheiroGavetaCentavos, 2200 - 5000 + 1500)

    assert.equal(comFundo.recebidoCentavos, semFundo.recebidoCentavos)
    assert.equal(comFundo.saldoDiaCentavos, semFundo.saldoDiaCentavos)
    assert.equal(comFundo.ticketMedioCentavos, semFundo.ticketMedioCentavos)
    assert.deepEqual(comFundo.porForma, semFundo.porForma)
    assert.equal(comFundo.fundoCentavos, 10000)
    assert.equal(comFundo.gavetaBaseCentavos, 10000)
    assert.equal(comFundo.gavetaEntradasDinheiroCentavos, 2200)
    assert.equal(comFundo.gavetaSaidasDinheiroCentavos, 5000)
    assert.equal(comFundo.gavetaAjustesCentavos, 1500)
    assert.equal(comFundo.dinheiroGavetaCentavos, 10000 + 2200 - 5000 + 1500)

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
    assert.equal(migrado.meta.versaoSchema, 5)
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
    assert.deepEqual(migrado.estado.ajustesEspecie, [])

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
    assert.equal(relido.meta.versaoSchema, 5)
    assert.equal(relido.estado.fundosCaixa[0].valorCentavos, 5000)
    assert.equal(relido.estado.produtos.length, 1)
  })

  teste("backup com fundos e ajustes exporta/importa; v1/v2/v4 importam", () => {
    const exemplo = estadoDeExemplo()
    const backup = montarBackup(exemplo)
    assert.equal(backup.versao, 5)
    const validado = validarBackup(JSON.parse(JSON.stringify(backup)))
    assert.equal(validado.ok, true)
    if (validado.ok) assert.deepEqual(validado.estado, exemplo)

    // Backup v2 (com fundos, sem ajustesEspecie): importa com
    // ajustes vazios, o resto igual.
    const dadosV2 = { ...exemplo } as Record<string, unknown>
    delete dadosV2.ajustesEspecie
    const backupV2 = {
      formato: "numo-backup",
      versao: 2,
      exportadoEm: "2026-12-23T03:00:00.000Z",
      dados: dadosV2,
    }
    const validadoV2 = validarBackup(JSON.parse(JSON.stringify(backupV2)))
    assert.equal(validadoV2.ok, true)
    if (validadoV2.ok) {
      assert.deepEqual(validadoV2.estado.ajustesEspecie, [])
      assert.deepEqual(validadoV2.estado.fundosCaixa, exemplo.fundosCaixa)
      assert.deepEqual(validadoV2.estado.comandas, exemplo.comandas)
    }

    // Backup da Fase 1 (v1, sem fundosCaixa nos dados): importa com
    // fundos e ajustes vazios, o resto igual.
    const dadosV1 = { ...exemplo } as Record<string, unknown>
    delete dadosV1.fundosCaixa
    delete dadosV1.ajustesEspecie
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
      assert.deepEqual(validadoV1.estado.ajustesEspecie, [])
      assert.deepEqual(validadoV1.estado.comandas, exemplo.comandas)
      const importado = importarEstado(validadoV1.estado)
      assert.deepEqual(importado.estado.fundosCaixa, [])
      assert.deepEqual(importado.estado.ajustesEspecie, [])
    }
  })

  teste("backup v4 (sem vendas avulsas) importa com vendas vazias", () => {
    const exemplo = estadoDeExemplo()
    const dadosV4 = { ...exemplo } as Record<string, unknown>
    delete dadosV4.vendasAvulsas
    const validadoV4 = validarBackup({
      formato: "numo-backup",
      versao: 4,
      exportadoEm: "2026-12-29T03:00:00.000Z",
      dados: dadosV4,
    })
    assert.equal(validadoV4.ok, true)
    if (validadoV4.ok) {
      assert.deepEqual(validadoV4.estado.vendasAvulsas, [])
      assert.deepEqual(validadoV4.estado.comandas, exemplo.comandas)
    }
  })

  teste("gaveta: só espécie depois da base; novo fundo não duplica", () => {
    // Linha do tempo (UTC, mesmo dia local nos fusos do Brasil):
    // 11h fundo contado 10000; 12h venda dividida Pix 1000 + dinheiro
    // 1400 (troco líquido); 13h venda só Pix; 14h venda só cartão;
    // 15h baixa de fiado em dinheiro 800; 16h saída Pix 3000 (não toca
    // a gaveta); 17h saída dinheiro 5000; 18h ajuste +2000; 19h ajuste
    // −500. Saldo: 10000 + 2200 − 5000 + 1500 = 8700.
    const exemplo = estadoDeExemplo()
    const dia = new Date("2026-12-22T15:30:00.000Z")
    const chave = chaveDiaLocal(dia)
    const vendaPix = fecharComanda(
      {
        ...criarComanda("Pix", new Date("2026-12-22T12:30:00.000Z"), "c3"),
        itens: [
          { id: "i4", produtoId: "p", nome: "Almoço", precoCentavos: 1800, quantidade: 1 },
        ],
      },
      { tipo: "paga", pagamentos: [{ forma: "pix", valorCentavos: 1800 }] },
      new Date("2026-12-22T13:00:00.000Z")
    )
    const vendaCartao = fecharComanda(
      {
        ...criarComanda("Cartão", new Date("2026-12-22T13:30:00.000Z"), "c4"),
        itens: [
          { id: "i5", produtoId: "p", nome: "Almoço", precoCentavos: 1800, quantidade: 1 },
        ],
      },
      { tipo: "paga", pagamentos: [{ forma: "cartao", valorCentavos: 1800 }] },
      new Date("2026-12-22T14:00:00.000Z")
    )
    const comandas = [...exemplo.comandas, vendaPix, vendaCartao]
    const saidas = [
      ...exemplo.lancamentosCaixa,
      criarLancamentoSaida(
        "despesa",
        3000,
        "pix",
        "Fornecedor",
        new Date("2026-12-22T16:00:00.000Z"),
        "l2"
      ),
    ]
    const fundos = lancarFundo(
      [],
      chave,
      10000,
      new Date("2026-12-22T11:00:00.000Z")
    )
    const resumo = resumirCaixa(
      comandas,
      dia,
      exemplo.pagamentosFiado,
      saidas,
      fundos,
      exemplo.ajustesEspecie
    )
    // Recebido junta Pix + dinheiro + cartão; gaveta só espécie.
    assert.equal(resumo.recebidoCentavos, 3200 + 1800 + 1800)
    assert.equal(resumo.gavetaEntradasDinheiroCentavos, 1400 + 800)
    assert.equal(resumo.gavetaSaidasDinheiroCentavos, 5000)
    assert.equal(resumo.gavetaAjustesCentavos, 1500)
    assert.equal(resumo.dinheiroGavetaCentavos, 8700)
    // Ajustes aparecem nos movimentos do dia, com sinal.
    const movimentosAjuste = resumo.movimentos.filter(
      (m) => m.tipo === "ajuste-especie"
    )
    assert.equal(movimentosAjuste.length, 2)

    // Dia seguinte, sem fundo novo: o saldo continua de onde parou
    // (base de ontem + movimentos posteriores), sem zerar.
    const diaSeguinte = new Date(dia.getTime() + 24 * 60 * 60 * 1000)
    const resumoSeguinte = resumirCaixa(
      comandas,
      diaSeguinte,
      exemplo.pagamentosFiado,
      saidas,
      fundos,
      exemplo.ajustesEspecie
    )
    assert.equal(resumoSeguinte.fundoCentavos, null)
    assert.equal(resumoSeguinte.gavetaBaseCentavos, 10000)
    assert.equal(resumoSeguinte.dinheiroGavetaCentavos, 8700)

    // Nova contagem no dia seguinte (fundo lançado às 11h daquele
    // dia): vira a base e o passado não soma de novo.
    const chaveSeguinte = chaveDiaLocal(diaSeguinte)
    const fundosNovos = lancarFundo(
      fundos,
      chaveSeguinte,
      9000,
      new Date(diaSeguinte.getTime() + 2 * 60 * 60 * 1000)
    )
    const resumoNovaBase = resumirCaixa(
      comandas,
      diaSeguinte,
      exemplo.pagamentosFiado,
      saidas,
      fundosNovos,
      exemplo.ajustesEspecie
    )
    assert.equal(resumoNovaBase.gavetaBaseCentavos, 9000)
    assert.equal(resumoNovaBase.gavetaBaseDia, chaveSeguinte)
    assert.equal(resumoNovaBase.gavetaEntradasDinheiroCentavos, 0)
    assert.equal(resumoNovaBase.dinheiroGavetaCentavos, 9000)

    // E o dia passado continua mostrando o saldo ao fim dele, com a
    // base vigente então (o fundo novo não reescreve ontem).
    const resumoOntem = resumirCaixa(
      comandas,
      dia,
      exemplo.pagamentosFiado,
      saidas,
      fundosNovos,
      exemplo.ajustesEspecie
    )
    assert.equal(resumoOntem.gavetaBaseCentavos, 10000)
    assert.equal(resumoOntem.dinheiroGavetaCentavos, 8700)
  })

  teste("ajustes de espécie: grava, relê e servidor recusa inválido", () => {
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "ajustes.db")
    inicializarBanco({ ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS }, "seed")
    const exemplo = estadoDeExemplo()
    const estado: EstadoNumo = {
      ...ESTADO_VAZIO,
      produtos: PRODUTOS_INICIAIS,
      ajustesEspecie: exemplo.ajustesEspecie,
    }
    salvarEstado(estado, 1)
    fecharBanco()
    assert.deepEqual(obterEstado().estado.ajustesEspecie, exemplo.ajustesEspecie)

    const revisao = obterEstado().meta.revisao
    for (const ajustesInvalidos of [
      // Zero não é ajuste.
      [{ ...exemplo.ajustesEspecie[0], valorCentavos: 0 }],
      // Sinal incoerente com o tipo.
      [{ ...exemplo.ajustesEspecie[0], valorCentavos: -2000 }],
      [{ ...exemplo.ajustesEspecie[1], valorCentavos: 500 }],
      // Não inteiro, motivo vazio, id duplicado.
      [{ ...exemplo.ajustesEspecie[0], valorCentavos: 10.5 }],
      [{ ...exemplo.ajustesEspecie[0], motivo: "  " }],
      [...exemplo.ajustesEspecie, { ...exemplo.ajustesEspecie[0] }],
    ]) {
      assert.throws(() =>
        salvarEstado({ ...estado, ajustesEspecie: ajustesInvalidos }, revisao)
      )
    }
    assert.deepEqual(obterEstado().estado.ajustesEspecie, exemplo.ajustesEspecie)
  })

  teste("migração de schema: banco v2 com fundos ganha ajustes sem perder", () => {
    fecharBanco()
    const caminho = join(pasta, "schema-v2.db")
    // Banco como o PR #11 deixou (schema v2, com fundos_caixa, sem
    // ajustes_especie), inicializado e com fundo lançado.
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
      CREATE TABLE fundos_caixa (
        dia TEXT PRIMARY KEY,
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
        lancado_em TEXT NOT NULL, corrigido_em TEXT
      );
      CREATE TABLE lancamentos_caixa (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK (tipo IN ('retirada', 'despesa')),
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        forma TEXT NOT NULL CHECK (forma IN ('pix', 'cartao', 'dinheiro')),
        motivo TEXT NOT NULL, criado_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      INSERT INTO meta VALUES
        ('versao_schema', '2'),
        ('criado_em', '2026-12-23T03:00:00.000Z'),
        ('inicializado_em', '2026-12-23T03:00:00.000Z'),
        ('origem', 'migracao'),
        ('revisao', '9');
      INSERT INTO produtos VALUES ('p1', 'Almoço', 2000, 'Refeição', 1, 0);
      INSERT INTO fundos_caixa VALUES
        ('2026-12-23', 8000, '2026-12-23T11:00:00.000Z', NULL);
    `)
    antigo.close()

    process.env.NUMO_DB_PATH = caminho
    const migrado = obterEstado()
    assert.equal(migrado.meta.versaoSchema, 5)
    assert.equal(migrado.meta.revisao, 9)
    assert.equal(migrado.estado.produtos.length, 1)
    assert.deepEqual(migrado.estado.fundosCaixa, [
      {
        dia: "2026-12-23",
        valorCentavos: 8000,
        lancadoEm: "2026-12-23T11:00:00.000Z",
        corrigidoEm: null,
      },
    ])
    assert.deepEqual(migrado.estado.ajustesEspecie, [])

    // Ajuste já pode ser lançado no banco migrado; reabrir não muda
    // nada (migração idempotente).
    salvarEstado(
      {
        ...migrado.estado,
        ajustesEspecie: [
          criarAjusteEspecie("adicionar", 1500, "Troco miúdo", new Date(), "a9"),
        ],
      },
      9
    )
    fecharBanco()
    const relido = obterEstado()
    assert.equal(relido.meta.versaoSchema, 5)
    assert.equal(relido.estado.ajustesEspecie[0].valorCentavos, 1500)
    assert.equal(relido.estado.fundosCaixa[0].valorCentavos, 8000)
  })

  teste("relatório do dia: seleção, status e total só das válidas", () => {
    const item = (id: string, precoCentavos: number) => ({
      id,
      produtoId: "seed-almoco",
      nome: "Almoço",
      precoCentavos,
      quantidade: 1,
    })
    const base = (id: string, cliente: string, quando: Date): Comanda => ({
      ...criarComanda(cliente, quando, id),
      itens: [item(`i-${id}`, 1000)],
    })
    // Fronteiras no fuso local: 23:59 do dia anterior e 00:00 do
    // seguinte ficam fora; 00:00 e 23:59 do dia entram.
    const comandas: Comanda[] = [
      base("antes", "Antes", new Date(2026, 11, 22, 23, 59)),
      base("aberta", "Ana", new Date(2026, 11, 23, 0, 0)),
      fecharComanda(
        base("paga", "João", new Date(2026, 11, 23, 12, 0)),
        { tipo: "paga", pagamentos: [{ forma: "pix", valorCentavos: 1000 }] },
        new Date(2026, 11, 23, 12, 30)
      ),
      fecharComanda(
        base("fiado", "Maria", new Date(2026, 11, 23, 13, 0)),
        { tipo: "fiado" },
        new Date(2026, 11, 23, 13, 30)
      ),
      ...cancelarComanda(
        [base("cancelada", "Pedro", new Date(2026, 11, 23, 23, 59))],
        "cancelada",
        new Date(2026, 11, 23, 23, 59)
      ),
      base("depois", "Depois", new Date(2026, 11, 24, 0, 0)),
    ]
    const relatorio = relatorioComandasDoDia(comandas, "2026-12-23")
    assert.deepEqual(
      relatorio.linhas.map((l) => [l.cliente, l.statusRotulo]),
      [
        ["Ana", "Aberta"],
        ["João", "Fechada (paga)"],
        ["Maria", "Fechada (fiado)"],
        ["Pedro", "Cancelada"],
      ]
    )
    assert.equal(relatorio.totalValidasCentavos, 3000)
    assert.equal(relatorio.quantidadeValidas, 3)
    assert.equal(relatorio.canceladasQuantidade, 1)
    assert.equal(relatorio.canceladasTotalCentavos, 1000)
    assert.equal(relatorio.subtotais.length, 3)

    const vazio = relatorioComandasDoDia(comandas, "2026-12-25")
    assert.deepEqual(vazio.linhas, [])
    assert.equal(vazio.totalValidasCentavos, 0)
    assert.equal(vazio.canceladasQuantidade, 0)
  })

  teste("PDF do dia: arquivo válido, texto e paginação", () => {
    const muitas: Comanda[] = Array.from({ length: 80 }, (_, i) => ({
      ...criarComanda(
        i === 0 ? "João Acentuação" : `Cliente ${i + 1}`,
        new Date(2026, 11, 23, 8, i % 60),
        `pdf-${i}`
      ),
      itens: [
        {
          id: `pi-${i}`,
          produtoId: "seed-almoco",
          nome: "Almoço",
          precoCentavos: 1800,
          quantidade: 1,
        },
      ],
    }))
    const cancelada = cancelarComanda(
      [
        {
          ...criarComanda("Cancelada Silva", new Date(2026, 11, 23, 9, 0), "pdf-x"),
          itens: [
            {
              id: "pi-x",
              produtoId: "seed-almoco",
              nome: "Almoço",
              precoCentavos: 1800,
              quantidade: 1,
            },
          ],
        },
      ],
      "pdf-x",
      new Date(2026, 11, 23, 9, 5)
    )
    const relatorio = relatorioComandasDoDia(
      [...muitas, ...cancelada],
      "2026-12-23"
    )
    const bytes = gerarPdfComandasDoDia(relatorio)
    const texto = Buffer.from(bytes).toString("latin1")
    assert.ok(texto.startsWith("%PDF-1.4"))
    assert.ok(texto.trimEnd().endsWith("%%EOF"))
    // Acentos em WinAnsi escapado octal: ã = \343, ç = \347.
    assert.ok(texto.includes("Jo\\343o Acentua\\347\\343o"))
    assert.ok(texto.includes("Aberta"))
    assert.ok(texto.includes("Cancelada"))
    assert.ok(texto.includes("Total das comandas v\\341lidas"))
    assert.ok(texto.includes("Canceladas \\340 parte"))
    const paginas = texto.match(/\/Type \/Page[^s]/g) ?? []
    assert.ok(paginas.length >= 2, `esperava paginar, veio ${paginas.length}`)

    const vazio = gerarPdfComandasDoDia(
      relatorioComandasDoDia([], "2026-12-23")
    )
    assert.ok(
      Buffer.from(vazio)
        .toString("latin1")
        .includes("Nenhuma comanda aberta neste dia.")
    )
  })

  teste("cancelada persiste e não entra em caixa nem fiado", () => {
    const aberta: Comanda = {
      ...criarComanda("Pedro", new Date(2026, 11, 23, 10, 0), "cx1"),
      itens: [
        {
          id: "ci1",
          produtoId: "seed-almoco",
          nome: "Almoço",
          precoCentavos: 1800,
          quantidade: 1,
        },
      ],
    }
    const [cancelada] = cancelarComanda(
      [aberta],
      "cx1",
      new Date(2026, 11, 23, 10, 30)
    )
    assert.equal(cancelada.status, "cancelada")
    assert.ok(cancelada.canceladaEm)
    assert.equal(cancelada.fechadaEm, null)

    const atual = obterEstado()
    salvarEstado(
      { ...atual.estado, comandas: [cancelada] },
      atual.meta.revisao
    )
    fecharBanco()
    const relido = obterEstado()
    assert.deepEqual(relido.estado.comandas, [cancelada])

    const resumo = resumirCaixa(relido.estado.comandas, new Date(2026, 11, 23))
    assert.equal(resumo.recebidoCentavos, 0)
    assert.equal(resumo.movimentos.length, 0)
    assert.equal(resumo.quantidadeFechadas, 0)
    assert.equal(resumo.abertasQuantidade, 0)
  })

  teste("backup v3 importa; cancelada inválida é recusada", () => {
    const exemplo = estadoDeExemplo()
    // Backup v3: comandas sem o campo canceladaEm.
    const dadosV3 = JSON.parse(JSON.stringify(exemplo)) as Record<
      string,
      unknown
    >
    for (const comanda of dadosV3.comandas as Record<string, unknown>[]) {
      delete comanda.canceladaEm
    }
    const validadoV3 = validarBackup({
      formato: "numo-backup",
      versao: 3,
      exportadoEm: "2026-12-23T03:00:00.000Z",
      dados: dadosV3,
    })
    assert.equal(validadoV3.ok, true)
    if (validadoV3.ok) {
      assert.deepEqual(validadoV3.estado.comandas, exemplo.comandas)
    }

    // Cancelada sem canceladaEm, e status desconhecido: recusados.
    const semData = JSON.parse(JSON.stringify(exemplo))
    semData.comandas[0].status = "cancelada"
    semData.comandas[0].fechadaEm = null
    semData.comandas[0].canceladaEm = null
    assert.equal(
      validarBackup({
        formato: "numo-backup",
        versao: 4,
        exportadoEm: "2026-12-23T03:00:00.000Z",
        dados: semData,
      }).ok,
      false
    )
    const statusRuim = JSON.parse(JSON.stringify(exemplo))
    statusRuim.comandas[0].status = "excluida"
    assert.equal(
      validarBackup({
        formato: "numo-backup",
        versao: 4,
        exportadoEm: "2026-12-23T03:00:00.000Z",
        dados: statusRuim,
      }).ok,
      false
    )
  })

  teste("migração de schema: banco v3 ganha cancelada sem perder dados", () => {
    fecharBanco()
    const caminho = join(pasta, "antigo-v3.db")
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
        pagamentos_json TEXT NOT NULL, entregue_dinheiro_centavos INTEGER,
        troco_centavos INTEGER NOT NULL DEFAULT 0,
        pago_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      CREATE TABLE fundos_caixa (
        dia TEXT PRIMARY KEY,
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
        lancado_em TEXT NOT NULL, corrigido_em TEXT
      );
      CREATE TABLE ajustes_especie (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK (tipo IN ('adicionar', 'retirar')),
        valor_centavos INTEGER NOT NULL CHECK (
          (tipo = 'adicionar' AND valor_centavos > 0) OR
          (tipo = 'retirar' AND valor_centavos < 0)
        ),
        motivo TEXT NOT NULL, criado_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      CREATE TABLE lancamentos_caixa (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK (tipo IN ('retirada', 'despesa')),
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        forma TEXT NOT NULL CHECK (forma IN ('pix', 'cartao', 'dinheiro')),
        motivo TEXT NOT NULL, criado_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      INSERT INTO meta VALUES
        ('versao_schema', '3'),
        ('criado_em', '2026-12-23T03:00:00.000Z'),
        ('inicializado_em', '2026-12-23T03:00:00.000Z'),
        ('origem', 'migracao'),
        ('revisao', '7');
      INSERT INTO produtos VALUES ('p1', 'Almoço', 2000, 'Refeição', 1, 0);
      INSERT INTO comandas VALUES
        ('c1', 'Maria', 'aberta', '[]', '[]', NULL, 0,
         '2026-12-23T14:00:00.000Z', NULL, 0);
    `)
    antigo.close()

    process.env.NUMO_DB_PATH = caminho
    const migrado = obterEstado()
    assert.equal(migrado.meta.versaoSchema, 5)
    assert.equal(migrado.meta.revisao, 7)
    assert.equal(migrado.estado.comandas.length, 1)
    assert.equal(migrado.estado.comandas[0].cliente, "Maria")
    assert.equal(migrado.estado.comandas[0].canceladaEm, null)

    // Cancelar já funciona no banco migrado e persiste ao reabrir.
    salvarEstado(
      {
        ...migrado.estado,
        comandas: cancelarComanda(
          migrado.estado.comandas,
          "c1",
          new Date("2026-12-23T15:00:00.000Z")
        ),
      },
      7
    )
    fecharBanco()
    const relido = obterEstado()
    assert.equal(relido.meta.versaoSchema, 5)
    assert.equal(relido.estado.comandas[0].status, "cancelada")
    assert.equal(
      relido.estado.comandas[0].canceladaEm,
      "2026-12-23T15:00:00.000Z"
    )
  })

  teste("venda avulsa: caixa, gaveta, ticket e cancelamento", () => {
    const exemplo = estadoDeExemplo()
    const dia = new Date("2026-12-22T15:30:00.000Z")
    const chave = chaveDiaLocal(dia)
    // 2 refrigerantes + 1 bombom = 1400; Pix 400 + dinheiro 1000,
    // entregou 2000 em espécie, troco 1000 (nunca é receita).
    const venda = criarVendaAvulsa(
      [
        {
          id: "vi1",
          produtoId: "seed-refrigerante",
          nome: "Refrigerante",
          precoCentavos: 600,
          quantidade: 2,
        },
        {
          id: "vi2",
          produtoId: "seed-bombom",
          nome: "Bombom",
          precoCentavos: 200,
          quantidade: 1,
        },
      ],
      {
        pagamentos: [
          { forma: "pix", valorCentavos: 400 },
          { forma: "dinheiro", valorCentavos: 1000 },
        ],
        entregueDinheiroCentavos: 2000,
        trocoCentavos: 1000,
      },
      new Date("2026-12-22T19:30:00.000Z"),
      "v1"
    )
    assert.equal(venda.trocoCentavos, 1000)
    const fundos = lancarFundo(
      [],
      chave,
      10000,
      new Date("2026-12-22T11:00:00.000Z")
    )
    const resumir = (vendas: VendaAvulsa[]) =>
      resumirCaixa(
        exemplo.comandas,
        dia,
        exemplo.pagamentosFiado,
        exemplo.lancamentosCaixa,
        fundos,
        exemplo.ajustesEspecie,
        vendas
      )
    const semVenda = resumir([])
    const comVenda = resumir([venda])
    // Exemplo: recebido 3200 (comanda 2400 + fiado 800), gaveta
    // 10000 + 2200 − 5000 + 1500. A venda soma 1400 no recebido,
    // 400 no Pix e 1000 no dinheiro (troco fora), e 1000 na gaveta.
    assert.equal(comVenda.recebidoCentavos, semVenda.recebidoCentavos + 1400)
    assert.equal(comVenda.recebidoVendasAvulsasCentavos, 1400)
    assert.equal(comVenda.quantidadeVendasAvulsas, 1)
    assert.equal(
      comVenda.porForma.pix.totalCentavos,
      semVenda.porForma.pix.totalCentavos + 400
    )
    assert.equal(
      comVenda.porForma.dinheiro.totalCentavos,
      semVenda.porForma.dinheiro.totalCentavos + 1000
    )
    assert.equal(
      comVenda.dinheiroGavetaCentavos,
      semVenda.dinheiroGavetaCentavos + 1000
    )
    // Ticket: (2400 da comanda + 1400 da venda) / 2 vendas.
    assert.equal(comVenda.ticketMedioCentavos, 1900)
    // Não é comanda: fechadas e fiado gerado não mexem.
    assert.equal(comVenda.quantidadeFechadas, semVenda.quantidadeFechadas)
    assert.equal(comVenda.fiadoGeradoCentavos, semVenda.fiadoGeradoCentavos)
    const movimento = comVenda.movimentos.find(
      (m) => m.tipo === "venda-avulsa"
    )
    assert.ok(movimento && movimento.totalCentavos === 1400)

    // Cancelar (mesmo no dia seguinte): sai de todos os totais e da
    // gaveta, mas continua visível no dia em que foi lançada.
    const [cancelada] = cancelarVendaAvulsa(
      [venda],
      "v1",
      new Date("2026-12-23T12:00:00.000Z")
    )
    assert.ok(cancelada.canceladaEm)
    const comCancelada = resumir([cancelada])
    assert.equal(comCancelada.recebidoCentavos, semVenda.recebidoCentavos)
    assert.equal(comCancelada.recebidoVendasAvulsasCentavos, 0)
    assert.equal(comCancelada.quantidadeVendasAvulsas, 0)
    assert.equal(comCancelada.quantidadeVendasAvulsasCanceladas, 1)
    assert.equal(
      comCancelada.dinheiroGavetaCentavos,
      semVenda.dinheiroGavetaCentavos
    )
    assert.equal(comCancelada.ticketMedioCentavos, semVenda.ticketMedioCentavos)
    assert.deepEqual(comCancelada.porForma, semVenda.porForma)
    assert.ok(
      comCancelada.movimentos.some((m) => m.tipo === "venda-avulsa")
    )
    // Cancelar de novo não muda nada.
    assert.deepEqual(
      cancelarVendaAvulsa([cancelada], "v1", new Date()),
      [cancelada]
    )
  })

  teste("venda avulsa: grava, relê, backup v5 e servidor recusa inválida", () => {
    fecharBanco()
    process.env.NUMO_DB_PATH = join(pasta, "vendas.db")
    inicializarBanco({ ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS }, "seed")
    const venda = criarVendaAvulsa(
      [
        {
          id: "vi1",
          produtoId: "seed-agua",
          nome: "Água",
          precoCentavos: 300,
          quantidade: 1,
        },
      ],
      {
        pagamentos: [{ forma: "dinheiro", valorCentavos: 300 }],
        entregueDinheiroCentavos: 500,
        trocoCentavos: 200,
      },
      new Date("2026-12-29T15:00:00.000Z"),
      "v1"
    )
    const estado: EstadoNumo = {
      ...ESTADO_VAZIO,
      produtos: PRODUTOS_INICIAIS,
      vendasAvulsas: [venda],
    }
    salvarEstado(estado, 1)
    fecharBanco()
    assert.deepEqual(obterEstado().estado.vendasAvulsas, [venda])

    const backup = montarBackup(obterEstado().estado)
    assert.equal(backup.versao, 5)
    const validado = validarBackup(JSON.parse(JSON.stringify(backup)))
    assert.equal(validado.ok, true)
    if (validado.ok) assert.deepEqual(validado.estado.vendasAvulsas, [venda])

    const revisao = obterEstado().meta.revisao
    for (const vendasInvalidas of [
      // Sem itens não é venda.
      [{ ...venda, itens: [] }],
      // Pagamento não fecha o total dos itens.
      [{ ...venda, pagamentos: [{ forma: "pix", valorCentavos: 100 }] }],
      // Data inválida e id duplicado.
      [{ ...venda, criadaEm: "ontem" }],
      [{ ...venda, canceladaEm: "ontem" }],
      [venda, { ...venda }],
    ]) {
      assert.throws(() =>
        salvarEstado({ ...estado, vendasAvulsas: vendasInvalidas }, revisao)
      )
    }
    assert.deepEqual(obterEstado().estado.vendasAvulsas, [venda])
  })

  teste("migração de schema: banco v4 ganha vendas avulsas sem perder", () => {
    fecharBanco()
    const caminho = join(pasta, "schema-v4.db")
    // Banco como o PR #16 deixou (schema v4, sem vendas_avulsas),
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
        status TEXT NOT NULL CHECK (status IN ('aberta', 'paga', 'fiado', 'cancelada')),
        itens_json TEXT NOT NULL, pagamentos_json TEXT NOT NULL,
        entregue_dinheiro_centavos INTEGER,
        troco_centavos INTEGER NOT NULL DEFAULT 0,
        aberta_em TEXT NOT NULL, fechada_em TEXT, cancelada_em TEXT,
        ordem INTEGER NOT NULL
      );
      CREATE TABLE pagamentos_fiado (
        id TEXT PRIMARY KEY, cliente TEXT NOT NULL,
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        pagamentos_json TEXT NOT NULL, entregue_dinheiro_centavos INTEGER,
        troco_centavos INTEGER NOT NULL DEFAULT 0,
        pago_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      CREATE TABLE fundos_caixa (
        dia TEXT PRIMARY KEY,
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos >= 0),
        lancado_em TEXT NOT NULL, corrigido_em TEXT
      );
      CREATE TABLE ajustes_especie (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK (tipo IN ('adicionar', 'retirar')),
        valor_centavos INTEGER NOT NULL CHECK (
          (tipo = 'adicionar' AND valor_centavos > 0) OR
          (tipo = 'retirar' AND valor_centavos < 0)
        ),
        motivo TEXT NOT NULL, criado_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      CREATE TABLE lancamentos_caixa (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL CHECK (tipo IN ('retirada', 'despesa')),
        valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
        forma TEXT NOT NULL CHECK (forma IN ('pix', 'cartao', 'dinheiro')),
        motivo TEXT NOT NULL, criado_em TEXT NOT NULL, ordem INTEGER NOT NULL
      );
      INSERT INTO meta VALUES
        ('versao_schema', '4'),
        ('criado_em', '2026-12-29T03:00:00.000Z'),
        ('inicializado_em', '2026-12-29T03:00:00.000Z'),
        ('origem', 'migracao'),
        ('revisao', '11');
      INSERT INTO produtos VALUES ('p1', 'Almoço', 2000, 'Refeição', 1, 0);
      INSERT INTO comandas VALUES
        ('c1', 'Maria', 'aberta', '[]', '[]', NULL, 0,
         '2026-12-29T14:00:00.000Z', NULL, NULL, 0);
    `)
    antigo.close()

    process.env.NUMO_DB_PATH = caminho
    const migrado = obterEstado()
    assert.equal(migrado.meta.versaoSchema, 5)
    assert.equal(migrado.meta.revisao, 11)
    assert.equal(migrado.estado.produtos.length, 1)
    assert.equal(migrado.estado.comandas[0].cliente, "Maria")
    assert.deepEqual(migrado.estado.vendasAvulsas, [])

    // Venda avulsa já pode ser lançada no banco migrado; reabrir não
    // muda nada (migração idempotente).
    salvarEstado(
      {
        ...migrado.estado,
        vendasAvulsas: [
          criarVendaAvulsa(
            [
              {
                id: "vi1",
                produtoId: "p1",
                nome: "Almoço",
                precoCentavos: 2000,
                quantidade: 1,
              },
            ],
            {
              pagamentos: [{ forma: "pix", valorCentavos: 2000 }],
              entregueDinheiroCentavos: null,
              trocoCentavos: 0,
            },
            new Date("2026-12-29T15:00:00.000Z"),
            "v9"
          ),
        ],
      },
      11
    )
    fecharBanco()
    const relido = obterEstado()
    assert.equal(relido.meta.versaoSchema, 5)
    assert.equal(relido.estado.vendasAvulsas.length, 1)
    assert.equal(relido.estado.comandas.length, 1)
  })

  console.log(`\n${passaram} testes do banco passaram.`)
} finally {
  fecharBanco()
  rmSync(pasta, { recursive: true, force: true })
}
