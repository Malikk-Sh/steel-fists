import * as THREE from 'three';

const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const down = v(0, -1, 0);
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;

function pivot(parent, x = 0, y = 0, z = 0) {
  const node = new THREE.Group();
  node.position.set(x, y, z);
  parent.add(node);
  return node;
}

// Batch the fixed details of each moving segment. The joints can then animate
// independently without a draw call for every armor facet, bolt and finger.
function armorBuilder(materials, palette) {
  const batches = new Map();
  const tint = new THREE.Color();
  function triangle(node, a, b, c, color, lit = false) {
    let batch = batches.get(node);
    if (!batch) {
      batch = [[], []];
      batches.set(node, batch);
    }
    tint.set(palette[color] || color);
    const list = batch[lit ? 1 : 0];
    for (const point of [a, b, c]) list.push(...point, tint.r, tint.g, tint.b);
  }
  function rings(node, sections, color, cut = 0.64) {
    const rows = sections.map(([y, x, z, dx = 0, dz = 0]) =>
      [
        [-x * cut, z],
        [x * cut, z],
        [x, z * cut],
        [x, -z * cut],
        [x * cut, -z],
        [-x * cut, -z],
        [-x, -z * cut],
        [-x, z * cut],
      ].map(([u, w]) => [dx + u, y, dz + w]),
    );
    for (let j = 1; j < rows.length; j++) {
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        triangle(node, rows[j - 1][i], rows[j - 1][next], rows[j][next], color);
        triangle(node, rows[j - 1][i], rows[j][next], rows[j][i], color);
      }
    }
    const last = rows.length - 1;
    for (let i = 1; i < 7; i++) {
      triangle(node, rows[0][0], rows[0][i + 1], rows[0][i], color);
      triangle(node, rows[last][0], rows[last][i], rows[last][i + 1], color);
    }
  }
  function box(node, x, y, z, w, h, d, color, cut = 0.78) {
    rings(
      node,
      [
        [y - h / 2, w / 2, d / 2, x, z],
        [y + h / 2, w / 2, d / 2, x, z],
      ],
      color,
      cut,
    );
  }
  function face(node, points, color, lit = false) {
    for (let i = 1; i < points.length - 1; i++)
      triangle(node, points[0], points[i], points[i + 1], color, lit);
  }
  function axle(node, x, y, z, radius, length, color, sides = 10) {
    const ends = [-1, 1].map((sign) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [x + (sign * length) / 2, y + radius * Math.cos(a), z + radius * Math.sin(a)];
      }),
    );
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      face(node, [ends[0][i], ends[0][j], ends[1][j], ends[1][i]], color);
    }
    face(node, ends[1], color);
    face(node, [...ends[0]].reverse(), color);
  }
  function finish() {
    for (const [node, batch] of batches) {
      batch.forEach((list, i) => {
        if (!list.length) return;
        const positions = [],
          colors = [];
        for (let j = 0; j < list.length; j += 6) {
          positions.push(list[j], list[j + 1], list[j + 2]);
          colors.push(list[j + 3], list[j + 4], list[j + 5]);
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
        geometry.computeVertexNormals();
        const mesh = new THREE.Mesh(geometry, materials[i]);
        mesh.castShadow = i === 0;
        mesh.receiveShadow = i === 0;
        node.add(mesh);
      });
    }
  }
  return { rings, box, face, axle, finish };
}

