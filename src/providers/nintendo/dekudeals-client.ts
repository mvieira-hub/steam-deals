// Lê a lista de desejos pública do DekuDeals (dekudeals.com/wishlist/<id>): nome, preço atual
// em BRL e desconto de cada jogo. É a fonte dos jogos Nintendo, como a wishlist pública da Steam
// é a fonte dos jogos da Steam — sem login, só raspando a página.

const BASE = "https://dekudeals.com";
// UA honesta e simples: o Cloudflare do DekuDeals barra UA que finge ser navegador, mas deixa passar esta.
const UA = "steam-deals-bot/1.0";

export interface NintendoJogo {
  /** Identificador do jogo no DekuDeals (…/items/<slug>). */
  slug: string;
  nome: string;
  finalCents: number;
  originalCents: number | null;
  discountPct: number;
  url: string;
}

/** A pessoa colou um link/id que não dá uma wishlist válida (ou ela está privada). */
export class ListaDekuInvalidaError extends Error {}

/** Aceita o id puro (`nqqfg3gsng`) ou o link completo da wishlist; devolve só o id. */
export function extrairIdDeku(texto: string): string | null {
  const t = texto.trim();
  return (t.match(/wishlist\/([a-z0-9]+)/i) ?? t.match(/^([a-z0-9]{4,})$/i))?.[1] ?? null;
}

export async function getDekuWishlist(entrada: string): Promise<NintendoJogo[]> {
  const id = extrairIdDeku(entrada);
  if (!id) throw new ListaDekuInvalidaError("Link da lista do DekuDeals inválido.");
  const resp = await fetch(`${BASE}/wishlist/${id}`, { headers: { "user-agent": UA } });
  if (resp.status === 404) throw new ListaDekuInvalidaError("Lista do DekuDeals não encontrada (ela está pública?).");
  if (!resp.ok) throw new Error(`DekuDeals respondeu ${resp.status}.`);
  return parseWishlist(await resp.text());
}

/** Separado da rede para dar para testar com um HTML gravado. */
export function parseWishlist(html: string): NintendoJogo[] {
  const jogos: NintendoJogo[] = [];
  for (const bloco of html.split("<a class='main-link'").slice(1)) {
    const slug = bloco.match(/^\s*href='\/items\/([^']+)'/)?.[1];
    if (!slug) continue;
    const nome = limparTexto(bloco.match(/<h6[^>]*>([\s\S]*?)<\/h6>/)?.[1] ?? "");
    // O preço fica logo depois do nome; corta antes dos ícones de plataforma para não pegar lixo.
    const corte = bloco.indexOf("platform-family-icon");
    const area = bloco.slice(0, corte >= 0 ? corte : 1500);
    const final = area.match(/<strong>\s*R\$\s*([\d.,]+)\s*<\/strong>/);
    if (!nome || !final) continue;
    const original = area.match(/<s[^>]*>\s*R\$\s*([\d.,]+)\s*<\/s>/);
    const desconto = area.match(/badge-danger[^>]*>\s*-?(\d+)\s*%/);
    jogos.push({
      slug,
      nome,
      finalCents: brlParaCents(final[1]!),
      originalCents: original ? brlParaCents(original[1]!) : null,
      discountPct: desconto ? Number(desconto[1]) : 0,
      url: `${BASE}/items/${slug}`,
    });
  }
  return jogos;
}

/** "1.234,56" → 123456 centavos; "329,90" → 32990. */
function brlParaCents(s: string): number {
  return Math.round(parseFloat(s.replace(/\./g, "").replace(",", ".")) * 100);
}

/** Tira tags e resolve entidades HTML comuns (Death&#39;s Door → Death's Door). */
function limparTexto(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}
