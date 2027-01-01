/* ------------------------------------------------------------
   기념사진 (달창 포스터)

   결과 창 맨 위에 걸리는 사진 카드를 그려요.
   그림판(canvas) 한 장에 한 번만 그려서 화면에 걸고, 저장할 때도 그 그림을 그대로 써요.
   그래서 화면의 카드와 저장한 사진은 늘 똑같아요. 저장은 js/photo-save.js가 맡아요.

   - 손님과 함께면 : 손님의 말을 말풍선에 담고, 꼬리를 손님에게 이어요.
   - 혼자 마시면   : 말하는 이가 없으니 말풍선 없이 달창을 더 크게 그려요.

   달창 밖의 계절, 시간, 날씨는 그때 다실 달창과 같아요.
   게임과는 window.TEACAT(index.html 끝부분)으로만 이야기해요.
   ------------------------------------------------------------ */
(() => {
  const game = window.TEACAT;
  if (!game) return;

  const W = 1080, H = 1350; // 저장되는 사진 크기

  /* 자리 (1080×1350 기준)
     table 탁자 선 · front 탁자 두께 · size 먹순이와 손님 크기 · moon 달창의 가운데와 반지름
     cat, guest, pot, cup 가운데 자리 · ware 다기 크기 · name 차 이름이 시작하는 높이 */
  const DUO = { table: 832, front: 128, size: 1.3, moon: [627, 452, 402], cat: 404, guest: 790, pot: 592, cup: 966, ware: 1.3, name: 48, nameSize: [150, 136, 120], title: 52, titleY: 1250, lineY: 1303 };
  const SOLO = { table: 966, front: 146, size: 1.5, moon: [632, 556, 408], cat: 640, pot: 350, cup: 902, ware: 1.46, name: 58, nameSize: [160, 146, 128], title: 60, titleY: 1218, lineY: 1286 };

  /* ---------- 모양 ---------- */
  const style = document.createElement('style');
  style.textContent = `
    .polar.poster { width: auto; max-width: none; margin: 2px 0 16px; padding: 0; border: 0; background: none; }
    /* 화면 높이에 맞춰 폭을 정하고, 높이는 그림 비율(4:5)을 따라가요 */
    .poster canvas {
      display: block; height: auto; margin: 0 auto; border-radius: 4px;
      width: min(100%, 448px, calc((100vh - 150px) * .8)); width: min(100%, 448px, calc((100svh - 150px) * .8));
      box-shadow: 0 10px 24px -10px rgba(43, 39, 35, .45);
    }
    @media (orientation: landscape) and (max-height: 520px) {
      .poster canvas { width: min(100%, calc((100vh - 40px) * .8)); width: min(100%, calc((100svh - 40px) * .8)); }
    }
    /* 사진 속 글을 화면 읽어 주는 기기에도 들려줘요. 눈에는 보이지 않아요 */
    .poster .words { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  `;
  document.head.append(style);

  /* ---------- 색 ---------- */
  const tone = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const INK = tone('--ink'), INK2 = tone('--ink2'), PAPER = tone('--paper'), SEAL = tone('--seal');

  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mix = (a, b, t) => '#' + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');

  // 그림 파일 속에서는 화면의 색 이름(var)과 번짐 효과를 못 써요. 진짜 색으로 바꾸고 번짐은 떼요
  function plain(art) {
    const probe = document.createElement('i'), known = {};
    document.body.append(probe);
    const out = art.replace(/ filter="url\(#[\w-]+\)"/g, '').replace(/var\(--[\w-]+\)/g, name => {
      if (!known[name]) {
        probe.style.color = '';
        probe.style.color = name;
        known[name] = getComputedStyle(probe).color;
      }
      return known[name];
    });
    probe.remove();
    return out;
  }

  /* ---------- 먹순이 (기준 자리: 가운데 x=600, 탁자 선 y=476) ---------- */
  function catArt({ body, hands }, tier, tilt) {
    const rest = n => { n.removeAttribute('transform'); n.removeAttribute('style'); };
    body.querySelectorAll('filter, #eyesO, #eyesC').forEach(n => n.remove());
    [body, hands].forEach(part => part.querySelectorAll('[id]').forEach(rest));
    body.querySelectorAll('.mf, .mk').forEach(n => n.removeAttribute('style')); // 팔을 들 때 감춘 무늬를 되돌려요

    const tail = body.querySelector('#tail'), robe = body.querySelector('#robe');
    tail.remove();
    robe.remove();
    // 코 옆 점은 번짐이 있어야 부드러워서, 여기서는 서서히 옅어지는 동그라미로 바꿔요
    body.querySelectorAll('circle[cx^="595"]').forEach(n => n.remove());
    const spot = `<radialGradient id="spot"><stop offset="0" stop-color="${INK}" stop-opacity=".62"/><stop offset=".55" stop-color="${INK}" stop-opacity=".4"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></radialGradient><circle cx="595" cy="272" r="8.4" fill="url(#spot)"/>`;

    const eyes = tier <= 1
      ? `<path d="M561 257 q11 -12 22 0 M617 257 q11 -12 22 0" stroke="${PAPER}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : [572, 628].map(x => `<ellipse cx="${x}" cy="252" rx="8.5" ry="8" fill="#cdb85c"/><circle cx="${x}" cy="253" r="5.8" fill="#141210"/><circle cx="${x + 2.5}" cy="250" r="2" fill="#fffaf0"/>`).join('');
    const cheeks = tier <= 2 ? [553, 647].map(x => `<ellipse cx="${x}" cy="284" rx="12" ry="6.5" fill="#e8958a" opacity="${tier <= 1 ? .55 : .4}"/>`).join('') : '';
    const sweat = tier === 3 ? `<path d="M676 214 C668 228 666 238 676 240 C686 238 684 228 676 214 Z" fill="#b9d3df" stroke="${INK}" stroke-width="2"/>` : '';

    return {
      back: `<g>${tail.innerHTML}</g><g>${robe.innerHTML}</g><g transform="rotate(${tilt} 600 312)">${body.innerHTML}${spot}${eyes}${cheeks}${sweat}</g>`,
      hands: `<g>${hands.innerHTML}</g>`,
    };
  }

  /* ---------- 손님 (기준 자리: 가운데 x=1010, 탁자 선 y=474) ----------
     맛있게 마신 날에는 눈을 감고 웃어요. 곰 할아버지와 두더지 도예가는 늘 원래 눈이에요 */
  function guestArt(guest, tier) {
    const smile = tier <= 1 && guest.id !== 'bear' && guest.id !== 'mole';
    if (!smile) return guest.art;
    return guest.art
      .replace('<g id="gO">', '<g style="display:none">')
      .replace(/<path id="gC" style="display:none" d="[^"]*"/, '<path d="M984 303 q8 -8 16 0 M1020 303 q8 -8 16 0"');
  }

  /* ---------- 찻잔: 따른 만큼, 우러난 빛으로 ---------- */
  function cupArt({ art, body, top, bot, liq }, fill, liquor) {
    const depth = Math.max(.15, Math.min(1, fill)) * (bot - top) * .9;
    return `<clipPath id="inCup"><path d="${body}"/></clipPath>${art}` +
      `<g clip-path="url(#inCup)" opacity="${liq}"><rect x="-60" width="120" y="${bot - depth}" height="${depth + 20}" fill="${liquor}"/></g>` +
      `<path d="${body}" fill="none" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  const steam = `<g fill="none" stroke="${INK2}" stroke-linecap="round" opacity=".62"><path d="M-9 0 C-24 -22 8 -36 -6 -62 C-16 -82 2 -94 -4 -112" stroke-width="4.4"/><path d="M12 -6 C24 -24 2 -36 12 -58 C18 -70 10 -78 12 -88" stroke-width="3.4"/></g>`;

  /* ---------- 달창 밖 풍경 (가운데 0,0 · 반지름 r) ---------- */
  const SKY = { dawn: ['#efcdb4', '#f8ecd8', '#f0b080'], day: ['#c7dbe0', '#f3efe0', '#f3d27a'], dusk: ['#e59a6c', '#f8dfba', '#e4743c'], night: ['#66708f', '#c3c3c6', '#f6ecca'] }; // 하늘 위, 하늘 아래, 해나 달
  const SUN = { dawn: [-.05, -.2, .24], day: [.02, -.46, .19], dusk: [-.05, -.2, .24], night: [-.02, -.42, .27] }; // 자리와 크기
  const HILL = { '봄': ['#a9b89a', '#8da37f', '#6f8a68'], '여름': ['#9db79c', '#7a9c7c', '#567d5f'], '가을': ['#d3b48c', '#bd8f5e', '#96683f'], '겨울': ['#c9cdd0', '#aeb6bb', '#8c979e'] };
  const BRANCH = [['M .99 .30 C .86 .02 .80 -.28 .60 -.50 C .46 -.65 .26 -.72 .06 -.86', 15], ['M .83 -.10 C .70 -.20 .56 -.22 .42 -.20', 8.5], ['M .70 -.38 C .72 -.52 .80 -.62 .90 -.68', 7.5], ['M .52 -.57 C .40 -.52 .28 -.52 .16 -.55', 7], ['M .32 -.71 C .34 -.80 .40 -.88 .48 -.93', 6]];
  const TWIG = [[.42, -.20], [.50, -.215], [.60, -.21], [.70, -.185], [.90, -.68], [.80, -.60], [.725, -.50], [.16, -.55], [.27, -.535], [.38, -.53], [.06, -.86], [.17, -.79], [.30, -.71], [.48, -.93], [.40, -.86], [.64, -.45], [.87, .02], [.50, -.585]]; // 꽃과 잎이 달리는 자리

  function dice(seed) { // 늘 같은 차례로 나오는 주사위. 같은 날씨면 같은 그림이 되게 해요
    return () => (seed = seed * 16807 % 2147483647) / 2147483647;
  }

  function view({ se, tod, wx }, r) {
    const roll = dice(9137), k = r / 400, sky = SKY[tod], hill = HILL[se];
    const wet = wx === 'rain' || wx === 'snow', n1 = v => v.toFixed(1);
    const at = (x, y) => `${n1(x * r)} ${n1(y * r)}`;
    const grow = path => path.replace(/-?\.?\d*\.\d+/g, v => n1(parseFloat(v) * r));

    const skyTop = wet && tod !== 'night' ? mix(sky[0], '#b9c3c8', .6) : sky[0];
    const hillTone = c => tod === 'night' ? mix(c, '#4e5872', .55) : tod === 'dusk' ? mix(c, '#c9784a', .25) : c;
    let art = `<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset=".78" stop-color="${sky[1]}"/></linearGradient>` +
      hill.map((c, i) => `<linearGradient id="hill${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${hillTone(c)}" stop-opacity="${.75 + i * .1}"/><stop offset="1" stop-color="${sky[1]}" stop-opacity=".25"/></linearGradient>`).join('') +
      `<clipPath id="moonClip"><circle r="${r}"/></clipPath><g clip-path="url(#moonClip)"><rect x="${-r}" y="${-r}" width="${2 * r}" height="${2 * r}" fill="url(#skyG)"/>`;

    // 해나 달. 비 오는 날에는 구름
    if (wx === 'rain') {
      art += [[-.42, -.62, .5, .13, '#aeb9bd'], [.2, -.7, .56, .15, '#a3afb4'], [-.05, -.5, .62, .12, '#bcc5c6'], [.5, -.46, .36, .1, '#b0bbbe']]
        .map(([x, y, a, b, c]) => `<ellipse cx="${x * r}" cy="${y * r}" rx="${a * r}" ry="${b * r}" fill="${c}" opacity=".6"/>`).join('');
    } else {
      const [x, y, s] = SUN[tod];
      art += `<circle cx="${x * r}" cy="${y * r}" r="${s * r * 1.45}" fill="${sky[2]}" opacity=".22"/><circle cx="${x * r}" cy="${y * r}" r="${s * r}" fill="${sky[2]}" opacity="${tod === 'day' ? .75 : .95}"/>`;
    }
    if (tod === 'night' && !wet) for (let i = 0; i < 26; i++) { // 별
      const a = roll() * 6.28, q = Math.sqrt(roll()) * r * .95;
      art += `<circle cx="${(Math.cos(a) * q).toFixed(0)}" cy="${(-Math.abs(Math.sin(a) * q) - r * .02).toFixed(0)}" r="${n1(1.4 + roll() * 1.8)}" fill="#fff6dc" opacity=".85"/>`;
    }

    // 산 세 겹
    const ridge = (y, a, n, ph) => {
      let d = `M${-r} ${r} L${-r} ${y}`;
      for (let i = 0; i <= n; i++) {
        const x = -r + 2 * r * i / n, yy = y - a * (Math.sin(i * 1.7 + ph) * .6 + Math.sin(i * .8 + ph * 2) * .6 + .4);
        d += ` Q${(x - r / n).toFixed(0)} ${(yy - a * .25).toFixed(0)} ${x.toFixed(0)} ${yy.toFixed(0)}`;
      }
      return d + ` L${r} ${r} Z`;
    };
    art += [[.16, .2, 6, .4], [.34, .17, 5, 2.1], [.56, .12, 4, 4.4]].map(([y, a, n, ph], i) => `<path d="${ridge(r * y, r * a, n, ph)}" fill="url(#hill${i})"/>`).join('');

    // 창가의 가지: 봄에는 꽃, 여름에는 잎, 가을에는 단풍, 겨울에는 눈과 붉은 꽃눈
    const limbs = (color, thin, up) => BRANCH.map(([d, w]) => `<path d="${grow(d)}" stroke="${color}" stroke-width="${n1(w * k * thin)}" transform="translate(0 ${n1(-w * k * up)})"/>`).join('');
    art += `<g fill="none" stroke-linecap="round">${limbs('#3b2f29', 1, 0)}${se === '겨울' ? limbs('#fffdf6', .5, .42) : ''}</g>`;
    art += TWIG.map(([x, y], i) => {
      const here = (turn, size, dx = 0, dy = 0) => `transform="translate(${n1(x * r + dx * k)} ${n1(y * r + dy * k)}) rotate(${turn}) scale(${(k * size).toFixed(2)})"`;
      if (se === '겨울') return i % 2 ? '' : `<circle r="6.4" fill="#b8434c" stroke="#7d2a33" ${here(0, 1)}/>`;
      if (se === '봄') {
        if (i % 4 === 3) return `<circle r="6" fill="#d98c99" ${here(0, 1)}/>`;
        const petals = [0, 1, 2, 3, 4].map(j => `<circle cx="${n1(Math.cos(j * 1.2566 - 1.57) * 9)}" cy="${n1(Math.sin(j * 1.2566 - 1.57) * 9)}" r="8.4" fill="#fbeaec" stroke="#cf9aa3" stroke-width="1.2"/>`).join('');
        return `<g ${here(i * 31, .9 + i % 3 * .18)}>${petals}<circle r="4" fill="#d9a03a"/></g>`;
      }
      return [0, 1].map(j => {
        const turn = (i * 67 + j * 120) % 360;
        return se === '여름'
          ? `<path d="M0 0 C10 -11 28 -11 40 0 C28 9 10 9 0 0 Z" fill="${['#6f9a63', '#86ab70', '#557f52'][(i + j) % 3]}" stroke="#3c5a3c" stroke-width="1.2" ${here(turn, .85)}/>`
          : `<path d="M0 -17 L4 -6 L15 -9 L8 0 L14 9 L3 6 L0 17 L-3 6 L-14 9 L-8 0 L-15 -9 L-4 -6 Z" fill="${['#c2502f', '#d97b35', '#a93d2b'][(i + j) % 3]}" stroke="#6b2a1c" stroke-linejoin="round" ${here(turn, .95, j * 14, j * 10)}/>`;
      }).join('');
    }).join('');

    // 흩날리는 것: 눈, 비, 꽃잎, 낙엽, 반딧불이
    for (let i = { snow: 70, rain: 60, petal: 26, leaf: 18, firefly: 16 }[wx] || 0; i > 0; i--) {
      const a = roll() * 6.28, q = Math.sqrt(roll()) * r * .97, x = n1(Math.cos(a) * q), y = n1(Math.sin(a) * q), z = (.7 + roll() * .8) * k;
      const drift = () => `transform="translate(${x} ${y}) rotate(${(roll() * 360).toFixed(0)}) scale(${z.toFixed(2)})"`;
      art += wx === 'snow' ? `<circle cx="${x}" cy="${y}" r="${n1(5.4 * z)}" fill="#fffdf6" opacity=".95"/>`
        : wx === 'rain' ? `<path d="M${x} ${y} l-5 ${(40 * z).toFixed(0)}" stroke="#6f8a99" stroke-width="${n1(2.6 * k)}" opacity=".5" stroke-linecap="round"/>`
        : wx === 'petal' ? `<ellipse rx="9" ry="5.6" fill="#f6d3da" stroke="#c48a94" ${drift()}/>`
        : wx === 'leaf' ? `<path d="M-13 0 Q0 -10 13 0 Q0 10 -13 0Z" fill="${['#c9772f', '#b5562b', '#d9a04a'][i % 3]}" stroke="#5a3a20" ${drift()}/>`
        : `<circle cx="${x}" cy="${y}" r="${n1(17 * z)}" fill="#f6e27a" opacity=".28"/><circle cx="${x}" cy="${y}" r="${n1(5 * z)}" fill="#fff2a0"/>`;
    }
    return art + '</g>';
  }

  /* ---------- 한 장면 ---------- */
  function sceneArt(now, spot) {
    const { table, front, size, moon: [mx, my, r], ware } = spot, tint = now.tint;
    const cat = catArt(now.cat, now.tier, now.guest ? 2 : 0);
    const sit = (x, baseX, baseY) => `transform="translate(${x - baseX * size} ${table - baseY * size}) scale(${size})"`;
    const guest = now.guest ? `<g ${sit(spot.guest, 1010, 474)}>${guestArt(now.guest, now.tier)}</g>` : '';
    return `<g transform="translate(${mx} ${my})"><circle r="${r + 20}" fill="${mix('#c9ad85', tint, .22)}" stroke="${INK}" stroke-width="5"/><circle r="${r + 2}" fill="${PAPER}" stroke="${INK}" stroke-width="4"/>${view(now.sky, r)}<circle r="${r}" fill="none" stroke="${INK}" stroke-width="4"/></g>` +
      `<g ${sit(spot.cat, 600, 476)}>${cat.back}</g>${guest}` +
      `<rect y="${table}" width="${W}" height="${front}" fill="${mix('#efe6d3', tint, .29)}"/><path d="M0 ${table} H${W}" stroke="${INK}" stroke-width="6"/><path d="M0 ${table + front} H${W}" stroke="${INK}" stroke-width="2.5" opacity=".7"/>` +
      `<g ${sit(spot.cat, 600, 476)}>${cat.hands}</g>` +
      `<g transform="translate(${spot.pot} ${table + 42}) scale(${ware})">${now.pot}</g>` +
      `<g transform="translate(${spot.cup} ${table - 2})">${steam}</g><g transform="translate(${spot.cup} ${table + 48}) scale(${ware})">${cupArt(now.cup, now.fill, now.liquor)}</g>`;
  }

  /* ---------- 그림 파일로 바꾸기 ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function load(src) {
    const im = new Image();
    return new Promise((done, fail) => { im.onload = () => done(im); im.onerror = fail; im.src = src; });
  }
  const picture = (art, w, h, box) => load('data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(`<svg xmlns="${NS}" width="${w}" height="${h}" viewBox="${box}">${plain(art)}</svg>`));

  // 그림 파일 속에서는 웹 글꼴도 못 써요. 찻잎 통의 한자처럼 그림에 든 글자는 떼어 냈다가 위에 따로 써요
  function liftWords(art) {
    if (!art.includes('<text')) return { rest: art, words: [] };
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('style', 'position:absolute;width:0;height:0');
    svg.innerHTML = art;
    document.body.append(svg);
    const words = [...svg.querySelectorAll('text')].map(n => {
      const look = getComputedStyle(n), m = n.getCTM();
      return { text: n.textContent, font: `${look.fontWeight} ${look.fontSize} ${look.fontFamily}`, color: look.fill, x: +n.getAttribute('x'), y: +n.getAttribute('y'), m: [m.a, m.b, m.c, m.d, m.e, m.f] };
    });
    svg.querySelectorAll('text').forEach(n => n.remove());
    const rest = svg.innerHTML;
    svg.remove();
    return { rest, words };
  }
  function write(g, words) {
    for (const w of words) {
      g.save();
      g.transform(...w.m);
      g.font = w.font;
      g.fillStyle = w.color;
      g.textAlign = 'center';
      g.fillText(w.text, w.x, w.y);
      g.restore();
    }
  }

  /* ---------- 글자 ---------- */
  const SERIF = (px, bold = 700) => `${bold} ${px}px 'Noto Serif KR',serif`;
  const BODY = px => `400 ${px}px 'Gowun Batang',serif`;
  const BRUSH = px => `400 ${px}px 'Nanum Brush Script',cursive`;
  const STAMP = px => `400 ${px}px 'East Sea Dokdo','Noto Serif KR',serif`;

  // 글꼴은 쓸 글자까지 짚어서 미리 받아요. 끝내 안 오면 있는 글꼴로 그려요
  function fontsFor(list) {
    const all = Promise.all(list.map(([font, text]) => document.fonts.load(font, text).catch(() => {})));
    return Promise.race([all, new Promise(done => setTimeout(done, 3000))]);
  }

  const wide = (g, font, text) => { g.font = font; return g.measureText(text).width; };
  const fit = (g, face, text, most, room) => { // 자리에 맞을 때까지 글자를 줄여요
    const w = wide(g, face(most), text);
    return w > room ? Math.floor(most * room / w * 10) / 10 : most;
  };

  /* ---------- 한지 결: 작은 티와 짧은 닥나무 실 ---------- */
  let hanji = null;
  function grain() {
    if (hanji) return hanji;
    const size = 360, c = document.createElement('canvas'), roll = dice(77);
    c.width = c.height = size;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(110, 92, 70, .09)';
    for (let i = 0; i < size * size * .03; i++) g.fillRect(Math.floor(roll() * size), Math.floor(roll() * size), 1, 1);
    g.lineCap = 'round';
    for (let i = 0; i < size * size / 1400; i++) {
      const x = roll() * size, y = roll() * size, turn = roll() * 6.28, long = 5 + roll() * 13;
      g.strokeStyle = `rgba(120, 96, 66, ${(.1 + roll() * .1).toFixed(2)})`;
      g.lineWidth = .8 + roll() * .6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(turn + .5) * long * .6, y + Math.sin(turn + .5) * long * .6, x + Math.cos(turn) * long, y + Math.sin(turn) * long);
      g.stroke();
    }
    return hanji = c;
  }

  /* ---------- 말풍선: 꼬리가 손님에게 닿아요 ---------- */
  function bubble(g, say, spot) {
    const lines = say.replace(/\u00a0/g, ' ').split('\n'), many = lines.length > 2;
    const longest = lines.reduce((a, b) => wide(g, BRUSH(100), a) > wide(g, BRUSH(100), b) ? a : b);
    const px = fit(g, BRUSH, longest, many ? 64 : 80, 868), step = px * .98;
    const w = Math.max(430, wide(g, BRUSH(px), longest) + 100), h = lines.length * step + 44;
    const right = 1022, left = right - w, top = spot.table + spot.front - 8, bottom = top + h, r = 28;
    const from = spot.guest - 44, to = spot.guest + 34, tipX = spot.guest + 16, tipY = spot.table + 36;

    const p = new Path2D(`M${left + r} ${top} H${from} Q${from + 40} ${top - 26} ${tipX} ${tipY} Q${to - 8} ${top - 34} ${to} ${top} H${right - r} Q${right} ${top} ${right} ${top + r} V${bottom - r} Q${right} ${bottom} ${right - r} ${bottom} H${left + r} Q${left} ${bottom} ${left} ${bottom - r} V${top + r} Q${left} ${top} ${left + r} ${top} Z`);
    g.fillStyle = '#fffaf0';
    g.fill(p);
    g.strokeStyle = INK;
    g.lineWidth = 4.5;
    g.lineJoin = 'round';
    g.stroke(p);
    g.fillStyle = INK;
    g.textAlign = 'center';
    g.font = BRUSH(px);
    lines.forEach((t, i) => g.fillText(t, (left + right) / 2, top + 22 + step * i + px * .76));
  }

  /* ---------- 도장 ---------- */
  function stamp(g, { k, c }, tier, x, y, size) {
    const hollow = tier === 3, s = size / 2, line = hollow ? size * .04 : 0;
    g.save();
    g.translate(x, y);
    g.rotate(-4 * Math.PI / 180);
    g.beginPath();
    g.moveTo(-s + 9, -s);
    [[s, -s, s, s], [s, s, -s, s], [-s, s, -s, -s], [-s, -s, s, -s]].forEach(([ax, ay, bx, by]) => g.arcTo(ax, ay, bx, by, 9.2));
    g.closePath();
    g.fillStyle = g.strokeStyle = c;
    g.lineWidth = line;
    if (hollow) g.stroke(); else g.fill();
    g.fillStyle = hollow ? c : '#f7efe2';
    g.textAlign = 'center';
    g.font = STAMP(size * .56);
    const m = g.measureText(k), drop = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 || size * .2; // 글줄 가운데에서 글자 바닥까지
    [...k].forEach((letter, i) => g.fillText(letter, 0, (i - .5) * size * .403 + size * .014 + drop));
    g.restore();
  }

  /* ---------- 한 장 그리기 ---------- */
  async function paint(canvas, now) {
    const g = canvas.getContext('2d'), spot = now.guest ? DUO : SOLO;
    const letters = [...now.tea], big = spot.nameSize[Math.max(0, Math.min(2, letters.length - 2))];
    const score = now.score + '점', line = now.line.join(' · ');
    const stage = liftWords(sceneArt(now, spot)), gift = now.gift && liftWords(now.gift.art);

    g.fillStyle = mix('#f7f0e2', now.tint, .15); // 그림이 준비될 때까지는 빈 종이예요
    g.fillRect(0, 0, W, H);
    g.fillStyle = g.createPattern(grain(), 'repeat'); // 종이결은 맨 아래에만. 옷이나 얼굴에 겹치면 잔금처럼 보여요
    g.fillRect(0, 0, W, H);

    const [scene, giftPic, logo] = await Promise.all([
      picture(stage.rest, W, H, `0 0 ${W} ${H}`),
      gift && picture(gift.rest, 240, 248, '-60 -62 120 124'),
      load(tone('--logo1').replace(/^url\(["']?|["']?\)$/g, '')),
      fontsFor([[SERIF(big), now.tea + score + now.stamp.title], [BODY(34), line], [STAMP(50), now.stamp.k], [BRUSH(80), now.say + '선물'], ...[...stage.words, ...(gift ? gift.words : [])].map(w => [w.font, w.text])]),
    ]);

    g.drawImage(scene, 0, 0, W, H);
    write(g, stage.words);
    if (now.guest && now.say) bubble(g, now.say, spot);
    if (gift) { // 받은 선물은 먹순이 앞에 놓아요
      const x = 176, y = spot.table + 62;
      g.drawImage(giftPic, x - 60, y - 62, 120, 124);
      g.save();
      g.translate(x, y);
      write(g, gift.words);
      g.restore();
      g.fillStyle = SEAL;
      g.textAlign = 'left';
      g.font = BRUSH(48);
      g.fillText('선물', x + 68, y + 22);
    }

    // 왼쪽 세로줄: 차 이름, 도장, 점수
    g.textAlign = 'center';
    g.fillStyle = INK;
    g.font = SERIF(big);
    letters.forEach((letter, i) => g.fillText(letter, 111, spot.name + big * (1.06 * i + .92)));
    const under = spot.name + big * 1.06 * letters.length + 22;
    stamp(g, now.stamp, now.tier, 111, under + 46, 92);
    g.fillStyle = INK;
    g.font = SERIF(50);
    g.fillText(score, 111, under + 154);

    // 아래: 한 줄 평, 함께한 것들, 게임 이름
    g.textAlign = 'left';
    g.font = SERIF(spot.title);
    g.fillText(now.stamp.title, 60, spot.titleY);
    g.fillStyle = mix(INK2, INK, .45);
    g.font = BODY(fit(g, BODY, line, 34, 960));
    g.fillText(line, 61, spot.lineY);

    const mark = document.createElement('canvas'), m = mark.getContext('2d'), lw = 258;
    mark.width = logo.width;
    mark.height = logo.height;
    m.drawImage(logo, 0, 0);
    m.globalCompositeOperation = 'source-in';
    m.fillStyle = INK;
    m.fillRect(0, 0, mark.width, mark.height);
    const lh = lw * logo.height / logo.width;
    g.drawImage(mark, 1022 - lw, spot.titleY + 6 - lh, lw, lh);
  }

  /* ---------- 결과 창에 걸기 ---------- */
  function hang() {
    const card = document.querySelector('#resCard .polar');
    if (!card) return;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.setAttribute('aria-hidden', 'true');
    card.prepend(canvas);
    card.classList.add('poster');

    const draw = async () => { // 그리는 사이에 다음 찻자리로 넘어갈 수 있으니, 쓸 것은 시작할 때 다 챙겨요
      await paint(canvas, game.photoScene);
      return new Promise(done => canvas.toBlob(done, 'image/png'));
    };
    game.photo = draw().catch(e => { // 그리지 못하면 글로 된 카드라도 보여요
      console.error(e);
      canvas.remove();
      card.classList.remove('poster');
      return null;
    });
  }

  addEventListener('tea:result', hang);
})();
