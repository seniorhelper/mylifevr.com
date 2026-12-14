// Hall of Lives: a warm, quiet gallery. Ten framed portraits on a 240-degree arc around the user,
// a small dock (Passport, How to play, Settings), life cards, the first-time input tutorial.
import * as THREE from '../three.js';
import { canvasTexture, mergeByMaterial, rng } from '../kit/util.js';
import { LIVES, lifeMatch } from '../lives/registry.js';
import { UI, font, roundRect, wrapText, shade } from './ui.js';

const R_PORTRAIT = 3.4;        // m from the user to the portraits
const R_WALL = 3.62;           // m wall radius
const WALL_H = 3.3;
const ARC = 240 * Math.PI / 180;
const PW = 1.04, PH = 1.38;    // portrait (canvas) size in meters
const P_CENTER_Y = 1.58;
const PLATE_Y = 0.78;
const TRAIT_LABEL = { hands: 'Hands-on', people: 'People', focus: 'Focus', calm: 'Calm under pressure' };

/** Angle of portrait i around the user (0 = straight ahead, positive = to the left). */
export const portraitAngle = i => ARC / 2 - i * ARC / (LIVES.length - 1);

// ---- textures --------------------------------------------------------------
function woodFloorTex() {
  return canvasTexture('hub-floor', (c, w, h) => {
    const r = rng(41);
    const rows = 8, rh = h / rows;
    for (let y = 0; y < rows; y++) {
      let x = -r() * 300;
      while (x < w) {
        const len = 260 + r() * 300;
        const base = [118 + r() * 22, 78 + r() * 14, 46 + r() * 10];
        const g = c.createLinearGradient(0, y * rh, 0, y * rh + rh);
        g.addColorStop(0, `rgb(${base[0] + 6},${base[1] + 4},${base[2] + 2})`);
        g.addColorStop(1, `rgb(${base[0] - 8},${base[1] - 6},${base[2] - 4})`);
        c.fillStyle = g; c.fillRect(x, y * rh, len, rh);
        // grain
        c.globalAlpha = 0.18;
        for (let k = 0; k < 14; k++) {
          c.strokeStyle = r() < 0.5 ? '#3d2412' : '#c99a6b'; c.lineWidth = 0.6 + r() * 1.4;
          const yy = y * rh + 4 + r() * (rh - 8);
          c.beginPath(); c.moveTo(x, yy);
          for (let s = 0; s <= 8; s++) c.lineTo(x + (len * s) / 8, yy + Math.sin(s * 1.3 + r() * 2) * 2.2);
          c.stroke();
        }
        c.globalAlpha = 1;
        c.fillStyle = 'rgba(30,18,8,0.55)'; c.fillRect(x, y * rh, 2, rh);
        x += len;
      }
      c.fillStyle = 'rgba(30,18,8,0.5)'; c.fillRect(0, y * rh, w, 2);
    }
  }, { size: 1024, repeat: [3, 3] });
}
function wallTex() {
  // one wall bay: plaster above, painted wood wainscot below, chair rail. v = 0 at the floor, 1 at the ceiling.
  return canvasTexture('hub-wall', (c, w, h) => {
    const r = rng(7);
    c.fillStyle = '#d9cdb8'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '120,100,80' : '255,250,240'},${0.03 + r() * 0.04})`; c.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); }
    const wain = h * (1 - 0.92 / WALL_H);           // wainscot top in canvas px
    c.fillStyle = '#5b4231'; c.fillRect(0, wain, w, h - wain);
    for (let p = 0; p < 2; p++) {                    // two raised panels per bay
      const px = 20 + p * w / 2, pw = w / 2 - 40, py = wain + 34, ph = h - wain - 90;
      c.fillStyle = '#654a37'; c.fillRect(px, py, pw, ph);
      c.fillStyle = 'rgba(255,230,200,0.12)'; c.fillRect(px, py, pw, 4); c.fillRect(px, py, 4, ph);
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(px, py + ph - 4, pw, 4); c.fillRect(px + pw - 4, py, 4, ph);
    }
    c.fillStyle = '#7a5a42'; c.fillRect(0, wain - 14, w, 16);       // chair rail
    c.fillStyle = 'rgba(255,235,210,0.25)'; c.fillRect(0, wain - 14, w, 3);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, wain + 2, w, 3);
    c.fillStyle = '#3b2a1f'; c.fillRect(0, h - 40, w, 40);             // baseboard
    // soft darkening toward the ceiling (light falls off)
    const g = c.createLinearGradient(0, 0, 0, wain);
    g.addColorStop(0, 'rgba(60,45,30,0.22)'); g.addColorStop(0.5, 'rgba(60,45,30,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, wain);
  }, { size: 512, repeat: [1, 1] });
}
function washTex() {
  return canvasTexture('hub-wash', (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.08, 4, w / 2, h * 0.3, h * 0.72);
    g.addColorStop(0, 'rgba(255,214,160,0.75)'); g.addColorStop(0.35, 'rgba(255,200,140,0.32)'); g.addColorStop(1, 'rgba(255,190,130,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, { size: 256, wrap: false });
}
function ceilingTex() {
  return canvasTexture('hub-ceiling', (c, w, h) => {
    c.fillStyle = '#e8e1d4'; c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h / 2, w * 0.05, w / 2, h / 2, w * 0.5);
    g.addColorStop(0, '#fff6e6'); g.addColorStop(0.25, '#efe6d6'); g.addColorStop(1, '#b8ad9c');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, { size: 512, wrap: false });
}
function rugTex() {
  return canvasTexture('hub-rug', (c, w, h) => {
    const r = rng(3);
    c.fillStyle = '#6e3a2e'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#c9a66b'; c.lineWidth = 10; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 30, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#2f3b48'; c.lineWidth = 26; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 62, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#7d4535'; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 80, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#c9a66b'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, h / 2, w * 0.16, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,220,180'},${0.05 + r() * 0.05})`; c.fillRect(r() * w, r() * h, 2, 2); }
  }, { size: 512, wrap: false });
}

