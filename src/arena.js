import * as THREE from 'three';

const TAU = Math.PI * 2;
const PAD = 9.3;
const sides = 12;
const themes = [
  {
    name: 'Форпост Иней',
    id: 'FROSTLINE',
    code: '07',
    sky: ['#6997b3', '#d9e9e6', '#92bdcb'],
    fog: '#a4c2ce',
    ground: '#506171',
    seam: '#283a46',
    plate: '#7c929a',
    paint: '#e7e8d9',
    accent: '#f58332',
    rail: '#526775',
    cap: '#dce6e1',
    soil: '#647f83',
    horizon: '#adc9d4',
    shade: '#405e78',
    rock: '#778d9b',
    snow: '#eff3e9',
    trees: ['#334f51', '#425f62', '#547773'],
    rim: '#d4e6df',
    metal: '#364b55',
    lamp: '#ffe3a4',
    sun: '#fff1cd',
    hemi: '#d6e5ee',
  },
  {
    name: 'Солнечный разлом',
    id: 'SUNDER',
    code: '12',
    sky: ['#8cb0b2', '#f4d7aa', '#e6b682'],
    fog: '#d9b798',
    ground: '#695953',
    seam: '#453c39',
    plate: '#957866',
    paint: '#f0dcb1',
    accent: '#ffb442',
    rail: '#796659',
    cap: '#b09c81',
    soil: '#ba805e',
    horizon: '#d1a88a',
    shade: '#8e6259',
    rock: '#bb8263',
    snow: '#d6a682',
    trees: ['#756c5b', '#606856', '#7f8165'],
    rim: '#afb899',
    metal: '#4f5551',
    lamp: '#b3f5e6',
    sun: '#ffe2a0',
    hemi: '#eee0c9',
  },
  {
    name: 'Ночная верфь',
    id: 'NIGHTFALL',
    code: '19',
    sky: ['#1f304b', '#526777', '#797686'],
    fog: '#65798a',
    ground: '#3e5060',
    seam: '#21323d',
    plate: '#7b8895',
    paint: '#cfddd7',
    accent: '#efa453',
    rail: '#536671',
    cap: '#9fa8a7',
    soil: '#495968',
    horizon: '#68798b',
    shade: '#415467',
    rock: '#647382',
    snow: '#859398',
    trees: ['#354953', '#3b505b', '#455866'],
    rim: '#778889',
    metal: '#3e4e5b',
    lamp: '#ffe3a2',
    sun: '#d8e6e4',
    hemi: '#b9d4e4',
  },
];

export const arenaNames = themes.map((theme) => theme.name);

