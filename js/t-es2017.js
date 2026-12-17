// Teste de sintaxe ES2017 (async/await). Falha silenciosa se nao houver suporte.
window.__sondaES2017 = false;
(async function () {
  const v = await Promise.resolve(7);
  window.__sondaES2017 = v === 7;
})();
