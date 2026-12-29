// 천안아산역 그랑시티 필하우스 1블록 3D 조감도: 단지, 땅, 도로, 주변. 좌표 1 = 1m, x 동쪽, z 남쪽
// 동·호 자리와 도로는 공식 단지배치도(그림 1점 = 0.3003m, 북쪽 기준 41도 돌림)에서 땄다. 하천과 먼 건물은 OpenStreetMap 자료
import * as T from './three.js?a=6cf77370'
import D from './data.js?a=6cf77370'
export const FL1 = 3.8, FLH = 2.8, PARA = 1.45
export const topOf = f => FL1 + FLH * (f - 1)
export const floorY = f => f < 2 ? 0 : FL1 + FLH * (f - 2)
export const Y1 = .42, YR = .3                               // 단지 바닥, 도로 높이
export const STATION = { x: -920, z: -1520 }
export const boxes = []
const CO = Math.cos(41 * Math.PI / 180), SI = Math.sin(41 * Math.PI / 180), W = (px, py) => [.3003 * (CO * (px - 1050) - SI * (py - 830)), .3003 * (SI * (px - 1050) + CO * (py - 830))]
const HU = [CO, SI], HV = [-SI, CO]                          // 배치도의 오른쪽, 아래쪽 방향
const V = (x, y, z) => new T.Vector3(x, y, z)
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
function inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [e, f] = p[j]; if ((b > z) !== (f > z) && x < (e - a) * (z - b) / (f - b) + a) c = !c } return c }
function edgeDist(p, x, z) { let m = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[j], [e, f] = p[i], dx = e - a, dz = f - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - a - t * dx, z - b - t * dz)) } return m }
export const inSite = (x, z) => inside(D.site, x, z)
export const ground = (x, z) => inSite(x, z) ? Y1 : 0
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz) }
export const NIGHT = { night: { value: 0 }, lit: { value: 0 } }, nightOnly = []
const HASH = 'float hs(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}'
// 외벽: 창 그림(emissiveMap)의 초록 값 = 창 번호. 집마다 켜지고 꺼짐
function litWindows(m) {
  m.emissive.set(0xffffff)
  m.onBeforeCompile = s => {
    s.uniforms.uN = NIGHT.night; s.uniforms.uL = NIGHT.lit
    s.vertexShader = 'flat varying float vWall;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall=floor(dot(position,normal)*.37+.21);')
    s.fragmentShader = 'flat varying float vWall;uniform float uN,uL;' + HASH + '\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `vec4 wm=texture2D(emissiveMap,vEmissiveMapUv);float fl=floor(vEmissiveMapUv.y*4.),un=floor(vEmissiveMapUv.x),r=hs(vec3(fl+vWall*7.,un*5.+floor(wm.g*10.+.5),vWall+3.)),r2=hs(vec3(un+9.,fl*3.+vWall,floor(wm.g*10.+.5)));
      totalEmissiveRadiance=mix(vec3(1.,.50,.18),vec3(1.,.74,.42),r2)*step(r,uL)*wm.r*uN*(.55+.6*r2);`)
  }
  return m
}
// 먼 도시: 위치로 불빛을 흩뿌림
function litCity(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uN = NIGHT.night; s.uniforms.uL = NIGHT.lit
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader = 'varying vec3 vWp;uniform float uN,uL;' + HASH + '\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', 'vec3 q=vec3((vWp.x+vWp.z*.7)/6.,vWp.y/3.2,(vWp.z-vWp.x*.7)/60.);vec2 fq=fract(q.xy);totalEmissiveRadiance=vec3(1.,.78,.5)*uN*(step(hs(floor(q)+40.),uL*.6)*step(.2,fq.x)*step(fq.x,.8)*step(.3,fq.y)*step(fq.y,.85)*.8+.015);')
  }
  return m
}
const glows = [] // 밤에만 스스로 빛나는 재질 [재질, 색, 세기]
const glow = (m, c, k) => { m.emissive.set(c); m.emissiveIntensity = 0; glows.push([m, k]); return m }
export function setNight(n, lit) { NIGHT.night.value = n; NIGHT.lit.value = lit; for (const [m, k] of glows) m.emissiveIntensity = n * k; for (const o of nightOnly) { o.visible = n > .02; o.material.opacity = n * o.userData.k } hills?.color.setHex(0xa3b9bd).lerp(new T.Color(0x111a26), n) }
let hills
function lamps() {
  const L = [], put = (x, z, y = ground(x, z)) => { if (!L.some(q => Math.hypot(q[0] - x, q[2] - z) < 16)) L.push([x, y, z]) }
  for (const r of RD) for (let i = 14; i < r.P.length - 6; i += 34) { const p = r.P[i], s = (i / 34 | 0) % 2 ? 1 : -1, o = s * (r.cw / 2 + 2.4); if (!p.cut && Math.hypot(p.x, p.z) < 900) put(p.x - p.tz * o, p.z + p.tx * o) }
  for (const [x, y] of [[560, 960], [700, 830], [830, 620], [930, 800], [800, 980], [950, 1130], [1100, 880], [1190, 980], [1280, 470], [1280, 620], [1280, 760], [1280, 910], [1280, 1060], [1280, 1190], [1430, 820], [1360, 980], [1500, 1130], [1100, 640], [1160, 1130], [470, 1080], [620, 1140]]) put(...W(x, y))
  const sp = tex(canvas(64, 64, c => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,220,160,.55)'); g.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64) }), true, false), g = new T.Group()
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(L.flatMap(q => [q[0], q[1] + 8, q[2]]), 3))
  const o = { transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0xffd9a0, map: sp }, pt = new T.Points(b, new T.PointsMaterial({ ...o, size: 9 })); pt.userData.k = 1
  const pg = new T.PlaneGeometry(38, 38).rotateX(-Math.PI / 2), pool = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ ...o, polygonOffset: true, polygonOffsetFactor: -4 }), L.length); L.forEach((q, i) => pool.setMatrixAt(i, new T.Matrix4().makeTranslation(q[0], q[1] + .7, q[2]))); pool.userData.k = .75; pool.renderOrder = 4; pool.frustumCulled = false
  { const po = new Inst(), hd = new Inst(); for (const q of L) { po.add(q[0], q[1] + 4, q[2], .16, 8, .16); hd.add(q[0], q[1] + 8, q[2], 1.5, .14, .4) } g.add(po.mesh(std(0x565b61, .6), false), hd.mesh(std(0xe3e5e6, .5), false)) }
  for (const m of [pt, pool]) { m.visible = false; nightOnly.push(m); g.add(m) } return g
}
function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', w * h > 3e6 ? { willReadFrequently: true } : undefined), w, h); return c } // 큰 지도 그림은 픽셀을 읽어 색을 바꾸므로(calm) 읽기가 빠른 방식으로
function tex(c, srgb = true, rep = true) { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t }
const DK = '#4b4e53', BR = '#7b5a49'
function face(spec, bg = [], frame = '#9da1a4', share) {
  const W = 1024, H = 1024, F = 256, rough = canvas(W / 2, H / 2, c => { c.fillStyle = 'rgb(255,215,0)'; c.fillRect(0, 0, W, H) }), rc = rough.getContext('2d'), lamp = canvas(W / 2, H / 2, c => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H) }), lc = lamp.getContext('2d')
  const col = canvas(W, H, c => {
    for (let f = 0; f < 4; f++) {
      const y = f * F; c.fillStyle = frame; c.fillRect(0, y, W, F)
      for (const [a, b, k] of bg) { c.fillStyle = k; c.fillRect(a * W, y, (b - a) * W, F) }
      // 공식 투시도(5블록)처럼 회색 벽에 흰 세로 띠: 세대 경계와 창 묶음 사이
      { c.fillStyle = '#f3f3f0'; c.fillRect(0, y, 20, F); c.fillRect(W - 20, y, 20, F); if (!share) for (let i = 1; i < spec.length; i++) { const g0 = spec[i - 1][2], g1 = spec[i][1]; if (g1 - g0 > .05) c.fillRect((g0 + g1) / 2 * W - 13, y, 26, F) } }
      spec.forEach(([k, a, b], id) => {
        const X = a * W, Wd = (b - a) * W
        if (k === 'l') { c.fillStyle = '#5b5e62'; c.fillRect(X, y + 30, Wd, 216); c.fillStyle = '#33363a'; for (let i = 0; i < 15; i++) c.fillRect(X + 3, y + 37 + i * 14, Wd - 6, 7); return }
        const sm = k === 's', top = y + (sm ? 72 : 36), ht = sm ? 100 : k === 'g' ? 208 : 140, cuts = k === 'g' ? [.27, .73] : Wd > 50 ? [.5] : []
        c.fillStyle = '#f1f2f1'; c.fillRect(X - 5, top - 5, Wd + 10, ht + 10)
        const g = c.createLinearGradient(0, top, 0, top + ht), v = rnd() * 26
        g.addColorStop(0, `rgb(${26 + v},${38 + v},${52 + v})`); g.addColorStop(.55, `rgb(${48 + v},${66 + v},${84 + v})`); g.addColorStop(1, `rgb(${32 + v},${44 + v},${56 + v})`)
        c.fillStyle = g; c.fillRect(X, top, Wd, ht)
        if (k !== 'v' && rnd() < .3) { c.fillStyle = 'rgba(236,232,222,.34)'; const cw = Wd * (.14 + rnd() * .16); c.fillRect(X, top, cw, ht); if (rnd() < .6) c.fillRect(X + Wd - cw, top, cw, ht) }
        if (rnd() < .1) { c.fillStyle = 'rgba(255,214,150,.4)'; c.fillRect(X, top, Wd, ht) }
        c.fillStyle = '#cfd4d6'; for (const q of cuts) c.fillRect(X + Wd * q - 2, top, 4, ht)
        if (k === 'g') { const ry = top + ht - 100; c.fillStyle = 'rgba(205,220,226,.1)'; c.fillRect(X, ry, Wd, 100); c.fillStyle = '#2c2f33'; c.fillRect(X, ry, Wd, 4); c.fillRect(X, top + ht - 5, Wd, 5); c.fillStyle = 'rgba(44,47,51,.55)'; for (let i = 0; i <= Wd; i += 9) c.fillRect(X + i, ry, 1.6, 100) }
        rc.fillStyle = 'rgb(255,45,0)'; rc.fillRect(X / 2, top / 2, Wd / 2, ht / 2)
        lc.fillStyle = `rgb(255,${id * 26},0)`; lc.fillRect(X / 2, top / 2, Wd / 2, (k !== 'g' ? ht : ht - 100) / 2); if (k === 'g') { lc.fillStyle = `rgb(150,${id * 26},0)`; lc.fillRect(X / 2, (top + ht - 96) / 2, Wd / 2, 46) } lc.fillStyle = '#000'; for (const q of cuts) lc.fillRect((X + Wd * q) / 2 - 1.5, top / 2, 3, ht / 2)
      })
      const bh = f ? 13 : 26; c.fillStyle = !f && (frame === IVORY || frame === ID) ? '#f3f3f0' : frame; c.fillRect(0, y, W, bh); c.fillStyle = 'rgba(0,0,0,.26)'; c.fillRect(0, y + bh, W, 4); rc.fillStyle = 'rgb(255,215,0)'; rc.fillRect(0, y / 2, W, bh / 2)
    }
  })
  return litWindows(new T.MeshStandardMaterial({ map: tex(col), roughnessMap: share ? share.roughnessMap : tex(rough, false), emissiveMap: share ? share.emissiveMap : tex(lamp, false), roughness: 1, metalness: 0, envMapIntensity: .6 }))
}
const ID = '#34373b', IVORY = '#90949a'
// 타입별 평면(공식 평면도): 정면을 밖에서 볼 때 왼쪽→오른쪽 비율. room·win 거실과 거실 창 너비(m), fin 방 사이 벽, side 창이 있는 옆벽(1 오른쪽)
export const PLAN = {
  '84A': { room: 4.6, win: 3.4, w: [['b', .055, .186], ['b', .25, .372], ['g', .455, .68], ['v', .75, .868], ['l', .912, .973]], fin: [0, .216, .409, .727, 1], bg: [[.735, .988, DK]] },
  '84B': { room: 4.6, win: 3.4, side: 2, w: [['b', .047, .167], ['b', .226, .339], ['g', .414, .618], ['v', .687, .794], ['l', .829, .888]], fin: [0, .2, .377, .652, 1], bg: [[.67, .9, DK]] },
  '84C': { room: 4.6, win: 3.4, side: 1, w: [['l', .041, .116], ['v', .161, .279], ['b', .347, .442], ['g', .532, .777]], fin: [0, .31, .487, 1], bg: [[.012, .3, DK]] },
  '84D': { room: 4.6, win: 3.4, side: -1, w: [['g', .225, .466], ['b', .558, .651], ['v', .723, .839], ['l', .887, .96]], fin: [0, .51, .69, 1], bg: [[.705, .988, DK]] },
  '103A': { room: 5, win: 3.8, w: [['l', .041, .103], ['v', .129, .261], ['g', .33, .566], ['b', .643, .771], ['b', .832, .95]], fin: [0, .286, .605, .81, 1], bg: [[.012, .276, DK]] },
  '103B': { room: 5, win: 3.8, side: 2, w: [['b', .052, .17], ['b', .23, .361], ['g', .434, .671], ['v', .746, .878], ['l', .907, .965]], fin: [0, .2, .392, .714, 1], bg: [[.725, .988, DK]] },
}
const mid = ([, a, b]) => (a + b) / 2
for (const k in PLAN) { const p = PLAN[k]; p.gc = mid((p.end || p.w).find(w => w[0] === 'g')); if (p.end) p.hc = mid(p.w[0]) }
const std = (color, roughness = .85, o = {}) => new T.MeshStandardMaterial({ color, roughness, ...o })
const M = {}
const NAVY = new Set([101, 103, 105, 107, 112, 113]) // 끝벽이 남색인 동, 나머지는 벽돌색(공식 투시도의 두 가지 색. 어느 동이 어느 색인지는 어림)
function mats() {
  for (const k in PLAN) { const p = PLAN[k]; M['t' + k] = face(p.w, p.bg, IVORY); M['t' + k + 'd'] = face(p.w, [], ID, M['t' + k]) } // d: 아래 3개 층의 짙은 벽
  const sw = [['s', .1, .17], ['s', .3, .4], ['b', .56, .68], ['b', .78, .92]]
  M.sG = face(sw, [[0, 1, '#b3b6b8']], '#b3b6b8'); M.sB = face(sw, [[0, 1, '#8f5a47']], '#8f5a47', M.sG); M.sN = face(sw, [[0, 1, '#222c42']], '#222c42', M.sG)
  M.back = face([['b', .1, .2], ['s', .3, .37], ['s', .48, .55], ['b', .68, .8]], [[0, 1, '#c3c5c6']], '#c3c5c6')
  M.coreW = face([['s', .3, .7]], [[0, 1, '#75797e']], '#75797e')
  M.brick = std(0x8f5a47, .9); M.navy = std(0x222c42, .7); M.gray = std(0xb3b6b8, .85); M.char = std(0x34373b, .8)
  M.slit = std(0x2c3742, .25, { envMapIntensity: 1.2 })
  M.white = std(0xe2e2df); M.dark = std(0x505358); M.stone = std(0x77716b); M.roof = std(0xb9bab8, .95)
  M.solar = std(0x2e3a48, .35); M.grass = std(0x6f9d4c, 1); M.wall = std(0xa39c92, .95); M.glass = std(0x8fb4c9, .12, { envMapIntensity: 1.5 })
  M.wood = std(0x8a7768, .8); M.asphalt = std(0x6c7075, .95); M.pave = std(0xc9c6bf, .95); M.blue = std(0x1f5fc4, .5); M.water = std(0x2f79c6, .9, { envMapIntensity: .15 })
}
class Bag {
  constructor() { this.m = new Map() }
  quad(mat, a, b, y0, y1, u0, u1, v0, v1) { // a→b: 밖에서 볼 때 왼쪽→오른쪽 바닥 두 점 [x,z]
    let g = this.m.get(mat); if (!g) this.m.set(mat, g = { p: [], n: [], u: [], i: [] })
    const k = g.p.length / 3, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l
    g.p.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); for (let i = 0; i < 4; i++)g.n.push(nx, 0, nz)
    g.u.push(u0, v0, u1, v0, u1, v1, u0, v1); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  flat(mat, pts, y) {
    let g = this.m.get(mat); if (!g) this.m.set(mat, g = { p: [], n: [], u: [], i: [] })
    const k = g.p.length / 3; for (const [x, z] of pts) { g.p.push(x, y, z); g.n.push(0, 1, 0); g.u.push(x / 8, z / 8) } g.i.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  build(o = {}) {
    const G = new T.Group()
    for (const [mat, g] of this.m) {
      const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(g.u, 2)); b.setIndex(g.i)
      const m = new T.Mesh(b, mat); m.castShadow = o.cast !== false; m.receiveShadow = true; G.add(m)
    } return G
  }
}
// 네 모서리(앞왼, 앞오, 뒤오, 뒤왼 : 밖에서 앞면을 볼 때)
function corners(c, al, nr, L, fr, bk) {
  // 앞면을 밖에서 보면 왼쪽 = 법선을 등지고 오른손 방향의 반대
  const s = al[0] * nr[1] - al[1] * nr[0] > 0 ? 1 : -1, a = [al[0] * s, al[1] * s], q = (t, n) => [c[0] + a[0] * t + nr[0] * n, c[1] + a[1] * t + nr[1] * n]
  return [q(-L / 2, fr), q(L / 2, fr), q(L / 2, -bk), q(-L / 2, -bk)]
}
const geo = new T.BoxGeometry(1, 1, 1)
let _gr, _pv
function grain() { return _gr ??= (() => { let s2 = 5; const r = () => (s2 = s2 * 16807 % 2147483647) / 2147483647, t = tex(canvas(256, 256, q => { q.fillStyle = '#e9e9e9'; q.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { const v = 200 + r() * 55 | 0; q.fillStyle = `rgb(${v},${v},${v})`; q.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3) } }), true, true); return t })() }
function paver() { return _pv ??= (() => { let s2 = 9; const r = () => (s2 = s2 * 16807 % 2147483647) / 2147483647, t = tex(canvas(256, 256, q => { q.fillStyle = '#a9a69f'; q.fillRect(0, 0, 256, 256); for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const v = 186 + r() * 30 | 0; q.fillStyle = `rgb(${v},${v - 2},${v - 7})`; q.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14) } }), true, true); t.repeat.set(3, 6); return t })() }
const bushG = (() => { const g = new T.IcosahedronGeometry(.66, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = 1 + .2 * Math.sin(x * 9 + y * 5) * Math.cos(z * 8 + y * 3); P.setXYZ(i, x * k, Math.max(y * k, -.3), z * k) } g.computeVertexNormals(); return g })() // 관목: 둥글고 울퉁불퉁한 덩어리
class Inst { constructor() { this.l = [] } add(x, y, z, w, h, d, r = 0, rx = 0) { this.l.push(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, r, 0, 'YXZ')), V(w, h, d))) } mesh(mat, cast = true, g = geo, vary = 0) { const m = new T.InstancedMesh(g, mat, this.l.length); this.l.forEach((a, i) => m.setMatrixAt(i, a)); if (vary) { const c = new T.Color(); this.l.forEach((a, i) => { const k = Math.sin(i * 12.9898) * 43758.5453, f = k - Math.floor(k), h = Math.sin(i * 78.233) * 9631.7, f2 = h - Math.floor(h); m.setColorAt(i, c.setRGB(1 - vary + f * vary * 1.5, 1 - vary * .6 + f2 * vary, 1 - vary + f * vary)) }) } m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); return m } }
function box(b, c, al, nr, L, fr, bk, y0, y1) { boxes.push({ b, x: c[0] + nr[0] * (fr - bk) / 2, z: c[1] + nr[1] * (fr - bk) / 2, ux: al[0], uz: al[1], hw: L / 2, nx: nr[0], nz: nr[1], hd: (fr + bk) / 2, y0, y1 }) }

/* ---------- 14개 동: 호 단위 ---------- */
export const units = D.U, towers = {}
const RAIL = [], signTex = {}
const letter = (txt, w, h, font, col) => signTex[txt + col + w] ??= tex(canvas(w, h, c => { c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font; c.fillText(txt, w / 2, h / 2 + 4) }), true, false)
function tower(b) {
  const g = new T.Group(), bag = new Bag(), fins = new Inst(), slabs = new Inst(), solar = new Inst(), us = units.filter(u => u.b === b), base = Y1, nv = NAVY.has(b), endM = nv ? M.navy : M.brick, endW = nv ? M.sN : M.sB
  const inU = (x, z, me) => us.some(v => v !== me && (inBox(v, x, z) || (v.arm && inBox({ ...v.arm, fr: v.arm.h, bk: v.arm.h }, x, z)))) || D.K.some(k => k.b === b && inBox({ c: k.c, al: HU, nr: HV, L: k.L, fr: k.h, bk: k.h }, x, z))
  const ends = []
  for (const u of us) {
    const P = u.P = corners(u.c, u.al, u.nr, u.L, u.fr, u.bk), y1 = base + FL1, yl = base + floorY(4), y2 = base + topOf(u.f), y3 = y2 + PARA, n = (u.f - 1) / 4, rot = -Math.atan2(u.al[1], u.al[0]), sg = u.al[0] * u.nr[1] - u.al[1] * u.nr[0] > 0 ? 1 : -1, pl = PLAN[u.t]
    u.y = base; const u0 = u.mir ? 1 : 0, uu = 1 - u0
    for (const [i, j, k] of [[0, 1, 0], [1, 2, 1], [2, 3, 2], [3, 0, 3]]) {
      const a = P[i], e = P[j], len = Math.hypot(e[0] - a[0], e[1] - a[1]), nx = -(e[1] - a[1]) / len, nz = (e[0] - a[0]) / len
      if (k === 0) { bag.quad(M['t' + u.t + 'd'], a, e, y1, yl, u0, uu, 0, .5); bag.quad(M['t' + u.t], a, e, yl, y2, u0, uu, .5, n); bag.quad(M.white, a, e, y2, y3, 0, 1, 0, 1) }
      else if (k === 2) { bag.quad(M.back, a, e, y1, y2, 0, 1, 0, n); bag.quad(M.gray, a, e, y2, y3, 0, 1, 0, 1) }
      else {
        const s = (k === 1 ? 1 : -1) * (u.mir ? -1 : 1), mx = (a[0] + e[0]) / 2 + nx * 1.2, mz = (a[1] + e[1]) / 2 + nz * 1.2, open = !inU(mx, mz, u)
        if (open) { ends.push({ u, a, e, n: [nx, nz], y3, len }); if (pl.side === s) { bag.quad(endW, a, e, yl, y2, k === 1 ? 1 : 0, k === 1 ? 0 : 1, .5, n); bag.quad(endM, a, e, y2, y3, 0, 1, 0, 1) } else bag.quad(endM, a, e, yl, y3, 0, 1, 0, 1); bag.quad(M.char, a, e, y1, yl, 0, 1, 0, 1) }
        else bag.quad(M.gray, a, e, y1, y3, 0, 1, 0, 1)
      }
      bag.quad(M.char, a, e, base - .3, y1, 0, 1, 0, 1); bag.quad(M.white, e, a, y2, y3, 0, 1, 0, 1)
    }
    bag.flat(M.roof, P, y2 + .1)
    const at = (t, m) => [u.c[0] + u.al[0] * t + u.nr[0] * m, u.c[1] + u.al[1] * t + u.nr[1] * m]
    for (const t of pl.fin) { const q = at(sg * ((u.mir ? 1 - t : t) - .5) * (u.L - .3), u.fr + .14); fins.add(q[0], (y1 + y3) / 2, q[1], .36, y3 - y1, .42, rot) }
    for (let f = 2; f <= u.f + 1; f++) { const q = at(0, u.fr + .1), k = f === 4 || f === u.f + 1; slabs.add(q[0], base + floorY(f) - .06, q[1], u.L, k ? .5 : .22, k ? .42 : .3, rot) }
    { const q = at(0, u.fr + .9); slabs.add(q[0], base + 3.5, q[1], u.L * .3, .25, 1.8, rot) }
    if (u.f > 20) for (const t of [-.24, .24]) { const q = at(t * u.L, -.2); solar.add(q[0], y2 + 1.9, q[1], 4.6, .14, 5, rot, 0) }
    box(b, u.c, u.al, u.nr, u.L, u.fr, u.bk, base, y3)
    if (u.arm) { const A = u.arm, Q = corners(A.c, A.al, A.nr, A.L, A.h, A.h + .5); for (let i = 1; i < 4; i++) { const a = Q[i], e = Q[(i + 1) % 4]; bag.quad(M.char, a, e, base - .3, y1, 0, 1, 0, 1); if (i === 2) bag.quad(M.back, a, e, y1, y2, .55, .95, 0, n); else bag.quad(M.sG, a, e, y1, y2, .25, .75, 0, n); bag.quad(M.gray, a, e, y2, y3, 0, 1, 0, 1) } bag.flat(M.roof, Q, y3); box(b, A.c, A.al, A.nr, A.L, A.h, A.h, base, y3) }
  }
  const h = Math.max(...us.map(u => u.f))
  for (const c of D.K.filter(c => c.b === b)) { // 계단실·승강기: 옥상 위로 짙은 탑
    const near = us.reduce((a, u) => { const d = Math.hypot(u.c[0] - c.c[0], u.c[1] - c.c[1]); return d < a[0] ? [d, u.f] : a }, [1e9, h])[1], P = corners(c.c, HU, HV, c.L, c.h, c.h), yr = base + topOf(near) + PARA, y3 = yr + 4.4
    for (let i = 0; i < 4; i++) { const a = P[i], e = P[(i + 1) % 4]; bag.quad(i === 2 ? M.coreW : M.gray, a, e, base, yr, 0, 1, 0, near / 4); bag.quad(M.pent ??= std(0x63666b, .85), a, e, yr, y3, 0, 1, 0, 1) }
    bag.flat(M.roof, P, y3); box(b, c.c, HU, HV, c.L, c.h, c.h, base, y3)
    const rot = -Math.atan2(HU[1], HU[0]); for (const [t, m, w, d] of [[0, c.h, c.L, .12], [0, -c.h, c.L, .12], [c.L / 2, 0, .12, c.h * 2], [-c.L / 2, 0, .12, c.h * 2]]) solar.add(c.c[0] + HU[0] * t + HV[0] * m, y3 + .9, c.c[1] + HU[1] * t + HV[1] * m, w, .12, d, rot)
  }
  const lob = new Inst()
  for (const c of D.LB.filter(c => c.b === b)) { // 1층 현관 지붕과 가운데 갈색 문틀
    const P = corners(c.c, HU, HV, c.L, c.h, c.h); for (let i = 0; i < 4; i++) bag.quad(M.char, P[i], P[(i + 1) % 4], base, base + 4.1, 0, 1, 0, 1); bag.flat(M.dark, P, base + 4.1)
    const q = [c.c[0] - HV[0] * c.h, c.c[1] - HV[1] * c.h]; fins.add(q[0], base + 1.7, q[1], .01, .01, .01); (g.userData.door ??= []).push(q); { const r0 = -Math.atan2(HU[1], HU[0]); lob.add(q[0] - HV[0] * .12, base + 1.6, q[1] - HV[1] * .12, 5.2, 3, .2, r0); fins.add(q[0] - HV[0] * .7, base + 3.4, q[1] - HV[1] * .7, 6.6, .45, 1.5, r0); for (const s of [-1, 1]) fins.add(q[0] - HV[0] * .7 + HU[0] * s * 3.1, base + 1.7, q[1] - HV[1] * .7 + HU[1] * s * 3.1, .45, 3.4, 1.5, r0) }
  }
  if (lob.l.length) g.add(lob.mesh(M.lobby ??= glow(std(0xc79a63, .6), 0xffc37a, .8)))
  // 끝벽: 세로 홈과 동 번호
  const crown = new Inst()
  for (const { u, a, e, n, y3, len } of ends) {
    { const r2 = -Math.atan2(e[1] - a[1], e[0] - a[0]), mx = (a[0] + e[0]) / 2, mz = (a[1] + e[1]) / 2; if (len > 8) { crown.add(mx - n[0] * .45, y3 + 2.6, mz - n[1] * .45, len, 1.3, .9, r2); for (const q of [a, e]) crown.add(q[0] - n[0] * .45 + (mx - q[0]) / len * 1.6, y3 + 1, q[1] - n[1] * .45 + (mz - q[1]) / len * 1.6, 1.6, 2.2, .9, r2) } }
    const m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], ry = Math.atan2(n[0], n[1]), w = 4.6, col = '#f4f2ec', t = signTex['n' + b] ??= tex(canvas(256, 256, c => { c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 132px Arial'; c.fillText(b, 128, 104); c.font = '700 48px Arial'; c.fillText('Feelhaus', 128, 204) }), true, false)
    const s = new T.Mesh(new T.PlaneGeometry(w, w), new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .7, polygonOffset: true, polygonOffsetFactor: -2 })); s.position.set(m[0] + n[0] * .12, y3 - 3.4, m[1] + n[1] * .12); s.rotation.y = ry; g.add(s)
    if (PLAN[u.t].side === undefined || Math.abs(PLAN[u.t].side) !== 1) { const sl = new T.Mesh(new T.BoxGeometry(1.1, y3 - base - 18, .16), M.slit); sl.position.set(m[0] + n[0] * .06, (y3 + base) / 2 + 1, m[1] + n[1] * .06); sl.rotation.y = ry; g.add(sl) }
  }
  if (crown.l.length) g.add(crown.mesh(endM))
  if (b === 101 || b === 107) { // 옥상 금색 세로 루버와 Feelhaus 글자(공식 투시도: 두 개 동. 문주 옆 동으로 어림)
    const u = us[1], sd = -1; for (const [v, k] of [[us[1], 0], [us[0], 0]]) { const y = base + topOf(v.f) + PARA, n = v.nr, c = [v.c[0] + n[0] * (v.fr - .2), v.c[1] + n[1] * (v.fr - .2)], rot = -Math.atan2(v.al[1], v.al[0]); const lv = new Inst(); for (let t = -v.L / 2 + .2; t < v.L / 2; t += .55) lv.add(c[0] + v.al[0] * t, y + 1.9, c[1] + v.al[1] * t, .16, 3.8, .3, rot); lv.add(c[0] - n[0] * .3, y + 1.9, c[1] - n[1] * .3, v.L, 3.8, .12, rot); g.add(lv.mesh(M.gold ??= glow(std(0xb08a4a, .45, { metalness: .35 }), 0xb8843a, .5)))
      const t = letter('Feelhaus', 512, 128, '700 104px Arial', '#fff4d8'), m = new T.Mesh(new T.PlaneGeometry(11, 2.75), M.goldT ??= glow(new T.MeshStandardMaterial({ map: t, emissiveMap: t, transparent: true, roughness: .5 }), 0xffe2a0, 1.8)); m.position.set(c[0] + n[0] * .3, y + 1.9, c[1] + n[1] * .3); m.rotation.y = Math.atan2(n[0], n[1]); g.add(m) }
  }
  const solid = bag.build(); solid.traverse(o => { o.userData.b = b }); g.add(solid)
  const det = new T.Group(); det.add(fins.mesh(M.white), slabs.mesh(M.white, false)); g.add(det); g.add(solar.mesh(M.solar))
  const c = us.reduce((a, u) => [a[0] + u.c[0] / us.length, a[1] + u.c[1] / us.length], [0, 0])
  towers[b] = { b, g, det, us, h, base, top: base + topOf(h) + 7, c }
  return g
}
const inBox = (u, x, z) => { const dx = x - u.c[0], dz = z - u.c[1]; const t = dx * u.al[0] + dz * u.al[1], n = dx * u.nr[0] + dz * u.nr[1]; return Math.abs(t) < u.L / 2 && n < u.fr && n > -u.bk }
const CR = pts => new T.CatmullRomCurve3(pts.map(p => V(p[0], p[2] ?? 0, p[1])))
function ribbon(curve, w, mat, off = 0, y = null, n = 80) {
  const p = [], ix = [], u = []; for (let i = 0; i <= n; i++) { const a = curve.getPoint(i / n), t = curve.getTangent(i / n), l = Math.hypot(t.x, t.z), nx = -t.z / l, nz = t.x / l; for (const s of [-1, 1]) { p.push(a.x + nx * (off + s * w / 2), y ?? a.y, a.z + nz * (off + s * w / 2)); u.push(s > 0 ? 1 : 0, i) } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1) } }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); b.setIndex(ix); b.computeVertexNormals(); if (b.attributes.normal.getY(0) < 0) { ix.reverse(); b.setIndex(ix); b.computeVertexNormals() } const m = new T.Mesh(b, mat); m.receiveShadow = true; m.renderOrder = 3; return m
}
function onRoad(x, z, pad = 0) { for (const r of RD) { const lim = (r.cw / 2 + 3 + pad) ** 2, P = r.P; for (let i = 0; i < P.length; i += 2) { const dx = P[i].x - x, dz = P[i].z - z; if (dx * dx + dz * dz < lim) return true } } return false }
function trees() {
  const g = new T.Group(), base = new T.IcosahedronGeometry(1, 1), P = base.attributes.position; for (let i = 0; i < P.count; i++) { const v = V(P.getX(i), P.getY(i), P.getZ(i)), k = 1 + .16 * Math.sin(v.x * 7 + v.y * 5) * Math.cos(v.z * 6 + v.y * 3); P.setXYZ(i, v.x * k, v.y * k, v.z * k); base.attributes.normal.setXYZ(i, v.x, v.y, v.z) }
  const low = base, cols = [[0x5d8a3c, 0x6f9c47, 0x4c7a35, 0x86ab52], [0x4e7a3c, 0x5f8c48, 0x6b9450], [0xf3c3cf, 0xf7d5dc, 0xeeb0c0], [0x33502c, 0x3a5a32, 0x2f4a2a]]

  const XT = [], farT = [], ok = (x, z) => !onRoad(x, z, 2.6)
  for (let x = 440; x < 1800; x += 62) { const p = W(x, 1258 - (x > 1300 ? (x - 1300) * .055 : 0)); if (Math.abs(x - 1315) > 40 && ok(...p)) XT.push([...p, 5.2 + rnd() * 2, 0]) } // 완충녹지
  for (const [x, y] of [[640, 560], [760, 470], [880, 395], [1000, 330], [1090, 285], [1190, 262], [1290, 280], [1370, 320], [1450, 385], [1500, 450], [1640, 640], [1690, 700], [1760, 800], [1800, 850]]) { const p = W(x, y); if (ok(...p)) XT.push([...p, 5.5 + rnd() * 2, 1]) } // 수변공원
  const gv = W(780 - 54 * 1.6, 571 - 85 * 1.6), nearT = [...D.TR.filter(t => ok(t[0], t[1])), ...XT].filter(t => Math.hypot(t[0] - gv[0], t[1] - gv[1]) > 30) // 주출입구 보는 자리 앞은 비움
  for (let i = 0; i < 110; i++) { const a = rnd() * 6.283, r = 330 + rnd() * 1300, x = Math.cos(a) * r, z = Math.sin(a) * r; if (!onRoad(x, z, 8) && !inWater(x, z) && !nearSta(x, z) && !D.riv.some(q => Math.hypot(q[0] - x, q[1] - z) < 38) && !D.city.some(c => Math.hypot(c[0] - x, c[1] - z) < 30)) farT.push([x, z, 6 + rnd() * 4, 3]) }
  for (const [list, ge, sh] of [[nearT, base, true], [farT, low, false]]) {
    const m = new T.InstancedMesh(ge, new T.MeshStandardMaterial({ roughness: 1, flatShading: false }), list.length * (sh ? 2 : 1)), c = new T.Color(), M4 = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(); let k = 0
    for (const [x, z, h, kind] of list) {
      const y = ground(x, z);
      const r = h * .34, col = cols[kind][Math.floor(rnd() * cols[kind].length)]
      E.set(rnd(), rnd() * 6, rnd()); m.setMatrixAt(k, M4.compose(V(x, y + h * (sh ? .68 : .58), z), Q.setFromEuler(E), V(r, h * (sh ? .34 : .42), r))); m.setColorAt(k++, c.setHex(col).offsetHSL(0, 0, (rnd() - .5) * .06))
      if (sh) { m.setMatrixAt(k, M4.compose(V(x + r * .45, y + h * .55, z + r * .35), Q.setFromEuler(E), V(r * .75, h * .26, r * .75))); m.setColorAt(k++, c.setHex(col).offsetHSL(0, 0, -.04)) }
    } m.castShadow = sh; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m)
    if (sh) { // 단지 안 나무: 줄기와 가지 두 개(가까이에서 덩어리로만 보이지 않게)
      const tg = new T.CylinderGeometry(.6, 1, 1, 6); tg.translate(0, .5, 0); const tm = new T.InstancedMesh(tg, new T.MeshStandardMaterial({ color: 0x6b5a48, roughness: 1 }), list.length * 3); let j = 0
      for (const [x, z, h] of list) { const y = ground(x, z); const r = Math.max(.12, h * .028)
        tm.setMatrixAt(j++, M4.compose(V(x, y, z), Q.identity(), V(r, h * .62, r))); for (const sg of [-1, 1]) { E.set(sg * .55, x * 7 % 6, sg * .35); tm.setMatrixAt(j++, M4.compose(V(x, y + h * .3, z), Q.setFromEuler(E), V(r * .55, h * .34, r * .55))) } }
      tm.castShadow = true; tm.computeBoundingSphere(); g.add(tm) }
  } return g
}
function city() { const w = new Inst(), t = new Inst(); for (const [x, z, a, b, r, h] of D.city) if (!nearSta(x, z) && !RD.some(q => q.P.some((p, i) => i % 6 === 0 && Math.hypot(p.x - x, p.z - z) < q.cw / 2 + Math.min(a, b) / 2 + 5))) (h > 40 ? t : w).add(x, h / 2 - .5, z, a, h, b, r); const g = new T.Group(); g.add(w.mesh(litCity(std(0x56695a)), false)); const m = t.mesh(M.nbFar = litCity(std(0x596c5d)), false); g.add(m)
  // 먼 산
  const p = [], ix = [], N = 120; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, R = 3180 + 90 * Math.sin(a * 5), h = 70 + 55 * Math.sin(a * 3 + 1) + 38 * Math.sin(a * 11) + 22 * Math.sin(a * 23 + 2); p.push(Math.cos(a) * R, -5, Math.sin(a) * R, Math.cos(a) * (R + 500), Math.max(25, h), Math.sin(a) * (R + 500)); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1) } }
  const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setIndex(ix); b.computeVertexNormals(); g.add(new T.Mesh(b, hills = new T.MeshBasicMaterial({ color: 0xa3b9bd, fog: false, side: T.DoubleSide }))); return g }
function mergeG(list) { const p = [], n = []; for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array) } const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); return b }
// 옆모습(앞이 +z)을 폭만큼 밀어 만든 덩어리
const side = (pts, w) => { const g = new T.ExtrudeGeometry(new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y))), { depth: w, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(w / 2, 0, 0); return g }
const bx = (w, h, d, x, y, z) => { const g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g }
const wheel = (r, w, x, z) => { const g = new T.CylinderGeometry(r, r, w, 14); g.rotateZ(Math.PI / 2); g.translate(x, r, z); return g }
function carGeo() {
  const body = mergeG([side([[-2.2, .3], [-2.25, .7], [-2.1, .88], [-1.35, .95], [-.85, 1.4], [.6, 1.4], [1.25, .98], [2.05, .85], [2.25, .62], [2.2, .3]], 1.8)])
  const dark = mergeG([side([[-1.2, .99], [-.82, 1.33], [.56, 1.33], [1.08, .99]], 1.84), side([[-1.36, .97], [-.86, 1.42], [-.72, 1.42], [-1.22, .97]], 1.5), side([[.5, 1.42], [.62, 1.42], [1.27, 1], [1.13, 1]], 1.5), ...[-1, 1].flatMap(s => [wheel(.33, .26, s * .82, 1.38), wheel(.33, .26, s * .82, -1.38)]), bx(1.5, .12, .06, 0, .5, 2.24)])
  return { body, dark }
}
function busGeo() {
  // 시내버스: 둥근 모서리 차체, 창 띠, 문틀, 행선지 표시, 휠
  const sh = new T.Shape([[-5.4, .45], [-5.4, 2.7], [-5.2, 2.98], [5.05, 2.98], [5.34, 2.66], [5.4, 1.3], [5.4, .45]].map(([z, y]) => new T.Vector2(z, y))), eg = new T.ExtrudeGeometry(sh, { depth: 2.26, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 3 }); eg.rotateY(-Math.PI / 2); eg.translate(1.13, 0, 0)
  const body = mergeG([eg, bx(1.7, .26, 3.2, 0, 3.2, -1), bx(1.5, .18, 1.4, 0, 3.17, 3)])
  const X = 1.262, win = [], frame = [], doors = [4.5, -.7]
  for (const sgn of [-1, 1]) { let z = -5.0; for (const e of sgn < 0 ? [-1.35, -.05, 1.6, 3.85, 5.15] : [-3.5, -2, -.5, 1, 2.5, 4, 5.0]) { if (!(sgn < 0 && doors.some(d => Math.abs((z + e) / 2 - d) < .7))) win.push(bx(.03, 1.0, e - z - .14, sgn * X, 2.08, (z + e) / 2)); z = e } frame.push(bx(.035, .1, 10.5, sgn * X, 1.42, -.05), bx(.035, .06, 10.3, sgn * X, 2.66, -.05)) }
  for (const d of doors) { win.push(bx(.03, 1.85, .52, -X - .01, 1.6, d - .29), bx(.03, 1.85, .52, -X - .01, 1.6, d + .29)); frame.push(bx(.05, 2.06, .07, -X - .02, 1.6, d - .6), bx(.05, 2.06, .07, -X - .02, 1.6, d + .6), bx(.05, .07, 1.27, -X - .02, 2.6, d), bx(.05, 1.9, .04, -X - .02, 1.6, d)) }
  const hub = (x, z) => { const g = new T.CylinderGeometry(.27, .27, .06, 14); g.rotateZ(Math.PI / 2); g.translate(x, .5, z); return g }
  const dark = mergeG([...win, bx(2.24, 1.5, .06, 0, 1.98, 5.5), bx(2.0, .8, .06, 0, 2.2, -5.5), bx(2.3, .3, .06, 0, 2.78, 5.52), bx(.1, .34, .2, 1.43, 2.3, 5.1), bx(.1, .34, .2, -1.43, 2.3, 5.1), ...[-1, 1].flatMap(s => [wheel(.5, .34, s * 1.1, 3.4), wheel(.5, .34, s * 1.1, -3.3)]), bx(2.4, .3, 10.4, 0, .5, 0), bx(2.3, .16, .1, 0, .62, 5.5), bx(2.3, .16, .1, 0, .62, -5.5)])
  const trim = mergeG([...frame, ...[-1, 1].flatMap(s => [hub(s * 1.28, 3.4), hub(s * 1.28, -3.3)]), bx(.5, .2, .06, .8, 1.02, 5.53), bx(.5, .2, .06, -.8, 1.02, 5.53), bx(.6, .5, .06, 0, 1.0, 5.53)])
  const sign = mergeG([bx(1.9, .2, .04, 0, 2.78, 5.56), bx(.03, .2, 1.3, -X - .012, 2.5, 2.3), bx(.4, .16, .05, .85, 1.3, -5.53), bx(.4, .16, .05, -.85, 1.3, -5.53)])
  return { body, dark, trim, sign }
}
export const LIFE = { cars: [], ppl: [] }

/* ---------- 땅 ---------- */
function terrain({ mid, far, sf }) {
  const g = new T.Group(), add = (geo, m, y, o) => { const q = new T.Mesh(geo, m); q.position.y = y; q.receiveShadow = true; q.renderOrder = o; g.add(q); return q }
  const cg = new T.CircleGeometry(3400, 64).rotateX(-Math.PI / 2); add(cg, std(0x384831, 1), -4, -3)
  add(new T.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ map: far, roughness: 1 }), -1.5, -2)
  const mm = new T.MeshStandardMaterial({ map: mid, roughness: 1 }); add(new T.PlaneGeometry(960, 960).rotateX(-Math.PI / 2), mm, 0, -1)
  // 단지 바닥: 공식 배치도 그림. 바깥 인도보다 조금 높게 얹고 둘레는 낮은 옹벽
  const P = D.site, s = new T.ShapeGeometry(new T.Shape(P.map(([x, z]) => new T.Vector2(x, -z)))); s.rotateX(-Math.PI / 2); { const p = s.attributes.position, u = s.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + 270) / 540, 1 - (p.getZ(i) + 270) / 540) } add(s, new T.MeshStandardMaterial({ map: sf, roughness: 1 }), Y1, 0)
  const sk = new Bag(); let ar = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1] }); P.forEach((a, i) => { const b = P[(i + 1) % P.length]; ar < 0 ? sk.quad(M.wall, a, b, -.5, Y1, 0, 1, 0, 1) : sk.quad(M.wall, b, a, -.5, Y1, 0, 1, 0, 1) });  g.add(sk.build({ cast: false }))
  // 출입구 안쪽 차도: 배치도 윤곽을 따라 또렷하게 다시 그림
  const as = new T.MeshStandardMaterial({ color: 0x4d5054, roughness: .95 }), sh = (pts, m, y, holes = [], o = 1) => { const f = l => l.map(q => { const p = W(...q); return new T.Vector2(p[0], -p[1]) }), s = new T.Shape(f(pts)); for (const h of holes) s.holes.push(new T.Path(f(h))); const G = new T.ShapeGeometry(s); G.rotateX(-Math.PI / 2); add(G, m, y, o) }
  const cur = l => new T.CatmullRomCurve3(l.map(q => { const p = W(...q); return V(p[0], 0, p[1]) }), false, 'centripetal'), wm = std(0xcdcecf, .85), ym = std(0xa8975a, .85), line = (l, m, dash) => { const c = cur(l), L = c.getLength(); if (!dash) { const r = ribbon(c, .14, m, 0, Y1 + .06, 40); g.add(r); return } for (let d = 0; d < L - 2; d += 6) { const a = c.getPointAt(d / L), b = c.getPointAt((d + 2.4) / L), r = ribbon(new T.LineCurve3(a, b), .13, m, 0, Y1 + .06, 1); g.add(r) } }
  sh([[738, 577], [752, 588], [768, 606], [776, 626], [770, 643], [755, 655], [740, 668], [780, 669], [797, 674], [806, 686], [809, 780], [835, 782], [845, 768], [868, 760], [884, 745], [887, 690], [878, 668], [848, 620], [830, 590], [820, 566], [818, 525], [770, 530]], as, Y1 + .035)
  line([[798, 562], [808, 592], [823, 625], [836, 662]], ym); line([[782, 580], [797, 610], [806, 645], [812, 690]], wm, 1); line([[812, 562], [832, 600], [858, 645], [874, 685]], wm, 1)
  sh([[841, 697], [843, 687], [848, 681], [853, 679], [858, 681], [863, 687], [865, 697], [863, 707], [858, 713], [853, 715], [848, 713], [843, 707]], std(0x9a9ea0, .95), Y1 + .1, [], 2)
  sh([[1732, 940], [1700, 958], [1672, 967], [1645, 967], [1600, 952], [1510, 952], [1487, 959], [1470, 973], [1464, 995], [1464, 1090], [1475, 1112], [1500, 1126], [1655, 1128], [1655, 1103], [1590, 1102], [1570, 1094], [1559, 1075], [1559, 1060], [1568, 1046], [1585, 1038], [1640, 1036], [1700, 1011], [1722, 1004], [1765, 1010], [1762, 960]], as, Y1 + .035, [[[1487, 1000], [1500, 981], [1512, 976], [1600, 976], [1600, 1014], [1532, 1014], [1532, 1083], [1520, 1096], [1508, 1099], [1495, 1092], [1487, 1080]]])
  { const ap = as.clone(); ap.polygonOffset = true; ap.polygonOffsetFactor = -6; ap.polygonOffsetUnits = -6; sh([[1700, 957], [1728, 944], [1763, 1010], [1740, 1014]], ap, .5, [], 6) }
  line([[1602, 995], [1668, 994], [1722, 974]], ym); line([[1604, 983], [1665, 983], [1705, 966]], wm, 1); line([[1636, 1008], [1690, 1003], [1728, 990]], wm, 1)
  return g
}

/* ---------- 도로 ---------- */
const RD = [], ROADS = D.roads
const OPEN = [[...W(782, 550), 13], [...W(1742, 976), 11.5]]
const XW = [], JX = []
function roads() {
  const yG = () => YR
  const g = new T.Group(), SW = 3, buf = {}, put = (m, a, b, c, d) => { const mx = (a[0] + d[0]) / 2, mz = (a[2] + d[2]) / 2; const q = buf[m] ??= { p: [], i: [] }, k = q.p.length / 3; q.p.push(...a, ...b, ...c, ...d); q.i.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) }
  for (const [name, lanes, cw, pts] of ROADS) {
    const c = new T.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), L = c.getLength(), n = Math.round(L), sp = c.getSpacedPoints(n), P = []
    for (let i = 0; i <= n; i++) { const a = sp[Math.max(0, i - 1)], b = sp[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; P.push({ x: sp[i].x, z: sp[i].z, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l }) }
    RD.push({ name, lanes, cw, P, L, step: L / n })
  }
  const yOf = () => YR
  // 다른 도로와 만나는 구간(교차로)은 인도와 차선을 끊는다
  for (const r of RD) for (const p of r.P) {
    p.y = Math.max(...[-1, -.5, 0, .5, 1].map(k => yOf(p.x - p.tz * k * (r.cw / 2 + 4.4), p.z + p.tx * k * (r.cw / 2 + 4.4)))); p.cut = false
    for (const o of RD) if (o !== r) { const lim = (o.cw / 2 + SW + 1) ** 2; for (let j = 0; j < o.P.length; j += 2) { const q = o.P[j]; if ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 < lim) { p.cut = true; break } } if (p.cut) break }
  }
  // 네거리: 만나는 길들의 실제 가장자리에서 모서리 곡선을 만들어 차도·자전거길·인도를 한 외곽선으로 잇는다
  const HUBS = []
  { // 길이 만나는 자리를 모두 찾는다(중심선이 4m 안으로 가까워지는 곳), 가까운 것끼리는 하나로
    for (let i = 0; i < RD.length; i++) for (let j = i + 1; j < RD.length; j++) { const A = RD[i].P, B = RD[j].P; let best = 16, bx = 0, bz = 0; for (let a = 0; a < A.length; a += 3) for (let b = 0; b < B.length; b += 3) { const d = (A[a].x - B[b].x) ** 2 + (A[a].z - B[b].z) ** 2; if (d < best) { best = d; bx = (A[a].x + B[b].x) / 2; bz = (A[a].z + B[b].z) / 2 } else if (d > 40000) b += 60 } if (best < 16 && !JX.some(([x, z]) => (x - bx) ** 2 + (z - bz) ** 2 < 1600)) JX.push([bx, bz]) }
  }
  for (const [cx, cz] of JX) {
    const arms = []
    for (const r of RD) { let im = -1, dm = 196; r.P.forEach((p, i) => { const d = (p.x - cx) ** 2 + (p.z - cz) ** 2; if (d < dm) { dm = d; im = i } }); if (im < 0) continue; const n = r.P.length - 1; for (const sg of [-1, 1]) if (sg < 0 ? im > 14 : im < n - 14) { const q = r.P[Math.max(0, Math.min(n, im + sg * 22))]; arms.push({ r, i0: im, sg, n, ang: Math.atan2(q.z - cz, q.x - cx), hw: r.cw / 2 + .2, sw: r.lanes >= 4 ? 4.2 : 2.6, big: r.lanes >= 4 }) } }
    if (arms.length < 3) continue
    arms.sort((a, b) => a.ang - b.ang)
    arms.forEach((a, k) => { let m = 9; for (const b of [arms[(k + 1) % arms.length], arms[(k + arms.length - 1) % arms.length]]) { const th = b.ang - a.ang, sn = Math.abs(Math.sin(th)); if (sn > .35) m = Math.max(m, (b.hw + b.sw) / sn + (a.hw + a.sw) * Math.max(0, Math.cos(th)) / sn + 3.5) } m = Math.min(m, 46)
      a.im = Math.max(1, Math.min(a.n - 1, a.i0 + a.sg * Math.round(m / a.r.step))); const P = a.r.P, p = P[a.im]; a.M = [p.x, p.z]; a.u = [p.tx * a.sg, p.tz * a.sg]
      for (let i = a.i0; i !== a.im; i += a.sg) P[i].cut = true; for (let i = a.im, c = 0; c < 45 && i > 0 && i < a.n; i += a.sg, c++) P[i].cut = false })
    HUBS.push({ c: [cx, cz], arms })
  }
  for (const r of RD) {
    const { P, cw, lanes } = r, n = P.length - 1, at = (i, o, dy) => { const p = P[i]; return [p.x - p.tz * o, p.y + dy, p.z + p.tx * o] }
    const strip = (m, i0, i1, o0, o1, dy) => { for (let i = i0; i < i1; i++) put(m, at(i, o0, dy), at(i, o1, dy), at(i + 1, o0, dy), at(i + 1, o1, dy)) }
    strip('asph', 0, n, -cw / 2 - .2, cw / 2 + .2, 0)
    // 교차로까지 남은 거리
    const gap = new Array(n + 1).fill(99); let d = 99; for (let i = 0; i <= n; i++) { d = P[i].cut ? 0 : d + 1; gap[i] = d } d = 99; for (let i = n; i >= 0; i--) { d = P[i].cut ? 0 : d + 1; gap[i] = Math.min(gap[i], d) }
    const dep = (i, s, D) => { const p = P[i]; let best = 0; for (const [x, z, r, sq] of OPEN) { const dx = x - p.x, dz = z - p.z, al = Math.abs(dx * p.tx + dz * p.tz), la = (dx * -p.tz + dz * p.tx) * s; if (la < -3 || la > cw / 2 + 14 || al > r) continue; const e = sq ? -1 : al - (r - 3.5); best = Math.max(best, e <= 0 ? 99 : D * (1 - Math.sqrt(1 - (1 - e / 3.5) ** 2))) } return best }
    for (let i = 0; i < n; i++) {
      if (P[i].cut || P[i + 1].cut) continue
      for (const s of [-1, 1]) { const big = lanes >= 4, e0 = cw / 2 + .2, D = big ? 4.2 : 2.6, m0 = e0 + (big ? 2 : 0), b0 = e0 + D, k0 = e0 + Math.min(D, dep(i, s, D)), k1 = e0 + Math.min(D, dep(i + 1, s, D)) // k: 입구에서 차도가 인도 안으로 둥글게 파고든 깊이
        const band = (mt, lo, hi, dy) => { const a0 = Math.max(lo, Math.min(hi, k0)), a1 = Math.max(lo, Math.min(hi, k1)); if (hi - a0 < .01 && hi - a1 < .01) return; put(mt, at(i, s * a0, dy), at(i, s * hi, dy), at(i + 1, s * a1, dy), at(i + 1, s * hi, dy)) }
        if (big) band('bike', e0, m0, .16); band('walk', m0, b0, .16)
        if (k0 > e0 || k1 > e0) put('asph', at(i, s * e0, .02), at(i, s * k0, .02), at(i + 1, s * e0, .02), at(i + 1, s * k1, .02))
        if (k0 < b0 - .01 || k1 < b0 - .01) put('curb', at(i, s * (k0 - .25), .17), at(i, s * k0, .17), at(i + 1, s * (k1 - .25), .17), at(i + 1, s * k1, .17)) }
      if (XW.some(([x, z]) => (P[i].x - x) ** 2 + (P[i].z - z) ** 2 < 4.5)) { for (let o = -cw / 2 + .6; o < cw / 2 - .9; o += 1.1) put('white', at(i, o, .04), at(i, o + .55, .04), at(i + 1, o, .04), at(i + 1, o + .55, .04)); continue }
      const g0 = Math.min(gap[i], gap[i + 1])
      if (g0 >= 2 && g0 <= 5) { for (let o = -cw / 2 + .6; o < cw / 2 - .9; o += 1.1) put('white', at(i, o, .04), at(i, o + .55, .04), at(i + 1, o, .04), at(i + 1, o + .55, .04)); continue } // 횡단보도
      if (g0 === 7) { put('white', at(i, -cw / 2 + .3, .04), at(i, cw / 2 - .3, .04), at(i + 1, -cw / 2 + .3, .04), at(i + 1, cw / 2 - .3, .04)); continue } // 정지선
      if (g0 < 7) continue
      if (r.name === '41M 도로' && g0 > 14) { put('green', at(i, -1, .2), at(i, 1, .2), at(i + 1, -1, .2), at(i + 1, 1, .2)); for (const o of [-1.15, 1]) put('curb', at(i, o, .22), at(i, o + .15, .22), at(i + 1, o, .22), at(i + 1, o + .15, .22)) } else
      for (const o of lanes > 2 ? [-.22, .1] : [-.06]) put('yellow', at(i, o, .04), at(i, o + .12, .04), at(i + 1, o, .04), at(i + 1, o + .12, .04)) // 중앙선
      for (const s of [-1, 1]) put('white', at(i, s * (cw / 2 - .3) - .06, .04), at(i, s * (cw / 2 - .3) + .06, .04), at(i + 1, s * (cw / 2 - .3) - .06, .04), at(i + 1, s * (cw / 2 - .3) + .06, .04))
      if (i % 8 < 3) { const lw = (cw - .6) / lanes; for (let k = 1; k < lanes; k++) if (k !== lanes / 2) { const o = -cw / 2 + .3 + k * lw; put('white', at(i, o - .06, .04), at(i, o + .06, .04), at(i + 1, o - .06, .04), at(i + 1, o + .06, .04)) } }
    }
  }
  for (const { c, arms } of HUBS) {
    const R = u => [-u[1], u[0]], hy = Math.max(...arms.map(a => a.r.P[a.im].y)), Y = (x, z, dy) => [x, hy + dy, z], ring = []
    const edge = (a, o, s) => [a.M[0] + R(a.u)[0] * o * s, a.M[1] + R(a.u)[1] * o * s]
    const curve = (a, b, oa, ob) => { const A = edge(a, oa, 1), B = edge(b, ob, -1), cr = a.u[0] * b.u[1] - a.u[1] * b.u[0]; let C = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (Math.abs(cr) > .3) { const t = ((B[0] - A[0]) * b.u[1] - (B[1] - A[1]) * b.u[0]) / cr; C = [A[0] + a.u[0] * t, A[1] + a.u[1] * t] } const o = []; for (let k = 0; k <= 16; k++) { const t = k / 16, w = 1 - t; o.push([w * w * A[0] + 2 * w * t * C[0] + t * t * B[0], w * w * A[1] + 2 * w * t * C[1] + t * t * B[1]]) } return o }
    arms.forEach((a, k) => { const b = arms[(k + 1) % arms.length], both = a.big && b.big, I = curve(a, b, a.hw, b.hw), O = curve(a, b, a.hw + a.sw, b.hw + b.sw), Mi = both ? curve(a, b, a.hw + 2, b.hw + 2) : null
      for (let q = 0; q < 16; q++) { if (both) { put('bike', Y(...I[q], .16), Y(...Mi[q], .16), Y(...I[q + 1], .16), Y(...Mi[q + 1], .16)); put('walk', Y(...Mi[q], .16), Y(...O[q], .16), Y(...Mi[q + 1], .16), Y(...O[q + 1], .16)) } else put('walk', Y(...I[q], .16), Y(...O[q], .16), Y(...I[q + 1], .16), Y(...O[q + 1], .16)) }
      ring.push(...I) })
    for (const [a, b, d] of T.ShapeUtils.triangulateShape(ring.map(([x, z]) => new T.Vector2(x, z)), [])) put('asph', Y(...ring[a], .03), Y(...ring[b], .03), Y(...ring[a], .03), Y(...ring[d], .03))
  }
  const mat = { asph: std(0x4d5054, .95), walk: std(0x858487, .95), bike: std(0x987b78, .95), curb: std(0x858487, .95), white: std(0xcdcecf, .85), yellow: std(0xa8975a, .85), green: std(0x3f6238, 1), pave: new T.MeshStandardMaterial({ map: paver(), roughness: .95 }), ja: new T.MeshStandardMaterial({ color: 0x4d5054, roughness: .95, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), fa: new T.MeshStandardMaterial({ color: 0x4d5054, roughness: .95, transparent: true, opacity: .72 }), fb: new T.MeshStandardMaterial({ color: 0x4d5054, roughness: .95, transparent: true, opacity: .45 }), fc: new T.MeshStandardMaterial({ color: 0x4d5054, roughness: .95, transparent: true, opacity: .2 }) }, ord = { ja: 4, fa: 3, fb: 3, fc: 3, pave: 2, green: 5, asph: 3, walk: 4, bike: 4, curb: 4, white: 5, yellow: 5 }

  for (const k in buf) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(buf[k].p, 3)); { const ix = buf[k].i, q = buf[k].p; for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, c = ix[t + 1] * 3, d = ix[t + 2] * 3; if ((q[c + 2] - q[a + 2]) * (q[d] - q[a]) - (q[c] - q[a]) * (q[d + 2] - q[a + 2]) < 0) { const w = ix[t + 1]; ix[t + 1] = ix[t + 2]; ix[t + 2] = w } } } b.setIndex(buf[k].i); if (k === 'pave') { const q = buf[k].p, uv = []; for (let i = 0; i < q.length; i += 3) uv.push(q[i] / 12, q[i + 2] / 24); b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)) } b.computeVertexNormals(); { const nn = b.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 1, 0) } mat[k].side = T.DoubleSide; const m = new T.Mesh(b, mat[k]); m.receiveShadow = true; m.renderOrder = ord[k]; if (k !== 'asph' && k !== 'pave') { mat[k].polygonOffset = true; mat[k].polygonOffsetFactor = -2; mat[k].polygonOffsetUnits = -2 } g.add(m) }
  // 자료가 끝나는 길 끝은 땅빛으로 서서히 묻히게 한다
  const ft = tex(canvas(4, 64, c => { const q = c.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.12, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(0, 0, 4, 64) }), true, false), fm = new T.MeshStandardMaterial({ color: 0x384831, map: ft, transparent: true, roughness: 1, depthWrite: false })
  for (const r of RD) for (const e of [0, 1]) { const n = r.P.length - 1, p = r.P[e ? n : 0]; if (JX.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 30) || r.name === '휴대2교' && e || r.name === '41M 도로' && !e) continue; const s = e ? -1 : 1, m = new T.Mesh(new T.PlaneGeometry(r.cw + 13, 130).rotateX(-Math.PI / 2), fm); m.position.set(p.x + p.tx * s * 62, YR + .6, p.z + p.tz * s * 62); m.rotation.y = Math.atan2(p.tx * s, p.tz * s); m.renderOrder = 7; m.receiveShadow = true; g.add(m) }
  { // 회전교차로: 가운데 섬
    const [cx, cz] = W(285, 832), y = YR, c = (r, h, m, yy) => { const q = new T.Mesh(new T.CylinderGeometry(r, r, h, 48), m); q.position.set(cx, yy, cz); q.receiveShadow = true; g.add(q) }; c(9.6, .3, mat.curb, y + .06); c(8.2, .42, mat.green, y + .1)
    const ring = new T.Mesh(new T.RingGeometry(10.4, 10.55, 64).rotateX(-Math.PI / 2), mat.white); ring.position.set(cx, y + .06, cz); ring.renderOrder = 5; g.add(ring)
  }
  return g
}
export function sky() {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: V(0, 1, 0) }, warm: { value: 0 }, night: { value: 0 } }, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 sun;uniform float warm,night;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 hor=mix(vec3(.80,.88,.93),vec3(.98,.80,.62),warm),top=mix(vec3(.24,.47,.76),vec3(.30,.42,.66),warm);vec3 c=mix(hor,top,pow(y,.52));
if(v.y>.015){vec2 p=v.xz/(v.y+.16)*1.5;float f=smoothstep(.5,.82,fb(p+3.));c=mix(c,mix(vec3(1.),vec3(1.,.9,.82),warm),f*.75*smoothstep(.015,.2,v.y));}
float s=max(dot(v,normalize(sun)),0.);c+=vec3(1.,.92,.75)*(pow(s,700.)*1.6+pow(s,24.)*.16);vec3 nc=mix(vec3(.075,.10,.17),vec3(.012,.022,.055),pow(y,.45));vec3 sv=floor(v*260.);float st=fract(sin(dot(sv,vec3(12.9898,78.233,37.719)))*43758.5453);nc+=vec3(.8,.86,1.)*step(.9985,st)*smoothstep(.06,.3,v.y)*(.35+.65*fract(st*7919.));c=mix(c,nc,night);gl_FragColor=vec4(c,1.);}` })
  const s = new T.Mesh(new T.SphereGeometry(7000, 32, 20), m); s.frustumCulled = false; s.renderOrder = -1; return s
}

