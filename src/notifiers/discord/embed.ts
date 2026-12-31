// Formato visual do alerta no Discord (embed). Puro: não faz rede.

import type { Alerta, AlertaNintendo, AlertaQualquer } from "../../domain/alerta.ts";
import type { Selo } from "../../domain/deal-evaluator.ts";
import { brl, mesAno } from "../../lib/format.ts";

/** Vermelho da Nintendo, para os cards do eShop. */
const COR_NINTENDO = 0xe60012;

const COR: Partial<Record<Selo, number>> = {
  MENOR_PRECO: 0x2ecc71,
  PERTO_DO_MENOR: 0xf1c40f,
  FALSA_OFERTA: 0xe74c3c,
  SEM_HISTORICO: 0x95a5a6,
};

const TITULO_SELO: Partial<Record<Selo, string>> = {
  MENOR_PRECO: "🟢 Menor preço da história na Steam",
  PERTO_DO_MENOR: "🟡 Perto do menor preço da história",
  FALSA_OFERTA: "🔴 Em promoção, mas já esteve mais barato",
  SEM_HISTORICO: "⚪ Em promoção (sem histórico de preço)",
};

export interface DiscordEmbed {
  title: string;
  url: string;
  description: string;
  color?: number;
  fields?: { name: string; value: string; inline: boolean }[];
  image?: { url: string };
  footer: { text: string };
}

const SELO_ICONE: Partial<Record<Selo, string>> = { MENOR_PRECO: "🟢", PERTO_DO_MENOR: "🟡", FALSA_OFERTA: "🔴", SEM_HISTORICO: "⚪" };
/** Limite do Discord para a descrição de um embed. */
const LIMITE_DESCRICAO = 4096;

/** Muitas ofertas num bloco só: uma linha por jogo, melhores primeiro. */
export function montarLista(alertas: AlertaQualquer[]): { description: string; color: number; footer: { text: string } } {
  const ordem: Selo[] = ["MENOR_PRECO", "PERTO_DO_MENOR", "SEM_HISTORICO", "FALSA_OFERTA"];
  const peso = (a: AlertaQualquer) =>
    a.plataforma === "nintendo" ? 5 : a.atingiuAlvo ? -1 : ordem.indexOf(a.selo);
  const ordenados = [...alertas].sort((a, b) => peso(a) - peso(b) || b.discountPct - a.discountPct);
  const soNintendo = alertas.every((a) => a.plataforma === "nintendo");

  const linhas: string[] = [];
  let tamanho = 0;
  for (const [i, a] of ordenados.entries()) {
    const linha = linhaLista(a);
    const resto = `\n… e mais ${ordenados.length - i}`;
    if (tamanho + linha.length + 1 + resto.length > LIMITE_DESCRICAO) {
      linhas.push(resto.trim());
      break;
    }
    linhas.push(linha);
    tamanho += linha.length + 1;
  }
  return {
    description: linhas.join("\n"),
    color: soNintendo ? COR_NINTENDO : COR.MENOR_PRECO!,
    footer: {
      text: soNintendo
        ? "🎮 Nintendo eShop · preços e histórico: DekuDeals"
        : "🎯 preço-alvo · 🟢 menor preço da história · 🟡 perto · 🔴 acima (já esteve mais barato) · ⚪ sem histórico",
    },
  };
}

function linhaLista(a: AlertaQualquer): string {
  if (a.plataforma === "nintendo") {
    return `🎮 [${a.nome}](${a.url}) — **${brl(a.finalCents)}**${etiquetaDesconto(a)}`;
  }
  const icone = a.atingiuAlvo ? "🎯" : (SELO_ICONE[a.selo] ?? "•");
  const loja = a.lojaNome !== "Steam" ? ` · ${a.lojaNome}` : "";
  return `${icone} [${a.nome}](${a.lojaUrl}) — **${brl(a.finalCents)}**${etiquetaDesconto(a)}${loja}`;
}

/** " `-75%`", ou nada quando o jogo não está com desconto (pode acontecer com preço-alvo). */
const etiquetaDesconto = (a: AlertaQualquer) => (a.discountPct > 0 ? ` \`-${a.discountPct}%\`` : "");

const COR_ALVO = 0x3498db;

/** <t:...:R> o próprio Discord mostra como "em 8 dias", no idioma de quem lê. */
const tempoRelativo = (d: Date) => `<t:${Math.floor(d.getTime() / 1000)}:R>`;

export function montarEmbed(a: AlertaQualquer): DiscordEmbed {
  if (a.plataforma === "nintendo") return embedNintendo(a);
  const precoAntigo = a.originalCents && a.originalCents > a.finalCents ? ` ~~${brl(a.originalCents)}~~` : "";
  const outraLoja = a.lojaNome !== "Steam";
  const fields: DiscordEmbed["fields"] = [];

  if (outraLoja && a.precoSteamCents !== null) {
    fields.push({ name: "Na Steam", value: brl(a.precoSteamCents), inline: true });
  }
  if (a.steamLowCents !== null) {
    const quando = a.steamLowEm ? ` (${mesAno(a.steamLowEm)})` : "";
    fields.push({ name: "Menor na Steam", value: `${brl(a.steamLowCents)}${quando}`, inline: true });
  }
  if (a.outraLojaLowCents !== null && a.outraLojaNome && a.outraLojaNome !== "Steam") {
    fields.push({ name: "Menor em outra loja", value: `${brl(a.outraLojaLowCents)} · ${a.outraLojaNome}`, inline: true });
  }
  if (a.reviewPct !== null) {
    fields.push({ name: "Reviews", value: `${a.reviewPct}% · ${a.reviewLabel ?? ""}`.trim(), inline: true });
  }
  if (a.terminaEm) {
    fields.push({ name: "Promoção termina", value: tempoRelativo(a.terminaEm), inline: true });
  }

  const linhaAlvo = a.atingiuAlvo && a.alvoCents != null ? `🎯 Chegou no seu preço-alvo (${brl(a.alvoCents)})` : "";
  const linhaLoja = outraLoja ? `💰 Mais barato na **${a.lojaNome}** (chave Steam)` : "";
  const cabecalho = [linhaAlvo, linhaLoja, TITULO_SELO[a.selo] ?? ""].filter(Boolean).join("\n");

  return {
    title: a.nome,
    url: a.lojaUrl,
    description: `${cabecalho}\n## ${brl(a.finalCents)}${precoAntigo} ${etiquetaDesconto(a)}`,
    color: COR[a.selo] ?? (a.atingiuAlvo ? COR_ALVO : undefined),
    fields,
    image: { url: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${a.appid}/header.jpg` },
    footer: { text: "Steam Deals · histórico de preços: IsThereAnyDeal" },
  };
}

/** Card de um jogo Nintendo (eShop, via DekuDeals). Sem imagem: a capa exigiria raspar cada página. */
function embedNintendo(a: AlertaNintendo): DiscordEmbed {
  const precoAntigo = a.originalCents && a.originalCents > a.finalCents ? ` ~~${brl(a.originalCents)}~~` : "";
  return {
    title: a.nome,
    url: a.url,
    description: `🎮 Nintendo eShop\n## ${brl(a.finalCents)}${precoAntigo} ${etiquetaDesconto(a)}`,
    color: COR_NINTENDO,
    footer: { text: "Steam Deals · Nintendo (eShop) via DekuDeals" },
  };
}
