'use strict';
/* Byggespillkloss: verden, bygging, kamera og styring. Må virke på iOS 12: ikke bruk ?. ?? inset, flex gap eller PointerEvent. */
var $ = function (i) { return document.getElementById(i); }, LAGER = 'byggespillkloss_v2';
var MB = 112, MH = 64, GY = .34, VEGGH = 2.35, KUTT = .32; // én rute = én meter, gulvhøyde over vannet, vegghøyde
var OEX = 90, OEZ = 32, KISTE = { x: 90.5, z: 30.5 };
function klem(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* ---------- Landskap ---------- */
function kyst(z) { return 19 + 2.4 * Math.sin(z / 7.4) + 1.3 * Math.sin(z / 3.1 + 1); }
function hoyde(x, z) {
  var s = kyst(z) - x, a = Math.atan2(z - OEZ, x - OEX), o = 7.5 + .8 * Math.sin(a * 3 + 1) + .4 * Math.sin(a * 7) - Math.sqrt((x - OEX) * (x - OEX) + (z - OEZ) * (z - OEZ) * 1.3), h, k;
  if (s > 0) h = Math.min(.75, s * .17) + (s > 5 ? Math.min(1, (s - 5) / 8) * (.35 + .3 * Math.sin(x / 4.1) * Math.sin(z / 5.3)) : 0); else { h = -Math.min(.42, -s * .085) - Math.max(0, -s - 5) * .021; if (s < -42) h -= (-s - 42) * .4; }
  k = o > 0 ? Math.min(.85, o * .22) : o > -3 ? o * .14 : -.42 + (o + 3) * .5; return Math.max(-5, Math.max(h, k));
}
var DYPT = -1.38, H0 = new Float32Array(MB * MH), LANDR = new Uint8Array(MB * MH);
function idx(x, z) { return x < 0 || z < 0 || x >= MB || z >= MH ? -1 : z * MB + x; }
for (var _z = 0; _z < MH; _z++) for (var _x = 0; _x < MB; _x++) { H0[idx(_x, _z)] = hoyde(_x + .5, _z + .5); LANDR[idx(_x, _z)] = Math.max(hoyde(_x, _z), hoyde(_x + 1, _z), hoyde(_x, _z + 1), hoyde(_x + 1, _z + 1)) > .12 ? 1 : 0; }

var vannMat, lett = /OS (9|10|11|12)_/.test(navigator.userAgent) || /[?]lett/.test(location.search), kval = lett ? 1 : 0;
var R = new T.WebGLRenderer({ canvas: $('c'), antialias: !lett, powerPreference: 'high-performance' });
R.outputEncoding = T.sRGBEncoding; R.shadowMap.enabled = kval === 0; R.shadowMap.type = T.PCFSoftShadowMap;
var scene = new T.Scene(), HIMMEL = '#c4e6ee'; R.setClearColor(HIMMEL); scene.fog = new T.Fog(HIMMEL, 48, 120);
var kam = new T.PerspectiveCamera(34, 1, .5, 200), hemi = new T.HemisphereLight('#e6f5ff', '#b89f78', .72), sol = new T.DirectionalLight('#fff0d2', 1.02);
scene.add(hemi, sol, sol.target); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .03;
(function (c) { c.left = c.bottom = -19; c.right = c.top = 19; c.near = 1; c.far = 80; })(sol.shadow.camera);

(function terreng() {
  var X0 = -34, X1 = 158, Z0 = -52, Z1 = 116, D = 1.2, nx = Math.round((X1 - X0) / D), nz = Math.round((Z1 - Z0) / D), g = new T.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz), p = g.attributes.position, c = [], dyp = [];
  var F = {}; [['a', '#8fb75c'], ['b', '#789f4b'], ['c', '#a9c86c'], ['s', '#ecd6a0'], ['v', '#c9aa72'], ['u', '#d9cd9f'], ['d', '#7fa39a']].forEach(function (k) { F[k[0]] = lin(k[1]); });
  for (var i = 0; i < p.count; i++) { var x = p.getX(i) + (X0 + X1) / 2, z = -p.getY(i) + (Z0 + Z1) / 2, h = hoyde(x, z), f = new T.Color(), n = .5 + .5 * Math.sin(x / 3.3 + Math.sin(z / 2.6) * 1.4), r = tilf(i, 3);
    p.setXYZ(i, x, h, z); dyp.push(h);
    if (h > .58) f.copy(F.a).lerp(F.b, n * .75).lerp(F.c, r * .35); else if (h > .42) f.copy(F.s).lerp(F.a, (h - .42) / .16); else if (h > .06) f.copy(F.s).lerp(F.v, r * .18); else if (h > -.12) f.copy(F.v); else f.copy(F.u).lerp(F.d, klem(-h / 1.8 + r * .08, 0, 1)); c.push(f.r, f.g, f.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); var m = new T.Mesh(g, matV); m.receiveShadow = true; scene.add(m);
  var v = new T.PlaneGeometry(X1 - X0, Z1 - Z0, nx, nz), q = v.attributes.position; for (i = 0; i < q.count; i++) q.setXYZ(i, p.getX(i), 0, p.getZ(i)); v.setAttribute('dyp', new T.Float32BufferAttribute(dyp, 1));
  vannMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, him: { value: new T.Color(HIMMEL) } },
    vertexShader: 'attribute float dyp; varying float d; varying vec2 p; varying float a; uniform float t; void main(){ d=-dyp; p=position.xz; vec3 q=position; q.y+=sin(p.x*.5+t)*.025+sin(p.y*.7+t*1.3)*.02; vec4 m=modelViewMatrix*vec4(q,1.); a=-m.z; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'precision highp float; varying float d; varying vec2 p; varying float a; uniform float t; uniform vec3 him; void main(){ float k=clamp(d/1.5,0.,1.); vec3 c=mix(vec3(.55,.87,.84),vec3(.25,.65,.76),smoothstep(0.,.75,k)); c=mix(c,vec3(.13,.45,.62),smoothstep(1.1,3.2,d)); float o=mix(.38,.8,smoothstep(0.,1.,k)); o=mix(o,.97,smoothstep(1.3,2.6,d));' +
      'float w=sin(p.x*1.25+sin(p.y*1.05+t*.8)*1.5)+sin(p.y*1.45+sin(p.x*.85-t*.65)*1.5); float l=smoothstep(.14,0.,abs(w))*(1.-smoothstep(15.,55.,a)); float l2=smoothstep(.9,1.7,w); c+=vec3(l*.17+l2*.05); o+=l*.12;' +
      'float s=d+sin(p.x*1.4+t*1.1)*.012+sin(p.y*1.9-t*.9)*.014; float f=1.-smoothstep(.015,.06,s); float r=.17+.045*sin(t*.7); f=max(f,.6*(smoothstep(r-.03,r,s)-smoothstep(r,r+.028,s))); c=mix(c,vec3(1.),f); o=max(o,f*.9); c=mix(c,him,smoothstep(48.,120.,a)); gl_FragColor=vec4(c,clamp(o,0.,1.)); }' });
  var vm = new T.Mesh(v, vannMat); vm.renderOrder = 2; scene.add(vm);
})();
var traer = [];
(function natur() {
  var s = new Samler();
  function tre(x, z, t, k, n) { t(s, x, hoyde(x, z) - .03, z, k, n); traer.push({ x: x, z: z, r: t === stein ? .45 * k : .32 }); }
  for (var z = -14; z < 78; z += 3) for (var x = -14; x < 18; x += 3) { var a = tilf(x, z), b = tilf(z, x), px = x + a * 2, pz = z + b * 2, kd = kyst(pz) - px; if (kd < 5.2 || (Math.abs(px - 14) < 5 && Math.abs(pz - 32) < 5)) continue;
    if (a > .62) tre(px, pz, lovtre, .85 + b * .45, a); else if (a > .45) tre(px, pz, bjork, .8 + b * .4, b * 6); else if (a > .39) tre(px, pz, stein, .7 + b * .9, b * 6); }
  [[86, 33, 1.05, 2.6], [93.5, 34.5, 1.2, 1], [92.5, 28.8, .95, 4]].forEach(function (p) { palme(s, p[0], hoyde(p[0], p[1]) - .05, p[1], p[2], p[3]); traer.push({ x: p[0], z: p[1], r: .25 }); });
  [[17.8, 26.5, .8], [20.5, 38, 1.1], [22, 41.5, .7], [19.6, 21, 1]].forEach(function (p, i) { tre(p[0], p[1], stein, p[2], i); });
  var m = s.mesh(); m.frustumCulled = false; scene.add(m);
  var g = new Samler(); for (var i = 0; i < 520; i++) { x = -8 + tilf(i, 1) * 28; z = -4 + tilf(i, 2) * 72; if (i > 480) { x = 86 + tilf(i, 1) * 9; z = 28 + tilf(i, 2) * 8; } var h = hoyde(x, z); if (h < .6) continue;
    if (i % 4 === 0) { g.d(syl(.012, .012, .22, 4), '#6f9a4a', [x, h + .1, z]).d(kule(.055, 7, 5), ['#ffffff', '#f2c53d', '#e58ba5', '#9a86cf'][(i >> 2) % 4], [x, h + .22, z], null, [1, .6, 1]); } else for (var j = 0; j < 3; j++) g.d(syl(.001, .03, .24, 4), j ? '#86ad52' : '#6f9a4a', [x + j * .06 - .06, h + .1, z + (j % 2) * .06], [(j - 1) * .3, i, (j - 1) * -.35]); }
  m = g.mesh(matV, true); scene.add(m);
})();
var kiste = new T.Group(), lokk;
(function () { kiste.add(new Samler().d(boks(.9, .45, .6, .05), '#96643c', [0, .23, 0]).d(boks(.1, .47, .63, .02), '#e7b64a', [-.28, .23, 0]).d(boks(.1, .47, .63, .02), '#e7b64a', [.28, .23, 0]).d(boks(.74, .06, .46, .02), '#ffd95e', [0, .45, 0]).mesh());
  lokk = new Samler().d(boks(.92, .22, .62, .09), '#a8734a', [0, .1, .31]).d(boks(.1, .24, .65, .06), '#e7b64a', [-.28, .1, .31]).d(boks(.1, .24, .65, .06), '#e7b64a', [.28, .1, .31]).d(boks(.14, .16, .05, .02), '#e7b64a', [0, .02, .63]).mesh(); lokk.position.set(0, .47, -.31); kiste.add(lokk); kiste.position.set(KISTE.x, hoyde(KISTE.x, KISTE.z), KISTE.z); scene.add(kiste); })();