/* ---------- 상가·문주·보행육교·작은 건물 ---------- */
const PG = {}
function low(g, P, h, o = {}) { // 낮은 건물: 유리 벽, 흰 처마 띠, 평지붕
  let ar = 0; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; ar += a[0] * b[1] - b[0] * a[1] }); if (ar > 0) P = [...P].reverse(); const bag = new Bag(), y = Y1
  M.shop ??= (() => { const cv = canvas(256, 128, c => { c.fillStyle = '#44474c'; c.fillRect(0, 0, 256, 128); for (let i = 0; i < 4; i++) { const q = c.createLinearGradient(0, 14, 0, 110); q.addColorStop(0, '#3c5262'); q.addColorStop(.6, '#7f9bab'); q.addColorStop(1, '#4a5d69'); c.fillStyle = q; c.fillRect(i * 64 + 4, 14, 56, 100) } }), e = canvas(256, 128, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) c.fillRect(i * 64 + 4, 14, 56, 100) }); return glow(new T.MeshStandardMaterial({ map: tex(cv), emissiveMap: tex(e, false), roughness: .35 }), 0xffc880, .9) })()
  const wl = o.wall || M.shop; P.forEach((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); bag.quad(wl, a, b, y, y + h - .9, 0, Math.max(1, Math.round(l / 3)) / 4, 0, 1); bag.quad(M.white, a, b, y + h - .9, y + h + .5, 0, 1, 0, 1); bag.quad(M.white, b, a, y + h, y + h + .5, 0, 1, 0, 1) }); g.add(bag.build())
  const s = new T.ShapeGeometry(new T.Shape(P.map(([x, z]) => new T.Vector2(x, -z)))); s.rotateX(-Math.PI / 2); const r = new T.Mesh(s, o.roof || M.roof); r.position.y = y + h; r.receiveShadow = true; g.add(r)
}
const rotU = -Math.atan2(HU[1], HU[0])
export const GATES = { main: { c: W(780, 571), a: [85, -54] }, sub: { c: W(1708, 976), a: [46, 84] } }
function gate(g, [px, py], [ax, ay], len, dep, H, txt, lanes) { // 문주: 흰 기둥 둘 위에 넓은 지붕, 금색 글자
  const l = Math.hypot(ax, ay), a = [(CO * ax - SI * ay) / l, (SI * ax + CO * ay) / l], n = [a[1], -a[0]], c = W(px, py), rot = -Math.atan2(a[1], a[0]), w = new Inst(), d = new Inst(), P = (t, m) => [c[0] + a[0] * t + n[0] * m, c[1] + a[1] * t + n[1] * m]
  const put = (I, t, m, y, L, h, D2) => { const q = P(t, m); I.add(q[0], y, q[1], L, h, D2, rot) }
  put(w, 0, 0, Y1 + H, len, 1.1, dep); put(d, 0, 0, Y1 + H - .62, len - .8, .16, dep - .8); for (const s of [-1, 1]) { put(w, s * (len / 2 - .9), 0, Y1 + H / 2, 1.8, H, dep); put(d, s * (len / 2 - 1.85), 0, Y1 + H / 2, .12, H - .8, dep - 1) }
  { const bt = M.bump ??= new T.MeshStandardMaterial({ map: (() => { const t = tex(canvas(64, 8, c => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#2a2c2f' : '#e3b62c'; c.fillRect(i * 8, 0, 8, 8) } })); t.repeat.set(3, 1); return t })(), roughness: .8 }); for (const m of [-dep / 2 - 9]) { const q = P(lanes.hut, m), b = new T.Mesh(new T.BoxGeometry(len * .4, .1, .7), bt); b.position.set(q[0], Y1 + .1, q[1]); b.rotation.y = rot; b.receiveShadow = true; g.add(b) } }
  g.add(w.mesh(M.white), d.mesh(M.glowW ??= glow(std(0xd8cfbf, .6), 0xffd9a0, .9)))
  const t = letter(txt, 1024, 96, '800 74px Pretendard,"Malgun Gothic",sans-serif', '#a9803c'), sm = glow(new T.MeshStandardMaterial({ map: t, emissiveMap: t, transparent: true, roughness: .5 }), 0xffd080, 1.6)
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(10.6, 1), sm), q = P(0, s * (dep / 2 + .05)); m.position.set(q[0], Y1 + H, q[1]); m.rotation.y = Math.atan2(n[0] * s, n[1] * s); g.add(m) }
  const hut = new Inst(), hd = new Inst(); put(hut, lanes.hut, -dep / 2 - 1, Y1 + 1.4, 1.9, 2.8, 3.2); put(hd, lanes.hut, -dep / 2 - 1, Y1 + 2.95, 2.4, .3, 3.8); g.add(hut.mesh(M.shop), hd.mesh(M.char))
  M.armW ??= std(0xf2f1ec, .6); M.armR ??= std(0xd9532b, .6); const post = new Inst() // 차단기: 차가 다가오면 올라간다
  for (const [t0, s, L] of lanes.arms) { const p = P(t0, -dep / 2 - 1.6), dx = a[0] * s, dz = a[1] * s, g1 = new T.BoxGeometry(L, .14, .14); g1.translate(L / 2, 0, 0); const m = new T.Mesh(g1, M.armW); for (let j = 1; j < 4; j++) { const q = new T.Mesh(new T.BoxGeometry(.6, .16, .16), M.armR); q.position.x = L * j / 4; m.add(q) } m.rotation.order = 'YZX'; m.rotation.y = -Math.atan2(dz, dx); m.position.set(p[0], Y1 + 1.05, p[1]); m.castShadow = true; g.add(m); post.add(p[0], Y1 + .6, p[1], .45, 1.2, .45, rot); (LIFE.gates ??= []).push({ m, x: p[0] + dx * L / 2, z: p[1] + dz * L / 2 }) } g.add(post.mesh(M.char))
}
function buildings() {
  const g = new T.Group(), pl = new Inst(), gs = new Inst(), PX = l => l.map(q => W(...q))
  low(g, PX([[606, 677], [724, 598], [746, 629], [627, 706]]), 5.4)                                            // 근린생활시설-1
  low(g, PX([[1622, 1058], [1741, 1058], [1765, 1115], [1767, 1179], [1713, 1179], [1713, 1146], [1702, 1146], [1702, 1095], [1622, 1095]]), 5.4) // 근린생활시설-2
  low(g, PX([[1006, 797], [1050, 797], [1050, 904], [1030, 904], [1030, 860], [1016, 860], [1016, 806], [1006, 806]]), 4.4)   // 어린이집(111동 1층)
  low(g, PX([[1191, 781], [1245, 781], [1245, 802], [1191, 802]]), 4)                                           // 경로당(112동 1층)
  low(g, PX([[1345, 480], [1393, 480], [1393, 520], [1345, 520]]), 4)                                           // 게스트하우스
  for (const [x, y, w, d, r] of [[690, 655, 16, 26, -34], [725, 617, 9, 24, -34], [645, 681, 9, 24, -34], [1645, 1077, 9, 19, 0], [1665, 1077, 9, 19, 0], [1685, 1077, 9, 19, 0], [1705, 1077, 9, 19, 0], [1725, 1077, 9, 19, 0], [1733, 1101, 18, 9, 0], [1733, 1141, 18, 9, 0], [1733, 1161, 18, 9, 0], [1040, 818, 9, 15, 0], [1040, 845, 9, 15, 0], [1040, 880, 9, 15, 0], [1369, 499, 26, 18, 0], [1205, 791, 14, 9, 0], [1230, 791, 14, 9, 0]]) { const q = W(x, y), h = x === 1040 ? 4.4 : x < 1300 && y > 700 || x === 1369 ? 4 : 5.4; pl.add(q[0], Y1 + h + .15, q[1], w * .3, .3, d * .3, rotU - r * Math.PI / 180) } g.add(pl.mesh(std(0x9cc436, 1), false))
  { const br = new Inst(), sl = new Inst(), wh = new Inst(), cA = new Inst(), cB = new Inst(), cC = new Inst(), at = (x, y, dx = 0, dz = 0) => { const q = W(x, y); return [q[0] + HU[0] * dx + HV[0] * dz, q[1] + HU[1] * dx + HV[1] * dz] }
    for (const [x, y, w, d] of [[654, 879, 5, 8.6], [995, 742, 5.6, 5.6], [1035, 1074, 9, 4.8], [610, 1122, 9, 4.8], [1513, 691, 9, 4.8], [1418, 1189, 9, 4.8], [1032, 498, 4.6, 8.4]]) { // 쉼터(퍼걸러)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = at(x, y, sx * (w / 2 - .3), sz * (d / 2 - .3)); br.add(q[0], Y1 + 1.4, q[1], .28, 2.8, .28, rotU) }
      const q = at(x, y); br.add(q[0], Y1 + 2.9, q[1], w + .6, .22, d + .6, rotU); for (let t = -w / 2; t <= w / 2 + .01; t += .7) { const p = at(x, y, t); sl.add(p[0], Y1 + 3.1, p[1], .16, .2, d + .9, rotU) } }
    for (const [x, y, k] of [[565, 1040, 0], [1150, 640, 1], [1122, 905, 0], [1150, 1175, 1]]) { // 놀이터: 조합 놀이대와 미끄럼틀, 그네
      for (const [ox, oz, h] of k ? [[-2.2, 0, 3.3], [1.4, -1.6, 2.6]] : [[-1.6, .4, 3]]) { let q = at(x, y, ox, oz); wh.add(q[0], Y1 + h * .38, q[1], 2, .16, 2, rotU); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const e = at(x, y, ox + sx * .9, oz + sz * .9); wh.add(e[0], Y1 + h / 2, e[1], .14, h, .14, rotU) } cA.add(q[0], Y1 + h + .25, q[1], 2.6, .5, 2.6, rotU); q = at(x, y, ox, oz + 2.7); cB.add(q[0], Y1 + h * .2, q[1], .8, .12, 3.7, rotU, h * .1) }
      const s = at(x, y, 3.4, 2.2); cC.add(s[0], Y1 + 2.3, s[1], 3.4, .14, .14, rotU); for (const e of [-1, 1]) { const q = at(x, y, 3.4 + e * 1.7, 2.2); cC.add(q[0], Y1 + 1.15, q[1], .14, 2.3, .9, rotU) } for (const e of [-.6, .6]) { const q = at(x, y, 3.4 + e, 2.2); cA.add(q[0], Y1 + .55, q[1], .5, .06, .22, rotU) } }
    { const q = at(1258, 1178); wh.add(q[0], Y1 + .95, q[1], 6.4, .7, .04, rotU); for (const e of [-1, 1]) { const p = at(1258, 1178, e * 3.2); wh.add(p[0], Y1 + .8, p[1], .1, 1.6, .1, rotU) } } // 운동 코트 그물
    g.add(br.mesh(std(0x4b3a30, .8)), sl.mesh(std(0x6a5242, .8), false), wh.mesh(std(0xe9e9e4, .7)), cA.mesh(std(0xf0a63a, .6)), cB.mesh(std(0x2f8fd0, .5)), cC.mesh(std(0x2f9d78, .6)))
    low(g, PX([[925, 1021], [965, 1021], [965, 1038], [925, 1038]]), 3.2) // 연못가 티하우스
    { const q = at(1186, 575), m = new T.Mesh(new T.BoxGeometry(32.4, 1.5, 6), new T.MeshStandardMaterial({ color: 0x9fbccb, transparent: true, opacity: .55, roughness: .15 })); m.position.set(q[0], Y1 + .75, q[1]); m.rotation.y = rotU; g.add(m); for (let t = -16.2; t <= 16.3; t += 5.4) { const p = at(1186, 575, t); gs.add(p[0], Y1 + .8, p[1], .16, 1.6, 6.1, rotU) } } // 지하 커뮤니티 채광창
  }
  gate(g, [780, 571], [85, -54], 31, 6, 6.2, '천안아산역 그랑시티 필하우스', { hut: -.4, arms: [[-1.9, -1, 7], [1.2, 1, 7]] })
  gate(g, [1708, 976], [46, 84], 27, 5, 5.6, '그랑시티 필하우스', { hut: 2.4, arms: [[.8, -1, 6.4], [4, 1, 5.6]] })
  { const c = W(1552, 995), m = new T.Mesh(new T.BoxGeometry(26, .18, 7.4), new T.MeshStandardMaterial({ color: 0x3f6fb0, transparent: true, opacity: .62, roughness: .2 })); m.position.set(c[0], Y1 + 3.1, c[1]); m.rotation.y = rotU; g.add(m); for (const s of [-1, 1]) for (let t = -12.5; t < 13; t += 5) gs.add(c[0] + HU[0] * t + HV[0] * s * 3.6, Y1 + 1.55, c[1] + HU[1] * t + HV[1] * s * 3.6, .2, 3.1, .2, rotU); const pit = new T.Mesh(new T.PlaneGeometry(25, 6.6).rotateX(-Math.PI / 2), std(0x2b2e32, 1)); pit.position.set(c[0], Y1 + .04, c[1]); pit.rotation.y = rotU; pit.renderOrder = 1; g.add(pit) } // 지하주차장 경사로 지붕
  { // 41M 도로를 건너는 보행육교
    const a = W(1312, 1262), b = W(1318, 1432), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], r = -Math.atan2(u[1], u[0]), y = 6.4, dk = new Inst(), rl = new Inst(), cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2; dk.add(cx, y, cz, l, .8, 3.6, r)
    for (const s of [-1, 1]) { rl.add(cx - u[1] * s * 1.75, y + 1.1, cz + u[0] * s * 1.75, l, 1.3, .08, r); const e = s < 0 ? a : b; for (const o of [-1.2, 1.2]) dk.add(e[0] - u[0] * s * 1.2 - u[1] * o, y / 2, e[1] - u[1] * s * 1.2 + u[0] * o, .7, y, .7, r); const n = 16; for (let i = 0; i < n; i++) { const d = i * .75 + .4, h = y + .4 - (i + 1) * (y + .3) / n; dk.add(e[0] + u[0] * s * d, h / 2 + .1, e[1] + u[1] * s * d, .78, Math.max(h, .1), 3, r) } } // 양쪽 계단
    g.add(dk.mesh(std(0xc9cac7, .8)), rl.mesh(new T.MeshStandardMaterial({ color: 0x9fb9c6, transparent: true, opacity: .45, roughness: .2 }), false)) }
  { // 휴대2교 난간
    const p = [W(188, 727), W(20, 548)], q = W(-181, 0), L = ROADS.find(r => r[0] === '휴대2교')[3], c = new T.CatmullRomCurve3(L.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), n = Math.round(c.getLength() / 3); for (let i = 1; i < n; i++) { const t = c.getPointAt(i / n), d = c.getTangentAt(i / n); if (!D.riv.some(q => Math.hypot(q[0] - t.x, q[1] - t.z) < 34)) continue; for (const s of [-1, 1]) { const x = t.x - d.z * s * 12.9, z = t.z + d.x * s * 12.9, r = -Math.atan2(d.z, d.x); gs.add(x, 1.2, z, 3.1, .18, .18, r); gs.add(x, .8, z, 3.1, .1, .1, r); gs.add(x, .5, z, .3, 1.5, .3, r) } } }
  g.add(gs.mesh(std(0xd6d8d8, .6)))
  return g
}

/* ---------- 차와 사람 ---------- */
function traffic(g) {
  const path = n => RD.find(r => r.name === n), cs = [0xf4f4f2, 0xd8dade, 0x2b2e33, 0xf4f4f2, 0xa7adb5, 0xc22a2a, 0x2a4f9c, 0xf4f4f2, 0x6d737b, 0xe8e6e0], list = LIFE.cars, PARKED = []
  for (const [n, m, bus] of [['41M 도로', 74, 1], ['아산역로', 8, 0], ['2BL 남측 도로', 6, 0], ['부출입구 앞 도로', 5, 0], ['초등학교 옆 도로', 6, 0], ['북측 진입도로', 2, 0]]) { const r = path(n); for (let i = 0; i < m; i++) { const dir = i % 2 ? 1 : -1, lw = (r.cw - .6) / r.lanes, k = r.lanes > 3 ? i % 4 < 2 ? 0 : (r.lanes > 4 ? 1 + i % 3 % 2 : 1) : 0, isBus = bus && i % 11 === 5; list.push({ r, dir, lane: dir * lw * (k + .5), s0: rnd() * r.P.length, v: (isBus ? 8 : 10) + rnd() * 4, bus: isBus, col: isBus ? (i % 2 ? 0x2f6fd0 : 0x3a9d5c) : cs[(i * 3 + list.length) % cs.length] }) } }
  const seg = (R, i0, i1, k) => { const d = i1 > i0 ? 1 : -1, lo = (R.cw - .6) / R.lanes * (k + .5) * d, o = []; for (let i = i0; (i1 - i) * d > 0; i += 6 * d) { const q = R.P[i]; o.push(V(q.x - q.tz * lo, 0, q.z + q.tx * lo)) } return o }
  const run = (pts, n, v, gate, sh = 0) => { const c = new T.CatmullRomCurve3(pts, false, 'centripetal'), m = Math.round(c.getLength()), sp = c.getSpacedPoints(m), GP = sp.map((q, i) => { const a = sp[Math.max(0, i - 1)], b = sp[Math.min(m, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: q.x, y: YR, z: q.z, tx: (b.x - a.x) / l, tz: (b.z - a.z) / l } }); GP.forEach((q, i) => { let s = 0; for (let k = -3; k <= 3; k++) { const w = GP[Math.max(0, Math.min(m, i + k))]; s += inSite(w.x, w.z) ? Y1 : YR } q.y = s / 7 }); for (let i = 0; i < n; i++) list.push({ r: { P: GP }, dir: 1, lane: 0, s0: (i + .2 + sh) * GP.length / n, v, gate, bus: false, col: cs[(i * 3 + list.length) % cs.length] }) }
  const A = path('27M 도로'), B = path('23M 도로'), C = path('휴대2교'), rc = W(285, 832), arc = (R, S) => { // 회전교차로를 시계 반대 방향으로 돌아 나간다
    const an = r => { const q = r.P[26]; return Math.atan2(-(q.z - rc[1]), q.x - rc[0]) }; let a = an(R) + .55, b = an(S) - .55; while (b < a) b += Math.PI * 2; const o = []; for (let t = a; t < b + .01; t += .35) o.push(V(rc[0] + Math.cos(t) * 13.6, 0, rc[1] - Math.sin(t) * 13.6)); return o }
  const eN = r => r.P.length - 4; for (const [R, S, n] of [[A, B, 5], [B, A, 5], [C, B, 7], [B, C, 7], [A, C, 5], [C, A, 5]]) run([...seg(R, eN(R), 27, n % 2), ...arc(R, S), ...seg(S, 28, eN(S), n % 2)], n, 9 + rnd() * 2, 0, rnd() * .7)
  const near = (R, p) => { let bi = 0, bd = 1e9; R.P.forEach((w, j) => { const d = (w.x - p[0]) ** 2 + (w.z - p[1]) ** 2; if (d < bd) { bd = d; bi = j } }); return bi }, inn = l => l.map(q => { const p = W(...q); return V(p[0], 0, p[1]) })
  const g1 = near(B, W(760, 530)), g2 = near(B, W(1740, 950)), i = B.P.length
  run([...seg(B, 60, g1 - 12, 1), ...inn([[752, 547], [768, 562], [785, 586], [800, 622], [810, 665], [814, 710], [820, 745], [840, 762], [862, 752], [874, 725], [872, 690], [860, 655], [845, 620], [826, 585], [812, 558], [808, 532], [826, 507]]), ...seg(B, g1 + 32, g2 - 30, 1)], 5, 6.5, 1)
  run([...seg(B, g2 - 150, g2 - 11, 1), ...inn([[1732, 938], [1720, 957], [1700, 972], [1670, 975], [1640, 968], [1560, 963], [1505, 967], [1476, 990], [1468, 1040], [1475, 1092], [1505, 1112], [1537, 1095], [1546, 1055], [1572, 1028], [1620, 1020], [1665, 1012], [1700, 1001], [1728, 994], [1750, 1002]]), ...seg(B, g2 + 20, i - 6, 1)], 4, 6.5, 1)
  const cg = carGeo(), bg = busGeo(), nc = list.filter(c => !c.bus).length + PARKED.length, nb = list.filter(c => c.bus).length, paint = () => std(0xffffff, .35, { metalness: .25 }), dk = std(0x1c2630, .12, { metalness: .65 }), col = new T.Color()
  const cb = new T.InstancedMesh(cg.body, paint(), nc), cd = new T.InstancedMesh(cg.dark, dk, nc), bb = new T.InstancedMesh(bg.body, paint(), Math.max(1, nb)), bd = new T.InstancedMesh(bg.dark, dk, Math.max(1, nb)), bt = new T.InstancedMesh(bg.trim, std(0xdfe3e7, .3, { metalness: .5 }), Math.max(1, nb)), bs = new T.InstancedMesh(bg.sign, new T.MeshBasicMaterial({ color: 0xffb02e, toneMapped: false }), Math.max(1, nb)), N = list.length
  let ic = 0, ib = 0; for (const c of list) { c.i = c.bus ? ib++ : ic++; (c.bus ? bb : cb).setColorAt(c.i, col.setHex(c.col)) }
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(); PARKED.forEach(([x, y, z, ry], k) => { E.set(0, ry, 0); cb.setMatrixAt(ic + k, M4.compose(V(x, y, z), Q.setFromEuler(E), V(1, 1, 1))); cd.setMatrixAt(ic + k, M4); cb.setColorAt(ic + k, col.setHex(cs[(k * 7) % cs.length])) })
  // 밤: 앞을 비추는 전조등 불빛과 빨간 미등
  const lit = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: 0xfff1c4, toneMapped: false }), N), pg = new T.PlaneGeometry(1, 1); pg.rotateX(-Math.PI / 2)
  const beam = new T.InstancedMesh(pg, new T.MeshBasicMaterial({ map: tex(canvas(64, 128, (c) => { const q = c.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,238,190,1)'); q.addColorStop(.35, 'rgba(255,238,190,.45)'); q.addColorStop(1, 'rgba(255,238,190,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 128); const e = c.createLinearGradient(0, 0, 64, 0); e.addColorStop(0, '#000'); e.addColorStop(.3, 'rgba(0,0,0,0)'); e.addColorStop(.7, 'rgba(0,0,0,0)'); e.addColorStop(1, '#000'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = e; c.fillRect(0, 0, 64, 128) }), true, false), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), N), tail = new T.InstancedMesh(geo, new T.MeshBasicMaterial({ color: 0xff2a1e, transparent: true, opacity: 0, toneMapped: false }), N)
  beam.userData.k = .75; tail.userData.k = 1; beam.renderOrder = 6; nightOnly.push(beam, tail)
  for (const m of [cb, cd, bb, bd, bt, bs, lit, beam, tail]) { m.frustumCulled = false; g.add(m) } cb.castShadow = bb.castShadow = false; cb.material.side = bb.material.side = cd.material.side = T.DoubleSide
  Object.assign(LIFE, { cb, cd, bb, bd, bt, bs, lit, beam, tail })
  const P = LIFE.ppl, shirts = [0x2f4f7f, 0x8a3b3b, 0x3d6b4f, 0xd9d4c7, 0x30343a, 0xb98a3c, 0x6a5a8c, 0xc7ccd3, 0x1f2a44, 0xa35d3a]
  const walkers = (a, b, n, w, yf) => { a = W(...a); b = W(...b); const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; for (let i = 0; i < n; i++) { const o = (rnd() - .5) * w, s = Math.min(l, 40 + rnd() * 60), t0 = rnd() * (l - s), q = t => [a[0] + ux * t - uz * o, a[1] + uz * t + ux * o]; P.push({ a: q(t0), b: q(t0 + s), l: s, v: 1 + rnd() * .5, ph: rnd() * 200, h: .92 + rnd() * .14, yf: yf || ((x, z) => ground(x, z) + .02) }) } }
  walkers([1277, 400], [1277, 1215], 22, 5); walkers([1312, 1266], [1318, 1428], 5, 2, () => 6.82); walkers([1090, 905], [1240, 905], 6, 14); walkers([640, 830], [640, 1000], 5, 3)
  const tg = new T.CylinderGeometry(.15, .19, .62, 8); tg.translate(0, 1.2, 0); const hg = new T.SphereGeometry(.125, 10, 8); hg.translate(0, 1.66, 0); const lg = new T.BoxGeometry(.13, .86, .15); lg.translate(0, -.43, 0)
  const torso = new T.InstancedMesh(tg, std(0xffffff, .8), P.length), head = new T.InstancedMesh(hg, std(0xe2b999, .7), P.length), legs = new T.InstancedMesh(lg, std(0x2c3038, .8), P.length * 2)
  P.forEach((p, i) => torso.setColorAt(i, col.setHex(shirts[i % shirts.length]))); for (const m of [torso, head, legs]) { m.frustumCulled = false; m.castShadow = true; g.add(m) }
  Object.assign(LIFE, { torso, head, legs })
}
export function moveTrains(t) {
  const L = LIFE; if (!L.cb) return false
  const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), one = V(1, 1, 1), night = L.beam.visible
  for (const c of L.cars) {
    const P = c.r.P, n = P.length - 1, s0 = (((c.s0 + t * c.v) % n) + n) % n, s = c.dir > 0 ? s0 : n - s0, i = Math.min(n - 1, Math.floor(s)), f = s - i, a = P[i], b = P[i + 1]
    const tx = a.tx + (b.tx - a.tx) * f, tz = a.tz + (b.tz - a.tz) * f, x = a.x + (b.x - a.x) * f - tz * c.lane, z = a.z + (b.z - a.z) * f + tx * c.lane, y = a.y + (b.y - a.y) * f + .06, ry = Math.atan2(tx * c.dir, tz * c.dir), sl = Math.atan2(b.y - a.y, 1) * c.dir
    if (c.gate) { c.gx = x; c.gz = z }
    E.set(-sl, ry, 0, 'YXZ'); Q.setFromEuler(E); M4.compose(V(x, y, z), Q, one); (c.bus ? L.bb : L.cb).setMatrixAt(c.i, M4); (c.bus ? L.bd : L.cd).setMatrixAt(c.i, M4); if (c.bus) { L.bt.setMatrixAt(c.i, M4); L.bs.setMatrixAt(c.i, M4) }
    const k = L.cars.indexOf(c), hl = c.bus ? 5.5 : 2.25, sn = Math.sin(ry), cs = Math.cos(ry), w = c.bus ? 2.1 : 1.5, hy = c.bus ? 1 : .7
    L.lit.setMatrixAt(k, M4.compose(V(x + sn * hl, y + hy, z + cs * hl), Q, V(w, .14, .1)))
    if (night) { L.beam.setMatrixAt(k, M4.compose(V(x + sn * (hl + 8), y + .1, z + cs * (hl + 8)), Q, V(w * 2.6, 1, 16))); L.tail.setMatrixAt(k, M4.compose(V(x - sn * hl, y + hy + .1, z - cs * hl), Q, V(w, .16, .1))) }
  }
  if (L.gates) for (const g of L.gates) { let dm = 1e9; for (const c of L.cars) if (c.gx !== undefined) { const dd = (c.gx - g.x) ** 2 + (c.gz - g.z) ** 2; if (dd < dm) dm = dd } const k = Math.max(0, Math.min(1, (12 - Math.sqrt(dm)) / 5)); g.m.rotation.z = 1.35 * k * k * (3 - 2 * k) }
  for (const m of [L.cb, L.cd, L.bb, L.bd, L.bt, L.bs, L.lit]) m.instanceMatrix.needsUpdate = true; if (night) L.beam.instanceMatrix.needsUpdate = L.tail.instanceMatrix.needsUpdate = true
  // 사람: 두 지점 사이를 걸어서 오간다. 다리는 걸음에 맞춰 앞뒤로
  L.ppl.forEach((p, i) => {
    const d = ((t * p.v + p.ph) % (2 * p.l)), f = (d < p.l ? d : 2 * p.l - d) / p.l, dir = d < p.l ? 1 : -1; let pa = p.a, pb = p.b, ff = f; if (p.path) { const dd = f * p.l; let j = 1; while (j < p.pc.length - 1 && p.pc[j] < dd) j++; pa = p.path[j - 1]; pb = p.path[j]; ff = (dd - p.pc[j - 1]) / ((p.pc[j] - p.pc[j - 1]) || 1) } const x = pa[0] + (pb[0] - pa[0]) * ff, z = pa[1] + (pb[1] - pa[1]) * ff, y = p.yf ? p.yf(x, z) : Math.max(ground(x, z), .5) + .42, ry = Math.atan2((pb[0] - pa[0]) * dir, (pb[1] - pa[1]) * dir), sw = Math.sin(t * p.v * 5.2 + p.ph) * .55
    E.set(0, ry, 0); Q.setFromEuler(E); M4.compose(V(x, y + Math.abs(Math.cos(t * p.v * 5.2 + p.ph)) * .03, z), Q, V(p.h, p.h, p.h)); L.torso.setMatrixAt(i, M4); L.head.setMatrixAt(i, M4)
    for (const s of [-1, 1]) { E.set(sw * s, ry, 0, 'YXZ'); Q.setFromEuler(E); L.legs.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), M4.compose(V(x + Math.cos(ry) * .09 * s, y + .9 * p.h, z - Math.sin(ry) * .09 * s), Q, V(p.h, p.h, p.h))) }
  })
  L.torso.instanceMatrix.needsUpdate = L.head.instanceMatrix.needsUpdate = L.legs.instanceMatrix.needsUpdate = true
  moveWild(t, M4, Q, E); moveFar(t, M4, Q, E); moveSoccer(t, M4, Q, E); moveRail(t)
  return true
}

