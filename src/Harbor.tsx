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
};

const landmarks = [
  "golden-bridge",
  "lighthouse",
  "russky-bridge",
  "oceanarium",
].map((id) => places.find((place) => place.id === id)!);

// Web Mercator z12, tiles 3547–3550 / 1502–1505. World units in km.
const width = 28.58;
function point({ lat, lon }: (typeof landmarks)[number]) {
  const x = ((lon + 180) * 4096) / 360 - 3549;
  const z =
    (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 2048 - 1504;
  return new T.Vector3((x * width) / 4, 0, (z * width) / 4);
}

function terrain(image: HTMLImageElement, scene: T.Scene) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(image, 0, 0);
  // R = metres, G = land / park mask, B = street coverage.
  const data = ctx.getImageData(0, 0, 1024, 1024).data;
  const ground = new T.PlaneGeometry(width, width, 384, 384);
  ground.rotateX(-Math.PI / 2);
  const position = ground.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(position.count * 3), 3);
  const tints = ["#619b88", "#4b8c81", "#bf8b56", "#d9e2e8"].map(
    (c) => new T.Color(c),
  );
  const stone = new T.Color("#9eaaa2");
  const road = new T.Color("#e5c792");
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
        ? 0.025 + data[index] * 0.0036
        : -0.065,
    );
  }
  ground.computeVertexNormals();
  ground.setAttribute("color", colors);
  scene.add(
    new T.Mesh(
      ground,
      new T.MeshStandardMaterial({ vertexColors: true, flatShading: true }),
    ),
  );

  // Stylised, repeatable skyline along the mapped streets.
  const blocks = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial(),
    12500,
  );
  const transform = new T.Object3D();
  let seed = 43;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const rooftops: number[] = [];
  let count = 0;
  for (let i = 0; i < 90000 && count < blocks.count; i++) {
    const x = Math.floor(250 + random() * 520);
    const y = Math.floor(80 + random() * 460);
    const index = (x + y * 1024) * 4;
    if (data[index] < 6 || data[index + 1] > 115 || data[index + 2] < 12)
      continue;
    const h = 0.07 + random() ** 3 * 0.24;
    transform.position.set(
      (x / 1024 - 0.5) * width,
      data[index] * 0.0036 + h / 2,
      (y / 1024 - 0.5) * width,
    );
    transform.scale.set(0.045 + random() * 0.045, h, 0.05);
    transform.rotation.y = Math.floor(x / 50) * 0.3;
    transform.updateMatrix();
    if (i % 6 === 0)
      rooftops.push(
        transform.position.x,
        transform.position.y + h / 2 + 0.006,
        transform.position.z,
      );
    blocks.setMatrixAt(count, transform.matrix);
    blocks.setColorAt(
      count,
      color.set(random() > 0.25 ? "#dad6c9" : "#8094a6"),
    );
    count++;
  }
  blocks.count = count;
  scene.add(blocks);
  const cityLights = new T.BufferGeometry();
  cityLights.setAttribute(
    "position",
    new T.Float32BufferAttribute(rooftops, 3),
  );
  const lights = new T.Points(
    cityLights,
    new T.PointsMaterial({ color: 0xffcb78, size: 0.025 }),
  );
  scene.add(lights);
  let lastSeason = -1;
  return (season: number, time: number) => {
    lights.visible = time === 3;
    if (lastSeason === season) return;
    lastSeason = season;
    indices.forEach((offset, i) => {
      const green =
        data[offset + 1] > 130 || data[offset] > 120 || !data[offset + 2];
      color
        .copy(green ? tints[season] : stone)
        .lerp(road, data[offset + 2] / 250);
      colors.setXYZ(i, color.r, color.g, color.b);
    });
    colors.needsUpdate = true;
  };
}

