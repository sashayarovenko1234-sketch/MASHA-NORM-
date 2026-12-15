import { asset } from "./assets";
import { useLayoutEffect, useRef } from "react";
import fragmentSource from "./earth.frag?raw";

const vertexSource = `attribute vec2 position;
varying vec2 view;
void main(){view=position;gl_Position=vec4(position,0.,1.);}`;

type Props = {
  center: [number, number];
  zoom: number;
  night: boolean;
  clouds: boolean;
  unavailable: () => void;
};
const layers = [
  ["surfaceMap", "day"],
  ["cityMap", "night"],
  ["materialMap", "material"],
  ["vapourMap", "clouds"],
] as const;

export function Relief(props: Props) {
  const element = useRef<HTMLCanvasElement>(null);
  const state = useRef(props);
  const update = useRef<() => void>(() => {});
  const { unavailable } = props;
  useLayoutEffect(() => {
    const canvas = element.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return unavailable();
    let disposed = false,
      frame = 0,
      ready = false;
    const resources: WebGLTexture[] = [];
    const images: HTMLImageElement[] = [];
    const program = gl.createProgram(),
      buffer = gl.createBuffer();
    let mode = Number(state.current.night),
      clouds = Number(state.current.clouds);
    let previous = 0;
    function fail() {
      if (!disposed) unavailable();
    }
    canvas.addEventListener("webglcontextlost", fail);
    const observer = new ResizeObserver(resize);
    function resize() {
      if (!canvas || !ready) return;
      const rect = canvas.getBoundingClientRect();
      const w = Math.min(
        2880,
        Math.max(
          720,
          Math.round(
            Math.min(rect.width, (rect.height * 900) / 640) * devicePixelRatio,
          ),
        ),
      );
      if (w !== canvas.width) {
        canvas.width = w;
        canvas.height = Math.round((w * 640) / 900);
        update.current();
      }
    }
    function init() {
      if (!gl || !canvas || !program || !buffer) return fail();
      for (const [kind, source] of [
        [gl.VERTEX_SHADER, vertexSource],
        [gl.FRAGMENT_SHADER, fragmentSource],
      ] as const) {
        const shader = gl.createShader(kind);
        if (!shader) return fail();
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return fail();
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const attr = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
      const loc = (name: string) => gl.getUniformLocation(program, name);
      const u = {
        zoom: loc("zoom"),
        centre: loc("centre"),
        dusk: loc("dusk"),
        cloud: loc("cloudAmount"),
        aa: loc("feather"),
      };
      const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
      let loaded = 0;
      const draw = (now: number) => {
        frame = 0;
        if (disposed || !ready) return;
        const { center, zoom, night, clouds: show } = state.current;
        const step =
          document.documentElement.dataset.motion === "off"
            ? 1
            : Math.min(1, Math.max(0, now - previous) / 650);
        const approach = (v: number, target: number) =>
          v + Math.max(-step, Math.min(step, target - v));
        mode = approach(mode, Number(night));
        clouds = approach(clouds, Number(show));
        previous = now;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(
          u.centre,
          (center[0] * Math.PI) / 180,
          (center[1] * Math.PI) / 180,
        );
        gl.uniform1f(u.zoom, zoom);
        gl.uniform1f(u.dusk, mode);
        gl.uniform1f(u.cloud, clouds);
        gl.uniform1f(u.aa, 2.5 / (canvas.width * zoom));
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (mode !== Number(night) || clouds !== Number(show))
          frame = requestAnimationFrame(draw);
        else {
          canvas.dataset.texture = night ? "night" : "day";
          canvas.dataset.clouds = show ? "on" : "off";
        }
      };
      update.current = () => {
        if (!ready || frame) return;
        previous = performance.now();
        draw(previous);
      };
      layers.forEach(([uniform, file], unit) => {
        const image = new Image();
        images.push(image);
        image.onerror = fail;
        image.onload = () => {
          if (disposed) return;
          try {
            const texture = gl.createTexture();
            if (!texture) return fail();
            resources.push(texture);
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texParameteri(
              gl.TEXTURE_2D,
              gl.TEXTURE_WRAP_T,
              gl.CLAMP_TO_EDGE,
            );
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            let src: TexImageSource = image;
            if (image.width > max) {
              const small = document.createElement("canvas");
              small.width = max;
              small.height = max / 2;
              const ctx = small.getContext("2d");
              if (!ctx) return fail();
              ctx.drawImage(image, 0, 0, max, max / 2);
              src = small;
            }
            gl.texImage2D(
              gl.TEXTURE_2D,
              0,
              gl.RGBA,
              gl.RGBA,
              gl.UNSIGNED_BYTE,
              src,
            );
            gl.uniform1i(loc(uniform), unit);
            if (gl.getError() !== gl.NO_ERROR) return fail();
            if (++loaded === layers.length) {
              ready = true;
              resize();
              update.current();
              observer.observe(canvas.closest("svg") ?? canvas);
              window.addEventListener("resize", resize);
              canvas.dataset.ready = "true";
              images.length = 0;
            }
          } catch {
            fail();
          }
        };
        image.src = asset("/media/earth-" + file + ".webp");
      });
    }
    try {
      init();
    } catch {
      fail();
    }
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("webglcontextlost", fail);
      images.forEach((i) => (i.onload = i.onerror = null));
      update.current = () => {};
      resources.forEach((t) => gl.deleteTexture(t));
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, [unavailable]);
  useLayoutEffect(() => {
    state.current = props;
    update.current();
  }, [props.center, props.zoom, props.night, props.clouds]);
  return (
    <foreignObject x="0" y="0" width="900" height="640" pointerEvents="none">
      <canvas
        ref={element}
        width="900"
        height="640"
        style={{ width: 900, height: 640 }}
        aria-hidden="true"
      />
    </foreignObject>
  );
}