const chaikin = (P, n = 2) => { for (let k = 0; k < n; k++) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]) } P = o } return P }
const WATER = (D.wat || []).map(p => chaikin(p))
const inWater = (x, z) => WATER.some(p => inside(p, x, z))

const ktxX = z => { const K = [...D.rail.ktx].sort((a, b) => a[1] - b[1]); let i = 1; while (i < K.length - 1 && K[i][1] < z) i++; const a = K[i - 1], b = K[i]; return a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) }
const STA_C = [ktxX(-1661), -1661], STA_U = (() => { const dx = ktxX(-1440) - ktxX(-1880), l = Math.hypot(dx, 440); return [dx / l, 440 / l] })()
const nearSta = (x, z) => { const s = (x - STA_C[0]) * STA_U[0] + (z - STA_C[1]) * STA_U[1], d = (x - STA_C[0]) * -STA_U[1] + (z - STA_C[1]) * STA_U[0]; return (Math.abs(s) < 285 && d > -240 && d < 130) || Math.hypot(x + 929, z + 1411) < 80 || Math.hypot(x + 60, z - 335) < 150 } // 역·학교 자리
const boxAt = (g, c, L, H, Wd, r, mat, y0 = 0, cast = true) => { const m = new T.Mesh(new T.BoxGeometry(L, H, Wd), mat); m.position.set(c[0], y0 + H / 2, c[1]); m.rotation.y = r; m.castShadow = cast; m.receiveShadow = true; g.add(m); return m }
// 창이 줄지어 있는 벽: 한 칸 그림을 가로 nx, 세로 ny번 되풀이. 밤에는 창에 불
const tileTex = (cv, nx, ny, srgb = true) => { const t = tex(cv, srgb); t.repeat.set(nx, ny); return t }
function winWall(key, wall, glassA, glassB, frame, nx, ny, o = {}) {
  const cv = winWall[key] ??= [canvas(64, 64, c => { c.fillStyle = wall; c.fillRect(0, 0, 64, 64); if (o.band) { c.fillStyle = o.band; c.fillRect(0, 50, 64, 14) } c.fillStyle = frame; c.fillRect(6, 10, 52, 38); const q = c.createLinearGradient(0, 12, 0, 46); q.addColorStop(0, glassA); q.addColorStop(1, glassB); c.fillStyle = q; c.fillRect(8, 12, 23, 34); c.fillRect(33, 12, 23, 34) }), canvas(64, 64, c => { c.fillStyle = '#000'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#fff'; c.fillRect(8, 12, 23, 34); c.fillRect(33, 12, 23, 34) })]
  return glow(new T.MeshStandardMaterial({ map: tileTex(cv[0], nx, ny), emissiveMap: tileTex(cv[1], nx, ny, false), roughness: o.rough ?? .6 }), 0xffd9a0, o.lit ?? .55)
}
// 건물 한 덩어리: 긴 면·짧은 면에 창, 위는 지붕
function hall(g, c, L, H, Wd, r, y0, bay, flH, mk, roof) { const nyy = Math.max(1, Math.round(H / flH)), a = mk(Math.max(1, Math.round(Wd / bay)), nyy), b = mk(Math.max(1, Math.round(L / bay)), nyy), m = new T.Mesh(new T.BoxGeometry(L, H, Wd), [a, a, roof, roof, b, b]); m.position.set(c[0], y0 + H / 2, c[1]); m.rotation.y = r; m.castShadow = m.receiveShadow = true; g.add(m); return m }
const signPlate = (g, txt, c, y, w, h, face, col = '#ffffff') => { const t = letter(txt, 1024, 160, '800 120px Pretendard,"Malgun Gothic",sans-serif', col), m = new T.Mesh(new T.PlaneGeometry(w, h), glow(new T.MeshStandardMaterial({ map: t, emissiveMap: t, transparent: true, roughness: .5 }), 0xffffff, 1.4)); m.position.set(c[0], y, c[1]); m.rotation.y = Math.atan2(face[0], face[1]); m.renderOrder = 5; g.add(m) }

function river(g) {
  const wt = tex(canvas(256, 256, c => { c.fillStyle = '#4a7fa8'; c.fillRect(0, 0, 256, 256); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 110; i++) { const x = r() * 256, y = r() * 256, l = 18 + r() * 46; c.strokeStyle = `rgba(${i % 3 ? '196,224,242' : '28,66,104'},${.08 + r() * .13})`; c.lineWidth = 1 + r() * 2; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * .3, y - 3, x + l * .6, y + 3, x + l, y); c.stroke() } })); wt.repeat.set(1 / 44, 1 / 44)
  const wm = M.water = new T.MeshStandardMaterial({ map: wt, roughness: .2, metalness: .18, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  const sandM = std(0x8f9180, 1), bankM = std(0x4a6a3c, 1), pathM = std(0xb5a98f, .95); for (const m of [sandM, bankM, pathM]) { m.side = T.DoubleSide; m.polygonOffset = true; m.polygonOffsetFactor = -3; m.polygonOffsetUnits = -3 }
  const park = (x, z) => x > -335 && x < 440 && z > -216 && z < 120 // 단지 앞 수변공원(공식 배치도 그림)이 있는 쪽 둑은 그대로 둔다
  const reedG = new T.ConeGeometry(.5, 1, 5); reedG.translate(0, .5, 0); const reed = new Inst(), stone = new Inst(), buf = { s: [], b: [], p: [] }
  const quad = (o, a, na, b, nb, o1, o2, y) => { o.push(a[0] + na[0] * o1, y, a[1] + na[1] * o1, a[0] + na[0] * o2, y, a[1] + na[1] * o2, b[0] + nb[0] * o1, y, b[1] + nb[1] * o1, b[0] + nb[0] * o1, y, b[1] + nb[1] * o1, a[0] + na[0] * o2, y, a[1] + na[1] * o2, b[0] + nb[0] * o2, y, b[1] + nb[1] * o2) }
  for (const P of WATER) {
    const s = new T.ShapeGeometry(new T.Shape(P.map(([x, z]) => new T.Vector2(x, -z)))); s.rotateX(-Math.PI / 2); const m = new T.Mesh(s, wm); m.position.y = .1; m.receiveShadow = true; m.renderOrder = 1; g.add(m)
    let ar = 0; const n = P.length; P.forEach((a, i) => { const b = P[(i + 1) % n]; ar += a[0] * b[1] - b[0] * a[1] }); const sg = ar > 0 ? 1 : -1
    const N = P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l * sg, -dx / l * sg] })
    const ok = P.map((p, i) => Math.abs(p[0]) < 1990 && Math.abs(p[1]) < 1990 && !inWater(p[0] + N[i][0] * 5, p[1] + N[i][1] * 5)) // 물끼리 맞닿은 이음매에는 둑을 만들지 않는다
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P[i], b = P[j]; if (!ok[i] || !ok[j]) continue
      quad(buf.s, a, N[i], b, N[j], -1.6, 2.4, .16)
      if (park(a[0], a[1]) || park(b[0], b[1])) continue
      const road = onRoad(a[0] + N[i][0] * 10, a[1] + N[i][1] * 10, 6); quad(buf.b, a, N[i], b, N[j], 2.4, 15, .14); if (!road) quad(buf.p, a, N[i], b, N[j], 9.4, 12, .2)
      if (Math.hypot(a[0], a[1]) < 1500) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = rnd() * 5; t < l; t += 4 + rnd() * 7) { const k = t / l, o = .2 + rnd() * 3.4, x = a[0] + (b[0] - a[0]) * k + N[i][0] * o, z = a[1] + (b[1] - a[1]) * k + N[i][1] * o, h = 1.2 + rnd() * 1.3; reed.add(x, .15, z, .8 + rnd() * .9, h, .8 + rnd() * .9, rnd() * 6) } }
    }
  }
  for (const [k, m, o] of [['b', bankM, 2], ['s', sandM, 2], ['p', pathM, 3]]) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(buf[k], 3)); b.computeVertexNormals(); const q = new T.Mesh(b, m); q.receiveShadow = true; q.renderOrder = o; g.add(q) }
  g.add(reed.mesh(std(0x7d9a4e, 1), false, reedG, .22))
  // 징검다리: 물을 가로지르는 돌 한 줄
  const R = D.riv; for (const x0 of [-120, 300, -640, 820]) { let bi = 1, bd = 1e9; R.forEach((q, i) => { const d = Math.abs(q[0] - x0) + (Math.abs(q[1]) > 700 ? 1e6 : 0); if (i > 0 && i < R.length - 1 && d < bd) { bd = d; bi = i } }); const a = R[bi - 1], b = R[bi + 1], c = R[bi], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (let t = -60; t <= 60; t += 1.7) { const x = c[0] + nx * t, z = c[1] + nz * t; if (inWater(x, z) || inWater(x + nx * 2, z + nz * 2) || inWater(x - nx * 2, z - nz * 2)) stone.add(x, .2, z, 1.05, .32, 1.05, Math.atan2(nx, nz) + (rnd() - .5) * .3) } }
  g.add(stone.mesh(std(0xb9b8b0, .95), false))
  // 큰길이 물을 건너는 곳: 다리 난간과 교각
  const rl = new Inst(), pr = new Inst(); for (const r of RD) { if (r.name === '휴대2교') continue; for (let i = 2; i < r.P.length - 2; i += 3) { const p = r.P[i]; if (!inWater(p.x, p.z)) continue; const ry = -Math.atan2(p.tz, p.tx); for (const s of [-1, 1]) { const o = s * (r.cw / 2 + 3.9), x = p.x - p.tz * o, z = p.z + p.tx * o; rl.add(x, YR + 1.2, z, 3.1, .18, .18, ry); rl.add(x, YR + .8, z, 3.1, .1, .1, ry); rl.add(x, YR + .55, z, .3, 1.4, .3, ry); pr.add(x - p.tz * -s * .4, YR - .5, z + p.tx * -s * .4, 3.1, 1.3, .8, ry) } if (i % 24 < 3) pr.add(p.x, -.6, p.z, 2.4, 1.6, r.cw + 5, ry) } }
  g.add(rl.mesh(std(0xd6d8d8, .6), false), pr.mesh(std(0xa9aaa6, .95), false))
}