function addBody(g, hips, spine, head, isPlayer) {
  const { rings, box, face } = g;
  rings(
    hips,
    [
      [-0.12, 0.19, 0.135],
      [-0.055, 0.275, 0.18],
      [0.09, 0.245, 0.168],
      [0.16, 0.185, 0.13],
    ],
    'joint',
  );
  rings(
    hips,
    [
      [-0.09, 0.166, 0.174],
      [0.005, 0.254, 0.196],
      [0.075, 0.25, 0.185],
    ],
    'secondary',
  );
  box(hips, 0, 0.06, 0.18, 0.21, 0.08, 0.055, 'light');
  for (let i = 0; i < 3; i++)
    rings(
      spine,
      [
        [0.004 + i * 0.05, 0.176, 0.127],
        [0.035 + i * 0.05, 0.19, 0.145],
      ],
      'metal',
    );
  rings(
    spine,
    [
      [0.145, 0.19, 0.146],
      [0.235, 0.266, 0.177],
      [0.49, 0.324, 0.197],
      [0.585, 0.238, 0.142],
    ],
    'joint',
  );
  rings(
    spine,
    [
      [0.2, 0.206, 0.161],
      [0.268, 0.27, 0.197],
      [0.465, 0.345, 0.214],
      [0.552, 0.278, 0.181],
    ],
    'armor',
    0.59,
  );
  // Independent front plates rise to the collar, leaving a dark central keel.
  for (const s of [-1, 1]) {
    const front = [
      [0.018, 0.438, 0.222],
      [0.081, 0.293, 0.211],
      [0.249, 0.361, 0.185],
      [0.302, 0.471, 0.158],
      [0.215, 0.504, 0.192],
    ].map(([x, y, z]) => [s * x, y, z]);
    face(spine, front, 'light');
    face(
      spine,
      [
        [s * 0.065, 0.445, 0.225],
        [s * 0.077, 0.423, 0.222],
        [s * 0.207, 0.451, 0.208],
        [s * 0.219, 0.47, 0.205],
      ],
      'glow',
      true,
    );
    for (let i = 0; i < 3; i++)
      box(spine, s * (0.19 + i * 0.021), 0.22 + i * 0.05, -0.125, 0.07, 0.022, 0.114, 'metal');
    box(spine, s * 0.2, 0.345, -0.172, 0.093, 0.27, 0.13, 'secondary', 0.6);
    face(
      spine,
      [
        [s * 0.221, 0.399, -0.245],
        [s * 0.192, 0.411, -0.245],
        [s * 0.192, 0.477, -0.237],
        [s * 0.221, 0.462, -0.237],
      ],
      'glow',
      true,
    );
  }
  // A bolted spine pack keeps the rear view as legible as the face.
  rings(
    spine,
    [
      [0.151, 0.073, 0.047, 0, -0.159],
      [0.237, 0.132, 0.083, 0, -0.184],
      [0.484, 0.132, 0.085, 0, -0.184],
      [0.526, 0.091, 0.055, 0, -0.157],
    ],
    'secondary',
  );
  box(spine, 0, 0.37, -0.267, 0.168, 0.211, 0.022, 'joint', 0.58);
  for (let i = 0; i < 3; i++)
    face(
      spine,
      [
        [-0.051, 0.314 + i * 0.044, -0.281],
        [0.034, 0.314 + i * 0.044, -0.281],
        [0.053, 0.331 + i * 0.044, -0.281],
        [-0.033, 0.331 + i * 0.044, -0.281],
      ],
      'glow',
      true,
    );
  rings(
    spine,
    [
      [0.53, 0.105, 0.094],
      [0.64, 0.081, 0.085],
    ],
    'metal',
  );
  rings(
    head,
    [
      [-0.025, 0.088, 0.104],
      [0.026, 0.129, 0.142],
      [0.156, 0.164, 0.161],
      [0.243, 0.153, 0.144],
      [0.293, 0.095, 0.089],
    ],
    'armor',
    0.58,
  );
  rings(
    head,
    [
      [0.091, 0.153, 0.153],
      [0.108, 0.169, 0.169],
      [0.18, 0.167, 0.172],
      [0.194, 0.155, 0.155],
    ],
    'joint',
    0.6,
  );
  for (const s of [-1, 1]) {
    face(
      head,
      [
        [0, 0.122, 0.174],
        [s * 0.097, 0.135, 0.174],
        [s * 0.151, 0.158, 0.129],
        [s * 0.099, 0.156, 0.174],
        [0, 0.143, 0.176],
      ],
      'glow',
      true,
    );
    face(
      head,
      [
        [s * 0.102, 0.012, 0.111],
        [s * 0.147, 0.064, 0.119],
        [s * 0.154, 0.099, 0.104],
        [s * 0.107, 0.08, 0.153],
      ],
      'secondary',
    );
    box(head, s * 0.155, 0.119, -0.027, 0.035, 0.101, 0.083, 'metal');
  }
  rings(
    head,
    [
      [0.187, 0.16, 0.167, 0, 0.008],
      [0.222, 0.153, 0.15],
      [0.285, 0.106, 0.105],
    ],
    'light',
    0.58,
  );
  box(head, 0, 0.239, -0.032, 0.041, 0.08, 0.215, 'secondary');
  if (!isPlayer) {
    // The opposing frame has a high asymmetric sensor on its left temple.
    box(head, 0.139, 0.252, -0.028, 0.036, 0.18, 0.057, 'secondary');
    box(head, 0.139, 0.342, -0.028, 0.029, 0.023, 0.047, 'hot');
  }
}

