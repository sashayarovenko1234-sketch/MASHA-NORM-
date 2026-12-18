import { useEffect, useRef, useState } from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
import photos from "./data/port-photos.json";
import { panoramas, films } from "./data/journal.json";
import { Skyline } from "./Skyline";
import "./journal.css";

const photo = (slug: string) => photos.find((p) => p.file === slug + ".webp")!;
const album = (file: string) => asset("media/album/" + file);
const local = (file: string) => asset("media/journal/" + file);
const day = photo("u-vc-69"),
  night = photo("u-vc-54");
const views = [
  ["Golden Bridge", "u-gb-1"],
  ["Across the Golden Horn", "u-gb-0"],
  ["Eagle’s Nest", "u-vc-65"],
  ["The islands beyond", "c-russky-island-36551414"],
  ["The inner harbour", "u-hb-0"],
  ["City after dark", "u-hb-1"],
  ["Evening on the bay", "u-hb-21"],
  ["From the hillside", "u-vc-67"],
];
const landmarks = [
  ["Golden Bridge", "u-gb-0", "u-gb-1", "u-gb-45"],
  [
    "Tokarevsky Lighthouse",
    "c-lighthouse-154011715",
    "c-lighthouse-184393397",
    "c-lighthouse-64991533",
  ],
  ["Russky Bridge", "u-rb-1", "u-rb-45", "u-rb-34"],
  ["Primorsky Oceanarium", "h-b97d10ba85", "h-46cf699ada", "h-0f471f2121"],
  ["Mariinsky Theatre", "h-df14b96f50", "h-713e537f16", "h-f4547d6f33"],
  ["Golden Horn Bay", "u-hb-33", "u-hb-0", "u-hb-1"],
];
const movies = ["Tokarevsky Lighthouse", "Russky Bridge", "Night flight"];
const tabs = ["From above", "Panoramas", "Day & night", "Films"];
export type JournalEntry = { section: number; place?: number };

function WideView({ item }: { item: (typeof panoramas)[number] }) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number } | null>(null);
  const [position, set] = useState(item.focus);
  const [error, fail] = useState(false);
  const [zoom, scale] = useState(1);
  useEffect(() => {
    const el = frame.current!;
    const img = el.querySelector("img")!;
    function draw() {
      el.scrollLeft = (el.scrollWidth - el.clientWidth) * position;
    }
    const obs = new ResizeObserver(draw);
    obs.observe(el);
    obs.observe(img);
    draw();
    return () => obs.disconnect();
  }, [position, zoom]);
  return (
    <div className="pj-wide">
      <div
        ref={frame}
        className="pj-pan"
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, start: position };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const w = e.currentTarget.scrollWidth - e.currentTarget.clientWidth;
          if (w > 0)
            set(
              Math.max(
                0,
                Math.min(
                  1,
                  drag.current.start + (drag.current.x - e.clientX) / w,
                ),
              ),
            );
        }}
      >
        <img
          alt={item.title}
          draggable={false}
          src={local(item.file)}
          style={{ height: zoom * 100 + "%" }}
          onError={() => fail(true)}
        />
      </div>
      {error && <p role="alert">Panorama unavailable</p>}
      <div className="pj-drag">
        <button
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => scale(zoom - 0.25)}
        >
          −
        </button>
        <input
          aria-label="Pan across photograph"
          type="range"
          min={0}
          max={1000}
          value={Math.round(position * 1000)}
          onChange={(e) => set(+e.target.value / 1000)}
        />
        <button
          aria-label="Zoom in"
          disabled={zoom === 2}
          onClick={() => scale(zoom + 0.25)}
        >
          +
        </button>
      </div>
    </div>
  );
}

function Comparison() {
  const [failed, alertError] = useState(false);
  const [split, set] = useState(32);
  if (failed) return <p role="alert">Comparison unavailable</p>;
  return (
    <div className="pj-pair">
      <img
        src={album(night.file)}
        onError={() => alertError(true)}
        alt="Golden Bridge at night"
      />
      <div style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}>
        <img
          src={album(day.file)}
          onError={() => alertError(true)}
          alt="Golden Bridge in daylight"
        />
      </div>
      <span>Day</span>
      <span>Night</span>
      <i style={{ left: split + "%" }}>
        <b>↔</b>
      </i>
      <input
        type="range"
        aria-label="Daylight visible"
        aria-valuetext={split + "% daylight"}
        value={split}
        onChange={(e) => set(+e.target.value)}
      />
    </div>
  );
}