function stations(g) {
  const deckM = std(0xbdbfbc, .9), pierM = std(0xa8aaa7, .95), railM = std(0x3a3d42, .7), ballM = std(0x7b7872, 1), whM = std(0xeef0f1, .55), roofM = std(0x8d9296, .8)
  const frame = (c, u) => { const l = Math.hypot(u[0], u[1]); u = [u[0] / l, u[1] / l]; const n = [-u[1], u[0]]; return { u, n, r: -Math.atan2(u[1], u[0]), f: (s, d) => [c[0] + u[0] * s + n[0] * d, c[1] + u[1] * s + n[1] * d] } }
  // 고가 선로(열차는 넣지 않는다): 상판, 자갈, 레일 네 줄, 낮은 난간, 교각
  const viaduct = (pts, yOf, w) => { const c = new T.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), false, 'centripetal'), L = c.getLength(), n = Math.round(L / 12), dk = new Inst(), pr = new Inst(), rl = new Inst(), bl = new Inst()
    for (let i = 0; i < n; i++) { const a = c.getPointAt(i / n), b = c.getPointAt((i + 1) / n), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2; if (Math.abs(mx) > 1990 || Math.abs(mz) > 1990) continue; const l = Math.hypot(b.x - a.x, b.z - a.z), r = -Math.atan2(b.z - a.z, b.x - a.x), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l, y = yOf(mx, mz), hi = y > 3
      if (hi) { dk.add(mx, y - .9, mz, l + .4, 1.8, w, r); for (const s of [-1, 1]) dk.add(mx + nx * s * (w / 2 - .15), y + .55, mz + nz * s * (w / 2 - .15), l + .4, 1.1, .3, r); if (i % 3 === 0 && !onRoad(a.x, a.z, 4) && !inWater(a.x, a.z)) pr.add(a.x, (y - 1.8) / 2, a.z, 2.6, y - 1.8, w * .45, r) }
      bl.add(mx, y + .14, mz, l + .4, .28, w - (hi ? 2.2 : 3.4), r); for (const o of [-3.2, -1.8, 1.8, 3.2]) rl.add(mx + nx * o, y + .36, mz + nz * o, l + .4, .14, .12, r) }
    g.add(dk.mesh(deckM), pr.mesh(pierM), rl.mesh(railM, false), bl.mesh(ballM, false)); return { c, L, yOf } }
  const KY = 20, JY = 9
  const vK = viaduct(D.rail.ktx, () => KY, 13), vJ = viaduct(D.rail.jh, x => JY * Math.max(0, Math.min(1, Math.min((x + 1620) / 170, (-470 - x) / 120))), 12); trains(g, vK, vJ)

  /* 천안아산역(KTX·SRT): 고가 승강장을 덮는 긴 둥근 지붕, 아래 유리 맞이방, 동쪽 정문과 광장 */
  { const F = frame(STA_C, STA_U), { f, r, u, n } = F, E = [-n[0], -n[1]], LEN = 430, HW = 36, RISE = 13, EV = KY + 6
    const gl = (nx, ny) => winWall('sta', '#dfe3e6', '#4d6b80', '#8fb0c2', '#f4f6f7', nx, ny, { rough: .3, lit: .7 })
    hall(g, f(0, 0), LEN - 40, KY - 2.2, 46, r, 0, 5.2, 4.4, gl, roofM)                                // 맞이방(선로 아래)
    for (const s of [-1, 1]) boxAt(g, f(0, s * 15.5), 473, 1.1, 9.5, r, std(0xcfd1ce, .85), KY + .25)      // 승강장
    const R0 = (HW * HW + RISE * RISE) / (2 * RISE), half = Math.asin(HW / R0)
    const rt = tex(canvas(32, 128, c => { c.fillStyle = '#e4e8ea'; c.fillRect(0, 0, 32, 128); c.fillStyle = '#9fc0d2'; c.fillRect(0, 34, 32, 52); c.fillStyle = '#f6f8f9'; c.fillRect(0, 58, 32, 5); c.fillStyle = '#c3c8cb'; c.fillRect(0, 0, 32, 4) })); rt.repeat.set(3, 24)
    const vg = new T.CylinderGeometry(R0, R0, LEN, 40, 1, true, Math.PI / 2 - half, half * 2); vg.rotateZ(Math.PI / 2)
    const vault = new T.Mesh(vg, new T.MeshStandardMaterial({ map: rt, roughness: .35, metalness: .25, side: T.DoubleSide, transparent: true, opacity: .62, depthWrite: false })); { const q = f(0, 0); vault.position.set(q[0], EV - (R0 - RISE), q[1]); vault.rotation.y = r; vault.renderOrder = 4; g.add(vault) /* 유리 지붕: 안에 선 KTX가 비쳐 보인다 */ }
    const col = new Inst(), bm = new Inst(), rg = new T.CylinderGeometry(R0 + .35, R0 + .35, .9, 40, 1, true, Math.PI / 2 - half - .02, half * 2 + .04); rg.rotateZ(Math.PI / 2)
    const ribs = new T.InstancedMesh(rg, new T.MeshStandardMaterial({ color: 0xf2f4f5, roughness: .5, side: T.DoubleSide }), 23), M4 = new T.Matrix4(), Q = new T.Quaternion().setFromEuler(new T.Euler(0, r, 0))
    for (let i = 0; i < 23; i++) { const s = -LEN / 2 + i * LEN / 22, q = f(s, 0); ribs.setMatrixAt(i, M4.compose(V(q[0], EV - (R0 - RISE), q[1]), Q, V(1, 1, 1))); for (const d of [-1, 1]) { const p = f(s, d * (HW - .6)); col.add(p[0], EV / 2, p[1], 1.1, EV, 1.1, r) } }
    ribs.castShadow = true; g.add(ribs); for (const d of [-1, 1]) { const p = f(0, d * (HW - .4)); bm.add(p[0], EV - .1, p[1], LEN + 1, 1.5, 1.8, r) }
    g.add(col.mesh(whM), bm.mesh(whM))
    hall(g, f(-10, -50), 150, 13, 30, r, 0, 5, 6.5, gl, roofM); boxAt(g, f(-10, -52), 164, .9, 40, r, whM, 13); boxAt(g, f(-10, -71.4), 62, 6.6, .8, r, std(0x1d3550, .6), 14.4)   // 동쪽 정문
    signPlate(g, '천안아산역', f(-10, -71.9), 17.7, 44, 6.9, E)
    hall(g, f(20, 47), 96, 11, 22, r, 0, 5, 5.5, gl, roofM); boxAt(g, f(20, 58.2), 44, 5.4, .8, r, std(0x1d3550, .6), 11.4); signPlate(g, '천안아산역', f(20, 58.7), 14.1, 34, 5.3, n) // 서쪽 문
    const pv = new T.MeshStandardMaterial({ map: (() => { const t = paver().clone(); t.needsUpdate = true; t.repeat.set(18, 44); return t })(), roughness: .95 }), plane = (c, L, Wd, m, y, o = 2) => { const q = new T.Mesh(new T.PlaneGeometry(L, Wd).rotateX(-Math.PI / 2), m); q.position.set(c[0], y, c[1]); q.rotation.y = r; q.receiveShadow = true; q.renderOrder = o; m.polygonOffset = true; m.polygonOffsetFactor = -2 - o; m.polygonOffsetUnits = -2 - o; g.add(q); return q }
    plane(f(-10, -114), 250, 84, pv, .12)                                                              // 동쪽 광장
    const lot = () => { const t = tex(canvas(64, 128, c => { c.fillStyle = '#4b4e52'; c.fillRect(0, 0, 64, 128); c.fillStyle = '#c9cacb'; c.fillRect(0, 0, 2, 44); c.fillRect(0, 84, 2, 44); c.fillRect(0, 43, 64, 2); c.fillRect(0, 84, 64, 2) })); return t }
    { const t = lot(); t.repeat.set(40, 3); plane(f(-10, -178), 104, 44, new T.MeshStandardMaterial({ map: t, roughness: .95 }), .12) } // 동쪽 주차장
    { const t = lot(); t.repeat.set(110, 3); plane(f(0, 96), 290, 50, new T.MeshStandardMaterial({ map: t, roughness: .95 }), .12) }    // 서쪽 주차장
    const as = std(0x4d5054, .95); plane(f(-10, -147), 250, 14, as, .16, 3); for (const s of [-131, 111]) plane(f(s, -185), 12, 90, as.clone(), .16, 3) // 정문 앞 찻길과 번영로로 나가는 길
    const isl = new Inst(); for (let s = -110; s <= 90; s += 40) { const p = f(s, -112); isl.add(p[0], .32, p[1], 16, .4, 9, r) } g.add(isl.mesh(std(0x55783f, 1), false)) }

  /* 아산역(수도권 전철 1호선·장항선): 고가 선로 아래 역사, 위에 승강장 지붕 두 줄, 남쪽 정문 */
  { const F = frame([-929, -1411], [0.9802, -0.198]), { f, r, n } = F
    const gl = (nx, ny) => winWall('asn', '#e2e0da', '#4a6678', '#86a6b8', '#f4f5f4', nx, ny, { rough: .35, lit: .7, band: '#2f5f9c' })
    hall(g, f(0, 0), 100, JY - 2, 34, r, 0, 5, JY - 2, gl, roofM)
    const po = new Inst(), cn = new Inst(), pf = new Inst(); for (const d of [-1, 1]) { const p = f(8, d * 9.6); pf.add(p[0], JY + .75, p[1], 208, 1, 6, r); cn.add(p[0], JY + 5.1, p[1], 208, .35, 7.4, r); for (let s = -96; s <= 112; s += 13) { const q = f(s, d * 9.6); po.add(q[0], JY + 3, q[1], .32, 4.2, .32, r) } }
    g.add(pf.mesh(std(0xcfd1ce, .85)), cn.mesh(std(0x3f6a94, .5)), po.mesh(whM, false))
    hall(g, f(0, 24), 62, 14, 14, r, 0, 5.2, 4.7, gl, roofM); boxAt(g, f(0, 31.3), 30, 5, .7, r, std(0x1d3550, .6), 9.6); signPlate(g, '아산역', f(0, 31.75), 12.1, 22, 4.6, n)
    boxAt(g, f(0, 33), 74, .6, 8, r, whM, 5.2)
    const pv = std(0xb3b0a8, .95); pv.polygonOffset = true; pv.polygonOffsetFactor = -4; pv.polygonOffsetUnits = -4; const q = new T.Mesh(new T.PlaneGeometry(130, 12).rotateX(-Math.PI / 2), pv), c = f(0, 34); q.position.set(c[0], .12, c[1]); q.rotation.y = r; q.receiveShadow = true; q.renderOrder = 2; g.add(q) }
}

