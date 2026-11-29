import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mapTreeToQR } from './qrmap.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const CONTENT_H = 46; // 트리 + 아래 회전 링까지
const CONTENT_W = 40;
const RING_R = 15.5;
const RING_Y = -19.6; // 트리 바닥 조금 아래
const GAP = 0.88; // 트리일 때 도트 사이 간격 (QR일 땐 꽉 채움 — 간격이 있으면 스캔 실패)
const GLOW = 2.4; // 전구 밝기 배율 → 1을 넘는 부분만 블룸(빛 번짐)
const BLOOM_THRESHOLD = 1.12;
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0); // 숨김용

// 그라디언트 텍스처 (배경 / 바닥 빛)
function radialTexture(stops, size = 512, cy = 0.5, reach = 0.72) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size * cy, 0, size / 2, size * cy, size * reach);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 가로 그라디언트 텍스처 (별똥별 꼬리)
function linearTexture(stops, w = 64) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = 4;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, w, 0);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, 4);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


// 폰(터치 기기)에서는 가볍게: 낮은 해상도 배율, 안티앨리어싱 끔, 단순한 큐브
const LITE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const SKY_D = 400; // 밤하늘까지의 거리 (카메라 기준 — 항상 트리 뒤)

export class TreeScene {
  // onTap(idx): 짧게 탭 / onStrokeStart(), onPaint(idx), onStrokeEnd(): 꾸미기 모드에서 누르고 드래그
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.h = handlers;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, LITE ? 1.5 : 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(35, 1, 1, 600);
    this.scene.add(this.camera); // 밤하늘(별·달)을 카메라에 붙여 둠

