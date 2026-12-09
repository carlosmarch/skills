// Brand detection for theme "auto": read the app's own look and turn it into a walkthrough theme.
//
// In the page: :root custom properties (resolved in light and dark, so light-dark() and
// [data-theme] variants work), the colours actually painted (weighted by area), theme-color
// metas, the body font and its stylesheet, the product name and the best icon.
// In node: pick the accent (most saturated, most used, best named), a dark panel background
// from the brand's own darks (or a dark tint of the accent), light ink, and derive the rest.
//
// detectBrand(ctx, appUrl, { ready }) -> raw;   buildTheme(raw, 'dark' | 'light') -> theme

/* ---------- in the page ---------- */
function probePage() {
  const out = { vars: [], painted: [], metas: [], body: {}, fontLinks: [], name: '', icons: [], title: document.title }
  // 1. custom properties declared on :root / html / body / [data-theme]
  const names = new Map()
  const walk = (rules) => {
    for (const r of rules) {
      try { if (r.cssRules && !r.selectorText) walk(r.cssRules) } catch (e) {}
      if (r.style && r.selectorText && /(^|,)\s*(:root|html|body|\[data-theme|\[data-mode|\.dark|\.light)/.test(r.selectorText))
        for (const p of r.style) if (p.startsWith('--') && !names.has(p)) names.set(p, r.style.getPropertyValue(p).trim())
    }
  }
  for (const ss of document.styleSheets) { try { walk(ss.cssRules) } catch (e) {} }
  for (const p of getComputedStyle(document.documentElement)) if (p.startsWith('--') && !names.has(p)) names.set(p, getComputedStyle(document.documentElement).getPropertyValue(p).trim())
  const wrap = document.createElement('div'); wrap.style.cssText = 'position:absolute;left:-9999px;color:rgb(1, 2, 3)'
  const probe = document.createElement('i'); wrap.appendChild(probe); document.body.appendChild(wrap)
  for (const [n, raw] of names) {
    if (/^(\d|calc|var\(--\w+\)\s*\*)/.test(raw) || /px|rem|em|ms|%\)?$/.test(raw) && !/rgb|hsl|#/.test(raw)) continue
    const v = {}
    for (const scheme of ['light', 'dark']) {
      probe.style.colorScheme = scheme; probe.style.color = ''; probe.style.color = `var(${n})`
      const c = getComputedStyle(probe).color
      if (c !== 'rgb(1, 2, 3)') v[scheme] = c
    }
    if (v.light || v.dark) out.vars.push({ name: n, raw, ...v })
  }
  wrap.remove()
  // 2. painted colours, weighted by area (backgrounds) and text length (text)
  const W = innerWidth * innerHeight, seen = new Map()
  const add = (c, w, kind) => { if (!c || /rgba?\(0, 0, 0, 0\)|transparent/.test(c)) return; const k = kind + '|' + c; seen.set(k, (seen.get(k) || 0) + w) }
  const els = [...document.querySelectorAll('body *')].slice(0, 4000)
  for (const e of els) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue
    const s = getComputedStyle(e); if (s.visibility === 'hidden' || +s.opacity === 0) continue
    const area = Math.min(r.width * r.height, W) / W
    add(s.backgroundColor, area * 10, 'bg')
    if (e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) add(s.color, 0.02 + Math.min(e.textContent.length, 200) / 4000, 'text')
    if (e instanceof SVGElement) { add(s.fill, area * 4 + 0.01, 'fill'); add(s.stroke, area * 2 + 0.005, 'fill') }
    if (parseFloat(s.borderTopWidth) > 0) add(s.borderTopColor, 0.005, 'line')
  }
  for (const c of document.querySelectorAll('canvas')) { // canvas-drawn UIs: sample pixels
    try { const x = c.getContext('2d'); if (!x) continue; const d = x.getImageData(0, 0, c.width, c.height).data; const st = Math.max(4, Math.floor(d.length / 4 / 4000)) * 4
      for (let i = 0; i < d.length; i += st) if (d[i + 3] > 200) add(`rgb(${d[i]}, ${d[i + 1]}, ${d[i + 2]})`, 0.0005, 'fill') } catch (e) {}
  }
  out.painted = [...seen].map(([k, w]) => { const [kind, c] = k.split('|'); return { kind, c, w } }).sort((a, b) => b.w - a.w).slice(0, 80)
  // 3. metas, body, fonts, name
  out.metas = [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => ({ c: m.content, media: m.media || '' }))
  const bs = getComputedStyle(document.body), hs = getComputedStyle(document.documentElement)
  out.body = { bg: bs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? bs.backgroundColor : hs.backgroundColor, ink: bs.color, font: bs.fontFamily,
    heading: (() => { const h = document.querySelector('h1,h2,h3,[class*=title]'); return h ? getComputedStyle(h).fontFamily : '' })() }
  out.fontLinks = [...document.querySelectorAll('link[rel="stylesheet"][href]')].map((l) => l.href).filter((h) => /font|typekit|typography/i.test(h))
  const q = (s) => document.querySelector(s)?.content
  out.name = q('meta[property="og:site_name"]') || q('meta[name="application-name"]') || q('meta[name="apple-mobile-web-app-title"]') || ''
  out.manifest = document.querySelector('link[rel="manifest"]')?.href || ''
  out.icons = [...document.querySelectorAll('link[rel~="icon"],link[rel="apple-touch-icon"],link[rel="mask-icon"]')].map((l) => ({ href: l.href, rel: l.rel, type: l.type, sizes: l.sizes?.value || '' }))
  return out
}

async function fetchAsset(page, url) {
  return page.evaluate(async (u) => {
    try { const r = await fetch(u); if (!r.ok) return null; const b = await r.blob()
      if (/svg|json|text/.test(b.type) || /\.svg(\?|$)|\.webmanifest|\.json/.test(u)) return { type: b.type || 'image/svg+xml', text: await b.text() }
      const data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b) })
      const lum = await new Promise((res) => { const im = new Image(); im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48)
        const d = x.getImageData(0, 0, 48, 48).data; let s = 0, n = 0, op = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 128) { s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++ } if (d[i + 3] > 250) op++ }
        res({ lum: n ? s / n : 1, opaque: op / (48 * 48) }) } catch (e) { res(null) } }; im.onerror = () => res(null); im.src = data })
      return { type: b.type, data, ...lum } } catch (e) { return null }
  }, url)
}

