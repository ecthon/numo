"use client"

import * as React from "react"

import { CHAVE_COMANDAS, interpretarComandas } from "./comandas"
import {
  ehEstadoSomenteSeed,
  ESTADO_VAZIO,
  temConteudo,
  type EstadoNumo,
  type MetaBanco,
} from "./estado"
import { CHAVE_FIADO, interpretarPagamentosFiado } from "./fiado"
import {
  CHAVE_LANCAMENTOS_CAIXA,
  interpretarLancamentosCaixa,
} from "./lancamentos-caixa"
import {
  CHAVE_PRODUTOS,
  interpretarProdutos,
  PRODUTOS_INICIAIS,
} from "./produtos"

/**
 * Loja de dados do cliente (Fase 1 do modo local).
 *
 * A fonte da verdade é o banco SQLite no servidor local; esta loja
 * guarda a cópia em memória que as telas leem. Escrita é otimista
 * (a tela responde na hora no pico do almoço) com fila sequencial:
 * cada gravação espera a anterior e leva a revisão lida, então duas
 * abas não se sobrescrevem em silêncio. Se uma gravação falhar, a
 * tela volta ao último estado confirmado e mostra o erro — nada fica
 * "salvo" só na aparência.
 */

export interface InstantaneoDados {
  status: "carregando" | "pronto" | "erro"
  estado: EstadoNumo | null
  meta: MetaBanco | null
  erro: string | null
  salvando: boolean
}

const INICIAL: InstantaneoDados = {
  status: "carregando",
  estado: null,
  meta: null,
  erro: null,
  salvando: false,
}

let instantaneo: InstantaneoDados = INICIAL
let ultimoConfirmado: { estado: EstadoNumo; meta: MetaBanco } | null = null
let fila: Promise<void> = Promise.resolve()
let geracaoFila = 0
let pendentes = 0
let carregando = false

const ouvintes = new Set<() => void>()

function publicar(parcial: Partial<InstantaneoDados>) {
  instantaneo = { ...instantaneo, ...parcial }
  ouvintes.forEach((ouvinte) => ouvinte())
}