/* ---------- Tilstand ---------- */
function nyTilstand() { return { x: 15.5, z: 32, plater: [], kant: {}, ting: [], dyr: [], baat: null, iBaat: false, skatt: false, vaat: false, lyd: true, az: .5, vi: .72, av: 17 }; }
function last() { try { var s = JSON.parse(localStorage.getItem(LAGER)); if (s && s.plater && s.kant) return s; } catch (e) {} return null; }
function lagre() { try { localStorage.setItem(LAGER, JSON.stringify(S)); } catch (e) {} }
var S = last() || nyTilstand(), gulv = [], hus = [], inne = new Int16Array(MB * MH), solid = {}, fane = 'gaa', valgt = null, igang = false, rot = 0, tid = 0, historie = [];
if (S.baat && !S.baat.b) { S.baat.b = BAAT_B; S.baat.l = BAAT_L; }
/* Kanter: «h,x,z» går langs x fra (x,z), «v,x,z» går langs z fra (x,z). */
function K(r, x, z) { return r + ',' + x + ',' + z; }
function kantMellom(a, b) { var ax = a % MB, az = (a - ax) / MB, bx = b % MB, bz = (b - bx) / MB; return az === bz ? K('v', Math.max(ax, bx), az) : K('h', ax, Math.max(az, bz)); }
function erVegg(k) { return k && k.t !== 'gjerde' && k.t !== 'port'; }
function stenger(k) { return k && k.t !== 'dor' && k.t !== 'port'; }
function fot(t) { var m = MOBEL[t.t], o = t.r % 2; return { b: o ? m.d : m.b, d: o ? m.b : m.d }; }
function harGulv(i) { return i >= 0 && gulv[i] !== undefined; }

function regnUt() {
  gulv = []; S.plater.forEach(function (p, n) { for (var a = 0; a < p.b; a++) for (var b = 0; b < p.d; b++) gulv[idx(p.x + a, p.z + b)] = n; });
  solid = {}; S.ting.forEach(function (t) { var m = MOBEL[t.t], f = fot(t); if (!m.flat && !m.gaa) for (var a = 0; a < f.b; a++) for (var b = 0; b < f.d; b++) solid[idx(t.x + a, t.z + b)] = 1; });
  inne.fill(0); hus = []; hus.utenDor = false; var sett = {};
  gulv.forEach(function (_, st) { if (sett[st]) return; var ko = [st], cel = [], tett = true, dor = false; sett[st] = 1;
    while (ko.length) { var c = ko.pop(), x = c % MB, z = (c - x) / MB; cel.push(c); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var n = idx(x + d[0], z + d[1]); if (n < 0) { tett = false; return; } var k = S.kant[kantMellom(c, n)]; if (erVegg(k)) { if (k.t === 'dor') dor = true; return; } if (!harGulv(n)) tett = false; else if (!sett[n]) { sett[n] = 1; ko.push(n); } }); }
    if (!tett) return; if (!dor) { hus.utenDor = true; } hus.push({ c: cel, dor: dor }); cel.forEach(function (c) { inne[c] = hus.length; }); });
}
function ferdigeHus() { return hus.filter(function (h) { return h.dor; }).length; }

/* ---------- Bygg opp det som synes ---------- */
var bygg = new T.Group(), tingG = new T.Group(), dyrG = new T.Group(), dorer = [], lys = []; scene.add(bygg, tingG, dyrG);
var glodMat = new T.SpriteMaterial({ map: tekstur(64, 64, function (x) { var g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,226,150,.75)'); g.addColorStop(1, 'rgba(255,226,150,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), transparent: true, depthWrite: false });
function kast(g) { while (g.children.length) { var c = g.children[0]; g.remove(c); c.traverse(function (o) { if (o.geometry && !o.geometry.delt) o.geometry.dispose(); }); } }
var modLager = {};
function modell(gruppe, n, lag) { var k = gruppe + n; if (!modLager[k]) { modLager[k] = lag(); modLager[k].traverse(function (o) { if (o.geometry) o.geometry.delt = 1; }); } return modLager[k].clone(); }
function mobel(n) { return modell('m', n, function () { var s = new Samler(); MOBEL[n].lag(s); return s.mesh(MOBEL[n].flat || n === 'parasoll' ? matBaat : matV); }); }
function plateGeo(s, sT, p) { // én stor, flat plate med lys kant og stolper ned i vannet
  var f = STOFF[p.f], x = p.x + p.b / 2, z = p.z + p.d / 2, c = new T.Color(f.f);
  s.d(boks(p.b - .02, .15, p.d - .02, .035), '#' + c.clone().multiplyScalar(.82).getHexString(), [x, GY - .085, z]);
  sT.d(boks(p.b - .1, .05, p.d - .1, .02), f.f, [x, GY - .024, z], null, null, function (a, b, c) { return f.tre ? (p.b >= p.d ? [a / 3, c / 1.1] : [c / 3, a / 1.1]) : [.02, .06]; });
  var nx = Math.max(1, Math.ceil(p.b / 3)), nz = Math.max(1, Math.ceil(p.d / 3)); for (var i = 0; i <= nx; i++) for (var j = 0; j <= nz; j++) { if (i && j && i < nx && j < nz) continue; var a = p.x + .16 + i * (p.b - .32) / nx, b = p.z + .16 + j * (p.d - .32) / nz, h = hoyde(a, b); s.d(syl(.085, .095, GY - h + .2, 9), '#6f5138', [a, (GY + h) / 2 - .16, b]); }
}
function kameraMot() { return { x: Math.sin(S.az), z: Math.cos(S.az) }; }
function erBygging() { return igang && fane !== 'gaa' && fane !== 'baat'; }
var kuttNokkel = '';
function finnKutt() { var i = S.iBaat ? -1 : idx(Math.floor(S.x), Math.floor(S.z)), a = Math.round(S.az / (Math.PI / 8)); return (erBygging() ? 'b' : i >= 0 && inne[i] ? inne[i] : 0) + ':' + a; }
function kutt(r, x, z, hvem) { // vegger mellom kameraet og rommet blir lave
  if (hvem === '0') return false; var a = idx(r === 'h' ? x : x - 1, r === 'h' ? z - 1 : z), b = idx(x, z), ia = a >= 0 && inne[a], ib = b >= 0 && inne[b], q = kameraMot(), c = r === 'h' ? q.z : q.x;
  if (hvem !== 'b') { hvem = +hvem; if (ia !== hvem && ib !== hvem) return false; } if (Math.abs(c) < .18) return false; if (ia || ib) return c > 0 ? !!ia : !!ib; return c > 0 ? harGulv(a) : harGulv(b); }
function tegnBygg() {
  kuttNokkel = finnKutt(); var hvem = kuttNokkel.split(':')[0]; kast(bygg); dorer = [];
  var s = new Samler(), sg = new Samler(), sv = new Samler(), gl = new Samler(), st = {};
  S.plater.forEach(function (p) { plateGeo(s, sg, p); });
  Object.keys(S.kant).forEach(function (n) { var d = n.split(','), r = d[0], x = +d[1], z = +d[2], k = S.kant[n], lang = r === 'h', cx = x + (lang ? .5 : 0), cz = z + (lang ? 0 : .5), a = idx(lang ? x : x - 1, lang ? z - 1 : z), b = idx(x, z), y = harGulv(a) || harGulv(b) ? GY : Math.max(hoyde(cx, cz), 0) - .02, ry = lang ? 0 : -Math.PI / 2;
    function del(sm, w, h, t, f, u, v, q, uv, ru) { var o = u, dy = q || 0; sm.d(boks(w, h, t, ru === undefined ? .012 : ru), f, [cx + (lang ? o : -dy), y + v, cz + (lang ? dy : o)], [0, ry, 0], null, uv); }
    var bord = function (px, py, pz) { return [(lang ? px : pz) / 2.2, py / 1.05]; }, ender = [K('p', x, z), K('p', lang ? x + 1 : x, lang ? z : z + 1)];
    if (erVegg(k)) { var lav = kutt(r, x, z, hvem), H = lav ? KUTT : VEGGH, f = STOFF[k.f].f, hv = '#fbf8ef'; ender.forEach(function (e, w) { st[e] = Math.max(st[e] || 0, H); st[e + 'y'] = y; (st['r' + e] = st['r' + e] || []).push((lang ? 'x' : 'z') + (w ? '-' : '+') + H); });
      if (k.t === 'dor') { if (!lav) { del(sv, 1, VEGGH - 2.02, .1, f, 0, 2.02 + (VEGGH - 2.02) / 2, 0, bord, .002); del(s, .1, 2.02, .16, hv, -.45, 1.01); del(s, .1, 2.02, .16, hv, .45, 1.01); del(s, 1, .1, .16, hv, 0, 2.03); } else { del(s, .1, H, .16, hv, -.45, H / 2); del(s, .1, H, .16, hv, .45, H / 2); }
        var g = new T.Group(), hd = lav ? KUTT : 1.96, o = new Samler().d(boks(.8, hd, .06, .015), '#3f7d86', [.4, hd / 2, 0]); if (!lav) { [[.42, .62], [1.36, .72]].forEach(function (q) { [-1, 1].forEach(function (w) { o.d(boks(.56, q[1], .02, .01), '#5b9aa1', [.4, q[0] + .1, w * .035]); }); }); [-1, 1].forEach(function (w) { o.d(kule(.035), '#e7b64a', [.7, .98, w * .06]); }); } g.add(o.mesh()); g.position.set(cx - (lang ? .4 : 0), y + .02, cz - (lang ? 0 : .4)); g.rotation.y = ry; g.basis = ry; g.midt = [cx, cz]; g.aapen = 0; bygg.add(g); dorer.push(g); }
      else if (k.t === 'vindu' && !lav) { del(sv, 1, .85, .1, f, 0, .425, 0, bord, .002); del(sv, 1, VEGGH - 1.85, .1, f, 0, 1.85 + (VEGGH - 1.85) / 2, 0, bord, .002); del(sv, .12, 1, .1, f, -.44, 1.35, 0, bord, .002); del(sv, .12, 1, .1, f, .44, 1.35, 0, bord, .002);
        del(s, .84, .07, .16, hv, 0, 1.83); del(s, .92, .07, .22, hv, 0, .87); del(s, .07, 1, .16, hv, -.385, 1.35); del(s, .07, 1, .16, hv, .385, 1.35); del(s, .04, .95, .1, hv, 0, 1.35); del(s, .75, .04, .1, hv, 0, 1.4); del(gl, .74, .95, .02, '#fff', 0, 1.35); }
      else del(sv, 1, H, .1, f, 0, H / 2, 0, bord, .002);
      if (lav) del(s, 1, .03, .13, hv, 0, H + .01); else del(s, 1, .1, .13, hv, 0, .05); }
    else { ender.forEach(function (e) { st['g' + e] = y; }); var hvit = k.f === 1, gf = hvit ? '#fbf8ef' : '#a9774c', mal = k.t === 'port' ? new Samler() : s;
      if (k.t === 'port') { g = new T.Group(); for (var i = 0; i < 5; i++) mal.d(boks(.1, .72 + .1 * Math.sin((i + .5) / 5 * Math.PI), .03, .012), gf, [.1 + i * .16, .5, 0]); mal.d(boks(.82, .07, .04, .015), gf, [.42, .3, -.03]).d(boks(.82, .07, .04, .015), gf, [.42, .68, -.03]).d(boks(.9, .06, .035, .01), gf, [.42, .49, -.03], [0, 0, .43]); g.add(mal.mesh()); g.position.set(cx - (lang ? .42 : 0), y, cz - (lang ? 0 : .42)); g.rotation.y = ry; g.basis = ry; g.midt = [cx, cz]; g.aapen = 0; bygg.add(g); dorer.push(g); }
      else if (hvit) { for (i = 0; i < 5; i++) { del(s, .1, .74, .03, gf, -.4 + i * .2, .5, 0); } del(s, 1, .07, .04, gf, 0, .3, -.035); del(s, 1, .07, .04, gf, 0, .7, -.035); }
      else { del(s, 1, .09, .06, gf, 0, .32); del(s, 1, .09, .06, gf, 0, .62); del(s, 1, .07, .13, gf, 0, .92); } }
  });
  Object.keys(st).forEach(function (n) { var d = n.split(','); if (d[0] === 'p' && n.slice(-1) !== 'y') { var rn = st['r' + n]; if (rn.length === 2 && rn[0][0] === rn[1][0] && rn[0].slice(2) === rn[1].slice(2)) return; var ph = st[n] === VEGGH ? VEGGH - .06 : st[n] + .03; s.d(boks(.17, ph, .17, .02), '#fbf8ef', [+d[1], st[n + 'y'] + ph / 2, +d[2]]); } else if (d[0] === 'gp' && !st[n.slice(1)]) s.d(boks(.12, 1.0, .12, .03), '#fbf8ef', [+d[1], st[n] + .5, +d[2]]).d(kule(.075, 10, 8), '#fbf8ef', [+d[1], st[n] + 1.05, +d[2]]); });
  if (s.p.length) bygg.add(s.mesh()); if (sg.p.length) bygg.add(sg.mesh(matGulv)); if (sv.p.length) bygg.add(sv.mesh(matVegg)); if (gl.p.length) { var gm = gl.mesh(matGlass, true); gm.renderOrder = 3; bygg.add(gm); }
  hus.forEach(function (h, n) { if (h.dor && hvem !== 'b' && +hvem !== n + 1) bygg.add(tak(h.c)); });
}
function tak(cel) { // valmtak: høyden følger avstanden til nærmeste yttervegg, så det passer på alle former
  var er = {}, x0 = 1e9, x1 = 0, z0 = 1e9, z1 = 0; cel.forEach(function (c) { var x = c % MB, z = (c - x) / MB; er[x + ',' + z] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); z0 = Math.min(z0, z); z1 = Math.max(z1, z + 1); });
  function i(px, pz) { return er[Math.floor(px) + ',' + Math.floor(pz)]; } var lag = {}, U = .3;
  function pkt(a, b) { var n = a + ',' + b; if (lag[n]) return lag[n]; var x = a / 2, z = b / 2, r = 0, e = .01; ut: for (; r < 12; r++) { var q = r / 2 + e; for (var t = -q; t <= q + .001; t += Math.max(.25, q / Math.ceil(q * 2) )) if (!i(x + t, z - q) || !i(x + t, z + q) || !i(x - q, z + t) || !i(x + q, z + t)) break ut; } var dx = 0, dz = 0; if (!r) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { if (!i(x + d[0] * .1, z + d[1] * .1)) { dx += d[0]; dz += d[1]; } }); return (lag[n] = [x + klem(dx, -1, 1) * U, GY + VEGGH + .1 + (r ? r * .31 : -U * .6), z + klem(dz, -1, 1) * U]); }
  var p = [], uv = []; function tri(a, b, c) { var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, nz = ux * vy - uy * vx, langsX = Math.abs(nz) >= Math.abs(nx); [a, b, c].forEach(function (q) { p.push(q[0], q[1], q[2]); uv.push((langsX ? q[0] : q[2]) / 2.4, q[1] / .62 * .5); }); }
  for (var a = x0 * 2; a < x1 * 2; a++) for (var b = z0 * 2; b < z1 * 2; b++) { if (!i(a / 2 + .1, b / 2 + .1)) continue; var A = pkt(a, b), B = pkt(a + 1, b), C = pkt(a + 1, b + 1), D = pkt(a, b + 1); if (Math.abs(A[1] - C[1]) >= Math.abs(B[1] - D[1])) { tri(A, C, B); tri(A, D, C); } else { tri(A, D, B); tri(B, D, C); } }
  var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); var m = new T.Mesh(g, matTak), G = new T.Group(); m.castShadow = m.receiveShadow = true; G.add(m);
  if (cel.length > 5) { var c0 = cel.slice().sort(function (a, b) { return pkt((b % MB) * 2 + 1, Math.floor(b / MB) * 2 + 1)[1] - pkt((a % MB) * 2 + 1, Math.floor(a / MB) * 2 + 1)[1]; })[0], q = pkt((c0 % MB) * 2 + 1, Math.floor(c0 / MB) * 2 + 1); G.add(new Samler().d(boks(.5, 1.0, .5, .03), '#a65b45', [q[0], q[1] + .25, q[2]]).d(boks(.6, .1, .6, .03), '#e6dfd0', [q[0], q[1] + .78, q[2]]).mesh()); G.pipe = [q[0], q[1] + .9, q[2]]; } return G;
}
function plasser(m, t) { var f = fot(t); m.position.set(t.x + f.b / 2, GY, t.z + f.d / 2); m.rotation.y = -t.r * Math.PI / 2; }
function tegnTing() { while (tingG.children.length) tingG.remove(tingG.children[0]); S.ting.forEach(function (t) { var m = mobel(t.t); plasser(m, t); tingG.add(m); if (MOBEL[t.t].lys) { var g = new T.Sprite(glodMat); g.scale.set(2.2, 2.2, 1); g.position.set(m.position.x, GY + MOBEL[t.t].lys, m.position.z); tingG.add(g); } }); }
function tegnDyr() { while (dyrG.children.length) dyrG.remove(dyrG.children[0]); S.dyr.forEach(function (d) { var m = modell('d', d.t, DYR[d.t].lag); d.vinkel = d.vinkel || 0; m.position.set(d.x, GY, d.z); dyrG.add(m); }); }
var baatG = new T.Group(), propell = null; scene.add(baatG);
function tegnBaat() { while (baatG.children.length) baatG.remove(baatG.children[0]); propell = null; if (!S.baat) return; S.baat.deler.forEach(function (n) { var m = modell('b', n + S.baat.b + 'x' + S.baat.l, function () { return BAATDEL[n].lag(S.baat.b, S.baat.l); }); if (n === 'propell') propell = m.children.map(function (c) { return c.children[c.children.length - 1]; }); baatG.add(m); }); }
function altNytt() { regnUt(); tegnBygg(); tegnTing(); tegnDyr(); tegnBaat(); }