async function detectBrand(ctx, appUrl, { ready } = {}) {
  const page = await ctx.newPage()
  try {
    await page.goto(appUrl, { waitUntil: 'load', timeout: 60000 })
    if (ready) { try { await ready(page).waitFor({ timeout: 20000 }) } catch (e) {} }
    await page.waitForTimeout(1500)
    const raw = await page.evaluate(probePage)
    if (raw.manifest) { const m = await fetchAsset(page, raw.manifest); try { const j = JSON.parse(m.text); raw.name = raw.name || j.short_name || j.name || ''; raw.manifestIcons = (j.icons || []).map((i) => ({ href: new URL(i.src, raw.manifest).href, type: i.type || '', sizes: i.sizes || '', purpose: i.purpose || '' })) } catch (e) {} }
    // best icon: SVG first, then the largest raster (manifest icons too), apple-touch last
    const all = [...raw.icons, ...(raw.manifestIcons || [])].filter((i) => !/maskable/.test(i.purpose || ''))
    const size = (i) => Math.max(0, ...String(i.sizes).split(/\s+/).map((s) => parseInt(s) || 0))
    const pick = all.find((i) => /svg/.test(i.type) || /\.svg(\?|$)/.test(i.href)) || all.filter((i) => !/apple/.test(i.rel || '')).sort((a, b) => size(b) - size(a))[0] || all[0]
    if (pick) raw.icon = { href: pick.href, ...(await fetchAsset(page, pick.href)) }
    if (!raw.name) raw.name = (raw.title || '').split(/\s[|·–—-]\s/)[0].trim()
    return raw
  } finally { await page.close() }
}

/* ---------- in node ---------- */
const parse = (s) => { const sr = String(s).match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/); if (sr) return { r: sr[1] * 255, g: sr[2] * 255, b: sr[3] * 255, a: sr[4] == null ? 1 : +sr[4] }
  const m = String(s).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/); if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] == null ? 1 : +m[4] }
  const h = String(s).trim().match(/^#([0-9a-f]{3,8})$/i); if (!h) return null; let x = h[1]; if (x.length < 6) x = [...x].map((c) => c + c).join('')
  return { r: parseInt(x.slice(0, 2), 16), g: parseInt(x.slice(2, 4), 16), b: parseInt(x.slice(4, 6), 16), a: x.length === 8 ? parseInt(x.slice(6, 8), 16) / 255 : 1 } }