function rng(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeSurface(p, random, index) {
  const surface = document.createElement('canvas');
  const size = (surface.width = surface.height = 1536);
  const c = surface.getContext('2d');
  const scale = size / (PAD * 2);
  c.fillStyle = p.ground;
  c.fillRect(0, 0, size, size);
  c.save();
  c.translate(size / 2, size / 2);
  c.scale(scale, scale);

  function stroke(path, color, width, dash = []) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.setLineDash(dash);
    c.beginPath();
    path();
    c.stroke();
    c.setLineDash([]);
  }
  function circle(radius, color, width, dash) {
    stroke(() => c.arc(0, 0, radius, 0, TAU), color, width, dash);
  }
  function line(x, z, x2, z2, color, width) {
    stroke(
      () => {
        c.moveTo(x, z);
        c.lineTo(x2, z2);
      },
      color,
      width,
    );
  }

  // The seams and fasteners follow the same plate layout, at real world scale.
  for (let iz = -3; iz <= 2; iz++) {
    for (let ix = -3; ix <= 2; ix++) {
      const x = ix * 3.6,
        z = iz * 3.25 + (ix % 2) * 1.625;
      c.fillStyle = random() > 0.5 ? 'rgba(247,248,224,0.035)' : 'rgba(14,37,47,0.075)';
      c.fillRect(x + 0.01, z + 0.01, 3.58, 3.23);
      line(x, z, x + 3.6, z, p.seam, 0.018);
      line(x, z, x, z + 3.25, p.seam, 0.018);
      line(x + 0.018, z + 0.018, x + 3.59, z + 0.018, 'rgba(224,236,230,.28)', 0.011);
      for (const dx of [0.105, 3.495])
        for (const dz of [0.105, 3.145]) {
          c.fillStyle = p.seam;
          c.beginPath();
          c.arc(x + dx, z + dz, 0.031, 0, TAU);
          c.fill();
          line(x + dx - 0.013, z + dz - 0.009, x + dx + 0.011, z + dz + 0.008, p.plate, 0.009);
        }
    }
  }

  // Lightly abraded paint and steel. Streaks stay small enough to keep the silhouettes readable.
  for (let i = 0; i < 12500; i++) {
    const x = random() * 19 - 9.5,
      z = random() * 19 - 9.5;
    c.fillStyle = random() > 0.35 ? 'rgba(232,238,225,.075)' : 'rgba(18,32,42,.08)';
    c.fillRect(x, z, 0.009 + random() * 0.045, 0.006 + random() * 0.02);
  }
  for (let i = 0; i < 65; i++) {
    const x = random() * 18 - 9,
      z = random() * 18 - 9;
    line(x, z, x + random() * 0.4, z + random() * 0.22, 'rgba(231,236,224,.12)', 0.01);
  }

  // Paint the safety perimeter in segmented arcs so it remains recognizable while orbiting.
  circle(7.55, p.paint, 0.035, [0.42, 0.1]);
  circle(7.72, p.accent, 0.145, [2.7, 0.23]);
  for (let i = 0; i < 48; i++) {
    c.save();
    c.rotate((i * TAU) / 48);
    line(0, 7.35, 0, 7.49, p.paint, i % 4 === 0 ? 0.064 : 0.027);
    if (i % 4 === 0) {
      c.fillStyle = p.accent;
      c.beginPath();
      c.moveTo(-0.16, 7.03);
      c.lineTo(0, 7.25);
      c.lineTo(0.16, 7.03);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  // Central ring and a die-cut mountain / blade insignia.
  c.save();
  c.globalAlpha = 0.48;
  circle(3.02, p.paint, 0.045, [3.87, 0.87]);
  circle(3.11, p.paint, 0.016, [0.16, 0.13]);
  for (let k = 0; k < 4; k++) {
    c.save();
    c.rotate((k * Math.PI) / 2);
    line(-0.18, 2.82, 0.18, 2.82, p.paint, 0.055);
    line(0, 2.7, 0, 3.16, p.paint, 0.045);
    c.restore();
  }
  c.globalAlpha = 0.44;
  const emblem = [
    [
      [-1.12, 0.44],
      [-0.26, -0.6],
      [0.02, -0.26],
      [-0.52, 0.43],
    ],
    [
      [-0.33, 0.43],
      [0.37, -0.48],
      [1.08, 0.44],
      [0.61, 0.44],
      [0.35, 0.08],
      [0.07, 0.43],
    ],
  ];
  for (const pts of emblem) {
    c.fillStyle = p.paint;
    c.beginPath();
    pts.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
    c.closePath();
    c.fill();
  }
  c.restore();

  for (let i = 0; i < 2; i++) {
    c.save();
    c.rotate(i * Math.PI);
    c.fillStyle = p.paint;
    c.globalAlpha = 0.77;
    c.textAlign = 'center';
    c.font = 'bold .36px monospace';
    c.fillText(p.id + '   /   ' + p.code, 0, -6.02);
    line(-1.85, -6.52, 1.85, -6.52, p.paint, 0.032);
    for (let j = 0; j < 6; j++) {
      line(-1.72 + j * 0.12, -6.38, -1.77 + j * 0.12, -6.27, p.accent, 0.045);
      line(1 + j * 0.12, -6.38, 0.95 + j * 0.12, -6.27, p.accent, 0.045);
    }
    c.restore();
  }

  if (!index) {
    for (let i = 0; i < 170; i++) {
      const theta = random() * TAU,
        r = 8.25 + random() * 1.0;
      const x = Math.sin(theta) * r,
        z = Math.cos(theta) * r;
      c.save();
      c.translate(x, z);
      c.rotate(-theta + random() * 0.6);
      c.globalAlpha = 0.3 + random() * 0.34;
      c.fillStyle = p.cap;
      c.beginPath();
      c.ellipse(0, 0, 0.08 + random() * 0.54, 0.03 + random() * 0.12, 0, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  c.restore();
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// The static pieces share a handful of batches rather than a draw call per tree, bolt or panel.
function geometryBatch(flat, castShadow) {
  const xyz = [],
    rgb = [],
    normal = [];
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    n = new THREE.Vector3();
  const tint = new THREE.Color();
  return {
    tri(p1, p2, p3, color) {
      xyz.push(...p1, ...p2, ...p3);
      a.fromArray(p2).sub(b.fromArray(p1));
      b.fromArray(p3).sub(n.fromArray(p1));
      n.crossVectors(a, b).normalize();
      tint.set(color);
      for (let i = 0; i < 3; i++) {
        normal.push(n.x, n.y, n.z);
        rgb.push(tint.r, tint.g, tint.b);
      }
    },
    mesh() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      const params = { vertexColors: true, side: THREE.DoubleSide };
      const m = flat ? new THREE.MeshBasicMaterial(params) : new THREE.MeshLambertMaterial(params);
      const obj = new THREE.Mesh(g, m);
      obj.castShadow = castShadow;
      obj.receiveShadow = !flat;
      return obj;
    },
  };
}

function mix(a, b, t) {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}
function quad(batch, a, b, c, d, color) {
  batch.tri(a, b, c, color);
  batch.tri(a, c, d, color);
}
function box(batch, x, y, z, w, h, d, color, turn = 0) {
  const cs = Math.cos(turn),
    sn = Math.sin(turn);
  const vertices = [];
  for (const yy of [-h / 2, h / 2])
    for (const [xx, zz] of [
      [-w / 2, -d / 2],
      [-w / 2, d / 2],
      [w / 2, d / 2],
      [w / 2, -d / 2],
    ]) {
      vertices.push([x + xx * cs + zz * sn, y + yy, z - xx * sn + zz * cs]);
    }
  for (const indices of [
    [4, 5, 6, 7],
    [3, 2, 1, 0],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ]) {
    quad(batch, ...indices.map((i) => vertices[i]), color);
  }
}
function beam(batch, a, b, width, color) {
  const direction = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a)).normalize();
  const across = direction
    .clone()
    .cross(Math.abs(direction.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0))
    .normalize()
    .multiplyScalar(width * 0.5);
  const up = direction
    .clone()
    .cross(across)
    .normalize()
    .multiplyScalar(width * 0.5);
  const ends = [a, b].map((p) =>
    [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([u, v]) =>
      new THREE.Vector3().fromArray(p).addScaledVector(across, u).addScaledVector(up, v).toArray(),
    ),
  );
  for (let j = 0; j < 4; j++)
    quad(batch, ends[0][j], ends[1][j], ends[1][(j + 1) % 4], ends[0][(j + 1) % 4], color);
}

function mountain(batch, x, z, r, h, y, random, p, depth, index) {
  const count = 12 + Math.floor(random() * 4);
  const angles = Array.from({ length: count }, (_, i) => ((i + random() * 0.35) * TAU) / count);
  const profile = angles.map(() => 0.75 + random() * 0.34);
  const snowlines = angles.map(() => 0.28 + random() * 0.37);
  const lean = (random() - 0.5) * 0.45,
    shear = (random() - 0.5) * 0.38;
  const muted = (color) => mix(color, p.fog, depth);
  const levels = [0, 0.26, 0.53, 0.76, 1];
  const rings = levels.map((t, row) =>
    angles.map((ang, i) => {
      let rr = r * (1 - t) * profile[i] * (row === 1 ? 0.88 : 1);
      if (index === 1 && t === 0.76) rr *= 1.77;
      if (index === 1 && t === 1) rr = r * 0.27;
      let yy = y + h * t;
      if (row === 2) {
        rr = r * (1 - snowlines[i]) * profile[i];
        yy = y + h * snowlines[i];
      }
      if (row === 3) yy += h * (random() - 0.5) * 0.085;
      if (index === 1 && t === 1) yy += h * (random() - 0.5) * 0.06;
      return [x + Math.sin(ang) * rr + r * lean * t, yy, z + Math.cos(ang) * rr * 0.74 + r * shear * t];
    }),
  );
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const left = (Math.sin(angles[i] + 0.45) + 1) / 2;
      const shadeLevel = Math.max(0, Math.min(1, 0.13 + left * 0.78 + random() * 0.14));
      let color;
      if (index === 1) {
        color = mix(p.shade, row === 2 ? p.snow : p.rock, shadeLevel * (row === 1 ? 0.62 : 1));
      } else if (row >= 2) {
        color = mix(index === 0 ? '#7994a8' : p.shade, p.snow, Math.pow(shadeLevel, 1.3));
      } else {
        color = mix(p.shade, p.rock, shadeLevel);
      }
      const face = muted(color);
      batch.tri(rings[row][i], rings[row][j], rings[row + 1][i], face);
      if (row < 3 || index === 1)
        batch.tri(
          rings[row][j],
          rings[row + 1][j],
          rings[row + 1][i],
          muted(mix(color, row >= 2 ? p.snow : p.rock, 0.03 + random() * 0.09)),
        );
    }
  if (index === 1)
    for (let i = 1; i < count - 1; i++)
      batch.tri(rings[4][0], rings[4][i], rings[4][i + 1], muted(p.snow));
}

function conifer(batch, x, y, z, h, p, random, veiled) {
  const count = 6;
  const twist = random() * TAU,
    spread = h * (0.19 + random() * 0.075);
  const bark = mix('#414b4b', p.fog, veiled);
  box(batch, x, y + h * 0.19, z, h * 0.08, h * 0.4, h * 0.08, bark);
  for (let k = 0; k < 3; k++) {
    const baseY = y + h * (0.14 + k * 0.215),
      w = spread * (1 - 0.26 * k),
      peak = baseY + h * (0.48 - 0.027 * k);
    const ring = [],
      snowring = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + twist + k * 0.22,
        yy = (i % 2) * h * 0.027;
      ring.push([x + Math.sin(a) * w, baseY + yy, z + Math.cos(a) * w]);
      snowring.push([
        x + Math.sin(a) * w * (i % 2 ? 0.61 : 0.83),
        baseY + h * (i % 2 ? 0.165 : 0.084) + yy,
        z + Math.cos(a) * w * (i % 2 ? 0.61 : 0.83),
      ]);
    }
    const tip = [x + h * 0.019, peak, z];
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const side = mix(p.trees[i % 3], p.fog, veiled);
      quad(batch, ring[i], ring[j], snowring[j], snowring[i], side);
      const snow = mix(
        mix(p.rim, p.trees[2], (Math.sin((i / count) * TAU + twist) + 1) * 0.19),
        p.fog,
        veiled,
      );
      batch.tri(snowring[i], snowring[j], tip, snow);
    }
  }
}