/* ---------- Gutten og småting ---------- */
var gutt = lagGutt(); scene.add(gutt); gutt.y = 1; gutt.v = 0;
var ring = new T.Mesh(new T.TorusGeometry(.38, .018, 6, 28), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7 })); ring.rotation.x = Math.PI / 2; scene.add(ring);
var maalRing = new T.Mesh(new T.RingGeometry(.22, .32, 28), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .85, depthTest: false })); maalRing.rotation.x = -Math.PI / 2; maalRing.visible = false; scene.add(maalRing);
var partG = []; (function () { for (var i = 0; i < 70; i++) { var m = new T.Mesh(kule(.07, 7, 5), new T.MeshBasicMaterial({ transparent: true })); m.visible = false; m.t = 0; scene.add(m); partG.push(m); } })();
function stov(x, y, z, f, n, k) { partG.filter(function (m) { return m.t <= 0; }).slice(0, n || 8).forEach(function (m) { m.position.set(x + (Math.random() - .5) * .5, y, z + (Math.random() - .5) * .5); m.material.color.set(f); m.t = m.t0 = .5 + Math.random() * .4; m.fart = [(Math.random() - .5) * 2.4, k === 'royk' ? .8 : 1.5 + Math.random() * 2, (Math.random() - .5) * 2.4]; m.royk = k === 'royk'; if (m.royk) { m.t = m.t0 = 2; m.fart[0] = .2; m.fart[2] = .1; } m.visible = true; }); }
var ghost = new T.Group(), matOk = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthWrite: false }), matNei = new T.MeshBasicMaterial({ color: '#e2482f', transparent: true, opacity: .5, depthWrite: false }); scene.add(ghost);
function tomGhost() { while (ghost.children.length) ghost.remove(ghost.children[0]); $('maal').className = 'hidden'; }
function ghostBoks(x, y, z, w, h, d, ok) { var m = new T.Mesh(geo('enhet', function () { return new T.BoxGeometry(1, 1, 1); }), ok ? matOk : matNei); m.position.set(x, y, z); m.scale.set(w, h, d); m.renderOrder = 5; ghost.add(m); }

/* ---------- Lyd, meldinger, oppdrag ---------- */
var ac = null; function vekkLyd() { try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
function tone(f, t, l, form, v) { if (!S.lyd || !ac) return; var o = ac.createOscillator(), a = ac.createGain(), n = ac.currentTime + (t || 0); o.type = form || 'sine'; o.frequency.setValueAtTime(f, n); a.gain.setValueAtTime(v || .12, n); a.gain.exponentialRampToValueAtTime(.0001, n + (l || .12)); o.connect(a); a.connect(ac.destination); o.start(n); o.stop(n + (l || .12)); }
var lyd = { legg: function () { tone(210, 0, .09, 'triangle', .25); tone(420, .03, .08, 'triangle'); }, nei: function () { tone(170, 0, .16, 'triangle', .16); }, riv: function () { tone(140, 0, .18, 'triangle', .25); }, plask: function () { tone(620, 0, .1); tone(380, .06, .14); }, klikk: function () { tone(520, 0, .05, 'triangle', .08); }, seier: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * .13, .35, 'triangle', .16); }); }, dyr: function (f) { tone(f, 0, .12, 'triangle', .16); tone(f * 1.2, .12, .16, 'triangle', .16); } };
var toastT = 0; function melding(t, l) { $('toast').textContent = t; $('toast').style.opacity = 1; toastT = l || 2.4; } function nei(t) { lyd.nei(); melding(t); }
function harDel(n) { return S.baat && S.baat.deler.indexOf(n) >= 0; } function kanSeile() { return harDel('seil') || harDel('propell'); }
function oppdrag() {
  if (!S.vaat && !S.plater.length) return 'GÅ UT I VANNET'; if (!S.plater.length) return 'VELG HUS OG DRA MED FINGEREN I VANNET';
  if (!ferdigeHus()) return hus.utenDor ? 'SETT EN DØR I VEGGEN' : Object.keys(S.kant).some(function (k) { return erVegg(S.kant[k]); }) ? 'BYGG VEGGER HELE VEIEN RUNDT' : 'DRA OPP ET HUS ELLER BYGG VEGGER';
  if (S.ting.length < 3) return 'INNRED HUSET: ' + S.ting.length + ' AV 3 TING'; if (!S.dyr.length) return 'FINN ET HUSDYR'; if (!S.baat) return 'VELG BÅT OG DRA OPP ET SKROG'; if (!kanSeile()) return 'SETT SEIL ELLER PROPELL PÅ BÅTEN';
  if (!S.skatt) return S.iBaat ? 'SEIL UT OG FINN ØYA MED PALMENE' : S.x > 78 ? 'GÅ BORT TIL KISTEN' : 'GÅ OM BORD I BÅTEN'; return 'BYGG AKKURAT DET DU VIL!'; }
function visOppdrag() { var t = oppdrag(); if ($('oppdrag').textContent !== t) $('oppdrag').textContent = t; }

