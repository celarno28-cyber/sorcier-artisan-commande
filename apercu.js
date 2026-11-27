// Aperçu de la gravure photo sur bois (Le Sorcier Artisan)
// Transforme la photo du client en rendu "gravé au laser" sur une plaque en bois
// au bon format (10x10, 10x15, 13x18), posée sur son chevalet. Tout se fait dans
// le navigateur du client : rien n'est envoyé tant que la commande n'est pas validée.
(function () {
  var FORMATS = { p10x10: [10, 10], p10x15: [10, 15], p13x18: [13, 18] };
  var BOIS_CLAIR = [233, 204, 156];   // contreplaqué peuplier / bouleau
  var BRULE = [58, 34, 18];           // brun du bois gravé au laser
  var cache = {};

  function charger(url, cb) {
    var im = cache[url];
    if (im && im.complete && im.naturalWidth) { cb(im); return; }
    im = new Image();
    im.onload = function () { cache[url] = im; cb(im); };
    im.src = url;
  }

  // Petit générateur pseudo-aléatoire pour que le veinage reste le même à chaque rendu
  function alea(seed) {
    var s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; };
  }

  // Veinage du bois (fond de la plaque)
  function bois(ctx, x, y, w, h) {
    var g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, 'rgb(238,212,166)');
    g.addColorStop(0.5, 'rgb(229,199,150)');
    g.addColorStop(1, 'rgb(222,190,140)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    var r = alea(1234);
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    for (var i = 0; i < 46; i++) {
      var yy = y + r() * h, amp = 2 + r() * 5, freq = 0.004 + r() * 0.01, ph = r() * 6;
      ctx.strokeStyle = 'rgba(160,112,62,' + (0.05 + r() * 0.1).toFixed(3) + ')';
      ctx.lineWidth = 0.6 + r() * 1.6;
      ctx.beginPath();
      for (var xx = 0; xx <= w; xx += 6) {
        var py = yy + Math.sin(xx * freq + ph) * amp + Math.sin(xx * freq * 3.1 + ph) * amp * 0.3;
        if (xx === 0) ctx.moveTo(x + xx, py); else ctx.lineTo(x + xx, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Dessine une photo "gravée" dans le rectangle donné (recadrée pour le remplir)
  function graver(ctx, img, x, y, w, h) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (w < 2 || h < 2) return;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var cx = c.getContext('2d');
    var ri = img.width / img.height, rz = w / h, sw, sh, sx, sy;
    if (ri > rz) { sh = img.height; sw = sh * rz; sx = (img.width - sw) / 2; sy = 0; }
    else { sw = img.width; sh = sw / rz; sx = 0; sy = (img.height - sh) / 2; }
    cx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    var ph = cx.getImageData(0, 0, w, h), fond = ctx.getImageData(x, y, w, h);
    var p = ph.data, f = fond.data;
    // Luminosité moyenne pour adapter le contraste à chaque photo
    var somme = 0, n = p.length / 4;
    for (var i = 0; i < p.length; i += 4) somme += 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    var moy = somme / n / 255;
    for (var j = 0; j < p.length; j += 4) {
      var l = (0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]) / 255;
      l = (l - moy) * 1.35 + 0.55;               // contraste + éclaircissement léger
      l = l < 0 ? 0 : (l > 1 ? 1 : l);
      var d = Math.pow(1 - l, 1.15);              // 0 = bois brut, 1 = gravure la plus foncée
      f[j]     = f[j]     + (BRULE[0] - f[j])     * d;
      f[j + 1] = f[j + 1] + (BRULE[1] - f[j + 1]) * d;
      f[j + 2] = f[j + 2] + (BRULE[2] - f[j + 2]) * d;
    }
    ctx.putImageData(fond, x, y);
  }

  // Zones des photos sur la plaque (1 à 4 photos réunies sur une même gravure)
  function zones(n, x, y, w, h, gap) {
    if (n <= 1) return [[x, y, w, h]];
    if (n === 2) {
      if (w >= h) return [[x, y, (w - gap) / 2, h], [x + (w + gap) / 2, y, (w - gap) / 2, h]];
      return [[x, y, w, (h - gap) / 2], [x, y + (h + gap) / 2, w, (h - gap) / 2]];
    }
    var cw = (w - gap) / 2, ch = (h - gap) / 2, z = [[x, y, cw, ch], [x + cw + gap, y, cw, ch]];
    if (n === 3) z.push([x, y + ch + gap, w, ch]);
    else z.push([x, y + ch + gap, cw, ch], [x + cw + gap, y + ch + gap, cw, ch]);
    return z;
  }

  function texteGrave(ctx, texte, x, y, w, h) {
    var taille = Math.min(h * 0.62, 40);
    ctx.font = 'italic 600 ' + taille + 'px "Cormorant Garamond", Georgia, serif';
    while (ctx.measureText(texte).width > w && taille > 10) {
      taille -= 1; ctx.font = 'italic 600 ' + taille + 'px "Cormorant Garamond", Georgia, serif';
    }
    ctx.fillStyle = 'rgba(' + BRULE.join(',') + ',0.88)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(texte, x + w / 2, y + h / 2);
  }

  // Rendu complet dans un canvas : plaque + gravure + chevalet
  function dessiner(canvas, imgs, format, texte) {
    var dims = FORMATS[format]; if (!dims) return;
    var a = dims[0], b = dims[1];
    // Orientation : celle de la première photo (paysage ou portrait)
    var paysage = imgs.length && imgs[0].width > imgs[0].height;
    var pw = paysage ? Math.max(a, b) : Math.min(a, b), phh = paysage ? Math.min(a, b) : Math.max(a, b);
    var W = canvas.width, H = canvas.height, ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    var echelle = Math.min((W * 0.86) / pw, (H * 0.78) / phh);
    var w = pw * echelle, h = phh * echelle, x = (W - w) / 2, y = (H * 0.86 - h) / 2 + H * 0.02;

    // Pied arrière du chevalet (on le devine derrière la plaque)
    ctx.fillStyle = '#7a5530';
    ctx.beginPath(); ctx.moveTo(W / 2 - 10, y + h * 0.35); ctx.lineTo(W / 2 + 10, y + h * 0.35);
    ctx.lineTo(W / 2 + 28, y + h + 10); ctx.lineTo(W / 2 + 12, y + h + 10); ctx.closePath(); ctx.fill();

    // Ombre portée + plaque
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#d9b77f'; ctx.fillRect(x, y, w, h); ctx.restore();
    bois(ctx, x, y, w, h);
    // Chant de la plaque (épaisseur)
    ctx.fillStyle = 'rgba(120,80,40,.55)'; ctx.fillRect(x, y + h - 3, w, 3); ctx.fillRect(x + w - 3, y, 3, h);

    // Zone gravée (marge de 5 %), avec bandeau texte en bas si besoin
    var m = Math.min(w, h) * 0.06, gx = x + m, gy = y + m, gw = w - 2 * m, gh = h - 2 * m;
    var t = (texte || '').trim(), bande = 0;
    if (t && imgs.length) { bande = gh * 0.16; gh -= bande; }
    if (imgs.length) {
      zones(imgs.length, gx, gy, gw, gh, Math.min(w, h) * 0.025).forEach(function (z, i) {
        graver(ctx, imgs[i], z[0], z[1], z[2], z[3]);
      });
      if (bande) texteGrave(ctx, t.split('\n')[0], gx, gy + gh, gw, bande);
    } else if (t) {
      texteGrave(ctx, t.split('\n')[0], gx, gy, gw, gh);
    }

    // Rebord avant du chevalet
    var lx = x - w * 0.06, lw = w * 1.12, ly = y + h - h * 0.02;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
    var gl = ctx.createLinearGradient(0, ly, 0, ly + 16);
    gl.addColorStop(0, '#b98b52'); gl.addColorStop(1, '#8a6136');
    ctx.fillStyle = gl; ctx.fillRect(lx, ly, lw, 16); ctx.restore();
    ctx.fillStyle = 'rgba(255,240,210,.25)'; ctx.fillRect(lx, ly, lw, 2);
  }

  // Bloc d'aperçu prêt à insérer dans la page
  function creer(format, urls, texte) {
    if (!FORMATS[format]) return null;
    var bloc = document.createElement('div'); bloc.className = 'apercu';
    var canvas = document.createElement('canvas'); canvas.width = 560; canvas.height = 440;
    canvas.setAttribute('role', 'img');
    var dims = FORMATS[format];
    canvas.setAttribute('aria-label', 'Aperçu de la gravure ' + dims[0] + ' x ' + dims[1] + ' cm');
    var legende = document.createElement('div'); legende.className = 'apercu-legende';
    legende.textContent = 'Aperçu de votre gravure ' + dims[0] + ' x ' + dims[1] + ' cm sur chevalet · rendu indicatif, ajusté à la main avant gravure';
    bloc.appendChild(canvas); bloc.appendChild(legende);
    bloc.majTexte = function (nouveau) { texte = nouveau; rendre(); };
    var imgs = [];
    function rendre() {
      var vide = !urls.length && !(texte || '').trim();
      bloc.style.display = vide ? 'none' : '';
      if (!vide) dessiner(canvas, imgs, format, texte);
    }
    var restant = urls.length;
    if (!restant) rendre();
    urls.forEach(function (u, i) {
      charger(u, function (im) { imgs[i] = im; if (--restant === 0) rendre(); });
    });
    return bloc;
  }

  window.ApercuGravure = { creer: creer, formats: FORMATS };
})();
