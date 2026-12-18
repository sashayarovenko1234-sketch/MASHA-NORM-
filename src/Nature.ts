import * as T from "three";

// The height field, including the submerged triangles, is shared with the
// harbour. Distances in this module use the harbour's kilometre grid.
const width = 28.58;
const cell = width / 320;

type Ring = [height: number, radius: number, shade: number];

// Model irregular, interleaved whorls. Vertex shading keeps the undersides of
// the branches dark, even where directional shadows are unavailable.
function profile(rings: Ring[], sides: number, roughness: number) {
  const shape = new T.BufferGeometry();
  const vertices: number[] = [];
  const indices: number[] = [];
  const shades: number[] = [];
  let previous = 0;
  rings.forEach(([height, radius, shade], layer) => {
    const start = vertices.length / 3;
    for (let j = 0; j < (radius ? sides : 1); j++) {
      const angle = (j * Math.PI * 2) / sides + layer * 0.41;
      const noise = Math.sin(j * 17 + layer * 9) * roughness;
      const r = radius * (1 + noise);
      vertices.push(
        Math.cos(angle) * r,
        height + noise * radius * 0.6,
        Math.sin(angle) * r,
      );
      shades.push(shade * (1 + noise));
    }
    if (layer > 0) {
      for (let j = 0; j < sides; j++) {
        const next = (j + 1) % sides;
        if (radius)
          indices.push(
            previous + j,
            start + j,
            previous + next,
            previous + next,
            start + j,
            start + next,
          );
        else indices.push(previous + j, start, previous + next);
      }
    }
    previous = start;
  });
  shape.setIndex(indices);
  shape.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  shape.setAttribute(
    "color",
    new T.Float32BufferAttribute(
      shades.flatMap((v) => [v, v, v]),
      3,
    ),
  );
  shape.computeVertexNormals();
  return shape;
}