/** Poster fallback for a portrait: life accent, role, person name. Drawn into the top 512x672 of a 512x1024 canvas. */
function posterTexture(life) {
  return canvasTexture('hub-poster-' + life.id, (c, w) => {
    const H = 672, acc = life.accent;
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, shade(acc, 1.55)); g.addColorStop(0.62, shade(acc, 0.92)); g.addColorStop(1, shade(acc, 0.55));
    c.fillStyle = g; c.fillRect(0, 0, w, H);
    // soft landscape of shapes: a sun disc and two hills, quiet and abstract
    c.fillStyle = 'rgba(255,245,225,0.55)'; c.beginPath(); c.arc(w * 0.68, H * 0.3, 58, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(20,24,30,0.16)'; c.beginPath(); c.moveTo(0, H * 0.62); c.quadraticCurveTo(w * 0.35, H * 0.45, w * 0.7, H * 0.6); c.lineTo(w, H * 0.56); c.lineTo(w, H); c.lineTo(0, H); c.fill();
    c.fillStyle = 'rgba(20,24,30,0.22)'; c.beginPath(); c.moveTo(0, H * 0.74); c.quadraticCurveTo(w * 0.5, H * 0.62, w, H * 0.72); c.lineTo(w, H); c.lineTo(0, H); c.fill();
    // a simple silhouette bust
    c.fillStyle = 'rgba(25,28,34,0.55)';
    c.beginPath(); c.arc(w / 2, H * 0.47, 62, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(w / 2 - 128, H * 0.78); c.quadraticCurveTo(w / 2 - 120, H * 0.57, w / 2, H * 0.56); c.quadraticCurveTo(w / 2 + 120, H * 0.57, w / 2 + 128, H * 0.78); c.fill();
    // name band
    c.fillStyle = 'rgba(248,245,238,0.94)'; c.fillRect(0, H - 168, w, 168);
    c.fillStyle = UI.ink; c.textAlign = 'center';
    c.font = font(44, 700); c.fillText(life.name, w / 2, H - 104);
    c.fillStyle = UI.inkSoft;
    let fs = 32; c.font = font(fs, 500);
    while (fs > 22 && c.measureText(life.role).width > w - 40) { fs -= 1; c.font = font(fs, 500); }
    const role = wrapText(c, life.role, w - 40)[0]; c.fillText(role, w / 2, H - 56);
    c.fillStyle = acc; c.fillRect(w / 2 - 40, H - 30, 80, 6);
  }, { w: 512, h: 1024, wrap: false });
}

/** All ten nameplates in one atlas (one draw call). Plate k occupies a 512 x 192 cell. */
function plateAtlas() {
  return canvasTexture('hub-plates', (c, w, h) => {
    LIVES.forEach((life, k) => {
      const x = (k % 2) * 512, y = Math.floor(k / 2) * 192;
      const g = c.createLinearGradient(0, y, 0, y + 192);
      g.addColorStop(0, '#d8c28e'); g.addColorStop(0.5, '#c4a96d'); g.addColorStop(1, '#a88c52');
      c.fillStyle = g; c.fillRect(x, y, 512, 192);
      c.strokeStyle = 'rgba(70,50,20,0.6)'; c.lineWidth = 6; c.strokeRect(x + 8, y + 8, 496, 176);
      c.fillStyle = '#2a2116'; c.textAlign = 'center';
      c.font = font(62, 700); c.fillText(life.person.replace(/^(Dr\.|Captain|Commander) /, ''), x + 256, y + 94);
      c.font = font(46, 600); c.fillStyle = '#3d3020'; c.fillText(life.name, x + 256, y + 158);
    });
  }, { w: 1024, h: 1024, wrap: false });
}

// ---- hub -------------------------------------------------------------------
export class Hub {
  constructor(app) {
    this.app = app;
    this.def = null;
    this.portraits = [];
    this.dock = null;
    this.unavailable = null;
    this.loadImages = !app.headless;
  }

  build() {
    if (this.def) return this.def;
    const THREEg = THREE;
    const root = new THREEg.Group(); root.name = 'hall-of-lives';
    const lam = (o) => new THREEg.MeshLambertMaterial(o);

    // floor + rug
    const floor = new THREEg.Mesh(new THREEg.CircleGeometry(R_WALL + 0.05, 48), lam({ map: woodFloorTex() }));
    floor.rotation.x = -Math.PI / 2; root.add(floor);
    const rug = new THREEg.Mesh(new THREEg.CircleGeometry(1.25, 48), lam({ map: rugTex() }));
    rug.rotation.x = -Math.PI / 2; rug.position.y = 0.006; root.add(rug);

    // walls: one cylinder, the texture repeated once per portrait spacing so each bay has its own panels
    const bays = Math.round((Math.PI * 2) / (ARC / (LIVES.length - 1)));
    const wt = wallTex().clone(); wt.needsUpdate = true; wt.repeat.set(bays, 1); wt.wrapS = THREEg.RepeatWrapping;
    const wallGeo = new THREEg.CylinderGeometry(R_WALL, R_WALL, WALL_H, bays * 8, 1, true);
    const wall = new THREEg.Mesh(wallGeo, lam({ map: wt, side: THREEg.BackSide }));
    wall.position.y = WALL_H / 2;
    // rotate so a bay center sits behind each portrait (portrait 0 is at +ARC/2)
    wall.rotation.y = portraitAngle(0) - Math.PI / 2 + Math.PI / bays;
    root.add(wall);
    // crown molding + baseboard lip
    const trimMat = lam({ color: 0xeee6d8 });
    const crown = new THREEg.Mesh(new THREEg.CylinderGeometry(R_WALL - 0.05, R_WALL - 0.12, 0.16, 96, 1, true), trimMat);
    crown.material.side = THREEg.DoubleSide; crown.position.y = WALL_H - 0.08; root.add(crown);
    // ceiling with a soft glowing center (faked skylight)
    const ceil = new THREEg.Mesh(new THREEg.CircleGeometry(R_WALL, 48), new THREEg.MeshBasicMaterial({ map: ceilingTex() }));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = WALL_H; root.add(ceil);

    // portraits, frames, lights, plates
    const frameMat = lam({ color: 0x3a2a1c });
    const innerMat = new THREEg.MeshPhongMaterial({ color: 0xb8954f, shininess: 40, specular: 0x554422 });
    const matMat = lam({ color: 0xf2ece0 });
    const lightMat = new THREEg.MeshPhongMaterial({ color: 0x2b2b2b, shininess: 60 });
    const plates = plateAtlas();
    const plateMat = new THREEg.MeshPhongMaterial({ map: plates, shininess: 30, specular: 0x333322 });
    const washMat = new THREEg.MeshBasicMaterial({ map: washTex(), transparent: true, depthWrite: false, blending: THREEg.AdditiveBlending, toneMapped: false, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const scenery = new THREEg.Group();
    this.portraits = [];
    LIVES.forEach((life, i) => {
      const a = portraitAngle(i);
      const g = new THREEg.Group();
      g.position.set(-Math.sin(a) * R_PORTRAIT, 0, -Math.cos(a) * R_PORTRAIT);
      g.rotation.y = a;              // faces the center
      // wall wash (light pool on the wall above and around the frame)
      const wash = new THREEg.Mesh(new THREEg.PlaneGeometry(1.9, 2.5), washMat);
      wash.position.set(0, P_CENTER_Y + 0.18, -(R_WALL - R_PORTRAIT) + 0.012); wash.renderOrder = 1;
      // frame: four bevelled bars + mat board
      const fw = PW + 0.2, fh = PH + 0.2, t = 0.085, d = 0.06;
      const bar = (w, h, x, y) => { const m = new THREEg.Mesh(new THREEg.BoxGeometry(w, h, d), frameMat); m.position.set(x, y, -0.04); return m; };
      const frame = new THREEg.Group();
      frame.add(bar(fw + t, t, 0, P_CENTER_Y + fh / 2), bar(fw + t, t, 0, P_CENTER_Y - fh / 2), bar(t, fh, -fw / 2, P_CENTER_Y), bar(t, fh, fw / 2, P_CENTER_Y));
      const lip = (w, h, x, y) => { const m = new THREEg.Mesh(new THREEg.BoxGeometry(w, h, 0.012), innerMat); m.position.set(x, y, -0.006); return m; };
      frame.add(lip(fw - t + 0.01, 0.02, 0, P_CENTER_Y + fh / 2 - t / 2 - 0.005), lip(fw - t + 0.01, 0.02, 0, P_CENTER_Y - fh / 2 + t / 2 + 0.005),
        lip(0.02, fh - t, -fw / 2 + t / 2 + 0.005, P_CENTER_Y), lip(0.02, fh - t, fw / 2 - t / 2 - 0.005, P_CENTER_Y));
      const mat = new THREEg.Mesh(new THREEg.PlaneGeometry(fw - t, fh - t), matMat); mat.position.set(0, P_CENTER_Y, -0.068);
      frame.add(mat);
      // picture light: a slim brass bar above the frame
      const lamp = new THREEg.Mesh(new THREEg.CylinderGeometry(0.022, 0.022, 0.62, 12), lightMat);
      lamp.rotation.z = Math.PI / 2; lamp.position.set(0, P_CENTER_Y + fh / 2 + 0.16, 0.06);
      const arm = new THREEg.Mesh(new THREEg.BoxGeometry(0.03, 0.03, 0.16), lightMat); arm.position.set(0, P_CENTER_Y + fh / 2 + 0.16, -0.03);
      const glow = new THREEg.Mesh(new THREEg.PlaneGeometry(0.58, 0.03), new THREEg.MeshBasicMaterial({ color: 0xfff1d6 }));
      glow.rotation.x = Math.PI / 2; glow.position.set(0, P_CENTER_Y + fh / 2 + 0.138, 0.06);
      // nameplate
      const pg = new THREEg.PlaneGeometry(0.66, 0.2475);
      const u0 = (i % 2) * 0.5, v1 = 1 - Math.floor(i / 2) * 192 / 1024, v0 = v1 - 192 / 1024;
      const uv = pg.attributes.uv; uv.setXY(0, u0, v1); uv.setXY(1, u0 + 0.5, v1); uv.setXY(2, u0, v0); uv.setXY(3, u0 + 0.5, v0);
      const plate = new THREEg.Mesh(pg, plateMat); plate.position.set(0, PLATE_Y, -0.04); plate.rotation.x = -0.12;
      const plateBack = new THREEg.Mesh(new THREEg.BoxGeometry(0.7, 0.28, 0.03), frameMat); plateBack.position.set(0, PLATE_Y, -0.065); plateBack.rotation.x = -0.12;
      g.add(wash, frame, lamp, arm, glow, plate, plateBack);
      scenery.add(g);
      // the picture itself stays a separate mesh (own texture, swapped when an image loads)
      const pic = new THREEg.Mesh(new THREEg.PlaneGeometry(PW, PH), new THREEg.MeshBasicMaterial({ map: posterTexture(life), toneMapped: true }));
      const puv = pic.geometry.attributes.uv, vb = 1 - 672 / 1024;
      puv.setXY(2, 0, vb); puv.setXY(3, 1, vb);
      pic.position.set(g.position.x, P_CENTER_Y, g.position.z); pic.rotation.y = a;
      pic.translateZ(-0.065 + 0.004);
      pic.userData.dynamic = true; pic.name = 'portrait-' + life.id;
      // pick proxy: the whole framed portrait + plate
      const hit = new THREEg.Object3D(); hit.position.copy(g.position); hit.rotation.y = a;
      this.portraits.push({ life, pic, hit, angle: a });
      root.add(pic, hit);
    });
    root.add(scenery);
    // an entrance archway behind the user (gives the room a back)
    const archMat = lam({ color: 0xeee6d8 });
    const back = new THREEg.Group();
    const post = x => { const m = new THREEg.Mesh(new THREEg.BoxGeometry(0.18, 2.4, 0.3), archMat); m.position.set(x, 1.2, 0); return m; };
    const lintel = new THREEg.Mesh(new THREEg.BoxGeometry(1.66, 0.22, 0.3), archMat); lintel.position.set(0, 2.45, 0);
    const opening = new THREEg.Mesh(new THREEg.PlaneGeometry(1.3, 2.34), new THREEg.MeshBasicMaterial({ color: 0x3a2f26 }));
    opening.position.set(0, 1.17, 0.12);
    back.add(post(-0.74), post(0.74), lintel, opening);
    back.position.set(0, 0, R_WALL - 0.14); back.rotation.y = Math.PI;
    root.add(back);
    // benches either side of the doorway (warm wood, simple)
    const benchMat = lam({ color: 0x6d4a31 });
    for (const s of [-1, 1]) {
      const bench = new THREEg.Group();
      const seat = new THREEg.Mesh(new THREEg.BoxGeometry(1.2, 0.07, 0.42), benchMat); seat.position.y = 0.45;
      const l1 = new THREEg.Mesh(new THREEg.BoxGeometry(0.06, 0.42, 0.38), benchMat); l1.position.set(-0.52, 0.21, 0);
      const l2 = l1.clone(); l2.position.x = 0.52;
      bench.add(seat, l1, l2);
      const a = Math.PI + s * 0.62;
      bench.position.set(-Math.sin(a) * (R_WALL - 0.45), 0, -Math.cos(a) * (R_WALL - 0.45)); bench.rotation.y = a;
      root.add(bench);
    }
    const merged = mergeByMaterial(root);
    this.def = {
      group: merged,
      stations: { center: { pos: [0, 0, 0], yaw: 0 } },
      background: 0x2b2420,
      light: { sun: [0, 6, 0.5], sunColor: 0xffe3c0, sunIntensity: 1.25, sky: 0xfff0dc, ground: 0x6b4a33, hemiIntensity: 1.35 },
      ambience: null
    };
    // portrait objects were moved into the merged group as-is (dynamic)
    if (this.loadImages) this._loadImages();
    return this.def;
  }

  _loadImages() {
    for (const p of this.portraits) {
      const url = new URL(`../../img/lives/${p.life.id}.jpg`, import.meta.url).href;
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
        const uv = p.pic.geometry.attributes.uv; uv.setXY(2, 0, 0); uv.setXY(3, 1, 0); uv.needsUpdate = true;
        p.pic.material.map = tex; p.pic.material.needsUpdate = true;
      };
      img.onerror = () => { /* keep the drawn poster */ };
      img.src = url;
    }
  }

  async enter() {
    const app = this.app, def = this.build();
    app.ui.setAccent(UI.accent);
    app.interact.scope = 'hub';
    app.interact.clear('hub');
    await app.moveTo('hub', def, def.stations.center, null);
    this.active = true;
    for (const p of this.portraits) {
      p.handle = app.interact.add(p.hit, { label: '', box: new THREE.Box3(new THREE.Vector3(-PW / 2 - 0.15, PLATE_Y - 0.18, -0.12), new THREE.Vector3(PW / 2 + 0.15, P_CENTER_Y + PH / 2 + 0.12, 0.15)), highlight: false,
        onSelect: () => this.openCard(p.life), onHover: on => { p.pic.material.color.setScalar(on ? 1.12 : 1); } });
    }
    app.interact.scope = 'global';
    this._dock();
    if (this.unavailable) { const m = this.unavailable; this.unavailable = null; await this.notReady(m); }
    if (!app.save.data.tutorialDone && !app.headless && !app.auto) await this.tutorial();
  }

  leave() {
    if (!this.active) return;
    this.active = false;
    this.app.interact.clear('hub');
    if (this.dock) { this.app.ui.close(this.dock); this.dock = null; }
  }

  _dock() {
    const ui = this.app.ui;
    if (this.dock) ui.close(this.dock);
    const items = [
      { id: 'passport', label: 'Passport', onSelect: () => this.passport() },
      { id: 'howto', label: 'How to play', onSelect: () => ui.howTo() },
      { id: 'settings', label: 'Settings', onSelect: () => ui.settings() }
    ];
    this.dock = ui.worldPanel({ width: 1.1, order: 10, blocks: [
      { t: 'text', text: 'Choose a life. Point at a portrait and select it.', size: 38, weight: 600, align: 'center', gap: 16 },
      { t: 'buttons', items, cols: 3, rowH: 100 }] }, this.def.group);
    // 1.5 m ahead, top edge 0.5 m below eye height, tilted up toward the eyes
    const m = this.dock.mesh, top = 1.6 - 0.52;
    m.position.set(0, top - this.dock.heightM / 2, -1.5);
    m.rotation.set(-Math.atan2(1.6 - (top - this.dock.heightM / 2), 1.5) * 0.85, 0, 0);
    this.dock.onLayout = () => { m.position.y = top - this.dock.heightM / 2; };
  }

  /** The life card: who they are, what you will do, minutes, your stamps / best. */
  async openCard(life) {
    const app = this.app, ui = app.ui;
    if (ui.top || app.busy) return;
    const stamp = app.save.stampOf(life.id);
    const done = stamp && stamp.runs > 0;
    ui.setAccent(life.accent);
    const r = await ui.card({
      tag: life.name.toUpperCase(), title: `${life.person}, ${life.age}`, width: 1.2,
      lines: [], footer: true,
      blocks: [
        { t: 'text', text: life.role, soft: true, size: 38, gap: 12 },
        { t: 'text', text: life.tagline, gap: 14 },
        { t: 'text', text: 'You will: ' + life.what, size: 38, gap: 14 },
        done ? { t: 'stars', value: stamp.stars, size: 26, align: 'left', gap: 4 } : null,
        { t: 'text', text: `About ${life.minutes} minutes.` + (done ? `  Lived ${stamp.runs} time${stamp.runs > 1 ? 's' : ''}, best ${Math.round(stamp.best * 100)}%.` : '  Not lived yet.'), size: UI.small, soft: true, gap: 18 }
      ].filter(Boolean),
      buttons: [{ id: 'back', label: 'Back' }, { id: 'go', label: 'Live this life', primary: true }]
    });
    ui.setAccent(UI.accent);
    if (r === 'go') app.play(life.id);
  }

  notReady(life) {
    return this.app.ui.card({ tag: life.name.toUpperCase(), title: 'This life is still being built', lines: [`${life.person}'s days are not quite ready yet. Please try another life for now.`], buttons: [{ id: 'ok', label: 'OK', primary: true }] });
  }

  /** Passport: stamps per life and Life Match so far. */
  async passport() {
    const app = this.app, ui = app.ui, save = app.save;
    const rows = LIVES.map(l => ({ label: l.name, stars: (save.stampOf(l.id) || {}).stars || 0 }));
    const lived = LIVES.filter(l => save.stampOf(l.id)).length;
    const r1 = await ui.modal({ type: 'card', primary: 'next', secondary: 'close', blocks: [
      { t: 'tag', text: 'PASSPORT', gap: 10 },
      { t: 'title', text: `${lived} of ${LIVES.length} lives lived`, gap: 14 },
      { t: 'starRows', rows, gap: 16 },
      { t: 'footer', items: [{ id: 'close', label: 'Close' }, { id: 'next', label: 'Life Match', primary: true }] }] });
    if (r1 !== 'next') return;
    const match = lifeMatch(save.data.traits).slice(0, 3);
    const t = save.data.traits, tmax = Math.max(1e-6, ...Object.values(t));
    const blocks = [{ t: 'tag', text: 'LIFE MATCH', gap: 10 }];
    if (!match.length) blocks.push({ t: 'title', text: 'Live a life to find your match', gap: 10 }, { t: 'text', text: 'Every task and choice shows what you enjoy: working with your hands, with people, deep focus, or staying calm under pressure.', gap: 16 });
    else {
      blocks.push({ t: 'title', text: 'Lives that fit you so far', gap: 10 });
      blocks.push({ t: 'bars', rows: match.map(m => ({ label: m.life.name, value: m.score, color: m.life.accent, note: Math.round(m.score * 100) + '%' })), labelW: 280, gap: 18 });
      blocks.push({ t: 'text', text: 'What you showed', weight: 700, size: 38, gap: 6 });
      blocks.push({ t: 'bars', rows: Object.keys(TRAIT_LABEL).map(k => ({ label: TRAIT_LABEL[k], value: t[k] / tmax, color: '#6b7f92' })), labelW: 380, gap: 16 });
    }
    blocks.push({ t: 'footer', items: [{ id: 'close', label: 'Close', primary: true }] });
    await ui.modal({ type: 'card', primary: 'close', secondary: 'close', blocks });
  }

  /** First-time tutorial (about 20 seconds): point, select, primary. */
  async tutorial() {
    const app = this.app, ui = app.ui, d = app.input.describe();
    const r0 = await ui.card({ tag: 'WELCOME', title: 'Welcome to the Hall of Lives', lines: ['Three small actions do everything here. Let us try them.'], footer: true, buttons: [{ id: 'skip', label: 'Skip' }, { id: 'go', label: 'Show me', primary: true }] });
    if (r0 !== 'go') { app.save.setTutorialDone(); return; }
    // 1 + 2: point at the glowing ball and select it
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), new THREE.MeshLambertMaterial({ color: 0xf2c46d, emissive: 0x6a4a14 }));
    ball.position.set(0.35, 1.2, -1.4); this.def.group.add(ball);
    await new Promise(resolve => {
      const h = app.interact.add(ball, { label: 'Select me', radius: 0.14, hint: true, onSelect: () => { h.remove(); resolve(); } });
      ui.prompt(`Point: ${d.point}  Select: ${d.select}`);
    });
    this.def.group.remove(ball); ball.geometry.dispose(); ball.material.dispose();
    ui.prompt(null); app.audio.success();
    // 3: primary
    await ui.card({ tag: 'NICE', title: 'Now: Do it / Next', lines: [`${d.primary} Or select the button below.`, `To pause or open the menu: ${d.secondary}.`], buttons: [{ id: 'ok', label: 'Next', primary: true }] });
    app.save.setTutorialDone();
    ui.toast('You are ready. Pick a portrait to live that life.', 4);
  }
}
