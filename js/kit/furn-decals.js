// Atlas cells for the furniture/props kit: every label, dial, screen and painting is drawn here by code.
import { rng } from './util.js';
import { decalAtlas as D, artAtlas as A, rrPath } from './fmats.js';

const F = (px, bold = true) => `${bold ? 'bold ' : ''}${px}px sans-serif`;
function text(c, s, x, y, px, col = '#222', align = 'center', bold = true) {
  c.font = F(px, bold); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
}
function speck(c, w, h, R, n, a = 0.06) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * a})`; c.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); } }

// ---------------- 256 x 256 ----------------
D.reg('clock', 256, 256, (c, w, h) => {
  c.fillStyle = '#f3f0e8'; c.fillRect(0, 0, w, h);
  const g = c.createRadialGradient(128, 128, 30, 128, 128, 140); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(120,110,90,0.18)');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * 6.283, big = i % 5 === 0, r0 = big ? 100 : 108, r1 = 116;
    c.strokeStyle = '#2a2a2a'; c.lineWidth = big ? 4 : 1.5; c.beginPath();
    c.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); c.lineTo(128 + Math.sin(a) * r1, 128 - Math.cos(a) * r1); c.stroke();
  }
  for (let i = 1; i <= 12; i++) { const a = i / 12 * 6.283; text(c, String(i), 128 + Math.sin(a) * 82, 129 - Math.cos(a) * 82, 24, '#262626'); }
});
D.reg('dart', 256, 256, (c, w, h) => {
  c.fillStyle = '#1b1b1c'; c.fillRect(0, 0, w, h);
  const nums = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
  const seg = (r0, r1, i, col) => { const a0 = (i - 0.5) / 20 * 6.283 - 1.5708, a1 = (i + 0.5) / 20 * 6.283 - 1.5708; c.fillStyle = col; c.beginPath(); c.arc(128, 128, r1, a0, a1); c.arc(128, 128, r0, a1, a0, true); c.closePath(); c.fill(); };
  for (let i = 0; i < 20; i++) {
    const odd = i % 2;
    seg(10, 96, i, odd ? '#d9cfae' : '#232323');
    seg(55, 61, i, odd ? '#3d7a4c' : '#a2362e'); seg(90, 96, i, odd ? '#3d7a4c' : '#a2362e');
    const a = i / 20 * 6.283; text(c, String(nums[i]), 128 + Math.sin(a) * 110, 129 - Math.cos(a) * 110, 17, '#d8d8d2');
  }
  c.fillStyle = '#3d7a4c'; c.beginPath(); c.arc(128, 128, 10, 0, 6.3); c.fill(); c.fillStyle = '#a2362e'; c.beginPath(); c.arc(128, 128, 4.5, 0, 6.3); c.fill();
  c.strokeStyle = 'rgba(190,190,190,0.6)'; c.lineWidth = 0.8;
  for (const r of [10, 55, 61, 90, 96]) { c.beginPath(); c.arc(128, 128, r, 0, 6.3); c.stroke(); }
});
D.reg('xray', 256, 256, (c, w, h) => {
  const R = rng(5);
  c.fillStyle = '#0b1218'; c.fillRect(0, 0, w, h);
  const soft = (x, y, rx, ry, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(200,220,230,${a})`); g.addColorStop(1, 'rgba(200,220,230,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 6.3); c.fill(); c.restore(); };
  soft(128, 130, 95, 110, 0.28);
  for (let i = 0; i < 9; i++) { soft(128, 40 + i * 22, 11, 9, 0.55); }
  c.lineCap = 'round';
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
    c.strokeStyle = 'rgba(205,225,235,0.33)'; c.lineWidth = 5; c.beginPath(); const y = 52 + i * 21;
    c.moveTo(128 + s * 10, y); c.quadraticCurveTo(128 + s * (60 + i * 3), y - 8, 128 + s * (72 + i * 2.5), y + 26); c.stroke();
  }
  speck(c, w, h, R, 500, 0.05);
});
D.reg('stovetop', 256, 256, (c, w, h) => {
  const R = rng(8);
  c.fillStyle = '#121314'; c.fillRect(0, 0, w, h); speck(c, w, h, R, 900, 0.05);
  for (const [x, y, r] of [[70, 70, 42], [186, 70, 30], [70, 186, 30], [186, 186, 42]]) {
    c.strokeStyle = 'rgba(150,150,150,0.55)'; c.lineWidth = 1.6; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.stroke();
    c.strokeStyle = 'rgba(150,150,150,0.25)'; c.beginPath(); c.arc(x, y, r * 0.55, 0, 6.3); c.stroke();
  }
});
// ---------------- 192 tall ----------------
D.reg('pegtools', 512, 192, (c, w, h) => {
  c.fillStyle = '#b89668'; c.fillRect(0, 0, w, h);
  const R = rng(14); speck(c, w, h, R, 2500, 0.07);
  c.fillStyle = 'rgba(40,28,16,0.75)';
  for (let y = 8; y < h; y += 11) for (let x = 8; x < w; x += 11) { c.beginPath(); c.arc(x, y, 1.6, 0, 6.3); c.fill(); }
  c.strokeStyle = 'rgba(30,30,34,0.8)'; c.lineWidth = 2.2; c.lineJoin = 'round';
  // hammer
  c.strokeRect(40, 30, 46, 20); c.strokeRect(58, 50, 10, 110);
  // hand saw
  c.beginPath(); c.moveTo(120, 60); c.lineTo(250, 40); c.lineTo(250, 70); c.lineTo(120, 110); c.closePath(); c.stroke(); c.strokeRect(100, 56, 26, 58);
  // wrench
  c.beginPath(); c.arc(300, 50, 16, 0.6, 5.7); c.stroke(); c.strokeRect(294, 64, 12, 96);
  // pliers
  c.beginPath(); c.moveTo(350, 30); c.lineTo(362, 80); c.lineTo(352, 160); c.moveTo(378, 30); c.lineTo(366, 80); c.lineTo(378, 160); c.stroke();
  // screwdrivers
  for (const x of [410, 440, 470]) { rrPath(c, x - 7, 30, 14, 50, 5); c.stroke(); c.strokeRect(x - 2, 80, 4, 70); }
});
D.reg('patmon', 256, 192, (c, w, h) => {
  c.fillStyle = '#05090c'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(60,90,90,0.35)'; c.lineWidth = 1; for (let y = 48; y < h; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(176, y); c.stroke(); }
  const trace = (y, col, f) => { c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); for (let x = 4; x < 172; x++) { const yy = y + f(x); if (x === 4) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); };
  trace(30, '#5fd17a', x => { const p = x % 42; return p > 18 && p < 21 ? -16 : p >= 21 && p < 24 ? 8 : p > 28 && p < 36 ? -3 * Math.sin((p - 28) / 8 * 3.14) : 0; });
  trace(78, '#58b8d8', x => -7 * Math.max(0, Math.sin(x / 42 * 6.283)) - 3 * Math.max(0, Math.sin(x / 42 * 6.283 + 1)));
  trace(126, '#d9c05a', x => -5 * Math.sin(x / 60 * 6.283));
  text(c, '72', 216, 30, 40, '#5fd17a'); text(c, '98', 216, 78, 36, '#58b8d8'); text(c, '16', 216, 126, 32, '#d9c05a');
  text(c, '118/76', 206, 166, 24, '#e0e0e0'); text(c, 'HR', 184, 10, 11, '#5fd17a'); text(c, 'SpO2', 190, 56, 11, '#58b8d8'); text(c, 'RESP', 190, 104, 11, '#d9c05a');
});
D.reg('pc', 256, 160, (c, w, h) => {
  c.fillStyle = '#2f4a63'; c.fillRect(0, 0, w, h);
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(120,170,200,0.5)'); g.addColorStop(1, 'rgba(20,40,70,0.4)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#f2f3f4'; c.fillRect(22, 14, 150, 118); c.fillStyle = '#d5dae0'; c.fillRect(22, 14, 150, 12);
  c.fillStyle = '#8b96a3'; for (let i = 0; i < 9; i++) c.fillRect(30, 34 + i * 10, 60 + (i * 37 % 70), 4);
  c.fillStyle = '#fbfbfb'; c.fillRect(150, 50, 92, 84); c.fillStyle = '#c9d3dc'; c.fillRect(150, 50, 92, 10);
  c.fillStyle = '#6f93b5'; c.fillRect(158, 70, 30, 54); c.fillStyle = '#9fb7a0'; c.fillRect(194, 90, 40, 34);
  c.fillStyle = '#1c2630'; c.fillRect(0, 148, w, 12); c.fillStyle = '#7f9bb5'; for (let i = 0; i < 6; i++) c.fillRect(6 + i * 14, 151, 8, 6);
});
// ---------------- 160 tall ----------------
D.reg('laptop', 256, 160, (c, w, h) => {
  c.fillStyle = '#eef0f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#3b4652'; c.fillRect(0, 0, w, 14);
  c.fillStyle = '#dfe4e8'; c.fillRect(0, 14, 58, h); c.fillStyle = '#9aa6b2'; for (let i = 0; i < 8; i++) c.fillRect(8, 26 + i * 14, 40, 5);
  c.fillStyle = '#39424b'; c.fillRect(70, 26, 120, 9); c.fillStyle = '#8b96a3'; for (let i = 0; i < 7; i++) c.fillRect(70, 46 + i * 11, 100 + (i * 53 % 70), 4);
  c.fillStyle = '#7da0bd'; c.fillRect(70, 126, 50, 20); c.fillStyle = '#c8d0d8'; c.fillRect(128, 126, 50, 20);
});
D.reg('tv', 256, 144, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7fa6c9'); g.addColorStop(0.55, '#d9d3bf'); g.addColorStop(0.56, '#5f7f6a'); g.addColorStop(1, '#2d4a3c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#6d7f8f'; c.beginPath(); c.moveTo(0, 82); c.lineTo(50, 44); c.lineTo(90, 70); c.lineTo(140, 30); c.lineTo(200, 66); c.lineTo(256, 48); c.lineTo(256, 84); c.closePath(); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.moveTo(140, 30); c.lineTo(126, 42); c.lineTo(140, 40); c.lineTo(152, 46); c.closePath(); c.fill();
  c.fillStyle = 'rgba(120,160,190,0.7)'; c.fillRect(0, 96, w, 26);
});
D.reg('microwave', 192, 128, (c, w, h) => {
  c.fillStyle = '#c9cccf'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#17191b'; rrPath(c, 8, 10, 132, 108, 6); c.fill();
  c.fillStyle = 'rgba(255,255,255,0.05)'; for (let y = 16; y < 112; y += 3) for (let x = 14; x < 134; x += 3) c.fillRect(x, y, 1, 1);
  c.fillStyle = '#17191b'; c.fillRect(150, 10, 34, 20); text(c, '12:00', 167, 21, 10, '#7fd6a0');
  c.fillStyle = '#6c7074'; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) c.fillRect(151 + i * 12, 38 + j * 14, 9, 10);
  c.fillStyle = '#8a8e92'; c.fillRect(150, 100, 34, 16);
});
// ---------------- 128 tall ----------------
D.reg('spines', 512, 128, (c, w, h) => {
  const R = rng(31);
  const cols = ['#6b2f2a', '#2e4a63', '#3f5a45', '#8a6a3c', '#2b2b30', '#7a4a2c', '#b9ad94', '#5b3a55', '#a38a5a', '#44616b', '#8c3b2e', '#d2c7ad', '#33475a', '#5e5e58', '#946a4a', '#293f33'];
  for (let i = 0; i < 32; i++) {
    const x = i * 16, col = cols[(i * 7 + (R() * 3 | 0)) % cols.length];
    c.fillStyle = col; c.fillRect(x, 0, 16, h);
    const g = c.createLinearGradient(x, 0, x + 16, 0); g.addColorStop(0, 'rgba(0,0,0,0.28)'); g.addColorStop(0.3, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.3)'); c.fillStyle = g; c.fillRect(x, 0, 16, h);
    const light = R() < 0.6 ? 'rgba(235,225,200,0.85)' : 'rgba(30,25,20,0.8)';
    c.fillStyle = light;
    const k = R();
    if (k < 0.4) { c.fillRect(x + 3, 14, 10, 2); c.fillRect(x + 3, 110, 10, 2); c.fillRect(x + 6, 30, 4, 50 + R() * 20); }
    else if (k < 0.75) { c.fillRect(x + 2, 20, 12, 24); c.fillStyle = col; c.fillRect(x + 4, 24, 8, 2); c.fillRect(x + 4, 30, 8, 2); c.fillRect(x + 4, 36, 8, 2); }
    else { c.fillRect(x + 6, 12, 3, 80); c.beginPath(); c.arc(x + 8, 110, 3.5, 0, 6.3); c.fill(); }
  }
  speck(c, w, h, R, 1200, 0.08);
});
D.reg('exit', 256, 128, (c, w, h) => { c.fillStyle = '#f4f6f2'; c.fillRect(0, 0, w, h); text(c, 'EXIT', 128, 68, 96, '#2f8f4e'); });
D.reg('cereal', 128, 128, (c, w, h) => {
  c.fillStyle = '#c98f2e'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9d9a8'; c.fillRect(0, 0, w, 40);
  text(c, 'OAT', 64, 14, 20, '#7a3b1e'); text(c, 'RINGS', 64, 32, 15, '#7a3b1e');
  c.fillStyle = '#f1ece0'; c.beginPath(); c.ellipse(64, 92, 42, 20, 0, 0, 6.3); c.fill(); c.fillStyle = '#e8e2d2'; c.beginPath(); c.ellipse(64, 88, 36, 14, 0, 0, 6.3); c.fill();
  const R = rng(3); c.strokeStyle = '#b77f2c'; c.lineWidth = 3; for (let i = 0; i < 12; i++) { c.beginPath(); c.arc(40 + R() * 48, 82 + R() * 12, 4, 0, 6.3); c.stroke(); }
});
D.reg('firstaid', 128, 128, (c, w, h) => { c.fillStyle = '#f2f3f1'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f8a53'; rrPath(c, 24, 14, 80, 80, 8); c.fill(); c.fillStyle = '#fff'; c.fillRect(54, 26, 20, 56); c.fillRect(36, 44, 56, 20); text(c, 'FIRST AID', 64, 112, 17, '#2a2a2a'); });
D.reg('keyboard', 256, 96, (c, w, h) => {
  c.fillStyle = '#1e1f21'; c.fillRect(0, 0, w, h);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 15; i++) {
    if (j === 4 && i > 3 && i < 10) continue;
    c.fillStyle = '#34363a'; rrPath(c, 5 + i * 16.5 + (j % 2) * 3, 6 + j * 17.5, 13.5, 14, 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(9 + i * 16.5 + (j % 2) * 3, 10 + j * 17.5, 3, 3);
  }
  c.fillStyle = '#34363a'; rrPath(c, 5 + 4 * 16.5, 76, 6 * 16.5 - 3, 14, 2); c.fill();
});
D.reg('cards', 128, 128, (c, w, h) => {
  const card = (x, y, draw) => { c.fillStyle = '#f6f4ee'; rrPath(c, x + 2, y + 2, 60, 60, 5); c.fill(); c.save(); c.translate(x, y); draw(); c.restore(); };
  card(0, 0, () => { c.fillStyle = '#2f4d7a'; rrPath(c, 6, 6, 52, 52, 4); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 1; for (let i = -6; i < 12; i++) { c.beginPath(); c.moveTo(6 + i * 8, 6); c.lineTo(6 + i * 8 + 52, 58); c.moveTo(6 + i * 8 + 52, 6); c.lineTo(6 + i * 8, 58); c.stroke(); } c.clearRect(0, 0, 0, 0); });
  card(64, 0, () => { text(c, 'A', 16, 18, 20, '#1c1c1c'); c.fillStyle = '#1c1c1c'; c.beginPath(); c.moveTo(34, 24); c.lineTo(46, 40); c.lineTo(34, 52); c.lineTo(22, 40); c.closePath(); c.fill(); });
  card(0, 64, () => { text(c, 'K', 16, 18, 20, '#a3302a'); c.fillStyle = '#a3302a'; c.beginPath(); c.arc(28, 38, 7, 0, 6.3); c.arc(40, 38, 7, 0, 6.3); c.fill(); c.beginPath(); c.moveTo(21, 41); c.lineTo(47, 41); c.lineTo(34, 54); c.closePath(); c.fill(); });
  card(64, 64, () => { text(c, '7', 16, 18, 20, '#a3302a'); c.fillStyle = '#a3302a'; c.beginPath(); c.moveTo(34, 26); c.lineTo(44, 40); c.lineTo(34, 54); c.lineTo(24, 40); c.closePath(); c.fill(); });
});
D.reg('pizza', 128, 128, (c, w, h) => {
  c.fillStyle = '#c9b089'; c.fillRect(0, 0, w, h); const R = rng(9); speck(c, w, h, R, 700, 0.08);
  c.strokeStyle = '#8f3a2a'; c.lineWidth = 3; c.strokeRect(10, 10, 108, 108);
  text(c, 'PIZZA', 64, 36, 24, '#8f3a2a'); c.fillStyle = '#8f3a2a'; c.beginPath(); c.moveTo(64, 104); c.lineTo(40, 58); c.quadraticCurveTo(64, 46, 88, 58); c.closePath(); c.fill();
  c.fillStyle = '#c9b089'; for (const [x, y] of [[58, 66], [70, 72], [62, 84]]) { c.beginPath(); c.arc(x, y, 4, 0, 6.3); c.fill(); }
  text(c, 'hot & fresh', 64, 116, 9, '#6a4a34', 'center', false);
});
D.reg('phone', 64, 128, (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#324a66'); g.addColorStop(1, '#6f8a9c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  text(c, '9:41', 32, 26, 17, '#f2f2f2');
  const cols = ['#d9a441', '#5fa878', '#c96a5a', '#6f8fc0', '#e8e4da', '#8a6fb0', '#5ab0b8', '#d98a5a'];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) { c.fillStyle = cols[j * 4 + i]; rrPath(c, 5 + i * 14.5, 78 + j * 18, 10, 10, 3); c.fill(); }
});
D.reg('tablet', 128, 128, (c, w, h) => {
  c.fillStyle = '#f3f4f5'; c.fillRect(0, 0, w, h); c.fillStyle = '#3f6f8f'; c.fillRect(0, 0, w, 16);
  c.fillStyle = '#8b96a3'; for (let i = 0; i < 8; i++) c.fillRect(10, 28 + i * 12, 70 + (i * 29 % 40), 4);
  c.fillStyle = '#b8cfc0'; c.fillRect(84, 84, 34, 34);
});
D.reg('level', 128, 128, (c, w, h) => { // top half: bubble vial; bottom: tape-measure face
  c.fillStyle = '#c9d86a'; c.fillRect(0, 0, w, 64); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, 6, w, 10);
  c.strokeStyle = '#222'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(48, 0); c.lineTo(48, 64); c.moveTo(80, 0); c.lineTo(80, 64); c.stroke();
  c.fillStyle = 'rgba(245,255,220,0.9)'; c.beginPath(); c.ellipse(64, 32, 13, 20, 0, 0, 6.3); c.fill(); c.strokeStyle = 'rgba(60,80,20,0.5)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = '#e8c53a'; c.fillRect(0, 64, w, 64); c.fillStyle = '#1a1a1a';
  for (let i = 0; i <= 32; i++) c.fillRect(i * 4, 64, i % 8 === 0 ? 2 : 1, i % 8 === 0 ? 26 : i % 4 === 0 ? 18 : 10);
  for (let i = 1; i < 4; i++) text(c, String(i), i * 32 + 9, 106, 22, '#1a1a1a');
});
// ---------------- 64 tall labels ----------------
const label = (name, draw) => D.reg(name, 64, 64, draw);
label('pill', (c, w, h) => { c.fillStyle = '#f5f5f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a7fb0'; c.fillRect(0, 0, w, 12); c.fillStyle = '#555'; for (let i = 0; i < 5; i++) c.fillRect(6, 20 + i * 8, 30 + (i * 17 % 24), 3); text(c, 'Rx', 52, 50, 13, '#333'); });
label('gloves', (c, w, h) => { c.fillStyle = '#5a8fc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#eef3f7'; c.fillRect(0, 40, w, 24); text(c, 'EXAM', 32, 14, 15, '#fff'); text(c, 'GLOVES', 32, 29, 13, '#fff'); text(c, 'M  100 ct', 32, 52, 10, '#345'); });
label('nails', (c, w, h) => { c.fillStyle = '#b9a27a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2f4d6e'; c.fillRect(0, 8, w, 30); text(c, 'NAILS', 32, 23, 17, '#f1eee4'); text(c, '16d  3-1/2 in', 32, 50, 9, '#3a3024'); });
label('suture', (c, w, h) => { c.fillStyle = '#eef1f4'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a4f9a'; c.fillRect(0, 0, w, 16); text(c, 'SUTURE', 32, 9, 11, '#fff'); c.strokeStyle = '#444'; c.lineWidth = 1.5; c.beginPath(); c.arc(32, 44, 12, 3.3, 6.0); c.stroke(); text(c, '3-0', 50, 56, 10, '#333'); });
label('lcd', (c, w, h) => { c.fillStyle = '#b9c7b0'; c.fillRect(0, 0, w, 32); text(c, '120.4', 32, 17, 20, '#1e2a1e'); c.fillStyle = '#0f1a12'; c.fillRect(0, 32, w, 32); text(c, '6:30', 32, 49, 22, '#7fe0a0'); });
label('breaker', (c, w, h) => { c.fillStyle = '#1f2022'; c.fillRect(0, 0, w, h); text(c, '20', 20, 20, 22, '#f0f0f0'); text(c, '15', 48, 48, 22, '#f0f0f0'); c.strokeStyle = '#666'; c.strokeRect(1, 1, 30, 30); c.strokeRect(33, 33, 30, 30); });
label('sharps', (c, w, h) => { c.fillStyle = '#f2f0ea'; c.fillRect(0, 0, w, h); text(c, 'SHARPS', 32, 18, 14, '#8f2f28'); c.fillStyle = '#8f2f28'; c.fillRect(8, 30, 48, 3); text(c, 'do not', 32, 42, 9, '#333', 'center', false); text(c, 'overfill', 32, 53, 9, '#333', 'center', false); });
label('speaker', (c, w, h) => { c.fillStyle = '#1c1d1f'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3c40'; for (let y = 5; y < h; y += 6) for (let x = 5 + (y % 12 ? 3 : 0); x < w; x += 6) { c.beginPath(); c.arc(x, y, 1.5, 0, 6.3); c.fill(); } });
label('extlabel', (c, w, h) => { c.fillStyle = '#f0eee8'; c.fillRect(0, 0, w, h); c.fillStyle = '#333'; c.fillRect(6, 6, 52, 10); for (let i = 0; i < 4; i++) c.fillRect(8, 24 + i * 9, 20 + (i * 13 % 26), 3); c.fillStyle = '#c8a53a'; c.fillRect(40, 40, 16, 16); });
label('outlet', (c, w, h) => { c.fillStyle = '#f1efe9'; c.fillRect(0, 0, w, h); c.fillStyle = '#222'; for (const y of [8, 38]) { c.fillRect(22, y, 3, 10); c.fillRect(38, y, 3, 8); c.beginPath(); c.arc(32, y + 18, 3, 0, 6.3); c.fill(); } });
label('thermo', (c, w, h) => { c.fillStyle = '#c4cfbf'; c.fillRect(0, 0, w, 32); text(c, '98.6', 32, 17, 22, '#1e2a1e'); c.fillStyle = '#ece8dc'; c.fillRect(0, 32, w, 32); c.fillStyle = '#666'; for (let i = 0; i < 3; i++) c.fillRect(6, 38 + i * 8, 52 - i * 12, 3); });
label('camera', (c, w, h) => { c.fillStyle = '#101113'; c.fillRect(0, 0, w, h); for (const [r, col] of [[30, '#2a2c30'], [24, '#0c0d0f'], [18, '#1c2430'], [10, '#080a0e']]) { c.fillStyle = col; c.beginPath(); c.arc(32, 32, r, 0, 6.3); c.fill(); } c.fillStyle = 'rgba(200,220,255,0.5)'; c.beginPath(); c.arc(25, 25, 4, 0, 6.3); c.fill(); });
// ---------------- classroom strips ----------------
D.reg('alphabet', 1024, 48, (c, w, h) => {
  const cols = ['#c9584c', '#d99a3d', '#5a9a68', '#4f86b8', '#8a67ad'];
  for (let i = 0; i < 26; i++) {
    const x = i * w / 26, cw = w / 26;
    c.fillStyle = '#f6f2e6'; c.fillRect(x, 0, cw, h); c.fillStyle = cols[i % 5]; c.fillRect(x, 0, cw, 6); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + cw - 1, 0, 1, h);
    text(c, String.fromCharCode(65 + i) + String.fromCharCode(97 + i), x + cw / 2, 29, 25, '#1f1f1f');
  }
});
D.reg('numbers', 1024, 48, (c, w, h) => {
  c.fillStyle = '#f6f2e6'; c.fillRect(0, 0, w, h); c.fillStyle = '#4f86b8'; c.fillRect(0, 0, w, 5);
  c.fillStyle = '#222'; c.fillRect(0, 14, w, 2);
  for (let i = 0; i <= 20; i++) { const x = 24 + i * (w - 48) / 20; c.fillStyle = '#222'; c.fillRect(x - 1, 8, 2, 14); text(c, String(i), x, 35, 20, i % 5 === 0 ? '#b3402f' : '#1f1f1f'); }
});

// =============== paintings and photo-like prints (art atlas, 3 x 3 cells of 340 px) ===============
const CELL = 340;
function paper(c, w, h, R, n = 2600, a = 0.05) { speck(c, w, h, R, n, a); }
function hills(c, w, y0, amp, col, R, f = 2) {
  const p = R() * 6.28, p2 = R() * 6.28;
  c.fillStyle = col; c.beginPath(); c.moveTo(0, CELL);
  for (let x = 0; x <= w; x += 6) c.lineTo(x, y0 + Math.sin(x / w * 6.28 * f + p) * amp + Math.sin(x / w * 6.28 * f * 2.7 + p2) * amp * 0.35);
  c.lineTo(w, CELL); c.closePath(); c.fill();
}
function strokes(c, w, h, R, n, pal, len = 40, a = 0.16) {
  for (let i = 0; i < n; i++) {
    c.strokeStyle = pal[R() * pal.length | 0]; c.globalAlpha = a * (0.4 + R()); c.lineWidth = 2 + R() * 7; c.lineCap = 'round';
    const x = R() * w, y = R() * h, an = (R() - 0.5) * 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(an) * len * (0.4 + R()), y + Math.sin(an) * len * 0.5); c.stroke();
  }
  c.globalAlpha = 1;
}
A.reg('land1', CELL, CELL, (c, w, h) => { // mountain lake (use the top 340 x 227)
  const R = rng(101), H = 227;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#8fa9bf'); g.addColorStop(0.5, '#d8d2bd'); g.addColorStop(1, '#c9b89a'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  hills(c, w, 86, 26, '#8493a3', R, 1.5); hills(c, w, 108, 18, '#66788a', R, 2.2); hills(c, w, 128, 10, '#4a5f5a', R, 3);
  c.fillStyle = '#7f98a8'; c.fillRect(0, 142, w, 90); hills(c, w, 200, 8, '#3d4f3f', R, 2);
  strokes(c, w, 140, R, 160, ['#ffffff', '#b8c4cf', '#e6dcc0'], 46, 0.12); strokes(c, w, H, R, 200, ['#2f3f38', '#93a8b5', '#d9cfb5', '#5a6f60'], 30, 0.14);
  paper(c, w, h, R);
});
A.reg('land2', CELL, CELL, (c, w, h) => { // evening field
  const R = rng(102), H = 227;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6f86a3'); g.addColorStop(0.45, '#e0b98f'); g.addColorStop(0.62, '#e9cfa0'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(255,240,205,0.85)'; c.beginPath(); c.arc(230, 120, 15, 0, 6.3); c.fill();
  hills(c, w, 136, 6, '#7d7a5a', R, 1.3); hills(c, w, 150, 5, '#9a8f58', R, 2); hills(c, w, 176, 6, '#6f6a3f', R, 1.6);
  c.fillStyle = '#39402f'; for (const [x, s] of [[60, 1], [84, 0.7], [280, 0.9]]) { c.beginPath(); c.ellipse(x, 132 - 14 * s, 16 * s, 20 * s, 0, 0, 6.3); c.fill(); c.fillRect(x - 2, 132 - 6 * s, 4, 12 * s); }
  strokes(c, w, H, R, 260, ['#c9b070', '#5d5a36', '#e6c99a', '#8f9a6a', '#59708f'], 34, 0.14); paper(c, w, h, R);
});
A.reg('land3', CELL, CELL, (c, w, h) => { // coast
  const R = rng(103), H = 227;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#a9c0cf'); g.addColorStop(0.5, '#dfe2da'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = '#5f8796'; c.fillRect(0, 104, w, 130); c.fillStyle = '#7fa3ad'; c.fillRect(0, 104, w, 16);
  c.fillStyle = '#d9c9a5'; c.beginPath(); c.moveTo(0, 227); c.lineTo(0, 170); c.quadraticCurveTo(160, 150, 340, 196); c.lineTo(340, 227); c.closePath(); c.fill();
  c.fillStyle = '#6b6a60'; c.beginPath(); c.moveTo(340, 104); c.lineTo(250, 104); c.quadraticCurveTo(270, 70, 340, 60); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(0, 150 + i * 9); c.quadraticCurveTo(150, 136 + i * 9 + R() * 8, 330, 172 + i * 7); c.stroke(); }
  strokes(c, w, H, R, 220, ['#ffffff', '#4f7786', '#c9bb98', '#93b0bb'], 36, 0.12); paper(c, w, h, R);
});
A.reg('abs1', CELL, CELL, (c, w, h) => {
  const R = rng(104); c.fillStyle = '#e4ddcf'; c.fillRect(0, 0, w, h);
  const pal = ['#35506a', '#b4673f', '#d3b072', '#7d8f7a', '#2c2f33', '#c9c0ae'];
  for (let i = 0; i < 9; i++) { c.fillStyle = pal[i % pal.length]; c.globalAlpha = 0.85; const x = R() * 240, y = R() * 240; c.fillRect(x, y, 50 + R() * 130, 40 + R() * 120); }
  c.globalAlpha = 1; c.fillStyle = '#b4673f'; c.beginPath(); c.arc(230, 110, 44, 0, 6.3); c.fill();
  strokes(c, w, h, R, 300, ['#f3eee2', '#20242a', '#d3b072'], 50, 0.1); paper(c, w, h, R, 3200, 0.07);
});
A.reg('abs2', CELL, CELL, (c, w, h) => {
  const R = rng(105); c.fillStyle = '#2f3b46'; c.fillRect(0, 0, w, h);
  const pal = ['#d9cdb6', '#8fa5a3', '#c58d5a', '#51697a', '#e9e2d2'];
  for (let i = 0; i < 26; i++) { c.strokeStyle = pal[i % pal.length]; c.globalAlpha = 0.5 + R() * 0.4; c.lineWidth = 6 + R() * 22; c.lineCap = 'round'; c.beginPath(); const y = R() * h; c.moveTo(-20, y); c.bezierCurveTo(100, y + (R() - 0.5) * 160, 240, y + (R() - 0.5) * 160, 360, y + (R() - 0.5) * 90); c.stroke(); }
  c.globalAlpha = 1; paper(c, w, h, R, 3200, 0.07);
});
function person(c, x, y, s, shirt, skin, hair) { // soft, featureless head-and-shoulders figure
  c.fillStyle = shirt; c.beginPath(); c.ellipse(x, y + 62 * s, 34 * s, 46 * s, 0, 0, 6.3); c.fill();
  c.fillStyle = skin; c.beginPath(); c.ellipse(x, y + 16 * s, 7 * s, 10 * s, 0, 0, 6.3); c.fill();
  c.beginPath(); c.ellipse(x, y, 15 * s, 18 * s, 0, 0, 6.3); c.fill();
  c.fillStyle = hair; c.beginPath(); c.ellipse(x, y - 7 * s, 16.5 * s, 13 * s, 0, 3.14, 6.283); c.fill(); c.beginPath(); c.ellipse(x, y - 6 * s, 16.5 * s, 9 * s, 0, 0, 6.3); c.fill();
  c.fillStyle = skin; c.beginPath(); c.ellipse(x, y + 3 * s, 13 * s, 13 * s, 0, 0, 6.3); c.fill();
}
function soften(c, w, h, R, tone) {
  const g = c.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75); g.addColorStop(0, 'rgba(255,240,210,0.10)'); g.addColorStop(1, 'rgba(30,20,10,0.38)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = tone; c.fillRect(0, 0, w, h); paper(c, w, h, R, 2200, 0.06);
}
A.reg('photo1', CELL, CELL, (c, w, h) => { // family outdoors (top 340 x 255)
  const R = rng(106); const g = c.createLinearGradient(0, 0, 0, 255); g.addColorStop(0, '#9fb4c2'); g.addColorStop(0.6, '#b9c2a4'); g.addColorStop(1, '#6f8259'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(${70 + R() * 40 | 0},${100 + R() * 40 | 0},${60 + R() * 30 | 0},0.5)`; c.beginPath(); c.arc(R() * w, 60 + R() * 70, 20 + R() * 30, 0, 6.3); c.fill(); }
  person(c, 110, 120, 1.25, '#4a6079', '#b98a66', '#2d241f'); person(c, 226, 126, 1.2, '#a9655a', '#d2a784', '#5a3d28'); person(c, 168, 168, 0.9, '#d9c98f', '#c79a76', '#3a2a20');
  soften(c, w, h, R, 'rgba(180,150,100,0.10)');
});
A.reg('photo2', CELL, CELL, (c, w, h) => { // two people, studio backdrop (portrait, left 255 x 340)
  const R = rng(107); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8d8f93'); g.addColorStop(1, '#5c5e63'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  person(c, 88, 150, 1.5, '#2f3a4a', '#8f6648', '#1f1a18'); person(c, 172, 170, 1.4, '#7f8f86', '#c9a07e', '#6b4a30');
  soften(c, w, h, R, 'rgba(160,140,110,0.12)');
});
A.reg('photo3', CELL, CELL, (c, w, h) => { // child and dog shapes on grass
  const R = rng(108); const g = c.createLinearGradient(0, 0, 0, 255); g.addColorStop(0, '#b7cbd6'); g.addColorStop(0.5, '#a9bf8f'); g.addColorStop(1, '#6f8f55'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  person(c, 130, 130, 1.1, '#c9584c', '#d8ad8a', '#4a3424');
  c.fillStyle = '#b98b52'; c.beginPath(); c.ellipse(236, 200, 44, 26, 0, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(272, 168, 20, 18, 0, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(286, 150, 7, 12, 0.5, 0, 6.3); c.fill(); c.beginPath(); c.ellipse(260, 150, 7, 12, -0.5, 0, 6.3); c.fill();
  soften(c, w, h, R, 'rgba(190,160,110,0.10)');
});
A.reg('botan', CELL, CELL, (c, w, h) => { // botanical print (portrait, left 255 x 340)
  const R = rng(109); c.fillStyle = '#efe9da'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#4f6a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(128, 320); c.quadraticCurveTo(118, 180, 132, 40); c.stroke();
  for (let i = 0; i < 9; i++) {
    const y = 290 - i * 28, s = i % 2 ? 1 : -1, x = 127 + (i * 0.6);
    c.fillStyle = i % 3 ? '#5f7f58' : '#7c9a6c'; c.save(); c.translate(x, y); c.rotate(s * (0.9 - i * 0.03)); c.beginPath(); c.ellipse(0, -30, 11, 32, 0, 0, 6.3); c.fill(); c.strokeStyle = 'rgba(40,60,40,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -58); c.stroke(); c.restore();
  }
  paper(c, w, h, R, 2600, 0.06);
});