function addLandmarks(scene: T.Scene) {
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
    if (i === 1) {
      group.add(
        new T.Mesh(new T.CylinderGeometry(0.065, 0.11, 0.86, 12), ivory),
      );
      beam(group, 0, 0.47, 0, 0.15, 0.11, 0.15, true);
      beam(group, 0, 0.55, 0, 0.19, 0.04, 0.19);
    } else if (i === 3) {
      const dome = new T.Mesh(new T.SphereGeometry(0.34, 24, 12), ivory);
      dome.scale.set(1.6, 0.8, 1);
      dome.position.y = 0.12;
      group.add(dome);
    } else {
      const span = i === 0 ? 0.8 : 1.53;
      group.rotation.y = i === 0 ? Math.PI / 2 : 0.73;
      const cables = [];
      beam(group, 0, 0.34, 0, span * 1.72, 0.05, 0.1, true);
      for (const side of [-1, 1]) {
        const x = (side * span) / 2;
        beam(group, x, 0.5, 0, 0.05, 1, 0.065);
        for (let j = -7; j <= 7; j++) {
          cables.push(
            x,
            1 - Math.abs(j) * 0.016,
            0,
            x + j * span * 0.05,
            0.36,
            0,
          );
        }
      }
      const lines = new T.BufferGeometry();
      lines.setAttribute("position", new T.Float32BufferAttribute(cables, 3));
      group.add(
        new T.LineSegments(lines, new T.LineBasicMaterial({ color: 0xffdfac })),
      );
    }
  });
}

