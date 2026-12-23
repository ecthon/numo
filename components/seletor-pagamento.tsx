"use client"

import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  BanknoteIcon,
  Cancel01Icon,
  CheckmarkCircle01Icon,
  CreditCardIcon,
  QrCodeIcon,
} from "@hugeicons/core-free-icons"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  FORMAS_PAGAMENTO,
  ROTULOS_PAGAMENTO,
  montarPagamentoRecebido,
  totalPagamentos,
  validarPagamentoRecebido,
  valorNaForma,
  type FormaPagamento,
  type PagamentoAplicado,
  type PagamentoRecebido,
} from "@/lib/pagamentos"
import { campoParaCentavos, formatarPreco, precoParaCampo } from "@/lib/produtos"
import { cn } from "@/lib/utils"

const ICONES_FORMA: Record<FormaPagamento, typeof QrCodeIcon> = {
  pix: QrCodeIcon,
  cartao: CreditCardIcon,
  dinheiro: BanknoteIcon,
}

interface LinhaPagamento {
  forma: FormaPagamento
  valorTexto: string
}

/** Notas comuns para preencher o entregue em 1 toque e ver o troco. */
const NOTAS_CENTAVOS = [2000, 5000, 10000, 20000]

/**
 * Monta o pagamento de um valor devido: forma única em 1–2 toques
 * (a forma escolhida já vem com o total), dividido adicionando outra
 * forma com o que falta, e troco quando o cliente entrega mais em
 * espécie do que a parte em dinheiro. Avisa o pai com o pagamento
 * válido, ou null enquanto não fecha a conta.
 */
