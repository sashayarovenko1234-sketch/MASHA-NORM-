import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import "./port-models.css";

const subjects = [
  [
    "Tokarevsky Lighthouse",
    "A white tower with a red lantern stands at the water’s edge on Tokarevsky Spit.",
  ],
  [
    "Russky Bridge",
    "Fans of cables reach from twin pylons to the deck high above the Eastern Bosphorus.",
  ],
  [
    "Vladivostok Funicular",
    "Two cars in red and blue pass each other on the steep slope of Eagle’s Nest Hill.",
  ],
  [
    "Railway Station",
    "Arched windows and steep roofs mark the Pacific terminus of the Trans-Siberian Railway.",
  ],
  [
    "Primorsky Aquarium",
    "A broad shell-shaped roof rises above the waterfront on Russky Island.",
  ],
];

type Point = [number, number, number];
const ivory = 0xfff1d8,
  slate = 0x25445a,
  brass = 0xe9a954;
const crimson = 0xc13e28,
  glass = 0x30798b;

// Bake the miniature into one vertex-coloured mesh, including its fine railings.
function miniature(index: number) {
  const parts: THREE.BufferGeometry[] = [];
  function part(
    shape: THREE.BufferGeometry,
    color: number,
    position: Point,
    rotation?: THREE.Quaternion,
  ) {
    const mesh = shape.index ? shape.toNonIndexed() : shape;
    mesh.deleteAttribute("uv");
    if (rotation) mesh.applyQuaternion(rotation);
    mesh.translate(...position);
    const tint = new THREE.Color(color);
    const colors = new THREE.BufferAttribute(
      new Float32Array(mesh.attributes.position.count * 3),
      3,
    );
    for (let i = 0; i < colors.count; i++)
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    mesh.setAttribute("color", colors);
    parts.push(mesh);
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    part(new THREE.BoxGeometry(w, h, d), color, [x, y, z]);
  }
  function drum(
    y: number,
    top: number,
    base: number,
    height: number,
    color: number,
    x = 0,
    z = 0,
    sides = 48,
  ) {
    part(new THREE.CylinderGeometry(top, base, height, sides), color, [
      x,
      y,
      z,
    ]);
  }
  function beam(a: Point, b: Point, r: number, color: number) {
    const start = new THREE.Vector3(...a);
    const vector = new THREE.Vector3(...b).sub(start);
    const rod = new THREE.CylinderGeometry(r, r, vector.length(), 8);
    const middle = start.addScaledVector(vector, 0.5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      vector.normalize(),
    );
    part(rod, color, [middle.x, middle.y, middle.z], rotation);
  }

  drum(-0.2, 2.75, 2.6, 0.3, slate);
  drum(-0.08, 2.76, 2.76, 0.04, brass);
  drum(-0.02, 2.72, 2.75, 0.09, index === 3 ? 0xbfae8f : 0x257788);
  if (index === 0) {
    for (let i = 0; i < 80; i++) {
      const r = 0.82 + 0.72 * Math.abs(Math.sin(i * 8));
      const size = 0.2 + 0.14 * Math.cos(i * 9);
      part(
        new THREE.DodecahedronGeometry(size),
        [0x80776d, 0xb4a38c, 0x6a6f6e][i % 3],
        [r * Math.sin(i), 0.12, r * Math.cos(i)],
      );
    }
    drum(0.26, 1.07, 1.2, 0.51, 0xc0ad95);
    drum(0.61, 0.72, 0.77, 0.19, ivory);
    drum(1.8, 0.43, 0.62, 2.3, ivory, 0, 0, 12);
    block(0, 1, 0.59, 0.29, 0.65, 0.08, slate);
    for (const y of [1.73, 2.45])
      block(0, y, 0.65 - y * 0.08, 0.12, 0.21, 0.06, glass);
    drum(2.97, 0.69, 0.44, 0.23, ivory);
    drum(3.12, 0.71, 0.71, 0.09, crimson);
    drum(3.45, 0.36, 0.36, 0.57, brass);
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      drum(
        3.31,
        0.014,
        0.014,
        0.36,
        crimson,
        0.66 * Math.cos(a),
        0.66 * Math.sin(a),
        6,
      );
      if (i % 2 === 0)
        drum(
          3.45,
          0.022,
          0.022,
          0.57,
          slate,
          0.36 * Math.cos(a),
          0.36 * Math.sin(a),
          6,
        );
    }
    part(
      new THREE.TorusGeometry(0.66, 0.025, 6, 32).rotateX(Math.PI / 2),
      crimson,
      [0, 3.49, 0],
    );
    drum(3.84, 0.1, 0.5, 0.26, crimson);
    drum(4.05, 0.014, 0.047, 0.3, slate);
  } else if (index === 1) {
    block(0, 1, 0, 5.37, 0.15, 0.68, slate);
    for (let i = -10; i <= 10; i++)
      block(i * 0.25, 1.08, 0, 0.14, 0.01, 0.018, ivory);
    for (const side of [-1, 1]) {
      block(0, 1.1, 0.33 * side, 5.37, 0.07, 0.03, ivory);
      const x = 1.38 * side;
      block(x, 0.17, 0, 0.49, 0.34, 1.49, 0xa39e94);
      block(x, 2.68, 0, 0.19, 1.41, 0.21, ivory);
      for (const face of [-1, 1]) {
        beam([x, 0.3, face * 0.6], [x, 2.16, 0], 0.107, ivory);
        for (let i = 0; i < 12; i++) {
          const color = [0xe24b35, 0x477ecd, ivory][Math.floor(i / 4)];
          beam(
            [x, 2.14 + i * 0.106, 0],
            [x + face * (0.25 + 0.089 * i), 1.12, 0],
            0.014,
            color,
          );
        }
      }
    }
  } else if (index === 2) {
    for (let i = 0; i < 23; i++) {
      const x = (i - 11) * 0.2;
      const h = 1.31 + x * 0.5;
      block(x, h / 2, 0, 0.202, h, 2.56, 0x648571);
      for (const side of [-1, 1]) {
        if (i % 2 === 0) {
          const size = 0.38 + Math.abs(Math.cos(i)) * 0.45;
          drum(
            h + size / 2,
            0,
            0.24,
            size,
            i % 4 ? 0x22584e : 0x38695b,
            x,
            side * 1.06,
            7,
          );
        }
        block(x, h + 0.03, 0.37 * side, 0.13, 0.08, 0.61, 0x614936);
      }
    }
    for (const z of [-0.56, -0.18, 0.18, 0.56])
      beam([-2.3, 0.29, z], [2.3, 2.59, z], 0.034, slate);
    for (const side of [-1, 1]) {
      const z = side * 0.37;
      for (let i = -1; i <= 1; i++) {
        const x = i * 0.39 + side * -0.75;
        const y = 1.51 + x / 2;
        block(x, y + 0.34, z, 0.39, 0.68, 0.59, side > 0 ? crimson : 0x277cb7);
        block(x, y + 0.43, z, 0.32, 0.31, 0.6, slate);
        block(x, y + 0.71, z, 0.42, 0.07, 0.65, ivory);
      }
    }
  } else if (index === 3) {
    block(0, 0.91, 0, 4.67, 1.78, 1.16, 0xe8c698);
    block(0, 1.93, 0, 4.72, 0.34, 1.24, 0x427c72);
    for (const side of [-1, 1]) {
      for (let i = -8; i <= 8; i++) {
        const x = i * 0.265;
        for (const y of [0.47, 1.29]) {
          block(x, y, 0.59 * side, 0.17, 0.4, 0.04, slate);
          part(
            new THREE.CylinderGeometry(0.085, 0.085, 0.04, 12).rotateX(
              Math.PI / 2,
            ),
            slate,
            [x, y + 0.2, 0.59 * side],
          );
        }
      }
      for (const y of [0.14, 0.9, 1.72])
        block(0, y, side * 0.6, 4.71, 0.08, 0.09, ivory);
    }
    for (const x of [-1.97, 0, 1.97]) {
      const height = x === 0 ? 2.55 : 2.2;
      block(x, height / 2, 0, 0.79, height, 1.45, ivory);
      for (const side of [-1, 1]) {
        block(x, 0.56, side * 0.73, 0.46, 1.1, 0.03, slate);
        block(x, 1.59, side * 0.73, 0.46, 0.57, 0.03, glass);
      }
      part(
        new THREE.CylinderGeometry(0.08, 0.72, 0.76, 4)
          .rotateY(Math.PI / 4)
          .scale(1, 1, 1.59),
        0x326b62,
        [x, height + 0.38, 0],
      );
      drum(height + 0.88, 0.01, 0.055, 0.31, brass, x);
    }
  } else {
    drum(0.15, 2.3, 2.41, 0.29, ivory);
    drum(1.13, 2, 1.82, 1.68, glass);
    for (let i = 0; i < 40; i++) {
      const angle = (Math.PI * i) / 20;
      beam(
        [1.82 * Math.sin(angle), 0.29, 1.82 * Math.cos(angle)],
        [2 * Math.sin(angle), 1.78, 2 * Math.cos(angle)],
        0.026,
        ivory,
      );
    }
    const shell = new THREE.SphereGeometry(
      1,
      64,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    const points = shell.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i),
        y = points.getY(i),
        z = points.getZ(i);
      const ridge = 0.08 * Math.cos(24 * Math.atan2(x, z + 1.1));
      points.setXYZ(i, x * 2.35, y * 1.54 + ridge + 0.16 * z, z * 2.25);
    }
    shell.computeVertexNormals();
    part(shell, ivory, [0, 1.53, 0]);
  }
  return mergeGeometries(parts);
}

