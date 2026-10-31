/* ============================================================
   HTML5 vodič — interakcije i demonstracije
   ============================================================ */
(function () {
  'use strict';

  /* ---------- Izbjegavanje znakova ---------- */
  function esc(s) {
    return s
      .replace(/&/g, '&' + 'amp;')
      .replace(/</g, '&' + 'lt;')
      .replace(/>/g, '&' + 'gt;');
  }

  /* ---------- Jednostavno bojanje sintakse ----------
     Jedan prolaz regexom po izvornom tekstu; umeci s <span> se
     nikada ne preskeniraju jer replace nastavlja po originalnom tekstu. */

  function highlightAttrs(attrsEscaped) {
    return attrsEscaped.replace(
      /([a-zA-Z-]+)(=)("[^"]*"|'[^']*')/g,
      function (m, name, eq, val) {
        return (
          '<span class="tk-attr">' + name + '</span>' + eq +
          '<span class="tk-string">' + val + '</span>'
        );
      }
    );
  }

  /* Prolaz po segmentima: sve što nije podudaranje mora biti
     izbjegnuto prije umetanja u innerHTML. */
  function highlightHTML(text) {
    var re = /(<!--[\s\S]*?-->)|(<\/?[a-zA-Z][a-zA-Z0-9-]*(?:"[^"]*"|'[^']*'|[^>])*?\/?>)/g;
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(last, m.index));
      if (m[1]) {
        out += '<span class="tk-comment">' + esc(m[1]) + '</span>';
      } else {
        var parts = m[2].match(/^(<\/?)([a-zA-Z][a-zA-Z0-9-]*)([\s\S]*?)(\/?>)$/);
        if (parts) {
          out +=
            esc(parts[1]) +
            '<span class="tk-tag">' + esc(parts[2]) + '</span>' +
            highlightAttrs(esc(parts[3])) +
            esc(parts[4]);
        } else {
          out += esc(m[2]);
        }
      }
      last = m.index + m[0].length;
    }
    out += esc(text.slice(last));
    return out;
  }

  function highlightJS(text) {
    var re = /(\/\/[^\n]*|#[^\n]*)|('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")|\b(const|let|var|function|return|if|else|new|class|typeof|require|echo|header|flush|true|false|null)\b|\b(\d+(?:\.\d+)?)\b/g;
    var out = '';
    var last = 0;
    var m;
    while ((m = re.exec(text))) {
      out += esc(text.slice(last, m.index));
      if (m[1]) out += '<span class="tk-comment">' + esc(m[1]) + '</span>';
      else if (m[2]) out += '<span class="tk-string">' + esc(m[2]) + '</span>';
      else if (m[3]) out += '<span class="tk-kw">' + m[3] + '</span>';
      else if (m[4]) out += '<span class="tk-num">' + m[4] + '</span>';
      last = m.index + m[0].length;
    }
    out += esc(text.slice(last));
    return out;
  }

  document.querySelectorAll('pre.code-block > code').forEach(function (code) {
    var cls = code.className;
    if (cls.indexOf('lang-html') > -1) {
      code.innerHTML = highlightHTML(code.textContent);
    } else if (cls.indexOf('lang-js') > -1 || cls.indexOf('lang-php') > -1) {
      code.innerHTML = highlightJS(code.textContent);
    }
  });

  /* ---------- Mobilni meni ---------- */
  var navToggle = document.querySelector('.nav-toggle');
  var siteNav = document.getElementById('site-nav');
  if (navToggle && siteNav) {
    navToggle.addEventListener('click', function () {
      var open = siteNav.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    siteNav.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        siteNav.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- Scrollspy ---------- */
  var navLinks = Array.prototype.slice.call(
    document.querySelectorAll('.site-nav a')
  );
  var sections = navLinks
    .map(function (a) {
      return document.querySelector(a.getAttribute('href'));
    })
    .filter(Boolean);

  if ('IntersectionObserver' in window && sections.length) {
    var spy = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          navLinks.forEach(function (a) {
            a.setAttribute(
              'aria-current',
              a.getAttribute('href') === '#' + entry.target.id ? 'true' : 'false'
            );
          });
        });
      },
      { rootMargin: '-40% 0px -55% 0px' }
    );
    sections.forEach(function (sec) {
      spy.observe(sec);
    });
  }

  /* ---------- Reveal animacija ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach(function (el) {
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add('visible');
    });
  }

  /* ---------- Demo: Geolocation ---------- */
  var geoBtn = document.getElementById('geo-btn');
  var geoOut = document.getElementById('geo-output');
  if (geoBtn) {
    geoBtn.addEventListener('click', function () {
      geoOut.textContent = 'Tražim dozvolu…';
      if (!navigator.geolocation) {
        geoOut.textContent = 'Ovaj preglednik ne podržava geolokaciju.';
        return;
      }
      try {
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            geoOut.textContent =
              'Širina: ' + pos.coords.latitude.toFixed(4) +
              ' | Dužina: ' + pos.coords.longitude.toFixed(4);
          },
          function (err) {
            geoOut.textContent =
              'Lokacija nije dostupna (dozvola odbijena ili okruženje blokira pristup: ' +
              err.message + ').';
          }
        );
      } catch (e) {
        geoOut.textContent = 'Geolokacija nije dostupna u ovom okruženju.';
      }
    });
  }

  /* ---------- Demo: Drag & Drop ---------- */
  var zones = [document.getElementById('dnd-a'), document.getElementById('dnd-b')];
  if (zones[0] && zones[1]) {
    var dragged = null;

    zones.forEach(function (zone) {
      zone.addEventListener('dragover', function (e) {
        e.preventDefault();
        zone.classList.add('over');
      });
      zone.addEventListener('dragleave', function () {
        zone.classList.remove('over');
      });
      zone.addEventListener('drop', function (e) {
        e.preventDefault();
        zone.classList.remove('over');
        if (dragged) {
          zone.appendChild(dragged);
          dragged = null;
        }
      });
    });

    function bindChip(chip) {
      chip.addEventListener('dragstart', function () {
        dragged = chip;
      });
      // touch/klik pričuvni put: premjesti u drugu kutiju
      chip.addEventListener('click', function () {
        var other =
          chip.parentElement === zones[0] ? zones[1] : zones[0];
        other.appendChild(chip);
      });
    }

    document.querySelectorAll('.dnd-chip').forEach(bindChip);
  }

  /* ---------- Demo: Web Storage (simulacija u memoriji) ----------
     Ugniježđeni prikazi često blokiraju localStorage, pa demonstracija
     koristi privremenu Map koja imitira API setItem/getItem/removeItem. */
  var storageForm = document.getElementById('storage-form');
  var storageList = document.getElementById('storage-list');
  var storageMode = document.getElementById('storage-mode');
  var memStore = new Map();

  if (storageForm) {
    if (storageMode) {
      storageMode.textContent =
        'Napomena: prikaz koristi privremenu memoriju — pravi localStorage ' +
        'pamti podatke i nakon ponovnog učitavanja stranice.';
    }

    function renderStorage() {
      storageList.innerHTML = '';
      if (memStore.size === 0) {
        var li = document.createElement('li');
        li.textContent = '(pohrana je prazna — spremi prvi par)';
        storageList.appendChild(li);
        return;
      }
      memStore.forEach(function (value, key) {
        var li = document.createElement('li');
        li.innerHTML = key + ' → ' + value + ' ';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'ukloni';
        btn.addEventListener('click', function () {
          memStore.delete(key);
          renderStorage();
        });
        li.appendChild(btn);
        storageList.appendChild(li);
      });
    }

    storageForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var key = document.getElementById('st-key').value.trim();
      var value = document.getElementById('st-value').value.trim();
      if (!key || !value) return;
      memStore.set(key, value);
      renderStorage();
    });

    renderStorage();
  }

  /* ---------- Demo: Web Worker ---------- */
  var workerStart = document.getElementById('worker-start');
  var workerStop = document.getElementById('worker-stop');
  var workerOut = document.getElementById('worker-output');
  var worker = null;
  var workerFallback = null;

  function stopWorker() {
    if (worker) {
      worker.terminate();
      worker = null;
    }
    if (workerFallback) {
      clearInterval(workerFallback);
      workerFallback = null;
    }
    workerOut.textContent = 'Radnik zaustavljen.';
  }

  if (workerStart && workerStop && workerOut) {
    workerStart.addEventListener('click', function () {
      if (worker || workerFallback) return;
      workerOut.textContent = 'Pokrećem radnika…';

      var workerSrc =
        'let i = 0; function broji() { i++; postMessage(i); setTimeout(broji, 600); } broji();';

      try {
        worker = new Worker(
          URL.createObjectURL(new Blob([workerSrc], { type: 'application/javascript' }))
        );
        worker.onmessage = function (event) {
          workerOut.textContent =
            'Radnik broji: ' + event.data + ' (stranica je i dalje responzivna)';
        };
        worker.onerror = function () {
          stopWorker();
          workerOut.textContent = 'Worker nedostupan — pokrećem simulaciju.';
          startFallback();
        };
      } catch (e) {
        worker = null;
        startFallback();
      }

      function startFallback() {
        var i = 0;
        workerFallback = setInterval(function () {
          i++;
          workerOut.textContent =
            'Simulacija brojanja: ' + i + ' (pravi worker radi u zasebnoj niti)';
        }, 600);
      }
    });

    workerStop.addEventListener('click', stopWorker);
  }

  /* ---------- Demo: SSE (simulacija toka poruka) ---------- */
  var sseLog = document.getElementById('sse-log');
  if (sseLog) {
    var poruke = [
      'data: Novi rezultat utakmice stigao',
      'data: Cijena dionice promijenjena',
      'data: Feed osvježen',
      'data: Serverska poruka poslana',
      'data: Konekcija još aktivna'
    ];
    var idx = 0;
    var sseTimer = setInterval(function () {
      var time = new Date().toLocaleTimeString('hr-HR');
      sseLog.textContent = '[' + time + '] ' + poruke[idx % poruke.length];
      idx++;
      if (idx >= 6) {
        clearInterval(sseTimer);
        sseLog.textContent += '\n[simulacija završila — pravi tok traje dok je veza otvorena]';
      }
    }, 1600);
  }

  /* ---------- Demo: Canvas animacija ---------- */
  var canvasBtn = document.getElementById('canvas-btn');
  var canvas = document.getElementById('canvas-demo');
  if (canvas && canvasBtn) {
    var ctx = canvas.getContext('2d');
    var ball = { x: 80, y: 60, r: 18, vx: 3.2, vy: 2.4 };
    var raf = null;

    function drawScene() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // pozadina
      ctx.fillStyle = '#fdeae0';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // pravokutnik (kao u primjeru koda)
      ctx.fillStyle = '#F16529';
      ctx.fillRect(20, 20, 120, 70);
      // tekst
      ctx.fillStyle = '#2b2420';
      ctx.font = '15px sans-serif';
      ctx.fillText('Nacrtano iz JavaScripta!', 30, 115);
      // lopta
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = '#E44D26';
      ctx.fill();
    }

    function animate() {
      ball.x += ball.vx;
      ball.y += ball.vy;
      if (ball.x - ball.r < 0 || ball.x + ball.r > canvas.width) ball.vx *= -1;
      if (ball.y - ball.r < 0 || ball.y + ball.r > canvas.height) ball.vy *= -1;
      drawScene();
      raf = requestAnimationFrame(animate);
    }

    drawScene();
    canvasBtn.addEventListener('click', function () {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
        canvasBtn.textContent = 'Pokreni animaciju';
      } else {
        raf = requestAnimationFrame(animate);
        canvasBtn.textContent = 'Zaustavi animaciju';
      }
    });
  }

  /* ---------- Demo: ispis vrijednosti novih inputa ---------- */
  var formOutput = document.getElementById('form-output');
  if (formOutput) {
    ['f-date', 'f-color', 'f-range', 'f-email'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', function () {
        formOutput.textContent =
          'date = ' + (document.getElementById('f-date').value || '—') +
          ' | color = ' + document.getElementById('f-color').value +
          ' | range = ' + document.getElementById('f-range').value;
      });
    });
  }

  /* ---------- Vježbalica ---------- */
  var codeInput = document.getElementById('code-input');
  var codePreview = document.getElementById('code-preview');

  var presets = {
    prva: [
      '<!DOCTYPE html>',
      '<html>',
      '<head>',
      '  <meta charset="UTF-8">',
      '  <title>Moja prva stranica</title>',
      '</head>',
      '<body>',
      '  <h1>Pozdrav iz vježbalice!</h1>',
      '  <p>Uredi ovaj tekst i promijeni ga u nešto svoje.</p>',
      '  <p><a href="https://www.w3schools.com/html/default.asp">W3Schools HTML</a></p>',
      '</body>',
      '</html>'
    ].join('\n'),
    semantika: [
      '<!DOCTYPE html>',
      '<html lang="hr">',
      '<head>',
      '  <meta charset="UTF-8">',
      '  <title>Semantička stranica</title>',
      '</head>',
      '<body>',
      '  <header>',
      '    <h1>Moja semantička stranica</h1>',
      '    <nav>',
      '      <a href="#">Početna</a> |',
      '      <a href="#">O nama</a> |',
      '      <a href="#">Kontakt</a>',
      '    </nav>',
      '  </header>',
      '',
      '  <main>',
      '    <article>',
      '      <h2>Prvi članak</h2>',
      '      <p>Svaki element ima svoju ulogu:</p>',
      '      <ul>',
      '        <li><strong>header</strong> — uvodni dio</li>',
      '        <li><strong>nav</strong> — navigacija</li>',
      '        <li><strong>main</strong> — glavni sadržaj</li>',
      '        <li><strong>footer</strong> — podnožje</li>',
      '      </ul>',
      '    </article>',
      '    <aside>',
      '      <p><mark>Sporedna napomena</mark> ovdje.</p>',
      '    </aside>',
      '  </main>',
      '',
      '  <footer>',
      '    <small>&copy; 2026 — vježbalica</small>',
      '  </footer>',
      '</body>',
      '</html>'
    ].join('\n'),
    forma: [
      '<!DOCTYPE html>',
      '<html>',
      '<head><meta charset="UTF-8"><title>Nova input polja</title></head>',
      '<body>',
      '  <h2>Prijava — sva polja su iz HTML5</h2>',
      '  <form>',
      '    <p><label>E-pošta:<br>',
      '      <input type="email" placeholder="ime@primjer.hr" required></label></p>',
      '    <p><label>Datum rođenja:<br>',
      '      <input type="date"></label></p>',
      '    <p><label>Omiljena boja:<br>',
      '      <input type="color" value="#F16529"></label></p>',
      '    <p><label>Godina iskustva (0–10):<br>',
      '      <input type="range" min="0" max="10" value="3"></label></p>',
      '    <p><label>Web stranica:<br>',
      '      <input type="url" placeholder="https://…"></label></p>',
      '    <p><button type="submit">Pošalji</button></p>',
      '  </form>',
      '  <p>Pokušaj poslati praznu e-poštu — preglednik sam validira!</p>',
      '</body>',
      '</html>'
    ].join('\n'),
    canvas: [
      '<!DOCTYPE html>',
      '<html>',
      '<head><meta charset="UTF-8"><title>Canvas</title></head>',
      '<body>',
      '  <h2>Crtež na canvasu</h2>',
      '  <canvas id="c" width="400" height="200" style="border:1px solid #ccc"></canvas>',
      '  <script>',
      '    const ctx = document.getElementById("c").getContext("2d");',
      '    ctx.fillStyle = "#F16529";',
      '    ctx.fillRect(30, 30, 120, 80);',
      '    ctx.beginPath();',
      '    ctx.arc(240, 70, 40, 0, Math.PI * 2);',
      '    ctx.fillStyle = "#E44D26";',
      '    ctx.fill();',
      '    ctx.fillStyle = "#2b2420";',
      '    ctx.font = "14px sans-serif";',
      '    ctx.fillText("Zdravo, canvas!", 120, 180);',
      '  <\/script>',
      '</body>',
      '</html>'
    ].join('\n')
  };

  if (codeInput && codePreview) {
    var debounce = null;

    function updatePreview() {
      codePreview.srcdoc = codeInput.value;
    }

    codeInput.addEventListener('input', function () {
      clearTimeout(debounce);
      debounce = setTimeout(updatePreview, 250);
    });

    document.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        codeInput.value = presets[btn.getAttribute('data-preset')] || '';
        updatePreview();
        codeInput.focus();
      });
    });

    codeInput.value = presets.prva;
    updatePreview();
  }
})();
