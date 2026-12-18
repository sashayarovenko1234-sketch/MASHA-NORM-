import { buildBridge } from "./Bridges";
import { buildShipyard } from "./Shipyard";
import { buildLandmark } from "./Landmarks";
import { buildNature } from "./Nature";
import { citySurfaces } from "./CitySurfaces";
import { createHarborMotion } from "./HarborMotion";
import { useEffect, useRef, useState } from "react";
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import places from "./data/vladivostok-places.json";
import { asset } from "./assets";
import "./harbor.css";

type Props = {
  time: number;
  season: number;
  paused: boolean;
  onPlace: (id: string) => void;
  onPhoto?: (index: number) => void;
};

const landmarks = [
  "golden-bridge",
  "lighthouse",
  "russky-bridge",
  "oceanarium",
  "mariinsky-stage",
].map((id) => places.find((place) => place.id === id)!);

// Web Mercator z12, tiles 3547–3550 / 1502–1505. World units in km.
const width = 28.58;
function point({ lat, lon }: (typeof landmarks)[number]) {
  const x = ((lon + 180) * 4096) / 360 - 3549;
  const z =
    (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 2048 - 1504;
  return new T.Vector3((x * width) / 4, 0, (z * width) / 4);
}

function terrain(image: HTMLImageElement, scene: T.Scene, blocks: Int16Array) {
  const surfaces = citySurfaces();
  const clearings = [point(landmarks[3]), point(landmarks[4])];
  function excluded(x: number, z: number) {
    return (
      clearings.some(
        (v, i) =>
          (x - v.x) ** 2 + (z - v.z) ** 2 < (i === 0 ? 0.28 : 0.13) ** 2,
      ) ||
      (x > -4.42 && x < -4.1 && z > -3.2 && z < -2.5)
    );
  }
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  // R = metres, G = land / park mask, B = street coverage.
  const data = ctx.getImageData(0, 0, 1024, 1024).data;
  const ground = new T.PlaneGeometry(width, width, 320, 320);
  ground.rotateX(-Math.PI / 2);
  const position = ground.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  const tints = ["#619b88", "#54754b", "#a47339", "#d9e2e8"].map(
    (c) => new T.Color(c),
  );
  const stone = new T.Color("#898881");
  const road = new T.Color("#626971");
  const color = new T.Color();
  const indices: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = Math.min(
      1023,
      Math.round((position.getX(i) / width + 0.5) * 1024),
    );
    const y = Math.min(
      1023,
      Math.round((position.getZ(i) / width + 0.5) * 1024),
    );
    const index = (x + y * 1024) * 4;
    indices.push(index);
    position.setY(
      i,
      data[index] > 3 || (data[index + 2] < 5 && data[index])
        ? 0.009 + data[index] * 0.00195
        : -0.065,
    );
  }
  // Level the two building plots before placing foundations and landscaping.
  clearings.forEach((v, i) => {
    const y = i === 0 ? 0.054 : 0.137;
    const r = i === 0 ? 0.26 : 0.13;
    for (let k = 0; k < position.count; k++) {
      const d = Math.hypot(position.getX(k) - v.x, position.getZ(k) - v.z);
      if (d < r + 0.125)
        position.setY(
          k,
          T.MathUtils.lerp(
            y,
            position.getY(k),
            T.MathUtils.smoothstep(d, r, r + 0.125),
          ),
        );
    }
  });
  ground.computeVertexNormals();
  ground.setAttribute("color", colors);
  const land = new T.Mesh(ground, surfaces.ground);
  land.receiveShadow = true;
  scene.add(land);
  // Match the exact diagonal and vertex heights of PlaneGeometry's two triangles per cell.
  const cells = ground.parameters.widthSegments;
  function elevation(x: number, z: number) {
    const u = (x / width + 0.5) * cells,
      v = (z / width + 0.5) * cells;
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j;
    const start = i + j * (cells + 1);
    const north = position.getY(start),
      south = position.getY(start + cells + 2);
    const east = position.getY(start + 1),
      west = position.getY(start + cells + 1);
    return a + b <= 1
      ? north * (1 - a - b) + east * a + west * b
      : south * (a + b - 1) + east * (1 - b) + west * (1 - a);
  }

  // OpenFreeMap z14 relative to tile 14196 / 6016. Positive counts are
  // footprints with a height and triangulated roof. Negative counts are streets.
  const units = width / 65536;
  const vertices: number[] = [],
    faces: number[] = [],
    facades: number[] = [],
    rooftops: number[] = [],
    streets: number[] = [];
  const palette = ["#f1e4ce", "#c2cacc", "#a9b5b8", "#c99874", "#99aabb"].map(
    (c) => new T.Color(c),
  );
  let cursor = 0;
  while (cursor < blocks.length) {
    const count = blocks[cursor++];
    if (count < 0) {
      let prev: T.Vector3 | undefined;
      for (let j = 0; j < -count; j++) {
        const x = blocks[cursor++] * units,
          z = blocks[cursor++] * units;
        const next = new T.Vector3(x, elevation(x, z) + 0.007, z);
        if (prev && prev.y > 0 && next.y > 0)
          streets.push(prev.x, prev.y, prev.z, x, next.y, z);
        prev = next;
      }
      continue;
    }
    const height = blocks[cursor++],
      first = vertices.length / 3;
    if (excluded(blocks[cursor] * units, blocks[cursor + 1] * units)) {
      cursor += 2 * count + 3 * (count - 2);
      continue;
    }
    const tint = palette[cursor % palette.length];
    let peak = 0,
      base = Infinity;
    for (let j = 0; j < count; j++) {
      const x = blocks[cursor++] * units,
        z = blocks[cursor++] * units;
      const y = elevation(x, z);
      peak = Math.max(peak, y);
      base = Math.min(base, y);
      vertices.push(x, 0, z, x, 0, z);
      facades.push(
        tint.r * 0.48,
        tint.g * 0.48,
        tint.b * 0.48,
        tint.r,
        tint.g,
        tint.b,
      );
      const a = first + j * 2,
        b = first + ((j + 1) % count) * 2;
      faces.push(a, b, b + 1, a, b + 1, a + 1);
    }
    const roof = peak + Math.max(height, 7) * 0.00235;
    for (let j = 0; j < count; j++) {
      vertices[(first + j * 2) * 3 + 1] = base - 0.01;
      vertices[(first + j * 2) * 3 + 4] = roof;
    }
    if (height > 12 || first % 6 === 0)
      rooftops.push(vertices[first * 3], roof + 0.002, vertices[first * 3 + 2]);
    for (let j = 0; j < count - 2; j++) {
      const a = blocks[cursor++],
        b = blocks[cursor++],
        c = blocks[cursor++];
      faces.push(first + 2 * a + 1, first + 2 * c + 1, first + 2 * b + 1);
    }
  }
  const buildings = new T.BufferGeometry();
  buildings.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  buildings.setAttribute("color", new T.Float32BufferAttribute(facades, 3));
  buildings.setIndex(faces);
  const city = new T.Mesh(buildings, surfaces.walls);
  city.castShadow = city.receiveShadow = true;
  scene.add(city);
  const roadLines = new T.BufferGeometry();
  roadLines.setAttribute("position", new T.Float32BufferAttribute(streets, 3));
  const lane = new T.LineBasicMaterial({ transparent: true, opacity: 0.65 });
  scene.add(new T.LineSegments(roadLines, lane));
  const nature = buildNature(scene, data, elevation, excluded, clearings);
  const cityLights = new T.BufferGeometry();
  cityLights.setAttribute(
    "position",
    new T.Float32BufferAttribute(rooftops, 3),
  );
  const lights = new T.Points(
    cityLights,
    new T.PointsMaterial({ color: 0xffcb78, size: 0.012 }),
  );
  scene.add(lights);
  let lastSeason = -1;
  return {
    elevation,
    dispose: surfaces.dispose,
    paint(season: number, time: number) {
      surfaces.update(season, time);
      lights.visible = time === 3;
      lane.color.set(time === 3 ? 0xf0ac54 : 0xdfd7bd);
      lane.opacity = time === 3 ? 0.62 : 0.35;

      if (lastSeason === season) return;
      lastSeason = season;
      nature(season);
      indices.forEach((offset, i) => {
        const green = data[offset + 1] > 130 || data[offset] > 120;
        color
          .copy(stone)
          .lerp(tints[season], green || season === 3 ? 1 : 0.24)
          .lerp(road, data[offset + 2] / 350);
        colors.setXYZ(i, color.r, color.g, color.b);
      });
      colors.needsUpdate = true;
    },
  };
}