function assinar(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

function lerInstantaneo(): InstantaneoDados {
  return instantaneo
}

function lerInstantaneoServidor(): InstantaneoDados {
  return INICIAL
}

export function useDados(): InstantaneoDados {
  return React.useSyncExternalStore(
    assinar,
    lerInstantaneo,
    lerInstantaneoServidor
  )
}

interface RespostaEstado {
  estado: EstadoNumo
  meta: MetaBanco
}

async function pedir<T>(url: string, opcoes?: RequestInit): Promise<T> {
  let resposta: Response
  try {
    resposta = await fetch(url, {
      ...opcoes,
      headers: { "Content-Type": "application/json", ...opcoes?.headers },
    })
  } catch {
    throw new Error(
      "Não consegui falar com o banco local. Confira se o Numo está rodando neste computador e recarregue a página."
    )
  }
  const corpo: unknown = await resposta.json().catch(() => null)
  if (!resposta.ok) {
    const mensagem =
      typeof corpo === "object" &&
      corpo !== null &&
      "erro" in corpo &&
      typeof (corpo as { erro: unknown }).erro === "string"
        ? (corpo as { erro: string }).erro
        : "Não consegui falar com o banco local."
    throw new Error(mensagem)
  }
  return corpo as T
}

/**
 * Dados antigos do navegador, se existirem. Retorna null quando
 * nenhuma das quatro chaves existe (primeira abertura de verdade).
 * As chaves não são apagadas: ficam como rede de segurança.
 */
function lerDadosAntigos(): EstadoNumo | null {
  try {
    const brutoProdutos = window.localStorage.getItem(CHAVE_PRODUTOS)
    const brutoComandas = window.localStorage.getItem(CHAVE_COMANDAS)
    const brutoFiado = window.localStorage.getItem(CHAVE_FIADO)
    const brutoLancamentos = window.localStorage.getItem(
      CHAVE_LANCAMENTOS_CAIXA
    )
    if (
      brutoProdutos === null &&
      brutoComandas === null &&
      brutoFiado === null &&
      brutoLancamentos === null
    ) {
      return null
    }
    return {
      // interpretarProdutos(null) devolve os itens de exemplo, como antes.
      produtos: interpretarProdutos(brutoProdutos),
      comandas: interpretarComandas(brutoComandas),
      pagamentosFiado: interpretarPagamentosFiado(brutoFiado),
      lancamentosCaixa: interpretarLancamentosCaixa(brutoLancamentos),
      // Fundo de troco, ajustes de espécie e vendas avulsas nunca
      // existiram no navegador: nascem vazios.
      fundosCaixa: [],
      ajustesEspecie: [],
      vendasAvulsas: [],
    }
  } catch {
    return null
  }
}

function aplicarConfirmado(resposta: RespostaEstado) {
  ultimoConfirmado = resposta
  publicar({
    status: "pronto",
    estado: resposta.estado,
    meta: resposta.meta,
    erro: null,
    salvando: false,
  })
}

export async function carregarDados(): Promise<void> {
  if (carregando) return
  carregando = true
  publicar({ status: instantaneo.estado ? "pronto" : "carregando", erro: null })
  try {
    const resposta = await pedir<RespostaEstado>("/api/estado")
    // Dados antigos reais neste endereço do navegador? (Chave antiga
    // vazia ou só com o seed de exemplo não conta como dado real.)
    const antigos = lerDadosAntigos()
    const antigosReais =
      antigos && temConteudo(antigos) && !ehEstadoSomenteSeed(antigos)
        ? antigos
        : null
    if (resposta.meta.inicializado) {
      // Rede de segurança: o banco nasceu só do seed (ex.: primeira
      // abertura por 127.0.0.1, sem os dados antigos que estão em
      // localhost) e agora aparecem dados antigos reais. A migração
      // substitui o seed; o servidor confere isso de novo e recusa
      // qualquer banco com dado real.
      const bancoSoSeed =
        resposta.meta.origem === "seed" &&
        ehEstadoSomenteSeed(resposta.estado)
      if (!bancoSoSeed || !antigosReais) {
        aplicarConfirmado(resposta)
        return
      }
    }
    // Banco vazio (ou só seed, acima): migra o que houver no
    // navegador, ou semeia os produtos de exemplo.
    const inicial: RespostaEstado = await pedir<RespostaEstado>(
      "/api/estado/inicializar",
      {
        method: "POST",
        body: JSON.stringify(
          antigosReais
            ? { estado: antigosReais, origem: "migracao" }
            : {
                estado: { ...ESTADO_VAZIO, produtos: PRODUTOS_INICIAIS },
                origem: "seed",
              }
        ),
      }
    ).catch(async (erro: unknown) => {
      // Outra aba inicializou/migrou primeiro: lê o que ela gravou.
      // Se o banco continua só seed, não foi corrida — é erro de
      // verdade na migração, e ele precisa aparecer.
      const atual = await pedir<RespostaEstado>("/api/estado")
      const corridaResolvida =
        atual.meta.inicializado &&
        (!antigosReais ||
          !(
            atual.meta.origem === "seed" &&
            ehEstadoSomenteSeed(atual.estado)
          ))
      if (corridaResolvida) return atual
      throw erro
    })
    aplicarConfirmado(inicial)
  } catch (erro) {
    publicar({
      status: instantaneo.estado ? "pronto" : "erro",
      erro:
        erro instanceof Error
          ? erro.message
          : "Não consegui falar com o banco local.",
      salvando: false,
    })
  } finally {
    carregando = false
  }
}

/**
 * Grava uma alteração do estado. A tela já mostra o novo estado
 * (otimista); a gravação entra na fila com a revisão confirmada.
 * Em erro, volta ao último estado confirmado e expõe o erro.
 */
export function atualizarEstado(parcial: Partial<EstadoNumo>) {
  if (!instantaneo.estado || !ultimoConfirmado) return
  const novoEstado: EstadoNumo = { ...instantaneo.estado, ...parcial }
  publicar({ estado: novoEstado, salvando: true, erro: null })

  const geracao = geracaoFila
  pendentes += 1
  fila = fila.then(async () => {
    pendentes -= 1
    if (geracao !== geracaoFila || !ultimoConfirmado) return
    // Outra gravação mais nova já substituiu esta na tela; mesmo assim
    // gravamos em ordem para a revisão nunca pular.
    try {
      const resposta = await pedir<RespostaEstado>("/api/estado", {
        method: "PUT",
        body: JSON.stringify({
          estado: novoEstado,
          revisao: ultimoConfirmado.meta.revisao,
        }),
      })
      ultimoConfirmado = resposta
      publicar({ meta: resposta.meta, salvando: pendentes > 0 })
    } catch (erro) {
      // Descarta gravações enfileiradas depois desta: elas partiram de
      // um estado que não foi confirmado.
      geracaoFila += 1
      if (ultimoConfirmado) {
        publicar({
          estado: ultimoConfirmado.estado,
          meta: ultimoConfirmado.meta,
          salvando: false,
          erro:
            erro instanceof Error
              ? erro.message
              : "Não consegui salvar no banco local. A alteração foi desfeita na tela.",
        })
      }
    }
  })
}

/** Recarrega do servidor (depois de importar backup, por exemplo). */
export async function recarregarDados(): Promise<void> {
  carregando = false
  await carregarDados()
}
