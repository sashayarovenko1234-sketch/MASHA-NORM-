import * as T from "three";

export const shots = [
  ["First light", "Sea of Japan", 0],
  ["In the wake", "Amur Bay", 1],
  ["Under the span", "Golden Bridge", 1],
  ["Across the strait", "Russky Bridge", 1],
  ["Last light", "Tokarevsky Lighthouse", 2],
  ["City of lights", "Vladivostok", 3],
] as const;

export function direct(
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  [golden, beacon, russky]: T.Vector3[],
  sky: T.Color,
) {
  const ship = scene.getObjectByName("tour-freighter")!;
  const sun = new T.Vector3();
  const dome = new T.Mesh(
    new T.SphereGeometry(38, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: sky }, sun: { value: sun } },
      vertexShader: `varying vec3 ray;
        void main() {
          ray = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
      fragmentShader: `varying vec3 ray;
        uniform vec3 sky, sun;
        void main(){
          vec3 d=normalize(ray);
          float h=smoothstep(0.,.44,d.y);
          vec3 color=mix(sky, sky*vec3(.16,.42,.8),h);
          float r=distance(d,sun);
          color+=vec3(1.,.65,.27)*(.26*exp(-r*7.)+.6*exp(-r*32.)+2.*(1.-smoothstep(.032,.034,r)));
          gl_FragColor=vec4(color,1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(dome);
  const target = new T.Vector3();
  const eye = camera.position;
  camera.near = 0.008;
  return (seconds: number) => {
    const index = Math.min(5, Math.floor(seconds / 10));
    const t = seconds / 10 - index;
    camera.fov = 46 + Math.max(0, 1 - camera.aspect) * 35;
    sun.set(0, -3, 0);
    switch (index) {
      case 0:
        eye.set(1 + t * 2, 0.26 + t * 0.64, 10.6 - t * 1.2);
        target.set(eye.x + 5, 0.15, eye.z - 1.6 - t * 1.8);
        sun.set(1, 0.044 + 0.055 * t, -0.53).normalize();
        break;
      case 1: {
        const a = 1.65 + t * 1.25;
        eye
          .set(Math.cos(a) * 0.94, 0.52 - 0.29 * t, Math.sin(a) * 0.94)
          .add(ship.position);
        target.copy(ship.position).setY(0.09);
        break;
      }
      case 2:
        // Eastbound between the pylons. Deck underside is at y = .1335.
        eye.set(
          golden.x - 1.42 + 1.82 * t,
          0.085 + 0.18 * (1 - t) ** 4,
          golden.z + 0.05,
        );
        target.set(eye.x + 0.84, 0.13, golden.z + 0.025);
        break;
      case 3: {
        const a = 0.24 + t * 1.18;
        eye.set(
          russky.x + Math.sin(a) * 2.65,
          2.8 - 1.86 * t,
          russky.z + Math.cos(a) * 2.65,
        );
        target.copy(russky).setY(0.17);
        break;
      }
      case 4: {
        const a = 0.24 + t * 0.56;
        eye.set(
          beacon.x + Math.cos(a) * 1.76,
          0.64 - 0.38 * t,
          beacon.z + Math.sin(a) * 1.76,
        );
        target.copy(beacon).setY(0.28);
        sun.set(-1, 0.11 - 0.066 * t, -0.81).normalize();
        break;
      }
      case 5:
        eye.set(golden.x - 2.1 - t * 6, 1.34 + t * 3.1, golden.z + 1 + t * 3);
        target.copy(golden).setY(0.21);
    }
    dome.position.copy(eye);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
  };
}
