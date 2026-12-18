import * as T from "three";

type Conditions = { sky: T.Color; fog: T.Fog; time: number; season: number };
const seaColors = ["#396d83", "#136e83", "#2a566d", "#081e38"].map(
  (c) => new T.Color(c),
);
const sunColors = ["#ffceb3", "#fff8df", "#ffab60", "#8dbfff"].map(
  (c) => new T.Color(c),
);

export function createHarborMotion(scene: T.Scene, options: Conditions) {
  const pattern = makePattern();
  const uniforms = {
    waves: { value: pattern },
    clock: { value: 0 },
    sky: { value: options.sky },
    sea: { value: seaColors[options.time].clone() },
    sunlight: { value: sunColors[options.time].clone() },
    air: { value: new T.Vector2(options.fog.near, options.fog.far) },
    night: { value: options.time === 3 ? 1 : 0 },
    winter: { value: options.season === 3 ? 1 : 0 },
    east: { value: options.time < 2 ? 1 : -1 },
  };
  const plane = new T.PlaneGeometry(90, 90);
  plane.rotateX(-Math.PI / 2);
  const water = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: waterShader,
    }),
  );
  scene.add(water);
  const mist = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: mistShader,
      transparent: true,
      depthWrite: false,
    }),
  );
  mist.position.y = 0.26;
  scene.add(mist);
  const traffic = addTraffic(scene);
  const fleet = addFleet(scene);
  let previous = -1;
  return {
    update(elapsed: number, time: number, season: number) {
      const blend =
        elapsed <= previous || elapsed - previous > 0.5
          ? 1
          : 1 - Math.exp(-5 * (elapsed - previous));
      previous = elapsed;
      uniforms.clock.value = elapsed;
      uniforms.air.value.set(options.fog.near, options.fog.far);
      uniforms.sea.value.lerp(seaColors[time], blend);
      uniforms.sunlight.value.lerp(sunColors[time], blend);
      uniforms.night.value = T.MathUtils.lerp(
        uniforms.night.value,
        time === 3 ? 1 : 0,
        blend,
      );
      uniforms.winter.value = T.MathUtils.lerp(
        uniforms.winter.value,
        season === 3 ? 1 : 0,
        blend,
      );
      uniforms.east.value = T.MathUtils.lerp(
        uniforms.east.value,
        time < 2 ? 1 : -1,
        blend,
      );
      traffic(elapsed);
      fleet(elapsed);
    },
    dispose() {
      pattern.dispose();
    },
  };
}

// Tileable slope field. Each harmonic travels an integer number of cycles
// across a tile. Mipmaps filter short waves at city-scale viewing distances.
function makePattern() {
  const size = 256;
  const pixels = new Uint8Array(size * size * 4);
  const sine = Float32Array.from({ length: size }, (_, i) =>
    Math.sin((i * Math.PI * 2) / size),
  );
  const harmonics = [
    [3, 7],
    [7, 4],
    [-8, 11],
    [4, 15],
    [9, 17],
    [-12, 23],
    [-15, 26],
    [4, 29],
    [16, 39],
    [-17, 43],
    [23, 51],
    [30, 53],
  ];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const index = (y * size + x) * 4;
      let dx = 0,
        dy = 0;
      for (let j = 0; j < harmonics.length; j++) {
        const [u, v] = harmonics[j];
        const slope = sine[(x * u + y * v + j * j * 37) & 255];
        dx += (slope * u) / v;
        dy += slope;
      }
      pixels[index] = T.MathUtils.clamp(128 + dx * 38, 0, 255);
      pixels[index + 1] = T.MathUtils.clamp(128 + dy * 22, 0, 255);
      pixels[index + 2] = T.MathUtils.clamp(
        128 +
          30 *
            (sine[x] +
              sine[(2 * y + x) & 255] +
              sine[(3 * x - y) & 255] +
              sine[(4 * y + 5 * x) & 255]),
        0,
        255,
      );
      pixels[index + 3] = 255;
    }
  }
  const texture = new T.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const vertexShader = `
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const atmosphere = `
varying vec3 world;
uniform sampler2D waves;
uniform vec3 sky;
uniform vec2 air;
uniform float clock, night, winter;
`;
const mistShader =
  atmosphere +
  `
