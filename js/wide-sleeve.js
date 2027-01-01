/* ------------------------------------------------------------
   넓은 소매

   소매가 넓은 다도복을 입고 팔을 들 때, 소매를 넓은 천 한 장으로 그려요.
   겨드랑이에서 소매 끝까지 한 선으로 이어지고, 손은 넓은 입구에서 나와요.

   - 다도복에 wide가 있으면(index.html의 OUTFITS) 이 파일이 든 팔을 그려요.
     wide가 없는 다도복은 게임의 보통 팔을 그대로 써요.
   - 쉬고 있는 소매는 여기가 아니라 다도복 그림(OUTFITS의 cuff)에 있어요.

   게임이 장면마다 TEACAT.drawSleeves()를 불러요. 하는 일은 차례로 이래요.
   1. 손 자리를 어깨 기준으로 바꿔요. 어깨가 (0,0), 몸 바깥쪽이 +x, 아래가 +y예요.
      그래서 왼팔과 오른팔을 같은 식으로 그려요.
   2. 손 자리에 맞는 모양을 골라요.
      reach 뻗거나 몸 앞으로 건너는 팔 · lift 잔을 높이 받치는 팔 · fold 팔꿈치에서 접은 팔
   3. 천, 먹선, 무늬, 소매 속, 손목, 앞발을 그려요.
   4. 모양이 바뀔 때는 두 모양을 잠깐 겹쳐서 부드럽게 넘어가요.

   게임과는 window.TEACAT(index.html 끝부분)으로만 이야기해요.
   ------------------------------------------------------------ */