const skies = ["#e6bca9", "#a3cfe0", "#d9a080", "#172d4c"];
const seas = ["#376884", "#167589", "#2a566d", "#092642"];
function createHarbor(
  host: HTMLDivElement,
  image: HTMLImageElement,
  props: Props,
  fail: () => void,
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
  const paint = terrain(image, scene);
  addLandmarks(scene);
  const water = new T.ShaderMaterial({
    uniforms: {
      clock: { value: 0 },
      sea: { value: new T.Color(seas[props.time]) },
      sky: { value: sky },
      haze: { value: 0 },
    },
    vertexShader: `
      varying vec3 pos;
      void main(){
        pos = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader: `
      varying vec3 pos;
      uniform float clock, haze;
      uniform vec3 sea,sky;
      void main(){
        float wave = sin(pos.z*64.+sin(pos.x*8.+clock)+clock*1.3);
        wave *= sin(pos.z*85.+pos.x*4.+sin(pos.x*13.)-clock*.5);
        float glint = pow(max(0.,wave),12.) * sin(pos.x*12.+pos.z*23.-clock);
        float distanceToEye = length(cameraPosition-pos);
        vec3 color=sea + sky*(.012*wave+.16*max(0.,glint));
        gl_FragColor=vec4(mix(color,sky,smoothstep(haze,haze+10.,distanceToEye)),1.);
        #include <colorspace_fragment>
      }`,
  });
  const sea = new T.Mesh(new T.PlaneGeometry(90, 90), water);
  sea.rotation.x = -Math.PI / 2;
  scene.add(sea);

  const buttons = Array.from(
    host.querySelectorAll<HTMLButtonElement>(".vh-pin"),
  );
  const anchors = landmarks.map((place, i) =>
    point(place).setY(i % 2 ? 0.6 : 1),
  );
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
  const seaTarget = new T.Color();
  function schedule() {
    if (visible && !frame) frame = requestAnimationFrame(draw);
  }
  function draw(now: number) {
    frame = 0;
    const dt = Math.max(0, Math.min(0.08, (now - last) / 1000));
    last = now;
    if (flight) {
      const t = T.MathUtils.smoothstep(now - flight.start, 0, 1000);
      controls.target.lerpVectors(flight.center, flight.destination, t);
      camera.position.lerpVectors(flight.from, flight.to, t);
      camera.position.y += Math.sin(t * Math.PI) * 1.5;
      if (t >= 1) flight = undefined;
      controls.update();
    }
    const blend = current.paused ? 1 : Math.min(1, dt * 5);
    sky.lerp(skyTarget, blend);
    fog.color.copy(sky);
    water.uniforms.sea.value.lerp(seaTarget, blend);
    if (!current.paused) water.uniforms.clock.value += dt;
    fog.near = controls.getDistance() * 0.93;
    fog.far = fog.near + 10;
    water.uniforms.haze.value = fog.near;
    renderer.render(scene, camera);
    buttons.forEach((button, i) => {
      const p = anchors[i].clone().project(camera);
      button.hidden =
        Math.abs(p.x) > 0.94 || Math.abs(p.y) > 0.9 || Math.abs(p.z) > 1;
      button.style.setProperty(
        "--label-shift",
        p.x > 0.76 ? "-85%" : p.x < -0.76 ? "-15%" : "-50%",
      );
      button.style.left = (p.x + 1) * 50 + "%";
      button.style.top = (1 - p.y) * 50 + "%";
    });
    if (!current.paused || flight) schedule();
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.45, 1800 / w));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // The host can become visible during a long scroll before observers run.
    const bounds = host.getBoundingClientRect();
    visible = bounds.bottom > 0 && bounds.top < window.innerHeight;
    schedule();
  }
  sizeCanvas();
  const resize = new ResizeObserver(sizeCanvas);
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
    configure(next: Props) {
      current = next;
      if (next.paused) flight = undefined;
      skyTarget.set(skies[next.time]);
      seaTarget.set(seas[next.time]);
      light.intensity = next.time === 3 ? 0.5 : 1.55;
      sun.intensity = next.time === 3 ? 0.4 : 2;
      sun.position.set(next.time < 2 ? 8 : -8, next.time === 1 ? 12 : 4, -4);
      paint(next.season, next.time);
      schedule();
    },
    focus(i: number) {
      const center = i < 0 ? initial : point(landmarks[i]).setY(0.3);
      fly(
        center,
        offset
          .clone()
          .multiplyScalar(i < 0 ? 14 : 4)
          .add(center),
      );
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
  const [attempt, retry] = useState(0);
  useEffect(() => {
    latest.current = props;
    api.current?.configure(props);
  }, [props.time, props.season, props.paused]);
  useEffect(() => {
    const image = new Image();
    const fail = () => setFailed(true);
    image.src = asset("/media/vladivostok/relief.png");
    let cancelled = false;
    image
      .decode()
      .then(() => {
        if (cancelled || !host.current) return;
        const view = createHarbor(host.current, image, latest.current, fail);
        api.current = view;
        view.configure(latest.current);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) fail();
      });
    return () => {
      cancelled = true;
      api.current?.dispose();
      api.current = null;
    };
  }, [attempt]);

  function focus(index: number) {
    select(index);
    api.current?.focus(index);
  }
  const place = landmarks[active];
  return (
    <section
      className="vh-harbor"
      id="vl-harbor"
      aria-label="Three-dimensional city model"
    >
      <div className="vh-head">
        <h2>Above the harbour</h2>
        <p>Relief in 3D · Exaggerated heights and illustrative buildings</p>
      </div>
      <div className="vh-stage">
        <div className="vh-view" ref={host} hidden={failed}>
          {landmarks.map((stop, i) => (
            <button
              type="button"
              className="vh-pin"
              hidden={!ready}
              key={stop.id}
              aria-label={stop.name}
              aria-pressed={i === active}
              onClick={() => focus(i)}
            >
              <span>{stop.name}</span>
            </button>
          ))}
        </div>
        {failed ? (
          <div className="vh-error">
            <p>3D view unavailable</p>
            <button
              onClick={() => {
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
          {landmarks.map((stop, i) => (
            <button
              key={stop.id}
              onClick={() => focus(i)}
              aria-pressed={i === active}
            >
              {stop.name}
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
        · Coast and streets ©{" "}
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