function makeLimb(g, parent, s, arm, enemy) {
  const { rings, box, axle, face } = g;
  const upper = arm ? pivot(parent, s * 0.328, 0.478, 0) : pivot(parent, s * 0.158, 0, 0);
  const a = arm ? 0.346 : 0.445,
    b = arm ? 0.324 : 0.445;
  const lower = pivot(upper, 0, -a, 0),
    end = pivot(lower, 0, -b, 0);
  const radius = arm ? 0.092 : 0.118;
  axle(upper, 0, 0, 0, radius, arm ? 0.18 : 0.16, 'metal');
  rings(
    upper,
    [
      [-a + 0.05, radius * 0.72, radius * 0.76],
      [-a + 0.1, radius * 0.88, radius * 0.88],
      [-0.055, radius, radius],
    ],
    'joint',
  );
  if (arm) {
    rings(
      upper,
      [
        [-0.144, 0.104, 0.135, s * 0.022, 0],
        [-0.069, 0.152, 0.177, s * 0.015, 0],
        [0.042, 0.157, 0.165, s * 0.011, 0],
        [0.108, 0.109, 0.119, s * 0.002, 0],
      ],
      'armor',
      0.59,
    );
    face(
      upper,
      [
        [s * 0.17, -0.058, 0.093],
        [s * 0.168, -0.045, -0.057],
        [s * 0.168, -0.019, -0.061],
        [s * 0.172, -0.031, 0.083],
      ],
      'glow',
      true,
    );
    box(upper, s * 0.057, -0.215, 0.005, 0.091, 0.14, 0.177, 'secondary');
  } else {
    rings(
      upper,
      [
        [-0.354, 0.09, 0.092],
        [-0.294, 0.121, 0.125],
        [-0.08, 0.153, 0.148],
        [-0.011, 0.138, 0.119],
      ],
      'armor',
      0.57,
    );
    box(upper, s * 0.139, -0.144, -0.009, 0.031, 0.106, 0.074, 'secondary');
    face(
      upper,
      [
        [s * 0.05, -0.103, 0.15],
        [s * 0.093, -0.119, 0.14],
        [s * 0.073, -0.202, 0.14],
        [s * 0.037, -0.213, 0.143],
      ],
      'secondary',
    );
  }
  axle(lower, 0, 0, 0, radius * 0.79, arm ? 0.168 : 0.205, 'joint');
  axle(lower, 0, 0, 0, radius * 0.5, arm ? 0.18 : 0.216, 'metal');
  rings(
    lower,
    [
      [-b + 0.029, radius * 0.74, radius * 0.68],
      [-b + 0.084, radius * 0.84, radius * 0.79],
      [-0.074, radius * 1.11, radius],
    ],
    'metal',
  );
  if (arm) {
    rings(
      lower,
      [
        [-b + 0.066, 0.08, 0.089, 0, 0.021],
        [-0.195, 0.107, 0.112, 0, 0.024],
        [-0.076, 0.116, 0.12, 0, 0.01],
        [-0.04, 0.085, 0.09],
      ],
      'armor',
      0.53,
    );
    box(lower, s * 0.103, -0.151, 0.016, 0.022, 0.12, 0.07, 'secondary');
    box(end, 0, -0.031, 0.018, 0.133, 0.132, 0.131, 'joint', 0.5);
    box(end, s * 0.029, -0.038, -0.034, 0.095, 0.076, 0.054, 'armor');
    for (let i = 0; i < 4; i++) {
      const x = -0.049 + i * 0.032;
      box(end, x, -0.096, 0.034, 0.024, 0.059, 0.06, 'metal');
      box(end, x, -0.11, 0.062, 0.022, 0.029, 0.033, 'joint');
    }
    box(end, s * 0.076, -0.04, 0.066, 0.045, 0.082, 0.042, 'secondary');
  } else {
    rings(
      lower,
      [
        [-b + 0.061, 0.083, 0.091],
        [-0.286, 0.102, 0.128, 0, 0.021],
        [-0.095, 0.124, 0.132, 0, 0.024],
        [-0.044, 0.091, 0.095],
      ],
      'armor',
      0.58,
    );
    rings(
      lower,
      [
        [-0.097, 0.088, 0.069, 0, 0.089],
        [-0.025, 0.115, 0.084, 0, 0.086],
        [0.057, 0.081, 0.066, 0, 0.062],
      ],
      'secondary',
      0.53,
    );
    face(
      lower,
      [
        [-0.038, -0.162, 0.159],
        [0.052, -0.155, 0.153],
        [0.028, -0.188, 0.154],
        [-0.044, -0.193, 0.16],
      ],
      'glow',
      true,
    );
    rings(
      end,
      [
        [-0.102, 0.113, 0.181, 0, 0.066],
        [-0.062, 0.121, 0.198, 0, 0.06],
        [0.003, 0.106, 0.18, 0, 0.055],
        [0.06, 0.078, 0.09],
      ],
      'secondary',
      0.62,
    );
    box(end, 0, -0.088, 0.069, 0.241, 0.036, 0.395, 'joint', 0.73);
    rings(
      end,
      [
        [-0.057, 0.099, 0.087, 0, 0.154],
        [-0.019, 0.102, 0.077, 0, 0.15],
        [0.016, 0.064, 0.06, 0, 0.127],
      ],
      enemy ? 'armor' : 'light',
      0.58,
    );
  }
  return { upper, lower, end, a, b, sign: s, arm, attached: true };
}

