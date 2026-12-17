/* Minha TV - Sonda T-21.
 * Mede o que o navegador do Chromecast oferece. Escrito em ES5 de proposito,
 * para rodar mesmo em navegador antigo. Nao envia nada a nenhum servidor:
 * a unica requisicao e um arquivo deste mesmo site (teste.json).
 */
(function () {
  'use strict';

  var inicio = new Date();
  var resultados = [];   // {id, rotulo, valor, ok, critico}
  var pendentes = 0;

  function el(id) { return document.getElementById(id); }

  function dois(n) { return (n < 10 ? '0' : '') + n; }

  function registrar(id, rotulo, valor, ok, critico) {
    for (var i = 0; i < resultados.length; i++) {
      if (resultados[i].id === id) { resultados.splice(i, 1); break; }
    }
    resultados.push({ id: id, rotulo: rotulo, valor: String(valor), ok: ok, critico: !!critico });
    desenhar();
  }

  function tentar(id, rotulo, critico, fn) {
    var valor, ok;
    try {
      var r = fn();
      valor = r.valor; ok = r.ok;
    } catch (e) {
      valor = 'erro: ' + (e && e.name ? e.name : e); ok = false;
    }
    registrar(id, rotulo, valor, ok, critico);
  }

  function existe(nome) {
    return { valor: typeof window[nome] !== 'undefined' ? 'sim' : 'não', ok: typeof window[nome] !== 'undefined' };
  }

  // ---------- testes sincronos ----------
  function testesSincronos() {
    tentar('iframe', 'Dentro de iframe', false, function () {
      var dentro;
      try { dentro = window.self !== window.top; } catch (e) { dentro = true; }
      return { valor: dentro ? 'sim' : 'não', ok: null };
    });

    tentar('origem', 'Página-mãe', false, function () {
      var ao = window.location.ancestorOrigins;
      var v = (ao && ao.length) ? ao[0] : (document.referrer ? 'referrer presente' : '-');
      return { valor: v, ok: null };
    });

    tentar('tela', 'Janela / tela / DPR', false, function () {
      return {
        valor: window.innerWidth + 'x' + window.innerHeight + ' / ' +
               screen.width + 'x' + screen.height + ' / ' + (window.devicePixelRatio || 1),
        ok: null
      };
    });

    tentar('https', 'Página em HTTPS', true, function () {
      var p = window.location.protocol;
      var local = /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
      return { valor: p + (local ? ' (teste local)' : ''), ok: p === 'https:' || local };
    });

    tentar('xhr', 'XMLHttpRequest', true, function () { return existe('XMLHttpRequest'); });
    tentar('sse', 'EventSource (tempo real)', false, function () { return existe('EventSource'); });
    tentar('ws', 'WebSocket (tempo real)', false, function () { return existe('WebSocket'); });
    tentar('fetch', 'fetch', false, function () { return existe('fetch'); });
    tentar('promise', 'Promise', false, function () { return existe('Promise'); });

    tentar('cripto', 'crypto.getRandomValues', true, function () {
      var c = window.crypto || window.msCrypto;
      var a = new Uint8Array(16);
      c.getRandomValues(a);
      var soma = 0;
      for (var i = 0; i < a.length; i++) { soma += a[i]; }
      return { valor: 'sim', ok: soma > 0 };
    });

    tentar('ls', 'localStorage (gravar/ler)', false, function () {
      var k = '__sonda_' + Math.random();
      window.localStorage.setItem(k, '1');
      var ok = window.localStorage.getItem(k) === '1';
      window.localStorage.removeItem(k);
      return { valor: ok ? 'sim' : 'não', ok: ok };
    });

    tentar('ss', 'sessionStorage (gravar/ler)', false, function () {
      var k = '__sonda_' + Math.random();
      window.sessionStorage.setItem(k, '1');
      var ok = window.sessionStorage.getItem(k) === '1';
      window.sessionStorage.removeItem(k);
      return { valor: ok ? 'sim' : 'não', ok: ok };
    });

    tentar('cookie', 'Cookie (gravar/ler)', false, function () {
      document.cookie = 'sonda=1; path=/; SameSite=None; Secure';
      var ok = document.cookie.indexOf('sonda=1') >= 0;
      document.cookie = 'sonda=; path=/; max-age=0; SameSite=None; Secure';
      return { valor: ok ? 'sim' : 'não', ok: ok };
    });

    tentar('css', 'CSS flex / grid / var / object-fit', false, function () {
      var s = window.CSS && CSS.supports;
      if (!s) { return { valor: 'CSS.supports ausente', ok: false }; }
      var f = CSS.supports('display', 'flex'), g = CSS.supports('display', 'grid'),
          v = CSS.supports('--a', '0'), o = CSS.supports('object-fit', 'cover');
      return { valor: [f, g, v, o].map(function (x) { return x ? 'S' : 'N'; }).join(' '), ok: f && g && v && o };
    });

    tentar('video', 'Vídeo H.264+AAC / VP8 / VP9', false, function () {
      var v = document.createElement('video');
      var h = v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"');
      var p8 = v.canPlayType('video/webm; codecs="vp8, vorbis"');
      var p9 = v.canPlayType('video/webm; codecs="vp9"');
      return { valor: (h || 'não') + ' / ' + (p8 || 'não') + ' / ' + (p9 || 'não'), ok: !!h };
    });

    tentar('audio', 'Áudio sem toque (AudioContext)', false, function () {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return { valor: 'ausente', ok: false }; }
      var ctx = new AC();
      var estado = ctx.state;
      if (ctx.close) { ctx.close(); }
      return { valor: estado, ok: estado === 'running' };
    });

    tentar('cpu', 'Núcleos / memória', false, function () {
      var m = performance && performance.memory ? Math.round(performance.memory.jsHeapSizeLimit / 1048576) + ' MB heap' : 'heap ?';
      return { valor: (navigator.hardwareConcurrency || '?') + ' núcleos / ' + (navigator.deviceMemory ? navigator.deviceMemory + ' GB' : '? GB') + ' / ' + m, ok: null };
    });

    tentar('idioma', 'Idioma / fuso', false, function () {
      var fuso = '?';
      try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
      return { valor: (navigator.language || '?') + ' / ' + fuso, ok: null };
    });
  }

  // ---------- testes assincronos ----------
  function comecar() { pendentes++; }
  function terminar() { pendentes--; desenhar(); }

  function testeSintaxe() {
    comecar();
    setTimeout(function () {
      registrar('es2015', 'Sintaxe ES2015', window.__sondaES2015 === true ? 'sim' : 'não', window.__sondaES2015 === true, false);
      registrar('es2017', 'Sintaxe ES2017 (async)', window.__sondaES2017 === true ? 'sim' : 'não', window.__sondaES2017 === true, false);
      terminar();
    }, 300);
  }

  function testeXhr() {
    comecar();
    var t0 = Date.now();
    try {
      var x = new XMLHttpRequest();
      x.open('GET', 'teste.json?t=' + t0, true);
      x.timeout = 10000;
      x.onload = function () {
        var ok = false;
        try { ok = x.status === 200 && JSON.parse(x.responseText).sonda === 'ok'; } catch (e) {}
        registrar('xhrget', 'Baixar arquivo do site', ok ? ('sim, ' + (Date.now() - t0) + ' ms') : ('status ' + x.status), ok, true);
        terminar();
      };
      x.onerror = x.ontimeout = function () {
        registrar('xhrget', 'Baixar arquivo do site', 'falhou', false, true);
        terminar();
      };
      x.send();
    } catch (e) {
      registrar('xhrget', 'Baixar arquivo do site', 'erro', false, true);
      terminar();
    }
  }

  function testeIndexedDB() {
    comecar();
    var acabou = false;
    function fim(v, ok) {
      if (acabou) { return; }
      acabou = true;
      registrar('idb', 'IndexedDB (gravar/ler)', v, ok, false);
      terminar();
    }
    setTimeout(function () { fim('sem resposta', false); }, 5000);
    try {
      var nome = 'sonda_minhatv';
      var req = window.indexedDB.open(nome, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore('t'); };
      req.onerror = function () { fim('bloqueado', false); };
      req.onsuccess = function () {
        var db = req.result;
        try {
          var tx = db.transaction('t', 'readwrite');
          tx.objectStore('t').put(42, 'k');
          tx.oncomplete = function () {
            var g = db.transaction('t', 'readonly').objectStore('t').get('k');
            g.onsuccess = function () {
              var ok = g.result === 42;
              db.close();
              try { window.indexedDB.deleteDatabase(nome); } catch (e) {}
              fim(ok ? 'sim' : 'leu errado', ok);
            };
            g.onerror = function () { fim('erro ao ler', false); };
          };
          tx.onerror = function () { fim('erro ao gravar', false); };
        } catch (e) { fim('erro', false); }
      };
    } catch (e) { fim('ausente', false); }
  }

  // ---------- animacao (v2): medicao continua, para separar efeito de carga, iframe e limite real ----------
  var anim = {
    janelas: [],        // quadros/s de cada janela de 3 s
    timer: null,        // ticks/s de um setInterval de 20 ms (esperado ~50)
    pausa: 0,           // maior intervalo entre quadros na ultima janela (ms)
    trocasVis: 0,       // quantas vezes visibilityState mudou
    visIni: null,
    raf: false
  };

  function agoraMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  function testeVisibilidade() {
    tentar('visivel', 'Página visível (início)', false, function () {
      var v = document.visibilityState || (document.hidden ? 'hidden' : 'desconhecido');
      anim.visIni = v;
      var foco = document.hasFocus ? (document.hasFocus() ? ', com foco' : ', sem foco') : '';
      return { valor: v + foco, ok: v === 'visible' };
    });
    document.addEventListener('visibilitychange', function () {
      anim.trocasVis++;
      desenharPainel();
    });
  }

  function testeCpu() {
    comecar();
    setTimeout(function () {
      // Tarefa fixa; referencia do notebook do projeto registrada em docs/analise-fps-t21.md.
      var t0 = agoraMs(), s = 0;
      for (var i = 1; i < 3000000; i++) { s += Math.sqrt(i); }
      var ms = Math.round(agoraMs() - t0);
      registrar('cpubench', 'CPU: tarefa fixa', ms + ' ms' + (s > 0 ? '' : '!'), null, false);
      terminar();
    }, 1000);
  }

  function testeTimer() {
    var ticks = 0, t0 = agoraMs();
    setInterval(function () { ticks++; }, 20);
    setInterval(function () {
      var t = agoraMs();
      anim.timer = Math.round(ticks * 1000 / (t - t0));
      ticks = 0; t0 = t;
      desenharPainel();
    }, 3000);
  }

  function testeFps() {
    comecar();
    var carro = el('carroJs');
    anim.raf = typeof window.requestAnimationFrame === 'function';
    var raf = anim.raf ? window.requestAnimationFrame.bind(window)
                       : function (f) { return setTimeout(function () { f(agoraMs()); }, 16); };
    var espera = 3000, janela = 3000;
    var inicioAnim = agoraMs(), t0 = null, quadros = 0, ultimo = null, pausa = 0, primeira = true;

    function passo() {
      var t = agoraMs();
      // Bolinha "JS": uma volta a cada 4 s. Andar liso = quadros suficientes.
      var p = ((t - inicioAnim) % 4000) / 4000;
      carro.style.transform = 'translateX(' + (p * 96).toFixed(2) + '%)';
      if (t - inicioAnim >= espera) {
        if (t0 === null) { t0 = t; quadros = 0; pausa = 0; ultimo = t; }
        quadros++;
        if (t - ultimo > pausa) { pausa = t - ultimo; }
        ultimo = t;
        if (t - t0 >= janela) {
          var fps = Math.round(quadros * 1000 / (t - t0));
          anim.janelas.push(fps);
          if (anim.janelas.length > 200) { anim.janelas.shift(); }
          anim.pausa = Math.round(pausa);
          if (primeira) {
            primeira = false;
            registrar('fps', 'Animação (quadros/s, após 3 s)', fps, fps >= 25, false);
            terminar();
          } else {
            desenharPainel();
          }
          t0 = null;
        }
      }
      raf(passo);
    }
    raf(passo);
  }

  function estatFps() {
    var j = anim.janelas;
    if (!j.length) { return null; }
    var o = j.slice().sort(function (a, b) { return a - b; });
    return { agora: j[j.length - 1], min: o[0], max: o[o.length - 1], med: o[Math.floor(o.length / 2)], n: j.length };
  }

  function desenharPainel() {
    var e = estatFps();
    var vis = document.visibilityState || '?';
    var txt;
    if (!e) {
      txt = 'Animação: medindo (começa após 3 s)...';
    } else {
      txt = 'Quadros/s agora ' + e.agora + ' · mín ' + e.min + ' · mediana ' + e.med + ' · máx ' + e.max +
            ' (' + e.n + ' janelas) · maior pausa ' + anim.pausa + ' ms';
    }
    txt += ' · timer ' + (anim.timer === null ? '?' : anim.timer) + '/s · página ' + vis +
           (anim.trocasVis ? ' (' + anim.trocasVis + ' trocas)' : '') + (anim.raf ? '' : ' · sem rAF');
    el('fpsTexto').textContent = txt;
    desenharCodigo();
  }

  // ---------- resumo e tela ----------
  function achar(id) {
    for (var i = 0; i < resultados.length; i++) { if (resultados[i].id === id) { return resultados[i]; } }
    return null;
  }

  function ok(id) { var r = achar(id); return !!(r && r.ok); }

  function desenhar() {
    var metade = Math.ceil(resultados.length / 2);
    preencher(el('tab1'), resultados.slice(0, metade));
    preencher(el('tab2'), resultados.slice(metade));

    var resumo = el('resumo');
    if (pendentes > 0) {
      resumo.className = 'resumo pendente';
      resumo.textContent = 'Medindo... aguarde alguns segundos';
    } else {
      var canal = ok('sse') || ok('ws');
      var passa = ok('https') && ok('xhr') && ok('xhrget') && ok('cripto') && canal;
      resumo.className = 'resumo ' + (passa ? 'passa' : 'falha');
      resumo.textContent = passa
        ? 'T-21: PASSA (HTTPS, XHR, canal em tempo real e gerador seguro presentes)'
        : 'T-21: FALHA (ver itens em vermelho)';
    }

    desenharCodigo();
    el('ua').textContent = 'Navegador: ' + navigator.userAgent;
  }

  // Codigo curto para foto: 1 = sim, 0 = nao, ? = sem resultado.
  // v2 acrescenta: G = quadros/s min-max das janelas, T = timer/s, H = visivel (v) ou oculta (h), P = CPU em ms.
  function desenharCodigo() {
    function b(id) { var r = achar(id); return r ? (r.ok === true ? '1' : (r.ok === false ? '0' : '-')) : '?'; }
    var f = achar('fps'), c = achar('cpubench'), e = estatFps();
    var vis = document.visibilityState === 'visible' ? 'v' : (document.visibilityState === 'hidden' ? 'h' : '?');
    el('codigo').textContent =
      'v2 X' + b('xhr') + b('xhrget') + ' S' + b('sse') + ' W' + b('ws') + ' C' + b('cripto') +
      ' L' + b('ls') + ' I' + b('idb') + ' K' + b('cookie') + ' E' + b('es2015') + b('es2017') +
      ' A' + b('audio') + ' V' + b('video') + ' F' + (f ? f.valor : '?') +
      ' Q' + (achar('iframe') ? (achar('iframe').valor === 'sim' ? '1' : '0') : '?') +
      ' G' + (e ? e.min + '-' + e.max : '?') + ' T' + (anim.timer === null ? '?' : anim.timer) +
      ' H' + vis + (anim.trocasVis ? anim.trocasVis : '') + ' P' + (c ? parseInt(c.valor, 10) : '?');
  }

  function preencher(tabela, lista) {
    while (tabela.firstChild) { tabela.removeChild(tabela.firstChild); }
    for (var i = 0; i < lista.length; i++) {
      var r = lista[i];
      var tr = document.createElement('tr');
      var td1 = document.createElement('td');
      var td2 = document.createElement('td');
      td1.textContent = (r.critico ? '* ' : '') + r.rotulo;
      td2.textContent = r.valor;
      td2.className = r.ok === true ? 'sim' : (r.ok === false ? 'nao' : 'info');
      tr.appendChild(td1);
      tr.appendChild(td2);
      tabela.appendChild(tr);
    }
  }

  function relogio() {
    var d = new Date();
    el('relogio').textContent = dois(d.getHours()) + ':' + dois(d.getMinutes()) + ':' + dois(d.getSeconds());
    el('aberta').textContent = Math.floor((d - inicio) / 60000);
  }

  function iniciar() {
    relogio();
    setInterval(relogio, 1000);
    testesSincronos();
    testeVisibilidade();
    testeSintaxe();
    testeXhr();
    testeIndexedDB();
    testeCpu();
    testeTimer();
    testeFps();
    desenhar();
    desenharPainel();
    if (window.console && console.log) {
      setTimeout(function () { console.log('SONDA ' + JSON.stringify(resultados) + ' ANIM ' + JSON.stringify(anim)); }, 9000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