export function SeletorPagamento({
  valorDevidoCentavos,
  onMudar,
  idPrefixo = "pagamento",
}: {
  valorDevidoCentavos: number
  onMudar: (pagamento: PagamentoRecebido | null) => void
  idPrefixo?: string
}) {
  const [linhas, setLinhas] = React.useState<LinhaPagamento[]>([
    { forma: "pix", valorTexto: precoParaCampo(Math.max(0, valorDevidoCentavos)) },
  ])
  const [entregueTexto, setEntregueTexto] = React.useState("")

  // Se o devido muda (ex.: valor da baixa do fiado) e ainda é forma
  // única, a linha acompanha; dividido o operador ajusta vendo o falta.
  const devidoAnterior = React.useRef(valorDevidoCentavos)
  React.useEffect(() => {
    if (devidoAnterior.current === valorDevidoCentavos) return
    devidoAnterior.current = valorDevidoCentavos
    setLinhas((atuais) =>
      atuais.length === 1
        ? [
            {
              ...atuais[0],
              valorTexto: precoParaCampo(Math.max(0, valorDevidoCentavos)),
            },
          ]
        : atuais
    )
  }, [valorDevidoCentavos])

  const pagamentos: PagamentoAplicado[] = linhas.map((linha) => ({
    forma: linha.forma,
    valorCentavos: campoParaCentavos(linha.valorTexto) ?? 0,
  }))
  const totalAplicado = totalPagamentos(pagamentos)
  const faltaCentavos = valorDevidoCentavos - totalAplicado
  const emDinheiro = valorNaForma(pagamentos, "dinheiro")
  const temDinheiro = linhas.some((linha) => linha.forma === "dinheiro")
  const entregueCentavos = entregueTexto.trim()
    ? campoParaCentavos(entregueTexto)
    : null
  const entregueInvalido =
    entregueTexto.trim() !== "" && entregueCentavos === null
  const trocoCentavos =
    entregueCentavos !== null
      ? Math.max(0, entregueCentavos - emDinheiro)
      : 0
  const erro = entregueInvalido
    ? "Informe quanto o cliente entregou, ex.: 50,00."
    : validarPagamentoRecebido(
        valorDevidoCentavos,
        pagamentos,
        entregueCentavos
      )
  const valido = erro === null

  const onMudarRef = React.useRef(onMudar)
  React.useEffect(() => {
    onMudarRef.current = onMudar
  })
  React.useEffect(() => {
    onMudarRef.current(
      valido
        ? montarPagamentoRecebido(pagamentos, entregueCentavos)
        : null
    )
    // pagamentos é recriado a cada render; as dependências reais são
    // as linhas, o entregue e o devido.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas, entregueTexto, valorDevidoCentavos, valido])

  function tocarForma(forma: FormaPagamento) {
    if (linhas.some((linha) => linha.forma === forma)) return
    if (linhas.length === 1 && faltaCentavos === 0) {
      // Forma única já fechando a conta: tocar em outra só troca a forma.
      setLinhas([{ forma, valorTexto: linhas[0].valorTexto }])
      return
    }
    // Dividindo: a forma nova já entra com o que falta.
    setLinhas((atuais) => [
      ...atuais,
      { forma, valorTexto: precoParaCampo(Math.max(0, faltaCentavos)) },
    ])
  }

  function adicionarForma() {
    const livre = FORMAS_PAGAMENTO.find(
      (forma) => !linhas.some((linha) => linha.forma === forma)
    )
    if (!livre) return
    setLinhas((atuais) => [
      ...atuais,
      { forma: livre, valorTexto: precoParaCampo(Math.max(0, faltaCentavos)) },
    ])
  }

  function removerLinha(forma: FormaPagamento) {
    setLinhas((atuais) => atuais.filter((linha) => linha.forma !== forma))
    if (forma === "dinheiro") setEntregueTexto("")
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-label="Formas de pagamento"
      >
        {FORMAS_PAGAMENTO.map((forma) => {
          const ativa = linhas.some((linha) => linha.forma === forma)
          return (
            <button
              key={forma}
              type="button"
              aria-pressed={ativa}
              onClick={() => tocarForma(forma)}
              className={cn(
                "flex min-h-16 flex-col items-start justify-between gap-2 rounded-xl px-3 py-3 text-left transition-colors",
                ativa
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 hover:bg-muted"
              )}
            >
              <HugeiconsIcon
                icon={ICONES_FORMA[forma]}
                size={22}
                strokeWidth={1.8}
              />
              <span className="text-[15px] font-medium">
                {ROTULOS_PAGAMENTO[forma]}
              </span>
            </button>
          )
        })}
      </div>

      <ul className="flex flex-col gap-2" aria-label="Valores por forma">
        {linhas.map((linha) => (
          <li key={linha.forma} className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <Label htmlFor={`${idPrefixo}-${linha.forma}`}>
                {ROTULOS_PAGAMENTO[linha.forma]} (R$)
              </Label>
              <Input
                id={`${idPrefixo}-${linha.forma}`}
                value={linha.valorTexto}
                onChange={(e) =>
                  setLinhas((atuais) =>
                    atuais.map((atual) =>
                      atual.forma === linha.forma
                        ? { ...atual, valorTexto: e.target.value }
                        : atual
                    )
                  )
                }
                placeholder="0,00"
                inputMode="decimal"
                aria-invalid={
                  (campoParaCentavos(linha.valorTexto) ?? 0) <= 0
                }
                className="h-11 text-base tabular-nums"
                autoComplete="off"
              />
            </div>
            {linhas.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removerLinha(linha.forma)}
                aria-label={`Remover ${ROTULOS_PAGAMENTO[linha.forma]} do pagamento`}
                className="size-11 shrink-0 text-muted-foreground [&_svg]:size-5"
              >
                <HugeiconsIcon icon={Cancel01Icon} strokeWidth={1.8} />
              </Button>
            )}
          </li>
        ))}
      </ul>

      {linhas.length < FORMAS_PAGAMENTO.length && (
        <Button
          type="button"
          variant="secondary"
          onClick={adicionarForma}
          className="h-11 self-start px-4 text-[15px] [&_svg]:size-5"
        >
          <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
          Dividir com outra forma
        </Button>
      )}

      {temDinheiro && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${idPrefixo}-entregue`}>
            Cliente entregou em dinheiro (R$) — opcional, pra calcular o
            troco
          </Label>
          <Input
            id={`${idPrefixo}-entregue`}
            value={entregueTexto}
            onChange={(e) => setEntregueTexto(e.target.value)}
            placeholder={
              emDinheiro > 0 ? precoParaCampo(emDinheiro) : "Ex.: 50,00"
            }
            inputMode="decimal"
            aria-invalid={entregueInvalido}
            className="h-11 text-base tabular-nums"
            autoComplete="off"
          />
          {NOTAS_CENTAVOS.some((nota) => nota > emDinheiro) && (
            <div className="flex flex-wrap gap-2">
              {NOTAS_CENTAVOS.filter((nota) => nota > emDinheiro).map(
                (nota) => (
                  <Button
                    key={nota}
                    type="button"
                    variant="secondary"
                    onClick={() => setEntregueTexto(precoParaCampo(nota))}
                    className="h-11 rounded-full px-4 text-[15px] tabular-nums"
                  >
                    {formatarPreco(nota)}
                  </Button>
                )
              )}
            </div>
          )}
        </div>
      )}

      {trocoCentavos > 0 && (
        <p className="flex items-center justify-between rounded-xl bg-primary/10 px-4 py-3">
          <span className="text-[15px] font-medium">Troco</span>
          <span className="text-xl font-semibold tabular-nums">
            {formatarPreco(trocoCentavos)}
          </span>
        </p>
      )}

      <p
        className={cn(
          "flex items-center gap-2 text-sm",
          valido ? "text-muted-foreground" : "text-destructive"
        )}
        role="status"
      >
        {valido ? (
          <>
            <HugeiconsIcon
              icon={CheckmarkCircle01Icon}
              size={18}
              strokeWidth={1.8}
              className="shrink-0"
            />
            Conta fechada: {formatarPreco(totalAplicado)}
            {linhas.length > 1 &&
              ` (${pagamentos
                .map(
                  (p) =>
                    `${ROTULOS_PAGAMENTO[p.forma]} ${formatarPreco(p.valorCentavos)}`
                )
                .join(" + ")})`}
          </>
        ) : faltaCentavos > 0 &&
          !entregueInvalido &&
          pagamentos.every((p) => p.valorCentavos > 0) ? (
          `Falta ${formatarPreco(faltaCentavos)} — ajuste os valores ou adicione outra forma.`
        ) : (
          erro
        )}
      </p>
    </div>
  )
}
