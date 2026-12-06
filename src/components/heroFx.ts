import { clamp, range, smooth } from '../lib/motion'

/* ------------------------------------------------------------------ */
/* Pre-rendered sprites: drawing images is far cheaper than shadowBlur  */
/* or per-particle gradients, and keeps the hero smooth on weak devices */
/* ------------------------------------------------------------------ */

type Sprites = { drop: HTMLCanvasElement; spray: HTMLCanvasElement; bubble: HTMLCanvasElement; foam: HTMLCanvasElement; glow: HTMLCanvasElement }
let sprites: Sprites | null = null

function sprite(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d')!, size)
  return c
}

export function getSprites(): Sprites {
  if (sprites) return sprites
  const drop = sprite(64, (g, s) => {
    const r = g.createRadialGradient(s * 0.42, s * 0.4, 0, s / 2, s / 2, s / 2)
    r.addColorStop(0, 'rgba(232,255,170,0.98)')
    r.addColorStop(0.55, 'rgba(160,240,48,0.9)')
    r.addColorStop(0.9, 'rgba(84,168,8,0.78)')
    r.addColorStop(1, 'rgba(84,168,8,0)')
    g.fillStyle = r
    g.fillRect(0, 0, s, s)
    g.fillStyle = 'rgba(255,255,255,0.9)'
    g.beginPath()
    g.ellipse(s * 0.36, s * 0.33, s * 0.11, s * 0.08, -0.6, 0, Math.PI * 2)
    g.fill()
  })
  // carbonation bubble: near-clear body, thin bright rim, specular on top, refraction shade below
  const bubble = sprite(32, (g, s) => {
    const c = s / 2
    const body = g.createRadialGradient(c, c, 0, c, c, c)
    body.addColorStop(0, 'rgba(255,255,255,0.05)')
    body.addColorStop(0.72, 'rgba(240,255,220,0.1)')
    body.addColorStop(0.88, 'rgba(240,255,220,0.5)')
    body.addColorStop(1, 'rgba(240,255,220,0)')
    g.fillStyle = body
    g.fillRect(0, 0, s, s)
    g.fillStyle = 'rgba(28,80,0,0.2)'
    g.beginPath()
    g.ellipse(c, c + s * 0.12, s * 0.3, s * 0.2, 0, 0, Math.PI)
    g.fill()
    g.fillStyle = 'rgba(255,255,255,0.95)'
    g.beginPath()
    g.ellipse(s * 0.36, s * 0.32, s * 0.1, s * 0.065, -0.7, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(255,255,235,0.45)'
    g.beginPath()
    g.arc(s * 0.64, s * 0.7, s * 0.045, 0, Math.PI * 2)
    g.fill()
  })
  // spray droplet: clear lens with a darker refracting rim, bright specular and focused caustic
  const spray = sprite(48, (g, s) => {
    const c = s / 2
    const r = g.createRadialGradient(c, c, 0, c, c, c)
    r.addColorStop(0, 'rgba(236,255,196,0.32)')
    r.addColorStop(0.6, 'rgba(196,250,100,0.42)')
    r.addColorStop(0.86, 'rgba(104,190,14,0.78)')
    r.addColorStop(1, 'rgba(104,190,14,0)')
    g.fillStyle = r
    g.fillRect(0, 0, s, s)
    g.fillStyle = 'rgba(255,255,255,0.95)'
    g.beginPath()
    g.ellipse(s * 0.36, s * 0.34, s * 0.11, s * 0.075, -0.6, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = 'rgba(255,255,220,0.55)'
    g.beginPath()
    g.ellipse(s * 0.62, s * 0.68, s * 0.08, s * 0.05, 0.5, 0, Math.PI * 2)
    g.fill()
  })
  const foam = sprite(48, (g, s) => {
    const r = g.createRadialGradient(s * 0.45, s * 0.42, 0, s / 2, s / 2, s / 2)
    r.addColorStop(0, 'rgba(252,255,240,0.95)')
    r.addColorStop(0.5, 'rgba(236,255,205,0.6)')
    r.addColorStop(1, 'rgba(220,255,170,0)')
    g.fillStyle = r
    g.fillRect(0, 0, s, s)
  })
  const glow = sprite(64, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    r.addColorStop(0, 'rgba(235,255,180,1)')
    r.addColorStop(0.22, 'rgba(190,255,90,0.75)')
    r.addColorStop(1, 'rgba(157,255,30,0)')
    g.fillStyle = r
    g.fillRect(0, 0, s, s)
  })
  sprites = { drop, spray, bubble, foam, glow }
  return sprites
}

export function drawSprite(g: CanvasRenderingContext2D, s: HTMLCanvasElement, x: number, y: number, r: number, a: number) {
  if (a <= 0.01 || r <= 0.2) return
  g.globalAlpha = Math.min(1, a)
  g.drawImage(s, x - r, y - r, r * 2, r * 2)
  g.globalAlpha = 1
}

/** Flying droplet stretched along its velocity (motion streak). Pass the canvas DPR as k; resets nothing. */
export function drawStreak(g: CanvasRenderingContext2D, k: number, x: number, y: number, vx: number, vy: number, r: number, a: number) {
  if (a <= 0.01 || r <= 0.15) return
  const sp = Math.hypot(vx, vy)
  const st = 1 + Math.min(2.4, sp / 450)
  const c = sp > 1 ? vx / sp : 1
  const s = sp > 1 ? vy / sp : 0
  g.setTransform(k * c, k * s, -k * s, k * c, k * x, k * y)
  g.globalAlpha = Math.min(1, a)
  g.drawImage(getSprites().spray, -r * st, -r, 2 * r * st, 2 * r)
  g.globalAlpha = 1
}

/* ------------------------------------------------------------------ */
/* Pour stream + carbonated fill                                       */
/* ------------------------------------------------------------------ */

type Bubble = { x: number; y: number; r: number; v: number; ph: number; w: number; z?: number; m?: number }
type Foam = { x: number; vx: number; r: number; life: number; max: number }

export type StreamIn = {
  mouthX: number
  mouthY: number
  ax: number
  ay: number
  flow: number
  level: number
  t: number
  scale: number
  vh: number
  surfaceAt: (x: number) => number
}

export type LiquidIn = {
  vw: number
  vh: number
  t: number
  dt: number
  scale: number
  baseY: number
  flow: number
  impactX: number
  impactW: number
  surfaceAt: (x: number) => number
  /** extra drawing clipped to the liquid body (word mark, ripples) */
  inside?: () => void
}

export class LiquidFx {
  vw = 0
  vh = 0
  scale = 1
  q = 1
  bubbles: Bubble[] = []
  fizz: Bubble[] = []
  plume: Bubble[] = []
  foam: Foam[] = []
  head: { x: number; r: number; ph: number }[] = []
  columns: number[] = []

  resize(vw: number, vh: number, scale: number, q: number) {
    this.vw = vw
    this.vh = vh
    this.scale = scale
    this.q = q
    // carbonation rises from a handful of nucleation points, plus free bubbles
    this.columns = Array.from({ length: 7 }, () => Math.random() * vw)
    this.bubbles = Array.from({ length: Math.round(64 * q) }, () => this.spawnBubble(true))
    this.fizz = Array.from({ length: Math.round(110 * q) }, () => ({
      x: Math.random() * vw,
      y: Math.random() * vh,
      r: 0.6 + Math.random() * 0.9,
      v: 40 + Math.random() * 90,
      ph: Math.random() * 6.28,
      w: 0,
    }))
    const heads = Math.max(1, Math.round((vw / 11) * q))
    this.head = Array.from({ length: heads }, (_, i) => ({
      x: (i / heads) * (vw + 40) - 20 + Math.random() * 8,
      r: (2 + Math.random() * 4.5) * scale * 1.6,
      ph: Math.random() * 6.28,
    }))
    this.plume = []
    this.foam = []
  }

  private spawnBubble(anywhere = false): Bubble {
    const col = Math.random() < 0.6
    const x = col ? this.columns[(Math.random() * this.columns.length) | 0] + (Math.random() - 0.5) * 14 : Math.random() * this.vw
    return {
      x,
      y: anywhere ? Math.random() * this.vh : this.vh + Math.random() * this.vh * 0.25,
      // wide size spread: lots of fine fizz, some medium, a few large beads
      r: (0.4 + Math.random() ** 2.2 * 3.6) * this.scale * 1.4,
      v: 20 + Math.random() * 40,
      ph: Math.random() * 6.28,
      w: 10 + Math.random() * 26,
      z: Math.random(),
      // terminal speed: bigger bubbles rise faster, with individual variation
      m: 0.55 + Math.random() * 0.9,
    }
  }

  /** Ballistic, translucent stream that thins as it accelerates. Returns where it hits the surface. */
  drawStream(g: CanvasRenderingContext2D, o: StreamIn) {
    const { mouthX, mouthY, ax, ay, flow, t, scale, vh } = o
    const S = getSprites()
    const v0 = 300 * scale
    const grav = 2200 * scale
    const maxS = 1.6 * flow
    const w0 = 12 * scale * (0.6 + 0.4 * flow)
    const L: number[] = []
    const R: number[] = []
    const C: number[] = []
    let impactX = -9999
    let impactW = 0
    for (let s = 0; s <= maxS; s += 0.01) {
      const x = mouthX + ax * v0 * s
      const y = mouthY + ay * v0 * s + 0.5 * grav * s * s
      const vx = ax * v0
      const vy = ay * v0 + grav * s
      const sp = Math.hypot(vx, vy) || 1
      const nx = -vy / sp
      const ny = vx / sp
      // varicose ripples grow downstream; continuity narrows the jet as it speeds up
      const ripple = 1 + Math.sin(s * 46 - t * 34) * 0.07 * Math.min(1, s * 3) + Math.sin(s * 19 - t * 21) * 0.045
      const lip = s < 0.035 ? 0.82 + s * 5 : 1
      const tip = flow < 1 ? clamp((maxS - s) / 0.05 + 0.4) : 1
      const hw = w0 * Math.sqrt(v0 / sp) * ripple * lip * tip
      const wob = Math.sin(s * 24 - t * 18) * 1.3 * scale
      const cx = x + nx * wob
      const cy = y + ny * wob
      L.push(cx + nx * hw, cy + ny * hw)
      R.push(cx - nx * hw, cy - ny * hw)
      C.push(cx, cy, nx, ny, hw)
      if (o.level > 0 && cy >= o.surfaceAt(cx)) {
        impactX = cx
        impactW = hw
        break
      }
      if (cy > vh + 30) break
    }
    const n = C.length / 5
    if (n < 4) return { impactX, impactW }

    const shape = (k: number) => {
      g.beginPath()
      for (let i = 0; i < n; i++) {
        const j = i * 5
        const x = C[j] + C[j + 2] * C[j + 4] * k
        const y = C[j + 1] + C[j + 3] * C[j + 4] * k
        if (i) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
      for (let i = n - 1; i >= 0; i--) {
        const j = i * 5
        g.lineTo(C[j] - C[j + 2] * C[j + 4] * k, C[j + 1] - C[j + 3] * C[j + 4] * k)
      }
      g.closePath()
    }
    const line = (k: number) => {
      g.beginPath()
      for (let i = 0; i < n; i++) {
        const j = i * 5
        const x = C[j] + C[j + 2] * C[j + 4] * k
        const y = C[j + 1] + C[j + 3] * C[j + 4] * k
        if (i) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
    }

    // soft outer halo in place of an expensive shadowBlur
    g.fillStyle = 'rgba(157,255,30,0.12)'
    shape(1.9)
    g.fill()
    // body: translucent lemon-lime
    const body = g.createLinearGradient(0, mouthY, 0, mouthY + vh * 0.8)
    body.addColorStop(0, 'rgba(218,255,128,0.95)')
    body.addColorStop(0.45, 'rgba(165,242,50,0.88)')
    body.addColorStop(1, 'rgba(118,214,18,0.86)')
    g.fillStyle = body
    shape(1)
    g.fill()
    // denser core gives the jet a cylindrical, refractive read
    g.fillStyle = 'rgba(70,150,0,0.2)'
    shape(0.42)
    g.fill()
    g.lineCap = 'round'
    g.lineJoin = 'round'
    // primary specular streak on the lit side
    g.strokeStyle = 'rgba(255,255,255,0.72)'
    g.lineWidth = Math.max(1.2, w0 * 0.17)
    line(0.5)
    g.stroke()
    // glints travelling down the jet
    g.setLineDash([16 * scale, 30 * scale])
    g.lineDashOffset = -t * 640 * scale
    g.strokeStyle = 'rgba(255,255,240,0.55)'
    g.lineWidth = Math.max(1, w0 * 0.12)
    line(-0.18)
    g.stroke()
    g.setLineDash([])
    // thin back rim
    g.strokeStyle = 'rgba(240,255,205,0.35)'
    g.lineWidth = 1
    line(-0.86)
    g.stroke()
    // bubbles riding inside the stream
    const count = Math.round(12 * this.q)
    for (let i = 0; i < count; i++) {
      const f = (i * 0.137 + t * 1.1) % 1
      const j = Math.min(n - 1, Math.floor(f * n)) * 5
      const off = Math.sin(i * 12.9) * 0.55
      drawSprite(g, S.bubble, C[j] + C[j + 2] * C[j + 4] * off, C[j + 1] + C[j + 3] * C[j + 4] * off, (1.2 + (i % 3) * 0.7) * scale * 1.4, 0.8)
    }
    // rounded leading edge while the pour is still reaching down
    if (flow < 1 && impactX < -9000) {
      const j = (n - 1) * 5
      drawSprite(g, S.drop, C[j], C[j + 1], C[j + 4] * 1.5 + 2, 1)
    }
    return { impactX, impactW }
  }

  drawLiquid(g: CanvasRenderingContext2D, o: LiquidIn) {
    const { vw, vh, t, dt, scale, baseY, surfaceAt } = o
    const S = getSprites()
    const path = new Path2D()
    const top = new Path2D()
    const step = 16
    path.moveTo(-10, surfaceAt(-10))
    top.moveTo(-10, surfaceAt(-10))
    for (let x = 0; x <= vw + step; x += step) {
      const y = surfaceAt(x)
      path.lineTo(x, y)
      top.lineTo(x, y)
    }
    path.lineTo(vw + step, vh + 10)
    path.lineTo(-10, vh + 10)
    path.closePath()

    // depth: bright just under the surface, deep green below
    const body = g.createLinearGradient(0, baseY - 20, 0, baseY + vh)
    body.addColorStop(0, '#c6ff52')
    body.addColorStop(0.22, '#a2f22a')
    body.addColorStop(0.6, '#74d40e')
    body.addColorStop(1, '#3f9800')
    g.fillStyle = body
    g.fill(path)

    g.save()
    g.clip(path)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-over'
    o.inside?.()

    // plunge plume: the jet drives a cloud of entrained gas under the impact
    if (o.impactX > -9000) {
      const ix = o.impactX
      const iy = surfaceAt(ix)
      const depth = vh * 0.3 * o.flow
      const wide = o.impactW * 4.5 + 18 * scale
      const pl = g.createRadialGradient(ix, iy, 0, ix, iy, depth)
      pl.addColorStop(0, 'rgba(250,255,235,0.62)')
      pl.addColorStop(0.35, 'rgba(232,255,190,0.26)')
      pl.addColorStop(1, 'rgba(230,255,190,0)')
      g.save()
      g.translate(ix, iy)
      g.scale(wide / depth, 1)
      g.translate(-ix, -iy)
      g.fillStyle = pl
      g.fillRect(ix - depth, iy - 4, depth * 2, depth + 4)
      g.restore()
      const spawn = Math.round(4 * this.q)
      for (let i = 0; i < spawn && this.plume.length < 90 * this.q; i++)
        this.plume.push({
          x: ix + (Math.random() - 0.5) * o.impactW * 3,
          y: iy + Math.random() * 10,
          r: (0.5 + Math.random() * 1.4) * scale * 1.4,
          v: -(120 + Math.random() * 260) * scale * 1.6,
          ph: Math.random() * 6.28,
          w: (Math.random() - 0.5) * 120 * scale,
        })
    }
    for (let i = this.plume.length - 1; i >= 0; i--) {
      const b = this.plume[i]
      b.v += 520 * scale * dt // buoyancy turns the dive around
      b.y -= b.v * dt
      b.x += b.w * dt
      b.w *= 0.97
      if (b.v > 0 && b.y < surfaceAt(b.x)) {
        this.plume.splice(i, 1)
        this.pop(b.x)
        continue
      }
      drawSprite(g, S.bubble, b.x, b.y, b.r, 0.85)
    }

    // carbonation: bubbles accelerate and grow as they rise, then pop at the head
    for (const b of this.bubbles) {
      const z = b.z ?? 1
      const vmax = (70 + (b.r / Math.max(scale, 0.2)) * 22) * (b.m ?? 1)
      b.v = Math.min(b.v + 80 * dt, vmax)
      b.y -= b.v * dt * Math.max(0.6, scale * 1.4) * (0.7 + 0.5 * z)
      // larger bubbles rise on a wider zig-zag (path instability), small ones almost straight
      const sway = 0.25 + b.r * 0.12
      b.x += Math.sin(t * (3 + b.r * 0.6) + b.ph) * b.w * dt * sway
      b.r += 0.12 * scale * dt
      if (b.y < surfaceAt(b.x) + b.r) {
        this.pop(b.x)
        Object.assign(b, this.spawnBubble())
        continue
      }
      // depth: near bubbles crisp and larger, far ones small and faint; slight squash as they grow
      const rr = b.r * (0.65 + 0.55 * z)
      const sq = Math.min(0.12, rr * 0.015)
      g.globalAlpha = 0.35 + 0.6 * z
      g.drawImage(S.bubble, b.x - rr * (1 + sq), b.y - rr * (1 - sq), rr * 2 * (1 + sq), rr * 2 * (1 - sq))
    }
    g.globalAlpha = 1
    g.fillStyle = 'rgba(255,255,240,0.55)'
    for (const f of this.fizz) {
      f.y -= f.v * dt
      if (f.y < baseY - 20) {
        f.y = vh + Math.random() * 40
        f.x = Math.random() * vw
      }
      g.fillRect(f.x + Math.sin(t * 4 + f.ph) * 1.5, f.y, f.r, f.r)
    }
    g.restore()

    // foamy head + meniscus
    if (baseY > -40) {
      g.lineJoin = 'round'
      g.strokeStyle = 'rgba(235,255,200,0.32)'
      g.lineWidth = 9 * scale * 1.6
      g.stroke(top)
      for (const h of this.head) {
        const r = h.r * (0.75 + 0.25 * Math.sin(t * 2.2 + h.ph))
        drawSprite(g, S.foam, h.x, surfaceAt(h.x) - r * 0.15, r, 0.85)
      }
      for (let i = this.foam.length - 1; i >= 0; i--) {
        const f = this.foam[i]
        f.life += dt
        if (f.life >= f.max) {
          this.foam.splice(i, 1)
          continue
        }
        f.x += f.vx * dt
        f.vx *= 0.96
        const k = 1 - f.life / f.max
        drawSprite(g, S.foam, f.x, surfaceAt(f.x) - f.r * 0.3, f.r * (0.6 + 0.4 * k), k)
      }
      g.strokeStyle = 'rgba(250,255,235,0.9)'
      g.lineWidth = 1.6
      g.stroke(top)
    }
  }

  /** pouring below the surface produces a rising column of bubbles instead of a jet */
  submergedPour(x: number, y: number, ax: number, ay: number, flow: number) {
    const n = Math.round(3 * this.q * flow)
    for (let i = 0; i < n && this.plume.length < 90 * this.q; i++)
      this.plume.push({
        x: x + (Math.random() - 0.5) * 8 * this.scale,
        y: y + (Math.random() - 0.5) * 6 * this.scale,
        r: (0.5 + Math.random() ** 2 * 2.6) * this.scale * 1.4,
        v: -(ay * 120 + Math.random() * 60) * this.scale,
        ph: Math.random() * 6.28,
        w: ax * 160 * this.scale + (Math.random() - 0.5) * 70 * this.scale,
      })
  }

  /** froth where bubbles break through and where the jet lands */
  pop(x: number, vx = 0) {
    if (this.foam.length > 140 * this.q) return
    this.foam.push({ x, vx: vx + (Math.random() - 0.5) * 30, r: (2 + Math.random() * 4) * this.scale * 1.6, life: 0, max: 0.8 + Math.random() * 1.2 })
  }
}

/* ------------------------------------------------------------------ */
/* Slice the carbonated ribbon — claw scratches                        */
/* ------------------------------------------------------------------ */

type V2 = { x: number; y: number }
export type Slice = { sx: number; sy: number; ex: number; ey: number }

/** Fruit-Ninja style cuts through the ribbon: blade trail + a gap the shader opens and heals. */
export class Slicer {
  trail: { x: number; y: number; t: number }[] = []
  stroke: null | { ua: V2; ub: V2; sx: number; sy: number; ex: number; ey: number } = null
  cuts: { a: V2; b: V2; born: number }[] = []
  lastSlice = -9

  track(now: number, x: number, y: number) {
    const last = this.trail[this.trail.length - 1]
    if (!last || last.x !== x || last.y !== y) this.trail.push({ x, y, t: now })
    while (this.trail.length && now - this.trail[0].t > 0.11) this.trail.shift()
  }

  extend(uv: V2, x: number, y: number) {
    if (!this.stroke) this.stroke = { ua: { x: uv.x, y: uv.y }, ub: { x: uv.x, y: uv.y }, sx: x, sy: y, ex: x, ey: y }
    else {
      this.stroke.ub = { x: uv.x, y: uv.y }
      this.stroke.ex = x
      this.stroke.ey = y
    }
  }

  /** closes the current stroke; returns a slice when it was long enough */
  finish(now: number, u: number): Slice | null {
    const s = this.stroke
    this.stroke = null
    if (!s) return null
    if (Math.hypot(s.ex - s.sx, s.ey - s.sy) < u * 0.14) return null
    this.cuts.push({ a: s.ua, b: s.ub, born: now })
    if (this.cuts.length > 4) this.cuts.shift()
    this.lastSlice = now
    return { sx: s.sx, sy: s.sy, ex: s.ex, ey: s.ey }
  }

  /** cut strength 0..1 for the shader: snaps open, then the liquid heals */
  cutStrength(now: number, i: number) {
    const c = this.cuts[i]
    if (!c) return 0
    const age = now - c.born
    return smooth(clamp(age / 0.07)) * (1 - smooth(range(age, 0.3, 1.2)))
  }

  draw(g: CanvasRenderingContext2D, scale: number, now: number) {
    const showTrail = this.stroke || now - this.lastSlice < 0.14
    if (!showTrail || this.trail.length < 3) return
    const T = this.trail
    const n = T.length
    const normal = (i: number) => {
      const q = T[Math.min(n - 1, i + 1)]
      const r = T[Math.max(0, i - 1)]
      const nx = -(q.y - r.y)
      const ny = q.x - r.x
      const l = Math.hypot(nx, ny) || 1
      return [nx / l, ny / l]
    }
    const blade = (w: number) => {
      g.beginPath()
      for (let i = 0; i < n; i++) {
        const [nx, ny] = normal(i)
        const hw = (i / (n - 1)) * w
        if (i) g.lineTo(T[i].x + nx * hw, T[i].y + ny * hw)
        else g.moveTo(T[i].x, T[i].y)
      }
      for (let i = n - 1; i >= 0; i--) {
        const [nx, ny] = normal(i)
        const hw = (i / (n - 1)) * w
        g.lineTo(T[i].x - nx * hw, T[i].y - ny * hw)
      }
      g.closePath()
      g.fill()
    }
    const w = 5 * Math.max(0.8, scale * 1.4)
    g.fillStyle = 'rgba(157,255,30,0.35)'
    blade(w * 2.4)
    g.fillStyle = 'rgba(250,255,235,0.95)'
    blade(w)
  }
}
