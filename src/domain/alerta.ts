import type { Selo } from "./deal-evaluator.ts";

/** Tudo que um canal (Discord, Telegram...) precisa para montar a mensagem de uma oferta. */
export interface Alerta {
  /** Ausente nos alertas antigos; tratado como "steam". */
  plataforma?: "steam";
  appid: number;
  nome: string;
  url: string;
  selo: Selo;
  finalCents: number;
  originalCents: number | null;
  discountPct: number;
  terminaEm: Date | null;
  steamLowCents: number | null;
  steamLowEm: Date | null;
  outraLojaLowCents: number | null;
  outraLojaNome: string | null;
  reviewPct: number | null;
  reviewLabel: string | null;
  /** Seu preço-alvo para o jogo, quando houver; atingiuAlvo = o preço atual chegou nele. */
  alvoCents?: number | null;
  atingiuAlvo?: boolean;
  /**
   * Loja do `finalCents` (o mais barato que ativa na Steam): "Steam" ou outra (Nuuvem, GMG...).
   * `lojaUrl` leva à oferta; `precoSteamCents` é o preço na Steam, para comparar quando a loja é outra.
   */
  lojaNome: string;
  lojaUrl: string;
  precoSteamCents: number | null;
}

/** Oferta de um jogo Nintendo, vinda da lista pública do DekuDeals (preços em BRL do eShop). */
export interface AlertaNintendo {
  plataforma: "nintendo";
  /** …/items/<slug> no DekuDeals. */
  slug: string;
  nome: string;
  url: string;
  finalCents: number;
  originalCents: number | null;
  discountPct: number;
}

/** Um alerta de qualquer plataforma. A plataforma decide como o card é montado. */
export type AlertaQualquer = Alerta | AlertaNintendo;

/**
 * Identidade de uma oferta, usada para não alertar duas vezes a mesma coisa.
 * Steam: mesmo jogo + loja + preço + data de fim. Nintendo: mesmo jogo + preço.
 * Preço caiu mais, mudou a loja, ou começou outra promoção = alerta novo.
 */
export function chaveAlerta(a: AlertaQualquer): string {
  if (a.plataforma === "nintendo") return `nintendo:${a.slug}:${a.finalCents}`;
  const fim = a.terminaEm ? a.terminaEm.toISOString().slice(0, 10) : "sem-fim";
  return `${a.appid}:${a.lojaNome}:${a.finalCents}:${fim}`;
}

/** O que vai para o canal de uma vez: um título, um texto opcional e as ofertas. */
export interface Mensagem {
  titulo: string;
  texto?: string;
  alertas: AlertaQualquer[];
  /** cards: um bloco visual por jogo. lista: todos numa lista compacta (muitas ofertas de uma vez). */
  formato: "cards" | "lista";
}

/** Porta de saída: cada canal de notificação implementa esta interface. */
export interface Notifier {
  enviar(mensagem: Mensagem): Promise<void>;
}