export default function PortModels({ paused }: { paused: boolean }) {
  const [selected, select] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<number | null>(null);
  const view = useRef({ angle: -0.45, zoom: 1 });
  const refresh = useRef(() => {});
  const stopped = useRef(paused);

  useEffect(() => {
    stopped.current = paused;
    refresh.current();
  }, [paused]);

  useEffect(() => {
    const target = canvas.current;
    if (!target || unavailable) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: target,
        antialias: true,
        alpha: true,
      });
    } catch {
      setUnavailable(true);
      return;
    }
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, 0.1, 100);
    camera.position.set(0, 5.2, 11);
    camera.lookAt(0, 1.42, 0);
    const model = new THREE.Mesh(
      miniature(selected),
      new THREE.MeshStandardMaterial({
        roughness: 0.73,
        side: THREE.DoubleSide,
      }),
    );
    model.material.vertexColors = true;
    const sun = new THREE.DirectionalLight(0xffe6c6, 2.45);
    sun.position.set(-5, 6, 4);
    const rim = new THREE.DirectionalLight(0xbdeaff, 2.2);
    rim.position.set(4, 3, -4);
    scene.add(
      model,
      sun,
      rim,
      new THREE.HemisphereLight(0xf2faff, 0xbfb1a7, 1.6),
    );

    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false,
      frame = 0,
      last = 0,
      elapsed = 0;
    view.current = { angle: -0.45, zoom: 1 };
    function draw(now: number) {
      frame = 0;
      if (!visible) return;
      const moving =
        !motion.matches && !stopped.current && drag.current === null;
      if (moving) {
        elapsed += Math.min(50, now - last) / 1000;
        frame = requestAnimationFrame(draw);
      }
      last = now;
      model.rotation.y = view.current.angle + 0.25 * Math.sin(elapsed * 0.52);
      camera.zoom = view.current.zoom;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    }
    function requestDraw() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    refresh.current = requestDraw;
    const visibility = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      requestDraw();
    });
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (!width || !height) return;
      const unit = Math.min(width, height) / 6.55;
      camera.right = width / (2 * unit);
      camera.left = -camera.right;
      camera.top = height / (2 * unit);
      camera.bottom = -camera.top;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      renderer.setSize(width, height, false);
      requestDraw();
    });
    const lost = () => setUnavailable(true);
    target.addEventListener("webglcontextlost", lost);
    motion.addEventListener("change", requestDraw);
    visibility.observe(target);
    resize.observe(target);
    return () => {
      motion.removeEventListener("change", requestDraw);
      target.removeEventListener("webglcontextlost", lost);
      cancelAnimationFrame(frame);
      visibility.disconnect();
      resize.disconnect();
      model.geometry.dispose();
      model.material.dispose();
      renderer.dispose();
      refresh.current = () => {};
    };
  }, [selected, unavailable]);

  function adjust(angle: number, zoom = 0) {
    view.current.angle += angle;
    view.current.zoom = THREE.MathUtils.clamp(
      view.current.zoom + zoom,
      0.68,
      1.65,
    );
    refresh.current();
  }
  return (
    <section className="port-models" aria-label="Landmark miniatures">
      <div className="pm-list">
        <span>Architecture in miniature</span>
        <h2>City icons</h2>
        {subjects.map(([name], index) => (
          <button
            key={name}
            onClick={() => select(index)}
            aria-pressed={selected === index}
          >
            {name}
          </button>
        ))}
      </div>
      <figure>
        {unavailable ? (
          <p>3D preview unavailable. Explore the landmarks by name.</p>
        ) : (
          <>
            <canvas
              ref={canvas}
              role="img"
              aria-label={subjects[selected][0] + " · stylized 3D model"}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                drag.current = event.clientX;
              }}
              onPointerMove={(event) => {
                if (drag.current === null) return;
                adjust((event.clientX - drag.current) * 0.012);
                drag.current = event.clientX;
              }}
              onLostPointerCapture={() => {
                drag.current = null;
                refresh.current();
              }}
            />
            <div className="pm-controls">
              <button
                aria-label="Rotate left"
                onClick={() => adjust(-Math.PI / 6)}
              >
                ↶
              </button>
              <button
                aria-label="Rotate right"
                onClick={() => adjust(Math.PI / 6)}
              >
                ↷
              </button>
              <button
                aria-label="Shrink model"
                onClick={() => adjust(0, -0.15)}
              >
                −
              </button>
              <button
                aria-label="Enlarge model"
                onClick={() => adjust(0, 0.15)}
              >
                +
              </button>
            </div>
          </>
        )}
        <figcaption aria-live="polite">{subjects[selected][1]}</figcaption>
      </figure>
    </section>
  );
}