function school(g) {
  // 초등학교 부지(41M 도로 건너편): 번영로와 나란한 4층 본관, 꺾인 별관, 강당, 운동장. 이름은 정해지지 않아 간판은 없다
  const R = RD.find(q => q.name === '41M 도로'); let bi = 0, bd = 1e9; R.P.forEach((p, i) => { const d = (p.x - 81) ** 2 + (p.z - 270) ** 2; if (d < bd) { bd = d; bi = i } })
  const p0 = R.P[bi], sgn = p0.tx + p0.tz > 0 ? -1 : 1, u = [p0.tx * sgn, p0.tz * sgn]; let n = [-u[1], u[0]], hand = 1; if ((-80 - p0.x) * n[0] + (330 - p0.z) * n[1] < 0) { n = [-n[0], -n[1]]; hand = -1 }
  const f = (s, d) => [p0.x + u[0] * s + n[0] * d, p0.z + u[1] * s + n[1] * d], r = -Math.atan2(u[1], u[0]), S0 = 30, S1 = 168, D0 = 29, D1 = 152
  const base = std(0xa9a593, 1); base.polygonOffset = true; base.polygonOffsetFactor = -3; base.polygonOffsetUnits = -3
  const pl = (s0, s1, d0, d1, m, y, o = 2) => { const q = new T.Mesh(new T.PlaneGeometry(s1 - s0, d1 - d0).rotateX(-Math.PI / 2), m), c = f((s0 + s1) / 2, (d0 + d1) / 2); q.position.set(c[0], y, c[1]); q.rotation.y = r; q.receiveShadow = true; q.renderOrder = o; g.add(q); return q }
  pl(S0, S1, D0, D1, base, .12)
  const wl = (nx, ny) => winWall('sch', '#ece6d6', '#3f566b', '#87a7ba', '#fbfaf6', nx, ny, { band: '#d9d0b8', lit: .5 }), roofM = std(0x8f9497, .85), bl = (s0, s1, d0, d1, h, y0 = 0) => hall(g, f((s0 + s1) / 2, (d0 + d1) / 2), s1 - s0, h, d1 - d0, r, y0, 3.6, 3.6, wl, roofM)
  bl(46, 152, 38, 52, 14.4); bl(138, 152, 52, 98, 14.4)                                                   // 본관, 별관
  const acc = [std(0xdb7b3c, .7), std(0x3f79b5, .7), std(0x5aa469, .7)], bx2 = (s0, s1, d0, d1, h, m, y0 = 0) => boxAt(g, f((s0 + s1) / 2, (d0 + d1) / 2), s1 - s0, h, d1 - d0, r, m, y0)
  bx2(88, 96, 36.6, 53.4, 16.6, acc[0]); bx2(40, 46, 37, 53, 15.6, acc[1]); bx2(136.6, 153.4, 98, 104, 15.6, acc[2])   // 계단실(색 포인트)
  for (const [s0, s1, d0, d1] of [[45.4, 152.6, 37.4, 52.6], [137.4, 152.6, 52, 98.6]]) bx2(s0, s1, d0, d1, .7, M.white, 14.4) // 옥상 난간 띠
  bx2(84, 100, 53.4, 59, .5, M.white, 4.2); for (const s of [85, 99]) bx2(s - .3, s + .3, 58, 58.6, 4.2, M.white)            // 현관 캐노피
  // 강당(체육관): 둥근 지붕
  bl(46, 76, 62, 92, 8.5); { const Wd = 30, rise = 4.2, R0 = (15 * 15 + rise * rise) / (2 * rise), half = Math.asin(15 / R0), vg = new T.CylinderGeometry(R0, R0, 30.6, 20, 1, false, Math.PI / 2 - half, half * 2); vg.rotateZ(Math.PI / 2); const m = new T.Mesh(vg, new T.MeshStandardMaterial({ color: 0x8fb3c7, roughness: .4, metalness: .3, side: T.DoubleSide })), c = f(61, 77); m.position.set(c[0], 8.5 - (R0 - rise), c[1]); m.rotation.y = r; m.castShadow = true; g.add(m) }
  bx2(76, 88, 70, 84, 4.4, wl(3, 1)); bx2(75.6, 88.4, 69.6, 84.4, .4, M.white, 4.4)                                          // 급식실 잇는 낮은 동
  // 운동장: 인조잔디 축구장과 붉은 트랙
  const ft = tex(canvas(256, 384, c => { c.fillStyle = '#a9a593'; c.fillRect(0, 0, 256, 384); const rr = (x, y, w, h, q) => { c.beginPath(); c.roundRect(x, y, w, h, q); c.fill() }; c.fillStyle = '#b8563f'; rr(6, 6, 244, 372, 110); c.fillStyle = '#4f9a57'; rr(34, 34, 188, 316, 84); for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.05)'; c.fillRect(34, 34 + i * 39.5, 188, 39.5) } c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 2; c.strokeRect(58, 74, 140, 236); c.beginPath(); c.moveTo(58, 192); c.lineTo(198, 192); c.stroke(); c.beginPath(); c.arc(128, 192, 22, 0, 6.3); c.stroke(); c.strokeRect(96, 74, 64, 30); c.strokeRect(96, 280, 64, 30); c.lineWidth = 1.5; for (const k of [20, 13]) { c.beginPath(); c.roundRect(6 + k, 6 + k, 244 - k * 2, 372 - k * 2, 110 - k); c.stroke() } }), true, false)
  { const m = new T.MeshStandardMaterial({ map: ft, roughness: .95, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); pl(82, 132, 64, 144, m, .14, 3).rotation.y = r }
  { const gp = new Inst(); for (const d of [80.4, 127.6]) { const c = f(107, d); gp.add(c[0], 1.1, c[1], 5, .1, .1, r); for (const e of [-2.5, 2.5]) { const q = f(107 + e, d); gp.add(q[0], .6, q[1], .1, 1.2, .1, r) } } g.add(gp.mesh(M.white, false)) } // 골대

  { const PL = [], col = new T.Color(), tc = [0x1f6fd6, 0xf2c230], kc = [0x1b1f24, 0x2f9e55]
    for (let tm = 0; tm < 2; tm++) { const sg = tm ? 1 : -1; PL.push({ hs: 107, hd: 104 + sg * 21.5, k: .08, tm, gk: 1, ph: tm * 3 }); for (const [a, b, k] of [[-9, 14, .35], [9, 14, .35], [0, 8, .55], [-10, 2, .7], [10, 3, .75]]) PL.push({ hs: 107 + a, hd: 104 + sg * b, k, tm, ph: PL.length * 1.7 }) }
    const N = PL.length, tg = new T.BoxGeometry(.3, .58, .46); tg.translate(0, .98, 0); const hg = new T.SphereGeometry(.17, 8, 6); hg.translate(0, 1.46, 0); const lg = new T.BoxGeometry(.17, .66, .17); lg.translate(0, -.33, 0); const ag = new T.BoxGeometry(.12, .5, .12); ag.translate(0, -.25, 0)
    const mk2 = (gm, m) => { const q = new T.InstancedMesh(gm, m, N); q.frustumCulled = false; q.castShadow = true; g.add(q); return q }
    const torso = mk2(tg, std(0xffffff, .8)), head = mk2(hg, std(0xe8c4a0, .8)), l1 = mk2(lg, std(0x24303f, .8)), l2 = mk2(lg, std(0x24303f, .8)), a1 = mk2(ag, std(0xe8c4a0, .8)), a2 = mk2(ag, std(0xe8c4a0, .8))
    PL.forEach((q, i) => torso.setColorAt(i, col.setHex(q.gk ? kc[q.tm] : tc[q.tm])))
    const ball = new T.Mesh(new T.IcosahedronGeometry(.2, 1), std(0xffffff, .5)); ball.castShadow = true; g.add(ball)
    LIFE.soc = { PL, f, M: [torso, head, l1, l2, a1, a2], ball, sc: 1.35 } }
  // 농구 코트와 놀이 기구
  const ct = tex(canvas(128, 192, c => { c.fillStyle = '#3f7fb3'; c.fillRect(0, 0, 128, 192); c.fillStyle = '#c9683f'; c.fillRect(40, 0, 48, 44); c.fillRect(40, 148, 48, 44); c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(3, 3, 122, 186); c.beginPath(); c.moveTo(3, 96); c.lineTo(125, 96); c.stroke(); c.beginPath(); c.arc(64, 96, 14, 0, 6.3); c.stroke(); c.beginPath(); c.arc(64, 44, 22, 0, 3.15); c.stroke(); c.beginPath(); c.arc(64, 148, 22, 3.14, 6.29); c.stroke() }), true, false)
  pl(140, 158, 108, 136, new T.MeshStandardMaterial({ map: ct, roughness: .9, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), .14, 3)
  { const wh = new Inst(), cA = new Inst(), cB = new Inst(), at = (s, d) => f(s, d); for (const [s, d, h] of [[58, 104, 3], [64, 110, 2.5]]) { let q = at(s, d); wh.add(q[0], h * .38, q[1], 2, .16, 2, r); for (const a of [-1, 1]) for (const b of [-1, 1]) { const e = at(s + a * .9, d + b * .9); wh.add(e[0], h / 2, e[1], .14, h, .14, r) } cA.add(q[0], h + .25, q[1], 2.6, .5, 2.6, r); q = at(s, d + 2.7); cB.add(q[0], h * .2, q[1], .8, .12, 3.7, r, h * .1) }
    const hb = new Inst(); for (const [s, d, sg] of [[149, 110.5, 1], [149, 133.5, -1]]) { const q = at(s, d); wh.add(q[0], 1.6, q[1], .16, 3.2, .16, r); const b = at(s, d + sg * .7); hb.add(b[0], 3.3, b[1], 1.8, 1.1, .08, r) }
    g.add(wh.mesh(std(0xe9e9e4, .7)), cA.mesh(std(0xf0a63a, .6)), cB.mesh(std(0x2f8fd0, .5)), hb.mesh(M.white, false)) }
  // 울타리와 정문, 국기 게양대, 화단
  const fn = new Inst(), hg = new Inst(), gp = new Inst(), edge = (s0, d0, s1, d1, gate) => { const l = Math.hypot(s1 - s0, d1 - d0), nn = Math.round(l / 3), rr = r - hand * Math.atan2(d1 - d0, s1 - s0); for (let i = 0; i < nn; i++) { const k = (i + .5) / nn, s = s0 + (s1 - s0) * k, d = d0 + (d1 - d0) * k; if (gate && Math.abs(k - gate) < 5 / l) continue; const q = f(s, d); fn.add(q[0], 1.25, q[1], l / nn, .08, .08, rr); fn.add(q[0], .7, q[1], l / nn, .06, .06, rr); fn.add(q[0], .7, q[1], .1, 1.4, .1, rr); const h = f(s + (s0 === s1 ? (s0 === S0 ? 1.6 : -1.6) : 0), d + (d0 === d1 ? (d0 === D0 ? 1.6 : -1.6) : 0)); hg.add(h[0], .6, h[1], l / nn, .9, 1.4, rr) } }
  edge(S0, D0, S1, D0); edge(S1, D0, S1, D1); edge(S1, D1, S0, D1); edge(S0, D1, S0, D0, .5)
  for (const e of [-5, 5]) { const q = f(S0, (D0 + D1) / 2 + e); gp.add(q[0], 1.5, q[1], 1.1, 3, 1.1, r) } for (let i = 0; i < 3; i++) { const q = f(104 + i * 2.4, 61); gp.add(q[0], 5, q[1], .14, 10, .14, r); const fl = f(104 + i * 2.4 - .75, 61); gp.add(fl[0], 9.3, fl[1], 1.4, .9, .04, r) }
  g.add(fn.mesh(std(0x3f5e4a, .7), false), hg.mesh(std(0x4f7a3e, 1), false, geo, .12), gp.mesh(M.white))
  const tg = new T.IcosahedronGeometry(1, 1), tr = new Inst(), tk = new Inst(); for (const [s, d] of [[36, 40], [36, 76], [36, 126], [60, 146], [100, 148], [140, 146], [162, 60], [162, 100], [118, 58], [72, 58]]) { const q = f(s, d), h = 6 + rnd() * 2.5; tr.add(q[0], h * .68, q[1], h * .34, h * .36, h * .34, rnd() * 6); tk.add(q[0], h * .3, q[1], .3, h * .6, .3) }
  g.add(tr.mesh(std(0x5d8a3c, 1), true, tg, .14), tk.mesh(std(0x6b5a48, 1), false))
}

function wild(g) {

  const clear = (x, z) => inWater(x, z) ? Math.min(...WATER.map(p => edgeDist(p, x, z))) : 0, C = []
  for (let i = 1; i < D.riv.length; i++) { const a = D.riv[i - 1], b = D.riv[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t < l; t += 8) { const x = a[0] + (b[0] - a[0]) * t / l, z = a[1] + (b[1] - a[1]) * t / l; if (x > -420 && x < 620 && Math.abs(z) < 400) C.push([x, z, clear(x, z)]) } }
  if (!C.length) return
  const best = C.reduce((a, q) => q[2] - Math.abs(q[0] - 120) * .01 > a[2] - Math.abs(a[0] - 120) * .01 ? q : a), WY = .1
  LIFE.dolphC = [best[0], best[1], Math.max(6, Math.min(15, best[2] - 5))]
  { const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .45 }), dm = std(0x56687a, .45), prof = [[0, -1.5], [.05, -1.45], [.1, -1.15], [.2, -.75], [.31, -.2], [.36, .3], [.34, .75], [.27, 1.02], [.15, 1.14], [.085, 1.2], [.07, 1.42], [.045, 1.52], [0, 1.55]].map(([r, y]) => new T.Vector2(r, y)), bg = new T.LatheGeometry(prof, 14); bg.rotateZ(-Math.PI / 2)
    { const ps = bg.attributes.position, cs = []; for (let i = 0; i < ps.count; i++) { const kk = Math.min(1, Math.max(0, (-ps.getY(i) - .02) / .14)); cs.push(.1 + kk * .68, .15 + kk * .65, .21 + kk * .6) } bg.setAttribute('color', new T.Float32BufferAttribute(cs, 3)) }
    const fs = new T.Shape(); fs.moveTo(.05, 0); fs.quadraticCurveTo(-.2, .2, -.5, .62); fs.quadraticCurveTo(-.36, .28, -.3, 0); fs.quadraticCurveTo(-.36, -.28, -.5, -.62); fs.quadraticCurveTo(-.2, -.2, .05, 0); const fg = new T.ExtrudeGeometry(fs, { depth: .05, bevelEnabled: false }); fg.rotateX(Math.PI / 2); fg.translate(-1.45, .025, 0)
    const ds = new T.Shape(); ds.moveTo(.28, 0); ds.quadraticCurveTo(.05, .32, -.28, .46); ds.quadraticCurveTo(-.12, .2, -.2, 0); ds.lineTo(.28, 0); const dg = new T.ExtrudeGeometry(ds, { depth: .05, bevelEnabled: false }); dg.translate(-.05, .32, -.025)
    const sm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85, depthWrite: false, side: T.DoubleSide }), DL = LIFE.dolph = []
    for (const [sc, lag, dr, ph] of [[1, 0, 0, 0], [.58, -.22, 2.2, .18], [.55, -.4, -1.8, .43]]) { const G2 = new T.Group(), b = new T.Mesh(bg, mat); b.castShadow = true; G2.add(b, new T.Mesh(fg, dm), new T.Mesh(dg, dm)); for (const sg of [-1, 1]) { const pf = new T.Mesh(new T.SphereGeometry(1, 8, 5), dm); pf.scale.set(.3, .03, .12); pf.position.set(.45, -.2, sg * .38); pf.rotation.set(sg * .5, -sg * .6, 0); G2.add(pf) } G2.scale.setScalar(sc * 2)
      const mkS = () => { const S = new T.Group(), rg = new T.Mesh(new T.RingGeometry(.55, 1, 24), sm.clone()); rg.rotation.x = -Math.PI / 2; S.add(rg); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + (i % 3) * .3, d = new T.Mesh(new T.SphereGeometry(.07 + (i % 3) * .03, 5, 4), sm); d.position.set(Math.cos(a) * .6, .25 + (i % 4) * .22, Math.sin(a) * .6); S.add(d) } S.visible = false; g.add(S); return S }
      g.add(G2); DL.push({ m: G2, sc, lag, dr, ph, s1: mkS(), s2: mkS() }) } }
  { const DK = LIFE.ducks = [], bodyC = [0x8a6a4a, 0x9a7b58, 0xe8e4da, 0x7b6048, 0xb9b2a6], headC = [0x1f5a3a, 0x6b5138, 0x1f5a3a, 0x5d4632, 0xe8e4da], used = [[best[0], best[1]]], col = new T.Color()
    for (const [cx, cz, cl] of C) { if (cl < 8 || used.some(q => Math.hypot(q[0] - cx, q[1] - cz) < 46)) continue; used.push([cx, cz])
      const m = 4 + Math.floor(rnd() * 5), R = Math.min(7, cl - 4) * (.6 + rnd() * .4), w = (rnd() < .5 ? 1 : -1) * (.11 + rnd() * .07); for (let i = 0; i < m; i++) DK.push({ cx: cx + (rnd() - .5) * 3, cz: cz + (rnd() - .5) * 3, r: Math.max(1.5, R + (rnd() - .5) * 2), w, ph: i / m * 1.6 + rnd() * .5, k: Math.floor(rnd() * 5), s: 1.7 + rnd() * .5 }) }
    const bg = new T.SphereGeometry(1, 10, 8); bg.scale(.4, .17, .2); bg.translate(0, .1, 0); const tl = new T.ConeGeometry(.1, .22, 6); tl.rotateZ(Math.PI / 2 + .5); tl.translate(-.42, .2, 0)
    const hg2 = new T.SphereGeometry(.095, 8, 6); hg2.translate(.3, .34, 0); const nk = new T.CylinderGeometry(.05, .07, .22, 6); nk.translate(.27, .22, 0); const bk = new T.BoxGeometry(.13, .035, .08); bk.translate(.42, .32, 0)
    const n = Math.max(1, DK.length), dB = new T.InstancedMesh(bg, std(0xffffff, .85), n), dT = new T.InstancedMesh(tl, std(0xffffff, .85), n), dH = new T.InstancedMesh(hg2, std(0xffffff, .7), n), dN = new T.InstancedMesh(nk, std(0xffffff, .7), n), dK = new T.InstancedMesh(bk, std(0xd9a02b, .6), n)
    DK.forEach((d, i) => { dB.setColorAt(i, col.setHex(bodyC[d.k])); dT.setColorAt(i, col.setHex(bodyC[d.k])); dH.setColorAt(i, col.setHex(headC[d.k])); dN.setColorAt(i, col.setHex(headC[d.k])) }); LIFE.duckM = [dB, dT, dH, dN, dK]; LIFE.waterY = WY; for (const m of LIFE.duckM) { m.frustumCulled = false; g.add(m) } }
}
function moveWild(t, M4, Q, E) {
  const L = LIFE, WY = L.waterY ?? .1
  if (L.dolph) { const [cx, cz, R] = L.dolphC, T0 = 3.8, w = .3, air = .42; for (const d of L.dolph) { const r = Math.max(3, R + d.dr * .6), ang = tt => tt * w + d.lag, cyc = t / T0 + d.ph, n = Math.floor(cyc), p = cyc - n, tA = (n - d.ph) * T0, tB = tA + air * T0, a = ang(t), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, q = p / air, H = 2.3 * d.sc + .5, up = q < 1
      const H2 = H * 1.5, y = up ? WY - .5 * d.sc + 4 * H2 * q * (1 - q) : WY - .5 * d.sc + Math.sin(t * 2.2 + d.ph * 9) * .08,  vy = up ? 4 * H2 * (1 - 2 * q) / (air * T0) : 0, pitch = up ? Math.atan2(vy, w * r) : 0; d.m.position.set(x, y, z); d.m.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)), pitch, 'YZX'); d.m.visible = true
      for (const [S, ts] of [[d.s1, tA], [d.s2, tB]]) { const e = (t - ts) / 1.3; if (e >= 0 && e < 1) { const sa = ang(ts); S.visible = true; S.position.set(cx + Math.cos(sa) * r, WY + .06, cz + Math.sin(sa) * r); const k = (.7 + e * 1.9) * d.sc * 2; S.scale.set(k, (1 - e) * 1.6 * d.sc + .1, k); S.children[0].material.opacity = .8 * (1 - e) } else S.visible = false } } }
  if (L.ducks && L.ducks.length) { L.ducks.forEach((d, i) => { const a = d.ph + t * d.w, x = d.cx + Math.cos(a) * d.r, z = d.cz + Math.sin(a) * d.r, sgn = d.w > 0 ? 1 : -1, dx = -Math.sin(a) * sgn, dz = Math.cos(a) * sgn; E.set(Math.sin(t * 1.3 + i) * .04, Math.atan2(-dz, dx), 0, 'YXZ'); Q.setFromEuler(E); M4.compose(V(x, WY + .04 + Math.sin(t * .9 + i * 1.7) * .015, z), Q, V(d.s, d.s, d.s)); for (const m of L.duckM) m.setMatrixAt(i, M4) }); for (const m of L.duckM) m.instanceMatrix.needsUpdate = true }
}

