import { useEffect, useRef } from "react";

// Bounds in the original night photograph. Only the water between the
// quays and the near rooftops is displaced, leaving the skyline stationary.
export function HarbourLight() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d");
    const image = canvas.parentElement!.querySelector("img")!;
    if (!context) return;
    let visible = false;
    let frame = 0;
    let last = 0;
    let seconds = 0;
    const source = document.createElement("canvas");
    source.width = canvas.width;
    source.height = canvas.height;
    const texture = source.getContext("2d");
    if (!texture) return;
    function prepare() {
      if (!image.naturalWidth) return;
      texture!.drawImage(image, 0, image.naturalHeight * .54,
        image.naturalWidth * .5, image.naturalHeight * .20,
        0, 0, source.width, source.height);
    }
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      if (now - last < 40) return;
      seconds += Math.min(80, now - last) / 1000;
      last = now;
      for (let y = 0; y < source.height; y += 2) {
        const depth = y / source.height;
        const wave = Math.sin(y * .43 + seconds * 2.8)
          + .55 * Math.cos(y * .13 - seconds * 1.7)
          + .28 * Math.sin(y * 1.27 + seconds * 5);
        const shift = (1 + depth * 4) * wave;
        context!.drawImage(source, 0, y, source.width, 2, shift, y, source.width, 2);
      }
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    prepare();
    image.addEventListener("load", prepare);
    const observer = new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    });
    observer.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      image.removeEventListener("load", prepare);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  return <canvas className="golden-ripples" width={1080} height={288} ref={ref}/>;
}
