import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Architectural miniatures based on the exterior photographs in Photo atlas.
// Local +Z faces the entrance. Batch stone, glass and lights separately so the
// interiors can light up at night without hundreds of individual draw calls.
export function buildLandmark(group: T.Group, id: string) {
  const stone: T.BufferGeometry[] = [],
    glazing: T.BufferGeometry[] = [],
    lamps: T.BufferGeometry[] = [];
  const chalk = 0xe9ebde,
    metal = 0xb8c9cd,
    granite = 0x586776,
    ash = 0xa99983;
  const sea = 0x397192,
    honey = 0xffd989,
    dark = 0x21394b;
  type Point = [number, number, number];
  function add(shape: T.BufferGeometry, color: number, batch = stone) {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    geo.deleteAttribute("uv");
    const tint = new T.Color(color);
    const colors = new T.BufferAttribute(
      new Float32Array(geo.attributes.position.count * 3),
      3,
    );
    for (let i = 0; i < colors.count; i++)
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    geo.setAttribute("color", colors);
    batch.push(geo);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    batch = stone,
  ) {
    add(new T.BoxGeometry(w, h, d).translate(x, y, z), color, batch);
  }
  function rod(a: Point, b: Point, r: number, color: number, batch = stone) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const mid = start.clone().lerp(end, 0.5);
    const axis = end.sub(start);
    const tube = new T.CylinderGeometry(r, r, axis.length(), 6);
    tube.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        axis.normalize(),
      ),
    );
    add(tube.translate(mid.x, mid.y, mid.z), color, batch);
  }

  if (id === "oceanarium") {
    // Scalloped blue canopy over the elliptical curtain wall.
    const tau = 2 * Math.PI;
    const edge = (angle: number, t: number): Point => [
      230 * t * Math.sin(angle),
      92 - 36 * t * t + 12 * Math.cos(8 * angle) * t ** 3,
      151 * t * Math.cos(angle),
    ];
    const shell = new T.PlaneGeometry(1, 1, 128, 16);
    const points = shell.getAttribute("position");
    for (let i = 0; i < points.count; i++) {
      points.setXYZ(
        i,
        ...edge((tau * (i % 129)) / 128, 1 - Math.floor(i / 129) / 16),
      );
    }
    shell.computeVertexNormals();
    add(shell, 0x1d7bc2, glazing);
    for (let i = 0; i < 128; i++) {
      const a = (i * tau) / 128,
        b = ((i + 1) * tau) / 128;
      rod(edge(a, 1), edge(b, 1), 2.75, chalk);
      if (i % 8 === 0) {
        for (let j = 1; j <= 6; j++)
          rod(edge(a, (j - 1) / 6), edge(a, j / 6), 0.54, metal);
      }
    }
    function oval(
      y: number,
      h: number,
      scale: number,
      color: number,
      batch = stone,
    ) {
      add(
        new T.CylinderGeometry(scale, scale, h, 80)
          .scale(230, 1, 151)
          .translate(0, y, 0),
        color,
        batch,
      );
    }
    oval(-24, 62, 1.05, ash);
    oval(-2, 6, 1.1, granite);
    box(0, 0, 208, 68, 2, 68, chalk);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 7; j++) {
        box(side * 38, 4, 181 + j * 9, 2, 8, 2, granite);
        box(side * 38, 8, 181 + j * 9, 2, 1.8, 2, honey, lamps);
      }
    }
    oval(8, 3, 1.04, chalk);
    oval(37, 56, 0.79, sea, glazing);
    for (let j = 0; j < 4; j++)
      oval(
        15 + j * 11,
        1,
        0.795,
        j === 1 ? honey : metal,
        j === 1 ? lamps : stone,
      );
    for (let i = 0; i < 64; i++) {
      const a = (i * tau) / 64;
      const x = 184 * Math.sin(a),
        z = 121 * Math.cos(a);
      rod([x, 9, z], [x, 63, z], 0.73, metal);
      if (i % 4 === 0) {
        const top = edge(a, 0.98);
        for (const sign of [-1, 1]) {
          const foot = a + sign * 0.17;
          rod([221 * Math.sin(foot), 9, 146 * Math.cos(foot)], top, 2.4, chalk);
        }
      }
    }
    box(0, 19, 129, 53, 21, 24, sea, glazing);
    box(0, 30, 133, 61, 3, 27, chalk);
    for (let i = -4; i <= 4; i++) box(i * 6, 19, 142, 0.9, 19, 1, metal);
    for (let i = 0; i < 9; i++)
      box(0, 8 - i, 150 + i * 3, 90 + i * 4, 2, 3.2, chalk);
    box(0, -17, 147, 114, 34, 73, ash);
  } else if (id === "mariinsky-stage") {
    // The fly tower and timber-clad stage house sit behind the glazed foyer.
    box(0, -18, 0, 158, 51, 159, granite);
    box(0, -2, 111, 125, 5, 34, ash);
    for (let i = -5; i <= 5; i++)
      box(i * 10, 0.65, 113, 0.35, 0.3, 29, granite);
    for (const side of [-1, 1]) {
      box(side * 56, 1, 113, 6, 3, 28, granite);
      box(side * 56, 3, 113, 5, 1.5, 26, 0x405b36);
      for (const z of [99, 125]) {
        box(side * 56, 8, z, 0.85, 16, 0.85, metal);
        box(side * 56, 16, z, 2, 3, 2, honey, lamps);
      }
    }
    box(0, 8, 0, 158, 3, 159, ash);
    box(0, 41, -26, 131, 64, 78, 0x93492b);
    for (let i = 0; i < 25; i++) {
      box(0, 13 + i * 2.4, -26, 132, 1, 79, i % 4 === 0 ? 0x6a2f21 : 0xae6541);
    }
    for (let i = 0; i < 4; i++) box(0, 21 + i * 14, -26, 133, 1, 80, metal);
    box(0, 78, -25, 67, 16, 53, granite);
    box(0, 86, -25, 69, 1.5, 55, metal);
    box(0, 40, 37, 129, 62, 48, sea, glazing);
    box(0, 72, 37, 134, 3, 53, chalk);
    for (let j = 0; j < 6; j++) {
      box(0, 15 + j * 10, 37, 130, 1, 50, granite);
      for (let i = -10; i <= 10; i++) {
        if ((i * 3 + j * 5) % 4 !== 0)
          box(5.96 * i, 19 + j * 9, 61.1, 4, 4, 0.3, 0xffcf80, lamps);
      }
    }
    for (let i = -22; i <= 22; i++) {
      box(
        2.94 * i,
        41,
        62.6,
        i % 5 === 0 ? 1.05 : 0.45,
        61,
        1.2,
        i % 5 === 0 ? chalk : metal,
      );
    }
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 17; i++)
        box(65.2 * sign, 41, 14 + 3 * i, 1.5, 61, 0.64, metal);
      box(sign * 65, 41, 13, 3, 65, 3, chalk);
      box(sign * 65, 41, 62, 3, 65, 3, chalk);
      for (let j = 0; j < 5; j++)
        box(65 * sign, 11, 65 + j * 3, 9, 3, 2, granite);
      for (let j = 0; j < 5; j++)
        box(sign * 39, 15, 68 - 2 * j, 2, 12, 1, metal);
    }
    box(0, 21, 68, 85, 2, 16, metal);
    box(0, 20, 76, 85, 0.8, 1, honey, lamps);
    for (let i = 0; i < 10; i++)
      box(0, -10 - i * 0.5, 81 + i * 2.3, 112 + i * 2, 40 - i, 2.4, ash);
  }
  const materials = [stone, glazing, lamps].map((batch, i) => {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: [0.75, 0.24, 0.42][i],
      metalness: [0.12, 0.18, 0.1][i],
    });
    if (batch.length) {
      const mesh = new T.Mesh(mergeGeometries(batch), material);
      mesh.scale.setScalar(0.001);
      mesh.rotation.y = -Math.PI * 0.75;
      mesh.castShadow = i === 0;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return material;
  });
  return (time: number) => {
    const night = time === 3;
    materials[0].emissive.setHex(night ? 0x11151e : 0);
    materials[1].emissive.setHex(night ? 0x083159 : 0x061625);
    materials[2].emissive.setHex(night ? 0xffbe66 : 0x342917);
  };
}
