// Monta as mensagens (texto e formato), independente do canal. Puro.

import type { Alerta, AlertaNintendo, Mensagem } from "./alerta.ts";
import type { EventoSteam, FaseEvento } from "./evento.ts";

const dataCurta = (d: Date) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
const dataHora = (d: Date) =>
  d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

/** Muitas ofertas de uma vez viram uma lista só, em vez de uma avalanche de cards. */
export function mensagemOfertas(alertas: Alerta[], resumoAcimaDe: number): Mensagem {
  const n = alertas.length;
  return {
    titulo: n === 1 ? "🎮 1 oferta na sua wishlist" : `🎮 ${n} ofertas na sua wishlist`,
    alertas,
    formato: n > resumoAcimaDe ? "lista" : "cards",
  };
}

/** Ofertas de jogos Nintendo (eShop via DekuDeals), em mensagem própria. */
export function mensagemNintendo(alertas: AlertaNintendo[], resumoAcimaDe: number): Mensagem {
  const n = alertas.length;
  return {
    titulo: n === 1 ? "🎮 1 oferta na sua lista da Nintendo" : `🎮 ${n} ofertas na sua lista da Nintendo`,
    alertas,
    formato: n > resumoAcimaDe ? "lista" : "cards",
  };
}

/**
 * Aviso de evento. `alertas` são os jogos da wishlist em promoção; `emPromocao` é a contagem
 * total em promoção (igual a alertas.length, salvo quando algum é barrado por filtro de desconto/nota).
 */
export function mensagemEvento(
  evento: EventoSteam,
  fase: FaseEvento,
  alertas: Alerta[],
  emPromocao: number,
  resumoAcimaDe: number,
): Mensagem {
  const formato = alertas.length > resumoAcimaDe ? "lista" : "cards";
  switch (fase) {
    case "lembrete":
      return {
        titulo: `⏰ Amanhã começa a ${evento.nome}`,
        texto: `De ${dataHora(evento.inicio)} até ${dataCurta(evento.fim)}. Eu aviso quando começar, com os jogos da sua wishlist em promoção.`,
        alertas: [],
        formato,
      };
    case "inicio":
      return {
        titulo: `🎉 Começou a ${evento.nome}`,
        texto:
          `Vai até ${dataCurta(evento.fim)}. ` +
          (emPromocao
            ? `${emPromocao} jogo(s) da sua wishlist em promoção${alertas.length ? ":" : "."}`
            : "Nenhum jogo da sua wishlist em promoção por enquanto."),
        alertas,
        formato,
      };
    case "ultimo_dia":
      return {
        titulo: `⌛ Último dia da ${evento.nome}`,
        texto: `Termina ${dataHora(evento.fim)}. Jogos da sua wishlist ainda em promoção:`,
        alertas,
        formato,
      };
  }
}