/* ---------- Menyen. Bildene er små 3D-bilder av de ekte modellene ---------- */
var ikonLager = {};
function ikon(n, lag, vink) { if (ikonLager[n]) return ikonLager[n]; var s = new T.Scene(), o = lag(), b = new T.Box3().setFromObject(o), c = b.getCenter(new T.Vector3()), r = b.getSize(new T.Vector3()).length() / 2, k = new T.PerspectiveCamera(24, 1, .1, 100), v = vink === undefined ? .6 : vink; s.add(new T.HemisphereLight('#ffffff', '#c9b89a', .8)); var l = new T.DirectionalLight('#fff3dc', .85); l.position.set(2, 5, 4); s.add(l, o); k.position.set(c.x + Math.sin(v) * r * 4.7, c.y + r * 2.1, c.z + Math.cos(v) * r * 4.7); k.lookAt(c);
  var sk = R.shadowMap.enabled; R.shadowMap.enabled = false; R.setPixelRatio(1); R.setSize(128, 128, false); R.setClearColor('#cfe5e8', 1); R.render(s, k); var q = document.createElement('canvas'); q.width = q.height = 128; q.getContext('2d').drawImage(R.domElement, 0, 0); R.setClearColor(HIMMEL, 1); R.shadowMap.enabled = sk; ikonLager[n] = q; return q; }
function sm(fn, m) { return function () { var s = new Samler(); fn(s); return s.mesh(m || matV); }; }
function veggIkon(f, t) { return sm(function (s) { s.d(boks(2, 1.7, .12, .02), f, [0, .85, 0]).d(boks(2.06, .12, .16, .02), '#fbf8ef', [0, .05, 0]).d(boks(.14, 1.75, .18, .02), '#fbf8ef', [-1, .87, 0]).d(boks(.14, 1.75, .18, .02), '#fbf8ef', [1, .87, 0]); }); }
var IK = {
  gaa: function () { return lagGutt(); }, dor: sm(function (s) { s.d(boks(1.05, 2.1, .1, .02), '#fbf8ef', [0, 1.05, 0]).d(boks(.85, 1.95, .1, .02), '#3f7d86', [0, 1, .03]).d(boks(.58, .7, .04, .01), '#5b9aa1', [0, 1.45, .08]).d(boks(.58, .6, .04, .01), '#5b9aa1', [0, .55, .08]).d(kule(.06), '#e7b64a', [.32, 1, .12]); }),
  vindu: sm(function (s) { s.d(boks(1.3, 1.4, .1, .03), '#fbf8ef', [0, .7, 0]).d(boks(1.06, 1.16, .04, .01), '#9ed4e8', [0, .7, .05]).d(boks(.07, 1.2, .06, .01), '#fbf8ef', [0, .7, .06]).d(boks(1.1, .07, .06, .01), '#fbf8ef', [0, .74, .06]); }),
  stakitt: sm(function (s) { for (var i = 0; i < 6; i++) s.d(boks(.17, .9, .04, .02), '#fbf8ef', [-.65 + i * .26, .5, 0]); s.d(boks(1.7, .09, .05, .02), '#e6dfd0', [0, .3, -.05]).d(boks(1.7, .09, .05, .02), '#e6dfd0', [0, .7, -.05]); }),
  rekkverk: sm(function (s) { [.25, .55, .88].forEach(function (y) { s.d(boks(1.7, .12, .07, .02), '#a9774c', [0, y, 0]); }); [-.8, 0, .8].forEach(function (x) { s.d(boks(.14, 1.05, .14, .03), '#fbf8ef', [x, .52, 0]); }); }),
  port: sm(function (s) { for (var i = 0; i < 5; i++) s.d(boks(.14, .8 + .14 * Math.sin((i + .5) / 5 * Math.PI), .04, .015), '#fbf8ef', [-.4 + i * .2, .5, 0]); s.d(boks(1.05, .08, .05, .02), '#e6dfd0', [0, .5, -.04], [0, 0, .5]).d(boks(.16, 1.2, .16, .03), '#a9774c', [-.65, .6, 0]).d(boks(.16, 1.2, .16, .03), '#a9774c', [.65, .6, 0]); }),
  hus: function (f) { return function () { var g = new T.Group(); g.add(new Samler().d(boks(3.2, 1.6, 2.4, .03), f, [0, .9, 0]).d(boks(3.7, .16, 2.9, .04), '#dcae78', [0, .04, 0]).d(boks(.62, 1.2, .08, .02), '#3f7d86', [-.7, .72, 1.2]).d(boks(.8, .7, .08, .02), '#fbf8ef', [.65, 1, 1.2]).d(boks(.62, .52, .1, .02), '#9ed4e8', [.65, 1, 1.21]).d(syl(.35, 2.35, 1.15, 4), '#5b687c', [0, 2.25, 0], [0, .785, 0], [1.08, 1, .84]).mesh()); return g; }; },
  riv: sm(function (s) { s.d(syl(.07, .08, 1.7), '#b98251', [0, .85, 0]).d(boks(.9, .34, .34, .05), '#7f8a91', [0, 1.7, 0]).d(boks(.2, .4, .4, .04), '#5f6a72', [-.45, 1.7, 0]); }),
  baat: function () { var g = new T.Group(); g.add(BAATDEL.skrog.lag(), BAATDEL.seil.lag()); return g; }
};
function plateIkon(n) { return sm(function (s) { var f = STOFF[n].f; s.d(boks(3, .3, 2.2, .06), '#' + new T.Color(f).multiplyScalar(.8).getHexString(), [0, 0, 0]).d(boks(2.8, .1, 2, .04), f, [0, .13, 0]); if (STOFF[n].tre) for (var i = 1; i < 5; i++) s.d(boks(2.8, .02, .03, .005), '#6b4a30', [0, .18, -1 + i * .4]); }); }
var FANER = [['gaa', 'GÅ'], ['hus', 'HUS'], ['plate', 'PLATER'], ['vegg', 'VEGGER'], ['gjerde', 'GJERDER'], ['ting', 'TING'], ['dyr', 'DYR'], ['baat', 'BÅT'], ['riv', 'RIV']];
function faneIkon(f) { return { gaa: function () { return ikon('gaa', IK.gaa, .4); }, hus: function () { return ikon('hus2', IK.hus(STOFF[2].f)); }, plate: function () { return ikon('p0', plateIkon(0)); }, vegg: function () { return ikon('v3', veggIkon(STOFF[3].f)); }, gjerde: function () { return ikon('stakitt', IK.stakitt); }, ting: function () { return ikon('m-sofa', function () { return mobel('sofa'); }); }, dyr: function () { return ikon('d-hund', DYR.hund.lag); }, baat: function () { return ikon('baat', IK.baat, 1.2); }, riv: function () { return ikon('riv', IK.riv); } }[f](); }
function valgene() { var laas = !S.skatt; function stoff(pre, lag) { return STOFF.map(function (s, i) { return { v: i, navn: s.navn, b: ikon(pre + i, lag(i)), laast: s.laast && laas }; }); }
  if (fane === 'hus') return stoff('hus', function (i) { return IK.hus(STOFF[i].f); }); if (fane === 'plate') return stoff('p', plateIkon);
  if (fane === 'vegg') return [{ v: 'dor', navn: 'DØR', b: ikon('dor', IK.dor) }, { v: 'vindu', navn: 'VINDU', b: ikon('vindu', IK.vindu) }].concat(stoff('v', function (i) { return veggIkon(STOFF[i].f); }));
  if (fane === 'gjerde') return [{ v: 1, navn: 'STAKITT', b: ikon('stakitt', IK.stakitt) }, { v: 2, navn: 'REKKVERK', b: ikon('rekkverk', IK.rekkverk) }, { v: 'port', navn: 'PORT', b: ikon('port', IK.port) }];
  if (fane === 'ting') return Object.keys(MOBEL).map(function (k) { return { v: k, navn: MOBEL[k].navn, b: ikon('m-' + k, function () { return mobel(k); }) }; });
  if (fane === 'dyr') return Object.keys(DYR).map(function (k) { return { v: k, navn: DYR[k].navn, b: ikon('d-' + k, DYR[k].lag, .9), laast: DYR[k].laast && laas }; });
  if (fane === 'baat') return Object.keys(BAATDEL).map(function (k) { return { v: k, navn: BAATDEL[k].navn, b: ikon('b-' + k, BAATDEL[k].lag, k === 'propell' ? 2.6 : 1.2), laast: k !== 'skrog' && !S.baat }; }); return []; }
function knapp(navn, bilde, paa, laast, fn) { var b = document.createElement('button'), c = document.createElement('canvas'), t = document.createElement('span'); c.width = c.height = 128; c.getContext('2d').drawImage(bilde, 0, 0); if (paa) { var x = c.getContext('2d'), d; x.globalCompositeOperation = 'multiply'; x.fillStyle = '#ffd9a0'; x.fillRect(0, 0, 128, 128); } t.textContent = navn; b.appendChild(c); b.appendChild(t); b.className = (paa ? 'paa' : '') + (laast ? ' laast' : ''); b.onclick = fn; return b; }
function tegnMeny() { var f = $('faner'), t = $('ting'), r = t.scrollLeft, r2 = f.scrollLeft; f.innerHTML = t.innerHTML = '';
  FANER.forEach(function (x) { f.appendChild(knapp(x[1], faneIkon(x[0]), fane === x[0], false, function () { velgFane(x[0]); })); }); var v = valgene(); t.className = 'kort rad' + (v.length ? '' : ' hidden');
  v.forEach(function (x) { t.appendChild(knapp(x.navn, x.b, x.v === valgt, x.laast, function () { if (x.laast) return nei(fane === 'baat' ? 'LAG SKROGET FØRST' : 'DENNE LIGGER I KISTEN PÅ ØYA'); valgt = x.v; lyd.klikk(); tegnMeny(); })); }); t.scrollLeft = r; f.scrollLeft = r2; storrelse(); plasserKnapper(); }
function velgFane(n) { fane = n; vei = null; tomGhost(); valgt = n === 'hus' ? 2 : n === 'plate' ? 0 : n === 'vegg' ? (hus.utenDor ? 'dor' : 3) : n === 'gjerde' ? 1 : n === 'ting' ? 'seng' : n === 'dyr' ? 'hund' : n === 'baat' ? (!S.baat ? 'skrog' : !kanSeile() ? 'propell' : null) : null; lyd.klikk(); $('ting').scrollLeft = 0; tegnMeny(); tegnBygg();
  var h = { hus: 'DRA MED FINGEREN SÅ STORT DU VIL HA HUSET', plate: 'DRA MED FINGEREN SÅ STOR DU VIL HA PLATEN', vegg: valgt === 'dor' ? 'TRYKK PÅ EN VEGG' : 'DRA EN STREK FOR Å BYGGE VEGG', gjerde: 'DRA EN STREK FOR Å BYGGE GJERDE', riv: 'TRYKK PÅ DET DU VIL TA BORT', baat: valgt === 'skrog' ? 'DRA I VANNET SÅ STORT DU VIL HA SKROGET' : '' }[n]; if (h) melding(h); }
function plasserKnapper() { var h = $('bunn').offsetHeight; $('spak').style.bottom = $('kpad').style.bottom = $('handling').style.bottom = h + 12 + 'px'; $('zoom').style.bottom = h + 134 + 'px'; }

