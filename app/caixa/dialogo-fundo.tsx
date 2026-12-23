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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  campoParaCentavos,
  formatarDiaExtenso,
  formatarPreco,
  precoParaCampo,
} from "@/lib/formatacao"
import { validarValorFundo, type FundoCaixa } from "@/lib/fundos-caixa"

interface DialogoFundoProps {
  aberto: boolean
  onAbertoChange: (aberto: boolean) => void
  dia: Date | null
  fundoAtual: FundoCaixa | null
  onSalvar: (valorCentavos: number) => void
}

export function DialogoFundo({
  aberto,
  onAbertoChange,
  dia,
  fundoAtual,
  onSalvar,
}: DialogoFundoProps) {
  const [valorFundo, setValorFundo] = React.useState("")
  const [erroFundo, setErroFundo] = React.useState<string | null>(null)

  // Abrir preenche com o fundo atual do dia exibido, como antes; com o
  // diálogo aberto, o que o operador digita não é sobrescrito.
  const [estavaAberto, setEstavaAberto] = React.useState(aberto)
  if (aberto !== estavaAberto) {
    setEstavaAberto(aberto)
    if (aberto) {
      setValorFundo(
        fundoAtual ? precoParaCampo(fundoAtual.valorCentavos) : ""
      )
      setErroFundo(null)
    }
  }

  function salvarFundo(evento: React.FormEvent) {
    evento.preventDefault()
    if (!dia) return
    const valorCentavos = campoParaCentavos(valorFundo)
    const erro = validarValorFundo(valorCentavos)
    setErroFundo(erro)
    if (erro || valorCentavos === null) return
    onSalvar(valorCentavos)
  }

  return (
    <Dialog open={aberto} onOpenChange={onAbertoChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {fundoAtual
              ? "Corrigir fundo de troco"
              : "Lançar fundo de troco"}
          </DialogTitle>
          <DialogDescription>
            O dinheiro em espécie que já estava na gaveta na abertura
            {dia ? ` de ${formatarDiaExtenso(dia).toLowerCase()}` : ""}.
            O fundo não é receita: ele é o valor inicial do saldo
            &ldquo;Dinheiro na gaveta&rdquo;, sem mexer no recebido nem no saldo do
            dia. Lançar uma contagem nova vira a nova base do saldo.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvarFundo} className="flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-2">
            <Label htmlFor="fundo-valor">Valor contado na gaveta (R$)</Label>
            <Input
              id="fundo-valor"
              value={valorFundo}
              onChange={(e) => setValorFundo(e.target.value)}
              placeholder="50,00"
              inputMode="decimal"
              aria-invalid={!!erroFundo}
              className="h-11 text-base"
              autoComplete="off"
            />
            {erroFundo && (
              <p className="text-sm text-destructive">{erroFundo}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Abriu sem dinheiro na gaveta? Lance 0 — assim o dia fica
              registrado como conferido, diferente de não lançar nada.
              {fundoAtual &&
                ` Valor atual: ${formatarPreco(fundoAtual.valorCentavos)}.`}
            </p>
          </div>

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
              {fundoAtual ? "Salvar correção" : "Lançar fundo"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
