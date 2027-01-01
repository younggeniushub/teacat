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
      reach 뻗거나 몸 앞으로 건너는 팔 · lift 잔을 받쳐 든 팔 · raise 어깨보다 높이 든 팔 · fold 팔꿈치에서 접은 팔
   3. 천, 그늘, 먹선, 무늬, 소매 속, 아래팔, 앞발을 그려요.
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
  const SLIDE = 84;      // 손이 어깨보다 이만큼 높아지면 소매가 팔꿈치 쪽으로 흘러내리기 시작해요
  const SHADE = 30;      // 천 아래쪽 그늘의 폭
  const N = 28;          // 소매 선을 나누는 마디 수
  const FADE = 130;      // 모양이 바뀔 때 겹쳐서 넘어가는 시간 (1000분의 1초)
  const SPRING = 35;     // 튄 꽃이 제자리로 풀리는 빠르기 (1000분의 1초). 이 시간의 다섯 배쯤 지나면 다 풀려요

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
  // 선을 처음부터 t만큼(0~1) 간 자리. 마디 수가 아니라 길이로 재요
  const ruler = line => {
    const far = [0];
    for (let k = 1; k < line.length; k++) far.push(far[k - 1] + len(sub(line[k], line[k - 1])));
    const whole = far[far.length - 1];
    return { whole, at: t => {
      const d = clamp(t) * whole;
      let j = 1;
      while (j < far.length - 1 && far[j] < d) j++;
      return mix(line[j - 1], line[j], (d - far[j - 1]) / (far[j] - far[j - 1] || 1));
    } };
  };
  // 곡선을 같은 길이로 나눈 점들
  const even = curve => { const r = ruler(walk(curve, 64)); return range(N + 1, k => r.at(k / N)); };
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
  // 점이 몸 옆선에서 얼마나 안쪽에 있는지 (밖이면 음수), 안쪽은 어느 쪽인지
  const depth = p => {
    const t = range(51, k => k / 50).reduce((a, b) => len(sub(p, side(b))) < len(sub(p, side(a))) ? b : a);
    const into = left(sideDir(t)), v = sub(p, side(t));
    return { into, deep: v.x * into.x + v.y * into.y };
  };
  // 점이 몸 옆선에서 d보다 가깝거나 밖에 있으면, 옆선에서 d만큼 안쪽으로 옮겨요
  const within = (p, d) => { const { into, deep } = depth(p); return add(p, into, Math.max(0, d - deep)); };
  // 점이 몸 안에 있으면 몸 옆선 위로 옮겨요
  const outside = p => { const { into, deep } = depth(p); return add(p, into, -Math.max(0, deep)); };

  /* ---------- 소매 모양 넷 ----------
     받는 것: hand 손 자리, aim 앞발이 보는 방향
     돌려주는 것
     O, I        소매의 두 선 (어깨 쪽에서 입구 쪽으로). O는 천이 가장 처진 끝에서, I는 입구의 위 끝에서 끝나요
     near, far   입구의 가까운 테두리와 먼 테두리 (위 끝에서 처진 끝으로 갔다가 돌아와요)
     over        팔에 덮여 보이지 않아야 할 몸 옆선
     root        어깨에서 뻗어 나오는 방향. 접은 팔에는 없어요
     tucked      머리 위로 든 팔이라 안쪽 선이 몸 옆선에서 갈라져 나오는지
     lead        소매 윗선이 몸 옆선에서 갈라져 나오는 자리 (옆선의 0~1). 몸 안에서 시작하는 팔에는 없어요
     upper       접은 팔의 위팔
     limb, cut   높이 든 팔에서 소매 밖으로 나온 아래팔의 가운데 선과, 소매 입구가 팔의 어디쯤인지 (0~1) */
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
      i0 = within(add(top, pt(Math.cos(turn), Math.sin(turn)), len(v) + (46 - len(v)) * crook), 6);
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
      kind: 'reach', O: walk(outer, N), I: walk(inner, N), root, out, tucked: tuck > .5, lead: out > 0 && front < .05 ? from : null,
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
      kind: 'lift', root, out: 1, lead: from,
      O: walk(through([PIT, below, tip], root, unit(add(along, hang, .5))), N),
      I: walk(through([i0, above, top], sideDir(from), unit(mix(along, toTop, .85 * low))), N),
      ...mouth(top, tip, hang, along, 9, 17),
      over: sideLine(from + .02, .64, 12, 1.4),
    };
  }

  /* 어깨보다 높이 든 팔: 소매가 팔꿈치 쪽으로 흘러내리고, 벌어진 입구에서 둥근 아래팔이 나와요 */
  function raise(hand, aim) {
    const root = add(hand, aim, -PAW), far = len(root), away = unit(root), inward = ease(-away.x / .55); // inward: 얼굴 쪽으로 든 만큼

    // 팔 가운데 선. 팔꿈치가 바깥으로 둥글게 굽고, 멀리 뻗을수록 펴져요
    const half = Math.min(far / 2, 88), bow = (Math.sqrt(98 * 98 - half * half) + 12 * clamp((far - 180) / 150)) * (1 - .4 * inward);
    const elbow = add(mix(ZERO, root, .5), left(away), bow);
    const arm = ruler(walk(through([ZERO, elbow, root], unit(add(unit(elbow), pt(.3, 0))), aim), 48));

    // 소매 입구. 손이 높아질수록 손목에서 팔꿈치 쪽으로 내려와요
    const slip = ease((-SLIDE - hand.y) / 50), low = clamp(.52 * arm.whole, 98, 172), open = arm.whole - WRIST + (low + WRIST - arm.whole) * slip;
    const cut = open / arm.whole, m = arm.at(cut);
    const u = unit(add(unit(sub(arm.at(cut + .03), arm.at(cut - .03))), unit(m), 1.1)); // 입구에서 팔이 향하는 쪽
    const hang = unit(add(left(u), pt(0, 1), .42)), along = unit(add(u, pt(0, -1), .2));
    const top = add(m, hang, -20), ear = add(top, hang, 5), tip = add(m, hang, 68 + 16 * clamp((140 - open) / 42)); // ear: 둥글게 돌아간 윗귀

    // 윗선은 어깨에서, 아랫선은 겨드랑이에서 한 번에 이어져요. 아랫선은 위로 향할수록 팽팽하고, 옆으로 누우면 살짝 늘어져요
    const from = .2 - .08 * inward, i0 = sideOut(from, 1.9), pit = .64 - .05 * ease((-u.y - .1) / .7), o0 = sideOut(pit, 1.9);
    const rise = sub(ZERO, sideDir(pit)), way = unit(sub(tip, o0)), steep = ease((.25 - way.y) / .8);
    const above = add(mix(i0, top, .52), left(unit(sub(top, i0))), 4);
    const run = unit(add(unit(sub(top, above)), along, .3)), bend = add(top, run, -7); // 윗선은 윗귀 바로 앞까지 곧게 와서 살짝 돌아가요
    const edge = ruler(walk(through([i0, above, bend], sideDir(from), run), 64));
    const turn = add(add(o0, rise, 15 * steep), way, 17), below = add(mix(turn, tip, .52), left(way), 4 - 8 * steep);

    const rim = mouth(ear, tip, hang, along, 8, 24);
    rim.far[0] = add(rim.far[0], along, -4); // 먼 테두리의 끝이 입구 모서리 밖으로 비치지 않게 해요

    return {
      kind: 'raise', root: sideDir(from), out: 1, lead: from, cut, ...rim,
      I: [...range(N - 1, k => edge.at(k / (N - 2))), quad(bend, top, ear, .5), ear],
      O: even(through([o0, turn, below, tip], unit(mix(way, rise, steep)), unit(add(way, hang, .25)))),
      over: sideLine(from + .02, pit, 12, 1.4),
      limb: range(25, k => arm.at(1 - (1 - cut + 40 / arm.whole) * (1 - k / 24))),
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
      const c = mix(bodyAt(elbow.y + 20), add(mid, pt(0, 23)), shown), up = unit(sub(c, PIT));
      upper = {
        above: walk(through([a, b], dir, mix(dir, sub(b, a), .02)), 14).map(outside),
        below: walk(through([PIT, c], mix(pt(.9, .42), up, ease((.6 - up.x) / .5)), up), 14).map(outside), // 팔꿈치가 겨드랑이 바로 위에 있으면 곧장 올라가요
        back: sideLine(.64, from, 11, 2.4),
        shown,
      };
    }
    return {
      kind: 'fold', O, I, out: 1, upper, ...mouth(top, tip, hang, along, 9, 17),
      over: upper ? sideLine(from + .03, .64, 12, 1.4) : [],
    };
  }

  /* ---------- 무늬 ----------
     꽃은 천에 박혀 있어요. 쉬는 소매의 꽃마다 천 위의 자리 (u, v)를 적어 두고, 팔을 들어도 같은 자리에 그려요.
     그래서 팔이 움직이는 동안 꽃이 생기거나 사라지지 않고 천과 함께 움직여요.
     u는 어깨 0에서 소매 끝 1까지, v는 안쪽 선 I 0에서 바깥 선 O 1까지예요.
     u를 잴 때 넓은 곳은 길게, 좁은 곳은 짧게 쳐요. 그래야 천이 좁아진 곳에 꽃이 몰리지 않아요 */
  const EDGE = 7.4;  // 꽃 가운데에서 먹선까지 두는 틈
  const RIM = 15;    // 꽃 가운데에서 소매 입구까지 두는 틈
  const ELBOW = .4;  // 접은 팔에서 위팔의 꽃과 앞쪽 소매의 꽃이 나뉘는 자리
  const CUTS = 24;   // u를 잴 때 소매를 나누는 조각 수

  // 두 선 사이에 펼친 천. t는 두 선을 길이로 잰 자리예요 (0~1)
  const sheet = (I, O) => {
    const i = ruler(I), o = ruler(O), spot = (t, v) => mix(i.at(t), o.at(t), v), across = t => sub(o.at(t), i.at(t));
    const mark = [0]; // 조각마다 u가 얼마나 늘었는지. 폭에 조금 더해 둬야 팔이 움직일 때 꽃이 천 위에서 미끄러지지 않아요
    for (let k = 0; k < CUTS; k++) mark.push(mark[k] + len(across((k + .5) / CUTS)) + 15);
    const all = mark[CUTS], shape = [...O, ...I.slice().reverse()];
    const turn = Math.sign(shape.reduce((s, p, k) => s + cross(p, shape[(k + 1) % shape.length]), 0)) || 1;
    return {
      lines: [[I, -turn], [O, turn]], shape, spot, across, // 선마다 천이 어느 쪽에 있는지(+1·-1)도 적어 둬요
      along: (t, v) => sub(spot(Math.min(1, t + .06), v), spot(Math.max(0, t - .06), v)), // 어깨에서 소매 끝으로 가는 쪽
      long: v => i.whole + (o.whole - i.whole) * v,
      area: (all / CUTS - 15) * (i.whole + o.whole) / 2,
      toT: u => {
        let k = 1;
        while (k < CUTS && mark[k] < u * all) k++;
        return (k - 1 + clamp((u * all - mark[k - 1]) / (mark[k] - mark[k - 1]))) / CUTS;
      },
      toU: t => { const k = Math.min(CUTS - 1, Math.floor(t * CUTS)); return (mark[k] + (mark[k + 1] - mark[k]) * (t * CUTS - k)) / all; },
    };
  };

  // 쉬는 소매의 두 선 (index.html의 소매 그림과 같은 모양)
  const REST = sheet(
    walk([[pt(-10, -22), pt(-34, 24), pt(-52, 70), pt(-56, 114)]], N),
    [...walk([[pt(22.3, -16.2), pt(45.1, 11.7), pt(68, 52), pt(72, 96)]], N), pt(72.5, 115)],
  );

  // 점 p가 천의 어디쯤인지. 천 밖에 있으면 가까운 끝으로 쳐요
  const find = (cloth, p) => {
    const past = t => cross(cloth.across(t), sub(p, cloth.spot(t, 0))) * cross(cloth.across(t), cloth.along(t, .5)) > 0;
    let a = 0, b = 1;
    for (let k = 0; k < 20; k++) { const m = (a + b) / 2; if (past(m)) a = m; else b = m; }
    const t = (a + b) / 2;
    return { t, v: len(sub(p, cloth.spot(t, 0))) / len(cloth.across(t)) };
  };
  // 쉬는 소매에 그려진 꽃 [종류, x, y, 크기, 돌린 각도]를 천 위의 자리로 바꿔요
  const pin = ([kind, x, y, size, turn]) => {
    const { t, v } = find(REST, pt(520 - x, y - 360)), d = REST.along(t, v);
    return { kind, u: REST.toU(t), v, size, turn: -turn * Math.PI / 180 - Math.atan2(d.y, d.x) };
  };

  // 점 p가 선에서 얼마나, 어느 쪽으로 떨어져 있는지.
  // end는 선이 시작하는 끝에서 가장 가까운지, past는 선을 넘어 천(inner 쪽)의 반대편에 있는지예요
  const away = (p, [line, inner]) => {
    let best = null;
    for (let k = 1; k < line.length; k++) {
      const q = nearest(p, line[k - 1], line[k]), off = sub(p, q), far = len(off);
      if (!best || far < best.far) best = { far, off, k, end: k === 1 && len(sub(q, line[0])) < .01 };
    }
    best.past = cross(sub(line[best.k], line[best.k - 1]), best.off) * inner < 0;
    return best;
  };

  // 꽃 하나를 천의 (u, v) 자리에 놓아요. 먹선에 걸칠 것 같으면 안으로 밀고, 천이 좁게 접힌 곳에서는 그 틈에 들어갈 만큼 작게 그려요.
  // crowd: 이 천에 놓는 꽃이 모두 몇인지를 쉬는 소매에 견준 값 (1이면 전부)
  const lay = ({ kind, v, size, turn }, u, cloth, crowd = 1, end = RIM) => {
    const t = Math.min(cloth.toT(u), 1 - end / cloth.long(v)), p = cloth.spot(t, v), d = cloth.along(t, v);
    let at = p, sides = cloth.lines.map(line => away(p, line));
    const near = sides[0].far < sides[1].far ? sides[0] : sides[1];
    // 먹선을 넘어가 있으면 먼저 선 안쪽으로 들여요. 어깨 쪽은 먹선 없이 몸에 이어지니, 선에서 떨어져 가슴 위에 있는 꽃은 그대로 둬요
    if (near.past && !near.end && !inside(p, cloth.shape) && (near.far < 2 * EDGE || p.y > PIT.y - EDGE || depth(p).deep < EDGE)) {
      at = add(p, unit(near.off), -near.far - .5);
      sides = cloth.lines.map(line => away(at, line));
    }
    // 두 선에서 EDGE만큼 떨어뜨려요. 그럴 틈이 없으면 한가운데에 둬요
    const room = sides.reduce((s, e) => s + (e.end ? Math.max(EDGE, e.far) : e.far) / 2, 0);
    for (const e of sides) at = add(at, unit(e.off), Math.max(0, Math.min(EDGE, room) - e.far));
    return {
      kind, push: sub(at, p), at, turn: turn + Math.atan2(d.y, d.x),
      size: size * clamp(1.1 * Math.sqrt(cloth.area / REST.area / crowd), .66, 1) * clamp((room - 2) / (EDGE - 2)),
    };
  };
  // 꽃을 a에서 b 쪽으로 t만큼 옮겨요. 돌아간 각도는 가까운 쪽으로 돌려요
  const twist = (a, b) => Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn));
  const slide = (a, b, t) => ({ ...a, at: mix(a.at, b.at, t), push: mix(a.push, b.push, t), size: a.size + (b.size - a.size) * t, turn: a.turn + twist(a, b) * t });

  // 높이 든 팔에서는 소매가 짧게 모여서 꽃이 한 줄로 몰려요. 그래서 꽃마다 그때 있을 자리(high)를 따로 정해 둬요.
  // 팔을 막 들어 올릴 때 보이던 순서대로 고르게 편 다음, 너무 가까운 꽃끼리 서로 밀어내요
  const WIDE = 92, LONG = 124, APART = 22; // 높이 든 소매의 폭과 길이, 꽃 사이의 거리
  const spread = (marks, cup) => {
    const hand = pt(110, -SLIDE), aim = pt(-.954, -.3), a = cup ? lift(hand, aim) : reach(hand, aim, { leftArm: true }), b = raise(hand, aim);
    const was = sheet(a.I, a.O), cloth = sheet(b.I, b.O), seen = marks.map(m => find(cloth, lay(m, m.u, was).at));
    const order = key => { // 몇 번째인지를 0~1로
      const all = seen.map(p => p[key]).sort((x, y) => x - y);
      return p => (all.indexOf(p[key]) + .5) / all.length;
    };
    const far = order('t'), down = order('v');
    let spots = seen.map(p => pt(far(p) * LONG, down(p) * WIDE));
    for (let n = 0; n < 120; n++) spots = spots.map((p, i) => {
      const q = spots.reduce((s, o, j) => {
        const d = sub(p, o), l = len(d);
        return j === i || l > APART ? s : add(s, l ? unit(d) : pt(1, 0), (APART - l) / 4);
      }, p);
      const gap = 2 + i % 3 * 5; // 가장자리에 나란히 서지 않게 꽃마다 조금씩 달리 떨어뜨려요
      return pt(clamp(q.x, 6 + gap, LONG - RIM - gap), clamp(q.y, EDGE + gap, WIDE - EDGE - gap));
    });
    return marks.map((m, i) => ({ ...m, high: { u: spots[i].x / LONG, v: spots[i].y / WIDE } }));
  };

  // 꽃마다 지금 소매의 어디에 있는지. 접은 팔은 어깨 쪽 꽃이 위팔에, 나머지가 앞쪽 소매에 있어요.
  // 팔꿈치가 몸에 붙어 있으면 위팔의 꽃은 쉬는 소매와 같은 자리에 있고, 팔꿈치가 나갈수록 위팔을 따라가요
  const settle = (o, marks) => {
    const front = sheet(o.I, o.O), upper = o.upper && sheet(o.upper.above, o.upper.below);
    return marks.map(m => {
      if (o.limb) return lay({ ...m, v: m.high.v }, m.high.u, front);
      if (o.kind !== 'fold') return lay(m, m.u, front);
      if (m.u >= ELBOW) return lay(m, (m.u - ELBOW) / (1 - ELBOW), front, 1 - ELBOW);
      const still = lay(m, m.u, REST);
      return upper ? slide(still, lay(m, m.u / ELBOW, upper, ELBOW, 0), o.upper.shown) : still;
    });
  };

  /* ---------- 그리기 ---------- */
  const NS = 'http://www.w3.org/2000/svg', $ = s => document.querySelector(s);
  const INK = 'fill="none" stroke="var(--ink)" stroke-linecap="round" stroke-linejoin="round"';
  const n1 = v => v.toFixed(1), xy = p => `${n1(p.x)} ${n1(p.y)}`;
  // 점들을 둥글게 잇는 길
  const smooth = L => `M${xy(L[0])}` + L.slice(1).map((q, i) => {
    const a = L[Math.max(0, i - 1)], b = L[i], d = L[Math.min(L.length - 1, i + 2)];
    return ` C${xy(add(b, sub(q, a), 1 / 6))} ${xy(add(q, sub(d, b), -1 / 6))} ${xy(q)}`;
  }).join('');

  // 그늘: 빛이 위에서 오니, 천 가장자리가 아래를 볼수록 안쪽으로 넓게 어두워져요
  const shade = ({ O, I, limb }, deep) => (limb ? [[O, I]] : [[O, I], [I, O]]).map(([edge, other]) => {
    const inner = edge.map((p, k) => {
      const w = sub(other[k], p), d = left(unit(sub(edge[Math.min(N, k + 1)], edge[Math.max(0, k - 1)])));
      const down = d.x * w.x + d.y * w.y > 0 ? -d.y : d.y; // 천 바깥쪽이 얼마나 아래를 보는지
      const fade = ease(k / N / .55) * (edge === I ? ease(len(sub(p, I[N])) / 90) : 1); // 어깨 쪽으로, 안쪽 선은 손목 쪽으로도 서서히 사라져요
      return add(p, unit(w), Math.min(deep * ease((down + .25) / 1.1), len(w) / 2) * fade);
    });
    return [...edge, ...inner.reverse()];
  });

  // 소매 입구의 가까운 테두리. open은 천에서 입구 쪽, beside(p)는 p 옆의 테두리 자리, past(p)는 p가 테두리 밖으로 나간 거리(안쪽이면 음수)
  const brim = ({ near, O }) => {
    const dot = (p, q) => p.x * q.x + p.y * q.y, line = range(33, k => cubic(...near, k / 32)), along = unit(sub(near[3], near[0]));
    const open = mix(ZERO, left(along), dot(left(along), sub(O[0], near[0])) > 0 ? -1 : 1);
    const beside = p => line.reduce((a, b) => Math.abs(dot(sub(b, p), along)) < Math.abs(dot(sub(a, p), along)) ? b : a);
    return { open, beside, past: p => dot(sub(p, beside(p)), open) };
  };

  // 아래팔: 흘러내린 소매에서 나와 앞발까지 이어지는 둥근 팔
  function limbArt(o) {
    const { limb, aim, at } = o, { open, beside, past } = brim(o);
    const out = p => past(p) < -3 ? add(beside(p), open, -3) : p; // 소매 속에 있는 부분은 테두리 바로 안쪽에 모아야 소매 밖으로 비치지 않아요
    const n = limb.length - 1, line = L => L.map(p => xy(at(p))).join(' L'), rims = [[], []], dark = [[], []];
    limb.forEach((p, k) => {
      const x = left(k === n ? aim : unit(sub(limb[k + 1], limb[Math.max(0, k - 1)]))), half = 18 - 4.4 * ease(k / n / .8);
      const down = x.x * .6 + x.y * .8; // 팔 바깥쪽과 아래쪽에 그늘이 져요
      [1, -1].forEach((s, i) => {
        rims[i].push(out(add(p, x, s * half)));
        dark[i].push(out(add(p, x, s * half * (1 - .8 * ease(s * down / .5)))));
      });
    });
    const [a, b] = rims;
    return `<path d="M${line([...a, add(a[n], aim, 2), add(b[n], aim, 2), ...b.slice().reverse()])} Z" fill="var(--muzzle)"/>` +
      rims.map((rim, i) => `<path d="M${line([...rim, ...dark[i].reverse()])} Z" fill="var(--ink)" opacity=".1"/>`).join('') +
      `<g filter="url(#dry)"><path d="${smooth(a.map(at))} ${smooth(b.map(at))}" ${INK} stroke-width="3.7"/></g>`;
  }

  // 소매 한 장. o.at은 어깨 기준 자리를 화면 자리로 바꿔 줘요. flowers는 꽃마다 지금 있는 자리예요
  function sleeveArt(o, robe, { flip, marks, flowers }) {
    const { at } = o, f = p => xy(at(p)), { O, I, near, far, upper } = o, cloth = robe.robe2;
    const curve = (c, move = true) => `${move ? 'M' + f(c[0]) : ''} C${f(c[1])} ${f(c[2])} ${f(c[3])}`;
    const e = N - 2, last = o.limb ? N - 7 : e, top = near[0], lip = near[3], tip = O[N], tipIn = mix(tip, top, o.limb ? .2 : .13);

    // 천: 두 선 사이를 마디마다 채우고, 소매 끝은 둥글게 닫아요. 어깨 쪽은 몸과 같은 색이라 넉넉히 겹쳐요
    let fill = '';
    if (!upper && o.root) {
      const into = unit(sub(I[1], I[0]));
      fill = `M${f(add(O[0], o.root, o.out < 0 ? 0 : -7))} L${f(O[0])} L${f(I[0])} L${f(o.tucked ? I[0] : within(add(I[0], into, -7), 2.5))} L${f(ZERO)} Z `;
    }
    for (let k = 0; k < last; k++) {
      const q = [O[k], O[k + 1], I[k + 1], I[k]];
      if (q.reduce((s, a, i) => s + cross(a, q[(i + 1) % 4]), 0) < 0) q.reverse();
      fill += `M${q.map(f).join(' L')} Z `;
    }
    // 높이 든 팔은 입구가 안으로 휘어 있어서, 마지막 조각을 길게 잡아 입구 선을 따라 잘라요
    const [back, ahead] = o.limb ? [O.slice(last, e).reverse(), I.slice(last, N)] : [[], [I[e]]];
    fill += `M${f(O[last])} L${ahead.map(f).join(' L')} L${f(top)} ${curve(near, false)} L${f(tipIn)} Q${f(tip)} ${f(O[e])}${back.map(p => ' L' + f(p)).join('')} Z`;

    const rimLine = o.limb && brim(o); // 높이 든 팔: 그늘이 입구 선 밖으로 나가지 않게 당겨 놓아요
    const trim = p => rimLine ? add(p, rimLine.open, -Math.max(0, rimLine.past(p))) : p;

    // 먹선: 천 가장자리에서 조금 바깥에 그어요
    const onI = o.kind === 'lift' || o.kind === 'raise'; // 윗선이 I인 팔
    const face = onI
      ? I.reduce((s, p, k) => k ? s + cross(sub(p, O[k]), sub(p, I[k - 1])) : 0, 0)
      : cross(sub(I[N], O[N]), sub(I[N], I[N - 1]));
    const s = face > 0 ? 1 : -1;
    // 몸 옆선에서 갈라지는 선은 옆선과 조금 겹쳐 그어야 틈이 안 보여요
    const lead = o.lead == null ? [] : [side(Math.max(.01, o.lead - .07)), side(Math.max(.02, o.lead - .035))].map(at);
    const innerLine = smooth([...(onI ? lead : []), ...[...(o.tucked ? [add(I[0], sub(I[0], I[1]), 6 / (len(sub(I[1], I[0])) || 1))] : []), ...I].map((p, k, L) => {
      const d = unit(sub(L[Math.min(L.length - 1, k + 1)], L[Math.max(0, k - 1)]));
      return at(add(p, pt(d.y * s, -d.x * s), 2 * (o.limb ? Math.min(1, (L.length - 1 - k) / 3) : 1))); // 둥근 윗귀에서는 입구 선과 만나게 모아요
    })]);
    const rim = [...O.slice(0, e + 1), ...range(6, k => quad(O[e], tip, tipIn, (k + 1) / 6))];
    const outerLine = smooth([...(onI ? [] : lead), ...rim.map((p, k) => {
      const d = unit(sub(rim[Math.min(rim.length - 1, k + 1)], rim[Math.max(0, k - 1)]));
      return at(add(p, pt(-d.y * s, d.x * s), 2 * Math.min(1, (rim.length - 1 - k) / 3, o.out < 0 ? k / 2 : 1)));
    })]) + ` L${f(lip)}`;
    const hole = curve(near) + curve(far, false);

    // 무늬. 위팔의 꽃은 앞쪽 소매에 가려지게 먼저 그려요
    const onUpper = i => o.kind === 'fold' && marks[i].u < ELBOW;
    const bloom = pick => robe.wide.blooms(flowers.filter((f, i) => f.size > .05 && pick(i)).map(({ kind, at: p, size, turn }) => {
      const q = at(p);
      return [kind, q.x, q.y, size, flip * turn * 180 / Math.PI];
    }));

    const CLOTH = `fill="${cloth}" stroke="${cloth}" stroke-width="2.4" stroke-linejoin="round"`;
    return (o.over.length ? `<path d="M${o.over.map(f).join(' L')}" fill="none" stroke="${cloth}" stroke-width="6.6"/>` : '') +
      (upper ? `<path d="M${[...upper.above, ...upper.below.slice().reverse(), ...upper.back].map(f).join(' L')} Z" ${CLOTH}/>` +
        `<g filter="url(#dry)"><path d="${smooth(upper.above.map(at))}" ${INK} stroke-width="4.2"/><path d="${smooth(upper.below.map(at))}" ${INK} stroke-width="4.2"/></g>` : '') + bloom(onUpper) +
      (o.limb ? `<path d="${hole}" fill="${robe.wide.inside}"/><g filter="url(#dry)"><path d="${curve(far)}" ${INK} stroke-width="3.8"/></g>` + limbArt(o) : '') +
      `<path d="${fill}" ${CLOTH}/>` +
      [SHADE, SHADE * .55].flatMap(deep => shade(o, deep)).map(L => `<path d="M${L.map(trim).map(f).join(' L')} Z" fill="var(--ink)" opacity=".08"/>`).join('') +
      `<g filter="url(#dry)"><path d="${outerLine}" ${INK} stroke-width="4.2"/><path d="${innerLine}" ${INK} stroke-width="4"/></g>` +
      bloom(i => !onUpper(i)) +
      (o.limb ? '' : `<path d="${hole}" fill="${robe.wide.inside}"/>`) + `<g filter="url(#dry)"><path d="${o.limb ? curve(near) : hole}" ${INK} stroke-width="3.8"/></g>`;
  }

  // 손목: 소매 입구의 가까운 테두리에서 앞발 뿌리까지. 높이 든 팔은 아래팔이 통째로 보이니 따로 그리지 않아요
  function wristArt(o) {
    if (o.limb) return '';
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
  function paint(layer, o, robe, arm, seen) { // seen: 얼마나 또렷한지 (1이면 다 보여요)
    layer.sleeve.innerHTML = sleeveArt(o, robe, arm);
    layer.wrist.innerHTML = wristArt(o);
    layer.sleeve.style.opacity = layer.wrist.style.opacity = seen < 1 ? seen.toFixed(2) : '';
  }
  function lower(arm) { // 팔을 내리면 그리던 것을 비우고 처음 자리로 돌려놓아요
    if (!arm.pose) return;
    arm.pose = arm.from = arm.spots = null;
    arm.slow = {};
    wipe(arm.now);
    wipe(arm.past);
    arm.own.prepend(arm.cloth);
  }

  const SHAPES = { reach, lift, raise, fold };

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

    // 손이 어깨 위로 올라가면 소매가 흘러내려요. 잔을 입가로 가져갈 때는 더 높아져야 하고, 얼굴 앞을 가로지른 팔은 그대로예요
    const late = was === 'raise' ? 12 : 0, line = late - SLIDE - (cup && hand.x < 40 ? 40 : 0);
    const up = !swipe && hand.y < line && hand.x > hand.y * (1.1 + late / 150);

    const aim = pt(-Math.cos(tilt), -Math.sin(tilt)), kind = up ? 'raise' : high ? 'lift' : bent ? 'fold' : 'reach';
    const soft = (name, v) => slowly(arm, name, v, was === 'reach' ? dt / 60 : Infinity);
    const o = SHAPES[kind](hand, aim, { cup, lid: to.how === 'lidK', leftArm: arm.flip < 0, soft });
    return { ...o, hand, aim, how: to.how, at: p => pt(S.x + arm.flip * p.x, S.y + p.y) };
  }

  // 앞 모양을 지금 손 자리까지 끌고 와요. 어깨 쪽은 그대로 두고, 손 쪽으로 갈수록 많이 옮겨요
  function follow(o, { hand, at }) {
    const step = sub(hand, o.hand), pull = (line, from, to) => line.map((p, i) => add(p, step, from + (to - from) * i / (line.length - 1)));
    const u = o.upper, near = o.kind === 'fold' ? 1 : 0; // 접은 팔은 소매가 통째로 손을 따라가고, 위팔만 어깨에 붙어 있어요
    const end = o.limb ? o.cut : 1; // 높이 든 팔은 소매 입구가 팔꿈치 쪽에 있어서 손보다 덜 움직여요
    return {
      ...o, hand, at, O: pull(o.O, near, end), I: pull(o.I, near, end), near: pull(o.near, end, end), far: pull(o.far, end, end),
      limb: o.limb && pull(o.limb, end, 1), upper: u && { ...u, above: pull(u.above, 0, 1), below: pull(u.below, 0, 1) },
    };
  }

  // 꽃을 새 자리(spots)에 놓아요. 소매 모양이 바뀌거나(swap) 먹선을 피하는 쪽이 뒤집혀 꽃이 튈 것 같으면,
  // 튄 만큼만 용수철처럼 부드럽게 풀어요. 천이 움직인 만큼은 바로 따라가야 꽃이 뒤처지지 않아요
  function plant(arm, spots, swap, dt) {
    const was = arm.spots, k = 1 / SPRING, fade = Math.exp(-k * dt);
    const gap = (a, b) => [a.at.x - b.at.x, a.at.y - b.at.y, a.size - b.size, twist(b, a)];
    arm.flowers = spots.map((s, i) => {
      if (!was) return s;
      const old = was[i], hop = sub(old.push, s.push), moved = len(sub(sub(s.at, s.push), sub(old.at, old.push)));
      let { x, v } = arm.slip[i] || { x: [0, 0, 0, 0], v: [0, 0, 0, 0] }; // 제자리에서 밀린 만큼과 그 빠르기 (x, y, 크기, 돌린 각도)
      if (swap) { x = gap(arm.flowers[i], s); v = [0, 0, 0, 0]; }
      else {
        if (len(hop) > 3 + moved) x = [x[0] + hop.x, x[1] + hop.y, x[2], x[3] + twist(s, old)];
        x[2] += old.size - s.size; // 크기는 늘 서서히 바뀌어요. 좁은 틈을 지날 때 꽃이 깜빡이지 않게요
      }
      const pull = v.map((u, n) => u + k * x[n]);
      x = x.map((d, n) => (d + pull[n] * dt) * fade);
      v = v.map((u, n) => (u - k * pull[n] * dt) * fade);
      arm.slip[i] = { x, v };
      if (Math.hypot(x[0], x[1]) + 20 * Math.abs(x[2]) + 5 * Math.abs(x[3]) < .3) { arm.slip[i] = null; return s; }
      arm.moving = true;
      return { ...s, at: pt(s.at.x + x[0], s.at.y + x[1]), size: s.size + x[2], turn: s.turn + x[3] };
    });
    arm.spots = spots;
  }

  // 손은 조금 움직였는데 소매가 훌쩍 달라졌는지
  function jumped(a, b) {
    if (a.kind !== b.kind) return true;
    const limit = 16 + 4 * len(sub(a.hand, b.hand));
    return [0, 7, 14, 21, N].some(k => len(sub(a.O[k], b.O[k])) > limit || len(sub(a.I[k], b.I[k])) > limit);
  }

  /* ---------- 오비의 매듭 ---------- */
  const KNOT = [[15, -3.5], [12, 3.5], [7, 4.4], [4, 7.2], [4, -7.2], [10, -7]].flatMap(([x, y]) => [[x, y], [-x, y]]);
  let knot = null;
  // 소매에 거의 다 가려 귀퉁이만 남는 매듭은 감춰요. 자리는 남겨야 띠의 먹선이 잘리지 않아서, 투명하게만 해요
  function tidyKnot(poses, shift) {
    const shapes = poses.map(o => [...o.O, ...o.I.slice().reverse()].map(o.at));
    const hidden = shapes.some(shape => KNOT.every(([x, y]) => {
      const p = pt(600 + shift + x, 439 + y);
      return inside(p, shape) || shape.some((q, i) => toLine(p, shape[(i || shape.length) - 1], q) < 6.5);
    }));
    if (knot) knot.style.opacity = hidden ? 0 : '';
  }

  /* ---------- 장면마다 ---------- */
  let wearing = null, before = '', then = 0;
  game.drawSleeves = () => {
    const { robe, catX, left: L, right: R } = game.arms, wide = !!robe.wide, now = performance.now(), mark = $('#robe .mk'), fresh = mark !== knot;
    knot = mark;
    if (robe !== wearing) { // 다도복을 갈아입었을 때
      wearing = robe;
      before = '';
      for (const arm of arms) {
        lower(arm);
        for (const n of arm.tube) show(n, !wide);
        show(arm.own, wide);
        arm.marks = wide ? spread((arm.flip < 0 ? robe.wide.left : robe.wide.right).map(pin), arm.flip > 0) : [];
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
      if (!was || was.how !== o.how) { arm.from = arm.spots = null; arm.slip = []; }
      else if (jumped(was, o)) arm.from = { t: now, o: was };
      plant(arm, settle(o, arm.marks), arm.from && arm.from.t === now, dt);
      return arm.pose = o;
    });
    tidyKnot(poses.filter(Boolean), catX - 600);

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
      paint(arm.now, o, robe, arm, ease(p * 2));
      if (p < 1) paint(arm.past, follow(arm.from.o, o), robe, arm, 1 - ease((p - .25) / .75));
      else if (arm.from) { wipe(arm.past); arm.from = null; }
    });
  };
})();