(() => {
  const game = window.TEACAT;
  if (!game) return;

  /* ---------- 크기 ---------- */
  const PAW = 4.6;       // 앞발 가운데에서 앞발 뿌리까지
  const WRIST = 22;      // 앞발 뿌리에서 소매 입구까지
  const LID_WRIST = 35;  // 주전자 뚜껑을 누를 때는 손목이 더 나와요
  const FOREARM = 58;    // 소매 입구에서 팔꿈치까지
  const TOP = 17;        // 팔 위로 남는 천
  const DROP = 58;       // 팔 아래로 늘어지는 천
  const N = 28;          // 소매 선을 나누는 마디 수
  const FADE = 130;      // 모양이 바뀔 때 겹쳐서 넘어가는 시간 (1000분의 1초)

  /* ---------- 점과 선 ---------- */
  const pt = (x, y) => ({ x, y });
  const ZERO = pt(0, 0);
  const add = (a, b, k = 1) => pt(a.x + b.x * k, a.y + b.y * k);
  const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
  const mix = (a, b, t) => pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
  const len = a => Math.hypot(a.x, a.y);
  const unit = a => { const l = len(a) || 1; return pt(a.x / l, a.y / l); };
  const left = a => pt(-a.y, a.x); // 진행 방향에서 90도 돌린 쪽
  const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

  const cubic = (p, q, r, s, t) => {
    const m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
    return pt(a * p.x + b * q.x + c * r.x + d * s.x, a * p.y + b * q.y + c * r.y + d * s.y);
  };
  const slope = (p, q, r, s, t) => {
    const m = 1 - t, a = 3 * m * m, b = 6 * m * t, c = 3 * t * t;
    return pt(a * (q.x - p.x) + b * (r.x - q.x) + c * (s.x - r.x), a * (q.y - p.y) + b * (r.y - q.y) + c * (s.y - r.y));
  };
  const quad = (p, q, r, t) => {
    const m = 1 - t;
    return pt(m * m * p.x + 2 * m * t * q.x + t * t * r.x, m * m * p.y + 2 * m * t * q.y + t * t * r.y);
  };

  // 점들을 지나는 매끄러운 곡선. 양 끝의 방향은 정해 줘요
  const through = (points, from, to, pull = .36) => {
    const last = points.length - 1;
    const dir = points.map((p, i) => unit(i === 0 ? from : i === last ? to : sub(points[i + 1], points[i - 1])));
    return range(last, i => {
      const l = len(sub(points[i + 1], points[i])) * pull;
      return [points[i], add(points[i], dir[i], l), add(points[i + 1], dir[i + 1], -l), points[i + 1]];
    });
  };
  // 곡선을 고르게 n마디로 나눈 점들
  const walk = (curve, n) => range(n + 1, k => {
    const u = k / n * curve.length, i = Math.min(curve.length - 1, Math.floor(u));
    return cubic(...curve[i], u - i);
  });
  // r에서 e까지 잇되, 가운데 두 자리를 q1과 q2 쪽으로 당긴 곡선
  const tug = (r, from, e, to, q1, q2, k1, k2) => {
    const c = through([r, e], from, to)[0];
    return through([r, mix(cubic(...c, 1 / 3), q1, k1), mix(cubic(...c, 2 / 3), q2, k2), e], from, to);
  };
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const nearest = (p, a, b) => { // 선분 위에서 p와 가장 가까운 점
    const d = sub(b, a);
    return add(a, d, clamp(((p.x - a.x) * d.x + (p.y - a.y) * d.y) / (d.x * d.x + d.y * d.y || 1)));
  };
  const toLine = (p, a, b) => len(sub(p, nearest(p, a, b)));
  const nearLine = (p, line, d) => line.some((q, i) => i && toLine(p, line[i - 1], q) < d);
  const inside = (p, shape) => {
    let c = false;
    for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
      const a = shape[i], b = shape[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c;
    }
    return c;
  };

  /* ---------- 몸 ---------- */
  const PIT = pt(52, 42.5); // 겨드랑이
  const side = t => cubic(pt(-28, -56), pt(34, -26), pt(68, 44), pt(56, 116), t); // 몸 옆선. 0이 목 옆, 1이 탁자
  const sideDir = t => unit(sub(side(t + .02), side(t - .02)));
  const sideOut = (t, d) => add(side(t), left(sideDir(t)), d);
  const sideLine = (from, to, n, d) => range(n + 1, k => sideOut(from + (to - from) * k / n, d));

  /* ---------- 소매 모양 셋 ----------
     받는 것: hand 손 자리, aim 앞발이 보는 방향
     돌려주는 것
     O, I        소매의 두 선 (어깨 쪽에서 입구 쪽으로). O는 천이 가장 처진 끝에서, I는 입구의 위 끝에서 끝나요
     near, far   입구의 가까운 테두리와 먼 테두리 (위 끝에서 처진 끝으로 갔다가 돌아와요)
     over        팔에 덮여 보이지 않아야 할 몸 옆선
     root        어깨에서 뻗어 나오는 방향. 접은 팔에는 없어요
     tucked      머리 위로 든 팔이라 안쪽 선이 몸 옆선에서 갈라져 나오는지
     upper       접은 팔의 위팔 */
  const mouth = (top, tip, hang, along, near, far) => {
    const lip = mix(top, tip, .87), l = len(sub(lip, top));
    return {
      near: [top, add(add(top, hang, l * .3), along, -near * 1.25), add(add(lip, hang, -l * .3), along, -near * .35), lip],
      far: [lip, add(add(lip, hang, -l * .25), along, far * 1.2), add(add(top, hang, l * .28), along, far * 1.2), top],
    };
  };

  /* 뻗거나 몸 앞으로 건너는 팔. soft는 섞는 정도가 한 번에 바뀌지 않게 조금씩 따라가게 해요 */
  function reach(hand, aim, { cup, lid, leftArm, soft = (name, v) => v }) {
    const w = add(hand, aim, -(PAW + (lid ? LID_WRIST : WRIST))), away = unit(w);

    // 아래팔이 향하는 쪽. 손이 어깨 가까이 높이 있으면 팔꿈치가 아래로 처져요
    const high = clamp((60 - w.y) / 60) * clamp((170 - (len(w) || 1)) / 90);
    let fore = unit(pt(2 * aim.x + away.x, 2 * aim.y + away.y - 1.5 * high));
    const sag = .3 + .3 * clamp(-w.y / 40), level = cup ? ease((hand.x - 10) / 40) : 0;
    if (level && fore.y < sag) fore = unit(mix(fore, pt(-Math.sqrt(1 - sag * sag), sag), level));

    // 팔꿈치. 어깨에 너무 붙으면 바깥쪽 아래로 밀어내요
    const e0 = add(w, fore, -FOREARM * (cup ? .8 : 1));
    const under = clamp(1 - Math.abs(unit(e0).x) * 1.6), close = Math.max(0, 64 - len(e0)), tight = close / 64;
    const elbow = pt(e0.x + 16 * under * (1 - tight) + close * .35, e0.y + close * .94);

    const arm = unit(elbow), out = arm.x; // out: 1이면 바깥으로, -1이면 몸 앞으로 뻗은 팔
    const lean = Math.atan2(-arm.y, -arm.x) * 180 / Math.PI; // 90이면 곧게 위로 든 팔, 0이면 몸 안쪽으로 누운 팔
    const up = cup ? 0 : soft('up', ease((lean - 35) / 50) * ease((150 - lean) / 40));
    const along = unit(add(fore, add(unit(sub(w, elbow)), aim), .5 * tight)); // 입구에서 팔이 향하는 쪽
    const bend = cross(arm, along), rise = Math.max(0, -along.y);
    const hang = unit(pt(along.y, -along.x + .55 + .45 * rise)); // 입구에서 천이 처지는 쪽
    const drop = DROP + 20 * rise + 20 * tight, thick = TOP + 46 * Math.pow(1 - Math.max(0, out), 1.3);
    const top = add(w, hang, -TOP), tip = add(w, hang, drop);

    // 팔 가운데 선에서 천의 두 가장자리까지. s는 어깨가 0, 손목이 1
    const bone = [ZERO, mix(ZERO, elbow, .8), mix(w, elbow, .8), w];
    const edge = s => {
      const p = cubic(...bone, s), d = unit(slope(...bone, s));
      const x = unit(mix(pt(d.y, -d.x), hang, ease((s - .45) / .55)));
      const o = x.y < 0 ? thick + (TOP - thick) * ease(-x.y) : thick + (drop * (.76 + .24 * s) - thick) * ease(x.y);
      const i = TOP + (cup ? 12 : leftArm ? 42 : 26) * ease((-x.y + .1) / 1.1) * (1 - s * s);
      return { o: add(p, x, o), i: add(p, x, -i) };
    };
    const e1 = edge(.34), e2 = edge(.67);

    // 바깥 선: 바깥으로 뻗으면 어깨선에서 매끄럽게, 몸 앞으로 건너면 겨드랑이에서 시작해 팔꿈치를 둘러 가요
    // 머리 위로 들면 가슴 앞에서 시작해요
    const from = out > 0 ? .3 - .17 * out : .3 - .36 * out, inward = ease(-out / .25), front = up * ease((118 - lean) / 30);
    const o0 = mix(sideOut(from, 1.9 * (1 - inward)), pt(-12, -8), front);
    const root = unit(mix(sideDir(from), unit(sub(e1.o, o0)), Math.max(inward, front)));
    const kO = cup ? 1 : soft('kO', ease((bend + .35) / .5)), round = cup ? ease((.45 - bend) / .5) : 0;
    const o2 = round ? mix(e2.o, add(elbow, unit(add(elbow, w, -.5)), 24), round) : e2.o;
    const outer = tug(o0, root, tip, unit(add(along, hang, .25)), e1.o, o2, Math.max(kO, ease((out - .2) / .5)), kO);

    // 안쪽 선: 손이 몸 앞에 있으면 앞 겨드랑이, 옆으로 뻗으면 몸 옆선, 팔을 굽히면 팔꿈치 안쪽에서 시작해요
    const open = soft('open', out > 0 ? ease((top.x - 20) / 55) * ease(out / .7) : 0);
    const crook = soft('crook', (cup ? 1 : ease(bend / .3)) * ease((45 - top.y) / 60)) * (1 - open);
    const chest = out > 0 ? mix(pt(-12, -16), PIT, open) : mix(pt(-12, -16), pt(-16, -25), -out);
    let i0 = chest;
    if (crook > 0) {
      const v = sub(chest, top), a = Math.atan2(v.y, v.x), b = Math.atan2(-along.y, -along.x);
      const turn = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * crook;
      i0 = add(top, pt(Math.cos(turn), Math.sin(turn)), len(v) + (46 - len(v)) * crook);
    }
    const pit = .12 + .52 * ease((lean - 40) / 45), tuck = ease(up * 3); // 머리 위로 들면 몸 옆선에서 매끄럽게 갈라져 나와요
    i0 = mix(i0, side(pit), tuck);
    const gap = len(sub(top, i0));
    const kI = cup ? 0 : soft('kI', Math.max(ease((-bend - .05) / .5), ease((gap - 50) / 90) * (1 - ease((bend - .55) / .4))));
    const p2 = add(add(top, along, -Math.min(.42 * gap, 46)), hang, 3 * crook), p1 = add(mix(i0, p2, .55), hang, 2 * crook);
    const line = walk(outer, 24), keep = out > 0 ? (cup ? 1 : ease(bend / .3)) * (1 - crook) : 0;
    // 바깥 선과 너무 붙으면 d만큼 떼어 놓아요. 가까운 쪽들을 섞어서 밀어야, 손이 조금 움직일 때 선이 튀지 않아요
    const apart = (q, d) => {
      const ways = line.slice(1).map((p, i) => sub(q, nearest(q, line[i], p))), l = Math.min(...ways.map(len));
      let push = ZERO, sum = 0;
      for (const way of ways) {
        const w = Math.exp((l - len(way)) / 3);
        push = add(push, unit(way), w);
        sum += w;
      }
      return add(q, push, Math.max(0, d - l) * keep / sum);
    };
    const q1 = apart(mix(cubic(i0, p1, p2, top, 1 / 3), e1.i, kI), 43), q2 = apart(mix(cubic(i0, p1, p2, top, 2 / 3), e2.i, kI), 52);
    const u1 = unit(sub(q1, i0)), u2 = unit(sub(q2, i0)), c = 2 * (u1.x * u2.x + u1.y * u2.y);
    const inner = through([i0, q1, q2, top], mix(pt(c * u1.x - u2.x, c * u1.y - u2.y), sub(ZERO, sideDir(pit)), tuck), along);

    return {
      kind: 'reach', O: walk(outer, N), I: walk(inner, N), root, out, tucked: tuck > .5,
      ...mouth(top, tip, hang, along, lid ? 17 : 9, lid ? 11 : 17),
      over: tuck > .9 ? sideLine(pit - .25 + (from + .28 - pit) * (1 - front), pit - .04, 12, 1.4) : out >= 0 ? sideLine(from + .03, .3 + .34 * open, 12, 1.4) : [],
    };
  }

  /* 팔을 뻗어 잔을 높이 받치는 팔: 윗선은 어깨에서 손목까지, 아랫선은 겨드랑이에서 소매 끝까지 한 번에 이어져요 */
  function lift(hand, aim) {
    const w = add(hand, aim, -(PAW + WRIST)), away = unit(w);
    const along = unit(pt(aim.x * 1.5 + away.x * .8, aim.y * 1.5 + away.y * .3)), hang = unit(pt(-along.y, along.x + .45));
    const top = add(w, hang, -TOP), tip = add(w, hang, DROP + 4);
    const elbow = add(w, along, -46), low = ease((unit(elbow).y - .22) / .36); // low: 손이 어깨보다 아래에 있을 때
    const neck = side(.14), toTop = unit(sub(top, neck));
    const above = mix(add(elbow, pt(-20, -21)), add(mix(neck, top, .6), left(toTop), 4 - 13 * ease((top.y + 5) / 45)), low);
    const below = add(elbow, pt(-7 * low, 17 + 11 * low));

    // 몸 선의 기울기가 팔로 가는 방향과 같아지는 곳에서 팔 선이 갈라져 나와요
    const miss = t => {
      const d = sub(side(t + .01), side(t - .01)), g = sub(above, side(t));
      return Math.atan2(d.y, d.x) - Math.atan2(g.y, g.x);
    };
    let a = .03, b = .2;
    if (miss(b) <= 0) a = b;
    else if (miss(a) > 0) b = a;
    else for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (miss(m) > 0) b = m; else a = m; }
    const from = (a + b) / 2, i0 = sideOut(from, 1.9), root = unit(mix(pt(.93, .36), pt(.42, .9), low));

    return {
      kind: 'lift', root, out: 1,
      O: walk(through([PIT, below, tip], root, unit(add(along, hang, .5))), N),
      I: walk(through([i0, above, top], sideDir(from), unit(mix(along, toTop, .85 * low))), N),
      ...mouth(top, tip, hang, along, 9, 17),
      over: sideLine(from + .02, .64, 12, 1.4),
    };
  }

  /* 팔꿈치에서 접은 팔: 위팔은 뒤에 있고, 아래팔을 감싼 소매가 앞에서 팔꿈치를 둥글게 돌아 내려와요 */
  function fold(hand, aim) {
    const w = add(hand, aim, -(PAW + WRIST)), tilt = Math.max(.3, Math.atan2(-aim.y, -aim.x) + .3);
    const along = pt(-Math.cos(tilt), -Math.sin(tilt)), rise = Math.max(0, -along.y);
    const hang = unit(pt(along.y, -along.x + .55 + .45 * rise));
    const top = add(w, hang, -TOP), tip = add(w, hang, DROP + 20 * rise + 8);
    const elbow = add(w, along, -(FOREARM + 6)), corner = add(elbow, pt(.9, .34), 21);
    const curve = through([top, corner, tip], pt(-along.x, -along.y * .8), unit(add(along, hang, .3)), .4);
    const I = walk([curve[0]], N).reverse(), O = walk([curve[1]], N);

    // 팔꿈치가 몸 밖으로 나가는 만큼 위팔이 보여요
    const bodyAt = y => range(25, i => side(i * .04)).reduce((b, q) => Math.abs(q.y - y) < Math.abs(b.y - y) ? q : b);
    const shown = ease((elbow.x - bodyAt(elbow.y).x - 4) / 34), from = .34 - .2 * shown;
    let upper = null;
    if (shown > .02) { // 위팔의 두 선은 앞쪽 소매 안에서 끝나요
      const all = [...O, ...I], sum = all.reduce((a, b) => add(a, b)), mid = pt(sum.x / all.length, sum.y / all.length);
      const a = sideOut(from, 1.9), dir = sideDir(from);
      const b = add(mix(bodyAt(elbow.y - 8), add(mid, pt(0, -25)), shown), pt(2 * (1 - shown), 0));
      const c = mix(bodyAt(elbow.y + 20), add(mid, pt(0, 23)), shown);
      upper = {
        above: walk(through([a, b], dir, mix(dir, sub(b, a), .02)), 14),
        below: walk(through([PIT, c], pt(.9, .42), sub(c, PIT)), 14),
        back: sideLine(.64, from, 11, 2.4),
      };
    }
    return {
      kind: 'fold', O, I, out: 1, upper, ...mouth(top, tip, hang, along, 9, 17),
      over: upper ? sideLine(from + .03, .64, 12, 1.4) : [],
    };
  }

  /* ---------- 무늬 자리 ----------
     소매 끝에서 얼마나 떨어졌는지(back), 윗선에서 얼마나 내려왔는지(down)로 정해 두어서
     팔이 움직여도 무늬가 천에 붙어 있어요 */
  const SPOTS = (() => {
    let seed = 4242;
    const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647, list = [];
    for (let i = 0; i < 5000; i++) {
      const back = 16 + roll() * 330, down = 9 + roll() * 88;
      if (list.some(s => Math.hypot(s.back - back, s.down - down) < 17)) continue;
      list.push({ back, down, size: .6 * (.88 + roll() * .26), turn: Math.round(roll() * 360) });
    }
    return list.map((s, i) => ({ ...s, kind: [0, 1, 0, 2, 0, 1, 2][i % 7] }));
  })();

  // 두 선 사이의 천에 무늬를 놓아요. 가장자리와 먹선에 걸치는 자리는 비워요
  function scatter(A, B, start, accept) {
    const last = A.length - 1, far = [0];
    for (let k = 1; k <= last; k++) far.push(far[k - 1] + len(sub(mix(A[k], B[k], .5), mix(A[k - 1], B[k - 1], .5))));
    for (const s of SPOTS) {
      const d = s.back - start;
      if (d < 0 || d > far[last]) continue;
      let j = 1;
      while (far[j] < d) j++;
      const u = (d - far[j - 1]) / (far[j] - far[j - 1] || 1), a = mix(A[j - 1], A[j], u), b = mix(B[j - 1], B[j], u);
      if (s.down < 7.4 || len(sub(b, a)) - s.down < 7.4) continue;
      const p = add(a, unit(sub(b, a)), s.down);
      if (nearLine(p, A, 9) || nearLine(p, B, 9)) continue;
      accept(p, s, j - 1 + u);
    }
  }

  /* ---------- 그리기 ---------- */
  const NS = 'http://www.w3.org/2000/svg', $ = s => document.querySelector(s);
  const INK = 'fill="none" stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round"';
  const n1 = v => v.toFixed(1), xy = p => `${n1(p.x)} ${n1(p.y)}`;
  // 점들을 둥글게 잇는 길
  const smooth = L => `M${xy(L[0])}` + L.slice(1).map((q, i) => {
    const a = L[Math.max(0, i - 1)], b = L[i], d = L[Math.min(L.length - 1, i + 2)];
    return ` C${xy(add(b, sub(q, a), 1 / 6))} ${xy(add(q, sub(d, b), -1 / 6))} ${xy(q)}`;
  }).join('');

  // 소매 한 장. o.at은 어깨 기준 자리를 화면 자리로 바꿔 주고, flip은 오른팔이 1, 왼팔이 -1, flowers는 몸에 보이는 무늬 자리예요
  function sleeveArt(o, robe, flip, flowers) {
    const { at } = o, f = p => xy(at(p)), { O, I, near, far, upper } = o, cloth = robe.robe2;
    const curve = (c, move = true) => `${move ? 'M' + f(c[0]) : ''} C${f(c[1])} ${f(c[2])} ${f(c[3])}`;
    const e = N - 2, top = near[0], lip = near[3], tip = O[N], tipIn = mix(tip, top, .13);

    // 천: 두 선 사이를 마디마다 채우고, 소매 끝은 둥글게 닫아요. 어깨 쪽은 몸과 같은 색이라 넉넉히 겹쳐요
    let fill = '';
    if (!upper && o.root) {
      const into = unit(sub(I[1], I[0]));
      fill = `M${f(add(O[0], o.root, o.out < 0 ? 0 : -7))} L${f(O[0])} L${f(I[0])} L${f(add(I[0], into, o.tucked ? 0 : -7))} L${f(ZERO)} Z `;
    }
    for (let k = 0; k < e; k++) {
      const q = [O[k], O[k + 1], I[k + 1], I[k]];
      if (q.reduce((s, a, i) => s + cross(a, q[(i + 1) % 4]), 0) < 0) q.reverse();
      fill += `M${q.map(f).join(' L')} Z `;
    }
    fill += `M${f(O[e])} L${f(I[e])} L${f(top)} ${curve(near, false)} L${f(tipIn)} Q${f(tip)} ${f(O[e])} Z`;

    // 먹선: 천 가장자리에서 조금 바깥에 그어요
    const face = o.kind === 'lift'
      ? I.reduce((s, p, k) => k ? s + cross(sub(p, O[k]), sub(p, I[k - 1])) : 0, 0)
      : cross(sub(I[N], O[N]), sub(I[N], I[N - 1]));
    const s = face > 0 ? 1 : -1;
    // 몸 옆선에서 갈라지는 선은 옆선과 조금 겹쳐 그어야 틈이 안 보여요
    const innerLine = smooth([...(o.tucked ? [add(I[0], sub(I[0], I[1]), 6 / (len(sub(I[1], I[0])) || 1))] : []), ...I].map((p, k, L) => {
      const d = unit(sub(L[Math.min(L.length - 1, k + 1)], L[Math.max(0, k - 1)]));
      return at(add(p, pt(d.y * s, -d.x * s), 2));
    }));
    const rim = [...O.slice(0, e + 1), ...range(6, k => quad(O[e], tip, tipIn, (k + 1) / 6))];
    const outerLine = smooth(rim.map((p, k) => {
      const d = unit(sub(rim[Math.min(rim.length - 1, k + 1)], rim[Math.max(0, k - 1)]));
      return at(add(p, pt(-d.y * s, d.x * s), 2 * Math.min(1, (rim.length - 1 - k) / 3, o.out < 0 ? k / 2 : 1)));
    })) + ` L${f(lip)}`;
    const hole = curve(near) + curve(far, false);

    // 무늬
    const placed = [], onCloth = [], onUpper = [], bag = [...O, ...I.slice().reverse()];
    const free = (q, d, list) => list.every(p => Math.hypot(p.x - q.x, p.y - q.y) >= d);
    if (robe.wide.blooms) {
      scatter(I.slice().reverse(), O.slice().reverse(), 0, (p, m, k) => {
        const q = at(p);
        if (!free(q, 12.5, placed) || (N - k < 9 && !free(q, 14, flowers))) return;
        placed.push(q);
        onCloth.push([m.kind, q.x, q.y, m.size, m.turn * flip]);
      });
      if (upper) scatter(upper.above, upper.below, 12, (p, m) => {
        const q = at(p);
        if (nearLine(p, upper.back, 9) || nearLine(p, bag, 9) || inside(p, bag) || !free(q, 14, placed) || !free(q, 14, flowers)) return;
        placed.push(q);
        onUpper.push([m.kind, q.x, q.y, m.size, m.turn * flip]);
      });
    }

    const CLOTH = `fill="${cloth}" stroke="${cloth}" stroke-width="2.4" stroke-linejoin="round"`, draw = robe.wide.blooms;
    return (o.over.length ? `<path d="M${o.over.map(f).join(' L')}" fill="none" stroke="${cloth}" stroke-width="6.6"/>` : '') +
      (upper ? `<path d="M${[...upper.above, ...upper.below.slice().reverse(), ...upper.back].map(f).join(' L')} Z" ${CLOTH}/>` +
        `<g filter="url(#dry)"><path d="${smooth(upper.above.map(at))}" ${INK} stroke-width="4.2"/><path d="${smooth(upper.below.map(at))}" ${INK} stroke-width="4.2"/></g>` +
        (onUpper.length ? draw(onUpper) : '') : '') +
      `<path d="${fill}" ${CLOTH}/>` +
      `<g filter="url(#dry)"><path d="${outerLine}" ${INK} stroke-width="4.2"/><path d="${innerLine}" ${INK} stroke-width="4"/></g>` +
      (onCloth.length ? draw(onCloth) : '') +
      `<path d="${hole}" fill="${robe.wide.inside}"/><g filter="url(#dry)"><path d="${hole}" ${INK} stroke-width="3.8"/></g>`;
  }

  // 손목: 소매 입구의 가까운 테두리에서 앞발 뿌리까지
  function wristArt(o) {
    const { hand, aim } = o, f = p => xy(o.at(p)), across = left(aim), root = add(hand, aim, -PAW);
    const edge = range(41, i => cubic(...o.near, i / 40)), off = edge.map(p => (p.x - root.x) * across.x + (p.y - root.y) * across.y);
    const pick = d => off.reduce((b, v, i) => Math.abs(v - d) < Math.abs(off[b] - d) ? i : b, 0);
    const [i, j] = [pick(-12.6), pick(12.6)].sort((a, b) => a - b), s = off[i] < off[j] ? -1 : 1;
    const a = add(root, across, s * 13.6), b = add(root, across, -s * 13.6), rim = edge.slice(i, j + 1), line = rim.map(f).join(' L');
    return `<path d="M${f(add(a, aim, 2))} L${f(a)} L${line} L${f(b)} L${f(add(b, aim, 2))} Z" fill="var(--muzzle)"/>` +
      `<path d="M${f(a)} L${f(rim[0])} M${f(b)} L${f(rim[rim.length - 1])}" ${INK} stroke-width="3.4"/><path d="M${line}" ${INK} stroke-width="3.8"/>`;
  }

  /* ---------- 팔 둘 ---------- */
  const group = parent => parent.appendChild(document.createElementNS(NS, 'g'));
  const show = (node, on) => { node.style.display = on ? '' : 'none'; };
  const arms = [['#armL', -1], ['#armR', 1]].map(([id, flip]) => {
    const g = $(id), tube = [...g.children], own = group(g), cloth = group(own), front = group(own); // tube: 게임의 보통 팔
    const arm = { flip, tube, own, cloth, slow: {}, now: { sleeve: group(cloth), wrist: group(front) }, past: { sleeve: group(cloth), wrist: group(front) }, paw: group(front) };
    // 손목 쪽이 열린 앞발
    arm.paw.innerHTML = '<path d="M-4 -12 C6 -16 14 -12 16 -7 C21 -7 22 -1 18 0 C22 2 21 8 16 8 C14 13 6 16 -4 12" fill="var(--muzzle)" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
    return arm;
  });

  const wipe = layer => { layer.sleeve.innerHTML = layer.wrist.innerHTML = ''; };
  function paint(layer, o, robe, flip, flowers, seen) { // seen: 얼마나 또렷한지 (1이면 다 보여요)
    layer.sleeve.innerHTML = sleeveArt(o, robe, flip, flowers);
    layer.wrist.innerHTML = wristArt(o);
    layer.sleeve.style.opacity = layer.wrist.style.opacity = seen < 1 ? seen.toFixed(2) : '';
  }
  function lower(arm) { // 팔을 내리면 그리던 것을 비우고 처음 자리로 돌려놓아요
    if (!arm.pose) return;
    arm.pose = arm.from = null;
    arm.slow = {};
    wipe(arm.now);
    wipe(arm.past);
    arm.own.prepend(arm.cloth);
  }

  const SHAPES = { reach, lift, fold };

  // 값이 갑자기 바뀌지 않게 조금씩 따라가요. 아직 덜 따라갔으면 arm.moving에 적어 두고 다음 장면에도 그려요
  function slowly(arm, name, want, t) {
    const from = arm.slow[name] ?? want, v = from + (want - from) * (1 - Math.exp(-t));
    if (Math.abs(want - v) > .003) arm.moving = true;
    return arm.slow[name] = Math.abs(want - v) > .003 ? v : want;
  }

  // 손 자리에 맞는 모양을 골라요. 경계에서 왔다 갔다 하지 않게, 들어갈 때와 나올 때의 자리를 조금 다르게 둬요
  function pose(arm, to, catX, dt) {
    const S = pt(catX + arm.flip * 80, 360), hand = pt(arm.flip * (to.x - S.x), to.y - S.y), was = arm.pose ? arm.pose.kind : '';
    const a = to.grip ? to.a : Math.atan2(-22, -70 * arm.flip), cup = to.how === 'cup', swipe = to.how === 'swipe';
    // tilt: 앞발이 위로 들린 각도. 찻잔은 쏟아지지 않을 만큼만 기울여요
    let tilt = Math.atan2(-Math.sin(a), -arm.flip * Math.cos(a));
    if (cup) tilt = Math.min(tilt, (42 + 31 * ease((38 - hand.y) / 60)) * Math.PI / 180);

    const deg = tilt * 180 / Math.PI, high = cup && hand.x > (was === 'lift' ? 64 : 76) && deg > (was === 'lift' ? 34 : 42);
    const brow = 6 + 40 * ease((hand.x + 50) / 50) - 24 * ease((hand.x - 15) / 45); // 이보다 손이 높으면 팔꿈치를 접어요
    const bent = swipe || cup && !high && hand.y < brow + (was === 'fold' ? 4 : -4);

    // 접은 팔은 손목을 더 세워요. 갑자기 꺾이지 않게 조금씩 따라가요
    const want = bent ? (swipe ? 42 : 24) * Math.PI / 180 * ease((hand.x + 20) / 70) * ease((brow - hand.y) / 50) : 0;
    arm.moving = false;
    tilt += slowly(arm, 'tilt', want, was ? dt / 45 : Infinity);

    const aim = pt(-Math.cos(tilt), -Math.sin(tilt)), kind = high ? 'lift' : bent ? 'fold' : 'reach';
    const soft = (name, v) => slowly(arm, name, v, was === 'reach' ? dt / 60 : Infinity);
    const o = SHAPES[kind](hand, aim, { cup, lid: to.how === 'lidK', leftArm: arm.flip < 0, soft });
    return { ...o, hand, aim, how: to.how, at: p => pt(S.x + arm.flip * p.x, S.y + p.y) };
  }

  // 앞 모양을 지금 손 자리까지 끌고 와요. 어깨 쪽은 그대로 두고, 손 쪽으로 갈수록 많이 옮겨요
  function follow(o, { hand, at }) {
    const step = sub(hand, o.hand), pull = (line, all) => line.map((p, i) => add(p, step, all ? 1 : i / (line.length - 1)));
    const u = o.upper, near = o.kind === 'fold'; // 접은 팔은 소매가 통째로 손을 따라가고, 위팔만 어깨에 붙어 있어요
    return {
      ...o, hand, at, O: pull(o.O, near), I: pull(o.I, near), near: pull(o.near, true), far: pull(o.far, true),
      upper: u && { ...u, above: pull(u.above), below: pull(u.below) },
    };
  }

  // 손은 조금 움직였는데 소매가 훌쩍 달라졌는지
  function jumped(a, b) {
    if (a.kind !== b.kind) return true;
    const limit = 16 + 4 * len(sub(a.hand, b.hand));
    return [0, 7, 14, 21, N].some(k => len(sub(a.O[k], b.O[k])) > limit || len(sub(a.I[k], b.I[k])) > limit);
  }

  /* ---------- 몸의 무늬와 매듭 ---------- */
  let body = { first: null, flowers: [], knots: [] };
  const KNOT = [[15, -3.5], [12, 3.5], [7, 4.4], [4, 7.2], [4, -7.2], [10, -7]].flatMap(([x, y]) => [[x, y], [-x, y]]);
  function readBody() {
    const robe = $('#robe');
    if (robe.firstChild === body.first) return false;
    body = {
      first: robe.firstChild, knots: [...robe.querySelectorAll('.mk')],
      flowers: [...robe.querySelectorAll('.mf')].map(node => ({ node, x: +node.dataset.x, y: +node.dataset.y, on: true })),
    };
    return true;
  }
  // 소매 선에 걸쳐 반만 보이는 것은 감춰요. 보이는 무늬의 자리를 돌려줘요
  function tidyBody(poses, shift) {
    const covers = poses.map(o => {
      const line = o.I.map(o.at);
      return { fold: o.kind === 'fold', line, shape: [...o.O.map(o.at), ...line.slice().reverse()], root: [o.O[0], ZERO, o.I[0]].map(o.at) };
    });
    const seen = [];
    for (const f of body.flowers) {
      const p = pt(f.x + shift, f.y);
      const on = !covers.some(c => c.fold ? inside(p, c.shape) : nearLine(p, c.root, 8) || (inside(p, c.shape) && nearLine(p, c.line, 8)));
      if (on !== f.on) show(f.node, f.on = on);
      if (on) seen.push(p);
    }
    for (const k of body.knots) { // 자리는 남겨야 띠의 먹선이 잘리지 않아서, 투명하게만 해요
      const hidden = covers.some(c => KNOT.every(([x, y]) => {
        const p = pt(600 + shift + x, 439 + y);
        return inside(p, c.shape) || c.shape.some((q, i) => toLine(p, c.shape[(i || c.shape.length) - 1], q) < 6.5);
      }));
      k.style.opacity = hidden ? 0 : '';
    }
    return seen;
  }

  /* ---------- 장면마다 ---------- */
  let wearing = null, before = '', then = 0;
  game.drawSleeves = () => {
    const { robe, catX, left: L, right: R } = game.arms, wide = !!robe.wide, now = performance.now(), fresh = readBody();
    if (robe !== wearing) { // 다도복을 갈아입었을 때
      wearing = robe;
      before = '';
      for (const arm of arms) {
        lower(arm);
        for (const n of arm.tube) show(n, !wide);
        show(arm.own, wide);
      }
    }
    if (!wide) return;

    const to = [L, R], key = to.map(t => t ? `${n1(t.x)} ${n1(t.y)} ${t.a.toFixed(3)} ${t.how}` : '-').join('|') + catX.toFixed(1);
    if (key === before && !fresh && !arms.some(a => a.pose && (a.from || a.moving))) return;
    const dt = Math.min(100, now - then);
    before = key;
    then = now;

    const poses = arms.map((arm, i) => {
      if (!to[i]) { lower(arm); return null; }
      const was = arm.pose, o = pose(arm, to[i], catX, dt);
      if (!was || was.how !== o.how) arm.from = null;
      else if (jumped(was, o)) arm.from = { t: now, o: was };
      return arm.pose = o;
    });
    const flowers = tidyBody(poses.filter(Boolean), catX - 600);

    arms.forEach((arm, i) => {
      const o = poses[i];
      if (!o) return;
      // 뚜껑이나 잔을 잡을 때: 소매는 그릇 뒤, 손목과 앞발은 그릇 앞
      const home = o.how === 'cup' || o.how === 'lidK' || o.how === 'lidV' ? $('#armBack') : arm.own;
      if (arm.cloth.parentNode !== home) home === arm.own ? home.prepend(arm.cloth) : home.append(arm.cloth);
      const h = o.at(o.hand), a = Math.atan2(o.aim.y, arm.flip * o.aim.x);
      arm.paw.setAttribute('transform', `translate(${xy(h)}) rotate(${n1(a * 180 / Math.PI)}) scale(1.15)`);

      // 모양이 바뀌면 두 모양을 잠깐 겹쳐 그려요. 새 모양이 밑에서 먼저 떠오르고, 앞 모양은 위에서 손을 따라오며 옅어져요
      const p = arm.from ? (now - arm.from.t) / FADE : 1;
      paint(arm.now, o, robe, arm.flip, flowers, ease(p * 2));
      if (p < 1) paint(arm.past, follow(arm.from.o, o), robe, arm.flip, flowers, 1 - ease((p - .25) / .75));
      else if (arm.from) { wipe(arm.past); arm.from = null; }
    });
  };
})();
