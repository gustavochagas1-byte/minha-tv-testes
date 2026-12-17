// Se o navegador nao entender a sintaxe ES2015, este arquivo inteiro falha
// e a marca abaixo nao e criada. Nenhum eval e usado.
window.__sondaES2015 = (() => {
  const a = 1;
  let b = 2;
  class X { soma() { return a + b; } }
  return `${new X().soma()}` === '3';
})();
