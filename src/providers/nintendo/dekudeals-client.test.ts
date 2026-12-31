import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extrairIdDeku, parseWishlist } from "./dekudeals-client.ts";

// Trecho no formato real da página do DekuDeals: um jogo sem desconto e um em promoção.
const HTML = `
<div class='wishlist'>
  <div class='d-flex flex-column flex-grow-1'>
    <a class='main-link' href='/items/astral-chain'> <h6 class='line-clamp-3 m-0'>ASTRAL CHAIN</h6> </a>
    <div class='d-flex align-items-center text-tight'> <strong>R$329,90</strong> </div>
    <div class='platform-family-icon'><svg></svg></div>
  </div>
  <div class='d-flex flex-column flex-grow-1'>
    <a class='main-link' href='/items/deaths-door'> <h6 class='line-clamp-3 m-0'>Death&#39;s Door</h6> </a>
    <div class='d-flex align-items-center text-tight'>
      <s class='text-muted'>R$101,95</s> <strong>R$20,39</strong>
      <span class='badge badge-danger p-1'>-80%</span>
    </div>
    <div class='platform-family-icon'><svg></svg></div>
  </div>
</div>`;

describe("dekudeals parseWishlist", () => {
  const jogos = parseWishlist(HTML);

  it("lê todos os jogos da lista", () => {
    assert.equal(jogos.length, 2);
    assert.deepEqual(jogos.map((j) => j.slug), ["astral-chain", "deaths-door"]);
  });

  it("jogo sem desconto: só o preço cheio, sem corte", () => {
    const astral = jogos[0]!;
    assert.equal(astral.nome, "ASTRAL CHAIN");
    assert.equal(astral.finalCents, 32990);
    assert.equal(astral.originalCents, null);
    assert.equal(astral.discountPct, 0);
    assert.equal(astral.url, "https://dekudeals.com/items/astral-chain");
  });

  it("jogo em promoção: preço atual, preço cheio, desconto e nome com entidade HTML", () => {
    const dd = jogos[1]!;
    assert.equal(dd.nome, "Death's Door");
    assert.equal(dd.finalCents, 2039);
    assert.equal(dd.originalCents, 10195);
    assert.equal(dd.discountPct, 80);
  });

  it("lista vazia não quebra", () => {
    assert.deepEqual(parseWishlist("<html><body>nada aqui</body></html>"), []);
  });
});

describe("extrairIdDeku", () => {
  it("aceita link completo, com ou sem https", () => {
    assert.equal(extrairIdDeku("https://dekudeals.com/wishlist/nqqfg3gsng"), "nqqfg3gsng");
    assert.equal(extrairIdDeku("dekudeals.com/wishlist/abc123"), "abc123");
  });

  it("aceita o id puro", () => {
    assert.equal(extrairIdDeku("  nqqfg3gsng  "), "nqqfg3gsng");
  });

  it("recusa o que não é id/link", () => {
    assert.equal(extrairIdDeku("não é link"), null);
    assert.equal(extrairIdDeku(""), null);
  });
});