function addLandmarks(
  scene: T.Scene,
  elevation: (x: number, z: number) => number,
) {
  const lighting: ((time: number) => void)[] = [];
  const centers: T.Vector3[] = [];
  const ivory = new T.MeshStandardMaterial({
    color: 0xfff0d6,
    emissive: 0x49311a,
  });
  const amber = new T.MeshBasicMaterial({ color: 0xffbe61 });
  const box = new T.BoxGeometry();
  function beam(
    group: T.Group,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    lit = false,
  ) {
    const mesh = new T.Mesh(box, lit ? amber : ivory);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    group.add(mesh);
    return mesh;
  }
  landmarks.forEach((place, i) => {
    const group = new T.Group();
    group.position.copy(point(place));
    scene.add(group);
    if (i >= 3)
      group.position.y = Math.max(
        0.005,
        elevation(group.position.x, group.position.z),
      );
    centers.push(
      group.position
        .clone()
        .add(new T.Vector3(0, [0.22, 0.25, 0.29, 0.065, 0.052][i], 0)),
    );
    if (i === 1) {
      // Gallery, lantern and weather cap read in silhouette during the sunset pass.
      const iron = new T.MeshStandardMaterial({ color: 0x233440 });
      const cap = new T.MeshStandardMaterial({ color: 0xa9452b });
      function ring(
        y: number,
        top: number,
        bottom: number,
        h: number,
        material: T.Material,
      ) {
        const part = new T.Mesh(
          new T.CylinderGeometry(top, bottom, h, 24),
          material,
        );
        part.position.y = y;
        group.add(part);
      }
      ring(0.18, 0.061, 0.092, 0.46, ivory);
      ring(0.035, 0.1, 0.13, 0.09, iron);
      // The narrow Tokarevsky spit is smaller than the terrain grid.
      const spit = new T.InstancedMesh(
        new T.DodecahedronGeometry(1, 0),
        new T.MeshStandardMaterial({ roughness: 1 }),
        320,
      );
      const rock = new T.Object3D();
      for (let j = 0; j < 320; j++) {
        const a = j * 2.39996,
          t = (j % 100) / 100;
        const x =
          j < 100
            ? 0.128 * Math.cos(a)
            : -0.15 * t - 0.075 * Math.sin(t * Math.PI) + 0.027 * Math.sin(a);
        const z = j < 100 ? 0.128 * Math.sin(a) : -0.84 * t;
        rock.position.set(x, 0.004, z);
        rock.rotation.set(a, 0.8 * a, 0.6 * a);
        rock.scale.set(0.021 + 0.012 * Math.sin(7 * a), 0.016, 0.031);
        rock.updateMatrix();
        spit.setMatrixAt(j, rock.matrix);
        spit.setColorAt(
          j,
          new T.Color(0x796f63).multiplyScalar(0.8 + 0.4 * Math.sin(a)),
        );
      }
      group.add(spit);
      ring(0.396, 0.094, 0.062, 0.032, ivory);
      ring(0.417, 0.099, 0.099, 0.012, iron);
      ring(0.467, 0.052, 0.052, 0.09, amber);
      ring(0.52, 0.018, 0.076, 0.044, cap);
      ring(0.554, 0.005, 0.009, 0.038, iron);
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6;
        beam(
          group,
          0.094 * Math.cos(a),
          0.44,
          0.094 * Math.sin(a),
          0.004,
          0.04,
          0.004,
        ).material = iron;
        if (j % 2 === 0)
          beam(
            group,
            0.052 * Math.cos(a),
            0.467,
            0.052 * Math.sin(a),
            0.006,
            0.09,
            0.006,
          ).material = iron;
      }
      const rail = new T.Mesh(new T.TorusGeometry(0.094, 0.002, 5, 32), iron);
      rail.rotation.x = Math.PI / 2;
      rail.position.y = 0.46;
      group.add(rail);
      for (const y of [0.14, 0.27, 0.35]) {
        const radius = 0.092 - ((y + 0.05) * 0.031) / 0.46;
        beam(group, radius - 0.003, y, 0, 0.012, 0.029, 0.016).material = iron;
      }
    } else if (i >= 3) {
      lighting.push(buildLandmark(group, place.id));
    } else {
      lighting.push(buildBridge(group, i === 0));
    }
  });
  centers.push(buildShipyard(scene));
  return {
    centers,
    illuminate: (time: number) => lighting.forEach((fn) => fn(time)),
  };
}