export default function PhotoJournal({
  entry,
  paused,
  close,
}: {
  entry: JournalEntry;
  paused: boolean;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [section, change] = useState(entry.section);
  const [index, select] = useState(entry.place === 5 ? 5 : 0);
  const [fit, frame] = useState(false);
  const [immersive, expand] = useState(false);
  const [leaving, leave] = useState(false);
  function dismiss() {
    if (immersive) {
      expand(false);
      return;
    }
    if (paused) {
      close();
      return;
    }
    leave(true);
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(close, 280);
    return () => clearTimeout(timer);
  }, [leaving, close]);
  const [archive, show] = useState(false);
  const [error, fail] = useState(false);
  const spot = entry.place === undefined ? undefined : landmarks[entry.place];
  const list =
    section === 4 && spot
      ? spot.slice(1).map((file) => [spot[0], file])
      : views;
  const count = [views.length, panoramas.length, 1, films.length, list.length][
    section
  ];
  const picture = section === 0 || section === 4 ? photo(list[index][1]) : null;
  const title = picture
    ? list[index][0]
    : section === 1
      ? panoramas[index].title
      : section === 2
        ? "Golden Bridge"
        : movies[index];
  const url =
    picture?.url ??
    (section === 1
      ? panoramas[index].url
      : section === 3
        ? films[index].url
        : day.url);
  const credit = picture
    ? picture.author + " · " + picture.license
    : section === 1
      ? index === 5
        ? "Oleg Krivolapov · CC BY-SA 3.0"
        : "Vyacheslav Bukharov · CC BY-SA 4.0"
      : section === 2
        ? "I13Robin · CC0"
        : films[index].artist + " · CC0";
  function go(n: number) {
    fail(false);
    select((n + count) % count);
  }
  useEffect(() => {
    const el = modal.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    modal.current
      ?.querySelector(".pj-thumbs [aria-current=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [section, index]);
  return (
    <dialog
      ref={modal}
      className="pj"
      data-immersive={immersive}
      data-leaving={leaving}
      aria-label="Vladivostok photo journal"
      onCancel={(e) => {
        e.preventDefault();
        if (!archive) dismiss();
      }}
      onKeyDown={(e) => {
        if (
          archive ||
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLVideoElement
        )
          return;
        if (e.key === "ArrowLeft") go(index - 1);
        if (e.key === "ArrowRight") go(index + 1);
      }}
    >
      <div className="pj-top">
        <strong>
          <Icon name="compass" size={25} /> ATLAS <small>TRAVEL</small>
        </strong>
        <div className="pj-tabs">
          {[...tabs, ...(spot ? ["On location"] : [])].map((t, i) => (
            <button
              key={t}
              aria-pressed={section === i}
              onClick={() => {
                change(i);
                select(0);
                fail(false);
                frame(false);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          className="pj-close"
          aria-label="Close photo journal"
          onClick={dismiss}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="pj-stage">
        <div key={section + "-" + index} className="pj-frame">
          {error ? (
            <p role="alert">
              Media unavailable.{" "}
              <a href={url} target="_blank" rel="noreferrer">
                Open original ↗
              </a>
            </p>
          ) : picture ? (
            <img
              className="pj-main"
              style={{ objectFit: fit ? "contain" : "cover" }}
              alt={title}
              src={album(picture.file)}
              onError={() => fail(true)}
            />
          ) : section === 1 ? (
            <WideView item={panoramas[index]} />
          ) : section === 2 ? (
            <Comparison />
          ) : (
            <video
              poster={local(films[index].file.replace(".mp4", ".webp"))}
              src={local(films[index].file)}
              aria-label={title}
              muted
              controls
              playsInline
              autoPlay={!paused}
              preload="metadata"
              onError={() => fail(true)}
            />
          )}
        </div>
        <button
          className="pj-expand"
          aria-label={immersive ? "Restore controls" : "Immersive view"}
          onClick={() => expand(!immersive)}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path
              d={
                immersive
                  ? "M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"
                  : "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"
              }
            />
          </svg>
        </button>
        {count > 1 && (
          <>
            <button
              className="pj-prev"
              aria-label="Previous view"
              onClick={() => go(index - 1)}
            >
              <Icon name="back" />
            </button>
            <button
              className="pj-next"
              aria-label="Next view"
              onClick={() => go(index + 1)}
            >
              <Icon name="chev" />
            </button>
          </>
        )}
        {picture && (
          <button className="pj-fit" onClick={() => frame(!fit)}>
            {fit ? "Fill screen" : "Full frame"}
          </button>
        )}
      </div>
      <div className="pj-bottom">
        <div className="pj-info">
          <small>
            {section === 2
              ? "Eagle’s Nest · 18 Sep 2025"
              : section === 3
                ? "Vladivostok · Drone film"
                : section === 1
                  ? index === 5
                    ? "Drag to explore · Archive"
                    : "Drag to explore · Oct 2024"
                  : section === 4
                    ? "On location"
                    : "Vladivostok from above"}
            {count > 1 && "   /   0" + (index + 1) + " of 0" + count}
          </small>
          <h2 aria-live="polite">{title}</h2>
          <a target="_blank" rel="noreferrer" href={url}>
            {credit} ↗
          </a>
          {section === 2 && (
            <a target="_blank" rel="noreferrer" href={night.url}>
              Night frame ↗
            </a>
          )}
        </div>
        {picture && (
          <div className="pj-thumbs">
            {list.map(([name, slug], i) => (
              <button
                key={slug}
                aria-label={name + " " + (i + 1)}
                aria-current={index === i}
                onClick={() => go(i)}
              >
                <img alt="" src={album(photo(slug).file)} />
              </button>
            ))}
          </div>
        )}
        {section === 1 && (
          <button className="pj-archive" onClick={() => show(true)}>
            360° · 2007 archive <Icon name="arrow" />
          </button>
        )}
        {section === 2 && (
          <p>Drag the divider to compare two views from the same hillside.</p>
        )}
        {section === 3 && (
          <div className="pj-films">
            {movies.map((name, i) => (
              <button
                key={name}
                onClick={() => go(i)}
                aria-pressed={index === i}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      {archive && <Skyline paused={paused} close={() => show(false)} />}
    </dialog>
  );
}