/* ---------- Bygging ---------- */
function husk() { historie.push(JSON.stringify({ plater: S.plater, kant: S.kant, ting: S.ting, dyr: S.dyr, baat: S.baat })); if (historie.length > 25) historie.shift(); }
function endret(alt) { var f = ferdigeHus(); altNytt(); if (ferdigeHus() > f) { lyd.seier(); melding('HUSET ER FERDIG! NÅ KAN DU INNREDE', 3.5); } if (alt) tegnMeny(); lagre(); visOppdrag(); }
function rekt(a, b) { var x = Math.min(a.cx, b.cx), z = Math.min(a.cz, b.cz); return { x: x, z: z, b: Math.min(24, Math.abs(a.cx - b.cx) + 1), d: Math.min(24, Math.abs(a.cz - b.cz) + 1) }; }
function rektFeil(r) { for (var a = 0; a < r.b; a++) for (var b = 0; b < r.d; b++) { var i = idx(r.x + a, r.z + b); if (i < 0) return 'HER ER VERDEN SLUTT'; if (LANDR[i]) return 'PLATENE SKAL LIGGE I VANNET'; if (S.baat && skrogAvst(r.x + a + .5, r.z + b + .5) < .8) return 'HER LIGGER BÅTEN'; } return ''; }
function leggPlate(r, f) { var ut = []; S.plater.forEach(function (p) { // nye plater legges oppå, og det som stikker ut av gamle plater beholdes
    var x0 = Math.max(p.x, r.x), x1 = Math.min(p.x + p.b, r.x + r.b), z0 = Math.max(p.z, r.z), z1 = Math.min(p.z + p.d, r.z + r.d); if (x0 >= x1 || z0 >= z1) return ut.push(p);
    if (z0 > p.z) ut.push({ x: p.x, z: p.z, b: p.b, d: z0 - p.z, f: p.f }); if (z1 < p.z + p.d) ut.push({ x: p.x, z: z1, b: p.b, d: p.z + p.d - z1, f: p.f }); if (x0 > p.x) ut.push({ x: p.x, z: z0, b: x0 - p.x, d: z1 - z0, f: p.f }); if (x1 < p.x + p.b) ut.push({ x: x1, z: z0, b: p.x + p.b - x1, d: z1 - z0, f: p.f }); }); ut.push({ x: r.x, z: r.z, b: r.b, d: r.d, f: f }); S.plater = ut; }
function linje(a, b) { var x0 = Math.round(a.x), z0 = Math.round(a.z), dx = b.x - a.x, dz = b.z - a.z, l = [], i, n; if (Math.abs(dx) >= Math.abs(dz)) { var x1 = klem(Math.round(b.x), 0, MB); for (i = Math.min(x0, x1); i < Math.max(x0, x1); i++) l.push(['h', i, z0]); } else { var z1 = klem(Math.round(b.z), 0, MH); for (i = Math.min(z0, z1); i < Math.max(z0, z1); i++) l.push(['v', x0, i]); } return l; }
function kantSider(k) { return [idx(k[0] === 'h' ? k[1] : k[1] - 1, k[0] === 'h' ? k[2] - 1 : k[2]), idx(k[1], k[2])]; }
function kantOk(k, gjerde) { var s = kantSider(k); return harGulv(s[0]) || harGulv(s[1]) || (gjerde && s[0] >= 0 && s[1] >= 0 && LANDR[s[0]] && LANDR[s[1]]); }
function kantVed(p, filter) { var b = null, m = .62; for (var x = Math.floor(p.x) - 1; x <= Math.floor(p.x) + 1; x++) for (var z = Math.floor(p.z) - 1; z <= Math.floor(p.z) + 1; z++) ['h', 'v'].forEach(function (r) { var k = [r, x, z]; if (!filter(k)) return; var a = r === 'h' ? Math.max(0, Math.abs(p.x - x - .5) - .5) : Math.abs(p.x - x), c = r === 'h' ? Math.abs(p.z - z) : Math.max(0, Math.abs(p.z - z - .5) - .5), d = Math.sqrt(a * a + c * c); if (d < m) { m = d; b = k; } }); return b; }
function blokkerer(k) { return S.ting.some(function (t) { var f = fot(t), m = MOBEL[t.t]; if (m.flat) return false; return k[0] === 'h' ? k[1] >= t.x && k[1] < t.x + f.b && k[2] > t.z && k[2] < t.z + f.d : k[2] >= t.z && k[2] < t.z + f.d && k[1] > t.x && k[1] < t.x + f.b; }); }
function nyTing(p) { var t = { t: valgt, r: rot, x: 0, z: 0 }, f = fot(t); t.x = Math.round(p.x - f.b / 2); t.z = Math.round(p.z - f.d / 2); return t; }
function tingFeil(t) { var f = fot(t), m = MOBEL[t.t]; for (var a = 0; a < f.b; a++) for (var b = 0; b < f.d; b++) { var i = idx(t.x + a, t.z + b); if (!harGulv(i)) return 'SETT DEN PÅ EN PLATE'; if (S.ting.some(function (o) { var q = fot(o); return !!MOBEL[o.t].flat === !!m.flat && t.x + a >= o.x && t.x + a < o.x + q.b && t.z + b >= o.z && t.z + b < o.z + q.d; })) return 'HER STÅR DET NOE'; if (!m.flat && !m.gaa && Math.abs(S.x - t.x - a - .5) < .7 && Math.abs(S.z - t.z - b - .5) < .7) return 'FLYTT DEG LITT FØRST'; }
  for (a = 0; a < f.b; a++) for (b = 0; b < f.d; b++) { if (a && S.kant[K('v', t.x + a, t.z + b)]) return 'HER STÅR DET EN VEGG'; if (b && S.kant[K('h', t.x + a, t.z + b)]) return 'HER STÅR DET EN VEGG'; } return ''; }
function tingVed(p) { var x = Math.floor(p.x), z = Math.floor(p.z), l = S.ting.filter(function (t) { var f = fot(t); return x >= t.x && x < t.x + f.b && z >= t.z && z < t.z + f.d; }); l.sort(function (a, b) { return (MOBEL[a.t].flat || 0) - (MOBEL[b.t].flat || 0); }); return l[0]; }
function dyrVed(p) { var b = null, m = .6; S.dyr.forEach(function (d) { var a = Math.sqrt((d.x - p.x) * (d.x - p.x) + (d.z - p.z) * (d.z - p.z)); if (a < m) { m = a; b = d; } }); return b; }
function klapp(d) { lyd.dyr(DYR[d.t].f); melding(DYR[d.t].lyd, 1.4); d.vent = 2; d.glad = 1; stov(d.x, GY + .7, d.z, '#ef6a7a', 5); }
function baatPlass(x, z, b, l, v) { // sjekker hele skroget, vridd slik båten ligger
  if (b === undefined) { b = S.baat.b; l = S.baat.l; } if (v === undefined) v = S.baat.v; var c = Math.cos(v), s = Math.sin(v), nb = Math.ceil(b / .8), nl = Math.ceil(l / .8);
  for (var i = 0; i <= nb; i++) for (var j = 0; j <= nl; j++) { var q = (i / nb - .5) * (b + .2) * (j > nl * .75 ? .6 : 1), w = (j / nl - .469) * (l + .2), px = x + q * c + w * s, pz = z - q * s + w * c, k = idx(Math.floor(px), Math.floor(pz)); if (k < 0 || hoyde(px, pz) > -.3 || harGulv(k)) return false; } return true; }
function skrogAvst(x, z) { var b = S.baat, dx = x - b.x, dz = z - b.z, c = Math.cos(b.v), s = Math.sin(b.v), q = Math.max(0, Math.abs(dx * c - dz * s) - b.b / 2), w = Math.max(0, Math.abs(dx * s + dz * c) - b.l / 2); return Math.sqrt(q * q + w * w); }
function nyttSkrog(a, p, dratt) { // det lengste draget blir lengden, og baugen peker dit fingeren går
  var dx = p.x - a.x, dz = p.z - a.z, ax = Math.abs(dx), az = Math.abs(dz), langs = az >= ax; if (!dratt || Math.max(ax, az) < .8) return { x: p.x, z: p.z, b: S.baat ? S.baat.b : BAAT_B, l: S.baat ? S.baat.l : BAAT_L, v: S.baat ? S.baat.v : 0 };
  function rund(v) { return Math.round(v * 2) / 2; } var l = klem(rund(Math.max(ax, az)), 2, 14), b = klem(rund(Math.min(ax, az)), 1, Math.min(6, Math.max(1, Math.floor(l * 1.5) / 2))), sx = dx < 0 ? -1 : 1, sz = dz < 0 ? -1 : 1;
  return { x: a.x + sx * (langs ? b : l) / 2, z: a.z + sz * (langs ? l : b) / 2, b: b, l: l, v: langs ? (sz > 0 ? 0 : Math.PI) : sx * Math.PI / 2 }; }
var drar = null, skrogG = null;
function pek(e, y0) { var q = new T.Vector3(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, .5).unproject(kam).sub(kam.position).normalize(), y = y0 === undefined ? (fane === 'gaa' || fane === 'baat' ? 0 : GY) : y0, p = {}; if (q.y > -.02) q.y = -.02; for (var n = 0; n < 3; n++) { var t = (y - kam.position.y) / q.y; p.x = kam.position.x + q.x * t; p.z = kam.position.z + q.z * t; if (y0 !== undefined) break; if (fane === 'gaa' || fane === 'gjerde') y = Math.max(fane === 'gaa' ? -.1 : .1, grunn(p.x, p.z)); } p.cx = Math.floor(p.x); p.cz = Math.floor(p.z); return p; }
function byggStart(p) { drar = { a: p, b: p }; byggFlytt(p); drar.klar = 1; }
function byggFlytt(p, e) { if (!drar) return; drar.b = p; tomGhost(); var t = '';
  if (fane === 'hus' || fane === 'plate') { var r = rekt(drar.a, p), ok = !rektFeil(r); drar.r = r; ghostBoks(r.x + r.b / 2, GY + .02, r.z + r.d / 2, r.b, .16, r.d, ok); if (fane === 'hus') { ghostBoks(r.x + r.b / 2, GY + .8, r.z, r.b, 1.5, .1, ok); ghostBoks(r.x + r.b / 2, GY + .8, r.z + r.d, r.b, 1.5, .1, ok); ghostBoks(r.x, GY + .8, r.z + r.d / 2, .1, 1.5, r.d, ok); ghostBoks(r.x + r.b, GY + .8, r.z + r.d / 2, .1, 1.5, r.d, ok); } t = r.b + ' × ' + r.d; }
  else if ((fane === 'vegg' && typeof valgt === 'number') || (fane === 'gjerde' && valgt !== 'port')) { drar.l = linje(drar.a, p); drar.l.forEach(function (k) { var h = k[0] === 'h', H = fane === 'vegg' ? 1.8 : .9; ghostBoks(k[1] + (h ? .5 : 0), Math.max(GY, hoyde(k[1], k[2])) + H / 2, k[2] + (h ? 0 : .5), h ? 1 : .14, H, h ? .14 : 1, kantOk(k, fane === 'gjerde')); }); if (!drar.l.length) ghostBoks(Math.round(p.x), GY + .5, Math.round(p.z), .24, 1, .24, true); t = drar.l.length ? '' + drar.l.length : ''; }
  else if (fane === 'vegg' || fane === 'gjerde' || fane === 'riv') { var k = fane !== 'riv' && kantVed(p, function (k) { var v = S.kant[K(k[0], k[1], k[2])]; return v && erVegg(v) === (fane === 'vegg'); }); drar.k = k; if (k) { var h = k[0] === 'h'; ghostBoks(k[1] + (h ? .5 : 0), GY + 1, k[2] + (h ? 0 : .5), h ? .9 : .25, 2, h ? .25 : .9, true); } }
  else if (fane === 'ting') { var n = nyTing(p), f = fot(n), m = mobel(valgt); plasser(m, n); drar.t = n; ghost.add(m); ghostBoks(n.x + f.b / 2, GY + .02, n.z + f.d / 2, f.b, .05, f.d, !tingFeil(n)); }
  else if (fane === 'dyr' && valgt) ghostBoks(p.x, GY + .03, p.z, .6, .05, .6, harGulv(idx(p.cx, p.cz)));
  else if (fane === 'baat' && valgt === 'skrog') { var n2 = drar.s = nyttSkrog(drar.a, p, drar.klar), bk = n2.b + 'x' + n2.l; if (!skrogG || skrogG.navn !== bk) { if (skrogG) skrogG.geometry.dispose(); skrogG = BAATDEL.skrog.lag(n2.b, n2.l); skrogG.navn = bk; } skrogG.position.set(n2.x, .05, n2.z); skrogG.rotation.y = n2.v; ghost.add(skrogG); var paa = baatPlass(n2.x, n2.z, n2.b, n2.l, n2.v), snudd = Math.abs(Math.sin(n2.v)) > .5; ghostBoks(n2.x, .07, n2.z, (snudd ? n2.l : n2.b) + .3, .03, (snudd ? n2.b : n2.l) + .3, paa); t = (n2.l + ' × ' + n2.b).replace(/\./g, ','); }
  if (t && e) { var l = $('maal'); l.textContent = t; l.className = ''; l.style.transform = 'translate(' + klem(e.clientX - 40, 8, innerWidth - 90) + 'px,' + Math.max(70, e.clientY - 84) + 'px)'; } }