function fabricFlag(batch, x, y, z, p) {
  beam(batch, [x, y - 2.3, z], [x, y + 0.18, z], 0.045, p.metal);
  const a = [x, y, z],
    b = [x + 0.45, y - 0.08, z - 0.06],
    c = [x + 1.05, y - 0.24, z + 0.02];
  quad(batch, a, b, [b[0], b[1] - 0.32, b[2]], [x, y - 0.41, z], p.accent);
  batch.tri(b, c, [b[0], b[1] - 0.32, b[2]], p.accent);
}

function infrastructure(batch, light, p, index) {
  const white = p.cap,
    gray = p.metal,
    steel = p.rail,
    orange = p.accent;
  if (index === 0) {
    // A raised operations cabin with louvered wall and a glazed observation gallery.
    const x = -7.2,
      z = -11.6;
    for (const dx of [-1.45, 1.45])
      for (const dz of [-0.94, 0.94]) box(batch, x + dx, -2.6, z + dz, 0.22, 8.64, 0.22, gray);
    beam(batch, [x - 1.45, -2, z + 0.94], [x + 1.45, 1.46, z + 0.94], 0.11, steel);
    beam(batch, [x + 1.45, -2, z + 0.94], [x - 1.45, 1.46, z + 0.94], 0.11, steel);
    box(batch, x, 1.55, z, 3.7, 0.26, 2.65, gray);
    box(batch, x, 2.25, z, 3.18, 1.27, 2.03, mix(p.rail, p.cap, 0.23));
    box(batch, x, 2.45, z + 1.024, 2.93, 0.48, 0.05, '#334e58');
    for (const dx of [-1.13, -0.55, 0.04, 0.64, 1.16])
      box(batch, x + dx, 2.45, z + 1.061, 0.052, 0.55, 0.035, gray);
    box(batch, x + 1.59, 2.43, z, 0.035, 0.48, 1.78, '#3f5f68');
    box(batch, x, 2.99, z, 3.58, 0.19, 2.39, gray);
    box(batch, x, 3.1, z, 3.64, 0.09, 2.44, white);
    box(batch, x - 1.04, 1.91, z + 1.024, 0.51, 0.34, 0.055, orange);
    beam(batch, [x - 1.28, 3.12, z], [x - 1.28, 4.36, z], 0.063, gray);
    box(light, x - 1.28, 4.39, z, 0.13, 0.14, 0.13, orange);
    fabricFlag(batch, x + 1.27, 4.57, z, p);

    // Antenna mast and triangular bracing rise from a separate service deck.
    const ax = 8.7,
      az = -14.2;
    for (const dx of [-0.64, 0.64])
      for (const dz of [-0.64, 0.64])
        beam(batch, [ax + dx, -1.9, az + dz], [ax + dx * 0.46, 5.85, az + dz * 0.46], 0.093, steel);
    for (let i = 0; i < 4; i++) {
      const y = -1.4 + i * 1.75;
      const w = 0.66 - i * 0.08,
        wt = w - 0.08;
      beam(batch, [ax - w, y, az + w], [ax + wt, y + 1.75, az + wt], 0.076, steel);
      beam(batch, [ax + w, y, az + w], [ax - wt, y + 1.75, az + wt], 0.076, steel);
      beam(batch, [ax + w, y, az - w], [ax + wt, y + 1.75, az + wt], 0.076, steel);
      box(batch, ax, y, az, 2 * w, 0.1, 2 * w, gray);
    }
    box(batch, ax, 5.93, az, 1.16, 0.17, 1.16, white);
    beam(batch, [ax, 5.95, az], [ax, 7.23, az], 0.08, gray);
    box(light, ax, 7.22, az, 0.16, 0.18, 0.16, orange);
    for (let i = 0; i < 2; i++) {
      const cx = 5.7 + i * 2.35,
        cz = -11.5 - i * 1.33;
      box(batch, cx, 0.0, cz, 2.2, 1.83, 1.69, i === 0 ? mix(p.rail, p.accent, 0.4) : p.rail);
      box(batch, cx, 0.96, cz, 2.27, 0.1, 1.76, white);
      for (let k = 0; k < 10; k++)
        box(batch, cx - 0.97 + k * 0.21, 0, cz + 0.86, 0.045, 1.63, 0.051, p.metal);
      box(batch, cx - 0.51, 0.47, cz + 0.9, 0.43, 0.16, 0.05, p.paint);
    }
  }

  for (const ang of [-1.0, 1.14, 2.72, -2.72]) {
    const r = 10.8,
      lx = Math.sin(ang) * r,
      lz = -Math.cos(ang) * r,
      pole = 3.28;
    box(batch, lx, -0.6, lz, 0.56, 1.7, 0.55, gray, ang);
    box(batch, lx, 1.6, lz, 0.11, pole, 0.13, gray, ang);
    box(batch, lx, 2.67, lz, 0.15, 0.35, 0.17, orange, ang);
    box(batch, lx, pole, lz, 1.12, 0.34, 0.29, steel, -ang);
    box(
      light,
      lx - Math.sin(ang) * 0.15,
      pole,
      lz + Math.cos(ang) * 0.15,
      0.91,
      0.2,
      0.025,
      p.lamp,
      -ang,
    );
  }

  if (index === 1) solarStation(batch, light, p);
  if (index === 2) gantry(batch, light, p);
}

