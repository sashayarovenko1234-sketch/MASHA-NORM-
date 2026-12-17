import { useEffect, useRef, useState } from "react";
import { createHarbor, loadHarbor } from "./Harbor";
import { direct, shots } from "./tourCamera";
import { createTourAudio } from "./tourAudio";
import { Icon } from "./Icon";
import "./tour.css";

const clock = (s: number) =>
  s >= 60 ? "01:00" : "00:" + String(Math.floor(s)).padStart(2, "0");

export default function HarbourTour({
  close,
  still,
}: {
  close: () => void;
  still: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const player = useRef<ReturnType<typeof createHarbor> | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, fail] = useState(false);
  const [playing, play] = useState(!still);
  const [sound, listen] = useState(false);
  const [seconds, display] = useState(0);
  const position = useRef(0);
  const light = useRef(-1);
  const audio = useRef<ReturnType<typeof createTourAudio> | null>(null);
  const chapter = Math.min(5, Math.floor(seconds / 10));
  const [title, place] = shots[chapter];

  function seek(value: number) {
    const view = player.current;
    if (!view) return;
    const s = Math.min(60, Math.max(0, value));
    const time = shots[Math.min(5, Math.floor(s / 10))][2];
    if (time !== light.current) {
      view.configure({ time, season: 1, paused: true, onPlace: () => {} });
      light.current = time;
    }
    view.renderShot(s);
    position.current = s;
    display(s);
    if (s === 60) play(false);
  }

  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    const loading = new AbortController();
    const stop = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", stop);
    loadHarbor(loading.signal)
      .then(({ image, blocks }) => {
        if (loading.signal.aborted) return;
        player.current = createHarbor(
          surface.current!,
          image,
          blocks,
          { time: 0, season: 1, paused: true, onPlace: () => {} },
          () => fail(true),
          direct,
        );
        light.current = -1;
        seek(0);
        setReady(true);
      })
      .catch(() => {
        if (!loading.signal.aborted) fail(true);
      });
    return () => {
      loading.abort();
      document.removeEventListener("visibilitychange", stop);
      player.current?.dispose();
      player.current = null;
      audio.current?.dispose();
      audio.current = null;
      dialog.close();
    };
  }, []);

  useEffect(() => {
    if (!ready || !playing || failed) return;
    let last = performance.now();
    function tick(now: number) {
      seek(position.current + Math.max(0, now - last) / 1000);
      last = now;
      if (position.current < 60) frame = requestAnimationFrame(tick);
    }
    let frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, ready, failed]);

  function startAudio() {
    audio.current ??= createTourAudio();
    audio.current.play().catch(() => listen(false));
  }
  useEffect(() => {
    if (!sound || !playing || failed) audio.current?.pause();
  }, [playing, sound, failed]);

  function toggle() {
    if (seconds === 60) seek(0);
    if (!playing && sound) startAudio();
    play(!playing);
  }
  const within = seconds % 10;
  const cut =
    playing && !still
      ? Math.min(
          1,
          chapter ? within / 0.65 : 1,
          chapter < 5 ? (10 - within) / 0.45 : 1,
        )
      : 1;
  return (
    <dialog
      className="voyage"
      ref={modal}
      aria-label="Experience Vladivostok"
      onCancel={close}
      onKeyDown={(event) => {
        if (!ready || failed || event.target instanceof HTMLInputElement)
          return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          seek(position.current + (event.key === "ArrowLeft" ? -5 : 5));
        }
      }}
    >
      <div className="voyage-stage" ref={surface} style={{ opacity: cut }} />
      <div className="voyage-top">
        <span>
          Atlas Travel <i /> Vladivostok
        </span>
        <button onClick={close} aria-label="Close tour">
          <Icon name="close" />
        </button>
      </div>
      {failed || !ready ? (
        <div className="voyage-message" role="status">
          {failed
            ? "3D unavailable. Close the tour and try Watch film."
            : "Preparing the harbour…"}
        </div>
      ) : (
        <div className="voyage-deck">
          <div className="voyage-caption" style={{ opacity: cut }}>
            <span>
              0{chapter + 1} / 06 <i /> {place}
            </span>
            <h2>{title}</h2>
          </div>
          <div className="voyage-controls">
            <button
              aria-label={
                playing
                  ? "Pause tour"
                  : seconds === 60
                    ? "Replay tour"
                    : "Play tour"
              }
              onClick={toggle}
            >
              <Icon name={playing ? "pause" : "play"} />
            </button>
            <time>{clock(seconds)}</time>
            <input
              aria-label="Tour position"
              type="range"
              min="0"
              max="60"
              step="0.1"
              value={seconds}
              aria-valuetext={clock(seconds)}
              onChange={(event) => seek(+event.target.value)}
              style={{ backgroundSize: (seconds / 60) * 100 + "% 3px" }}
            />
            <time>01:00</time>
            <button
              aria-pressed={sound}
              onClick={() => {
                if (!sound && playing) startAudio();
                listen(!sound);
              }}
              aria-label="Harbour sound"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M3 9h4l5-4v14l-5-4H3Z" />
                <path
                  d={
                    sound ? "M16 8q4 4 0 8M19 5q7 7 0 14" : "m16 9 6 6m0-6-6 6"
                  }
                />
              </svg>
              <b>Sound {sound ? "on" : "off"}</b>
            </button>
          </div>
          <nav aria-label="Tour chapters">
            {shots.map(([name, location], i) => (
              <button
                key={location}
                onClick={() => seek(i * 10)}
                aria-current={chapter === i}
                aria-label={name}
              >
                0{i + 1} <b>{name}</b>
              </button>
            ))}
          </nav>
        </div>
      )}
    </dialog>
  );
}