function byggSlutt() { var d = drar, p = d.b, f; drar = null; tomGhost();
  if (fane === 'hus') { if (d.r.b < 2 || d.r.d < 2) return nei('HOLD FINGEREN NEDE OG DRA'); f = rektFeil(d.r); if (f) return nei(f); husk(); leggPlate(d.r, 0); var r = d.r; S.ting = S.ting.filter(function (t) { return true; });
    for (var a = 0; a < r.b; a++) { settVegg(['h', r.x + a, r.z]); settVegg(['h', r.x + a, r.z + r.d]); } for (a = 0; a < r.d; a++) { settVegg(['v', r.x, r.z + a]); settVegg(['v', r.x + r.b, r.z + a]); } lyd.legg(); stov(r.x + r.b / 2, GY + 1, r.z + r.d / 2, '#ffffff', 14); endret(); if (hus.utenDor) { velgFane('vegg'); melding('FINE VEGGER! TRYKK PÅ EN VEGG FOR Å LAGE DØR', 3.5); } return; }
  if (fane === 'plate') { f = rektFeil(d.r); if (f) return nei(f); husk(); leggPlate(d.r, valgt); lyd.legg(); stov(d.r.x + d.r.b / 2, .2, d.r.z + d.r.d / 2, '#ffffff', 14); return endret(); }
  if (d.l) { if (!d.l.length) return nei('HOLD FINGEREN NEDE OG DRA EN STREK'); var ok = d.l.filter(function (k) { return kantOk(k, fane === 'gjerde') && !blokkerer(k); }); if (!ok.length) return nei(fane === 'vegg' ? 'VEGGEN SKAL STÅ PÅ EN PLATE' : 'GJERDET SKAL STÅ PÅ EN PLATE ELLER LAND'); husk(); ok.forEach(function (k) { if (fane === 'vegg') settVegg(k, valgt); else if (!erVegg(S.kant[K(k[0], k[1], k[2])])) S.kant[K(k[0], k[1], k[2])] = { t: 'gjerde', f: valgt }; }); lyd.legg(); return endret(); }
  if (fane === 'vegg' || fane === 'gjerde') { if (!d.k) return nei(fane === 'vegg' ? 'TRYKK PÅ EN VEGG' : 'TRYKK PÅ ET GJERDE'); var o = S.kant[K(d.k[0], d.k[1], d.k[2])]; husk(); o.t = o.t === valgt ? (fane === 'vegg' ? 'vegg' : 'gjerde') : valgt; lyd.legg(); return endret(); }
  if (fane === 'ting') { var g = tingVed(p); if (g && tingVed(d.a) === g && (!MOBEL[g.t].flat || MOBEL[valgt].flat)) { husk(); var gr = g.r; g.r = rot = (g.r + 1) % 4; S.ting.splice(S.ting.indexOf(g), 1); f = tingFeil(g); S.ting.push(g); if (f) g.r = rot = (gr + 2) % 4; lyd.klikk(); return endret(); } f = tingFeil(d.t); if (f) return nei(f); husk(); S.ting.push(d.t); lyd.legg(); stov(p.x, GY + .3, p.z, '#ffe9b0', 6); return endret(); }
  if (fane === 'dyr') { var y = dyrVed(p); if (y) return klapp(y); var i = idx(p.cx, p.cz); if (!harGulv(i) || solid[i]) return nei('SETT DYRET PÅ EN PLATE'); if (S.dyr.length >= 14) return nei('NÅ ER DET FULLT AV DYR'); husk(); y = { t: valgt, x: p.cx + .5, z: p.cz + .5 }; S.dyr.push(y); endret(); return klapp(y); }
  if (fane === 'baat') { if (S.iBaat) return nei('GÅ I LAND FØRST'); if (!valgt) return nei('VELG EN DEL TIL BÅTEN'); if (valgt === 'skrog') { var n = d.s; if (!baatPlass(n.x, n.z, n.b, n.l, n.v)) return nei('BÅTEN TRENGER GOD PLASS I VANNET'); husk(); var fantes = !!S.baat; S.baat = { x: n.x, z: n.z, b: n.b, l: n.l, v: n.v, deler: fantes ? S.baat.deler : ['skrog'] }; lyd.plask(); stov(n.x, .2, n.z, '#ffffff', 20); if (!fantes) { valgt = 'propell'; melding('FINT SKROG! TRYKK PÅ BÅTEN FOR Å SETTE PÅ PROPELL', 3.5); } return endret(true); }
    if (!S.baat || skrogAvst(p.x, p.z) > 1.4) return nei('TRYKK PÅ BÅTEN'); husk(); var har = S.baat.deler.indexOf(valgt); if (har >= 0) S.baat.deler.splice(har, 1); else S.baat.deler.push(valgt); lyd.legg(); stov(S.baat.x, 1, S.baat.z, '#ffe9b0', 10); if (har < 0 && kanSeile() && (valgt === 'propell' || valgt === 'seil')) { lyd.seier(); melding('BÅTEN KAN KJØRE! GÅ BORT TIL DEN', 3); } return endret(); }
  if (fane === 'riv') { y = dyrVed(p); g = tingVed(p); var kk = kantVed(p, function (k) { return S.kant[K(k[0], k[1], k[2])]; }); i = idx(p.cx, p.cz); var nk = kk && (kk[0] === 'h' ? Math.abs(p.z - kk[2]) : Math.abs(p.x - kk[1])) < .3; if (!y && !g && !kk && !harGulv(i)) return; husk();
    if (y) S.dyr.splice(S.dyr.indexOf(y), 1); else if (nk || (kk && !g && !harGulv(i))) delete S.kant[K(kk[0], kk[1], kk[2])]; else if (g) S.ting.splice(S.ting.indexOf(g), 1); else if (harGulv(i)) { S.plater.splice(gulv[i], 1); rydd(); } lyd.riv(); stov(p.x, GY + .3, p.z, '#c9a27c', 10); return endret(); } }
function settVegg(k, f) { var n = K(k[0], k[1], k[2]), o = S.kant[n]; if (blokkerer(k)) return; if (f === undefined) f = valgt; S.kant[n] = { t: erVegg(o) ? o.t : 'vegg', f: f }; }
function rydd() { regnUt(); Object.keys(S.kant).forEach(function (n) { var d = n.split(','); if (!kantOk([d[0], +d[1], +d[2]], !erVegg(S.kant[n]))) delete S.kant[n]; }); S.ting = S.ting.filter(function (t) { var f = fot(t); for (var a = 0; a < f.b; a++) for (var b = 0; b < f.d; b++) if (!harGulv(idx(t.x + a, t.z + b))) return false; return true; }); S.dyr = S.dyr.filter(function (d) { return harGulv(idx(Math.floor(d.x), Math.floor(d.z))); }); }
$('angre').onclick = function () { if (!historie.length) return nei('INGENTING Å ANGRE'); if (S.iBaat) return nei('GÅ I LAND FØRST'); var h = JSON.parse(historie.pop()); Object.keys(h).forEach(function (k) { S[k] = h[k]; }); lyd.riv(); endret(true); };

/* ---------- Gå ---------- */
function grunn(x, z) { var i = idx(Math.floor(x), Math.floor(z)); return harGulv(i) ? GY : hoyde(x, z); }
function celleOk(i) { if (i < 0 || solid[i]) return false; if (!harGulv(i) && H0[i] < DYPT) return false; var x = i % MB + .5, z = Math.floor(i / MB) + .5; if (Math.abs(x - KISTE.x) < .6 && Math.abs(z - KISTE.z) < .6) return false; return !traer.some(function (t) { return Math.abs(t.x - x) < t.r + .3 && Math.abs(t.z - z) < t.r + .3; }); }
function fritt(x, z) { var r = .22, i = idx(Math.floor(x), Math.floor(z)); if (i < 0 || (!harGulv(i) && hoyde(x, z) < DYPT)) return false;
  for (var a = -1; a <= 1; a += 2) for (var b = -1; b <= 1; b += 2) if (solid[idx(Math.floor(x + a * r * .8), Math.floor(z + b * r * .8))]) return false;
  if (Math.abs(x - KISTE.x) < .68 && Math.abs(z - KISTE.z) < .52) return false; for (var n = 0; n < traer.length; n++) { var t = traer[n], dx = t.x - x, dz = t.z - z; if (dx * dx + dz * dz < (t.r + r) * (t.r + r)) return false; }
  var cx = Math.floor(x), cz = Math.floor(z); for (a = cx - 1; a <= cx + 1; a++) for (b = cz - 1; b <= cz + 1; b++) { if (stenger(S.kant[K('h', a, b)]) && x > a - r * .6 && x < a + 1 + r * .6 && Math.abs(z - b) < r) return false; if (stenger(S.kant[K('v', a, b)]) && z > b - r * .6 && z < b + 1 + r * .6 && Math.abs(x - a) < r) return false; } return true; }