void main(){
  vec2 p=world.xz*.08+vec2(clock*.002,0.);
  float cloud=texture2D(waves,p).b*.6+texture2D(waves,p*2.7+clock*.003).b*.28+texture2D(waves,p*7.1).b*.12;
  float distanceFade=smoothstep(1.,air.x,length(cameraPosition-world));
  float opacity=smoothstep(.43,.88,cloud)*distanceFade*(.21+.11*winter);
  gl_FragColor=vec4(sky*1.12,opacity);
  #include <colorspace_fragment>
}`;
const waterShader =
  atmosphere +
  `
uniform vec3 sea,sunlight;
uniform float east;

// Intersect a reflected view ray with each bridge's local vertical plane.
// Deck and tower heights match the miniature.
float bridge(vec2 origin, vec3 ray,vec2 center,vec2 axis,float elevation,float span){
  vec2 normal=vec2(-axis.y,axis.x);
  float side=dot(ray.xz,normal);
  if(abs(side)<.001) return 0.;
  float t=dot(center-origin,normal)/side;
  if(t<=0.||t>3.) return 0.;
  float along=abs(dot(origin+ray.xz*t-center,axis));
  float deck=(1.-smoothstep(.015,.05,abs(t*ray.y-elevation)))*(1.-smoothstep(.78,.89,along/span));
  float tower=(1.-smoothstep(.01,.04,abs(along-.5*span)))*(1.-smoothstep(.37,.58,t*ray.y));
  return max(deck,tower);
}