function solarStation(batch, light, p) {
  // A row of tilted photovoltaic tables faces the low desert sun.
  for (let i = 0; i < 5; i++) {
    const x = -0.6 + i * 2.85,
      z = -13.8 - i * 0.46,
      y = 1.76 + i * 0.09;
    const panel = (u, v, offset = 0) => [x + u, y - v * 0.42 + offset, z + v];
    box(batch, x, -1.4, z, 0.21, 6.2, 0.24, p.metal);
    beam(batch, [x, 0, z], [x, y + 0.41, z - 1.18], 0.12, p.rail);
    box(batch, x, -1.94, z, 2.75, 0.3, 2.7, p.rail);
    quad(batch, panel(-1.36, -1.35), panel(1.36, -1.35), panel(1.36, 1.35), panel(-1.36, 1.35), p.cap);
    for (let col = 0; col < 5; col++)
      for (let row = 0; row < 4; row++) {
        const u = -1.31 + col * 0.53,
          v = -1.29 + row * 0.65;
        const tint = ['#374f65', '#435b6c', '#485e72'][(row + i + col) % 3];
        quad(
          light,
          panel(u, v, 0.008),
          panel(u + 0.5, v, 0.008),
          panel(u + 0.5, v + 0.616, 0.008),
          panel(u, v + 0.616, 0.008),
          tint,
        );
      }
  }
  // The opening is cut through the mesh, with separate beds of sandstone.
  const n = 15,
    bands = [0, 0.36, 0.69, 1],
    front = [],
    back = [];
  for (const v of bands) {
    const face = [],
      rear = [];
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI * i) / n;
      const irregular = Math.sin(i * 2.6 + v * 5) * 0.3 + Math.cos(i * 0.7) * 0.24;
      const h = 3.3 + v * 3.6 + irregular;
      const x = -8.4 + Math.cos(a) * (4.65 + v * 2.88 + irregular * 0.48);
      const y = -1.3 + Math.sin(a) * h;
      const z = -19.5 + Math.sin(i * 1.41 + v * 1.2) * 0.61 + v * 0.25;
      face.push([x, y, z]);
      rear.push([x + 0.55, y + 0.32, z - 2.72]);
    }
    front.push(face);
    back.push(rear);
  }
  const colors = ['#b57854', '#d49a68', '#bb8159'];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < bands.length - 1; j++) {
      const tint = mix(colors[j], p.fog, 0.1 + (i % 3) * 0.055);
      quad(light, front[j][i], front[j][i + 1], front[j + 1][i + 1], front[j + 1][i], tint);
    }
    quad(light, front[0][i], front[0][i + 1], back[0][i + 1], back[0][i], '#986c59');
    quad(light, front[3][i], back[3][i], back[3][i + 1], front[3][i + 1], '#e4b284');
  }
}