var vei = null;
function finnVei(p) { var st = idx(Math.floor(S.x), Math.floor(S.z)), fra = {}, ko = [st], best = st, bd = 1e9; fra[st] = -1; for (var q = 0; q < ko.length; q++) { var c = ko[q], x = c % MB, z = (c - x) / MB, d = Math.abs(x - p.cx) + Math.abs(z - p.cz); if (d < bd) { bd = d; best = c; if (!d) break; } [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (n) { var k = idx(x + n[0], z + n[1]); if (k >= 0 && fra[k] === undefined && celleOk(k) && !stenger(S.kant[kantMellom(c, k)])) { fra[k] = c; ko.push(k); } }); }
  var ut = []; for (var k = best; k !== st && k !== -1; k = fra[k]) ut.unshift({ x: k % MB + .5, z: Math.floor(k / MB) + .5 }); if (!ut.length) return null; // rette strekk i åpent land
  if (!bd && fritt(p.x, p.z)) ut[ut.length - 1] = { x: p.x, z: p.z }; return { p: ut, t: 0 }; }
function siktlinje(a, b) { var d = Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)), n = Math.ceil(d / .2); if (d > 14) return false; for (var i = 1; i <= n; i++) if (!fritt(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)) return false; return true; }

/* ---------- Oppdatering ---------- */
var spak = { x: 0, y: 0 }, kp = { x: 0, y: 0 }, taster = {}, varVann = false, dyptT = 0, lagreT = 0, roykT = 0, gang = 0, baatFart = 0;
function vri(a, b, k) { var d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * Math.min(1, k); }
function oppdater(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').style.opacity = 0; dyptT -= dt;
  S.az -= (kp.x + (taster.e ? .7 : 0) - (taster.q ? .7 : 0)) * dt * 2.2; S.vi = klem(S.vi - kp.y * dt * 1.3, .2, 1.45);
  var sx = spak.x + (taster.ArrowRight || taster.d ? 1 : 0) - (taster.ArrowLeft || taster.a ? 1 : 0), sy = spak.y + (taster.ArrowDown || taster.s ? 1 : 0) - (taster.ArrowUp || taster.w ? 1 : 0), l = Math.sqrt(sx * sx + sy * sy), vx = 0, vz = 0;
  if (l > .15) { vei = null; if (l > 1) { sx /= l; sy /= l; } var c = Math.cos(S.az), s = Math.sin(S.az); vx = sx * c + sy * s; vz = -sx * s + sy * c; }
  else if (vei) { while (vei.p.length > 1 && siktlinje(S, vei.p[1])) vei.p.shift(); var m = vei.p[0], ax = m.x - S.x, az = m.z - S.z, al = Math.sqrt(ax * ax + az * az); vei.t += dt; if (al < .1) { vei.p.shift(); vei.t = 0; if (!vei.p.length) vei = null; } else if (vei.t > 5) vei = null; else { vx = ax / al; vz = az / al; } }
  var gaar = vx || vz;
  if (S.iBaat) { var b = S.baat, toppf = harDel('propell') ? harDel('seil') ? 7.5 : 6 : 4.4; baatFart += ((gaar ? toppf * Math.min(1, Math.sqrt(vx * vx + vz * vz)) : 0) - baatFart) * Math.min(1, dt * 1.6); if (gaar) { var nv = vri(b.v, Math.atan2(vx, vz), dt * 3.2 / Math.sqrt(Math.max(1, b.l / BAAT_L))); if (baatPlass(b.x, b.z, b.b, b.l, nv)) b.v = nv; } var nx = b.x + Math.sin(b.v) * baatFart * dt, nz = b.z + Math.cos(b.v) * baatFart * dt; if (baatPlass(nx, nz)) { b.x = nx; b.z = nz; } else if (baatPlass(nx, b.z)) b.x = nx; else if (baatPlass(b.x, nz)) b.z = nz; else { baatFart *= .8; nx = b.x + vx * dt * 1.5; nz = b.z + vz * dt * 1.5; if (gaar && baatPlass(nx, nz)) { b.x = nx; b.z = nz; } } S.x = b.x; S.z = b.z; if (baatFart > 1 && Math.random() < dt * 14) stov(b.x - Math.sin(b.v) * (b.l * .47 + .3), .05, b.z - Math.cos(b.v) * (b.l * .47 + .3), '#ffffff', 1); }
  else { var i = idx(Math.floor(S.x), Math.floor(S.z)), pg = harGulv(i), h = pg ? GY : hoyde(S.x, S.z), vann = !pg && h < -.06, svom = !pg && h < -.95, f = (svom ? 2.9 : vann ? 3.4 : 4.3) * dt, x2 = S.x + vx * f, z2 = S.z + vz * f, fast = !fritt(S.x, S.z), ox = S.x, oz = S.z;
    if (fast || fritt(x2, S.z)) S.x = x2; if (fast || fritt(S.x, z2)) S.z = z2; S.x = klem(S.x, 1, MB - 1); S.z = klem(S.z, 1, MH - 1);
    if (gaar && Math.abs(S.x - ox) + Math.abs(S.z - oz) < f * .5) { if (vei) vei.t += dt * 6; dorer.forEach(function (d) { var a = d.midt[0] - S.x, e = d.midt[1] - S.z; if (Math.abs(a) < 1 && Math.abs(e) < 1) { var q = d.basis ? 0 : klem(a, -f, f), w = d.basis ? klem(e, -f, f) : 0; if (fritt(S.x + q, S.z + w)) { S.x += q; S.z += w; } } }); if (dyptT <= 0 && hoyde(S.x + vx * .4, S.z + vz * .4) < DYPT) { dyptT = 5; melding('HER ER DET KJEMPEDYPT! BRUK BÅTEN'); } }
    if (gaar) { gutt.v = vri(gutt.v, Math.atan2(vx, vz), dt * 11); gang += dt * (svom ? 5 : vann ? 7 : 10); } if (vann && !varVann) { lyd.plask(); stov(S.x, .1, S.z, '#ffffff', 10); if (!S.vaat) { S.vaat = true; melding('PLASK! NÅ KAN DU BYGGE'); } } varVann = vann;
    if (!S.skatt && Math.abs(S.x - KISTE.x) < 1.5 && Math.abs(S.z - KISTE.z) < 1.5) { S.skatt = true; lyd.seier(); melding('DU FANT GULL OG EN PAPEGØYE!', 4); stov(KISTE.x, 1.2, KISTE.z, '#ffd34d', 30); tegnMeny(); lagre(); visOppdrag(); } }
  S.dyr.forEach(function (d) { d.vent = d.vent || 0; if (d.vent > 0) { d.vent -= dt; return; } if (!d.maal) { d.glad = 0; var c = idx(Math.floor(d.x), Math.floor(d.z)), n = [[1, 0], [-1, 0], [0, 1], [0, -1]][Math.floor(Math.random() * 4)], k = idx(c % MB + n[0], Math.floor(c / MB) + n[1]); d.vent = .5 + Math.random() * 2.5; if (harGulv(k) && !solid[k] && !S.kant[kantMellom(c, k)]) { d.maal = [k % MB + .3 + Math.random() * .4, Math.floor(k / MB) + .3 + Math.random() * .4]; d.vent = 0; } return; } var a = d.maal[0] - d.x, b = d.maal[1] - d.z, l = Math.sqrt(a * a + b * b); d.vinkel = vri(d.vinkel, Math.atan2(a, b), dt * 7); if (l < .04) d.maal = null; else { d.x += a / l * dt * .9; d.z += b / l * dt * .9; } });
  if ((lagreT += dt) > 3) { lagreT = 0; lagre(); visOppdrag(); }
  var t = S.iBaat ? 'GÅ I LAND' : kanSeile() && skrogAvst(S.x, S.z) < 2.2 ? 'GÅ OM BORD' : ''; if ($('handling').textContent !== t) { $('handling').textContent = t; $('handling').className = 'kort' + (t ? '' : ' hidden'); visOppdrag(); }
  if (finnKutt() !== kuttNokkel) tegnBygg();
}
$('handling').onclick = function () { if (S.iBaat) { var b = null, m = 4; for (var i = 0; i < MB * MH; i++) { var x = i % MB + .5, z = Math.floor(i / MB) + .5, d = skrogAvst(x, z); if (d > 4 || !celleOk(i) || !fritt(x, z)) continue; if (d < .4 && !harGulv(i)) continue; d -= harGulv(i) || H0[i] > 0 ? 1.5 : 0; if (d < m) { m = d; b = [x, z]; } } if (!b) return nei('KJØR NÆRMERE LAND FØRST'); S.iBaat = false; S.x = b[0]; S.z = b[1]; } else { S.iBaat = true; baatFart = 0; velgFane('gaa'); toastT = .01; } vei = null; lyd.plask(); lagre(); visOppdrag(); };