export function buildNature(
  scene: T.Scene,
  data: Uint8ClampedArray,
  elevation: (x: number, z: number) => number,
  excluded: (x: number, z: number) => boolean,
  landmarks: T.Vector3[],
) {
  let seed = 8143;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const transform = new T.Object3D();
  const tint = new T.Color();
  function batch(
    geometry: T.BufferGeometry,
    capacity: number,
    palette: number[][],
  ) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshLambertMaterial({ vertexColors: true }),
      capacity,
    );
    const colors = palette.map((row) => row.map((hex) => new T.Color(hex)));
    const variation: number[] = [];
    mesh.count = 0;
    mesh.receiveShadow = mesh.castShadow = true;
    scene.add(mesh);
    return {
      add(
        x: number,
        y: number,
        z: number,
        r: number,
        h: number,
        depth: number,
        angle: number,
      ) {
        if (mesh.count >= capacity) return;
        transform.position.set(x, y, z);
        transform.rotation.y = angle;
        transform.scale.set(r, h, depth);
        transform.updateMatrix();
        mesh.setMatrixAt(mesh.count++, transform.matrix);
        variation.push(random());
      },
      paint(season: number) {
        const row = colors[season];
        for (let i = 0; i < mesh.count; i++) {
          const k = variation[i] * (row.length - 1);
          tint.copy(row[Math.floor(k)]).lerp(row[Math.ceil(k)], k % 1);
          mesh.setColorAt(i, tint);
        }
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      },
    };
  }
  const pine = batch(
    profile(
      [
        [-0.15, 0.12, 0.17],
        [0.17, 0.12, 0.2],
        [0.2, 1, 0.4],
        [0.53, 0.39, 0.83],
        [0.5, 0.74, 0.56],
        [1, 0, 1.3],
      ],
      4,
      0.15,
    ),
    3300,
    [
      [0x234d41, 0x679460],
      [0x153e36, 0x517553],
      [0x24493e, 0x667046],
      [0x53727a, 0xe4f0f3],
    ],
  );
  const broadleaf = batch(
    profile(
      [
        [-0.22, 0.11, 0.14],
        [0.24, 0.11, 0.23],
        [0.41, 0.84, 0.42],
        [0.69, 1, 0.78],
        [0.91, 0.54, 1.03],
        [1, 0, 1.18],
      ],
      5,
      0.22,
    ),
    5600,
    [
      [0x489066, 0x91b85f, 0xe5c9b8],
      [0x25543b, 0x548149, 0x799955],
      [0x963c1c, 0xcd6025, 0xe2a336, 0xf2bd55],
      [0x72838a, 0xc0d1db, 0xf3f7fa],
    ],
  );
  const rocks = batch(
    profile(
      [
        [-0.8, 1, 0.22],
        [0.48, 0.88, 0.64],
        [0.9, 0.52, 0.92],
        [1, 0, 1.08],
      ],
      5,
      0.26,
    ),
    3300,
    [
      [0x474d51, 0xa69e8c],
      [0x4c4946, 0xb7af97],
      [0x554942, 0xb29b87],
      [0x818893, 0xe3ebee],
    ],
  );

  function pixel(x: number, z: number) {
    return (
      4 *
      (Math.floor((x / width + 0.5) * 1024) +
        1024 * Math.floor((z / width + 0.5) * 1024))
    );
  }
  // Keep the entrance paths open and cluster plantings around the plazas.
  landmarks.forEach((v, index) => {
    const ocean = index === 0;
    for (let i = 0; i < 165; i++) {
      const a = i * 2.39996;
      const r = (ocean ? 0.255 : 0.126) + random() * (ocean ? 0.16 : 0.085);
      const x = v.x + r * Math.cos(a),
        z = v.z + r * Math.sin(a);
      if (
        x < v.x &&
        z < v.z &&
        Math.abs(x - v.x - z + v.z) < (ocean ? 0.106 : 0.076)
      )
        continue;
      const y = elevation(x, z);
      if (y < 0.012) continue;
      const height = (0.018 + 0.026 * random()) * (ocean ? 1 : 0.64);
      const radius = 0.37 * height;
      (i % 3 ? broadleaf : pine).add(x, y, z, radius, height, radius, a);
    }
  });
  // Small groves instead of a uniform scatter. Avoid street pixels,
  // engineered embankments and the bespoke buildings' footprints.
  let planted = 0;
  for (let n = 0; n < 25000 && planted < 8600; n++) {
    const cx = random() * 16 - 9,
      cz = random() * 19 - 11;
    const forest = random() < 0.37;
    const anchor = pixel(cx, cz);
    if (data[anchor + 1] < 190) continue;
    for (let i = 0; i < 6; i++) {
      const x = cx + random() * 0.15 - 0.075,
        z = cz + random() * 0.15 - 0.075;
      const p = pixel(x, z);
      if (data[p + 1] < 180 || data[p + 2] > 5 || excluded(x, z)) continue;
      const y = elevation(x, z);
      if (y < 0.03) continue;
      const conifer = random() < 0.85 ? forest : !forest;
      const h = (0.022 + random() * 0.04) * (conifer ? 1.18 : 1);
      const r = h * (conifer ? 0.26 : 0.42);
      (conifer ? pine : broadleaf).add(
        x,
        y,
        z,
        r,
        h,
        r * (0.82 + random() * 0.28),
        random() * 6.28,
      );
      planted++;
    }
  }

  // Intersect mesh edges with sea level and follow the slope of each bank.
  // High bluffs get outcrops; gentle slopes get low boulders.
  function bank(x: number, z: number, dx: number, dz: number, y: number) {
    const offshore = elevation(x + dx, z + dz);
    if (offshore >= 0) return;
    const fraction = y / (y - offshore);
    const a = x + dx * fraction,
      b = z + dz * fraction;
    const angle = Math.atan2(dz, dx);
    for (let i = 0; i < 3; i++) {
      const drift = (random() - 0.5) * cell;
      const u = a - drift * Math.sin(angle),
        v = b + drift * Math.cos(angle);
      if (excluded(u, v)) continue;
      const h = Math.min(0.09, 0.007 + y * (0.25 + random() * 0.65));
      const ground = elevation(u, v);
      if (ground < -0.035 || ground > h) continue;
      rocks.add(
        u,
        ground * 0.35,
        v,
        0.014 + random() * 0.018,
        h,
        0.017 + random() * 0.031,
        random() * 0.8 - angle,
      );
    }
  }
  for (let j = 40; j < 280; j++)
    for (let i = 40; i < 280; i++) {
      const x = (i - 160) * cell,
        z = (j - 160) * cell;
      const y = elevation(x, z);
      if (y <= 0) continue;
      const p = pixel(x, z);
      if (data[p + 2] > 10 || (data[p + 1] < 150 && y < 0.044)) continue;
      bank(x, z, cell, 0, y);
      bank(x, z, -cell, 0, y);
      bank(x, z, 0, cell, y);
      bank(x, z, 0, -cell, y);
    }
  let previous = -1;
  return (season: number) => {
    if (season === previous) return;
    previous = season;
    for (const group of [pine, broadleaf, rocks]) group.paint(season);
  };
}
