import * as T from "three";

// Bridge local +X follows the roadway. Deck heights and angles match the
// moving traffic, water reflection planes and V6 underpass.
export function buildBridge(
  group: T.Group,
  golden: boolean,
): (time: number) => void {
  const span = golden ? 0.8 : 1.53;
  const deck = golden ? 0.155 : 0.175;
  const crown = golden ? 0.47 : 0.68;
  const length = span * 1.72;
  group.rotation.y = golden ? Math.PI / 2 : 0.73;

  const transform = new T.Object3D();
  const up = new T.Vector3(0, 1, 0);
  const delta = new T.Vector3();
  type Piece = { matrix: T.Matrix4; color: number };
  const frame: Piece[] = [],
    lamps: Piece[] = [],
    towers: Piece[] = [];
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    batch = frame,
  ) {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.quaternion.identity();
    transform.updateMatrix();
    batch.push({ matrix: transform.matrix.clone(), color });
  }
  function strut(
    color: number,
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
    width: number,
    depth = width,
    batch = frame,
  ) {
    delta.set(u - x, v - y, w - z);
    transform.position.set((x + u) / 2, (y + v) / 2, (z + w) / 2);
    transform.scale.set(width, delta.length(), depth);
    transform.quaternion.setFromUnitVectors(up, delta.normalize());
    transform.updateMatrix();
    batch.push({ matrix: transform.matrix.clone(), color });
  }
  const steel = 0x465762,
    stone = 0xd4cfc3,
    white = 0xe6e1d4,
    dark = 0x2b3946;
  const gold = 0xffb259;
  const edges = [-1, 1];
  // Closed steel girder, concrete edge walkways and underside ribs.
  box(steel, 0, deck - 0.009, 0, length, 0.012, 0.075);
  box(dark, 0, deck - 0.017, 0, length, 0.004, 0.055);
  box(0x41494f, 0, deck - 0.0016, 0, length, 0.0032, 0.07);
  box(stone, 0, deck + 0.0018, 0, length, 0.0036, 0.003);
  for (const s of edges) {
    box(steel, 0, deck - 0.017, s * 0.022, length, 0.009, 0.003);
    box(stone, 0, deck - 0.002, s * 0.038, length, 0.009, 0.007);
    box(steel, 0, deck + 0.005, s * 0.04, length, 0.0014, 0.0014);
    box(gold, 0, deck - 0.005, s * 0.0417, length, 0.0018, 0.0008, lamps);
    for (const z of [0.004, 0.032])
      box(white, 0, deck + 0.00025, s * z, length, 0.0005, 0.001);
  }
  const panels = Math.round(length / 0.044);
  const pitch = length / panels;
  for (let i = 0; i < panels; i++) {
    const x = (i + 0.5) * pitch - length / 2;
    box(steel, x, deck - 0.018, 0, 0.002, 0.005, 0.07);
    for (const s of edges) {
      box(steel, x, deck + 0.003, s * 0.04, 0.0012, 0.004, 0.0012);
      box(white, x, deck + 0.00025, s * 0.016, 0.016, 0.0005, 0.001);
    }
    if (i % 2 === 0) {
      box(steel, x, deck + 0.014, 0, 0.0017, 0.028, 0.0017);
      box(steel, x, deck + 0.028, 0, 0.0016, 0.0016, 0.018);
      for (const s of edges)
        box(0xffe6a3, x, deck + 0.027, s * 0.009, 0.004, 0.002, 0.006, lamps);
    }
  }

  // The thin line overlay keeps the fan perceptible beyond the distance
  // where individual 3D stays are smaller than a pixel.
  const cables: number[] = [],
    colors: number[] = [];
  const tint = new T.Color();
  for (const s of edges) {
    const x = (s * span) / 2;
    const foot = golden ? 0.019 : 0.092,
      head = golden ? 0.105 : 0.011;
    const spread = (height: number) =>
      T.MathUtils.lerp(foot, head, height / crown);
    box(0x657077, x, 0.006, 0, 0.08, 0.037, 2 * foot + 0.073);
    box(stone, x, 0.028, 0, 0.068, 0.011, 2 * foot + 0.065);
    box(stone, x, deck - 0.031, 0, 0.04, 0.019, 2 * spread(deck) + 0.023);
    box(steel, x, deck - 0.02, 0, 0.036, 0.006, 0.073);
    if (!golden) {
      box(white, x, crown - 0.064, 0, 0.019, 0.128, 0.024, towers);
      box(
        stone,
        x,
        crown * 0.6,
        0,
        0.023,
        0.013,
        spread(crown * 0.6) * 2,
        towers,
      );
    }
    // Approach viaduct piers outside the navigation channel.
    for (const fraction of [0.74, 0.847]) {
      const px = s * span * fraction;
      box(stone, px, deck - 0.034, 0, 0.022, 0.017, 0.081);
      for (const e of edges)
        box(0xbab8ae, px, deck / 2 - 0.022, e * 0.022, 0.019, deck, 0.017);
    }
    for (const e of edges) {
      // Three tapering stages, with a darker inset face and crown beacon.
      const heights = [0.033, deck, crown * 0.65, crown];
      for (let j = 0; j < 3; j++) {
        const a = heights[j],
          b = heights[j + 1];
        const w = [0.042, 0.031, 0.023][j],
          d = [0.032, 0.023, 0.018][j];
        strut(white, x, a, e * spread(a), x, b, e * spread(b), w, d, towers);
        strut(
          0xb6b8b2,
          x,
          a,
          e * (spread(a) + d * 0.5),
          x,
          b,
          e * (spread(b) + d * 0.5),
          w * 0.42,
          0.001,
          towers,
        );
      }
      box(steel, x, crown, e * head, 0.024, 0.004, 0.02);
      box(0xff5338, x, crown + 0.004, e * head, 0.007, 0.006, 0.007, lamps);
      for (const direction of edges) {
        const stays = golden ? 12 : 21;
        const reach = direction === s ? 0.345 : 0.482;
        for (let j = 0; j < stays; j++) {
          const t = j / (stays - 1);
          const y = T.MathUtils.lerp(
            crown * (golden ? 0.675 : 0.63),
            crown - 0.013,
            t,
          );
          const z = e * spread(y);
          const anchor =
            x + direction * span * T.MathUtils.lerp(0.056, reach, t);
          const color = golden
            ? 0xf9eed6
            : t < 0.33
              ? 0xd4473c
              : t < 0.67
                ? 0x4278cd
                : 0xfaf6ee;
          strut(color, x, y, z, anchor, deck + 0.002, e * 0.037, 0.0011);
          box(steel, anchor, deck + 0.004, e * 0.037, 0.005, 0.007, 0.005);
          cables.push(x, y, z, anchor, deck + 0.002, e * 0.037);
          tint.set(color);
          colors.push(tint.r, tint.g, tint.b, tint.r, tint.g, tint.b);
        }
      }
    }
  }
  const lines = new T.BufferGeometry();
  lines.setAttribute("position", new T.Float32BufferAttribute(cables, 3));
  lines.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const stays = new T.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  group.add(new T.LineSegments(lines, stays));

  function batch(pieces: Piece[], material: T.Material, shadow: boolean) {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      material,
      pieces.length,
    );
    pieces.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.receiveShadow = mesh.castShadow = shadow;
    group.add(mesh);
  }
  const concrete = new T.MeshLambertMaterial();
  const fixtures = new T.MeshBasicMaterial();
  batch(frame, new T.MeshLambertMaterial(), true);
  batch(towers, concrete, true);
  batch(lamps, fixtures, false);
  return (time: number) => {
    concrete.emissive.set(time === 3 ? (golden ? 0xb7864f : 0x7197c2) : 0);
    fixtures.color.setScalar([0.85, 0.56, 1, 1.7][time]);
    stays.opacity = time === 3 ? 0.8 : 0.58;
  };
}