function siteExtras(g) {
  // 단지 안 소품: 연못·물놀이터의 물, 분수, 긴 의자, 가로등 기둥, 자전거 보관대, 화분
  const at = (x, y, dx = 0, dz = 0) => { const q = W(x, y); return [q[0] + HU[0] * dx + HV[0] * dz, q[1] + HU[1] * dx + HV[1] * dz] }, blocked = (x, z) => boxes.some(b => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.ux + dz * b.uz) < b.hw + .8 && Math.abs(dx * b.nx + dz * b.nz) < b.hd + .8 })
  const wm = M.water.clone(); wm.map = M.water.map.clone(); wm.map.needsUpdate = true; wm.map.repeat.set(1 / 9, 1 / 9); wm.polygonOffsetFactor = wm.polygonOffsetUnits = -6
  const jet = new Inst(); for (const P of (D.pond || []).filter(p => p.reduce((a, q) => a + q[0], 0) / p.length < 40)) { const s = new T.ShapeGeometry(new T.Shape(P.map(([x, z]) => new T.Vector2(x, -z)))); s.rotateX(-Math.PI / 2); const m = new T.Mesh(s, wm); m.position.y = Y1 + .05; m.renderOrder = 2; m.receiveShadow = true; g.add(m)
    const cx = P.reduce((a, q) => a + q[0], 0) / P.length, cz = P.reduce((a, q) => a + q[1], 0) / P.length; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, rr = i ? 2.2 : 0, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; if (inside(P, x, z)) jet.add(x, Y1 + (i ? .7 : 1.1), z, .12, i ? 1.4 : 2.2, .12) } }
  g.add(jet.mesh(new T.MeshStandardMaterial({ color: 0xeaf6ff, transparent: true, opacity: .7, roughness: .2 }), false))
  const seat = new Inst(), leg = new Inst(), bench = (x, y, rot = 0, dx = 0, dz = 0) => { const q = at(x, y, dx, dz); if (blocked(q[0], q[1])) return; const r = rotU + rot, cs = Math.cos(r), sn = Math.sin(r); seat.add(q[0], Y1 + .46, q[1], 1.8, .07, .48, r); seat.add(q[0] - sn * .24, Y1 + .78, q[1] - cs * .24, 1.8, .4, .06, r); for (const e of [-.75, .75]) leg.add(q[0] + cs * e, Y1 + .23, q[1] - sn * e, .08, .46, .44, r) }
  for (let y = 430; y <= 1190; y += 76) { bench(1268, y, Math.PI / 2); bench(1287, y + 38, -Math.PI / 2) }                                    // 가운데 산책길 양쪽
  for (const [x, y] of [[654, 879], [995, 742], [1035, 1074], [610, 1122], [1513, 691], [1418, 1189], [1032, 498]]) { bench(x, y, 0, 0, 1.6); bench(x, y, Math.PI, 0, -1.6) } // 쉼터 안
  for (const [x, y] of [[565, 1040], [1150, 640], [1122, 905], [1150, 1175]]) { bench(x, y, 0, -6, -7); bench(x, y, 0, 6, -7) }                // 놀이터 옆(보호자 자리)
  for (const [x, y] of [[925, 1050], [945, 1050], [965, 1050]]) bench(x, y, 0)                                                              // 연못가
  g.add(seat.mesh(std(0x8a6a4c, .8)), leg.mesh(std(0x3b3d40, .7), false))
  const rk = new Inst(), bk = new Inst(), pt = new Inst(), sh = new Inst(); for (const u of units) { if (u.n !== undefined && u.n % 2) continue; const c = u.c, bkx = c[0] - u.nr[0] * (u.bk + 3.2), bkz = c[1] - u.nr[1] * (u.bk + 3.2); if (!inSite(bkx, bkz) || blocked(bkx, bkz) || onRoad(bkx, bkz, 0)) continue; const r = -Math.atan2(u.al[1], u.al[0]); rk.add(bkx, Y1 + 1.1, bkz, 5.6, .08, 2.2, r); for (const e of [-2.7, 2.7]) rk.add(bkx + u.al[0] * e, Y1 + .55, bkz + u.al[1] * e, .08, 1.1, .08, r); for (let e = -2.2; e <= 2.2; e += .55) bk.add(bkx + u.al[0] * e, Y1 + .38, bkz + u.al[1] * e, .05, .7, 1.5, r) } // 동 뒤쪽 자전거 보관대
  for (let y = 440; y <= 1180; y += 148) for (const x of [1262, 1293]) { const q = at(x, y); if (blocked(q[0], q[1])) continue; pt.add(q[0], Y1 + .3, q[1], 1.5, .6, 1.5, rotU); sh.add(q[0], Y1 + .85, q[1], 1.3, .6, 1.3, rotU) }
  g.add(rk.mesh(new T.MeshStandardMaterial({ color: 0x9fb9c6, transparent: true, opacity: .55, roughness: .2 }), false), bk.mesh(std(0x55595e, .6), false), pt.mesh(std(0xd8d5cc, .9)), sh.mesh(std(0x5f8f45, 1), false, new T.IcosahedronGeometry(.62, 1), .15))
}
function farCars(g) {

  const FC = LIFE.far = [], col = new T.Color(), pal = [0xf4f5f6, 0xf4f5f6, 0xd9dcdf, 0x2b2e33, 0x2b2e33, 0x8d9299, 0x2f5fa8, 0xb23a34, 0xe9e2cf]
  for (const [w, one, P] of D.fr || []) { const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1]; if (L < 60) continue
    const gap = w > 20 ? 70 : w > 13 ? 95 : 130; for (const dir of one ? [1] : [1, -1]) for (let s = rnd() * gap; s < L; s += gap * (.6 + rnd() * .8)) FC.push({ P, S, L, dir, off: (one ? (rnd() < .5 ? -1 : 1) * w * .16 : dir * w * (rnd() < .5 ? .14 : .3)), s, v: (w > 20 ? 17 : 11) * (.85 + rnd() * .3), k: Math.floor(rnd() * pal.length), big: rnd() < .08 }) }
  const n = Math.max(1, FC.length), bg = new T.BoxGeometry(4.4, 1.0, 1.85); bg.translate(0, .75, 0); const cg = new T.BoxGeometry(2.3, .75, 1.7); cg.translate(-.2, 1.6, 0)
  const b = new T.InstancedMesh(bg, std(0xffffff, .45), n), c = new T.InstancedMesh(cg, std(0x20262d, .25), n); FC.forEach((q, i) => b.setColorAt(i, col.setHex(pal[q.k]))); LIFE.farM = [b, c]; for (const m of LIFE.farM) { m.frustumCulled = false; g.add(m) }
}
function moveFar(t, M4, Q, E) {
  const FC = LIFE.far; if (!FC || !FC.length) return; const [b, c] = LIFE.farM
  for (let i = 0; i < FC.length; i++) { const q = FC[i], P = q.P, S = q.S; let s = (q.s + t * q.v) % q.L; if (q.dir < 0) s = q.L - s; let j = q.j || 1; if (S[j - 1] > s || j >= S.length) j = 1; while (j < S.length - 1 && S[j] < s) j++; q.j = j
    const a = P[j - 1], e = P[j], k = (s - S[j - 1]) / (S[j] - S[j - 1] || 1), dx = (e[0] - a[0]), dz = (e[1] - a[1]), l = Math.hypot(dx, dz) || 1, ux = dx / l * q.dir, uz = dz / l * q.dir, x = a[0] + dx * k - uz * q.off * q.dir, z = a[1] + dz * k + ux * q.off * q.dir
    const hide = onRoad(x, z, 3) || nearSta(x, z) && false; E.set(0, Math.atan2(-uz, ux), 0); Q.setFromEuler(E); const sc = hide ? 0 : q.big ? 1.5 : 1; M4.compose(V(x, .12, z), Q, V(sc * (q.big ? 1.5 : 1), sc, sc)); b.setMatrixAt(i, M4); c.setMatrixAt(i, M4) }
  b.instanceMatrix.needsUpdate = c.instanceMatrix.needsUpdate = true
}

