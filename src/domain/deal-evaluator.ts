// Regra pura (sem rede, sem banco): o quanto uma oferta vale a pena e se merece alerta.

export type Selo = "MENOR_PRECO" | "PERTO_DO_MENOR" | "FALSA_OFERTA" | "SEM_HISTORICO" | "SEM_DESCONTO" | "INDISPONIVEL";

export const SELO_LABEL: Record<Selo, string> = {
  MENOR_PRECO: "🟢 menor preço",
  PERTO_DO_MENOR: "🟡 perto do menor",
  FALSA_OFERTA: "🔴 acima do menor",
  SEM_HISTORICO: "⚪ sem histórico",
  SEM_DESCONTO: "· sem desconto",
  INDISPONIVEL: "· indisponível",
};

export interface Regras {
  /** Até quantos % acima do menor histórico ainda é 🟡 (resto vira 🔴). Só afeta o selo, não o alerta. */
  margemPertoPct: number;
  /** Desconto mínimo para alertar. 0 = qualquer promoção alerta. */
  descontoMinPct: number;
  /** Nota mínima de reviews (% positivas). 0 = sem filtro. Jogo sem análises sempre passa. */
  reviewMinPct: number;
  /** Menor preço de referência (para o selo): só o da Steam ou o de qualquer loja. */
  referencia: "steam" | "qualquer";
}

export interface Oferta {
  finalCents: number | null;
  discountPct: number;
  reviewPct: number | null;
  steamLowCents: number | null;
  anyStoreLowCents: number | null;
  /** Preço-alvo que você definiu para o jogo, se houver. */
  alvoCents?: number | null;
}

export interface Avaliacao {
  selo: Selo;
  alertar: boolean;
  /** Preço atual está igual ou abaixo do seu preço-alvo. */
  atingiuAlvo?: boolean;
  /** Por que não alerta, quando o selo sozinho alertaria (filtro de desconto ou nota). */
  barradoPor?: string;
}

export function avaliar(o: Oferta, r: Regras): Avaliacao {
  const selo = calcularSelo(o, r);

  // Preço-alvo é escolha explícita sua: alerta mesmo sem desconto e sem passar pelos filtros.
  if (o.alvoCents != null && o.finalCents !== null && o.finalCents <= o.alvoCents) {
    return { selo, alertar: true, atingiuAlvo: true };
  }

  // Qualquer jogo em promoção alerta; o selo (🟢/🟡/🔴/⚪) é só a informação de como está
  // em relação ao menor preço da história.
  if (o.finalCents === null || o.discountPct === 0) return { selo, alertar: false };

  if (o.discountPct < r.descontoMinPct) {
    return { selo, alertar: false, barradoPor: `desconto ${o.discountPct}% < ${r.descontoMinPct}%` };
  }
  if (r.reviewMinPct > 0 && o.reviewPct !== null && o.reviewPct < r.reviewMinPct) {
    return { selo, alertar: false, barradoPor: `nota ${o.reviewPct}% < ${r.reviewMinPct}%` };
  }
  return { selo, alertar: true };
}

function calcularSelo(o: Oferta, r: Regras): Selo {
  if (o.finalCents === null) return "INDISPONIVEL";
  // Sem desconto não é oferta, mesmo que o preço cheio seja o menor (jogo que nunca entrou em promoção).
  if (o.discountPct === 0) return "SEM_DESCONTO";

  const low = referencia(o, r);
  if (low === null) return "SEM_HISTORICO";
  if (o.finalCents <= low) return "MENOR_PRECO";
  return o.finalCents <= low * (1 + r.margemPertoPct / 100) ? "PERTO_DO_MENOR" : "FALSA_OFERTA";
}

function referencia(o: Oferta, r: Regras): number | null {
  if (r.referencia === "steam" || o.anyStoreLowCents === null) return o.steamLowCents;
  if (o.steamLowCents === null) return o.anyStoreLowCents;
  return Math.min(o.steamLowCents, o.anyStoreLowCents);
}
