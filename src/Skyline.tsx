import { useEffect, useRef, useState } from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
import "./skyline.css";

// The original is a cylindrical strip. Every full image width is one turn.
const wrap = (n: number) => n - Math.floor(n);
export function Skyline({
  close,
  paused,
}: {
  close: () => void;
  paused: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const dial = useRef<HTMLInputElement>(null);
  const position = useRef(0.78);
  const drag = useRef<{ id: number; x: number; origin: number } | null>(null);
  const width = useRef(1);
  const [zoom, setZoom] = useState(1);
  const [moving, play] = useState(!paused);
  const [failed, fail] = useState(false);

  function turn(value: number) {
    position.current = wrap(value);
    const degrees = Math.round(position.current * 360);
    surface.current!.style.backgroundPositionX =
      "calc(50% + " + (0.5 - position.current) * width.current + "px)";
    dial.current!.value = String(degrees);
    dial.current!.setAttribute("aria-valuetext", degrees + " degrees");
  }
  function manual(value: number) {
    play(false);
    turn(value);
  }
  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    surface.current!.focus();
    return () => modal.close();
  }, []);
  useEffect(() => {
    const el = surface.current!;
    function size() {
      width.current = (el.clientHeight * zoom * 6303) / 600;
      turn(position.current);
    }
    const observer = new ResizeObserver(size);
    observer.observe(el);
    size();
    return () => observer.disconnect();
  }, [zoom]);
  useEffect(() => {
    if (!moving || failed) return;
    let last = performance.now();
    let frame: number;
    function rotate(now: number) {
      turn(position.current + Math.min(now - last, 60) / 110000);
      last = now;
      frame = requestAnimationFrame(rotate);
    }
    frame = requestAnimationFrame(rotate);
    return () => cancelAnimationFrame(frame);
  }, [moving, failed]);

  return (
    <dialog
      ref={dialog}
      className="skyline"
      aria-label="Historic panorama of Vladivostok"
      onCancel={close}
    >
      <div className="sky-top">
        <div>
          <span>Vladivostok · 360°</span>
          <h2>Before the bridge</h2>
        </div>
        <button onClick={close} aria-label="Close panorama">
          <Icon name="close" />
        </button>
      </div>
      <div
        className="sky-window"
        ref={surface}
        tabIndex={0}
        role="group"
        aria-label="Drag to look around or use the left and right arrow keys"
        style={{ backgroundSize: "auto " + zoom * 100 + "%" }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") manual(position.current + 1 / 72);
          if (event.key === "ArrowLeft") manual(position.current - 1 / 72);
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          play(false);
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            origin: position.current,
          };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (start?.id === event.pointerId)
            turn(start.origin + (start.x - event.clientX) / width.current);
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <img
          alt=""
          hidden
          src={asset("media/voyage/skyline-360.jpg")}
          onLoad={(event) => {
            surface.current!.style.backgroundImage =
              "url(" + event.currentTarget.src + ")";
          }}
          onError={() => fail(true)}
        />
        {failed && <p role="alert">Panorama unavailable</p>}
      </div>
      <div className="sky-stops" aria-label="Panorama viewpoints" role="group">
        {["Open water", "City slopes", "Hilltop towers", "Golden Horn"].map(
          (name, i) => (
            <button
              key={name}
              onClick={() => manual([0.075, 0.32, 0.54, 0.78][i])}
            >
              {name}
            </button>
          ),
        )}
      </div>
      <div className="sky-controls">
        <button
          onClick={() => play(!moving)}
          aria-label={moving ? "Pause panorama" : "Rotate panorama"}
        >
          <Icon name={moving ? "pause" : "play"} />
        </button>
        <input
          ref={dial}
          aria-label="Panorama angle"
          type="range"
          min="0"
          max="360"
          onChange={(event) => manual(+event.target.value / 360)}
        />
        <button
          disabled={zoom === 1}
          aria-label="Widen view"
          onClick={() => setZoom(zoom - 0.25)}
        >
          −
        </button>
        <button
          disabled={zoom === 2}
          aria-label="Magnify panorama"
          onClick={() => setZoom(zoom + 0.25)}
        >
          +
        </button>
      </div>
      <div className="sky-credit">
        Drag to look around{" "}
        <a href={asset("credits.html")} target="_blank" rel="noreferrer">
          Ns Gh · 2007 archive · CC BY-SA 3.0 ↗
        </a>
      </div>
    </dialog>
  );
}