function createBlade(g, wrist, enemy) {
  const { box, face } = g;
  const blade = pivot(wrist, 0, -0.065, 0.028);
  box(blade, 0, 0, -0.015, 0.06, 0.07, 0.279, 'joint', 0.6);
  for (let i = 0; i < 4; i++) box(blade, 0, 0, -0.122 + i * 0.057, 0.067, 0.075, 0.018, 'metal');
  box(blade, 0, 0, -0.161, 0.086, 0.095, 0.055, 'secondary', 0.55);
  box(blade, 0, 0, 0.137, 0.378, 0.076, 0.091, 'metal', 0.68);
  for (const s of [-1, 1]) box(blade, s * 0.145, 0, 0.168, 0.075, 0.081, 0.087, 'armor', 0.55);
  box(blade, 0, 0, 0.176, 0.137, 0.103, 0.108, 'secondary', 0.57);
  const end = enemy ? 1.46 : 1.52;
  // A ridged, asymmetric steel blade with a narrow luminous cutting edge.
  const rows = [
    [0.185, -0.087, 0.081, 0.043],
    [0.28, -0.151, 0.116, 0.048],
    [0.39, -0.143, 0.116, 0.041],
    [end - 0.235, -0.087, 0.081, 0.03],
    [end - 0.16, -0.076, 0.028, 0.024],
    [end, -0.065, -0.063, 0.001],
  ];
  for (let j = 1; j < rows.length; j++) {
    const [z0, l0, r0, h0] = rows[j - 1],
      [z1, l1, r1, h1] = rows[j];
    for (const q of [-1, 1]) {
      face(
        blade,
        [
          [l0, 0, z0],
          [l1, 0, z1],
          [-0.026, h1 * q, z1],
          [-0.026, h0 * q, z0],
        ],
        'steel',
      );
      face(
        blade,
        [
          [-0.026, h0 * q, z0],
          [-0.026, h1 * q, z1],
          [r1, 0, z1],
          [r0, 0, z0],
        ],
        'edge',
      );
      const stripe0 = lerp(l0, -0.026, 0.26),
        stripe1 = lerp(l1, -0.026, 0.26);
      face(
        blade,
        [
          [l0, 0, z0],
          [l1, 0, z1],
          [stripe1, h1 * q * 0.26 + 0.0008 * q, z1],
          [stripe0, h0 * q * 0.26 + 0.0008 * q, z0],
        ],
        'glow',
        true,
      );
    }
  }
  for (let i = 0; i < 3; i++) {
    const z = 0.305 + i * 0.052,
      y = 0.049 - i * 0.002;
    face(
      blade,
      [
        [-0.05, y, z],
        [0.022, y - 0.005, z + 0.011],
        [0.003, y - 0.003, z + 0.027],
        [-0.056, y, z + 0.017],
      ],
      'joint',
    );
  }
  return { base: pivot(blade, 0, 0, 0.144), tip: pivot(blade, -0.064, 0, end) };
}

const qFrom = (dir) => new THREE.Quaternion().setFromUnitVectors(down, dir.clone().normalize());
function orientLimb(limb, upperDir, lowerDir, handOrientation) {
  const upperRotation = qFrom(upperDir),
    lowerRotation = qFrom(lowerDir);
  limb.upper.quaternion.copy(upperRotation);
  limb.lower.quaternion.copy(upperRotation).invert().multiply(lowerRotation);
  limb.end.quaternion.copy(lowerRotation).invert().multiply(handOrientation);
}