const hsl = ({ r, g, b }) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return { h: (h * 60 + 360) % 360, s, l } }
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()
const mix = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: 1 })
const rgba = (c, a) => `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${a})`
const fromHsl = (h, s, l) => { const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return { r: f(0) * 255, g: f(8) * 255, b: f(4) * 255, a: 1 } }

const ACCENT_NAME = /accent|primary|brand|signal|cta|action|highlight|key-?color|main|tint|(^|-)or$|orange|^--c(olor)?-?1$/i
const BG_NAME = /(^|-)(bg|background|body|base|surface|canvas|page|night|dark|paper)($|-)/i
const INK_NAME = /(^|-)(ink|text|fg|foreground|fore|content|on-bg|copy)($|-)/i
const GENERIC = /^(-apple-system|system-ui|blinkmacsystemfont|sans-serif|serif|monospace|ui-sans-serif|helvetica|arial|segoe ui|roboto)$/i

function buildTheme(raw, mode = 'dark') {
  const why = {}
  const cands = [] // { c, w, from, name, scheme }
  for (const v of raw.vars || []) for (const sc of ['light', 'dark']) { const c = v[sc] && parse(v[sc]); if (c && c.a > 0.85) cands.push({ c, w: 1, from: v.name + (v.light !== v.dark ? ` (${sc})` : ''), name: v.name, scheme: sc }) }
  for (const p of raw.painted || []) { const c = parse(p.c); if (c && c.a > 0.85) cands.push({ c, w: p.w * 6, from: 'painted ' + p.kind, name: '', kind: p.kind }) }
  for (const m of raw.metas || []) { const c = parse(m.c); if (c) cands.push({ c, w: 2, from: 'theme-color' + (m.media ? ' ' + m.media : ''), name: '--theme-color', scheme: /dark/.test(m.media) ? 'dark' : /light/.test(m.media) ? 'light' : '' }) }
  // the icon's own colours are the strongest brand signal
  const iconText = raw.icon?.text || ''
  for (const m of iconText.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)) { const c = parse(m[0]); if (c) cands.push({ c, w: 0, from: 'icon ' + m[0], name: '', icon: true }) }
  const usage = (c) => cands.filter((x) => x.kind && contrast(x.c, c) < 1.15).reduce((s, x) => s + x.w, 0)
  const isVar = (c) => cands.some((x) => x.name && x.name !== '--theme-color' && contrast(x.c, c) < 1.05)

  // accent
  let accent = null, best = -1
  for (const x of cands) {
    const { s, l } = hsl(x.c); if (s < 0.4 || l < 0.22 || l > 0.78) continue
    // theme-color is usually the page background, so it gets no bonus
    const score = s + Math.min(usage(x.c), 3) + (ACCENT_NAME.test(x.name) ? 3 : 0) + (x.name && x.name !== '--theme-color' ? 0.5 : 0) + (x.icon ? 3 + (isVar(x.c) ? 1 : 0) : 0)
    if (score > best) { best = score; accent = x }
  }
  why.accent = accent ? accent.from : 'none found: default blue'
  let A = accent ? accent.c : parse('#5B8DEF')

  // neutrals for the panel background and ink
  const isNeutral = (c) => hsl(c).s < 0.3 || hsl(c).l < 0.12 || hsl(c).l > 0.92
  const want = mode === 'light' ? (c) => hsl(c).l > 0.9 : (c) => hsl(c).l < 0.2
  const bgC = cands.filter((x) => isNeutral(x.c) && want(x.c))
    .map((x) => ({ ...x, score: (BG_NAME.test(x.name) ? 3 : 0) + (/^--(color-)?(bg|background|surface)$/i.test(x.name) ? 2 : 0) + (x.scheme === mode ? 1 : 0) + (x.name === '--theme-color' ? 2 : 0) + Math.min(x.w, 3) - (INK_NAME.test(x.name) ? 2 : 0) - (/^#?0{6}$|rgb\(0, 0, 0\)/.test(hex(x.c).slice(1)) ? 1 : 0) }))
    .sort((a, b) => b.score - a.score)[0]
  let B = bgC ? bgC.c : null
  why.bg = bgC ? bgC.from : `none in the app: ${mode === 'light' ? 'near-white' : 'dark'} tint of the accent`
  if (!B) { const { h } = hsl(A); B = mode === 'light' ? fromHsl(h, 0.12, 0.975) : fromHsl(h, 0.14, 0.085) }
  if (mode === 'dark' && hsl(B).l > 0.13) B = mix(B, { r: 0, g: 0, b: 0 }, 0.35)

  const inkC = cands.filter((x) => isNeutral(x.c) && contrast(x.c, B) > 10)
    .map((x) => ({ ...x, score: (INK_NAME.test(x.name) ? 3 : 0) + (x.scheme === mode ? 1 : 0) + (x.kind === 'text' ? 1 : 0) + Math.min(x.w, 2) }))
    .sort((a, b) => b.score - a.score)[0]
  const I = inkC ? inkC.c : (mode === 'light' ? parse('#111418') : parse('#FFFFFF'))
  why.ink = inkC ? inkC.from : 'default'

  // the accent must read on the background
  for (let i = 0; i < 12 && contrast(A, B) < 3; i++) A = mix(A, mode === 'light' ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 }, 0.12)

  const toward = mode === 'light' ? -0.035 : 0.035
  const B2 = fromHsl(hsl(B).h, hsl(B).s, Math.max(0, Math.min(1, hsl(B).l + toward)))
  const font = (raw.body?.heading || raw.body?.font || '').split(',').map((f) => f.trim()).filter(Boolean)
  const stack = [...font, 'Inter', 'system-ui', 'sans-serif'].filter((f, i, a) => a.findIndex((g) => g.replace(/["']/g, '').toLowerCase() === f.replace(/["']/g, '').toLowerCase()) === i)
  const fontStack = stack.join(', ')
  why.font = font[0] || 'default'

  const theme = {
    name: raw.name || '',
    colorScheme: mode,
    bg: hex(B), bg2: hex(B2), accent: hex(A), accent2: hex(mix(A, I, 0.35)),
    onAccent: contrast(parse('#FFFFFF'), A) >= 3 ? '#FFFFFF' : '#111111',
    ink: hex(I), mute: hex(mix(B, I, 0.68)), dim: hex(mix(B, I, 0.45)),
    line: rgba(I, 0.12), card: rgba(I, mode === 'light' ? 0.04 : 0.06), track: rgba(I, 0.08),
    before: hex(mix(B, I, 0.32)), neutral: hex(mix(B, I, 0.6)),
    font: fontStack,
  }
  if (raw.fontLinks?.length) theme.fontUrl = raw.fontLinks[0]

  // icon: SVG gets its colour-scheme variant baked in; dark icons on a dark panel get a light tile
  const ic = raw.icon
  if (ic && (ic.text || ic.data)) {
    if (ic.text && /<svg/i.test(ic.text)) {
      const media = /@media\s*\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/gi
      const svg = ic.text.replace(media, (m, sc, body) => (sc === mode ? body : ''))
      theme.logo = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
      const fills = [...svg.matchAll(/(?:fill|stop-color|color)\s*[:=]\s*["']?(#[0-9a-f]{3,8}|rgb\([^)]*\))/gi)].map((m) => parse(m[1])).filter(Boolean).filter((c) => hsl(c).s < 0.3)
      const ink = fills.length ? fills.reduce((s, c) => s + contrast(c, B), 0) / fills.length : 21
      if (ink < 2.2 && !/fill=["']?#?(fff|ffffff|white)/i.test(svg)) theme.logoTile = true
    } else if (ic.data) {
      theme.logo = ic.data
      if (ic.opaque > 0.9) theme.logoRadius = 0.22
      else if (ic.lum != null && Math.abs(ic.lum - lum(B)) < 0.25) theme.logoTile = true
    }
    why.logo = ic.href
  } else why.logo = 'none found: name only'
  theme._detected = why
  return theme
}

module.exports = { detectBrand, buildTheme, probePage }
