"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

// Campos gêmeos dos diálogos de saída e de espécie: mesmo desenho e
// comportamento, parametrizados por id, placeholder, erro e sugestões.
interface CampoValorProps {
  id: string
  valor: string
  onValor: (valor: string) => void
  placeholder: string
  erro?: string
}

export function CampoValor({
  id,
  valor,
  onValor,
  placeholder,
  erro,
}: CampoValorProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Valor (R$)</Label>
      <Input
        id={id}
        value={valor}
        onChange={(e) => onValor(e.target.value)}
        placeholder={placeholder}
        inputMode="decimal"
        aria-invalid={!!erro}
        className="h-11 text-base"
        autoComplete="off"
      />
      {erro && (
        <p className="text-sm text-destructive">{erro}</p>
      )}
    </div>
  )
}

interface CampoMotivoProps {
  id: string
  motivo: string
  onMotivo: (motivo: string) => void
  placeholder: string
  erro?: string
  sugestoes: string[]
}

export function CampoMotivo({
  id,
  motivo,
  onMotivo,
  placeholder,
  erro,
  sugestoes,
}: CampoMotivoProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Motivo</Label>
      <Input
        id={id}
        value={motivo}
        onChange={(e) => onMotivo(e.target.value)}
        placeholder={placeholder}
        aria-invalid={!!erro}
        className="h-11 text-base"
        autoComplete="off"
      />
      {erro && (
        <p className="text-sm text-destructive">{erro}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {sugestoes.map((sugestao) => (
          <Button
            key={sugestao}
            type="button"
            variant="secondary"
            onClick={() => onMotivo(sugestao)}
            className={cn(
              "h-11 rounded-full px-4 text-sm",
              motivo === sugestao &&
                "bg-primary text-primary-foreground hover:bg-primary/90"
            )}
          >
            {sugestao}
          </Button>
        ))}
      </div>
    </div>
  )
}