function gantry(batch, light, p) {
  const paint = '#a96942',
    high = '#c58957',
    steel = '#3b4d58';
  // Quayside gantry with separated rail bogies, diagonals and a hanging spreader.
  box(batch, -4, -2.58, -17, 17, 1.05, 7.9, steel);
  for (const x of [-10.7, 1.5]) {
    for (const z of [-14.4, -19.7]) {
      const top = [x + (x < 0 ? 0.45 : -0.45), 5.7, z - 0.26];
      beam(batch, [x, -2.1, z], top, 0.48, paint);
      box(batch, x, -1.85, z, 1.4, 0.42, 0.9, steel);
      box(batch, x, -0.83, z, 0.49, 0.21, 0.52, high);
      beam(batch, [x + 0.15, 0.7, z], [top[0] + (x < 0 ? 2 : -2), 5.65, top[2]], 0.2, paint);
    }
    beam(batch, [x, 4.4, -14.5], [x, 4.4, -20], 0.35, paint);
  }
  for (const z of [-14.7, -20]) {
    box(batch, -4.6, 5.7, z, 15.2, 0.86, 0.52, paint);
    box(batch, -4.6, 6.17, z, 15.4, 0.11, 0.69, high);
    for (let i = 0; i < 14; i++) {
      const x = -11.7 + i * 1.01;
      beam(batch, [x, 5.37, z + 0.28], [x + 0.7, 5.97, z + 0.28], 0.072, steel);
    }
  }
  box(batch, -3.8, 5.1, -14.66, 1.88, 0.68, 1.1, steel);
  box(light, -4.17, 5.05, -14.07, 0.67, 0.3, 0.04, '#d8ca9a');
  for (const dx of [-0.76, 0.76])
    beam(batch, [-3.8 + dx, 4.93, -14.66], [-3.8 + dx, 2.2, -14.66], 0.045, steel);
  box(batch, -3.8, 2.1, -14.66, 2.26, 0.21, 1.22, high);
  box(batch, -3.8, 1.47, -14.66, 2.19, 1.1, 1.18, '#476272');
  for (let i = 0; i < 9; i++) box(batch, -4.78 + i * 0.24, 1.47, -14.05, 0.044, 0.97, 0.05, '#354c59');
  for (const x of [-10.5, -6.6, -0.5]) box(light, x, 5.38, -14.38, 0.24, 0.085, 0.08, '#ffe1a1');
  // A moored cargo hull and its raised bridge occupy the far dock.
  const sx = 11.4,
    sz = -22.5;
  box(batch, sx, -2.36, sz, 13, 2.6, 3.35, '#384956');
  box(batch, sx, -2.82, sz + 0.04, 13.05, 0.34, 3.4, '#975d4d');
  for (let i = 0; i < 4; i++) {
    box(batch, sx - 4.66 + 2.29 * i, -0.45, sz, 2.16, 1.18, 2.15, i % 2 ? '#6d6c68' : '#955f4e');
    box(batch, sx - 4.66 + 2.29 * i, 0.58, sz, 2.15, 0.81, 2.11, i % 2 ? '#556c72' : '#7b7d6f');
  }
  box(batch, sx + 4.62, 0.8, sz, 2.05, 3.75, 2.39, '#8d9da1');
  box(batch, sx + 4.62, 2.45, sz, 2.51, 0.77, 2.73, '#a5afb0');
  box(light, sx + 4.62, 2.47, sz + 1.38, 2.15, 0.34, 0.035, '#4d6e79');
  for (const x of [-0.77, 0.65]) box(light, sx + 4.62 + x, 2.47, sz + 1.4, 0.35, 0.22, 0.025, '#d8ba83');
}