const skies = ["#e6bca9", "#a3cfe0", "#d9a080", "#172d4c"];

export async function loadHarbor(signal: AbortSignal) {
  const image = new Image();
  image.src = asset("/media/vladivostok/relief.png");
  const response = await fetch(asset("/media/vladivostok/blocks.bin"), {
    signal,
  });
  if (!response.ok) throw Error("Missing geometry");
  const [buffer] = await Promise.all([response.arrayBuffer(), image.decode()]);
  return { image, blocks: new Int16Array(buffer) };
}

export function createHarbor(
  host: HTMLDivElement,
  image: HTMLImageElement,
  blocks: Int16Array,
  props: Props,
  fail: () => void,
  director?: (
    scene: T.Scene,
    camera: T.PerspectiveCamera,
    anchors: T.Vector3[],
    sky: T.Color,
  ) => (seconds: number) => void,
) {
  const renderer = new T.WebGLRenderer({ antialias: true });
  const canvas = renderer.domElement;
  canvas.addEventListener("webglcontextlost", fail);
  host.prepend(canvas);
  const scene = new T.Scene();
  const sky = new T.Color(skies[props.time]);
  scene.background = sky;
  const fog = new T.Fog(sky, 5, 21);
  scene.fog = fog;
  const camera = new T.PerspectiveCamera(42, 1, 0.04, 90);
  const controls = new OrbitControls(camera, canvas);
  const initial = new T.Vector3(-2, 0, -2);
  const offset = new T.Vector3(-0.72, 0.8, 0.68).normalize();
  controls.target.copy(initial);
  camera.position.copy(offset).multiplyScalar(14).add(initial);
  controls.minDistance = 2;
  controls.maxDistance = 19;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = 1.28;
  controls.enablePan = false;
  controls.enableZoom = false;
  controls.update();
  const sun = new T.DirectionalLight(0xffdfbb, 2);
  const light = new T.HemisphereLight(0xeaf7ff, 0xd4b890, 1.4);
  scene.add(light, sun);
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const software =
    info &&
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const compact = software || window.matchMedia("(max-width:760px)").matches;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.type = T.PCFShadowMap;
  sun.castShadow = true;
  const resolution = compact ? 1024 : 2048;
  sun.shadow.mapSize.set(resolution, resolution);
  Object.assign(sun.shadow.camera, {
    left: -10,
    right: 10,
    bottom: -10,
    top: 10,
    near: 0.1,
    far: 44,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.004;
  const { paint, elevation, dispose } = terrain(image, scene, blocks);
  const { centers, illuminate } = addLandmarks(scene, elevation);
  const motion = createHarborMotion(scene, {
    sky,
    fog,
    time: props.time,
    season: props.season,
  });
  let elapsed = 0;
  const buttons = Array.from(
    host.querySelectorAll<HTMLButtonElement>(".vh-pin"),
  );
  const anchors = centers.map((v, i) =>
    v.clone().setY(v.y + [0.3, 0.34, 0.44, 0.12, 0.08, 0.14][i]),
  );
  let selected = -1;
  const shoot = director?.(scene, camera, anchors, sky);
  if (shoot) controls.enabled = false;
  let visible = false;
  let flight:
    | {
        from: T.Vector3;
        to: T.Vector3;
        center: T.Vector3;
        destination: T.Vector3;
        start: number;
      }
    | undefined;
  let current = props;
  let frame = 0;
  let last = 0;
  const skyTarget = new T.Color();
  // Free flight keeps the horizon stable and limits navigation to the loaded tile.
  let free = false;
  const held = new Set<string>();
  const commands = [
    "w",
    "s",
    "a",
    "d",
    "q",
    "e",
    "arrowleft",
    "arrowright",
    "arrowup",
    "arrowdown",
  ];
  function key(event: KeyboardEvent) {
    const command = event.key.toLowerCase();
    if (
      !free ||
      !commands.includes(command) ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    if (event.type === "keydown") held.add(command);
    else held.delete(command);
    schedule();
  }
  function stop() {
    held.clear();
  }
  function navigate(dt: number) {
    const axis = (positive: string, negative: string) =>
      Number(held.has(positive)) - Number(held.has(negative));
    const forward = camera
      .getWorldDirection(new T.Vector3())
      .setY(0)
      .normalize();
    const right = forward.clone().cross(camera.up);
    const speed = dt * Math.min(6, controls.getDistance() * 0.7);
    const shift = forward
      .multiplyScalar(axis("w", "s") + axis("arrowup", "arrowdown"))
      .addScaledVector(right, axis("d", "a") + axis("arrowright", "arrowleft"))
      .multiplyScalar(speed);
    shift.y = axis("e", "q") * speed;
    const dest = controls.target
      .clone()
      .add(shift)
      .clamp(new T.Vector3(-10, 0, -10), new T.Vector3(10, 6, 10));
    camera.position.add(dest.clone().sub(controls.target));
    controls.target.copy(dest);
    controls.update();
  }
  host.addEventListener("keydown", key);
  host.addEventListener("keyup", key);
  host.addEventListener("blur", stop);

  function schedule() {
    if (!shoot && visible && !frame) frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    const dt = Math.max(0, Math.min(0.08, (now - last) / 1000));
    last = now;
    if (free && held.size) navigate(dt);
    if (free) {
      const limited = controls.target
        .clone()
        .clamp(new T.Vector3(-10, 0, -10), new T.Vector3(10, 6, 10));
      camera.position.add(limited.clone().sub(controls.target));
      controls.target.copy(limited);
    }
    if (flight) {
      const t = T.MathUtils.smoothstep(now - flight.start, 0, 1000);
      controls.target.lerpVectors(flight.center, flight.destination, t);
      camera.position.lerpVectors(flight.from, flight.to, t);
      camera.position.y +=
        Math.sin(t * Math.PI) *
        Math.min(1.5, flight.center.distanceTo(flight.destination) * 0.4);
      if (t >= 1) flight = undefined;
      controls.update();
    }
    const blend = current.paused ? 1 : Math.min(1, dt * 5);
    sky.lerp(skyTarget, blend);
    fog.color.copy(sky);
    if (!current.paused) elapsed += dt;
    fog.near = controls.getDistance() * 0.93;
    fog.far = fog.near + 10;
    motion.update(elapsed, current.time, current.season);
    renderer.render(scene, camera);
    buttons.forEach((button, i) => {
      const p = anchors[i].clone().project(camera);
      button.hidden =
        selected >= 0 ||
        free ||
        (i === 4 && controls.getDistance() > 6) ||
        Math.abs(p.x) > 0.94 ||
        Math.abs(p.y) > 0.9 ||
        Math.abs(p.z) > 1;
      button.style.setProperty(
        "--label-shift",
        p.x > 0.76 ? "-85%" : p.x < -0.76 ? "-15%" : "-50%",
      );
      button.style.left = (p.x + 1) * 50 + "%";
      button.style.top = (1 - p.y) * 50 + "%";
    });
    if (!current.paused || flight || held.size) schedule();
  }
  function fly(destination: T.Vector3, to: T.Vector3) {
    if (current.paused) {
      controls.target.copy(destination);
      camera.position.copy(to);
      controls.update();
    } else {
      flight = {
        from: camera.position.clone(),
        to,
        center: controls.target.clone(),
        destination,
        start: performance.now(),
      };
    }
    schedule();
  }
  function sizeCanvas() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.45, (compact ? 960 : 1800) / w),
    );
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // The host can become visible during a long scroll before observers run.
    const bounds = host.getBoundingClientRect();
    visible = bounds.bottom > 0 && bounds.top < window.innerHeight;
    schedule();
  }
  let shotTime = 0;
  function renderShot(seconds: number) {
    if (!shoot) return;
    shotTime = seconds;
    sky.copy(skyTarget);
    fog.color.copy(sky);
    fog.near = current.time === 3 ? 9 : 2;
    fog.far = current.time === 3 ? 19 : 10;
    motion.update(seconds, current.time, current.season);
    shoot(seconds);
    renderer.render(scene, camera);
  }
  sizeCanvas();
  const resize = new ResizeObserver(() => {
    sizeCanvas();
    renderShot(shotTime);
  });
  resize.observe(host);
  const observer = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    schedule();
  });
  observer.observe(host);
  controls.addEventListener("change", schedule);
  controls.addEventListener("start", () => {
    flight = undefined;
  });
  return {
    renderShot,
    free(enabled: boolean) {
      free = enabled;
      controls.enablePan = enabled;
      controls.screenSpacePanning = false;
      controls.enableZoom = enabled;
      controls.minDistance = 0.32;
      if (enabled) {
        selected = -1;
        flight = undefined;
        host.focus({ preventScroll: true });
      } else stop();
      schedule();
    },
    configure(next: Props) {
      current = next;
      if (next.paused) flight = undefined;
      skyTarget.set(skies[next.time]);
      renderer.shadowMap.needsUpdate = true;
      light.intensity = next.time === 3 ? 0.5 : 1.55;
      sun.intensity = next.time === 3 ? 0.4 : 2;
      sun.position.set(next.time < 2 ? 16 : -16, next.time === 1 ? 22 : 8, -8);
      sun.color.set([0xffceb3, 0xfff8df, 0xffb467, 0xacc4ff][next.time]);
      paint(next.season, next.time);
      illuminate(next.time);
      schedule();
    },
    focus(i: number) {
      selected = i;
      const center = i < 0 ? initial : centers[i];
      const views = [
        [-1.72, 0.47, 0.54],
        [1.56, 0.47, 0.86],
        [1.62, 0.92, 1.77],
        [-0.48, 0.24, -0.6],
        [-0.21, 0.13, -0.32],
        [0.55, 0.24, 0.52],
      ];
      const delta =
        i < 0 ? offset.clone().multiplyScalar(14) : new T.Vector3(...views[i]);
      if (camera.aspect < 1) delta.multiplyScalar(i < 0 ? 1.2 : 1.58);
      fly(center, delta.add(center));
    },
    move(scale: number, angle: number) {
      const center = controls.target.clone();
      const direction = camera.position
        .clone()
        .sub(center)
        .multiplyScalar(scale);
      direction.applyAxisAngle(new T.Vector3(0, 1, 0), angle);
      fly(center, direction.add(center));
    },
    dispose() {
      visible = false;
      cancelAnimationFrame(frame);
      host.removeEventListener("keydown", key);
      host.removeEventListener("keyup", key);
      host.removeEventListener("blur", stop);
      sun.shadow.dispose();
      motion.dispose();
      dispose();
      controls.dispose();
      observer.disconnect();
      resize.disconnect();
      scene.traverse((obj) => {
        if (
          obj instanceof T.Mesh ||
          obj instanceof T.LineSegments ||
          obj instanceof T.Points
        ) {
          obj.geometry.dispose();
          obj.material.dispose();
          if (obj instanceof T.InstancedMesh) obj.dispose();
        }
      });
      canvas.removeEventListener("webglcontextlost", fail);
      renderer.dispose();
      canvas.remove();
    },
  };
}