// Two-link IK holds wrists on the hilt and feet under the moving chassis.
function reach(limb, target, bend, endOrientation) {
  if (!limb.attached) return;
  const { a, b } = limb;
  const dir = target.clone().normalize();
  const length = clamp(target.length(), Math.abs(a - b) + 0.001, a + b - 0.001);
  const along = (a * a - b * b + length * length) / (2 * length);
  bend.addScaledVector(dir, -bend.dot(dir)).normalize();
  const upper = dir
    .clone()
    .multiplyScalar(along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
  const lower = dir.multiplyScalar(length).sub(upper);
  orientLimb(limb, upper, lower, endOrientation);
}

function worldPoint(node) {
  return node.getWorldPosition(v());
}
function smoothMotor(motor, target, response, dt) {
  // Exact critically damped step; a slow frame cannot explode the joint.
  const offset = motor.value - target,
    omega = response,
    fade = Math.exp(-omega * dt);
  const change = (motor.velocity + omega * offset) * dt;
  motor.value = target + (offset + change) * fade;
  motor.velocity = (motor.velocity - omega * change) * fade;
  return motor.value;
}

// The disabled chassis is a particle rig with fixed-length struts. Constraints
// couple the hips, shoulders and limbs and resolve their contacts with the pad.
function ragdollRig(frame, hips, spine, head, limbs, side) {
  const point = (node, offset = v()) => frame.worldToLocal(node.localToWorld(offset));
  const particles = [],
    links = [],
    joints = new Map();
  function particle(position, radius) {
    const p = { p: position, old: position.clone().add(v(0.002 * side, -0.006, 0.012)), r: radius };
    particles.push(p);
    return p;
  }
  function link(a, b) {
    links.push({ a, b, length: a.p.distanceTo(b.p) });
  }
  const hip = particle(point(hips), 0.13);
  const shoulder = particle(point(spine, v(0, 0.478, 0)), 0.18);
  const headPoint = particle(point(head, v(0, 0.14, 0)), 0.15);
  const hipL = particle(point(hips, v(0.158, 0, 0)), 0.1),
    hipR = particle(point(hips, v(-0.158, 0, 0)), 0.1);
  const armL = particle(point(spine, v(0.328, 0.478, 0)), 0.12),
    armR = particle(point(spine, v(-0.328, 0.478, 0)), 0.12);
  const pelvis = [hip, hipL, hipR],
    chest = [shoulder, armL, armR];
  for (const a of pelvis) for (const b of chest) link(a, b);
  link(hip, hipL);
  link(hip, hipR);
  link(hipL, hipR);
  link(armL, armR);
  link(shoulder, armL);
  link(shoulder, armR);
  chest.forEach((p) => link(p, headPoint));
  for (const limb of Object.values(limbs)) {
    if (!limb.attached) continue;
    const start = limb.arm ? (limb.sign === 1 ? armL : armR) : limb.sign === 1 ? hipL : hipR;
    const middle = particle(point(limb.lower), limb.arm ? 0.084 : 0.105);
    const end = particle(point(limb.end), limb.arm ? 0.073 : 0.093);
    link(start, middle);
    link(middle, end);
    joints.set(limb, { start, middle, end });
  }
  let accumulator = 0;
  const fixed = 1 / 90;
  return function advance(dt) {
    accumulator += Math.min(0.06, dt);
    while (accumulator >= fixed) {
      accumulator -= fixed;
      for (const p of particles) {
        const velocity = p.p.clone().sub(p.old).multiplyScalar(0.991);
        p.old.copy(p.p);
        p.p.add(velocity);
        p.p.y -= 14.5 * fixed * fixed;
      }
      for (let j = 0; j < 6; j++) {
        for (const { a, b, length } of links) {
          const delta = b.p.clone().sub(a.p),
            distance = delta.length() || 0.0001;
          delta.multiplyScalar((0.5 * (distance - length)) / distance);
          a.p.add(delta);
          b.p.sub(delta);
        }
        for (const p of particles) {
          if (p.p.y < p.r) {
            p.p.y = p.r;
            p.old.x = lerp(p.old.x, p.p.x, 0.13);
            p.old.z = lerp(p.old.z, p.p.z, 0.13);
          }
        }
      }
    }
    const yAxis = shoulder.p.clone().sub(hip.p).normalize();
    const xAxis = armL.p.clone().sub(armR.p).normalize();
    const zAxis = xAxis.clone().cross(yAxis).normalize();
    xAxis.copy(yAxis).cross(zAxis).normalize();
    const torsoQ = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis),
    );
    hips.position.copy(hip.p);
    hips.quaternion.copy(torsoQ);
    spine.rotation.set(0, 0, 0);
    head.rotation.set(0.12, -0.12 * side, 0.19 * side);
    const invTorso = torsoQ.clone().invert();
    for (const [limb, { start, middle, end }] of joints) {
      if (!limb.attached) continue;
      const upper = middle.p.clone().sub(start.p).applyQuaternion(invTorso);
      const lower = end.p.clone().sub(middle.p).applyQuaternion(invTorso);
      orientLimb(limb, upper, lower, qFrom(lower));
    }
  };
}