/* ---------- Kamera og tegning ---------- */
var fok = new T.Vector3(S.x, 1, S.z), avst = S.av;
function storrelse() { var w = innerWidth, h = innerHeight, d = Math.min(window.devicePixelRatio || 1, [2, 1.25, .9][kval]); d = Math.min(d, Math.sqrt([4e6, 1.6e6, .8e6][kval] / (w * h))); R.setPixelRatio(d); R.setSize(w, h, false); kam.aspect = w / h; kam.fov = w < h ? 46 : 34; kam.updateProjectionMatrix(); }
function animer(dt) {
  tid += dt; if (vannMat) vannMat.uniforms.t.value = tid; var i = idx(Math.floor(S.x), Math.floor(S.z)), pg = harGulv(i) && !S.iBaat, h = pg ? GY : hoyde(S.x, S.z), svom = !pg && !S.iBaat && h < -.95, b = S.baat, a = gutt.arm, be = gutt.bein, k = gutt.kropp, gaar = !S.iBaat && (Math.abs(S.x - gutt.fx) + Math.abs(S.z - gutt.fz) > dt * .4); gutt.fx = S.x; gutt.fz = S.z;
  if (b) { baatG.position.set(b.x, .06 + Math.sin(tid * 1.6) * .035, b.z); baatG.rotation.set(Math.sin(tid * 1.3) * .02 - (S.iBaat ? baatFart * .006 : 0), b.v, Math.sin(tid * 1.1) * .035); if (propell) propell.forEach(function (p) { p.rotation.z += dt * (S.iBaat ? 3 + baatFart * 5 : .4); }); }
  var y = S.iBaat ? baatG.position.y - .16 : svom ? -1.0 + Math.sin(tid * 2.4) * .03 : h; gutt.y += (y - gutt.y) * Math.min(1, dt * 13); if (S.iBaat) gutt.y = y; gutt.visible = igang; 
  if (S.iBaat) { var sz = -b.l * .309 + .04; gutt.position.set(b.x + Math.sin(b.v) * sz, gutt.y + .03, b.z + Math.cos(b.v) * sz); gutt.v = b.v; } else gutt.position.set(S.x, gutt.y, S.z); gutt.rotation.y = gutt.v; var s = Math.sin(gang), u = gaar ? 1 : 0; k.rotation.x += ((svom && gaar ? .55 : gaar ? .06 : 0) - k.rotation.x) * Math.min(1, dt * 7); k.position.y = gaar && !svom ? Math.abs(Math.cos(gang)) * .035 : 0;
  if (S.iBaat) { be[0].rotation.x = be[1].rotation.x = -1.45; a[0].rotation.x = a[1].rotation.x = -.95; } else if (svom) { a[0].rotation.x = gaar ? -1.7 + s * .7 : -.9 + Math.sin(tid * 3) * .3; a[1].rotation.x = gaar ? -1.7 + s * .7 : -.9 - Math.sin(tid * 3) * .3; be[0].rotation.x = Math.sin(tid * 7) * .4; be[1].rotation.x = -be[0].rotation.x; } else { a[0].rotation.x = s * .6 * u; a[1].rotation.x = -s * .6 * u; be[0].rotation.x = -s * .7 * u; be[1].rotation.x = s * .7 * u; } gutt.hode.rotation.x = svom && gaar ? -.45 : 0; gutt.hode.rotation.y = gaar ? 0 : Math.sin(tid * .7) * .18;
  ring.visible = igang && !pg && !S.iBaat && h < -.1; if (ring.visible) { ring.position.set(S.x, .03, S.z); var q = 1 + (tid * .8 % 1) * .8; ring.scale.set(q, q, 1); ring.material.opacity = .65 * (1.8 - q); }
  dyrG.children.forEach(function (m, n) { var d = S.dyr[n]; if (!d) return; m.position.set(d.x, GY + (d.maal ? Math.abs(Math.sin(tid * 9 + n)) * .035 : d.glad ? Math.abs(Math.sin(tid * 8)) * .13 : 0), d.z); m.rotation.y = d.vinkel; });
  dorer.forEach(function (d) { var x = d.midt[0] - S.x, z = d.midt[1] - S.z, n = !S.iBaat && x * x + z * z < 1.7 ? 1 : 0; d.aapen += (n - d.aapen) * Math.min(1, dt * 7); d.rotation.y = d.basis - d.aapen * 1.75; });
  lokk.rotation.x += ((S.skatt ? -1.7 : 0) - lokk.rotation.x) * Math.min(1, dt * 4); maalRing.visible = !!vei; if (vei) { var e = vei.p[vei.p.length - 1]; maalRing.position.set(e.x, Math.max(.05, grunn(e.x, e.z)) + .04, e.z); }
  if ((roykT -= dt) < 0) { roykT = .5; bygg.children.forEach(function (c) { if (c.pipe) stov(c.pipe[0], c.pipe[1], c.pipe[2], '#ffffff', 1, 'royk'); }); }
  partG.forEach(function (m) { if (m.t <= 0) return; m.t -= dt; if (m.t <= 0) { m.visible = false; return; } m.position.x += m.fart[0] * dt; m.position.y += m.fart[1] * dt; m.position.z += m.fart[2] * dt; if (!m.royk) m.fart[1] -= 6 * dt; var o = m.t / m.t0; m.material.opacity = o * (m.royk ? .5 : 1); m.scale.setScalar(m.royk ? 1 + (1 - o) * 3 : .5 + o * .7); });
  var az = S.az, vi = S.vi, av = S.av; if (!igang) { fok.set(24, .6, 32); az = .55 + Math.sin(tid * .12) * .25; vi = .42; avst = 27; } else { var kk = Math.min(1, dt * 6), hy = S.iBaat ? .8 : Math.max(-.2, h) + .7; if (Math.abs(fok.x - S.x) + Math.abs(fok.z - S.z) > 14) fok.set(S.x, hy, S.z); fok.x += (S.x - fok.x) * kk; fok.y += (hy - fok.y) * kk; fok.z += (S.z - fok.z) * kk; avst += (av - avst) * Math.min(1, dt * 7); }
  kam.position.set(fok.x + Math.sin(az) * Math.cos(vi) * avst, fok.y + Math.sin(vi) * avst, fok.z + Math.cos(az) * Math.cos(vi) * avst); var bak = hoyde(kam.position.x, kam.position.z); if (kam.position.y < bak + .8) kam.position.y = bak + .8; kam.lookAt(fok.x, fok.y - (igang ? avst * .035 : 0), fok.z); scene.fog.near = 40 + avst; scene.fog.far = 100 + avst * 1.5;
  sol.target.position.set(Math.round(fok.x), 0, Math.round(fok.z)); sol.position.set(sol.target.position.x - 13, 27, sol.target.position.z + 15); R.render(scene, kam);
}

/* ---------- Fingre, mus og tastatur ---------- */
var fing = {}, antF = 0, en = null, to = null;
function trykk(e) { vekkLyd(); en = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, flyttet: false }; if (fane !== 'gaa') byggStart(pek(e)); }
function dra(e) { if (!en) return; var dx = e.clientX - en.x, dy = e.clientY - en.y; if (Math.abs(e.clientX - en.x0) + Math.abs(e.clientY - en.y0) > 9) en.flyttet = true; if (fane === 'gaa') { if (en.flyttet) snuKamera(dx, dy); } else if (drar && en.flyttet) byggFlytt(pek(e), e); en.x = e.clientX; en.y = e.clientY; }
function slipp() { if (!en) return; var e = { clientX: en.x, clientY: en.y }, f = en.flyttet; en = null; if (fane === 'gaa') { if (f) return; var d = dyrVed(pek(e, GY + .2)); if (d) return klapp(d); if (!S.iBaat) vei = finnVei(pek(e)); } else if (drar) byggSlutt(); }
function avbryt() { en = null; drar = null; tomGhost(); }
function snuKamera(dx, dy) { S.az -= dx * .0065; S.vi = klem(S.vi + dy * .005, .2, 1.45); }
function zoom(k) { S.av = klem(S.av * k, 5, 46); }
var cv = $('c');
cv.addEventListener('touchstart', function (e) { e.preventDefault(); if (!igang) return; for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; fing[t.identifier] = { x: t.clientX, y: t.clientY }; } antF = Object.keys(fing).length; if (antF === 1) trykk(e.changedTouches[0]); else { avbryt(); to = null; } }, { passive: false });
cv.addEventListener('touchmove', function (e) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; if (fing[t.identifier]) fing[t.identifier] = { x: t.clientX, y: t.clientY }; } if (antF === 1) return dra(e.changedTouches[0]); if (antF === 2) { var k = Object.keys(fing), a = fing[k[0]], b = fing[k[1]], n = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)), v: Math.atan2(b.y - a.y, b.x - a.x) }; if (to) { zoom(to.d / Math.max(20, n.d)); snuKamera(n.x - to.x, n.y - to.y); S.az = vri(S.az, S.az + (n.v - to.v), 1); } to = n; } }, { passive: false });
function fSlutt(e) { for (var i = 0; i < e.changedTouches.length; i++) delete fing[e.changedTouches[i].identifier]; var f = antF; antF = Object.keys(fing).length; to = null; if (f === 1 && e.type === 'touchend') slipp(); else if (f === 1) avbryt(); }
cv.addEventListener('touchend', fSlutt); cv.addEventListener('touchcancel', fSlutt);
var mus = 0; cv.addEventListener('mousedown', function (e) { if (!igang) return; if (e.button) { mus = 2; en = { x: e.clientX, y: e.clientY }; } else { mus = 1; trykk(e); } }); cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
addEventListener('mousemove', function (e) { if (mus === 1) dra(e); else if (mus === 2 && en) { snuKamera(e.clientX - en.x, e.clientY - en.y); en.x = e.clientX; en.y = e.clientY; } }); addEventListener('mouseup', function () { if (mus === 1) slipp(); else if (mus === 2) en = null; mus = 0; });
cv.addEventListener('wheel', function (e) { e.preventDefault(); zoom(e.deltaY > 0 ? 1.1 : .9); }, { passive: false });
function pad(el, ut) { var id = null, kn = el.querySelector('.knott'); function fl(e) { var r = el.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / 42, y = (e.clientY - r.top - r.height / 2) / 42, l = Math.sqrt(x * x + y * y); if (l > 1) { x /= l; y /= l; } ut.x = x; ut.y = y; kn.style.transform = 'translate(' + x * 34 + 'px,' + y * 34 + 'px)'; } function sl() { id = null; ut.x = ut.y = 0; kn.style.transform = ''; }
  el.addEventListener('touchstart', function (e) { e.preventDefault(); vekkLyd(); id = e.changedTouches[0].identifier; fl(e.changedTouches[0]); }, { passive: false }); el.addEventListener('touchmove', function (e) { e.preventDefault(); for (var i = 0; i < e.changedTouches.length; i++) if (e.changedTouches[i].identifier === id) fl(e.changedTouches[i]); }, { passive: false }); el.addEventListener('touchend', sl); el.addEventListener('touchcancel', sl); el.addEventListener('mousedown', function (e) { id = 'mus'; fl(e); }); addEventListener('mousemove', function (e) { if (id === 'mus') fl(e); }); addEventListener('mouseup', function () { if (id === 'mus') sl(); }); addEventListener('blur', sl); }
pad($('spak'), spak); pad($('kpad'), kp);
$('inn').onclick = function () { zoom(.78); }; $('ut').onclick = function () { zoom(1.28); };
function tast(e, v) { var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; taster[k] = v; if (v && /^Arrow/.test(k)) e.preventDefault(); } addEventListener('keydown', function (e) { tast(e, true); }); addEventListener('keyup', function (e) { tast(e, false); }); addEventListener('blur', function () { taster = {}; avbryt(); fing = {}; antF = 0; });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); }); document.addEventListener('visibilitychange', function () { if (document.hidden && igang) lagre(); }); addEventListener('pagehide', function () { if (igang) lagre(); });

/* ---------- Start og meny ---------- */
$('startknapp').onclick = function () { vekkLyd(); igang = true; ['topp', 'bunn', 'spak', 'kpad', 'zoom'].forEach(function (i) { $(i).classList.remove('hidden'); }); $('start').className = 'hidden'; fok.set(S.x, 1, S.z); avst = S.av; tegnMeny(); tegnBygg(); visOppdrag(); lyd.legg(); };
$('les').onclick = function () { if (!window.speechSynthesis) return; speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance($('oppdrag').textContent.toLowerCase()); u.lang = 'nb-NO'; u.rate = .9; speechSynthesis.speak(u); };
function lydTekst() { $('v-lyd').textContent = 'LYD: ' + (S.lyd ? 'PÅ' : 'AV'); } $('meny').onclick = function () { lydTekst(); $('v-ny').textContent = 'START PÅ NYTT'; $('valg').className = ''; }; $('v-lukk').onclick = function () { $('valg').className = 'hidden'; }; $('v-lyd').onclick = function () { S.lyd = !S.lyd; lydTekst(); lagre(); };
$('v-ny').onclick = function () { if (this.textContent === 'START PÅ NYTT') { this.textContent = 'SIKKER? ALT BLIR BORTE'; return; } var l = S.lyd; S = nyTilstand(); S.lyd = l; historie = []; vei = null; varVann = false; fane = 'gaa'; valgt = null; altNytt(); tegnMeny(); lagre(); visOppdrag(); $('valg').className = 'hidden'; };
if (/(^|\.)ludvigr/.test(location.hostname)) $('hjem').classList.remove('hidden');
addEventListener('resize', function () { storrelse(); plasserKnapper(); }); storrelse(); altNytt();
var sist = 0, maalt = 0, maaltT = 0;
function runde(t) { requestAnimationFrame(runde); var dt = Math.min(.05, (t - sist) / 1000 || 0); if (igang && t - sist < 400) { maalt++; maaltT += t - sist; if (maaltT > 4000) { if (maalt / maaltT * 1000 < 27 && kval < 2) { kval++; if (R.shadowMap.enabled) { R.shadowMap.enabled = false; sol.castShadow = false; scene.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); } storrelse(); } maalt = maaltT = 0; } } sist = t; if (igang) oppdater(dt); animer(dt); }
requestAnimationFrame(runde);
