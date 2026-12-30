// ===== ألعاب النصف الثاني: لعبة من نوع آخر لكل سورة =====
// نفس نظام GAMES في index.html: enter / fun / clear / ask / tap / step / draw ومعاها down / move / up / done
// index.html يمرر أدواته هنا في R، والقيم المتغيرة (W و H و ptr و O و choose ...) تُقرأ من R كل مرة
const makeHalf2 = (R) => {
  const { hero, ptr, g, S, KEY1, rnd, clampN, items, mk, colsAt, inside, pickC, got1, burst, hh, moveSel, tapSel, mark, mix, sky, hill, props, puff, palm, pine, rock, lantern, house, tower, acacia, strip, poly, line, field, drawOrb, drawHero, drawHorse, drawCamel, drawSky2, drawBike, rain, foodIcon } = R
  const { PI, hypot, atan2, sin, cos, min, max, abs } = Math
  // الاختيارات الثلاثة جنب بعض وبنفس الطول. yf بترجع مكان النص
  const row = (opts, yf, cls = 'sign') => { mk(opts, cls, colsAt(0)); const b = max(R.H < 500 ? 62 : 84, ...R.O.map((c) => c.h)); for (const c of R.O) { c.h = b; c.el.style.height = b + 'px'; c.y = yf(b) } return b }
  const onOpt = (e) => !!e?.target?.closest?.('.opt')
  const early = () => R.now - R.askAt < 0.9
  const glow = (x, y, r, a) => { const d = g.createRadialGradient(x, y, 2, x, y, r); d.addColorStop(0, `rgba(255,220,110,${a})`); d.addColorStop(1, 'rgba(255,220,110,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2) }
  const star = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.48 : r; g.lineTo(x + q * sin(i * 0.628), y - q * cos(i * 0.628)) } g.fill() }
  // أماكن متفرقة ومش فوق بعض
  const spread = (n, y0, y1, gap) => { const out = []; for (let i = 0; i < n; i++) { let p, z = 0; do { p = { x: rnd(R.W * 0.12, R.W * 0.88), y: rnd(y0, y1) } } while (++z < 80 && out.some((o) => hypot(o.x - p.x, o.y - p.y) < gap * (1 - z / 110))); out.push(p) } return out }

  const G2 = {
    // الفلق: مقلاع نور. اسحب للخلف واترك
    113: {
      sx: () => R.W / 2, sy: () => R.H - (R.H < 500 ? 56 : 84),
      enter() { this.a = -PI / 2; this.ball = null; this.lamps = []; this.pull = null; this.len = 0; this.wave = 0; this.aim = null; this.show = 0 },
      fun(n) { left(n); this.wave++; const v = this.wave > 1 ? R.W * 0.1 : 0; this.lamps = items(n, (i) => ({ x: (R.W * (i + 0.5)) / n, y: rnd(R.H * 0.32, R.H * 0.58), v: i % 2 ? v : -v, on: 0 })) },
      busy() { return !!this.ball || !!this.pull },
      clear() { this.lamps = []; this.ball = null; this.pull = null },
      ask(opts, top) { this.ball = null; this.pull = null; this.aim = null; this.a = -PI / 2; row(opts, (b) => top + b / 2 + 6) },
      tap(c) { if (!R.choose || this.ball) return; this.a = atan2(c.y - this.sy(), c.x - this.sx()); this.aim = c; this.shoot() },
      shoot() { if (this.ball) return; const v = max(R.W, R.H) * 1.3; this.ball = { x: this.sx(), y: this.sy(), vx: cos(this.a) * v, vy: sin(this.a) * v, tr: [] }; S.hop() },
      down(e) { if (onOpt(e) || this.ball) return; this.pull = { near: hypot(ptr.x - this.sx(), ptr.y - this.sy()) < 110 }; this.len = 0; this.move() },
      move() { const p = this.pull; if (!p) return; let dx = ptr.x - this.sx(), dy = ptr.y - this.sy(); const d = hypot(dx, dy); if (d < 16) { this.len = 0; return } if (p.near && dy > 0) { dx = -dx; dy = -dy } this.len = min(80, d); this.a = clampN(atan2(dy, dx) > PI / 2 ? -PI : atan2(dy, dx), -PI + 0.12, -0.12) },
      up() { if (!this.pull) return; this.pull = null; if (this.len > 14) this.shoot(); this.len = 0 },
      step(dt) {
        for (const l of this.lamps) if (!l.on) { l.x += l.v * dt; if (l.x < 34 || l.x > R.W - 34) { l.v *= -1; l.x = clampN(l.x, 34, R.W - 34) } } else l.on = min(1, l.on + dt * 3)
        const b = this.ball; if (!b) return
        for (let q = 0; q < 4 && this.ball; q++) {
          b.x += (b.vx * dt) / 4; b.y += (b.vy * dt) / 4; if (b.x < 12 || b.x > R.W - 12) { b.vx *= -1; b.x = clampN(b.x, 12, R.W - 12) }
          const l = this.lamps.find((l) => !l.on && hypot(l.x - b.x, l.y - b.y) < 36); if (l) { l.on = 0.01; burst(l.x, l.y, 16); got1(); this.ball = null }
          const c = R.choose && R.O.find((c) => inside(c, b.x, b.y, 4)); if (c) { this.ball = null; this.aim = null; pickC(c) }
          if (b.y < -30) this.ball = null
        }
        b.tr.unshift([b.x, b.y]); b.tr.length = min(b.tr.length, 9)
      },
      draw(k) {
        const { W, H, now } = R, x = this.sx(), y = this.sy(); sky(k * 0.85); hill(H * 0.74, H * 0.05, 170, 0, mix('#1c4d4c', '#86c96c', k)); g.fillStyle = mix('#1a4644', '#79bd62', k); g.fillRect(0, H * 0.76, W, H)
        pine(W * 0.08, H * 0.82, 0.9, k); pine(W * 0.93, H * 0.84, 1, k)
        for (const l of this.lamps) lantern(l.x, l.y + 68, 1, l.on)
        const p = this.pull && this.len > 14 ? this.len : 0, bx = x - cos(this.a) * p * 0.6, by = y - sin(this.a) * p * 0.6
        if (p || this.show > now) for (let i = 1; i < 12; i++) { g.fillStyle = `rgba(255,236,160,${1 - i / 13})`; g.beginPath(); g.arc(x + cos(this.a) * i * 30, y + sin(this.a) * i * 30, 5 - i * 0.25, 0, 7); g.fill() }
        drawHero(x - min(W * 0.24, 120), H - 14, hh() * 0.85, false)
        line('#7a4a26', 11, x, H, x, y + 34); line('#7a4a26', 9, x - 28, y, x - 22, y + 22, x, y + 36, x + 22, y + 22, x + 28, y)
        line('#e2523f', 5, x - 28, y, bx, by); line('#e2523f', 5, x + 28, y, bx, by)
        if (!this.ball) { drawOrb(bx, by, 17); if (!p) { const q = (now * 0.8) % 1; g.strokeStyle = `rgba(255,201,60,${1 - q})`; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 20 + q * 26, 0, 7); g.stroke() } }
        else { this.ball.tr.forEach(([u, v], i) => { g.globalAlpha = 0.5 - i * 0.05; drawOrb(u, v, 13 - i) }); g.globalAlpha = 1; drawOrb(this.ball.x, this.ball.y, 17) }
      }
    },
    // الناس: درع حول البيت وقت العاصفة
    114: {
      cx: () => R.W / 2, cy: () => R.H - 58, r: () => clampN(min(R.W, R.H) * 0.27, 84, 150),
      enter() { this.a = -PI / 2; this.h = []; this.on = false; this.nb = 0; this.wave = 0; this.aim = null; this.hit = 0; this.ok = 0 },
      fun(n) { left(n); this.wave++; this.on = true; this.nb = R.now + 0.5; this.h = [] },
      clear() { this.on = false; this.h = [] },
      ask(opts, top) { this.aim = null; row(opts, (b) => top + b / 2 + 6) },
      tap(c) { if (!R.choose || this.aim) return; this.aim = c; this.tm = 0.42; S.hop() },
      step(dt) {
        const { now, W, H } = R, x = this.cx(), y = this.cy(), to = this.aim ?? R.O[R.sel]
        if (to) { const a = atan2(to.y - y, to.x - x); this.a += (a - this.a) * min(1, dt * 12) }
        else if (ptr.used) { const a = atan2(ptr.y - y, ptr.x - x); this.a += (clampN(a > PI / 2 ? -PI : a, -PI, 0) - this.a) * min(1, dt * 16) }
        this.hit = max(0, this.hit - dt); this.ok = max(0, this.ok - dt)
        if (this.aim) { this.tm -= dt; if (this.tm <= 0) { const c = this.aim; this.aim = null; pickC(c) } }
        if (this.on && R.left > 0 && now > this.nb) { this.nb = now + max(0.62, 1.15 - this.wave * 0.17); const a = rnd(-PI + 0.2, -0.2); this.h.push({ a, d: hypot(W / 2, H) * 0.8, v: H * (0.34 + this.wave * 0.05), s: rnd(0.9, 1.2) }) }
        const r = this.r(); this.h = this.h.filter((q) => { q.d -= q.v * dt; const hx = x + cos(q.a) * q.d, hy = y + sin(q.a) * q.d; if (q.d < r + 14 && !q.in) { if (abs(q.a - this.a) < 0.6) { burst(hx, hy, 10); if (R.left > 0) got1(); this.ok = 0.25; return false } q.in = 1 } if (q.d < 40) { S.bad(); this.hit = 0.4; return false } return true })
      },
      draw(k) {
        const { W, H, now } = R, x = this.cx() + sin(now * 60) * this.hit * 9, y = this.cy(), r = this.r(); drawSky2(0.15 + k * 0.8)
        for (let i = 0; i < 4; i++) puff(((i * 271 + now * 26) % (W + 260)) - 130, H * (0.16 + (i % 2) * 0.1), 1.5, mix('#4e636c', '#a9bcc3', k))
        g.fillStyle = mix('#1a4a46', '#6cbb66', k); g.fillRect(0, y + 14, W, H)
        house(x - 34, y + 20, 0.82, max(k, 0.3), 1, 1); drawHero(x + 34, y + 24, hh() * 0.62, false)
        const dome = g.createRadialGradient(x, y, r * 0.2, x, y, r); dome.addColorStop(0, 'rgba(255,220,110,0)'); dome.addColorStop(1, 'rgba(255,220,110,.2)'); g.fillStyle = dome; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
        g.lineCap = 'round'; g.strokeStyle = '#ffffff44'; g.lineWidth = 3; g.setLineDash([3, 11]); g.beginPath(); g.arc(x, y, r, PI, 0); g.stroke(); g.setLineDash([])
        g.strokeStyle = this.ok ? '#fff6c9' : '#ffc93c'; g.lineWidth = 17; g.beginPath(); g.arc(x, y, r, this.a - 0.5, this.a + 0.5); g.stroke(); g.strokeStyle = '#d99a10'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r - 8, this.a - 0.5, this.a + 0.5); g.stroke()
        if (this.aim) { const c = this.aim, q = 1 - this.tm / 0.42; line('#ffe08acc', 12, x + cos(this.a) * r, y + sin(this.a) * r, x + cos(this.a) * r + (c.x - x - cos(this.a) * r) * q, y + sin(this.a) * r + (c.y - y - sin(this.a) * r) * q) }
        for (const q of this.h) { const u = x + cos(q.a) * q.d, v = y + sin(q.a) * q.d; line('#c9d8dd77', 5, u, v, u + cos(q.a) * 44, v + sin(q.a) * 44); g.fillStyle = '#5d727b'; g.beginPath(); g.arc(u, v, 16 * q.s, 0, 7); g.fill(); g.fillStyle = '#91a7b0'; g.beginPath(); g.arc(u - 4, v - 5, 7 * q.s, 0, 7); g.fill() }
      }
    },
    // الإخلاص: منارة. اضغط في اللحظة المناسبة
    112: {
      cx: () => R.W / 2, cy: () => R.H - 62 - hh() * 0.9,
      enter() { this.t = 0; this.boats = []; this.cool = 0; this.fl = 0; this.want = null; this.bx = R.W / 2; this.wave = 0 },
      fun(n) { left(n); this.wave++; this.boats = spread(n, R.H * 0.3, R.H * 0.52, 90).map((p, i) => ({ ...p, v: (i % 2 ? 1 : -1) * R.W * (0.02 + this.wave * 0.012), on: 0 })) },
      clear() { this.boats = [] },
      ask(opts, top) { this.want = null; this.cool = 0; this.t = 0; row(opts, (b) => top + b / 2 + 6) },
      tap(c) { if (R.choose) this.want = c },
      down(e) { if (!onOpt(e)) this.flash() },
      flash() {
        if (this.cool > 0) return; this.cool = 0.4; this.fl = 0.3
        if (R.O.length) { if (!early() && R.choose && R.O[R.sel]) pickC(R.O[R.sel]); return }
        let n = 0; for (const b of this.boats) if (!b.on && abs(atan2(b.y - this.cy(), b.x - this.cx()) - this.a) < 0.2) { b.on = 0.01; burst(b.x, b.y - 10, 14); got1(); n++ } if (!n) S.hop()
      },
      step(dt) {
        const ask = R.O.length > 0; this.t += dt * (ask ? (this.want ? 2.2 : 1.05) : 1.7); this.cool -= dt; this.fl = max(0, this.fl - dt)
        const y = ask ? R.O[0].y : R.H * 0.4; this.bx = R.W / 2 + sin(this.t) * min(R.W * 0.44, ask ? 380 : 620); this.a = atan2(y - this.cy(), this.bx - this.cx())
        if (ask && R.choose) { const i = R.O.findIndex((c) => abs(c.x - this.bx) < c.w / 2 + 4); if (i !== R.sel) mark(i); if (this.want && R.O[i] === this.want) { this.want = null; this.fl = 0.3; pickC(R.O[i]) } }
        for (const b of this.boats) { b.x += b.v * dt; if (b.x < 40 || b.x > R.W - 40) b.v *= -1; if (b.on) b.on = min(1, b.on + dt * 3) }
      },
      draw(k) {
        const { W, H, now } = R, x = this.cx(), y = this.cy(), z = H * 0.27; sky(k * 0.6); g.fillStyle = mix('#0e3d50', '#3aa9cf', k * 0.8); g.fillRect(0, z, W, H)
        g.lineCap = 'round'; g.lineWidth = 3; g.strokeStyle = '#ffffff30'; for (let i = 0; i < 26; i++) { const u = (i * 173 + now * 12) % (W + 40) - 20, v = z + 14 + ((i * 67) % (H - z)); g.beginPath(); g.moveTo(u, v); g.quadraticCurveTo(u + 9, v - 5, u + 18, v); g.stroke() }
        for (const b of this.boats) { const u = b.x, v = b.y + sin(now * 2 + b.x) * 3, q = 0.35 + 0.65 * b.on; if (b.on) glow(u, v - 12, 60, 0.6 * b.on); poly(mix('#3a3a38', '#a8623a', q), u - 32, v, u + 32, v, u + 20, v + 16, u - 20, v + 16); line(mix('#3a3a38', '#7d5433', q), 4, u, v, u, v - 42); poly(mix('#55707a', '#fffaf0', q), u + 3, v - 42, u + 26, v - 8, u + 3, v - 8) }
        const L2 = hypot(W, H), w = 0.15, d = g.createRadialGradient(x, y, 10, x, y, L2 * 0.8); d.addColorStop(0, `rgba(255,232,150,${0.75 + this.fl})`); d.addColorStop(1, 'rgba(255,232,150,0)'); g.fillStyle = d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + cos(this.a - w) * L2, y + sin(this.a - w) * L2); g.lineTo(x + cos(this.a + w) * L2, y + sin(this.a + w) * L2); g.fill()
        g.fillStyle = mix('#26454f', '#a9a08c', k); g.beginPath(); g.ellipse(x, H + 6, min(W * 0.42, 260), 58, 0, 0, 7); g.fill()
        poly('#fffaf0', x - 17, y + 12, x + 17, y + 12, x + 27, H - 30, x - 27, H - 30); const hgt = H - 42 - y; for (const q of [0.2, 0.62]) strip(x - 19 - q * 9, y + 12 + hgt * q, 38 + q * 18, hgt * 0.2, '#d9512c', 0)
        glow(x, y, 46, 0.9); strip(x - 15, y - 13, 30, 26, '#ffe08a', 4); poly('#d9512c', x - 21, y - 13, x, y - 32, x + 21, y - 13); strip(x - 22, y + 11, 44, 6, '#12303b', 3)
        drawHero(x + min(W * 0.24, 120), H - 22, hh() * 0.8, false)
      }
    },
    // المسد: إزالة الشوك من الطريق
    111: {
      enter() { this.bx = R.W / 2; this.by = R.H * 0.72; this.th = []; hero.x = R.W / 2; hero.y = R.H - 20; this.go = null; this.kb = false; this.bits = []; this.t = 0 },
      fun(n) { left(n); this.th = spread(n, R.H * 0.32, R.H * 0.76, 92).map((p, i) => ({ ...p, hp: 1, r: 36, i })) },
      clear() { this.th = [] },
      ask(opts, top) { this.go = null; const b = row(opts, (b) => top + b / 2 + 6), y0 = top + b + 12, y1 = R.H - 34 - hh() * 0.8; this.bx = R.W / 2 + 74; this.by = R.H - 50; ptr.used = false; this.th = R.O.map((c, i) => ({ x: c.x, y: max(y0 + 24, (y0 + y1) / 2), hp: 1, r: clampN((y1 - y0) / 2, 28, min(R.W * 0.13, 52)), i, c })) },
      tap(c) { const t = this.th.find((t) => t.c === c); if (t && !this.go && !this.th.some((t) => t.auto)) t.auto = true },
      step(dt) {
        if (ptr.used && !this.kb) { this.bx += (ptr.x - this.bx) * min(1, dt * 22); this.by += (ptr.y - this.by) * min(1, dt * 22) }
        const m = hypot(this.bx - (this.ox ?? this.bx), this.by - (this.oy ?? this.by)); this.ox = this.bx; this.oy = this.by; const rub = ptr.down || this.kb
        for (const t of this.th) { let d = 0; if (rub && !this.go && hypot(t.x - this.bx, t.y - this.by) < t.r + 20) d = m / (t.r * (t.c ? 6 : 5)); if (t.auto) d = dt * 2; if (d) { t.hp -= d; if (R.now > (this.t || 0)) { this.t = R.now + 0.07; this.bits.push(...items(3, () => ({ x: t.x + rnd(-20, 20), y: t.y + rnd(-20, 20), vx: rnd(-220, 220), vy: rnd(-260, -60), l: 1, a: rnd(0, 6) }))) } } }
        this.th = this.th.filter((t) => { if (t.hp > 0) return true; if (t.c) { if (!this.go && R.choose) this.go = t.c } else { burst(t.x, t.y, 14); got1() } return false })
        for (const b of this.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 700 * dt; b.l -= dt * 1.7 } this.bits = this.bits.filter((b) => b.l > 0)
        const c = this.go, tx = c ? c.x : R.W / 2, ty = c ? c.y + c.h / 2 + hh() * 0.5 : R.H - 20, dx = tx - hero.x, dy = ty - hero.y, d = hypot(dx, dy), v = min(d, R.H * 1.0 * dt); this.walk = d > 3; if (d > 0.5) { hero.x += (dx / d) * v; hero.y += (dy / d) * v }
        if (c && d < 8 && R.choose) pickC(c)
      },
      done() { this.go = null },
      draw(k) {
        const { W, H } = R; field(k, ['#1d4a46', '#a9cf73'], ['#183f3d', '#86b957'], (x, y, i) => { g.fillStyle = mix('#173b39', '#6fa648', k); g.beginPath(); g.ellipse(x, y, 3, 8, 0.2 * (i % 3), 0, 7); g.fill() })
        const path = (x, y) => { const p = [W / 2, H + 30, W / 2, H - 20, x, y + (H - y) * 0.45, x, y]; line(mix('#4a5a50', '#d9b97e', k), 62, ...p); line(mix('#5a6b5e', '#ecd6a2', k), 48, ...p) }
        if (R.O.length) for (const c of R.O) path(c.x, c.y); else path(W / 2, -20)
        if (this.go) drawHero(hero.x, hero.y, hh() * 0.8, this.walk)
        for (const t of this.th) { const s = t.r * (0.45 + 0.55 * t.hp), c1 = '#4a2f22', c2 = '#7a4e35'; g.fillStyle = 'rgba(20,20,10,.25)'; g.beginPath(); g.ellipse(t.x, t.y + s * 0.6, s, s * 0.3, 0, 0, 7); g.fill(); for (let j = 0; j < 9; j++) { const a = j * 2.4 + t.i, u = t.x + cos(a) * s * 0.35, v = t.y + sin(a) * s * 0.3; g.strokeStyle = j % 2 ? c1 : c2; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.ellipse(u, v, s * 0.62, s * 0.36, a, 0.3, 4.6); g.stroke() } for (let j = 0; j < 16; j++) { const a = j * 0.3927 + t.i, u = t.x + cos(a) * s * 0.85, v = t.y + sin(a) * s * 0.65; poly(c1, u - sin(a) * 4, v + cos(a) * 4, u + cos(a) * 14, v + sin(a) * 14, u + sin(a) * 4, v - cos(a) * 4) } }
        for (const b of this.bits) { g.globalAlpha = b.l; line('#6b4430', 4, b.x, b.y, b.x + cos(b.a) * 13, b.y + sin(b.a) * 13) } g.globalAlpha = 1
        if (!this.go) { drawHero(hero.x, hero.y, hh() * 0.8, this.walk); const x = this.bx, y = this.by, w = ptr.down || this.kb ? sin(R.now * 22) * 0.18 : 0; g.save(); g.translate(x, y); g.rotate(0.5 + w); line('#a8763b', 8, 0, -8, 0, -104); strip(-20, -14, 40, 12, '#d9512c', 4); poly('#f0c25e', -20, -3, 20, -3, 29, 26, -29, 26); for (let j = -2; j < 3; j++) line('#c99432', 2, j * 8, 0, j * 11, 24); g.restore() }
      }
    },
    // النصر: بناء برج حجرًا فوق حجر
    110: {
      bw: () => min(R.W * 0.32, 160), bh: () => clampN(R.H * 0.078, 30, 54), base: () => R.H - 34, cy: () => (R.O.length ? R.O[0].y - R.O[0].h / 2 - (R.H < 500 ? 44 : max(78, R.H * 0.16)) : max(R.H * 0.27, 140)),
      enter() { this.bl = [R.W / 2]; this.cam = 0; this.t = 0; this.x = R.W / 2; this.drop = null; this.aim = null; this.on = false; this.sh = 0 },
      fun(n) { left(n); this.on = true; this.drop = null },
      busy() { return !!this.drop },
      clear() { this.on = false; this.drop = null },
      ask(opts) { this.on = false; this.drop = null; this.aim = null; this.x = R.W / 2; ptr.used = false; row(opts, (b) => R.H - 22 - b / 2) },
      topY() { return this.base() - this.bl.length * this.bh() + this.cam },
      tap(c) { if (R.choose && !this.drop) this.aim = c },
      down(e) { if (this.on) return this.release(); if (R.O.length && !onOpt(e)) this.hold = true },
      up() { if (this.hold) { this.hold = false; if (!early()) this.release() } },
      release() { if (this.drop || (!this.on && !R.choose) || (this.on && R.left <= 0)) return; this.drop = { x: this.x, y: this.cy() + this.bh(), v: 0 }; S.hop() },
      step(dt) {
        const n = this.bl.length, ask = R.O.length > 0; this.t += dt * (1.6 + n * 0.035); this.sh = max(0, this.sh - dt)
        this.cam += ((ask ? n * this.bh() + 70 : max(0, (n + 1) * this.bh() - R.H * 0.3)) - this.cam) * min(1, dt * 4)
        if (ask) { const to = this.aim ? this.aim.x : ptr.used ? ptr.x : this.x; this.x += clampN(to - this.x, -R.W * 1.6 * dt, R.W * 1.6 * dt); if (this.aim && !this.drop && abs(this.aim.x - this.x) < 4) this.release() } else this.x = R.W / 2 + sin(this.t) * min(R.W * 0.34, 300)
        const d = this.drop; if (!d) return; d.v += R.H * 2.6 * dt; d.y += d.v * dt
        if (ask) { const c = [...R.O].sort((a, b) => abs(a.x - d.x) - abs(b.x - d.x))[0]; if (d.y > c.y - c.h / 2) { this.drop = null; this.aim = null; pickC(c) } return }
        const top = this.topY(), tx = this.bl.at(-1)
        if (!d.miss && d.y >= top) { const o = d.x - tx; if (abs(o) < this.bw() * 0.62) { const p = abs(o) < this.bw() * 0.13; this.bl.push(p ? tx : d.x); burst(p ? tx : d.x, top, p ? 34 : 10); if (p) S.good(); this.sh = 0.2; got1(); this.drop = null } else { d.miss = true; S.bad() } }
        if (d.y > R.H + 80) this.drop = null
      },
      stone(x, y, i, k) { const w = this.bw(), h = this.bh(), c = ['#e6cfa0', '#dcc18c', '#efdcb4'][i % 3]; strip(x - w / 2, y - h, w, h - 2, mix('#7c7a68', c, 0.45 + k * 0.55), 5); g.fillStyle = 'rgba(120,80,40,.22)'; g.fillRect(x - w / 2 + 4, y - 9, w - 8, 4); if (i % 2) for (const d of [-0.25, 0.25]) strip(x + d * w - 6, y - h * 0.78, 12, h * 0.5, '#8d6b40', 6); else strip(x - w * 0.3, y - h * 0.6, w * 0.6, h * 0.16, '#1f8a5b', 3) },
      draw(k) {
        const { W, H } = R, y0 = this.base() + this.cam, cy = this.cy(); sky(0.2 + k * 0.8); hill(y0 - H * 0.1 - this.cam * 0.5, H * 0.05, 200, 0.1, mix('#1b4b58', '#cfd9b0', k))
        for (let i = 0; i < W / 74 + 1; i++) tower(i * 74 + 20, y0 - 2 - this.cam * 0.35, 0.75, k * 0.85, i * 7 + 2)
        g.fillStyle = mix('#3b5a58', '#dabf83', k); g.fillRect(0, y0, W, H + 90)
        const s = sin(R.now * 50) * this.sh * 12; this.bl.forEach((x, i) => { const y = y0 - i * this.bh(); if (y > -20 && y < H + 80) this.stone(x + s, y, i, k) })
        if (!R.O.length) drawHero(W * 0.12, y0 + 6, hh() * 0.75, false)
        const w = this.bw(), sw = R.O.length ? 0 : cos(this.t) * 10; strip(0, cy - 26, W, 9, '#d99a10', 0); for (let i = 0; i < W; i += 26) line('#8f6230', 2, i, cy - 17, i + 13, cy - 26); strip(this.x - 22, cy - 32, 44, 20, '#d9512c', 6)
        if (!this.drop) { line('#4a3423', 3, this.x, cy - 14, this.x - sw - w * 0.32, cy + 2); line('#4a3423', 3, this.x, cy - 14, this.x - sw + w * 0.32, cy + 2); if (R.choose || this.on) this.stone(this.x - sw, cy + this.bh(), this.bl.length, k) } else this.stone(this.drop.x, this.drop.y, this.bl.length, k)
      }
    },
    // الكافرون: حصان يجري ويقفز بضغطة واحدة
    109: {
      gy: () => R.H * 0.86, hx: () => R.W * (R.W > R.H * 1.1 ? 0.24 : 0.28),
      enter() { this.y = 0; this.vy = 0; this.g = 1; this.ob = []; this.on = false; this.nx = 0; this.slow = 0; this.aim = null; this.wave = 0; this.vx = 0 },
      fun(n) { left(n); this.wave++; this.on = true; this.nx = R.now + 0.3; this.ob = [] },
      busy() { return this.y > 0 },
      clear() { this.on = false },
      ap() { return R.O.length ? max(hh() * 0.7, this.gy() - hh() * 0.95 - (R.O[0].y + R.O[0].h / 2) + 30) : hh() * 1.15 },
      ask(opts, top) { this.aim = null; this.ob = []; const w = min(R.W * 0.5, 240); this.gap = w + max(R.W * 0.28, 120); mk(opts, 'sign', (i) => ({ x: R.W * 0.8 + i * this.gap, y: 0, w })); const b = max(...R.O.map((c) => c.h)); for (const c of R.O) { c.h = b; c.el.style.height = b + 'px'; c.y = max(top + b / 2 + 4, this.gy() - hh() * 2.1 - b / 2) } },
      tap(c) { if (R.choose) this.aim = c },
      down(e) { if (onOpt(e) || (R.O.length && early())) return; this.aim = null; this.jump() },
      jump() { if (this.y > 0 || this.vy) return; const A = this.ap(), T = 0.78; this.g = (8 * A) / (T * T); this.vy = (4 * A) / T; S.hop() },
      step(dt) {
        const { W, now } = R, x = this.hx(), ask = R.O.length > 0; this.slow = max(0, this.slow - dt)
        if (this.vy || this.y > 0) { this.y += this.vy * dt; this.vy -= this.g * dt; if (this.y <= 0) { this.y = 0; this.vy = 0 } }
        const v = ask ? (R.choose ? max(W * 0.27, 150) * (this.aim ? 2 : 1) : 0) : max(W * 0.42, 250) * (this.slow ? 0.3 : 1) * (1 + this.wave * 0.06); this.vx = ask && !R.choose ? 0 : max(v, 200); R.dist += (ask ? this.vx : v) * dt
        if (this.on && R.left > 0 && now > this.nx) { this.nx = now + rnd(1.05, 1.5); const z = Math.random(); if (z < 0.62) this.ob.push({ x: W + 50, rock: 1 }); if (z > 0.2) this.ob.push({ x: W + 50 + (z < 0.62 ? 0 : 40), h: hh() * rnd(1.35, 1.75) }) }
        const top = this.y + hh() * 0.55
        this.ob = this.ob.filter((o) => { o.x -= v * dt; if (o.rock && !o.hit && abs(o.x - x) < 34 && this.y < 24) { o.hit = 1; this.slow = 0.7; S.bad() } if (o.h && abs(o.x - x) < 46 && abs(o.h - top) < hh() * 0.6) { burst(o.x, this.gy() - o.h, 10); if (R.left > 0) got1(); return false } return o.x > -60 })
        if (ask && R.choose) { for (const c of R.O) { c.x -= v * dt; if (c.x < -c.w / 2 - 12) c.x += this.gap * 3 } if (this.aim && abs(this.aim.x - x - v * 0.3) < 26) this.jump(); const c = this.y > this.ap() * 0.72 && R.O.find((c) => abs(c.x - x) < c.w / 2 - 4); if (c && (!this.aim || this.aim === c)) { this.aim = null; pickC(c) } }
      },
      draw(k) {
        const { W, H } = R, y = this.gy(), x = this.hx(); sky(0.1 + k * 0.9); hill(y - H * 0.08, H * 0.07, 220, 0.12, mix('#1f4a5c', '#b7d3c0', k)); hill(y - H * 0.02, H * 0.04, 140, 0.28, mix('#1c4a4c', '#a9c17a', k)); props(y, 0.6, 230, (u, n) => (n % 3 ? acacia(u, y - 6, 0.85, k) : pine(u, y - 6, 0.7, k)))
        g.fillStyle = mix('#28584f', '#a1b654', k); g.fillRect(0, y - 8, W, H); g.fillStyle = mix('#1c4343', '#b98a55', k); g.fillRect(0, y + 10, W, H); props(y, 1, 90, (u, n) => { g.fillStyle = '#0000001f'; g.beginPath(); g.ellipse(u, y + 26 + (n % 2) * 13, 15, 4, 0, 0, 7); g.fill() })
        for (const o of this.ob) if (o.rock) rock(o.x, y + 4, 1, 0.4 + k * 0.6); else drawOrb(o.x, y - o.h, 13)
        g.save(); g.translate(0, -this.y); g.translate(x, y); g.rotate(clampN(-this.vy / 3200, -0.3, 0.3) + (this.slow ? sin(R.now * 40) * 0.06 : 0)); drawHorse(0, 0, hh() * 0.98, true, this.vx > 0 && this.y < 4); g.restore()
      }
    },
    // الكوثر: قنوات الماء. أدر القطع حتى يصل الماء
    108: {
      enter() { this.gr = null; this.aim = null; this.fl = 0; this.kc = null; this.ok = 0 },
      sz: () => min(R.W * 0.27, (R.H - 205) / 3, 118), ox() { return R.W / 2 - this.sz() * 1.5 }, oy: () => max(136, (R.H - min(R.W * 0.27, (R.H - 205) / 3, 118) * 3) / 2),
      cap: 40,
      // الاتجاهات: 0 فوق، 1 يمين، 2 تحت، 3 شمال
      gen() {
        const T = items(9, () => ({ c: Math.random() < 0.6, rot: Math.floor(Math.random() * 4) })); let c = Math.floor(Math.random() * 3), from = 0; this.c0 = c; this.path = []
        const put = (r, c, a, b) => { const t = T[r * 3 + c]; t.c = (a + b) % 2 === 1; t.sol = t.c ? (((a + 1) % 4 === b ? a : b)) : a % 2; t.rot = t.c ? (t.sol + 1 + Math.floor(Math.random() * 3)) % 4 : t.sol + 1; this.path.push(t) }
        for (let r = 0; r < 3; r++) { const to = Math.floor(Math.random() * 3), d = Math.sign(to - c); from = 0; while (c !== to) { put(r, c, from, d > 0 ? 1 : 3); from = d > 0 ? 3 : 1; c += d } put(r, c, from, 2) } this.c1 = c
        for (const t of T) t.ang = t.rot * (PI / 2); return T
      },
      ends: (t) => (t.c ? [t.rot % 4, (t.rot + 1) % 4] : [t.rot % 2, (t.rot % 2) + 2]),
      flow() { for (const t of this.gr) t.wet = false; let r = 0, c = this.c0, from = 0; for (let z = 0; z < 12; z++) { if (r > 2) return c === this.c1; if (r < 0 || c < 0 || c > 2) return false; const t = this.gr[r * 3 + c], e = this.ends(t); if (!e.includes(from) || t.wet) return false; t.wet = true; const o = e[0] === from ? e[1] : e[0]; r += [-1, 0, 1, 0][o]; c += [0, 1, 0, -1][o]; from = (o + 2) % 4 } return false },
      fun(n) { left(n); this.n = n; this.ok = 0; this.gr = this.gen(); this.kc = null; this.t0 = R.now; this.flow() },
      clear() { this.gr = null },
      rotate(i) { const t = this.gr?.[i]; if (!t || this.ok) return; t.rot++; S.hop(); if (this.flow()) { this.ok = 1; S.good(); hero.cheer = 1; burst(this.ox() + (this.c1 + 0.5) * this.sz(), this.oy() + this.sz() * 3 + 10, 34) } },
      at(x, y) { const s = this.sz(), c = Math.floor((x - this.ox()) / s), r = Math.floor((y - this.oy()) / s); return c >= 0 && c < 3 && r >= 0 && r < 3 ? r * 3 + c : -1 },
      down() { if (this.gr) { this.kc = null; this.rotate(this.at(ptr.x, ptr.y)) } },
      ask(opts, top) { this.gr = null; this.aim = null; this.fl = 0; this.top = top; row(opts, (b) => R.H - 24 - b / 2) },
      tap(c) { if (R.choose && !this.aim) { this.aim = c; this.fl = 0; S.hop() } },
      step(dt) {
        if (this.gr) { for (const t of this.gr) t.ang += (t.rot * (PI / 2) - t.ang) * min(1, dt * 14); if (this.ok && (this.ok += dt) > 1.7 && R.left > 0) for (let i = 0; i < this.n; i++) got1() }
        if (this.aim) { this.fl += dt * 1.9; if (this.fl >= 1 && R.choose) pickC(this.aim) }
      },
      done() { this.aim = null; this.fl = 0 },
      draw(k) {
        const { W, H, now } = R; sky(0.2 + 0.8 * k); hill(H * 0.24, H * 0.03, 150, 0, mix('#1a4c5c', '#9fd3c0', k)); g.fillStyle = mix('#1d4b48', '#8fcb70', k); g.fillRect(0, H * 0.24, W, H)
        for (let i = 0; i < 30; i++) { g.fillStyle = mix('#173b39', '#6fae58', k); g.beginPath(); g.ellipse((i * 157) % W, H * 0.28 + ((i * 91) % (H * 0.7)), 3, 7, 0.2, 0, 7); g.fill() }
        const dry = '#8f6d48', wet = '#38b3e2', shine = (x0, y0, x1, y1) => { g.setLineDash([8, 18]); g.lineDashOffset = -now * 60; line('#ffffff99', 4, x0, y0, x1, y1); g.setLineDash([]); g.lineDashOffset = 0 }
        if (this.gr) {
          const s = this.sz(), x0 = this.ox(), y0 = this.oy(), sx = x0 + (this.c0 + 0.5) * s, ex = x0 + (this.c1 + 0.5) * s, yb = y0 + s * 3
          line(wet, s * 0.3, sx, y0 - 30, sx, y0); g.fillStyle = wet; g.beginPath(); g.ellipse(sx, y0 - 32, s * 0.42, s * 0.2, 0, 0, 7); g.fill(); shine(sx, y0 - 30, sx, y0)
          line(this.ok ? wet : dry, s * 0.3, ex, yb, ex, yb + 16); 
          const hint = now - this.t0 > 9 && !this.ok && this.path.find((t) => t.rot % (t.c ? 4 : 2) !== t.sol % (t.c ? 4 : 2))
          this.gr.forEach((t, i) => {
            const cx = x0 + ((i % 3) + 0.5) * s, cy = y0 + (Math.floor(i / 3) + 0.5) * s; strip(cx - s / 2 + 2, cy - s / 2 + 2, s - 4, s - 4, mix('#7d6a4e', '#e0bd84', 0.4 + k * 0.6), 9); if (t === hint) { g.strokeStyle = `rgba(255,201,60,${0.6 + 0.4 * sin(now * 5)})`; g.lineWidth = 6; g.beginPath(); g.roundRect(cx - s / 2 + 4, cy - s / 2 + 4, s - 8, s - 8, 9); g.stroke() }
            g.save(); g.translate(cx, cy); g.rotate(t.ang); g.lineCap = 'butt'; for (const [w, c] of [[0.38, '#6b4f33'], [0.27, t.wet ? wet : dry]]) { g.strokeStyle = c; g.lineWidth = s * w; g.beginPath(); if (t.c) g.arc(s / 2, -s / 2, s / 2, PI / 2, PI); else { g.moveTo(0, -s / 2); g.lineTo(0, s / 2) } g.stroke() } g.restore()
            if (this.kc === i) { g.strokeStyle = '#ffc93c'; g.lineWidth = 6; g.beginPath(); g.roundRect(cx - s / 2, cy - s / 2, s, s, 10); g.stroke() }
          })
          const px = ex + (this.c1 === 2 ? -1 : 1) * s * 0.42; if (this.ok) glow(px, yb + 10, 80, 0.6); palm(px, min(yb + 76, H - 6), 0.72 + (this.ok ? 0.1 : 0), mix('#5a5648', '#8a5a33', this.ok ? 1 : 0.4), this.ok ? '#2f9d58' : '#b0a452')
        }
        if (R.O.length) { const x = W / 2, y = this.top + 14, yb = R.O[0].y - R.O[0].h / 2, m = y + (yb - y) * 0.45; for (const c of R.O) { line('#6b4f33', 34, x, y, x, m, c.x, m, c.x, yb); line(dry, 24, x, y, x, m, c.x, m, c.x, yb) } const c = this.aim; if (c) { const seg = [[x, y], [x, m], [c.x, m], [c.x, yb]], len = seg.slice(1).map((p, i) => hypot(p[0] - seg[i][0], p[1] - seg[i][1])), all = len.reduce((a, b) => a + b); let q = this.fl * all; const p = [x, y]; for (let i = 0; i < 3 && q > 0; i++) { const f = len[i] ? min(1, q / len[i]) : 1; p.push(seg[i][0] + (seg[i + 1][0] - seg[i][0]) * f, seg[i][1] + (seg[i + 1][1] - seg[i][1]) * f); q -= len[i] } line(wet, 24, ...p) } g.fillStyle = wet; g.beginPath(); g.ellipse(x, y, 44, 18, 0, 0, 7); g.fill(); strip(x - 30, m - 9, 60, 18, '#d9512c', 9) }
        else if (this.ox() > 70 || H > 600) drawHero(this.ox() > 90 ? this.ox() - 50 : W * 0.13, H - 10, hh() * 0.75, false)
      }
    },
    // الماعون: السلة تجمع الطعام
    107: {
      by: () => R.H - 26 - hh(),
      enter() { this.bx = R.W / 2; ptr.x = R.W / 2; this.it = []; this.on = false; this.nb = 0; this.aim = null; this.sh = 0; this.wave = 0; this.full = 0 },
      fun(n) { left(n); this.wave++; this.on = true; this.nb = R.now + 0.3 },
      clear() { this.on = false; this.it = [] },
      ask(opts, top) { this.aim = null; ptr.used = false; row(opts, (b) => top + b / 2 + 6) },
      tap(c) { if (R.choose && !this.aim) this.aim = c },
      step(dt) {
        const { W, H, now } = R, c = this.aim ?? R.O[R.sel], x0 = this.bx; this.sh = max(0, this.sh - dt); this.bx += clampN((c ? c.x : R.O.length ? this.bx : clampN(ptr.x, 40, W - 40)) - this.bx, -W * 2.4 * dt, W * 2.4 * dt); this.mv = abs(this.bx - x0) > 0.6
        if (this.on && R.left > 0 && now > this.nb) { this.nb = now + max(0.4, 0.75 - this.wave * 0.08); this.it.push({ x: rnd(40, W - 40), y: 60, v: H * rnd(0.3, 0.42), f: Math.random() < 0.7 ? Math.floor(Math.random() * 4) : 'st', a: rnd(0, 6) }) }
        this.it = this.it.filter((q) => { q.y += q.v * dt; q.v += H * 0.12 * dt; if (abs(q.y - this.by()) < 22 && abs(q.x - this.bx) < 50) { if (q.f === 'st') { S.bad(); this.sh = 0.4 } else { burst(q.x, q.y, 8); this.full++; if (R.left > 0) got1() } return false } return q.y < H + 40 })
        const a = this.aim; if (a && abs(a.x - this.bx) < 5) { a.v = (a.v || 0) + H * 2 * dt; a.dy = (a.dy || 0) + a.v * dt; if (a.y + a.dy + a.h / 2 > this.by() - 6) { this.aim = null; pickC(a) } }
      },
      draw(k) {
        const { W, H, now } = R, y = H * 0.78; sky(0.1 + k * 0.9); hill(y - H * 0.05, H * 0.06, 200, 0, mix('#1a4c5c', '#a5d2c4', k)); for (let i = 0; i < W / 130 + 1; i++) house(i * 130 + 30, y + 4, 0.85, k, i, 1); g.fillStyle = mix('#3a565c', '#d9d3c4', k); g.fillRect(0, y, W, H); g.fillStyle = mix('#1d4b48', '#86c06b', k); g.fillRect(0, y + 34, W, H)
        for (const c of R.O) if (c !== this.aim) line('#fffaf088', 3, c.x, c.y - c.h / 2, c.x, c.y - c.h / 2 - 14)
        const x = this.bx + sin(now * 55) * this.sh * 16; drawHero(x, H - 14, hh() * 0.95, this.mv); foodIcon('box', x, this.by() + 14, 1.35)
        for (const q of this.it) if (q.f === 'st') { g.save(); g.translate(q.x, q.y); g.rotate(q.a + now * 2); poly('#5f6d72', -19, 4, -11, -15, 9, -17, 20, 0, 9, 16, -10, 15); poly('#8a999e', -11, -15, 9, -17, 2, -3); g.restore() } else foodIcon(q.f, q.x, q.y, 1.1)
      }
    },
    // قريش: وصل نجوم مجموعة حقيقية لتهتدي القافلة
    106: {
      gx: () => R.W / 2, gyy: () => max(R.H * 0.68, R.O.length ? min(R.H - 34, R.O[0].y + R.O[0].h / 2 + 46) : 0),
      cap: 45,
      enter() { this.st = []; this.nx = 0; this.ks = -1; this.aim = null; this.drag = false; this.go = 0; this.fl = 0; this.end = 0; this.sky = null; this.que = [0, ...[1, 2, 3].sort(() => Math.random() - 0.5)]; if (!this.que.slice(1, 3).includes(1)) this.que = [0, 1, ...this.que.filter((i) => i > 1)] },
      fun() {
        const s = (this.sky = SKY[this.que[0]]); this.que.push(this.que.shift()); this.nx = 0; this.ks = -1; this.end = 0
        const y0 = R.H < 500 ? 104 : 200, y1 = R.H * (R.H < 500 ? 0.74 : 0.64); this.st = place(s, R.W * 0.1, R.W * 0.9, y0, y1).map((p) => ({ ...p, on: 0 })); left(this.st.length)
      },
      busy() { return this.end > 0 && R.now < this.end },
      clear() { this.st = []; this.sky = null; this.end = 0 },
      hit(i, soft) { const s = this.st[i]; if (!s || s.on) return; if (i !== this.nx) { if (!soft) { S.bad(); s.sh = 0.4 } return } s.on = 0.01; this.nx++; this.go = 1.4; burst(s.x, s.y, 12); if (this.nx === this.st.length) { S.good(); this.end = R.now + 5.2 } got1() },
      near(m = 34) { let b = -1, d = m; this.st.forEach((s, i) => { const q = hypot(s.x - ptr.x, s.y - ptr.y) - (i === this.nx ? 6 : 0); if (!s.on && q < d) { d = q; b = i } }); return b },
      ask(opts, top) { this.aim = null; this.fl = 0; this.drag = false; row(opts, (b) => top + b / 2 + 6) },
      tap(c) { if (R.choose && !this.aim) { this.aim = c; this.fl = 0; S.hop() } },
      down(e) { if (R.O.length) { this.drag = !onOpt(e) && hypot(ptr.x - this.gx(), ptr.y - this.gyy()) < 100; return } if (this.end) { if (this.end - R.now < 3.4) this.end = R.now; return } this.hit(this.near()) },
      move() { if (R.O.length) { const c = this.drag && R.choose && R.O.find((c) => inside(c, ptr.x, ptr.y, -6)); if (c) { this.drag = false; this.go = 1.4; pickC(c) } } else if (ptr.down) this.hit(this.near(22), true) },
      up() { const c = this.drag && R.choose && R.O.find((c) => inside(c, ptr.x, ptr.y, 14)); this.drag = false; if (c) { this.go = 1.4; pickC(c) } },
      step(dt) { this.go = max(0, this.go - dt); if (this.go) R.dist += 70 * dt; for (const s of this.st) { if (s.on) s.on = min(1, s.on + dt * 4); s.sh = max(0, (s.sh || 0) - dt) } if (this.aim) { this.fl += dt * 3; if (this.fl >= 1) { const c = this.aim; this.aim = null; this.go = 1.4; if (R.choose) pickC(c) } } },
      draw(k) {
        const { W, H, now, L } = R, y = H * 0.82; sky(k * 0.3, false); g.fillStyle = 'rgba(8,28,48,.45)'; g.fillRect(0, 0, W, H); hill(y - H * 0.03, H * 0.06, 160, 0.3, mix('#30495a', '#c79a63', k * 0.7)); hill(y + H * 0.03, H * 0.03, 110, 0.7, mix('#4a5a60', '#dcb478', k * 0.7)); g.fillStyle = mix('#445359', '#e0ba7c', k * 0.7); g.fillRect(0, H * 0.9, W, H)
        for (const [i, q] of [0.7, 0.42, 0.14].entries()) drawCamel(W * q, H - 14, hh() * (i ? 0.78 : 0.92), i === 0, this.go > 0)
        const c = this.sky, st = this.st, ln = (a, b, dash) => { if (dash) g.setLineDash([3, 11]); line('#ffe59a44', dash ? 5 : 11, a.x, a.y, b.x, b.y); line('#ffe59a', 3.5, a.x, a.y, b.x, b.y); g.setLineDash([]) }
        g.textAlign = 'center'; g.textBaseline = 'middle'; const font = (n) => (g.font = `800 ${n}px 'Baloo Bhaijaan 2',system-ui,sans-serif`)
        if (c) {
          for (let i = 1; i < this.nx; i++) ln(st[i - 1], st[i], c.dash?.includes(i)); if (this.end) for (const [a, b] of c.close || []) ln(st[a], st[b])
          if (this.nx && ptr.down && !this.end) line('#ffe59a77', 4, st[this.nx - 1].x, st[this.nx - 1].y, ptr.x, ptr.y)
          st.forEach((s, i) => { const big = c.names[i], x = s.x + sin(now * 55) * (s.sh || 0) * 18, r = (big ? 21 : 15) + sin(now * 3 + i) * 1.2; glow(x, s.y, big ? 56 : 38, s.on ? 0.75 : 0.25); if (i === this.nx) { const q = (now * 0.9) % 1; g.strokeStyle = `rgba(255,201,60,${1 - q})`; g.lineWidth = 3; g.beginPath(); g.arc(x, s.y, r + q * 18, 0, 7); g.stroke() } star(x, s.y, r + 3, s.on ? '#ffc93c' : '#cfe0e6'); if (!this.end) { g.fillStyle = '#12303b'; font(big ? 15 : 13); g.fillText(i + 1, x, s.y + 1.5) } if (i === this.ks && !s.on) { g.strokeStyle = '#ffc93c'; g.lineWidth = 4; g.beginPath(); g.arc(x, s.y, 28, 0, 7); g.stroke() } })
          if (this.end) {
            st.forEach((s, i) => { const n = c.names[i]; if (!n) return; font(16); const w = g.measureText(n[L]).width / 2 + 8; g.fillStyle = '#ffe59a'; g.direction = L ? 'ltr' : 'rtl'; g.fillText(n[L], clampN(s.x, w, W - w), s.y + (c.under?.includes(i) ? 36 : -36)) })
            // الشرح: لوحة في الأسفل، والسطور تتقسم حسب العرض
            font(17); g.direction = L ? 'ltr' : 'rtl'; const mw = min(W - 28, 560), out = ['']; for (const w of c.say[L].split(' ')) { const t = (out.at(-1) + ' ' + w).trim(); if (g.measureText(t).width > mw - 32) out.push(w); else out[out.length - 1] = t }
            const bh = out.length * 25 + 20, by = H - bh - 12; strip(W / 2 - mw / 2, by, mw, bh, '#fffaf0', 18); g.fillStyle = '#12303b'; out.forEach((t, i) => g.fillText(t, W / 2, by + 23 + i * 25))
          }
        }
        if (R.O.length) { const x = this.gx(), z = this.gyy(), c = this.aim ?? R.O.find((c) => c.hit); if (c) { const f = this.aim ? this.fl : 1; line('#ffe59a', 6, x, z, x + (c.x - x) * f, z + (c.y + c.h / 2 - z) * f) } else if (this.drag) line('#ffe59a', 6, x, z, ptr.x, ptr.y); glow(x, z, 84, 0.7); star(x, z, 30 + sin(now * 4) * 3, '#ffc93c') }
      }
    }
  }
  // ===== النجوم =====
  // [المطلع المستقيم بالساعات، الميل بالدرجات] للنجوم حول القطب، فالأشكال كما تُرى في السماء
  const P0 = ['النجم القطبي', 'Polaris'], POLE = [2.53, 89.26]
  const SKY = [
    { sky: [[13.79, 49.3], [13.4, 54.9], [12.9, 56], [12.26, 57], [11.9, 53.7], [11.03, 56.4], [11.06, 61.75], POLE], close: [[3, 6]], dash: [7], names: { 7: P0 }, say: ['الدب الأكبر، وسمّاه العرب «بنات نعش». النجمتان 6 و7 تشيران إلى النجم القطبي في الشمال، جهة الشام', 'The Big Dipper. Stars 6 and 7 point to Polaris in the north, the way to Sham'] },
    // حزام الجوزاء ثم الشعرى ثم سهيل: الاتجاهات صحيحة والمسافات مقرّبة
    { xy: [[6.2, 0], [4.6, 0.9], [3, 1.8], [-2.2, 5], [0.4, 10]], names: { 1: ['حزام الجوزاء', "Orion's Belt"], 3: ['الشِّعرى', 'Sirius'], 4: ['سهيل', 'Canopus (Suhayl)'] }, under: [1], dash: [3, 4], say: ['حزام الجوزاء يشير إلى الشِّعرى، ثم نجد سهيلًا في الجنوب، جهة اليمن', "Orion's Belt points to Sirius. Then we find Suhayl in the south, the way to Yemen"] },
    { sky: [[1.91, 63.7], [1.43, 60.2], [0.945, 60.7], [0.675, 56.5], [0.153, 59.15], POLE], dash: [5], names: { 5: P0 }, say: ['ذات الكرسي. إذا غاب الدب الأكبر، ساعدت المسافر على إيجاد النجم القطبي', 'Cassiopeia. When the Big Dipper is low, it helps travellers find Polaris'] },
    { sky: [[16.29, 75.75], [15.345, 71.8], [14.845, 74.15], [15.73, 77.8], [16.77, 82], [17.54, 86.6], POLE], close: [[0, 3]], names: { 6: P0 }, say: ['الدب الأصغر. في طرف ذيله النجم القطبي الذي يدل على الشمال', 'The Little Dipper. At the end of its tail is Polaris, which shows the north'] }
  ]
  // يلف الشكل حتى يملأ المكان، والنجم القطبي في الأعلى
  function place(s, x0, x1, y0, y1) {
    const base = s.xy ?? s.sky.map(([ra, d]) => [(90 - d) * cos((ra * PI) / 12), -(90 - d) * sin((ra * PI) / 12)]); let best
    for (let q = 0; q < (s.xy ? 1 : 36); q++) {
      const a = (q * PI) / 18, p = base.map(([x, y]) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)]), xs = p.map((v) => v[0]), ys = p.map((v) => v[1]), w = max(...xs) - min(...xs), h = max(...ys) - min(...ys), k = min((x1 - x0) / w, (y1 - y0) / h)
      if (s.sky && ys.at(-1) > min(...ys) + h * 0.3) continue
      if (!best || k > best.k) best = { k, p, mx: (max(...xs) + min(...xs)) / 2, my: (max(...ys) + min(...ys)) / 2 }
    }
    return best.p.map(([x, y]) => ({ x: (x0 + x1) / 2 + (x - best.mx) * best.k, y: (y0 + y1) / 2 + (y - best.my) * best.k }))
  }

  // ===== ألعاب النصف الأول الجديدة =====
  const sack = (x, y, w, s = 1) => { const c = ['#5aa46a', '#3f86b8', '#c8603a'][w - 1], r = (13 + w * 6) * s; g.fillStyle = c; g.beginPath(); g.moveTo(x - r * 0.35, y - r * 1.5); g.quadraticCurveTo(x - r * 1.25, y - r * 0.4, x - r * 0.85, y); g.quadraticCurveTo(x, y + r * 0.22, x + r * 0.85, y); g.quadraticCurveTo(x + r * 1.25, y - r * 0.4, x + r * 0.35, y - r * 1.5); g.fill(); poly(c, x - r * 0.55, y - r * 1.95, x + r * 0.55, y - r * 1.95, x + r * 0.3, y - r * 1.45, x - r * 0.3, y - r * 1.45); line('#f3d9a6', 4 * s, x - r * 0.38, y - r * 1.48, x + r * 0.38, y - r * 1.48); g.fillStyle = '#ffffff30'; g.beginPath(); g.ellipse(x - r * 0.4, y - r * 0.75, r * 0.2, r * 0.4, 0.3, 0, 7); g.fill() }
  const G1 = {
    // الماعون: دراجة توصل السلال إلى البيوت المضيئة
    107: {
      cap: 24, bx: () => R.W * (R.O.length ? 0.5 : 0.3), gy: () => R.H * 0.7,
      enter() { this.hs = []; this.on = false; this.v = 0; this.wave = 0; this.sl = []; this.aim = null; this.x = R.W * 0.3; this.n = 0; hero.hop = 0 },
      gap: () => clampN(R.W * 0.5, 190, 300),
      fun(n) { left(n); this.wave++; this.on = true; this.n = 0; this.hs = []; for (let x = R.W * 0.75; x < R.W + this.gap() * 2; x += this.gap()) this.add(x) },
      add(x) { const need = this.n++ === 0 || (!this.hs.at(-1)?.need && !this.hs.at(-2)?.need) || Math.random() < 0.6; this.hs.push({ x, need: need ? (this.wave > 1 && Math.random() < 0.35 ? 2 : 1) : 0, i: this.n, f: Math.floor(Math.random() * 4), ok: 0 }) },
      busy() { return this.sl.length > 0 }, clear() { this.on = false; this.hs = []; this.sl = [] },
      ask(opts, top) { this.aim = null; this.sl = []; mk(opts, 'home', colsAt(0)); const b = max(R.H < 500 ? 84 : 140, ...R.O.map((c) => c.h)); for (const c of R.O) { c.h = b; c.el.style.height = b + 'px'; c.y = max(top + b / 2 + 34, this.gy() - b / 2 + 4) } },
      tap(c) { if (R.choose && !this.aim) this.aim = c },
      down(e) { if (!R.O.length && this.on) this.give() },
      give() { const h = this.hs.filter((h) => h.need > 0 && abs(h.x - this.x) < 52)[0]; if (!h) { S.bad(); this.sh = 0.3; return } if (R.left <= 0) return; h.need--; h.ok = 0.01; this.sl.push({ x: this.x, y: this.gy() + 52, h, t: 0 }); burst(h.x, this.gy() - 30, 12); hero.cheer = 0.4; got1() },
      step(dt) {
        const { W } = R; this.sh = max(0, (this.sh || 0) - dt); this.v = this.on ? max(W * 0.3, 165) * (1 + this.wave * 0.12) : 0; R.dist += this.v * dt; for (const h of this.hs) { h.x -= this.v * dt; if (h.ok) h.ok = min(1, h.ok + dt * 2) } this.hs = this.hs.filter((h) => h.x > -90); if (this.on && this.hs.length && this.hs.at(-1).x < W + this.gap()) this.add(this.hs.at(-1).x + this.gap())
        this.sl = this.sl.filter((q) => { q.t += dt * 2.4; return q.t < 1 })
        const to = this.aim ?? R.O[R.sel], tx = to ? to.x : this.bx(); this.mv = this.on || abs(tx - this.x) > 3; this.x += clampN(tx - this.x, -W * 1.3 * dt, W * 1.3 * dt)
        const a = this.aim; if (a && abs(a.x - this.x) < 4) { this.at = (this.at || 0) + dt * 2.6; if (this.at >= 1) { this.aim = null; this.at = 0; pickC(a) } } else this.at = 0
      },
      draw(k) {
        const { W, H, now } = R, y = this.gy(); sky(0.05 + k * 0.95); hill(y - H * 0.07, H * 0.06, 200, 0.15, mix('#1a4c5c', '#a5d2c4', k)); g.fillStyle = mix('#1d4b48', '#86c06b', k); g.fillRect(0, y - 6, W, H); g.fillStyle = mix('#3a565c', '#d9d3c4', k); g.fillRect(0, y + 22, W, H < 500 ? 80 : 104); props(y, 1, 80, (u) => strip(u, y + (H < 500 ? 84 : 112), 36, 5, '#ffffff66', 2))
        const s = clampN(H * 0.0021, 0.9, 1.45)
        for (const h of this.hs) {
          if (h.need) glow(h.x, y - 45 * s, 100 * s, 0.4); house(h.x, y + 6, s, max(k, 0.2), h.i, h.need || h.ok ? 1 : 0)
          if (h.need) { const by = y - 172 * s + sin(now * 3 + h.i) * 4, r = 27; g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(h.x, by, r, 0, 7); g.fill(); poly('#fffaf0', h.x - 8, by + r - 4, h.x + 8, by + r - 4, h.x, by + r + 11); foodIcon(h.f, h.x - (h.need > 1 ? 7 : 0), by, h.need > 1 ? 0.55 : 0.75); if (h.need > 1) { g.fillStyle = '#d9512c'; g.beginPath(); g.arc(h.x + 17, by + 13, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "800 14px 'Baloo Bhaijaan 2',sans-serif"; g.fillText(2, h.x + 17, by + 14.5) } if (abs(h.x - this.x) < 52) strip(h.x - 34, y + 13, 68, 9, '#ffc93c', 4) }
          else if (h.ok) { line('#ffc93c', 7, h.x - 14, y - 150 * s, h.x - 3, y - 138 * s, h.x + 17, y - 164 * s); foodIcon('box', h.x + 30, y + 2, 0.55) }
        }
        for (const q of this.sl) { const t = 1 - (1 - q.t) ** 2; foodIcon('box', q.x + (q.h.x + 30 - q.x) * t, q.y + (y + 2 - q.y) * t, 0.75 - 0.2 * t) }
        const x = this.x + sin(now * 55) * (this.sh || 0) * 14, yb = min(H - 12, y + (H < 500 ? 76 : 96)); if (this.at) { const c = this.aim; foodIcon('box', x, yb - 40 + (c.y + c.h / 2 - yb + 30) * this.at, 0.8) }
        drawBike(x, yb, hh() * 1.02, this.mv)
      }
    },
    // قريش: تحميل الجمل بالتوازن
    106: {
      cap: 40, cx: () => R.W / 2, gy: () => R.H - 26, sc: () => clampN((R.O.length ? min(R.H * 0.3, R.H - (R.O[0].y + R.O[0].h / 2) - 50) : R.H * 0.42) / 210, 0.5, 1.7),
      enter() { this.sd = [[], []]; this.q = []; this.t = 0; this.tv = 0; this.wave = 0; this.on = false; this.fly = null; this.fall = []; this.aim = null; this.drag = null; this.sea = this.sea0 = 0 },
      fun(n) { left(n); this.wave++; this.on = true; this.sea = this.wave % 2 ? 0 : 1; this.sd = [[], []]; this.fall = []; this.fly = null; this.q = []; this.fill() },
      d() { const s = (a) => a.reduce((x, y) => x + y, 0); return s(this.sd[1]) - s(this.sd[0]) },
      lim() { return this.wave > 1 ? 3 : 4 },
      // الكيس القادم له دائمًا مكان صحيح
      fill() { if (!this.q.length) { const m = this.lim() - 1 + abs(this.d()); this.q.push(min(m, 1 + Math.floor(Math.random() * 3), 3)) } },
      busy() { return !!this.fly || (this.done1 || 0) > R.now }, clear() { this.on = false; this.q = []; this.fly = null },
      ask(opts, top) { this.on = false; this.sd = [[], []]; this.fall = []; this.aim = null; this.drag = null; row(opts, (b) => top + b / 2 + 6, 'bagcard') },
      put(i) { if (!this.on || this.fly || !this.q.length || R.left <= 0) return; this.fly = { w: this.q.shift(), i, t: 0 }; S.hop() },
      tap(c) { if (R.choose && !this.aim && !(R.now < this.nc)) { this.aim = c; c.t0 = 0 } }, // nc: نقرة تأتي بعد سحب لم يكتمل
      down(e) { if (R.O.length) { this.drag = R.O.find((c) => inside(c, ptr.x, ptr.y)) ?? null; if (this.drag) { this.drag.gx = ptr.x; this.drag.gy = ptr.y; this.drag.hx = this.drag.x } } else this.put(ptr.x < R.W / 2 ? 0 : 1) },
      move() { const c = this.drag; if (c && R.choose && !this.aim) { c.x = c.hx + ptr.x - c.gx; c.dy = ptr.y - c.gy } },
      up() { const c = this.drag; this.drag = null; if (!c || !R.choose || this.aim) return; if (c.y + (c.dy || 0) + c.h / 2 > this.gy() - 150 * this.sc() && hypot(ptr.x - c.gx, ptr.y - c.gy) > 40 && abs(c.x - this.cx()) < 170) { this.t0 = 0; pickC(c) } else if (hypot(ptr.x - c.gx, ptr.y - c.gy) > 12) { c.back = true; this.nc = R.now + 0.15 } },
      step(dt) {
        const f = this.fly; if (f) { f.t += dt * 3.2; if (f.t >= 1) { this.sd[f.i].push(f.w); this.fly = null; if (abs(this.d()) >= this.lim()) { S.bad(); const w = this.sd[f.i].pop(); this.fall.push({ i: f.i, w, x: (f.i ? 1 : -1) * 66, y: -84, v: -120 }); this.tv += (f.i ? 1 : -1) * 1.6 } else { burst(this.cx() + (f.i ? 1 : -1) * 66 * this.sc(), this.gy() - 95 * this.sc(), 9); if (!this.d()) S.good(); got1(); if (R.left <= 0) this.done1 = R.now + 0.7 } if (this.on) this.fill() } }
        const to = clampN(this.d() * 0.075, -0.3, 0.3); this.tv += (to - this.t) * 60 * dt; this.tv *= 1 - min(1, dt * 5); this.t += this.tv * dt
        for (const q of this.fall) { q.v += 900 * dt; q.y += q.v * dt; q.x += (q.i ? 60 : -60) * dt } this.fall = this.fall.filter((q) => q.y < 40)
        this.sea0 += (this.sea - this.sea0) * min(1, dt * 1.5); R.season = this.sea0
        for (const c of R.O) if (c.back) { c.x += (c.hx - c.x) * min(1, dt * 12); c.dy = (c.dy || 0) * (1 - min(1, dt * 12)); if (abs(c.x - c.hx) < 1) { c.x = c.hx; c.dy = 0; c.back = false } }
        const a = this.aim; if (a) { a.t0 += dt * 2.4; a.x += (this.cx() - a.x) * min(1, dt * 9); a.dy = (a.dy || 0) + (this.gy() - 140 * this.sc() - a.h / 2 - a.y - (a.dy || 0)) * min(1, dt * 9); if (a.t0 >= 1) { this.aim = null; pickC(a) } }
      },
      camel(k) {
        const s = this.sc(), { now } = R; g.save(); g.translate(this.cx(), this.gy()); g.fillStyle = 'rgba(8,30,38,.25)'; g.beginPath(); g.ellipse(0, 2, 62 * s, 9 * s, 0, 0, 7); g.fill(); g.scale(s, s)
        const c = '#d2a061', d = '#b5834a'; for (const [x, w] of [[-20, d], [20, d], [-13, c], [13, c]]) line(w, 11, x, -58, x + this.t * 14, -30, x, -4)
        for (const q of this.fall) sack(q.x, q.y, q.w)
        g.translate(0, -58); g.rotate(this.t); g.fillStyle = d; g.beginPath(); g.ellipse(0, -50, 25, 32, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, -16, 38, 32, 0, 0, 7); g.fill()
        poly('#c8452f', -36, -36, 36, -36, 44, -6, -44, -6); poly('#ffc93c', -42, -14, 42, -14, 44, -7, -44, -7); line('#7d5433', 6, -74, -38, 74, -38)
        for (const i of [0, 1]) { const x = i ? 66 : -66; line('#7d5433', 3, x - 20, -38, x - 24, -2); line('#7d5433', 3, x + 20, -38, x + 24, -2); let y = 0; this.sd[i].forEach((w, j) => { sack(x + (j % 2 ? 9 : -9), y, w, 0.9); if (j % 2) y -= 20 }); g.fillStyle = '#8b6238'; g.beginPath(); g.roundRect(x - 34, -6, 68, 17, 6); g.fill(); line('#a87b4a', 3, x - 28, 1, x + 28, 1) }
        const n = sin(now * 2) * 2; line(c, 17, 0, -20, 0, -46, n, -78); g.fillStyle = c; g.beginPath(); g.ellipse(n, -88, 15, 19, 0, 0, 7); g.fill(); for (const e of [-1, 1]) { g.beginPath(); g.ellipse(n + e * 16, -99, 7, 3.6, e * -0.5, 0, 7); g.fill() }; g.fillStyle = '#e6c18a'; g.beginPath(); g.ellipse(n, -78, 11, 9, 0, 0, 7); g.fill(); g.fillStyle = '#2b1c10'; const bl = now % 3 < 0.12 ? 0.4 : 2.6; for (const e of [-7, 7]) { g.beginPath(); g.ellipse(n + e, -92, 2.6, bl, 0, 0, 7); g.fill() } for (const e of [-4, 4]) { g.beginPath(); g.arc(n + e, -78, 1.4, 0, 7); g.fill() } line('#c8452f', 3, n - 13, -84, n + 13, -84); g.restore()
      },
      draw(k) {
        const { W, H, now } = R, q = this.sea0, y = H * 0.72, s = this.sc(), cx = this.cx(); sky(0.25 + k * 0.75); g.fillStyle = `rgba(150,176,200,${0.55 * (1 - q)})`; g.fillRect(0, 0, W, H); if (q < 0.95) { g.globalAlpha = 1 - q; for (let n = 0; n < W / 190 + 2; n++) puff(((n * 190 - now * 12) % (W + 380) + W + 380) % (W + 380) - 190, H * (0.16 + (n % 2) * 0.1), 1.1, '#a9b8c2'); g.globalAlpha = 1 }
        hill(y - H * 0.03, H * 0.06, 150, 0, mix('#7c8a90', '#f0cf9a', q * 0.6 + 0.4 * k)); g.fillStyle = mix('#77756c', '#eecb87', 0.35 + 0.35 * q + 0.3 * k); g.fillRect(0, y, W, H); palm(W * 0.08, y + 24, 0.85, '#8a5a33', '#4c9a50'); palm(W * 0.93, y + 18, 0.75, '#8a5a33', '#4c9a50'); rain(1 - q)
        this.camel(k); if (W > 520) drawHero(cx - 190 * s, H - 18, hh() * 0.95, false)
        if (this.on || this.fly) { const by = this.gy() - 250 * s, bob = sin(now * 3) * 3; if (this.q.length && !this.fly) { glow(cx, by - 20, 80, 0.45); sack(cx, by + bob, this.q[0], 1.25); for (const d of [-1, 1]) { const a = cx + d * 62, m = sin(now * 5) * 4 * d; line('#ffc93c', 7, a, by - 22, a + d * 30 + m, by - 22); line('#ffc93c', 7, a + d * 18 + m, by - 34, a + d * 32 + m, by - 22, a + d * 18 + m, by - 10) } }
          const f = this.fly; if (f) { const t = f.t, x1 = cx + (f.i ? 66 : -66) * s; sack(cx + (x1 - cx) * t, by + (this.gy() - 62 * s - by) * t - sin(t * PI) * 40, f.w, 1.25 + (0.9 * s - 1.25) * t) } }
      }
    }
  }
  const K1 = {
    107: { press(dx) { if (dx && R.O.length) moveSel(dx, 0) }, fire() { R.O.length ? tapSel() : G1[107].on && G1[107].give() } },
    106: { press(dx) { if (dx) R.O.length ? moveSel(dx, 0) : G1[106].put(dx > 0 ? 1 : 0) }, fire: tapSel }
  }
  function left(n) { R.left = n }

  const K2 = {
    113: { move(dx, dy, dt) { if (!G2[113].pull) { G2[113].a = clampN(G2[113].a + dx * 1.5 * dt, -PI + 0.12, -0.12); G2[113].show = R.now + 1.5 } }, fire() { G2[113].show = R.now + 1; G2[113].shoot() } },
    114: { move(dx, dy, dt) { if (!R.O.length) { ptr.used = false; G2[114].a = clampN(G2[114].a + dx * 3.6 * dt, -PI, 0) } }, press(dx) { if (dx && R.O.length) moveSel(dx, 0) }, fire: tapSel },
    112: { fire() { G2[112].flash() } },
    111: { move(dx, dy, dt) { const G = G2[111], v = max(R.W, R.H) * 0.62 * dt; G.kb = true; ptr.used = false; G.bx = clampN(G.bx + dx * v, 14, R.W - 14); G.by = clampN(G.by + dy * v, 90, R.H - 20) }, stop() { G2[111].kb = false } },
    110: { move(dx, dy, dt) { const G = G2[110]; if (R.O.length) { ptr.used = true; G.aim = null; ptr.x = clampN(G.x + dx * R.W * 0.12, 20, R.W - 20) } }, stop() { if (R.O.length) ptr.x = G2[110].x }, fire() { G2[110].release() } },
    109: { press(dx, dy) { if (dy < 0) G2[109].jump() }, fire() { G2[109].jump() } },
    108: { press(dx, dy) { const G = G2[108]; if (R.O.length) return moveSel(dx, 0); if (!G.gr) return; if (G.kc == null) G.kc = G.c0; else { const c = clampN((G.kc % 3) + dx, 0, 2), r = clampN(Math.floor(G.kc / 3) + dy, 0, 2); G.kc = r * 3 + c } }, fire() { const G = G2[108]; if (R.O.length) return tapSel(); if (G.kc == null) G.kc = G.c0; else G.rotate(G.kc) } },
    107: { move(dx, dy, dt) { if (!R.O.length) ptr.x = clampN(G2[107].bx + dx * R.W * 0.1, 40, R.W - 40) }, stop() { if (!R.O.length) ptr.x = G2[107].bx }, press(dx) { if (dx && R.O.length) moveSel(dx, 0) }, fire: tapSel },
    106: {
      press(dx, dy) { const G = G2[106]; if (R.O.length) return moveSel(dx, dy); const at = G.st[G.ks]; if (!at) { G.ks = G.st.findIndex((s) => !s.on); return } const n = G.st.map((s, i) => [i, dx ? (s.x - at.x) * dx : (s.y - at.y) * dy, dx ? abs(s.y - at.y) : abs(s.x - at.x)]).filter((q) => q[1] > 6).sort((a, b) => a[1] + a[2] * 1.4 - b[1] - b[2] * 1.4)[0]; if (n) { G.ks = n[0]; S.hop() } },
      fire() { if (R.O.length) return tapSel(); G2[106].hit(G2[106].ks) }
    }
  }
  const HELP2 = {
    113: ['السهمان للتوجيه، ومفتاح المسافة للإطلاق', 'Left and right to aim, Space to launch'],
    114: ['السهمان يمينًا ويسارًا، ومفتاح المسافة للاختيار', 'Left and right arrows, Space to choose'],
    112: ['مفتاح المسافة', 'Space'],
    111: ['الأسهم تحرّك المكنسة', 'Arrows move the broom'],
    110: ['السهمان لتحريك الرافعة، ومفتاح المسافة لوضع الحجر', 'Left and right move the crane, Space drops the stone'],
    109: ['مفتاح المسافة للقفز', 'Space to jump'],
    108: ['الأسهم للتنقل، ومفتاح المسافة لإدارة القناة أو الاختيار', 'Arrows to move, Space to turn a channel or choose'],
    107: ['السهمان لتحريك السلة، ومفتاح المسافة للاختيار', 'Left and right move the basket, Space to choose'],
    106: ['الأسهم للتنقل، ومفتاح المسافة للاختيار', 'Arrows to move, Space to choose']
  }
  return { G1, K1, G2, K2, HELP2 }
}
