/* Your own pet: turns a short description (species, colours, markings...) into a character
   for the drawing engine, reads fur colours from a photo, and draws the egg and desk props.
   Everything here runs on your computer. A photo is only ever held in memory. */
(function () {
  'use strict';
  const { E, R, D, mix, rgb, hex } = Buddy.draw;
  const INK = '#2b2438', CREAM = '#f4e8d8';
  const lum = (h) => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

  // what the pet maker offers
  const OPTIONS = {
    cat: {
      mark: [['none', 'Plain'], ['tabby', 'Tabby'], ['tuxedo', 'Tuxedo'], ['patches', 'Patches'], ['points', 'Mask'], ['spots', 'Spots']],
      ears: [['pointy', 'Pointy'], ['tufted', 'Tufted'], ['folded', 'Folded']],
      tail: [['slim', 'Slim'], ['fluffy', 'Fluffy'], ['short', 'Short']],
    },
    dog: {
      mark: [['none', 'Plain'], ['eyepatch', 'Eye patch'], ['blaze', 'Blaze'], ['husky', 'Husky'], ['patches', 'Patches'], ['spots', 'Spots']],
      ears: [['floppy', 'Floppy'], ['pointy', 'Pointy'], ['folded', 'Half up']],
      tail: [['slim', 'Straight'], ['curly', 'Curly'], ['short', 'Short']],
    },
  };
  const FURS = ['#2f2c33', '#5b5560', '#8f8c94', '#c9c6c9', '#fbf6ee', '#f3dcb4', '#e3b06f', '#e08a3e', '#a8622f', '#5f3b28'];
  const EYES = ['#e8b93a', '#8fc255', '#4fae9a', '#6fb4ea', '#a9682f', '#4a3020'];
  const COLLARS = ['none', '#e0483e', '#2f6bff', '#12a877', '#ffc83d', '#8a5cf0', '#ff7fae'];
  const SLOTS = { coat: 'Coat', mark: 'Markings', light: 'Light fur', eyes: 'Eyes' };
  const DEFAULTS = {
    cat: { species: 'cat', coat: '#8f8c94', accent: '#5b5560', light: '#fbf6ee', eyes: '#8fc255', mark: 'tabby', ears: 'pointy', tail: 'slim', fur: 'short', collar: '#e0483e' },
    dog: { species: 'dog', coat: '#e3b06f', accent: '#a8622f', light: '#fff3df', eyes: '#4a3020', mark: 'eyepatch', ears: 'floppy', tail: 'slim', fur: 'short', collar: '#2f6bff' },
  };

  const hash = (o) => { let h = 5381; for (const c of JSON.stringify(o)) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

  function build(spec) {
    const p = Object.assign({}, DEFAULTS[spec.species] || DEFAULTS.cat, spec, { name: undefined }), cat = p.species === 'cat';
    const pal = { a: p.coat, b: p.accent, w: p.light, i: p.eyes, k: mix(p.coat, INK, 0.45), c: p.collar === 'none' ? '#ffffff' : p.collar, e: '#ffd23f', n: '#e58a94', t: '#ff6b81', l: CREAM };
    const clip = D(32, cat ? 18 : 17, 21, 57), body = [], over = [], C = (d, f) => body.push([d, f, null, 0, null, true]), CS = (d, s, w) => body.push([d, null, s, w, null, true]);
    const pts = p.mark === 'points', tailC = pts || p.mark === 'tabby' ? 'b' : 'a', earC = pts ? 'b' : 'a';

    // tail
    if (p.tail === 'slim') body.push([cat ? 'M47,53q12,-1 9,-16' : 'M47,51q10,-3 9,-15', null, tailC, 5, 'tail']);
    if (p.tail === 'fluffy') body.push(['M46,54C57,56 62,46 59,35C58,30 53,30 52,35C51,42 50,45 45,47Z', tailC, null, 0, 'tail']);
    if (p.tail === 'curly') body.push(['M47,49q11,0 10,-8q-1,-7 -7,-5q-4,2 -1,5', null, tailC, 4.6, 'tail']);
    if (p.tail === 'short') body.push([E(52, 49, 4.5, 4), tailC, null, 0, 'tail']);

    // ears that stand behind the head
    const inner = lum(p.coat) < 0.3 ? mix(p.coat, '#e58a94', 0.45) : mix('#e58a94', p.coat, 0.25);
    if (cat || p.ears === 'pointy') {
      if (p.ears === 'folded') {
        body.push(['M13,27Q12,14 20,13Q27,14 30,20Z', earC, null, 0, 'earL'], ['M51,27Q52,14 44,13Q37,14 34,20Z', earC, null, 0, 'earR']);
      } else {
        body.push(['M13,28L15,8L30,20Z', earC, null, 0, 'earL'], ['M51,28L49,8L34,20Z', earC, null, 0, 'earR']);
        body.push(['M17.5,21.5L18.5,13.5L24.5,18.5Z', inner, null, 0, 'earL'], ['M46.5,21.5L45.5,13.5L39.5,18.5Z', inner, null, 0, 'earR']);
        if (p.ears === 'tufted') body.push(['M15,9l-1.5,-5M15,9l1.5,-4', null, 'k', 1.5, 'earL'], ['M49,9l1.5,-5M49,9l-1.5,-4', null, 'k', 1.5, 'earR']);
      }
    }
    // fluffy cheeks peek out from behind the head
    if (p.fur === 'fluffy') body.push(['M14,32L6.5,36L11,38.5L5.5,43L11.5,44L8.5,49.5L16,49Z', 'a'], ['M50,32L57.5,36L53,38.5L58.5,43L52.5,44L55.5,49.5L48,49Z', 'a']);
    body.push([clip, 'a']);

    // markings, kept inside the body outline
    let eyeOn = p.coat, mouthOn = cat ? p.coat : p.light;
    if (p.mark === 'tabby') { CS('M26,16v8.5M32,15v10M38,16v8.5', 'b', 2.3); CS('M9,34.5h7.5M9,40h6.5M55,34.5h-7.5M55,40h-6.5M9,47h6M55,47h-6', 'b', 1.9); }
    if (p.mark === 'patches') { C(E(19, 22, 12, 10.5), 'b'); C(E(49, 45, 9, 10), 'b'); C(E(15, 53, 6, 6), 'b'); }
    if (p.mark === 'spots') for (const [x, y, r] of [[17, 27, 2.6], [32, 22, 2.4], [47, 27, 2.8], [14.5, 42, 2.2], [49.5, 41, 2.4], [18, 50, 2.6], [46.5, 50, 2.5], [25, 20.5, 1.6], [40, 21, 1.7]]) C(E(x, y, r, r * 0.9), 'b');
    if (p.mark === 'eyepatch') C(E(40.5, 32.5, 7.4, 8), 'b');
    if (pts) { C(E(32, 38.5, 14.5, 11), 'b'); eyeOn = mouthOn = p.accent; }
    if (p.mark === 'husky') { C('M12,38Q14,25.5 24,27.5Q30,29 32,36Q34,29 40,27.5Q50,25.5 52,38Q51,50 32,51Q13,50 12,38Z', 'w'); C('M30.6,17h2.8l-0.6,9h-1.6Z', 'w'); eyeOn = p.light; }
    if (p.mark === 'blaze') C('M29.5,15h5L36.5,34Q43,39 42,46H22Q21,39 27.5,34Z', 'w');
    if (p.mark === 'tuxedo') { C('M32,27Q29.5,36 22,41Q23,48 32,48Q41,48 42,41Q34.5,36 32,27Z', 'w'); mouthOn = p.light; }

    // belly, muzzle, feet
    const paw = pts ? 'b' : p.mark === 'none' && cat ? 'a' : 'w';
    if (cat) { if (!pts) body.push([E(32, 50.5, p.mark === 'tuxedo' ? 11.5 : 9.5, 6.2), p.mark === 'none' ? mix(p.coat, p.light, 0.45) : 'w']); }
    else body.push([E(32, 44.5, 9, 6.5), 'w']);
    const fy = cat ? 56 : 56.4, pawC = paw === 'a' ? mix(p.coat, p.light, 0.3) : paw;
    body.push([E(24, fy, 4.7, 2.4), pawC, null, 0, 'footL'], [E(40, fy, 4.7, 2.4), pawC, null, 0, 'footR']);
    if (p.fur === 'fluffy') body.push(['M22,49l3,4.5l3,-3l4,5l4,-5l3,3l3,-4.5Q32,54 22,49Z', 'w']);
    if (p.collar !== 'none') { const y = cat ? 49.5 : 50.8; CS(`M10,${y}Q32,${y + 6.5} 54,${y}`, 'c', 3); body.push([E(32, y + 4.6, 2.2), 'e']); }

    // ears that hang in front
    if (!cat && p.ears !== 'pointy') {
      const ec = p.mark === 'none' ? 'k' : 'b';
      if (p.ears === 'floppy') body.push(['M15,21C7,23 6,36 10,42C15,40 19,31 20,23Z', ec, null, 0, 'flopL'], ['M49,21C57,23 58,36 54,42C49,40 45,31 44,23Z', ec, null, 0, 'flopR']);
      else body.push(['M14,24L15,10Q22,9 28,17.5Q20,17 14,24Z', ec, null, 0, 'earL'], ['M15,10Q8,14 8,23Q14,22 19,14Z', ec, null, 0, 'earL'], ['M50,24L49,10Q42,9 36,17.5Q44,17 50,24Z', ec, null, 0, 'earR'], ['M49,10Q56,14 56,23Q50,22 45,14Z', ec, null, 0, 'earR']);
    }
    const dark = (h) => lum(h) < 0.36, glow = mix(lum(p.coat) > 0.85 || lum(p.coat) < 0.25 ? p.eyes : p.coat, '#ffffff', 0.25);
    const face = {
      x: [24, 40], y: cat ? 34.5 : 32.5, r: 2.7, brow: false, my: cat ? 42 : 45, mouth: cat ? 'cat' : 'smile',
      line: dark(eyeOn) ? 'l' : 'ink', mouthInk: dark(mouthOn) ? 'l' : 'ink',
    };
    // coloured eyes always for cats; for dogs when they would vanish into dark fur, or are light
    if (cat || dark(eyeOn) || lum(p.eyes) > 0.42) face.iris = dark(eyeOn) && lum(p.eyes) < 0.35 ? '#b9824a' : 'i';
    if (cat) over.push(['M30.4,39h3.2l-1.6,2Z', dark(mouthOn) || lum(mouthOn) > 0.6 ? 'n' : 'ink']);
    else { face.nose = 41; face.noseInk = 'ink'; over.push(['M30,46.6h4v3.2a2,2 0 0 1 -4,0Z', 't', null, 0, 'tongue']); }
    return { id: 'mine-' + hash(p), kind: p.species, glow, pal, clip, face, body, over, paw: pal[pawC] || pawC, mine: true };
  }

  // ---- the egg everyone starts with: 0 whole, 1 cracked, 2 someone is looking out
  function egg(stage, spec) {
    const p = spec || { coat: '#f3dcb4', accent: '#e3b06f' }, a = mix(p.coat, '#fff8ea', 0.62), b = mix(p.accent, '#fff8ea', 0.25);
    const clip = 'M32,10C43,10 50.5,28 50.5,40C50.5,52 42.5,58 32,58C21.5,58 13.5,52 13.5,40C13.5,28 21,10 32,10Z';
    const body = [[clip, 'a'], [E(22, 24, 4.4, 5), 'b', null, 0, null, true], [E(43, 29, 5, 5.6), 'b', null, 0, null, true], [E(19, 47, 5.6, 5), 'b', null, 0, null, true], [E(37, 53, 4.6, 3.6), 'b', null, 0, null, true], [E(33, 16, 2.6, 2.2), 'b', null, 0, null, true]];
    if (stage === 1) body.push(['M14,37L20,33L25,39L31,33.5L36,39L41,34.5', null, 'k', 1.8, null, true]);
    if (stage === 2) body.push(['M13,38L19,33L24,37.5L29,29.5L35,34L41,28.5L45,34L51,32V42L45,40L40,45L34,41L28,46L23,41.5L18,44.5L13,42Z', 'k', null, 0, null, true],
      [E(26.5, 38, 2.5), '#fff8ea', null, 0, 'peek'], [E(38, 37, 2.5), '#fff8ea', null, 0, 'peek'], [E(27, 38.4, 1.2), 'k', null, 0, 'peek'], [E(38.5, 37.4, 1.2), 'k', null, 0, 'peek']);
    return { id: `egg${stage}-${hash([a, b])}`, glow: '#ffd98a', pal: { a, b, k: '#4a3b46' }, clip, body };
  }

  // ---- things on the desk. Each layer is a tiny character of its own, so props follow the chosen look too.
  function prop(kind, ch) {
    const paw = ch.paw || (ch.id === 'max' ? ch.pal.a : ch.pal.w) || ch.pal.b, id = `${kind}-${paw.slice(1)}`;
    const layer = (n, body, pal) => ({ n, ch: { id: `${id}-${n}`, glow: ch.glow, pal: Object.assign({ a: paw }, pal), body } });
    const paws = (x, y) => [layer('pawL', [[E(x, y, 3.6, 2.9), 'a']]), layer('pawR', [[E(64 - x, y, 3.6, 2.9), 'a']])];
    if (kind === 'laptop') return [layer('lap', [[R(18.5, 47.5, 27, 11, 2), 'b'], [E(32, 53, 1.9), 'c'], [R(13, 57.5, 38, 3, 1.4), 'd']], { a: '#59627e', b: '#59627e', c: '#d7e4ff', d: '#343b52' })].concat(paws(15.5, 55.5));
    if (kind === 'book') return [layer('book', [['M32,50Q24,45.5 14.5,48V59.5Q24,57 32,61Q40,57 49.5,59.5V48Q40,45.5 32,50Z', 'a'], ['M32,51.5Q25,47.5 17,49.5M32,51.5Q39,47.5 47,49.5', null, 'b', 1.8], ['M32,51.5V60', null, 'd', 1.5], ['M20.5,53.5q4,-1 7.5,0.6M36,54.1q3.5,-1.6 7.5,-0.6', null, 'g', 1.4]], { a: '#b8443c', b: '#fff4df', d: '#7d2a2a', g: '#ffc83d' }),
      layer('page', [['M32,51Q38,46 45,48.200L44.5,45.500Q37,43.5 32,49Z', 'a']], { a: '#fff4df' })].concat(paws(14.5, 55));
    if (kind === 'mug') return [layer('mug', [['M38,51.500q5.5,-0.5 5,3q-0.5,3 -5.5,2.5', null, 'a', 2], [R(25, 48.5, 14, 11.5, 3), 'a'], [R(27, 48.5, 10, 1.8, 0.9), 'd'], [E(32, 55, 2), 'w']], { a: '#2f9a83', d: '#5b3423', w: '#eafff8' })].concat(paws(24.5, 55));
    return [];
  }

  // ---- fur colours from a photo
  const lab = ([r, g, b]) => {
    const f = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
    const R1 = f(r), G = f(g), B = f(b), k = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const x = k((0.4124 * R1 + 0.3576 * G + 0.1805 * B) / 0.95047), y = k(0.2126 * R1 + 0.7152 * G + 0.0722 * B), z = k((0.0193 * R1 + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  // pts: [{lab, rgb, w}] -> clusters sorted by weight. Farthest-point start, so the same photo always gives the same answer.
  function cluster(pts, k) {
    let cs = [pts.reduce((m, p) => (p.w > m.w ? p : m)).lab];
    while (cs.length < k) cs.push(pts.reduce((m, p) => { const d = Math.min(...cs.map((c) => dist(c, p.lab))) * Math.sqrt(p.w); return d > m[0] ? [d, p.lab] : m; }, [-1, cs[0]])[1]);
    let out = [];
    for (let it = 0; it < 10; it++) {
      out = cs.map(() => ({ w: 0, l: [0, 0, 0], c: [0, 0, 0] }));
      for (const p of pts) {
        let b = 0, bd = 1e9; cs.forEach((c, i) => { const d = dist(c, p.lab); if (d < bd) { bd = d; b = i; } });
        const o = out[b]; o.w += p.w; for (let i = 0; i < 3; i++) { o.l[i] += p.lab[i] * p.w; o.c[i] += p.rgb[i] * p.w; }
      }
      cs = out.map((o, i) => (o.w ? o.l.map((v) => v / o.w) : cs[i]));
    }
    return out.filter((o) => o.w > 0).map((o) => ({ w: o.w, lab: o.l.map((v) => v / o.w), hex: hex(o.c.map((v) => v / o.w)) })).sort((a, b) => b.w - a.w);
  }
  function readColours(canvas) {
    const N = 64, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, N, N);
    const d = x.getImageData(0, 0, N, N).data, all = [], edge = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4, col = [d[o], d[o + 1], d[o + 2]], p = { rgb: col, lab: lab(col), i, j, w: 1 };
      all.push(p); if (i < 4 || i >= N - 4 || j < 4) edge.push(p);
    }
    // whatever fills the border is probably background; the middle is probably the pet
    const bg = cluster(edge, 3).filter((q, _, a) => q.w > a[0].w * 0.25);
    for (const p of all) {
      const g = Math.exp(-(((p.i - N / 2) / 17) ** 2 + ((p.j - N * 0.52) / 18) ** 2));
      const far = Math.min(1, Math.max(0.12, (Math.min(...bg.map((q) => dist(q.lab, p.lab))) - 6) / 20));
      p.w = g * far + 1e-6;
    }
    const total = all.reduce((t, p) => t + p.w, 0), found = [];
    for (const q of cluster(all, 6)) { const m = found.find((f) => dist(f.lab, q.lab) < 13); if (m) m.w += q.w; else if (q.w > total * 0.05) found.push(q); }
    found.sort((p, q) => q.w - p.w);
    const coat = found[0], rest = found.slice(1);
    const light = rest.filter((q) => q.lab[0] > coat.lab[0] + 14 && q.lab[0] > 60).sort((p, q) => q.lab[0] - p.lab[0])[0];
    const accent = rest.filter((q) => q !== light).sort((p, q) => dist(q.lab, coat.lab) * Math.sqrt(q.w) - dist(p.lab, coat.lab) * Math.sqrt(p.w))[0];
    return { coat: coat.hex, accent: accent ? mix(accent.hex, coat.hex, 0.22) : mix(coat.hex, INK, 0.35), light: light ? light.hex : mix(coat.hex, '#fffaf0', 0.72), hasAccent: !!accent, hasLight: !!light };
  }
  // load, straighten and crop a photo to a square canvas
  function loadPhoto(file) {
    return new Promise((ok, no) => {
      const url = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 240;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 240, 240);
        URL.revokeObjectURL(url); ok(c);
      };
      im.onerror = () => { URL.revokeObjectURL(url); no(new Error('unreadable')); };
      im.src = url;
    });
  }
  // the average colour of a small spot, so one stray hair does not decide
  function pickAt(canvas, fx, fy) {
    const r = 5, x = Math.max(0, Math.min(canvas.width - r * 2, fx * canvas.width - r)), y = Math.max(0, Math.min(canvas.height - r * 2, fy * canvas.height - r));
    const d = canvas.getContext('2d').getImageData(x, y, r * 2, r * 2).data, t = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) t[k] += d[i + k];
    return hex(t.map((v) => v / (d.length / 4)));
  }
  function surprise(species) {
    const any = (a) => a[Math.floor(Math.random() * a.length)], o = OPTIONS[species], coat = any(FURS);
    return { species, coat, accent: any(FURS.filter((f) => Math.abs(lum(f) - lum(coat)) > 0.16)), light: '#fbf6ee', eyes: any(EYES), mark: any(o.mark)[0], ears: any(o.ears)[0], tail: any(o.tail)[0], fur: any(['short', 'fluffy']), collar: any(COLLARS) };
  }

  window.Pets = { OPTIONS, FURS, EYES, COLLARS, SLOTS, DEFAULTS, build, egg, prop, readColours, loadPhoto, pickAt, surprise };
})();
