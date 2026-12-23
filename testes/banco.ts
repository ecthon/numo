/**
 * Testes do banco local (Fase 1) com arquivo temporário.
 * Rode com `npm run teste:banco`. Não toca em dados/numo.db.
 */
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { criarComanda, fecharComanda } from "../lib/comandas"
import {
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

  console.log(`\n${passaram} testes do banco passaram.`)
} finally {
  fecharBanco()
  rmSync(pasta, { recursive: true, force: true })
}
