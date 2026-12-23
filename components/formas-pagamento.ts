import {
  BanknoteIcon,
  CreditCardIcon,
  QrCodeIcon,
} from "@hugeicons/core-free-icons"

import type { FormaPagamento } from "@/lib/pagamentos"

/**
 * Ícone de cada forma de pagamento, num lugar só (Caixa e seletor
 * de pagamento). A lista e os rótulos das formas vivem em
 * lib/pagamentos.ts; aqui fica só a parte visual.
 */
export const ICONES_FORMA: Record<FormaPagamento, typeof QrCodeIcon> = {
  pix: QrCodeIcon,
  cartao: CreditCardIcon,
  dinheiro: BanknoteIcon,
}
