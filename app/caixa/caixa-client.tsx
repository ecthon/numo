"use client"

import * as React from "react"

import {
  criarAjusteEspecie,
  excluirAjusteEspecie,
  type AjusteEspecie,
} from "@/lib/ajustes-especie"
import { chaveDiaLocal, deslocarDia, resumirCaixa } from "@/lib/caixa"
import { fundoDoDia, lancarFundo } from "@/lib/fundos-caixa"
import {
  ROTULOS_SAIDA,
  criarLancamentoSaida,
  excluirLancamentoSaida,
  type LancamentoSaidaCaixa,
} from "@/lib/lancamentos-caixa"
import { useMontado } from "@/hooks/use-montado"
import { atualizarEstado, useDados } from "@/lib/dados-cliente"
import {
  AJUSTES_ESPECIE_VAZIOS,
  COMANDAS_VAZIAS,
  FUNDOS_VAZIOS,
  LANCAMENTOS_VAZIOS,
  PAGAMENTOS_FIADO_VAZIOS,
} from "@/lib/estado"
import { formatarPreco } from "@/lib/formatacao"

import { AvisoComandasAbertas } from "./aviso-comandas-abertas"
import { CabecalhoCaixa } from "./cabecalho-caixa"
import { CartaoGaveta } from "./cartao-gaveta"
import { ConfirmacaoExclusao } from "./confirmacao-exclusao"
import { DialogoEspecie, type DadosAjuste } from "./dialogo-especie"
import { DialogoFundo } from "./dialogo-fundo"
import { DialogoSaida, type DadosSaida } from "./dialogo-saida"
import { FaixaFundo } from "./faixa-fundo"
import { MovimentosDia } from "./movimentos-dia"
import { QuebraFormas } from "./quebra-formas"
import { ResumoDia } from "./resumo-dia"
import { SeletorDia } from "./seletor-dia"