function trains(g, vK, vJ) {
  const boxes2 = list => { const P = [], Nn = [], C = [], col = new T.Color(); for (const [x, y, z, l, h, w, hex, nose] of list) { const b = new T.BoxGeometry(l, h, w).toNonIndexed(), p = b.attributes.position; if (nose) for (let i = 0; i < p.count; i++) if (p.getX(i) * nose > 0) { p.setY(i, -h / 2 + (p.getY(i) + h / 2) * .42); p.setZ(i, p.getZ(i) * .5) } b.translate(x, y, z); b.computeVertexNormals(); col.setHex(hex); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); Nn.push(b.attributes.normal.getX(i), b.attributes.normal.getY(i), b.attributes.normal.getZ(i)); C.push(col.r, col.g, col.b) } } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); o.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return o }
  const CL = 20, mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0 })

  // KTX: 파란 몸통, 흰 띠, 검은 창 띠, 앞뒤는 뾰족한 머리
  const kMid = boxes2([[0, 2.0, 0, 19.5, 3.0, 2.9, 0x1463ff], [0, 3.56, 0, 19.3, .14, 2.3, 0x9aa1a8], [0, 2.55, 0, 18.4, .7, 2.94, 0x16202b], [0, 1.25, 0, 19.52, .3, 2.94, 0xffffff], [-6.5, .28, 0, 2.6, .5, 2.2, 0x33373c], [6.5, .28, 0, 2.6, .5, 2.2, 0x33373c]])
  const kEnd = s => boxes2([[-s * 3.5, 2.0, 0, 12.5, 3.0, 2.9, 0x1463ff], [-s * 3.5, 3.56, 0, 12.3, .14, 2.3, 0x9aa1a8], [-s * 3.9, 2.55, 0, 10.6, .7, 2.94, 0x16202b], [-s * 3.5, 1.25, 0, 12.52, .3, 2.94, 0xffffff], [s * 6.25, 2.0, 0, 7.0, 3.0, 2.9, 0x1463ff, s], [s * 5.2, 2.2, 0, 3.4, 1.0, 2.5, 0x16202b, s], [s * 6.3, .95, 0, 7.02, .3, 2.6, 0xffffff, s], [-s * 6.5, .28, 0, 2.6, .5, 2.2, 0x33373c], [s * 3, .28, 0, 2.6, .5, 2.2, 0x33373c]])
  // 전철: 은색 몸통, 파란 띠, 창과 문
  const eMid = boxes2([[0, 2.0, 0, 19.5, 3.1, 2.9, 0xffb400], [0, 3.62, 0, 19, .16, 2.2, 0x8d949b], [0, 2.55, 0, 17.6, .8, 2.94, 0x1b2733], [0, 1.2, 0, 19.52, .34, 2.94, 0xffffff], [0, 3.3, 0, 19.52, .16, 2.94, 0xffffff], ...[-7, -2.4, 2.4, 7].map(x => [x, 1.95, 0, 1.3, 2.3, 2.96, 0xe08600]), [-6.5, .28, 0, 2.6, .5, 2.2, 0x33373c], [6.5, .28, 0, 2.6, .5, 2.2, 0x33373c]])
  const eEnd = s => { const b = eMid.clone(), f = boxes2([[s * 9.72, 2.35, 0, .12, 1.5, 2.5, 0x16202b], [s * 9.72, 1.2, 0, .14, .5, 2.7, 0xffffff]]); for (const k of ['position', 'normal', 'color']) b.setAttribute(k, new T.Float32BufferAttribute([...b.attributes[k].array, ...f.attributes[k].array], 3)); return b }
  const near = (v, x, z) => { let bi = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { const p = v.c.getPointAt(i / 400), d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i } } return bi / 400 * v.L }
  const TR = LIFE.rail = [], add = (v, n, kind, dir, off, sSta, ph) => { const cars = []; for (let j = 0; j < n; j++) { const gm = kind ? (j === 0 ? kEnd(1) : j === n - 1 ? kEnd(-1) : kMid) : (j === 0 ? eEnd(1) : j === n - 1 ? eEnd(-1) : eMid), m = new T.Mesh(gm, mat); m.castShadow = true; m.frustumCulled = false; m.visible = false; g.add(m); cars.push(m) }
    const len = n * CL, ts = (dir > 0 ? sSta : v.L - sSta) + len / 2, t1 = v.L + len, sp = kind ? 62 : 34, tA = Math.max(12, Math.min(48, ts / sp)), tD = Math.max(12, Math.min(48, (t1 - ts) / sp)); TR.push({ v, cars, dir, off, len, ts, t1, tA, tD, tW: 11, tG: 6, ph }) }
  const sK = near(vK, STA_C[0], STA_C[1]), sJ = near(vJ, -929, -1411)
  add(vK, 8, 1, 1, 2.5, sK, 0); add(vK, 8, 1, -1, 2.5, sK, 37); add(vJ, 6, 0, 1, 2.5, sJ, 14); add(vJ, 6, 0, -1, 2.5, sJ, 52)
}
function moveRail(t) {
  const TR = LIFE.rail; if (!TR) return
  for (const r of TR) { const Tc = r.tA + r.tW + r.tD + r.tG, tt = (t + r.ph) % Tc; let h
    if (tt < r.tA) { const q = tt / r.tA; h = r.ts * (1 - (1 - q) * (1 - q)) } else if (tt < r.tA + r.tW) h = r.ts; else if (tt < r.tA + r.tW + r.tD) { const q = (tt - r.tA - r.tW) / r.tD; h = r.ts + (r.t1 - r.ts) * q * q } else h = -1e4
    const v = r.v, L = v.L, pt = tau => v.c.getPointAt(Math.max(0, Math.min(1, (r.dir > 0 ? tau : L - tau) / L)))
    r.cars.forEach((m, j) => { const c0 = h - (j + .5) * 20, fa = c0 + 7, fb = c0 - 7; if (fb < 2 || fa > L - 2) { m.visible = false; return } const a = pt(fa), b = pt(fb), dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, mx = (a.x + b.x) / 2 - dz / l * r.off, mz = (a.z + b.z) / 2 + dx / l * r.off
      if (Math.abs(mx) > 1985 || Math.abs(mz) > 1985) { m.visible = false; return } m.visible = true; m.position.set(mx, v.yOf(mx, mz) + .42, mz); m.rotation.y = Math.atan2(-dz, dx) }) }
}
function moveSoccer(t, M4, Q, E) {
  const S = LIFE.soc; if (!S) return; const bs = tt => 107 + 13 * Math.sin(tt * .47) + 3.5 * Math.sin(tt * 1.13 + 1), bd = tt => 104 + 19 * Math.sin(tt * .36 + .7) + 4.5 * Math.sin(tt * .97)
  const at = (q, tt) => { const s = bs(tt), d = bd(tt); return q.gk ? [107 + (s - 107) * .2, q.hd + Math.sin(tt * .8 + q.ph) * .5] : [q.hs + (s - q.hs) * q.k + Math.sin(tt * .9 + q.ph) * 1.3, q.hd + (d - q.hd) * q.k + Math.cos(tt * .75 + q.ph) * 1.3] }
  const [torso, head, l1, l2, a1, a2] = S.M, k = S.sc, K = V(k, k, k)
  S.PL.forEach((q, i) => { const a = at(q, t), b = at(q, t + .15), A = S.f(a[0], a[1]), B = S.f(b[0], b[1]), dx = B[0] - A[0], dz = B[1] - A[1], sp = Math.hypot(dx, dz) / .15, yaw = Math.atan2(-dz, dx), sw = Math.sin(t * 9 + q.ph) * Math.min(.9, sp * .22), y = .16
    E.set(0, yaw, -Math.min(.25, sp * .04), 'YZX'); Q.setFromEuler(E); M4.compose(V(A[0], y, A[1]), Q, K); torso.setMatrixAt(i, M4); head.setMatrixAt(i, M4)
    const cs = Math.cos(yaw), sn = Math.sin(yaw); for (const [m, sd, ph, hy, off] of [[l1, 1, 1, .68, .12], [l2, -1, -1, .68, .12], [a1, 1, -1, 1.24, .3], [a2, -1, 1, 1.24, .3]]) { E.set(0, yaw, sw * ph, 'YZX'); Q.setFromEuler(E); M4.compose(V(A[0] + sn * sd * off * k, y + hy * k, A[1] + cs * sd * off * k), Q, K); m.setMatrixAt(i, M4) } })
  for (const m of S.M) m.instanceMatrix.needsUpdate = true
  const c = S.f(bs(t), bd(t)); S.ball.position.set(c[0], .36 + Math.abs(Math.sin(t * 2.6)) * .5, c[1]); S.ball.rotation.x = t * 5
}
function around() { const g = new T.Group(); river(g); stations(g); school(g); wild(g); siteExtras(g); farCars(g); return g }

