import * as T from "three";

// West bank of Golden Horn. The quay is aligned with the commercial port;
// structures are illustrative, not a survey of individual cranes or cargo.
export function buildShipyard(scene: T.Scene): T.Vector3 {
  const quay = new T.Group();
  quay.position.set(-4.23, 0.032, -2.84);
  quay.rotation.y = -0.41;
  scene.add(quay);
  const matrices: T.Matrix4[] = [],
    colors: T.Color[] = [];
  const lights: T.Matrix4[] = [];
  const part = new T.Object3D();
  const axis = new T.Vector3(0, 1, 0),
    direction = new T.Vector3();
  const steel = 0x304656,
    red = 0xcc3f27,
    cream = 0xf6e2bf;
  const black = 0x162638,
    amber = 0xffb441;
  function submit(color: number) {
    part.updateMatrix();
    if (color === -1) lights.push(part.matrix.clone());
    else {
      matrices.push(part.matrix.clone());
      colors.push(new T.Color(color));
    }
  }
  function box(
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    part.position.set(x, y, z);
    part.quaternion.identity();
    part.scale.set(w, h, d);
    submit(color);
  }
  function rod(
    color: number,
    size: number,
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    w: number,
  ) {
    direction.set(u - x, v - y, w - z);
    part.position.set((x + u) / 2, (y + v) / 2, (z + w) / 2);
    part.scale.set(size, direction.length(), size);
    part.quaternion.setFromUnitVectors(axis, direction.normalize());
    submit(color);
  }

  // Concrete revetment, fenders, rail tracks and service lanes.
  box(0x616d70, -0.21, -0.036, 0, 0.21, 0.07, 0.618);
  for (const z of [-0.22, 0, 0.22]) {
    box(cream, -0.195, 0.017, z, 0.09, 0.036, 0.16);
    box(steel, -0.195, 0.037, z, 0.099, 0.005, 0.169);
    for (let i = -3; i <= 3; i++)
      box(steel, -0.149, 0.013, z + i * 0.021, 0.003, 0.026, 0.015);
  }
  box(0x737d80, 0.018, -0.028, 0, 0.26, 0.056, 0.62);
  box(0xd0c8b3, 0.146, -0.004, 0, 0.006, 0.009, 0.62);
  for (const x of [0.051, 0.129]) box(steel, x, 0.001, 0, 0.003, 0.002, 0.614);
  for (let i = 0; i < 30; i++) {
    const z = i * 0.02 - 0.29;
    box(black, 0.149, -0.016, z, 0.006, 0.027, 0.009);
    box(i % 2 ? amber : black, 0.149, -0.002, z, 0.002, 0.005, 0.02);
    box(cream, 0.026, 0.0003, z, 0.0015, 0.0006, 0.011);
    if (i % 3 === 0) box(amber, 0.14, 0.003, z, 0.006, 0.006, 0.006);
  }
  const paint = [
    0x286386, 0xc55837, 0x317669, 0xbc3c23, 0xcbc8ae, 0x42618d, 0xc88639,
  ];
  // Fixed packing pattern so the same stacks appear on every visit.
  for (let row = 0; row < 6; row++) {
    const x = 0.004 - row * 0.017 - (row >= 3 ? 0.014 : 0);
    for (let slot = 0; slot < 15; slot++) {
      const z = (slot - 7) * 0.039;
      if (slot % 5 === 4) continue;
      const count = 1 + ((slot * 13 + row * 7 + row * slot) % 3);
      for (let layer = 0; layer < count; layer++) {
        const color = paint[(slot * 9 + row * 4 + layer * 11) % paint.length];
        box(color, x, 0.0056 + layer * 0.011, z, 0.015, 0.0106, 0.035);
      }
    }
  }

  // Ship-to-shore cranes. A-frame stays support the cantilever trusses.
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.151;
    const frame = i === 3 ? 0x29748c : red;
    const top = 0.123;
    const trolley = [0.176, 0.215, 0.105, 0.167][i];
    for (const side of [-1, 1]) {
      const foot = z + side * 0.033,
        head = z + side * 0.012;
      for (const x of [0.051, 0.129]) {
        box(black, x, 0.006, foot, 0.012, 0.008, 0.024);
        box(frame, x, 0.014, foot, 0.015, 0.009, 0.029);
        rod(frame, 0.009, x, 0.014, foot, x, top, head);
        rod(
          frame,
          0.0045,
          x,
          0.058,
          z + side * 0.024,
          x,
          0.112,
          z - side * 0.01,
        );
      }
      rod(
        frame,
        0.006,
        0.051,
        0.056,
        z + side * 0.025,
        0.129,
        0.056,
        z + side * 0.025,
      );
      rod(frame, 0.004, 0.051, 0.056, z + side * 0.025, 0.129, top, head);
      rod(frame, 0.004, 0.129, 0.056, z + side * 0.025, 0.051, top, head);
      box(frame, 0.09, 0.019, foot, 0.09, 0.007, 0.008);
      rod(frame, 0.007, 0.129, top, head, 0.127, 0.211, head);
      rod(frame, 0.006, 0.076, top, head, 0.127, 0.211, head);
      rod(steel, 0.0019, 0.127, 0.21, head, -0.025, top + 0.011, head);
      for (const tip of [0.217, 0.278])
        rod(steel, 0.0017, 0.127, 0.21, head, tip, top + 0.011, head);
      box(frame, 0.124, top - 0.003, head, 0.326, 0.006, 0.006);
      box(frame, 0.124, top + 0.011, head, 0.326, 0.004, 0.004);
      for (let j = 0; j < 20; j++) {
        const x = -0.039 + 0.0163 * j;
        rod(
          j > 15 ? cream : frame,
          0.002,
          x,
          top + (j % 2 ? 0.011 : 0),
          head,
          x + 0.0163,
          top + (j % 2 ? 0 : 0.011),
          head,
        );
      }
      box(-1, 0.285, top + 0.012, head, 0.004, 0.003, 0.004);
    }
    box(frame, 0.127, 0.21, z, 0.011, 0.008, 0.035);
    box(-1, 0.127, 0.216, z, 0.005, 0.004, 0.005);
    box(cream, 0.012, top + 0.017, z, 0.05, 0.024, 0.036);
    box(steel, 0.012, top + 0.029, z, 0.055, 0.003, 0.039);
    box(steel, -0.026, top - 0.01, z, 0.026, 0.027, 0.035);
    box(amber, trolley, top - 0.008, z, 0.023, 0.009, 0.032);
    box(black, trolley, top - 0.02, z + 0.011, 0.012, 0.014, 0.011);
    box(cream, trolley, top - 0.026, z + 0.011, 0.014, 0.004, 0.013);
    const y = [0.069, 0.048, 0.095, 0.082][i];
    for (const side of [-1, 1])
      rod(
        black,
        0.0012,
        trolley,
        top - 0.012,
        z + side * 0.009,
        trolley,
        y,
        z + side * 0.014,
      );
    box(amber, trolley, y, z, 0.014, 0.004, 0.033);
    if (i === 1 || i === 3)
      box(paint[i + 1], trolley, y - 0.008, z, 0.015, 0.011, 0.035);
  }

  // One draw for the steelwork and cargo, one for the navigation lights.
  const cube = new T.BoxGeometry();
  const hardware = new T.InstancedMesh(
    cube,
    new T.MeshStandardMaterial({ roughness: 0.72 }),
    matrices.length,
  );
  const signals = new T.InstancedMesh(
    cube,
    new T.MeshBasicMaterial({ color: 0xffdd94 }),
    lights.length,
  );
  matrices.forEach((m, i) => {
    hardware.setMatrixAt(i, m);
    hardware.setColorAt(i, colors[i]);
  });
  lights.forEach((m, i) => signals.setMatrixAt(i, m));
  hardware.castShadow = hardware.receiveShadow = true;
  quay.add(hardware, signals);
  return quay.localToWorld(new T.Vector3(0.088, 0.084, 0));
}