    // 조명: 하늘/땅 반사광 + 정면 위 주광 + 뒤쪽 푸른 테두리광
    this.scene.add(new THREE.HemisphereLight(0xdfeaff, 0x3a2a1a, 1.6));
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5));
    const key = new THREE.DirectionalLight(0xfff4e0, 2.1);
    key.position.set(0.7, 1, 1.5);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x9ec8ff, 1.3);
    rim.position.set(-0.6, 0.6, -1.2);
    this.scene.add(rim);
    // 선물상자 전용 장면: 깊이를 지우고 한 번 더 그려서 나뭇잎보다 앞에 보이게 (앞쪽에 있을 때만 여기로)
    this.giftScene = new THREE.Scene();
    for (const l of this.scene.children) if (l.isLight) this.giftScene.add(l.clone());

    // 트리 도트: 모서리가 둥근 큐브 / 장식 도트: 반짝이는 구슬
    this.cubeGeo = new RoundedBoxGeometry(1, 1, 1, LITE ? 1 : 2, 0.13);
    this.cubeMat = new THREE.MeshLambertMaterial();
    this.sharpGeo = new THREE.BoxGeometry(1, 1, 1); // QR용: 모서리가 각진 큐브 (둥근 모서리는 스캔 실패)
    this.beadGeo = LITE ? new THREE.SphereGeometry(0.5, 10, 8) : new THREE.SphereGeometry(0.5, 16, 12);
    this.beadMat = new THREE.MeshPhongMaterial({ shininess: 90, specular: 0x777777 });
    this.wireMat = new THREE.MeshPhongMaterial({ color: 0xc9a24a, shininess: 70, specular: 0x888888, transparent: true });
    this.mesh = null;
    this.sharp = null;
    this.beads = null;
    this.capacity = 0;
    this.beadCap = 0;
    this.treePts = [];
    this.qrPts = [];
    this.p = 0;
    this.showQR = false;
    this.angle = 0.6;
    this.spin = 0;
    this.time = 0;
    this.tool = 'rotate'; // 'rotate' | 'deco' | 'erase'
    this.brush = new THREE.Color('#ff3b3b');
    this.hover = -1;
    this.raycaster = new THREE.Raycaster();
    this._d = new THREE.Object3D();
    this._c = new THREE.Color();
    this._white = new THREE.Color('#ffffff');

    this.initGround();
    this.initSky();
    this.initSparkles();
    this.initSnow();
    this.initRing();
    this.initPost();
    this.bindPointer();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.clock = new THREE.Clock();
    r.setAnimationLoop(() => this.frame());
  }

  // ---------- 설정 ----------
  setTree(points) { this.treePts = points; this.setWire(points.wire); }
  // 전구 줄 전선: 트리를 나선으로 감는 가는 줄 (트리와 같이 돌고, QR로 변할 땐 사라짐)
  setWire(path) {
    const key = path ? path.length + ':' + path[path.length >> 1].join() : '';
    if (key === this.wireKey) return;
    this.wireKey = key;
    if (this.wire) { this.scene.remove(this.wire); this.wire.geometry.dispose(); this.wire = null; }
    if (!path) return;
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    this.wire = new THREE.Mesh(new THREE.TubeGeometry(curve, 1400, 0.11, 6, false), this.wireMat);
    this.scene.add(this.wire);
  }
  setWireColor(hex) { this.wireMat.color.set(hex).multiplyScalar(0.8); }
  setQR(points) { this.qrPts = points; }
  setQRVisible(v) { this.showQR = v; this.hover = -1; }
  // 카드 열기 화면: 처음부터 QR 모습으로 (열면 트리로 변함)
  snapToQR() { this.rebuild(); this.showQR = true; this.p = 1; this.hover = -1; this.dirty = true; }
  toggle() {
    // QR로 변할 때: 지금 보이는 각도 기준으로 다시 짝지어서 보이는 그대로 QR에 옮겨지게
    if (!this.showQR && this.p < 0.01) this.rebuild();
    this.setQRVisible(!this.showQR);
    return this.showQR;
  }
  setQRColor(fn) { this.qrColor = fn; } // 트리 색 → 스캔 가능한 밝기
  setTool(tool) {
    this.tool = tool;
    this.hover = -1;
    this.canvas.style.touchAction = tool === 'rotate' ? 'pan-y' : 'none'; // 꾸미기 중엔 스크롤 대신 그리기
    this.canvas.style.cursor = tool === 'rotate' ? 'grab' : 'crosshair';
  }
  setBrush(hex) { this.brush.set(hex); }
  setHold(dir) { this.hold = dir; } // 누르고 있는 동안 계속 회전
  nudge(dir) { this.spin = dir * 2.5; } // 톡 → 약 45도
  setSnowColor(hex) { this.snowLayers.forEach((l) => l.mat.color.set(hex)); this._snow = hex; this.tintGround(); }
  setBeat(fn) { this.beatFn = fn; } // () => 0~1, 음악 박자에 맞춰 전구·별이 반짝
  // 바닥 눈밭: 눈 색을 배경 쪽으로 살짝 가라앉힘 (밤이라 너무 하얗지 않게)
  tintGround() {
    if (this._snow && this._bg2) this.snowGroundMat.color.set(this._bg2).lerp(new THREE.Color(this._snow), 0.42);
  }
  // 트리 점 idx 자리에서 반짝이 가루가 톡 터짐
  burstAt(idx, colors, n = 16) {
    const p = this.treePts[idx];
    if (!p) return;
    const S = this.sp, c = this._c;
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    const wx = p.x * ca + p.z * sa, wz = -p.x * sa + p.z * ca;
    const r = Math.hypot(wx, wz) || 1, ox = wx / r, oz = wz / r;
    for (let k = 0; k < n; k++) {
      const i = S.next; S.next = (S.next + 1) % S.n;
      const th = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = 7 + Math.random() * 10, q = Math.sqrt(1 - u * u);
      S.pos.set([wx + ox * 1.6, p.y, wz + oz * 1.6], i * 3);
      S.vel.set([Math.cos(th) * q * sp + ox * 4, u * sp + 4, Math.sin(th) * q * sp + oz * 4], i * 3);
      c.set(colors[k % colors.length]);
      S.base.set([c.r, c.g, c.b], i * 3);
      S.life[i] = 0.6 + Math.random() * 0.5;
    }
    S.live = 1.4;
  }
  setLift(f) { this.lift = f; this.frameInset = null; this.resize(); }
  // 트리를 화면 위·아래의 다른 요소(전광판·버튼·카드)가 차지한 자리(px)를 뺀 빈 공간 안에 딱 맞춤
  setFrame(top, bottom) {
    const f = this.frameInset;
    if (f && Math.abs(f.top - top) < 1 && Math.abs(f.bottom - bottom) < 1) return;
    this.frameInset = { top, bottom };
    this.resize();
  } // 화면 아래가 카드로 가려질 때 트리를 위로
  // 배경: 가운데가 밝은 그라디언트 + 가장자리 비네트
  setBackground(bg, bg2) {
    this.scene.background?.dispose?.();
    this.scene.background = radialTexture([[0, bg2], [0.55, bg], [1, '#000000']], 512, 0.42);
    this.groundMat.color.set(bg2);
    this._bg2 = bg2;
    this.tintGround();
  }

  // ---------- 인스턴스 구성 ----------
  rebuild() {
    const T = this.treePts.length, Q = this.qrPts.length;
    if (!T || !Q) return;
    const pairs = mapTreeToQR(this.treePts, this.qrPts, this.angle);
    const N = pairs.length;
    const isBead = (p) => p.sz != null || p.k === 'light';
    let B = 0;
    for (const pr of pairs) if (isBead(this.treePts[pr.ti])) B++;

    if (!this.mesh || this.capacity < N) {
      if (this.mesh) { this.scene.remove(this.mesh, this.sharp); this.mesh.dispose(); this.sharp.dispose(); }
      this.capacity = Math.ceil(N * 1.25);
      this.mesh = this.makeInstanced(this.cubeGeo, this.cubeMat, this.capacity);
      this.sharp = this.makeInstanced(this.sharpGeo, this.cubeMat, this.capacity);
    }
    if (!this.beads || this.beadCap < B) {
      if (this.beads) { this.scene.remove(this.beads); this.beads.dispose(); }
      this.beadCap = Math.ceil(Math.max(B, 64) * 1.3);
      this.beads = this.makeInstanced(this.beadGeo, this.beadMat, this.beadCap);
    }
    let G = 0;
    for (const pr of pairs) if (this.treePts[pr.ti].k === 'gift') G++;
    if (!this.gifts || this.giftCap < G) {
      if (this.gifts) { this.giftScene.remove(this.gifts); this.gifts.dispose(); }
      this.giftCap = Math.ceil(Math.max(G, 32) * 1.3);
      this.gifts = this.makeInstanced(this.cubeGeo, this.cubeMat, this.giftCap);
      this.scene.remove(this.gifts);
      this.giftScene.add(this.gifts);
    }
    this.gifts.count = G;
    this.mesh.count = N;
    this.sharp.count = N;
    this.beads.count = B;
    this.N = N;

    let seed = 1234567;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const A = (this.A = {
      t: new Float32Array(N * 4), q: new Float32Array(N * 4),
      tc: new Float32Array(N * 3), qc: new Float32Array(N * 3),
      delay: new Float32Array(N), burst: new Float32Array(N * 3),
      ph: new Float32Array(N), tw: new Uint8Array(N), spin: new Float32Array(N),
      ti: new Int32Array(N), bi: new Int32Array(N).fill(-1), binv: new Int32Array(B), bs: new Float32Array(N),
      gi: new Int32Array(N).fill(-1), gc: new Float32Array(N * 2), // 선물 도트 번호, 상자 중심(x,z)
    });
    const c = this._c;
    let b = 0, g = 0;
    for (let i = 0; i < N; i++) {
      const { ti, qi, layer } = pairs[i];
      const tp = this.treePts[ti];
      const qp = this.qrPts[qi];
      A.ti[i] = ti;
      A.t.set([tp.x, tp.y, tp.z, tp.s], i * 4);
      A.q.set([qp.x, qp.y, -layer * qp.s, qp.s], i * 4); // 겹치는 도트는 같은 모듈 뒤로
      if (isBead(tp)) {
        // 장식 구슬은 이웃과 살짝 겹치게(빈틈 없이), 전구 줄은 작은 전구알
        A.bi[i] = b; A.binv[b++] = i;
        A.bs[i] = tp.sz != null ? 1.28 : 0.95;
      }
      c.set(tp.c); A.tc.set([c.r, c.g, c.b], i * 3);
      c.set(this.qrColor ? this.qrColor(tp.c) : tp.c); A.qc.set([c.r, c.g, c.b], i * 3); // QR에서도 트리 색 그대로
      A.delay[i] = 0.7 * clamp01(0.5 - tp.y / CONTENT_H) + 0.3 * rnd();
      const th = rnd() * Math.PI * 2, mag = 5 + rnd() * 12;
      A.burst.set([Math.cos(th) * mag, Math.sin(th) * mag * 0.6, 4 + rnd() * 14], i * 3);
      if (tp.k === 'gift') { A.gi[i] = g++; A.gc.set([tp.gcx ?? tp.x, tp.gcz ?? tp.z], i * 2); }
      A.tw[i] = tp.k === 'light' ? 1 : tp.k === 'star' ? 2 : 0;
      A.ph[i] = tp.ph ?? 0;
      A.spin[i] = (rnd() - 0.5) * 6;
    }
    A.twList = Int32Array.from(A.tw.reduce((l, v, i) => (v ? (l.push(i), l) : l), [])); // 반짝이는 도트만
    this.dirty = true;
  }

  makeInstanced(geo, mat, n) {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, this._c.set('#fff'));
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80); // 매 프레임 행렬을 바꾸므로 넉넉히 고정
    this.scene.add(m);
    return m;
  }

  // ---------- 배경 요소 ----------
  initGround() {
    // 트리 밑에 은은하게 깔리는 빛 웅덩이
    this.groundMat = new THREE.MeshBasicMaterial({
      map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']], 256, 0.5, 0.49), // 판 가장자리 전에 완전히 사라지게
      transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), this.groundMat);
    g.rotation.x = -Math.PI / 2;
    g.position.y = RING_Y - 0.2;
    this.ground = g;
    this.scene.add(g);

    // 트리 밑동에 소복이 쌓인 눈밭 (가장자리는 스르르 사라짐)
    this.snowGroundMat = new THREE.MeshBasicMaterial({
      map: radialTexture([[0, 'rgba(255,255,255,1)'], [0.4, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']], 256, 0.5, 0.49),
      transparent: true, depthWrite: false,
    });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(31, 31), this.snowGroundMat);
    sg.rotation.x = -Math.PI / 2;
    sg.position.y = -18.03; // 트리 맨 아래 도트의 바닥면
    this.scene.add(sg);
  }

  // 밤하늘: 반짝이는 별 3겹 + 가끔 지나가는 별똥별 (QR일 땐 스캔을 방해하지 않게 사라짐)
  initSky() {
    const sky = new THREE.Group();
    this.camera.add(sky);
    this.starLayers = [
      { n: 150, size: 1.5, base: 0.5, sp: 0.9 },
      { n: 90, size: 2.5, base: 0.7, sp: 1.6 },
      { n: 28, size: 3.5, base: 0.95, sp: 2.3 },
    ].map((cfg, li) => {
      const pos = new Float32Array(cfg.n * 3);
      for (let i = 0; i < cfg.n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 720;
        pos[i * 3 + 1] = 140 - 280 * Math.pow(Math.random(), 1.5); // 위쪽 하늘에 더 많이
        pos[i * 3 + 2] = -SKY_D;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ size: cfg.size, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: cfg.base, depthWrite: false });
      const pts = new THREE.Points(g, mat);
      pts.frustumCulled = false;
      sky.add(pts);
      return { mat, base: cfg.base, sp: cfg.sp, ph: li * 2.1 };
    });

    const tail = new THREE.MeshBasicMaterial({
      map: linearTexture([[0, 'rgba(255,255,255,0)'], [0.85, 'rgba(255,255,255,.7)'], [1, 'rgba(255,255,255,1)']]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(52, 1.1), tail);
    m.visible = false;
    sky.add(m);
    this.shoot = { mesh: m, mat: tail, t: -1, next: 3 + Math.random() * 5, from: new THREE.Vector3(), dir: new THREE.Vector3() };
    this.skyHalf = [200, 126];
  }

  // 반짝이 가루: 장식을 붙일 때 톡 터지는 작은 도트들
  initSparkles() {
    const n = 240;
    const S = (this.sp = {
      n, next: 0, live: 0,
      pos: new Float32Array(n * 3), vel: new Float32Array(n * 3),
      col: new Float32Array(n * 3), base: new Float32Array(n * 3), life: new Float32Array(n),
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(S.col, 3));
    const mat = new THREE.PointsMaterial({ size: 3.5, sizeAttenuation: false, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
    S.pts = new THREE.Points(g, mat);
    S.pts.frustumCulled = false;
    S.pts.visible = false;
    this.scene.add(S.pts);
  }

  updateSky(dt, fade) {
    const time = this.time;
    for (const L of this.starLayers) L.mat.opacity = L.base * (0.6 + 0.4 * Math.sin(time * L.sp + L.ph)) * fade;
    const S = this.shoot;
    if (S.t < 0) {
      if (time > S.next && fade > 0.99) {
        const [hw, hh] = this.skyHalf;
        const sgn = Math.random() < 0.5 ? -1 : 1, ang = -(0.3 + Math.random() * 0.35);
        S.from.set((Math.random() * 1.2 - 0.6) * hw, (0.35 + Math.random() * 0.5) * hh, -SKY_D);
        S.dir.set(Math.cos(ang) * sgn, Math.sin(ang), 0);
        S.mesh.rotation.z = Math.atan2(S.dir.y, S.dir.x);
        S.mesh.visible = true;
        S.t = 0;
      }
    } else {
      S.t += dt / 0.9;
      if (S.t >= 1) { S.t = -1; S.next = time + 6 + Math.random() * 10; S.mesh.visible = false; }
      else {
        S.mesh.position.copy(S.from).addScaledVector(S.dir, 130 * S.t);
        S.mat.opacity = Math.sin(Math.PI * S.t) * 0.9 * fade;
      }
    }
  }

  updateSparkles(dt) {
    const S = this.sp;
    if (S.live <= 0) { S.pts.visible = false; return; }
    S.live -= dt;
    S.pts.visible = true;
    for (let i = 0; i < S.n; i++) {
      const i3 = i * 3;
      if (S.life[i] <= 0) { S.col[i3] = S.col[i3 + 1] = S.col[i3 + 2] = 0; continue; }
      S.life[i] -= dt;
      S.vel[i3 + 1] -= 16 * dt; // 살짝 떨어지며 사라짐
      for (let k = 0; k < 3; k++) { S.vel[i3 + k] *= 1 - 1.5 * dt; S.pos[i3 + k] += S.vel[i3 + k] * dt; }
      const f = 1.35 * Math.pow(Math.max(0, S.life[i]), 1.4);
      for (let k = 0; k < 3; k++) S.col[i3 + k] = S.base[i3 + k] * f;
    }
    S.pts.geometry.attributes.position.needsUpdate = true;
    S.pts.geometry.attributes.color.needsUpdate = true;
  }

  // 눈: 먼 눈(작고 느림) + 가까운 눈(크고 빠름) → 깊이감
  initSnow() {
    this.snowLayers = [
      { n: 420, size: 2, speed: [1, 2.2], opacity: 0.55, z: [-30, 0] },
      { n: 160, size: 4, speed: [2.5, 4.5], opacity: 0.9, z: [5, 25] },
    ].map((cfg) => {
      const pos = new Float32Array(cfg.n * 3);
      const speed = new Float32Array(cfg.n);
      for (let i = 0; i < cfg.n; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 110;
        pos[i * 3 + 1] = (Math.random() - 0.5) * 70;
        pos[i * 3 + 2] = cfg.z[0] + Math.random() * (cfg.z[1] - cfg.z[0]);
        speed[i] = cfg.speed[0] + Math.random() * (cfg.speed[1] - cfg.speed[0]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ size: cfg.size, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: cfg.opacity, depthWrite: false });
      const pts = new THREE.Points(g, mat);
      pts.frustumCulled = false;
      this.scene.add(pts);
      return { pts, mat, speed, base: cfg.opacity };
    });
  }

  // 트리 바닥 아래의 반투명 회전 링: 은은한 전체 원 + 앞쪽 호 양 끝에 둥근 화살촉
  initRing() {
    const g = new THREE.Group();
    g.position.y = RING_Y;
    const base = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false });
    const strong = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });

    const full = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.16, 6, 140), base);
    full.rotation.x = Math.PI / 2;
    g.add(full);

    const th0 = 0.24 * Math.PI, th1 = 0.76 * Math.PI; // 앞쪽(카메라 쪽) 호 — 화살촉이 옆을 향하게
    const pts = [];
    for (let i = 0; i <= 48; i++) {
      const th = th0 + ((th1 - th0) * i) / 48;
      pts.push(new THREE.Vector3(RING_R * Math.cos(th), 0, RING_R * Math.sin(th)));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.42, 8, false), strong));
    const cone = new THREE.ConeGeometry(1.5, 3.4, 16);
    for (const [th, sgn] of [[th0, -1], [th1, 1]]) {
      const dir = new THREE.Vector3(-Math.sin(th) * sgn, 0, Math.cos(th) * sgn); // 원을 따라 감기는 방향
      const m = new THREE.Mesh(cone, strong);
      m.position.set(RING_R * Math.cos(th) + dir.x * 1.6, 0, RING_R * Math.sin(th) + dir.z * 1.6);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(m);
    }
    // 트리와 같이 도는 눈금 → 회전하는 게 눈에 보이게
    this.ticks = new THREE.Group();
    const tickGeo = new THREE.BoxGeometry(0.7, 0.7, 0.7);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const t = new THREE.Mesh(tickGeo, base);
      t.position.set(RING_R * Math.cos(a), 0, RING_R * Math.sin(a));
      this.ticks.add(t);
    }
    g.add(this.ticks);
    // 잡기 쉬운 두꺼운 투명 판정용 링
    this.ringHit = new THREE.Mesh(
      new THREE.TorusGeometry(RING_R, 3.2, 6, 60),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
    );
    this.ringHit.rotation.x = Math.PI / 2;
    g.add(this.ringHit);

    this.ring = g;
    this.ringMats = [base, strong];
    this.ringGlow = 0;
    this.ringHover = false;
    this.ringDrag = false;
    this.scene.add(g);
  }

  // 후처리: 밝은 전구·별에만 빛 번짐(블룸)
  initPost() {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: LITE ? 0 : 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const giftPass = new RenderPass(this.giftScene, this.camera); // 트리 위에 선물상자
    giftPass.clear = false;
    giftPass.clearDepth = true;
    this.composer.addPass(giftPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.85, 0.5, BLOOM_THRESHOLD);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  // ---------- 선택 ----------
  ray(e) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
  }
  // 화면 좌표 → 트리 점 { idx, dist } (없으면 idx -1)
  pickHit(e) {
    if (!this.mesh || this.p > 0.01) return { idx: -1, dist: Infinity };
    this.ray(e);
    const hit = this.raycaster.intersectObjects([this.mesh, this.beads], false)[0];
    if (!hit) return { idx: -1, dist: Infinity };
    const inst = hit.object === this.beads ? this.A.binv[hit.instanceId] : hit.instanceId;
    return { idx: this.A.ti[inst], dist: hit.distance };
  }
  pick(e) { return this.pickHit(e).idx; }
  // 회전 링을 눌렀는지 (트리보다 앞에 있을 때만)
  pickRing(e) {
    if (this.p > 0.01) return null;
    this.ray(e);
    const hit = this.raycaster.intersectObject(this.ringHit, false)[0];
    if (!hit) return null;
    const tree = this.pickHit(e);
    return tree.idx < 0 || hit.distance < tree.dist ? hit : null;
  }

  bindPointer() {
    const el = this.canvas;
    let down = null;
    el.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, lx: e.clientX, lt: performance.now(), painting: false, last: -1 };
      const ringHit = this.pickRing(e);
      if (ringHit) { // 링을 잡고 좌우로 드래그 → 회전 (어떤 도구든)
        down.ring = ringHit;
        this.ringDrag = true;
        el.setPointerCapture(e.pointerId);
        return;
      }
      if (this.tool !== 'rotate' && !this.showQR) {
        const idx = this.pick(e);
        if (idx >= 0) {
          down.painting = true;
          down.last = idx;
          el.setPointerCapture(e.pointerId);
          this.h.onStrokeStart?.();
          this.h.onPaint?.(idx);
        }
      }
    });
    el.addEventListener('pointermove', (e) => {
      if (!down) {
        if (e.pointerType !== 'mouse') return;
        this.ringHover = !!this.pickRing(e);
        this.hover = !this.ringHover && this.tool !== 'rotate' ? this.pick(e) : -1;
        el.style.cursor = this.ringHover ? 'ew-resize' : this.tool === 'rotate' ? 'grab' : 'crosshair';
        return;
      }
      if (down.painting) {
        const idx = this.pick(e);
        this.hover = idx;
        if (idx >= 0 && idx !== down.last) { down.last = idx; this.h.onPaint?.(idx); }
        return;
      }
      const dx = e.clientX - down.lx;
      const now = performance.now();
      const dt = Math.max(1, now - down.lt);
      down.lx = e.clientX; down.lt = now;
      if (!this.showQR) {
        this.angle += dx * 0.012;
        this.spin = Math.max(-8, Math.min(8, (dx / dt) * 12));
      }
    });
    const up = (e) => {
      const tap = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8;
      if (down?.ring) {
        if (tap) this.nudge(down.ring.point.x < 0 ? -1 : 1); // 링 왼쪽/오른쪽을 톡 → 그쪽으로
      } else if (down?.painting) this.h.onStrokeEnd?.();
      else if (tap) this.h.onTap?.(this.pick(e));
      down = null;
      this.ringDrag = false;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', () => { if (down?.painting) this.h.onStrokeEnd?.(); down = null; this.ringDrag = false; });
    el.addEventListener('pointerleave', () => { if (!down) { this.hover = -1; this.ringHover = false; } });
  }

  // QR이 아래 카드(편지·메시지)와 위쪽 버튼에 가리지 않게, 필요한 만큼만 화면을 위로 올림
  // reserveBottom/Top: 화면 아래·위에서 비워둘 픽셀. resize()와 같은 계산으로 QR이 차지할 자리를 미리 구함
  fitQRBetween(reserveBottom, reserveTop = 12) {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth, h = parent.clientHeight;
    if (!w || !h) return;
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const aspect = w / h;
    const QR_HALF = 17; // QR 한 변 34칸의 절반 (share.js qrPoints)
    let best = null, bestGap = -Infinity;
    for (let L = 0; L <= 0.45001; L += 0.01) {
      const fitH = CONTENT_H * (1 + 2.2 * L);
      const dist = Math.max(fitH / (2 * tanH), CONTENT_W / (2 * tanH * aspect)) + 8;
      const half = QR_HALF * (h / (2 * dist * tanH)) + 6; // QR 절반 높이(px) + 여유
      const cy = h / 2 - L * h; // QR 가운데의 화면 위치
      const gap = Math.min(h - reserveBottom - (cy + half), cy - half - reserveTop);
      if (gap >= 0) { best = L; break; } // 들어가는 가장 작은 높이 → QR을 최대한 크게
      if (gap > bestGap) { bestGap = gap; best = L; } // 안 들어가면 가장 덜 겹치는 높이
    }
    this.setLift(best);
  }

  applyCam(lift) {
    const [w, h] = this._wh || [1, 1];
    if (lift) this.camera.setViewOffset(w, h, 0, h * lift, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  resize() {
    const parent = this.canvas.parentElement;
    const w = parent.clientWidth, h = parent.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // 빈 공간(frameInset)이 정해져 있으면: 그 가운데로 옮기고, 그 높이에 트리가 다 들어오게 거리 조절
    let fitScale = null;
    if (this.frameInset) {
      const { top, bottom } = this.frameInset;
      const free = Math.max(h * 0.35, h - top - bottom);
      this.lift = (bottom - top) / (2 * h);
      fitScale = h / free;
    }
    // 화면 위치(lift)와 거리(dist)는 목표값만 정하고, 실제 카메라는 frame()에서 부드럽게 따라감 (카드가 나타날 때 뚝 끊기지 않게)
    this._wh = [w, h];
    this.applyCam(this.camLift ?? (this.lift || 0));
    const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // 화면을 위로 올린 만큼(lift) 조금 멀리서 봐서 별까지 잘리지 않게
    const fitH = CONTENT_H * (fitScale ?? 1 + 2.2 * (this.lift || 0));
    this.dist = Math.max(fitH / (2 * tanH), CONTENT_W / (2 * tanH * aspect)) + 8;
    // 달은 화면 왼쪽 위에
    const hh = tanH * SKY_D, hw = hh * aspect;
    this.skyHalf = [hw, hh];
  }

  // ---------- 매 프레임 ----------
  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    const goal = this.showQR ? 1 : 0;
    const sp = dt / 1.6;
    this.p += Math.max(-sp, Math.min(sp, goal - this.p));
    const P = this.p;
    const beat = (this.beat = this.beatFn ? this.beatFn() : 0);

    const auto = this.tool === 'rotate' ? 0.4 : 0; // 꾸미는 중엔 자동 회전 멈춤
    this.angle += dt * auto * (1 - P) + this.spin * dt * (1 - P);
    if (this.hold) this.spin = this.hold * 2.2;
    else if (Math.abs((this.spin *= Math.pow(0.04, dt))) < 0.002) this.spin = 0;

    if (this.mesh && this.A) this.updateInstances(P);

    // 눈은 항상 내림 (QR 위에서는 옅게)
    for (const L of this.snowLayers) {
      L.mat.opacity = L.base * (1 - P * 0.85);
      const a = L.pts.geometry.attributes.position.array;
      for (let i = 0; i < L.speed.length; i++) {
        a[i * 3 + 1] -= L.speed[i] * dt;
        a[i * 3] += Math.sin(this.time * 0.7 + i) * dt * 0.7;
        if (a[i * 3 + 1] < -36) a[i * 3 + 1] = 36;
      }
      L.pts.geometry.attributes.position.needsUpdate = true;
    }

    // 회전 링: 마우스를 올리거나 잡으면 진해짐, QR일 땐 사라짐
    const glowGoal = this.ringDrag ? 1 : this.ringHover ? 0.6 : 0;
    this.ringGlow += (glowGoal - this.ringGlow) * Math.min(1, dt * 10);
    const fade = 1 - Math.min(1, P * 2.5);
    this.ringMats[0].opacity = (0.16 + 0.2 * this.ringGlow) * fade;
    this.ringMats[1].opacity = (0.45 + 0.45 * this.ringGlow) * fade;
    this.ring.visible = fade > 0.01;
    this.ticks.rotation.y = this.angle;
    if (this.wire) {
      this.wire.rotation.y = this.angle;
      this.wireMat.opacity = 1 - Math.min(1, P * 3);
      this.wire.visible = this.wireMat.opacity > 0.01;
    }
    this.groundMat.opacity = 0.5 * fade * (1 + 0.5 * beat);
    this.snowGroundMat.opacity = 0.9 * fade;
    this.updateSky(dt, fade);
    this.updateSparkles(dt);
    // QR 상태에선 블룸을 꺼서 모듈 경계를 또렷하게 (스캔용)
    this.bloom.strength = 0.85 * fade * (1 + 0.2 * beat);

    // 카메라 거리·화면 위치를 목표값으로 천천히 (약 0.8초)
    const goalLift = this.lift || 0;
    if (this.camDist == null) { this.camDist = this.dist; this.camLift = goalLift; }
    const ek = 1 - Math.pow(0.004, dt);
    if (Math.abs(this.dist - this.camDist) > 0.002 || Math.abs(goalLift - this.camLift) > 0.0002) {
      this.camDist += (this.dist - this.camDist) * ek;
      this.camLift += (goalLift - this.camLift) * ek;
      this.applyCam(this.camLift);
    } else if (this.camDist !== this.dist || this.camLift !== goalLift) {
      this.camDist = this.dist; this.camLift = goalLift; this.applyCam(goalLift);
    }
    this.camera.position.set(0, 7 * (1 - P), this.camDist);
    this.camera.lookAt(0, -2 * (1 - P), 0);
    this.composer.render();
  }

  updateInstances(P) {
    const { t, q, tc, qc, delay, burst, ph, tw, spin, ti, bi, bs, gi, gc } = this.A;
    const d = this._d, c = this._c;
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    const time = this.time;
    const beat = this.beat || 0;
    const hov = P < 0.01 ? this.hover : -1;
    // 트리가 가만히 있을 땐(꾸미는 중) 위치 계산을 건너뛰고 반짝이는 전구·별의 색만 갱신
    const still = !this.dirty && P === 0 && hov < 0 && this._lh < 0 && this._la === this.angle;
    this._la = this.angle; this._lh = hov;
    if (still) {
      for (const i of this.A.twList) {
        const i3 = i * 3;
        const k = tw[i] === 1
          ? GLOW * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.2 + ph[i]))) * (1 + 0.5 * beat)
          : 1.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 - ph[i])) + 0.5 * beat;
        c.setRGB(tc[i3] * k, tc[i3 + 1] * k, tc[i3 + 2] * k);
        this.mesh.setColorAt(i, c);
        this.sharp.setColorAt(i, c);
        if (bi[i] >= 0) this.beads.setColorAt(bi[i], c);
      }
      this.mesh.instanceColor.needsUpdate = true;
      this.sharp.instanceColor.needsUpdate = true;
      if (this.beads.instanceColor) this.beads.instanceColor.needsUpdate = true;
      return;
    }
    this.dirty = false;
    const hk = 0.55 + 0.45 * Math.sin(time * 8);
    const hcol = this.tool === 'erase' ? this._white : this.brush;
    for (let i = 0; i < this.N; i++) {
      const e = ease(clamp01((P - delay[i] * 0.45) / 0.55));
      const fly = Math.sin(e * Math.PI);
      const i4 = i * 4, i3 = i * 3;
      const tx = t[i4] * ca + t[i4 + 2] * sa;
      const tz = -t[i4] * sa + t[i4 + 2] * ca;
      d.position.set(
        tx + (q[i4] - tx) * e + burst[i3] * fly,
        t[i4 + 1] + (q[i4 + 1] - t[i4 + 1]) * e + burst[i3 + 1] * fly,
        tz + (q[i4 + 2] - tz) * e + burst[i3 + 2] * fly,
      );
      d.rotation.set(spin[i] * fly, this.angle * (1 - e), spin[i] * fly * 0.5);
      let s = t[i4 + 3] + (q[i4 + 3] - t[i4 + 3]) * e;
      const isHov = ti[i] === hov;
      if (isHov) s *= 1.3;

      // 색: 전구는 반짝이며 1을 넘게(블룸), QR로 갈수록 스캔용 색으로
      if (isHov) c.copy(hcol).multiplyScalar(0.7 + 0.5 * hk);
      else {
        let k = 1;
        if (tw[i] === 1) k = GLOW * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time * 3.2 + ph[i]))) * (1 + 0.5 * beat);
        else if (tw[i] === 2) k = 1.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2 - ph[i])) + 0.5 * beat;
        c.setRGB(
          tc[i3] * k + (qc[i3] - tc[i3] * k) * e,
          tc[i3 + 1] * k + (qc[i3 + 1] - tc[i3 + 1] * k) * e,
          tc[i3 + 2] * k + (qc[i3 + 2] - tc[i3 + 2] * k) * e,
        );
      }

      // 트리: 둥근 큐브 / 장식: 구슬 → QR에 거의 도착하면 각진 큐브로 (QR은 꽉 찬 네모여야 스캔됨)
      const bead = bi[i] >= 0;
      // 선물상자 중심이 카메라 쪽 절반에 있으면 '잎보다 앞' 장면에서 그림 (QR로 갈수록 원래 장면으로 넘김)
      const onTop = gi[i] >= 0 && -gc[i * 2] * sa + gc[i * 2 + 1] * ca > 0;
      const cubeS = s * (GAP + (1.01 - GAP) * e) * (bead ? e : 1) * (onTop ? e : 1);
      const useSharp = bead || e > 0.9;
      d.scale.setScalar(Math.max(cubeS, 1e-4));
      d.updateMatrix();
      this.sharp.setMatrixAt(i, useSharp ? d.matrix : ZERO);
      this.mesh.setMatrixAt(i, useSharp ? ZERO : d.matrix);
      this.mesh.setColorAt(i, c);
      this.sharp.setColorAt(i, c);
      if (gi[i] >= 0) {
        d.scale.setScalar(Math.max(onTop ? s * GAP * (1 - e) : 0, 1e-4));
        d.updateMatrix();
        this.gifts.setMatrixAt(gi[i], d.matrix);
        this.gifts.setColorAt(gi[i], c);
      }
      if (bi[i] >= 0) {
        d.scale.setScalar(Math.max(s * bs[i] * (1 - e), 1e-4));
        d.updateMatrix();
        this.beads.setMatrixAt(bi[i], d.matrix);
        this.beads.setColorAt(bi[i], c);
      }
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor.needsUpdate = true;
    this.sharp.instanceMatrix.needsUpdate = true;
    this.sharp.instanceColor.needsUpdate = true;
    this.beads.instanceMatrix.needsUpdate = true;
    if (this.beads.instanceColor) this.beads.instanceColor.needsUpdate = true;
    this.gifts.instanceMatrix.needsUpdate = true;
    if (this.gifts.instanceColor) this.gifts.instanceColor.needsUpdate = true;
  }
}