export function createFighter(scene, team, overPlatform = () => true, flanker = false) {
  const player = team === 'player';
  const palette = player
    ? {
        armor: '#c1d3d8',
        light: '#e7f2ee',
        secondary: '#426371',
        joint: '#192b35',
        metal: '#768c98',
        glow: '#53ffe9',
        steel: '#a1b8c4',
        edge: '#e7fcf7',
        hot: '#b8ffed',
      }
    : {
        armor: flanker ? '#586375' : '#a7472c',
        light: flanker ? '#c7884f' : '#d86b3e',
        secondary: '#424751',
        joint: '#282932',
        metal: '#777d81',
        glow: '#ffa331',
        steel: '#9699a4',
        edge: '#f3d0a4',
        hot: '#ff931d',
      };
  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    metalness: 0.31,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const glow = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const root = pivot(scene),
    frame = pivot(root);
  root.name = player ? 'Vanguard' : 'Raider';
  frame.scale.setScalar(1.16);
  const hips = pivot(frame, 0, 0.928, 0),
    spine = pivot(hips, 0, 0.116, 0),
    head = pivot(spine, 0, 0.632, 0);
  const g = armorBuilder([metal, glow], palette);
  addBody(g, hips, spine, head, player);
  const limbs = {
    rightArm: makeLimb(g, spine, -1, true, !player),
    leftArm: makeLimb(g, spine, 1, true, !player),
    rightLeg: makeLimb(g, hips, -1, false, !player),
    leftLeg: makeLimb(g, hips, 1, false, !player),
  };
  const sword = createBlade(g, limbs.rightArm.end, !player);
  g.finish();
  const motor = (value) => ({ value, velocity: 0 });
  const motors = {
    swing: motor(0),
    guard: motor(0),
    lean: motor(0),
    speed: motor(0),
    hit: motor(0),
    lift: motor(0),
  };
  const detached = [];
  let rag = null,
    elapsed = 0;

  function looseParts(dt) {
    for (const part of detached) {
      if (part.resting) continue;
      const { node, velocity, spin, limb } = part;
      if (part.bend) {
        part.age += dt;
        const fold = Math.sin(part.age * 7.5) * 0.46 * Math.exp(-part.age * 2.4);
        limb.lower.quaternion
          .copy(part.bend)
          .multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), fold));
      }
      velocity.y -= 10.9 * dt;
      node.position.addScaledVector(velocity, dt);
      if (node.position.y < -14) {
        part.resting = true;
        node.visible = false;
        continue;
      }
      const spinRate = spin.length();
      if (spinRate > 0.01)
        node.quaternion.premultiply(
          new THREE.Quaternion().setFromAxisAngle(spin.clone().normalize(), spinRate * dt),
        );
      const probes = [
        worldPoint(node).y - 0.1,
        worldPoint(limb.lower).y - 0.105,
        worldPoint(limb.end).y - 0.105,
      ];
      if (limb === limbs.rightArm) probes.push(worldPoint(sword.tip).y - 0.018);
      const bottom = Math.min(...probes);
      if (bottom < 0 && overPlatform(node.position.x, node.position.z)) {
        node.position.y -= bottom;
        if (velocity.y < 0) velocity.y *= -0.24;
        const drag = Math.exp(-dt * 8);
        velocity.x *= drag;
        velocity.z *= drag;
        spin.multiplyScalar(drag);
        part.contacts += dt;
        if (part.contacts > 0.57 && velocity.lengthSq() < 0.065 && spin.lengthSq() < 0.17)
          part.resting = true;
      }
    }
  }
  function pose(state, delta = 1 / 60) {
    const dt = clamp(Number.isFinite(delta) ? delta : 1 / 60, 0, 0.067);
    elapsed += dt;
    root.position.set(state.x || 0, state.y || 0, state.z || 0);
    root.rotation.y = Number.isFinite(state.heading) ? state.heading : 0;
    looseParts(dt);
    if (state.dead) {
      if (!rag) rag = ragdollRig(frame, hips, spine, head, limbs, player ? 1 : -1);
      rag(dt);
      return;
    }
    rag = null;
    const swing = smoothMotor(motors.swing, clamp(state.swing || 0, -1, 1), 37, dt);
    const guard = smoothMotor(motors.guard, state.guard ? 1 : state.readyStance || 0, 16, dt);
    const lift = smoothMotor(motors.lift, state.lift || 0, 29, dt);
    const speed = smoothMotor(motors.speed, clamp(Math.abs(state.speed || 0) / 3.4, 0, 1.4), 14, dt);
    const lean = smoothMotor(motors.lean, clamp(state.lean || 0, -1, 1), 11, dt);
    const recoil = smoothMotor(motors.hit, clamp(state.hit || 0, 0, 1), 24, dt);
    const fall = clamp(state.fall || 0, 0, 1);
    const phase = Number.isFinite(state.phase) ? state.phase : elapsed * 7;
    const idle = Math.sin(elapsed * 2.25 + (player ? 0.2 : 2.8));
    for (const limb of Object.values(limbs)) {
      if (!limb.attached && limb.upper.parent === spine) {
        const hanging = qFrom(v(limb.sign * 0.26, -1, 0.13 + 0.09 * Math.sin(phase)));
        limb.upper.quaternion.slerp(hanging, 1 - Math.exp(-dt * 9));
      }
    }
    const lostLegs = Number(!limbs.leftLeg.attached) + Number(!limbs.rightLeg.attached);
    const imbalance = Number(!limbs.leftLeg.attached) - Number(!limbs.rightLeg.attached);
    const lowered = lostLegs === 1 ? 0.16 : lostLegs === 2 ? 0.64 : 0;
    const bob = Math.abs(Math.cos(phase)) * (imbalance ? 0.081 : 0.014) * speed;
    const hipsY =
      0.935 -
      0.039 * speed -
      0.065 * guard -
      0.13 * fall +
      bob +
      0.006 * idle -
      lowered -
      0.055 * recoil;
    hips.position.set(0.024 * Math.cos(phase) * speed, hipsY, 0);
    hips.rotation.set(
      0.068 + 0.088 * speed + (state.pitch || 0) * recoil - 0.23 * fall,
      0.083 * Math.cos(phase) * speed + 0.095 * swing,
      -0.035 * speed * Math.sin(phase) -
        0.071 * lean +
        0.18 * fall +
        0.15 * imbalance +
        (state.roll || 0) * recoil,
    );
    spine.rotation.set(
      0.048 + 0.105 * speed - 0.16 * recoil - 0.1 * lift,
      0.24 * swing - 0.05 + 0.085 * Math.cos(phase) * speed,
      0.052 * lean - 0.095 * swing,
    );
    head.rotation.set(
      -0.075 - 0.12 * speed - 0.045 * guard + 0.14 * recoil,
      -0.17 * swing + 0.04 * Math.sin(elapsed * 0.8),
      -0.07 * lean,
    );
    const heading = state.heading || 0,
      pace = Math.max(1, state.speed || 0);
    const sideSpeed = ((state.vx || 0) * Math.cos(heading) - (state.vz || 0) * Math.sin(heading)) / pace;
    const forwardSpeed =
      ((state.vx || 0) * Math.sin(heading) + (state.vz || 0) * Math.cos(heading)) / pace;
    for (const leg of [limbs.leftLeg, limbs.rightLeg]) {
      const step = Math.sin(phase + (leg.sign === 1 ? 0 : Math.PI));
      const toeLift = Math.max(0, step) * speed;
      const stride = Math.cos(phase + (leg.sign === 1 ? 0 : Math.PI)) * 0.24 * speed;
      const target = v(
        leg.sign * (0.082 + 0.018 * guard) + stride * sideSpeed - 0.025 * Math.cos(phase) * speed,
        0.106 - hipsY + toeLift * 0.132 + Math.min(state.y || 0, 0.7) * 0.14,
        leg.sign * (player ? 0.098 : -0.09) + stride * forwardSpeed,
      );
      const foot = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0.12 * toeLift - 0.035, leg.sign * 0.115, -hips.rotation.z * 0.5, 'YXZ'),
      );
      reach(leg, target, v(leg.sign * 0.12, 0.1, 1), foot);
    }
    const activeGuard = guard * (1 - 0.62 * Math.abs(swing));
    const aim = typeof state.aim === 'number' ? clamp(state.aim, -1, 1) : 0;
    const yaw = -0.56 + 1.72 * swing + 0.12 * lean;
    const pitch =
      (player ? -0.04 : 0.12) +
      0.88 * activeGuard -
      0.46 * swing +
      0.49 * aim +
      0.13 * recoil +
      1.05 * lift;
    const bladeOrientation = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-pitch, yaw, -0.31 - 0.49 * swing, 'YXZ'),
    );
    const rightTarget = v(
      -0.092 + 0.39 * swing + 0.048 * activeGuard,
      -0.386 + 0.315 * activeGuard - 0.075 * swing + 0.023 * idle + 0.49 * lift,
      0.342 + 0.11 * Math.cos(swing * 1.63) - 0.047 * activeGuard - 0.17 * lift,
    );
    reach(limbs.rightArm, rightTarget, v(-1, -0.51, -0.66), bladeOrientation);
    const left = limbs.leftArm;
    const offHand = v(
      0.056 + 0.055 * speed,
      -0.442 + 0.024 * idle,
      0.225 - 0.1 * speed * Math.cos(phase),
    );
    if (!limbs.rightArm.attached && state.attack) {
      const blow = state.attack;
      const extension = Math.sin(Math.PI * clamp((blow.time - blow.wind) / blow.cut, 0, 1));
      offHand.set(0.05 - 0.21 * extension, -0.27 + 0.24 * extension, 0.19 + 0.53 * extension);
    }
    const support = limbs.rightArm.upper.position.clone().add(rightTarget).sub(left.upper.position);
    support.add(v(-0.014, -0.026, -0.12).applyQuaternion(bladeOrientation));
    const coupling = limbs.rightArm.attached
      ? clamp(0.15 + activeGuard * 0.85 + Math.abs(swing) * 0.51 + lift * 0.7, 0, 1)
      : 0;
    const offOrientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.34, -0.22, 0.31));
    reach(
      left,
      offHand.lerp(support, coupling),
      v(1, -0.45, -0.71),
      offOrientation.slerp(bladeOrientation, coupling),
    );
  }
  function detach(part, impulse = v(), section = 'upper') {
    const limb = limbs[part];
    if (!limb || !limb.attached) return false;
    limb.attached = false;
    const node = section === 'lower' ? limb.lower : limb.upper;
    const parent = node.parent,
      localPosition = node.position.clone();
    scene.attach(node);
    const velocity = v(impulse.x || 0, impulse.y || 0, impulse.z || 0);
    velocity.y = Math.max(velocity.y, 1.2);
    detached.push({
      node,
      parent,
      localPosition,
      limb,
      velocity,
      spin: v(limb.sign * 3.6, 2.9, -limb.sign * 4.3),
      bend: section === 'upper' ? limb.lower.quaternion.clone() : null,
      age: 0,
      contacts: 0,
      resting: false,
    });
    return true;
  }
  function targets() {
    const sites = [
      { part: 'head', point: head.localToWorld(v(0, 0.134, 0)), radius: 0.2 },
      { part: 'core', point: spine.localToWorld(v(0, 0.332, 0)), radius: 0.3 },
      { part: 'core', point: hips.localToWorld(v(0, 0.01, 0)), radius: 0.23 },
    ];
    for (const [part, l] of Object.entries(limbs)) {
      if (!l.attached) continue;
      sites.push({
        part,
        section: 'upper',
        point: l.upper.localToWorld(v(0, -l.a * 0.52, 0)),
        radius: l.arm ? 0.145 : 0.174,
      });
      sites.push({
        part,
        section: 'lower',
        point: l.lower.localToWorld(v(0, -l.b * 0.49, 0)),
        radius: l.arm ? 0.13 : 0.15,
      });
    }
    return sites;
  }
  function unarmedContact(base, tip) {
    if (limbs.leftArm.attached) {
      limbs.leftArm.lower.getWorldPosition(base);
      limbs.leftArm.end.localToWorld(tip.set(0, -0.11, 0.07));
    } else {
      spine.localToWorld(base.set(0, 0.31, 0));
      spine.localToWorld(tip.set(0, 0.43, 0.27));
    }
  }
  function reset() {
    for (const { limb, node, parent, localPosition } of detached) {
      parent.add(node);
      node.position.copy(localPosition);
      node.scale.setScalar(1);
      node.visible = true;
      limb.attached = true;
    }
    detached.length = 0;
    rag = null;
    elapsed = 0;
    for (const m of Object.values(motors)) {
      m.value = 0;
      m.velocity = 0;
    }
    pose({ x: root.position.x, y: root.position.y, z: root.position.z, heading: root.rotation.y }, 0);
  }
  function dispose() {
    for (const node of [root, ...detached.map((p) => p.node)]) {
      node.traverse((child) => child.geometry?.dispose());
      node.removeFromParent();
    }
    metal.dispose();
    glow.dispose();
  }
  pose({}, 0);
  return {
    root,
    pose,
    targets,
    unarmedContact,
    detach,
    reset,
    dispose,
    tip: () => worldPoint(sword.tip),
    hilt: () => worldPoint(sword.base),
  };
}