void main(){
  vec2 p=world.xz;
  vec3 eye=normalize(cameraPosition-world);
  vec2 wind=p+.17*sin(p.yx*0.84+clock*.065)+.09*sin(p.yx*2.7+clock*.12)+.025*sin(p*6.-clock*.3);
  vec2 swell=texture2D(waves,wind*.39+clock*vec2(.004,-.009)).rg-.5;
  vec2 chop=texture2D(waves,wind.yx*1.2+clock*vec2(-.011,.023)).gr-.5;
  vec2 ripple=texture2D(waves,p*3.2+clock*vec2(.022,.037)).rg-.5;
  vec2 variation=texture2D(waves,wind*.117-clock*.003).gr-.5;
  vec2 slope=(swell*.33+chop*.23+ripple*.13+variation*.08)*(1.-winter*.45);
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  vec3 ray=reflect(-eye,normal);
  float fresnel=.035+.7*pow(1.-clamp(dot(eye,normal),0.,1.),4.);
  vec3 color=mix(sea*(1.+slope.y),sky,fresnel);
  vec3 sun=normalize(vec3(east,.49,-.53));
  float spec=max(dot(ray,sun),0.);
  color+=sunlight*(pow(spec,160.)*.91+pow(spec,15.)*.16)*(1.-night*.8);
  float glow=bridge(p,ray,vec2(-2.229,-4.497),vec2(0.,-1.),.155,.8)
           +bridge(p,ray,vec2(-1.26,.649),vec2(.745,-.667),.175,1.53);
  color=mix(color,vec3(1.,.51,.17),glow*(.17+.43*night));
  float fog=smoothstep(air.x,air.y,-(viewMatrix*vec4(world,1.)).z);
  gl_FragColor=vec4(mix(color,sky,fog),1.);
  #include <colorspace_fragment>
}`;

function addTraffic(scene: T.Scene) {
  const bridges = [
    { x: -2.229, z: -4.497, y: 0.155, span: 0.8, angle: Math.PI / 2 },
    { x: -1.26, z: 0.649, y: 0.175, span: 1.53, angle: 0.73 },
  ];
  const cars = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial(),
    48,
  );
  const transform = new T.Object3D();
  const white = new T.Color("#fff6c1");
  const red = new T.Color("#ff583f");
  for (let i = 0; i < cars.count; i++) cars.setColorAt(i, i % 2 ? white : red);
  scene.add(cars);
  return (elapsed: number) => {
    for (let i = 0; i < cars.count; i++) {
      const road = bridges[Math.floor(i / 24)];
      const direction = i % 2 ? 1 : -1;
      const progress =
        ((Math.floor(i / 2) + 0.18 * Math.sin(i)) / 12 +
          (elapsed * (0.054 + 0.005 * direction)) / road.span +
          1) %
        1;
      const along = direction * (progress - 0.5) * road.span * 1.67;
      const lane = direction * 0.023;
      const fade = Math.min(progress * 15, (1 - progress) * 15, 1);
      transform.position.set(
        road.x + Math.cos(road.angle) * along + Math.sin(road.angle) * lane,
        road.y + 0.006,
        road.z - Math.sin(road.angle) * along + Math.cos(road.angle) * lane,
      );
      transform.rotation.y = road.angle;
      transform.scale.set(0.021 * fade, 0.009 * fade, 0.010 * fade);
      transform.updateMatrix();
      cars.setMatrixAt(i, transform.matrix);
    }
    cars.instanceMatrix.needsUpdate = true;
  };
}

// Closed water-only circuits in the footprint of relief.png. Small harbour
// launches turn inside Golden Horn, larger ships remain in the open channel.
function addFleet(scene: T.Scene) {
  const routes = [
    { x: -1.92, z: -4.442, rx: 0.91, rz: 0.098, size: 0.54, speed: 0.066 },
    { x: -4.3, z: -0.027, rx: 1.88, rz: 0.18, size: 1.05, speed: 0.037 },
    { x: -8.81, z: -4.41, rx: 1.58, rz: 3.41, size: 1.33, speed: 0.032 },
    { x: 4.22, z: 3.24, rx: 5.09, rz: 1.4, size: 1.14, speed: 0.029 },
    { x: 3.15, z: 6.34, rx: 1.66, rz: 0.81, size: 0.68, speed: 0.069 },
  ];
  const box = new T.BoxGeometry();
  const steel = new T.MeshStandardMaterial({ color: 0x26374a });
  const cabin = new T.MeshStandardMaterial({
    color: 0xfff6df,
    emissive: 0x443222,
  });
  const red = new T.MeshStandardMaterial({ color: 0xcd6142 });
  const lamp = new T.MeshBasicMaterial({ color: 0xffd489 });
  const wakeMaterial = new T.MeshBasicMaterial({
    color: 0xc9f9ff,
    transparent: true,
    opacity: 0.36,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const wake = new T.BufferGeometry();
  wake.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -0.035, 0, 0.026, -0.09, 0, 0.016, -0.38, 0, 0.089, -0.035, 0, -0.026,
        -0.09, 0, -0.016, -0.38, 0, -0.089,
      ],
      3,
    ),
  );
  const hull = new T.CylinderGeometry(0.5, 0.4, 1, 8);
  const ships = routes.map(({ size }, index) => {
    const boat = new T.Group();
    if (index === 2) boat.name = "tour-freighter";
    function part(
      geometry: T.BufferGeometry,
      material: T.Material,
      x: number,
      y: number,
      w: number,
      h: number,
      d: number,
    ) {
      const section = new T.Mesh(geometry, material);
      section.position.set(x, y, 0);
      section.scale.set(w, h, d);
      boat.add(section);
    }
    part(hull, steel, 0, 0.011, 0.24, 0.036, 0.067);
    part(box, cabin, -0.061, 0.046, 0.048, 0.045, 0.043);
    part(box, lamp, -0.061, 0.065, 0.052, 0.009, 0.048);
    part(box, cabin, -0.065, 0.083, 0.005, 0.033, 0.005);
    part(box, red, 0.023, 0.042, 0.098, 0.029, 0.048);
    part(wake, wakeMaterial, 0, 0.003, 1, 1, 1);
    if (index === 2) {
      part(box, steel, -0.061, 0.059, 0.049, 0.008, 0.045);
      part(box, steel, -0.065, 0.09, 0.028, 0.004, 0.004);
      for (let j = 0; j < 6; j++) {
        part(
          box,
          j % 3 === 0 ? cabin : steel,
          -0.019 + j * 0.017,
          0.042,
          0.0015,
          0.03,
          0.049,
        );
      }
      part(box, steel, 0.091, 0.045, 0.004, 0.035, 0.004);
    }
    boat.scale.setScalar(size);
    scene.add(boat);
    return boat;
  });
  const curves = routes.map(
    ({ x, z, rx, rz }) => new T.EllipseCurve(x, z, rx, rz),
  );
  const point = new T.Vector2();
  const tangent = new T.Vector2();
  return (elapsed: number) => {
    ships.forEach((boat, i) => {
      const route = routes[i];
      const curve = curves[i];
      const progress =
        ((elapsed * route.speed) / curve.getLength() + 0.31 + i * 0.23) % 1;
      curve.getPointAt(progress, point);
      curve.getTangentAt(progress, tangent);
      boat.position.set(point.x, 0, point.y);
      boat.rotation.y = -Math.atan2(tangent.y, tangent.x);
      boat.rotation.x = 0.021 * Math.sin(elapsed * 1.2 + i);
    });
  };
}