export default function Harbor(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ReturnType<typeof createHarbor> | null>(null);
  const latest = useRef(props);
  const [failed, setFailed] = useState(false);
  const [active, select] = useState(-1);
  const [ready, setReady] = useState(false);
  const [free, setFree] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    latest.current = props;
    api.current?.configure(props);
  }, [props.time, props.season, props.paused]);
  useEffect(() => {
    const fail = () => setFailed(true);
    let cancelled = false;
    const loading = new AbortController();
    loadHarbor(loading.signal)
      .then(({ image, blocks }) => {
        if (cancelled || !host.current) return;
        const view = createHarbor(
          host.current,
          image,
          blocks,
          latest.current,
          fail,
        );
        api.current = view;
        view.configure(latest.current);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) fail();
      });
    return () => {
      cancelled = true;
      loading.abort();
      api.current?.dispose();
      api.current = null;
    };
  }, [attempt]);

  useEffect(() => {
    if (ready && location.hash.endsWith("?view=harbour")) {
      host.current
        ?.closest(".vh-stage")
        ?.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [ready]);

  function focus(index: number) {
    setFree(false);
    api.current?.free(false);
    select(index);
    api.current?.focus(index);
  }
  const place = landmarks[active];
  const stops = [
    "Golden Bridge",
    "Tokarevsky Lighthouse",
    "Russky Bridge",
    "Oceanarium",
    "Mariinsky Theatre",
    "Commercial port",
  ];
  return (
    <section
      className="vh-harbor"
      id="vl-harbor"
      aria-label="Three-dimensional city model"
    >
      <div className="vh-head">
        <h2>Above the harbour</h2>
        <p>Mapped terrain · Reconstructed landmarks and port</p>
      </div>
      <div className="vh-stage">
        <div
          className="vh-view"
          tabIndex={free ? 0 : -1}
          aria-label="Harbour flight controls"
          ref={host}
          hidden={failed}
        >
          {stops.map((stop, i) => (
            <button
              type="button"
              className="vh-pin"
              hidden={!ready}
              key={stop}
              aria-label={stop}
              aria-pressed={i === active}
              onClick={() => focus(i)}
            >
              <span>{stop}</span>
            </button>
          ))}
        </div>
        {failed ? (
          <div className="vh-error">
            <p>3D view unavailable</p>
            <button
              onClick={() => {
                setFree(false);
                setFailed(false);
                setReady(false);
                select(-1);
                retry((n) => n + 1);
              }}
            >
              Retry 3D
            </button>
          </div>
        ) : ready ? (
          <div className="vh-controls">
            <button
              aria-label="Zoom in on harbour"
              onClick={() => api.current?.move(0.7, 0)}
            >
              +
            </button>
            <button
              aria-label="Zoom out of harbour"
              onClick={() => api.current?.move(1.43, 0)}
            >
              −
            </button>
            <button
              aria-label="Orbit left"
              onClick={() => api.current?.move(1, -0.65)}
            >
              ↶
            </button>
            <button
              aria-label="Orbit right"
              onClick={() => api.current?.move(1, 0.65)}
            >
              ↷
            </button>
          </div>
        ) : (
          <p className="vh-error" role="status">
            Loading terrain…
          </p>
        )}
        {ready && !failed && (
          <div className="vh-fly">
            <button
              aria-pressed={free}
              onClick={() => {
                if (free) {
                  focus(-1);
                  return;
                }
                select(-1);
                setFree(true);
                api.current?.free(true);
              }}
            >
              {free ? "Exit flight" : "Free flight"}
            </button>
            {free && (
              <span>
                WASD to move · Q / E to descend or climb · Drag to orbit ·
                Scroll to zoom
              </span>
            )}
          </div>
        )}
        {active >= 0 && props.onPhoto && (
          <button
            className="vh-real"
            onClick={() => props.onPhoto?.(active)}
            aria-haspopup="dialog"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M3 7h4l2-3h6l2 3h4v13H3Z" />
              <circle cx="12" cy="13" r="4" />
            </svg>
            View photos
          </button>
        )}
        {active === 5 && (
          <div className="vh-card">
            <strong>Commercial port</strong>
            <p>
              On the western shore of Golden Horn Bay, ship-to-shore cranes
              transfer containers between the quay and the rail yards.
            </p>
            <button onClick={() => focus(-1)}>Harbour overview</button>
          </div>
        )}
        {place && (
          <div className="vh-card" key={place.id}>
            {["golden-bridge", "lighthouse"].includes(place.id) && (
              <img
                alt=""
                src={asset(
                  "/media/voyage/" +
                    (place.id === "lighthouse" ? "lighthouse" : "night") +
                    ".webp",
                )}
              />
            )}
            <strong>{place.name}</strong>
            <p>{place.description}</p>
            <button onClick={() => props.onPlace(place.id)}>
              Explore place ↗
            </button>
          </div>
        )}
        <div className="vh-switch">
          <button onClick={() => focus(-1)} aria-pressed={active === -1}>
            Harbour overview
          </button>
          {stops.map((stop, i) => (
            <button
              key={stop}
              onClick={() => focus(i)}
              aria-pressed={i === active}
            >
              {stop}
            </button>
          ))}
        </div>
      </div>
      <small>
        Terrain ·{" "}
        <a
          href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md"
          target="_blank"
          rel="noreferrer"
        >
          Mapzen / SRTM
        </a>{" "}
        · Coast, streets and buildings ©{" "}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          OpenStreetMap contributors
        </a>{" "}
        via OpenFreeMap
      </small>
    </section>
  );
}
