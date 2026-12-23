"use client"

import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"

import { ICONES_FORMA } from "@/components/formas-pagamento"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { campoParaCentavos } from "@/lib/formatacao"
import {
  ROTULOS_SAIDA,
  validarSaidaCaixa,
  type TipoSaidaCaixa,
} from "@/lib/lancamentos-caixa"
import {
  FORMAS_PAGAMENTO,
  ROTULOS_PAGAMENTO,
  type FormaPagamento,
} from "@/lib/pagamentos"

import { CampoMotivo, CampoValor } from "./campos-dialogo"

const SUGESTOES_MOTIVO: Record<TipoSaidaCaixa, string[]> = {
  retirada: ["Comprar refrigerante", "Comprar insumos", "Troco", "Depósito"],
  despesa: ["Fornecedor", "Comprar refrigerante", "Comprar insumos", "Manutenção"],
}

interface FormularioSaida {
  tipo: TipoSaidaCaixa
  valor: string
  forma: FormaPagamento
  motivo: string
}

const FORMULARIO_SAIDA_VAZIO: FormularioSaida = {
  tipo: "retirada",
  valor: "",
  forma: "dinheiro",
  motivo: "",
}

export interface DadosSaida {
  tipo: TipoSaidaCaixa
  valorCentavos: number
  forma: FormaPagamento
  motivo: string
}

interface DialogoSaidaProps {
  aberto: boolean
  onAbertoChange: (aberto: boolean) => void
  deslocamento: number
  onSalvar: (dados: DadosSaida) => void
}

export function DialogoSaida({
  aberto,
  onAbertoChange,
  deslocamento,
  onSalvar,
}: DialogoSaidaProps) {
  const [formSaida, setFormSaida] =
    React.useState<FormularioSaida>(FORMULARIO_SAIDA_VAZIO)
  const [errosSaida, setErrosSaida] = React.useState<{
    valor?: string
    motivo?: string
  }>({})

  // Abrir sempre começa do formulário vazio, como antes.
  const [estavaAberto, setEstavaAberto] = React.useState(aberto)
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto)
    if (aberto) {
      setFormSaida(FORMULARIO_SAIDA_VAZIO)
      setErrosSaida({})
    }
  }

  function salvarSaida(evento: React.FormEvent) {
    evento.preventDefault()
    const valorCentavos = campoParaCentavos(formSaida.valor)
    const erros = validarSaidaCaixa(valorCentavos, formSaida.motivo)
    setErrosSaida(erros)
    if (erros.valor || erros.motivo || valorCentavos === null) return
    onSalvar({
      tipo: formSaida.tipo,
      valorCentavos,
      forma: formSaida.forma,
      motivo: formSaida.motivo,
    })
  }

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova saída do caixa</DialogTitle>
          <DialogDescription>
            Retirada é o dinheiro que sai da gaveta (comprar fora, troco,
            depósito). Despesa é compra ou fornecedor pago pelo caixa. A
            saída não diminui o recebido de vendas.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvarSaida} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label>Tipo</Label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de saída">
              {(["retirada", "despesa"] as TipoSaidaCaixa[]).map((tipo) => (
                <Button
                  key={tipo}
                  type="button"
                  variant={formSaida.tipo === tipo ? "default" : "secondary"}
                  aria-pressed={formSaida.tipo === tipo}
                  onClick={() => setFormSaida({ ...formSaida, tipo })}
                  className="h-11 text-[15px]"
                >
                  {ROTULOS_SAIDA[tipo]}
                </Button>
              ))}
            </div>
          </div>

                <CampoValor
                  id="saida-valor"
                  valor={formSaida.valor}
                  onValor={(valor) => setFormSaida({ ...formSaida, valor })}
                  placeholder="50,00"
                  erro={errosSaida.valor}
                />

          <div className="flex flex-col gap-2">
            <Label>Forma</Label>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Forma da saída">
              {FORMAS_PAGAMENTO.map((forma) => (
                <Button
                  key={forma}
                  type="button"
                  variant={formSaida.forma === forma ? "default" : "secondary"}
                  aria-pressed={formSaida.forma === forma}
                  onClick={() => setFormSaida({ ...formSaida, forma })}
                  className="h-11 px-2 text-[15px] [&_svg]:size-5"
                >
                  <HugeiconsIcon
                    icon={ICONES_FORMA[forma]}
                    strokeWidth={1.8}
                  />
                  {ROTULOS_PAGAMENTO[forma]}
                </Button>
              ))}
            </div>
          </div>

                <CampoMotivo
                  id="saida-motivo"
                  motivo={formSaida.motivo}
                  onMotivo={(motivo) => setFormSaida({ ...formSaida, motivo })}
                  placeholder="Ex.: comprar refrigerante"
                  erro={errosSaida.motivo}
                  sugestoes={SUGESTOES_MOTIVO[formSaida.tipo]}
                />

          <p className="text-xs text-muted-foreground">
            O lançamento é de agora e entra no caixa de hoje
            {deslocamento !== 0
              ? " — ao salvar, a tela volta pra hoje pra você conferir."
              : "."}
          </p>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onAbertoChange(false)}
              className="h-11 px-5 text-[15px]"
            >
              Cancelar
            </Button>
            <Button type="submit" className="h-11 px-5 text-[15px]">
              Lançar saída
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