function harborLandscape(batch, p, random) {
  box(batch, 0, -4.55, 0, 170, 0.2, 170, '#344d61');
  for (let i = 0; i < 420; i++) {
    const x = (random() - 0.5) * 112,
      z = (random() - 0.5) * 99;
    box(
      batch,
      x,
      -4.436,
      z,
      0.22 + random() * 2.7,
      0.014,
      0.035 + random() * 0.12,
      random() > 0.85 ? '#6f8996' : '#455f70',
    );
  }
  for (let i = 0; i < 99; i++) {
    const a = (i * TAU) / 99,
      r = 38 + random() * 16,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const w = 1.8 + random() * 3.2,
      h = 2.4 + random() * 8.7,
      d = 2.2 + random() * 3;
    box(batch, x, h * 0.5 - 4.4, z, w, h, d, mix('#374a5a', p.fog, 0.35 + random() * 0.27));
    for (let floor = 1; floor < h - 1; floor += 1.2) {
      for (let col = 0; col < 3; col++) {
        if (random() > 0.54)
          box(
            batch,
            x - w * 0.3 + col * w * 0.29,
            floor - 4.2,
            z + d * 0.5 + 0.025,
            w * 0.12,
            0.22,
            0.035,
            random() > 0.55 ? '#c5ad84' : '#8398a0',
          );
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8 + 0.42,
      x = Math.sin(a) * 27,
      z = Math.cos(a) * 27;
    box(batch, x, -3.45, z, 13.5, 2.2, 6.8, '#516573');
    for (let col = 0; col < 5; col++)
      for (let row = 0; row < 2; row++) {
        const count = random() > 0.3 ? 2 : 1;
        for (let layer = 0; layer < count; layer++) {
          const color = ['#476573', '#7e635b', '#7c7e73', '#8d765d'][Math.floor(random() * 4)];
          box(
            batch,
            x - 4.7 + col * 2.3,
            -1.77 + layer * 1.25,
            z - 1.48 + row * 2.7,
            2.18,
            1.21,
            2.47,
            color,
          );
        }
      }
  }
}

function deck(group, batch, light, p, random, index) {
  const outline = [];
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) * TAU) / sides;
    outline.push([Math.sin(a) * PAD, Math.cos(a) * PAD]);
  }
  const pos = [],
    uv = [];
  for (let i = 0; i < sides; i++) {
    const a = outline[i],
      b = outline[(i + 1) % sides];
    for (const [x, z] of [[0, 0], a, b]) {
      pos.push(x, 0.005, z);
      uv.push(0.5 + x / (PAD * 2), 0.5 - z / (PAD * 2));
    }
    quad(
      batch,
      [a[0], -0.04, a[1]],
      [b[0], -0.04, b[1]],
      [b[0], -1.8, b[1]],
      [a[0], -1.8, a[1]],
      p.metal,
    );
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2,
      angle = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const edge = (f, height, inset = 0) => [
      x + (b[0] - a[0]) * f - (x / PAD) * inset,
      height,
      z + (b[1] - a[1]) * f - (z / PAD) * inset,
    ];
    box(batch, x, -0.1, z, length - 0.02, 0.23, 0.25, p.plate, angle);
    box(batch, x, -0.43, z, length - 0.06, 0.1, 0.27, p.accent, angle);
    for (const t of [-0.39, 0, 0.39]) {
      const c = edge(t, -0.85);
      box(batch, ...c, 0.26, 1.52, 0.36, p.rail, angle);
    }
    // Solid barrier panels have breaks between them, with low steel pipe at the access gates.
    if (i % 3 === 2) {
      for (const t of [-0.36, 0.36]) {
        const q = edge(t, 0.29);
        box(batch, ...q, 0.15, 0.68, 0.17, p.rail, angle);
      }
      beam(batch, edge(-0.36, 0.54), edge(0.36, 0.54), 0.074, p.cap);
    } else {
      for (const t of [-0.246, 0.246]) {
        const q = edge(t, 0.18, 0.03),
          w = length * 0.465;
        box(batch, ...q, w, 0.38, 0.4, p.rail, angle);
        box(batch, ...edge(t, 0.396, 0.03), w + 0.03, 0.085, 0.45, p.cap, angle);
        box(batch, ...edge(t, 0.19, 0.252), w * 0.42, 0.075, 0.023, p.metal, angle);
        box(light, ...edge(t - 0.079, 0.19, 0.268), 0.13, 0.054, 0.027, p.accent, angle);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({
    map: makeSurface(p, random, index),
    side: THREE.DoubleSide,
  });
  const floor = new THREE.Mesh(geo, mat);
  floor.receiveShadow = true;
  group.add(floor);
}

function sky(group, p, index) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new THREE.Color(p.sky[0]) },
      horizon: { value: new THREE.Color(p.sky[1]) },
      base: { value: new THREE.Color(p.sky[2]) },
      sun: { value: new THREE.Color(p.sun) },
      nighttime: { value: index === 2 ? 1 : 0 },
    },
    vertexShader: `varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 zenith,horizon,base,sun;uniform float nighttime;varying vec3 direction;
      void main(){vec3 n=normalize(direction);float y=n.y;
        vec3 color=mix(base,horizon,smoothstep(-.25,.025,y));
        color=mix(color,zenith,smoothstep(.00,.56,y));
        vec3 lightDir=normalize(vec3(-.39,.138,-1.));
        float d=length(n-lightDir);
        color=mix(color,sun,.27*exp(-d*9.)+(1.-smoothstep(.028,.031,d))*.84);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const obj = new THREE.Mesh(new THREE.SphereGeometry(115, 32, 16), material);
  obj.renderOrder = -10;
  group.add(obj);
}

// Broken ridgelines and descending rock ribs model the near face of the glacier.
function glacier(batch, p, random) {
  const heights = [
    -1.5, 2.4, 3.4, 5.2, 3.8, 6.35, 5.74, 8.15, 7.54, 9.35, 8.77, 6.95, 6.47, 4.37, 4.85, 3.5, 2.8, 5.4,
    6.11, 8.25, 7.8, 9.55, 8.18, 7.82, 4.65, 3.8, 2.2, 3.2, 2.7,
  ];
  const ridges = [],
    mid = [],
    foot = [];
  for (let i = 0; i < heights.length; i++) {
    const x = -42 + i * 3.18 + (random() - 0.5) * 1.82,
      y = heights[i],
      z = -34 + Math.sin(i * 0.84) * 3.7;
    ridges.push([x, y, z]);
    mid.push([
      x - 1.1 + (i % 2 ? 0.85 : -0.6),
      y * (0.32 + random() * 0.17) - 0.48,
      z + 4.3 + (i % 2 ? 2.4 : -1),
    ]);
    foot.push([x - 2.3 + (i % 2 ? 1.6 : -1), -5.8 + random() * 2, z + 8 + (i % 2 ? 2 : -0.5)]);
  }
  const swatches = ['#e5eee8', '#bbced2', '#d0dfe0', '#91aabb', '#738e9e', '#a7bec6'];
  const tint = (c, t = 0.18) => mix(c, p.fog, t);
  const sample = (a, b, c, u, v) =>
    a.map((n, i) => n + (b[i] - n) * u + (c[i] - n) * v + 0.005 * (i === 2));
  for (let i = 0; i < ridges.length - 1; i++) {
    const a = ridges[i],
      b = ridges[i + 1],
      l = mid[i],
      r = mid[i + 1],
      f = foot[i],
      g = foot[i + 1];
    const light = b[1] > a[1];
    const c1 = swatches[light ? i % 3 : 3 + (i % 3)];
    const c2 = swatches[light ? 1 + (i % 2) : 4 + (i % 2)];
    batch.tri(a, b, r, tint(c1));
    batch.tri(a, r, l, tint(c2));
    batch.tri(l, r, f, tint(light ? '#8ca4ad' : '#687f90', 0.24));
    batch.tri(r, g, f, tint(light ? '#a8bbc1' : '#728998', 0.25));
    if (i % 3 !== 0) {
      const band = tint(light ? '#8ea5b1' : '#678192', 0.25);
      const e = sample(a, r, l, 0.075, 0.12);
      const m = sample(a, r, l, 0.3, 0.48);
      const n = sample(a, r, l, 0.14, 0.62);
      batch.tri(e, m, n, band);
      if (i % 2 === 0) {
        const u = sample(a, r, l, 0.28, 0.44),
          v = sample(a, r, l, 0.06, 0.9);
        const w = sample(a, r, l, 0.03, 0.88);
        batch.tri(u, v, w, tint('#c3d3d7', 0.16));
      }
    }
  }
}

function surroundings(batch, p, random, index) {
  if (index === 2) {
    harborLandscape(batch, p, random);
    return;
  }
  // Three independent silhouettes give the valley a distinct near, middle and far distance.
  for (let i = 0; i < 29; i++) {
    const a = ((i + 0.25) * TAU) / 29,
      r = 68 + random() * 6;
    mountain(
      batch,
      Math.sin(a) * r,
      Math.cos(a) * r,
      11 + random() * 18,
      13 + random() * 10,
      -12,
      random,
      p,
      0.68 + random() * 0.12,
      index,
    );
  }
  for (let i = 0; i < 19; i++) {
    const a = ((i + 0.4) * TAU) / 19,
      r = 45 + random() * 6;
    mountain(
      batch,
      Math.sin(a) * r,
      Math.cos(a) * r,
      11 + random() * 10,
      12 + random() * 9,
      -11,
      random,
      p,
      0.29 + random() * 0.16,
      index,
    );
  }
  for (const [x, z, r, h] of [
    [-18, -36, 15, 17],
    [9, -46, 18, 22],
    [35, -18, 17, 16],
  ]) {
    mountain(batch, x, z, r, h, -10, random, p, 0.29, index);
  }
  if (index === 0) glacier(batch, p, random);
  const hillHeight = (x, z) =>
    -5.0 + 1.75 * Math.sin(x * 0.11 + 0.4) * Math.cos(z * 0.16) + 0.63 * Math.sin(z * 0.36 + x * 0.19);
  const step = 3.8,
    n = 12,
    pts = [];
  for (let ix = -n; ix <= n; ix++) {
    const row = [];
    for (let iz = -n; iz <= n; iz++) {
      const x = (ix + (random() - 0.5) * 0.37) * step,
        z = (iz + (random() - 0.5) * 0.37) * step;
      row.push([x, hillHeight(x, z), z]);
    }
    pts.push(row);
  }
  for (let i = 0; i < 2 * n; i++)
    for (let j = 0; j < 2 * n; j++) {
      const [a, b, c, d] = [pts[i][j], pts[i][j + 1], pts[i + 1][j + 1], pts[i + 1][j]];
      const color =
        index === 0
          ? mix(p.soil, p.rim, 0.24 + random() * 0.52)
          : mix(p.soil, p.rock, 0.12 + random() * 0.42);
      batch.tri(a, b, c, color);
      batch.tri(a, c, d, mix(color, p.rock, random() * 0.21));
    }
  for (let i = 0; i < (index === 0 ? 480 : 105); i++) {
    const a = random() * TAU,
      r = 13 + Math.sqrt(random()) * 32,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const y = hillHeight(x, z),
      veil = 0.09 + Math.max(0, r - 16) * 0.011;
    if (index === 0) conifer(batch, x, y - 0.25, z, 2.2 + random() * 4.8, p, random, veil);
    else {
      mountain(batch, x, z, 1.4 + random() * 2.7, 1.0 + random() * 3.5, y - 0.4, random, p, veil, index);
    }
  }
}

function particles(group, p, random, index) {
  const count = index === 0 ? 86 : 32,
    positions = new Float32Array(count * 3);
  const values = [];
  for (let i = 0; i < count; i++)
    values.push([random() * 36 - 18, random() * 12, random() * 34 - 17, random()]);
  const geometry = new THREE.BufferGeometry(),
    attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  const mat = new THREE.PointsMaterial({
    color: index === 0 ? '#f4f7f2' : p.lamp,
    size: index === 0 ? 0.034 : 0.045,
    transparent: true,
    opacity: 0.67,
    depthWrite: false,
  });
  const cloud = new THREE.Points(geometry, mat);
  cloud.frustumCulled = false;
  group.add(cloud);
  return (elapsed) => {
    for (let i = 0; i < count; i++) {
      const [x, y, z, k] = values[i],
        t = elapsed * (0.22 + k * 0.31);
      positions[i * 3] = ((x + 18 + t * 0.51) % 36) - 18;
      positions[i * 3 + 1] = ((y + 12000 - t) % 12) - 1.1;
      positions[i * 3 + 2] = z + Math.sin(t * 0.36 + k * 10) * 0.28;
    }
    attribute.needsUpdate = true;
  };
}

function launchPlate(group, x, z, p) {
  const plate = new THREE.Group();
  plate.position.set(x, 0, z);
  group.add(plate);
  const metal = new THREE.MeshLambertMaterial({ color: p.metal });
  const frame = new THREE.Mesh(new THREE.CylinderGeometry(1.17, 1.23, 0.09, 8), metal);
  frame.position.y = 0.04;
  frame.receiveShadow = true;
  plate.add(frame);
  const piston = new THREE.Group();
  const tread = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 1.06, 0.06, 8),
    new THREE.MeshLambertMaterial({ color: p.plate }),
  );
  tread.receiveShadow = true;
  piston.add(tread);
  const markings = geometryBatch(true, false);
  for (const offset of [-0.35, 0.13]) {
    const point = (px, pz) => [px, 0.04, pz + offset];
    quad(markings, point(-0.59, 0.27), point(0, -0.14), point(0, -0.36), point(-0.59, 0.04), p.lamp);
    quad(markings, point(0, -0.14), point(0.59, 0.27), point(0.59, 0.04), point(0, -0.36), p.lamp);
  }
  piston.add(markings.mesh());
  plate.add(piston);
  let pulse = 0;
  return {
    x,
    z,
    r: 1.06,
    impulse: 6.25,
    fire() {
      pulse = 1;
    },
    update(dt) {
      pulse = Math.max(0, pulse - dt * 2.4);
      piston.position.y = 0.093 + Math.sin(pulse * Math.PI) * 0.15;
    },
  };
}

/** Signed distance to the nearest edge of the twelve-sided fighting deck. */
function edgeClearance(x, z) {
  const step = TAU / sides;
  const angle = Math.atan2(x, z);
  const local = angle - Math.round(angle / step) * step;
  return PAD * Math.cos(step / 2) - Math.hypot(x, z) * Math.cos(local);
}

export function createArena(scene, index = 0) {
  index = ((Math.floor(index) % themes.length) + themes.length) % themes.length;
  const p = themes[index],
    random = rng(794 + index * 371),
    group = new THREE.Group();
  const previousFog = scene.fog,
    previousBackground = scene.background;
  scene.add(group);
  scene.fog = new THREE.Fog(p.fog, 22, index === 2 ? 78 : 91);
  scene.background = new THREE.Color(p.sky[1]);
  sky(group, p, index);
  const flat = geometryBatch(true, false),
    solid = geometryBatch(false, true),
    detail = geometryBatch(true, false);
  surroundings(flat, p, random, index);
  deck(group, solid, detail, p, random, index);
  infrastructure(solid, detail, p, index);
  const obstacles = [];
  if (index === 1 || index === 2) {
    for (const [x, z] of index === 1
      ? [
          [-5.1, -3.25],
          [5.22, 3.15],
        ]
      : [
          [-4.2, 4.68],
          [4.5, -4.45],
          [-5, -3.25],
        ]) {
      const r = 0.66;
      obstacles.push({ x, z, r });
      box(solid, x, 0.34, z, 0.99, 0.68, 0.93, p.rail, 0.13);
      box(solid, x, 0.71, z, 1.04, 0.078, 0.97, p.cap, 0.13);
      box(solid, x, 0.38, z, 0.998, 0.13, 0.94, p.accent, 0.13);
    }
  }
  group.add(flat.mesh(), solid.mesh(), detail.mesh());
  const launchers =
    index === 0
      ? []
      : (index === 1
          ? [
              [1.4, 3.65],
              [-1.4, -3.8],
            ]
          : [[0, -2.75]]
        ).map(([x, z]) => launchPlate(group, x, z, p));
  const hemi = new THREE.HemisphereLight(
    p.hemi,
    index === 1 ? '#867363' : '#81939a',
    index === 2 ? 1.45 : 1.82,
  );
  const sun = new THREE.DirectionalLight(p.sun, index === 2 ? 1.38 : 2.14);
  sun.position.set(-9, 15, 6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 0.5, far: 42 });
  sun.shadow.normalBias = 0.026;
  sun.shadow.bias = -0.00016;
  const rim = new THREE.DirectionalLight(index === 2 ? '#86ccf0' : '#c9e6f3', index === 2 ? 1.1 : 0.67);
  rim.position.set(4, 6, -11);
  group.add(hemi, sun, sun.target, rim, rim.target);
  const animateParticles = particles(group, p, random, index);
  let elapsed = 0;
  animateParticles(0);
  return {
    name: p.name,
    obstacles,
    launchers,
    edgeClearance,
    update(dt, time) {
      elapsed = Number.isFinite(time) ? time : elapsed + dt;
      animateParticles(elapsed);
      for (const pad of launchers) pad.update(dt);
    },
    dispose() {
      scene.remove(group);
      scene.fog = previousFog;
      scene.background = previousBackground;
      group.traverse((obj) => {
        obj.geometry?.dispose();
        if (obj.material) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
        if (obj.isLight) obj.dispose?.();
      });
    },
  };
}