export default function Caixa() {
  const { estado } = useDados()
  const comandas = estado?.comandas ?? COMANDAS_VAZIAS
  const pagamentosFiado = estado?.pagamentosFiado ?? PAGAMENTOS_FIADO_VAZIOS
  const lancamentos = estado?.lancamentosCaixa ?? LANCAMENTOS_VAZIOS
  const fundos = estado?.fundosCaixa ?? FUNDOS_VAZIOS
  const ajustes = estado?.ajustesEspecie ?? AJUSTES_ESPECIE_VAZIOS

  const [saidaAberta, setSaidaAberta] = React.useState(false)
  const [saidaParaExcluir, setSaidaParaExcluir] =
    React.useState<LancamentoSaidaCaixa | null>(null)
  const [ajusteAberto, setAjusteAberto] = React.useState(false)
  const [ajusteParaExcluir, setAjusteParaExcluir] =
    React.useState<AjusteEspecie | null>(null)
  const [fundoAberto, setFundoAberto] = React.useState(false)

  // 0 = hoje, -1 = ontem… O dia em si só existe no aparelho (fuso local),
  // então o resumo nasce depois de montar, igual às "Fechadas hoje" da home.
  const [deslocamento, setDeslocamento] = React.useState(0)
  const montado = useMontado()
  const dia = montado ? deslocarDia(new Date(), deslocamento) : null
  const resumo = React.useMemo(
    () =>
      dia
        ? resumirCaixa(
            comandas,
            dia,
            pagamentosFiado,
            lancamentos,
            fundos,
            ajustes
          )
        : null,
    [comandas, dia, pagamentosFiado, lancamentos, fundos, ajustes]
  )
  const fundoAtual = dia ? fundoDoDia(fundos, chaveDiaLocal(dia)) : null

  function salvarSaida(dados: DadosSaida) {
    // Lançamento é sempre de agora: entra no caixa de hoje, mesmo se o
    // operador estiver conferindo outro dia no seletor.
    atualizarEstado({
      lancamentosCaixa: [
        ...lancamentos,
        criarLancamentoSaida(
          dados.tipo,
          dados.valorCentavos,
          dados.forma,
          dados.motivo
        ),
      ],
    })
    setSaidaAberta(false)
    setDeslocamento(0)
  }

  function salvarAjuste(dados: DadosAjuste) {
    // Ajuste é sempre de agora, igual à saída: entra no dia de hoje
    // mesmo se o operador estiver conferindo outro dia no seletor.
    atualizarEstado({
      ajustesEspecie: [
        ...ajustes,
        criarAjusteEspecie(dados.tipo, dados.valorCentavos, dados.motivo),
      ],
    })
    setAjusteAberto(false)
    setDeslocamento(0)
  }

  function excluirAjuste() {
    if (!ajusteParaExcluir) return
    atualizarEstado({
      ajustesEspecie: excluirAjusteEspecie(ajustes, ajusteParaExcluir.id),
    })
    setAjusteParaExcluir(null)
  }

  function salvarFundo(valorCentavos: number) {
    if (!dia) return
    // O fundo é do dia exibido no seletor (pode ser retroativo); o
    // lançamento/correção fica registrado com a data de agora.
    atualizarEstado({
      fundosCaixa: lancarFundo(fundos, chaveDiaLocal(dia), valorCentavos),
    })
    setFundoAberto(false)
  }

  function excluirSaida() {
    if (!saidaParaExcluir) return
    atualizarEstado({
      lancamentosCaixa: excluirLancamentoSaida(
        lancamentos,
        saidaParaExcluir.id
      ),
    })
    setSaidaParaExcluir(null)
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
      <CabecalhoCaixa
        onMovimentarEspecie={() => setAjusteAberto(true)}
        onNovaSaida={() => setSaidaAberta(true)}
      />

      <SeletorDia
        dia={dia}
        deslocamento={deslocamento}
        onDiaAnterior={() => setDeslocamento((atual) => atual - 1)}
        onProximoDia={() =>
          setDeslocamento((atual) => Math.min(atual + 1, 0))
        }
        onVoltarParaHoje={() => setDeslocamento(0)}
      />

      {resumo && <AvisoComandasAbertas resumo={resumo} />}

      {resumo && (
        <>
          <FaixaFundo
            fundoAtual={fundoAtual}
            deslocamento={deslocamento}
            onAbrirFundo={() => setFundoAberto(true)}
          />

          <CartaoGaveta resumo={resumo} deslocamento={deslocamento} />

          <ResumoDia resumo={resumo} />

          <QuebraFormas resumo={resumo} />

          <MovimentosDia
            resumo={resumo}
            deslocamento={deslocamento}
            onExcluirSaida={setSaidaParaExcluir}
            onExcluirAjuste={setAjusteParaExcluir}
          />
        </>
      )}

      <DialogoSaida
        aberto={saidaAberta}
        onAbertoChange={setSaidaAberta}
        deslocamento={deslocamento}
        onSalvar={salvarSaida}
      />

      <DialogoEspecie
        aberto={ajusteAberto}
        onAbertoChange={setAjusteAberto}
        deslocamento={deslocamento}
        onSalvar={salvarAjuste}
      />

      <DialogoFundo
        aberto={fundoAberto}
        onAbertoChange={setFundoAberto}
        dia={dia}
        fundoAtual={fundoAtual}
        onSalvar={salvarFundo}
      />

      <ConfirmacaoExclusao
        aberto={saidaParaExcluir !== null}
        titulo="Excluir esta saída?"
        descricao={
          saidaParaExcluir
            ? `${ROTULOS_SAIDA[saidaParaExcluir.tipo]} de ${formatarPreco(saidaParaExcluir.valorCentavos)} (${saidaParaExcluir.motivo}) sai dos movimentos. Se foi só o valor ou o motivo errado, exclua e lance de novo.`
            : ""
        }
        onCancelar={() => setSaidaParaExcluir(null)}
        onConfirmar={excluirSaida}
      />

      <ConfirmacaoExclusao
        aberto={ajusteParaExcluir !== null}
        titulo="Excluir este ajuste de espécie?"
        descricao={
          ajusteParaExcluir
            ? `${ajusteParaExcluir.tipo === "adicionar" ? "Adição" : "Retirada"} de ${formatarPreco(Math.abs(ajusteParaExcluir.valorCentavos))} (${ajusteParaExcluir.motivo}) sai dos movimentos e do saldo da gaveta. Se foi só o valor ou o motivo errado, exclua e lance de novo.`
            : ""
        }
        onCancelar={() => setAjusteParaExcluir(null)}
        onConfirmar={excluirAjuste}
      />

      <p className="text-xs text-muted-foreground">
        Os movimentos ficam salvos no banco local deste computador.
      </p>
    </div>
  )
}
