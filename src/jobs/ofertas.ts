// Junta preço da Steam + loja mais barata + menor preço + regras numa linha por jogo.
// Puro: usado pelo job e pelo spike.

import type { Alerta } from "../domain/alerta.ts";
import { avaliar, type Avaliacao, type Regras } from "../domain/deal-evaluator.ts";
import type { HistoricalLow, MelhorLoja } from "../providers/itad/itad-client.ts";
import type { StorePrice } from "../providers/steam/steam-client.ts";

export interface LinhaOferta {
  preco: StorePrice;
  menor: HistoricalLow | undefined;
  /** Loja mais barata que ativa na Steam (pode ser a própria Steam). */
  loja: { nome: string; precoCents: number; cut: number; url: string } | null;
  avaliacao: Avaliacao;
  /** Preenchido só quando a oferta merece alerta. */
  alerta: Alerta | null;
}

export function montarOfertas(
  precos: StorePrice[],
  menores: Map<number, HistoricalLow>,
  regras: Regras,
  /** appid → preço-alvo em centavos. */
  alvos: Map<number, number> = new Map(),
  /** appid → loja mais barata que ativa na Steam, fora a Steam (ITAD). */
  melhores: Map<number, MelhorLoja> = new Map(),
): LinhaOferta[] {
  return precos.map((p) => {
    const menor = menores.get(p.appid);
    const alvoCents = alvos.get(p.appid) ?? null;
    const loja = lojaMaisBarata(p, melhores.get(p.appid));

    const avaliacao = avaliar(
      {
        finalCents: loja?.precoCents ?? null,
        discountPct: loja?.cut ?? 0,
        reviewPct: p.reviewPct,
        steamLowCents: menor?.steamLowCents ?? null,
        anyStoreLowCents: menor?.anyStoreLowCents ?? null,
        alvoCents,
      },
      regras,
    );

    const alerta: Alerta | null =
      avaliacao.alertar && loja
        ? {
            appid: p.appid,
            nome: p.name,
            url: p.url,
            selo: avaliacao.selo,
            finalCents: loja.precoCents,
            originalCents: loja.nome === "Steam" ? p.originalCents : null,
            discountPct: loja.cut,
            terminaEm: loja.nome === "Steam" ? p.discountEndsAt : null,
            steamLowCents: menor?.steamLowCents ?? null,
            steamLowEm: menor?.steamLowAt ?? null,
            outraLojaLowCents: menor?.anyStoreLowCents ?? null,
            outraLojaNome: menor?.anyStoreName ?? null,
            reviewPct: p.reviewPct,
            reviewLabel: p.reviewLabel,
            alvoCents,
            atingiuAlvo: avaliacao.atingiuAlvo ?? false,
            lojaNome: loja.nome,
            lojaUrl: loja.url,
            precoSteamCents: p.finalCents,
          }
        : null;
    return { preco: p, menor, loja, avaliacao, alerta };
  });
}

/** A mais barata entre o preço da Steam e a melhor loja de chave Steam (Nuuvem, GMG...). */
function lojaMaisBarata(p: StorePrice, outra: MelhorLoja | undefined): LinhaOferta["loja"] {
  const steam = p.finalCents !== null ? { nome: "Steam", precoCents: p.finalCents, cut: p.discountPct, url: p.url } : null;
  if (!outra) return steam;
  if (!steam) return { nome: outra.lojaNome, precoCents: outra.precoCents, cut: outra.cut, url: outra.url };
  return outra.precoCents < steam.precoCents
    ? { nome: outra.lojaNome, precoCents: outra.precoCents, cut: outra.cut, url: outra.url }
    : steam;
}