export const PF = { t: {}, frames: [] }; const mk = n => { PF.t[n] = Math.round(performance.now()) }; if (typeof window !== 'undefined') window.__perf = PF
export async function build(scene, load, step, late) {
  mk('코드 시작'); mats(); const [mid, far, sf] = await Promise.all(['mid.webp', 'far.webp', 'site.webp'].map(n => load(n))); mk('그림 받음'); const next = async t => { step(t); await new Promise(r => setTimeout(r)) }
  await next('땅과 도로'); scene.add(terrain({ mid, far, sf })); scene.add(roads()); mk('땅·도로')
  await next('아파트'); const G = { 1: new T.Group() }; for (let b = 101; b <= 114; b++) G[1].add(tower(b)); scene.add(G[1]); mk('아파트')
  await next('상가와 출입구'); scene.add(buildings()); mk('상가·문주')
  const rest = () => { scene.add(city(), lamps()); const g = new T.Group(); traffic(g); scene.add(trees(), g, around()); moveTrains(8); mk('나머지'); if (late) late() }
  if (late) setTimeout(rest, 30); else rest()
  return G
}
export const TYPES = { '84A': 0xff9a3d, '84B': 0x22b4ff, '84C': 0xb06bff, '84D': 0x12c795, '103A': 0xffd400, '103B': 0xff4fa3 }
const tint = {}
export function lightTypes(on, vis) { // on: 켤 타입, vis: 보이는지
  for (const t of Object.values(towers)) for (const u of t.us) {
    const want = on.has(u.t)
    if (want && !u.glow) {
      const m = tint[u.t] ??= new T.MeshBasicMaterial({ color: TYPES[u.t], transparent: true, opacity: .62, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 }), e = tint.edge ??= new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8, toneMapped: false })
      u.glow = new T.Group(); for (const q of [u, ...(u.more || [])]) {
        const y1 = q.y + topOf(q.f) + PARA + .5, h = y1 - q.y - FL1, b = new T.BoxGeometry(q.L + .5, h, q.fr + q.bk + 1.1), g = new T.Mesh(b, m), l = new T.LineSegments(new T.EdgesGeometry(b), e), k = (q.fr - q.bk) / 2
        g.position.set(q.c[0] + q.nr[0] * k, q.y + FL1 + h / 2, q.c[1] + q.nr[1] * k); g.rotation.y = -Math.atan2(q.al[1], q.al[0]); g.userData.b = u.b; g.renderOrder = 5; g.add(l); u.glow.add(g)
      } t.g.add(u.glow)
    }
    if (u.glow) u.glow.visible = want && vis
  }
  const k = on.size && vis ? .5 : 1; for (const n of ['back', 'side', 'white', 'dark', 'stone', 'roof', 'solar', 'sG', 'sB', 'sN', 'coreW', 'brick', 'navy', 'gray', 'char', 'gold', ...Object.keys(PLAN).flatMap(k => ['t' + k, 't' + k + 'd'])].filter(n => M[n])) { const m = M[n]; m.userData.c ??= m.color.clone(); m.color.copy(m.userData.c).multiplyScalar(k) }
}
