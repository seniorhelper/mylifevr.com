// A calm, clearly stylized side-view X-ray of a beagle on a light box: soft gray bones on blue-black film,
// with one rolled-up sock in the stomach (the find target) and normal anatomy as decoys.
// Regions are returned in film UV (0..1, origin top-left) so the life can put pick volumes over them.
import { canvasTexture } from '../../kit/util.js';
import { rng } from '../../kit/util.js';

const W = 1024, H = 512;
/** Film-space regions (u, v = center, w, h = size), all as fractions of the film. */
export const XRAY_REGIONS = {
  sock: { u: 0.505, v: 0.56, w: 0.11, h: 0.17 },
  heart: { u: 0.33, v: 0.6, w: 0.11, h: 0.2 },
  spine: { u: 0.5, v: 0.3, w: 0.42, h: 0.07 },
  gas: { u: 0.665, v: 0.6, w: 0.09, h: 0.12 },
  bladder: { u: 0.78, v: 0.68, w: 0.08, h: 0.12 },
};

export function xrayTexture() {
  return canvasTexture('vet-xray-beagle', (c, w, h) => {
    const r = rng(17);
    // film base: deep blue-black, soft vignette
    const bg = c.createRadialGradient(w * 0.5, h * 0.52, h * 0.1, w * 0.5, h * 0.52, w * 0.62);
    bg.addColorStop(0, '#1d2632'); bg.addColorStop(1, '#0b1016');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    // body outline: a soft gray silhouette of the dog (lying on its side, head left)
    c.save();
    c.fillStyle = 'rgba(120,138,152,0.32)';
    c.beginPath();
    c.moveTo(70, 190); c.bezierCurveTo(100, 120, 190, 110, 235, 150);          // head and neck
    c.bezierCurveTo(300, 120, 520, 105, 760, 130);                              // back line
    c.bezierCurveTo(850, 140, 905, 175, 915, 230);                              // rump
    c.bezierCurveTo(955, 215, 990, 205, 1010, 200);                             // tail
    c.lineTo(1012, 214); c.bezierCurveTo(980, 222, 950, 236, 915, 262);
    c.bezierCurveTo(905, 330, 880, 360, 830, 370);                              // hind leg top
    c.bezierCurveTo(720, 395, 520, 400, 380, 392);                              // belly
    c.bezierCurveTo(300, 388, 255, 360, 235, 320);                              // chest
    c.bezierCurveTo(200, 270, 140, 260, 95, 250); c.bezierCurveTo(60, 238, 50, 215, 70, 190);
    c.fill();
    // legs (soft)
    c.fillStyle = 'rgba(120,138,152,0.26)';
    for (const [x, y, ang] of [[285, 360, 0.15], [320, 370, -0.05], [800, 360, 0.25], [850, 350, -0.1]]) { c.save(); c.translate(x, y); c.rotate(ang); c.fillRect(-16, 0, 32, 140); c.restore(); }
    c.restore();
    // organs (faint)
    const blob = (x, y, rx, ry, col, rot = 0) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill(); c.restore(); };
    blob(340, 305, 58, 50, 'rgba(190,205,215,0.30)', -0.3);           // heart
    blob(300, 260, 95, 60, 'rgba(10,16,24,0.35)', 0);                  // lung fields (darker)
    blob(430, 300, 60, 55, 'rgba(170,186,198,0.24)', 0.3);             // liver
    blob(800, 345, 38, 30, 'rgba(165,180,195,0.26)', 0);               // bladder
    for (let i = 0; i < 9; i++) blob(590 + (i % 3) * 52 + r() * 10, 320 + Math.floor(i / 3) * 26 + r() * 6, 26, 14, 'rgba(160,176,190,0.18)', r() * 1.5); // bowel loops
    blob(680, 305, 26, 18, 'rgba(6,10,16,0.55)', 0.2);                 // a normal gas bubble
    blob(690, 340, 18, 12, 'rgba(6,10,16,0.45)', -0.3);
    // skull and jaw
    c.fillStyle = 'rgba(205,215,222,0.7)';
    c.beginPath(); c.ellipse(165, 175, 60, 38, -0.15, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(205,215,222,0.55)';
    c.beginPath(); c.moveTo(115, 190); c.lineTo(65, 205); c.lineTo(70, 220); c.lineTo(150, 214); c.closePath(); c.fill();
    c.fillStyle = 'rgba(16,22,30,0.8)'; c.beginPath(); c.arc(170, 168, 13, 0, Math.PI * 2); c.fill();      // eye socket
    // spine: vertebrae along the back
    for (let i = 0; i < 26; i++) {
      const x = 235 + i * 25, y = 160 + Math.sin(i / 25 * Math.PI) * -18 + i * 0.9;
      c.fillStyle = 'rgba(214,222,228,0.82)'; c.fillRect(x, y, 19, 15);
      c.fillStyle = 'rgba(214,222,228,0.5)'; c.fillRect(x + 6, y - 12, 7, 12);
    }
    for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(214,222,228,0.7)'; c.fillRect(905 + i * 16, 205 - i * 2, 12, 9); }   // tail bones
    // ribs: soft curved strokes over the chest
    c.strokeStyle = 'rgba(214,222,228,0.55)'; c.lineWidth = 6; c.lineCap = 'round';
    for (let i = 0; i < 11; i++) { const x = 260 + i * 19; c.beginPath(); c.moveTo(x, 178); c.quadraticCurveTo(x + 34, 270, x + 14, 360 - Math.abs(i - 5) * 4); c.stroke(); }
    // shoulder blade, pelvis and leg bones
    c.fillStyle = 'rgba(214,222,228,0.6)';
    c.beginPath(); c.ellipse(262, 225, 22, 58, 0.25, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(860, 235, 55, 24, -0.35, 0, Math.PI * 2); c.fill();
    c.lineWidth = 11; c.strokeStyle = 'rgba(220,228,233,0.78)';
    for (const [x0, y0, x1, y1] of [[262, 280, 290, 385], [290, 385, 280, 480], [300, 285, 322, 395], [322, 395, 318, 490], [840, 255, 800, 360], [800, 360, 815, 480], [870, 250, 852, 360], [852, 360, 860, 480]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    // stomach outline, then the sock inside it: a rolled shape with a faint knit pattern, clearly not anatomy
    c.strokeStyle = 'rgba(190,205,215,0.35)'; c.lineWidth = 3; c.beginPath(); c.ellipse(512, 288, 62, 52, 0.2, 0, Math.PI * 2); c.stroke();
    c.save(); c.translate(517, 287); c.rotate(-0.5);
    c.fillStyle = 'rgba(232,238,242,0.9)'; c.beginPath(); c.ellipse(0, 0, 44, 26, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(232,238,242,0.9)'; c.beginPath(); c.ellipse(38, 16, 20, 15, 0.6, 0, Math.PI * 2); c.fill();   // heel
    c.strokeStyle = 'rgba(40,52,64,0.55)'; c.lineWidth = 3;
    for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(i * 9, -24); c.quadraticCurveTo(i * 9 + 5, 0, i * 9, 24); c.stroke(); }
    c.strokeStyle = 'rgba(40,52,64,0.4)'; c.beginPath(); c.moveTo(-44, -6); c.lineTo(44, -6); c.moveTo(-44, 8); c.lineTo(44, 8); c.stroke();
    c.restore();
    // film edge: marker letter, clinic tag and a soft grain
    c.fillStyle = 'rgba(230,236,240,0.85)'; c.font = '700 30px system-ui, sans-serif'; c.fillText('L', 30, 470);
    c.font = '600 20px system-ui, sans-serif'; c.fillText('ROCKET  BEAGLE  10Y', 760, 470);
    for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.035})`; c.fillRect(r() * w, r() * h, 1.5, 1.5); }
  }, { w: W, h: H, wrap: false });
}
