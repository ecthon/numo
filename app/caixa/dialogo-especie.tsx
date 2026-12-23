"use client"

import * as React from "react"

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
import {
  ROTULOS_AJUSTE_ESPECIE,
  validarAjusteEspecie,
  type TipoAjusteEspecie,
} from "@/lib/ajustes-especie"
import { campoParaCentavos } from "@/lib/formatacao"

import { CampoMotivo, CampoValor } from "./campos-dialogo"

const SUGESTOES_MOTIVO_AJUSTE: Record<TipoAjusteEspecie, string[]> = {
  adicionar: ["Troco miúdo", "Reforço de caixa", "Ajuste de contagem"],
  retirar: ["Retirada de notas", "Ajuste de contagem"],
}

interface FormularioAjuste {
  tipo: TipoAjusteEspecie
  valor: string
  motivo: string
}

const FORMULARIO_AJUSTE_VAZIO: FormularioAjuste = {
  tipo: "adicionar",
  valor: "",
  motivo: "",
}

export interface DadosAjuste {
  tipo: TipoAjusteEspecie
  valorCentavos: number
  motivo: string
}

interface DialogoEspecieProps {
  aberto: boolean
  onAbertoChange: (aberto: boolean) => void
  deslocamento: number
  onSalvar: (dados: DadosAjuste) => void
}

export function DialogoEspecie({
  aberto,
  onAbertoChange,
  deslocamento,
  onSalvar,
}: DialogoEspecieProps) {
  const [formAjuste, setFormAjuste] =
    React.useState<FormularioAjuste>(FORMULARIO_AJUSTE_VAZIO)
  const [errosAjuste, setErrosAjuste] = React.useState<{
    valor?: string
    motivo?: string
  }>({})

  // Abrir sempre começa do formulário vazio, como antes.
  const [estavaAberto, setEstavaAberto] = React.useState(aberto)
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto)
    if (aberto) {
      setFormAjuste(FORMULARIO_AJUSTE_VAZIO)
      setErrosAjuste({})
    }
  }

  function salvarAjuste(evento: React.FormEvent) {
    evento.preventDefault()
    const valorCentavos = campoParaCentavos(formAjuste.valor)
    const erros = validarAjusteEspecie(valorCentavos, formAjuste.motivo)
    setErrosAjuste(erros)
    if (erros.valor || erros.motivo || valorCentavos === null) return
    onSalvar({
      tipo: formAjuste.tipo,
      valorCentavos,
      motivo: formAjuste.motivo,
    })
  }

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Movimentar espécie</DialogTitle>
          <DialogDescription>
            Adicionar ou retirar notas e moedas da gaveta sem ser venda —
            reforço de troco miúdo, retirada de notas, ajuste de contagem.
            Só mexe no saldo &ldquo;Dinheiro na gaveta&rdquo;: não é receita nem
            despesa.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvarAjuste} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label>Tipo</Label>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tipo de ajuste de espécie">
              {(["adicionar", "retirar"] as TipoAjusteEspecie[]).map((tipo) => (
                <Button
                  key={tipo}
                  type="button"
                  variant={formAjuste.tipo === tipo ? "default" : "secondary"}
                  aria-pressed={formAjuste.tipo === tipo}
                  onClick={() => setFormAjuste({ ...formAjuste, tipo })}
                  className="h-11 text-[15px]"
                >
                  {ROTULOS_AJUSTE_ESPECIE[tipo]}
                </Button>
              ))}
            </div>
          </div>

                <CampoValor
                  id="ajuste-valor"
                  valor={formAjuste.valor}
                  onValor={(valor) => setFormAjuste({ ...formAjuste, valor })}
                  placeholder="20,00"
                  erro={errosAjuste.valor}
                />

                <CampoMotivo
                  id="ajuste-motivo"
                  motivo={formAjuste.motivo}
                  onMotivo={(motivo) => setFormAjuste({ ...formAjuste, motivo })}
                  placeholder="Ex.: troco miúdo"
                  erro={errosAjuste.motivo}
                  sugestoes={SUGESTOES_MOTIVO_AJUSTE[formAjuste.tipo]}
                />

          <p className="text-xs text-muted-foreground">
            Retirada para comprar ou pagar alguma coisa continua sendo
            &ldquo;Nova saída&rdquo;. O lançamento é de agora e entra no dia de hoje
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
              {formAjuste.tipo === "adicionar"
                ? "Adicionar à gaveta"
                : "Retirar da gaveta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
