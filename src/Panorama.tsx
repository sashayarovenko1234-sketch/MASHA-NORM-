import { useEffect, useRef, useState } from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
export const themes = [
  {
    name: "Japan",
    video: asset("/media/pagoda.mp4"),
    site: "Chureito Pagoda",
    img: asset("/media/japan.webp"),
    coord: "35°30′ N  ·  138°48′ E",
    id: "japan",
    scene: "Fujiyoshida",
  },
  {
    name: "Italy",
    site: "Lake Como",
    img: asset("/media/Lake_Como.webp"),
    video: asset("/media/lake-como.mp4"),
    coord: "46°00′ N  ·  9°16′ E",
    id: "italy",
    scene: "Lombardy",
  },
  {
    name: "Norway",
    video: asset("/media/geiranger.mp4"),
    site: "Geirangerfjord",
    img: asset("/media/Geirangerfjord.webp"),
    coord: "62°06′ N  ·  7°12′ E",
    id: "norway",
    scene: "Geiranger",
  },
];

export function Panorama({ reduce }: { reduce: boolean }) {
  const [slide, select] = useState(0);
  const [paused, pause] = useState(false);
  const [hidden, hide] = useState(document.hidden);
  const [reading, hold] = useState(false);
  const hero = useRef<HTMLElement>(null);
  const [outside, setOutside] = useState(false);
  const theme = themes[slide];
  const dialog = useRef<HTMLDialogElement>(null);
  const [film, setFilm] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [clip, setClip] = useState("");
  const available = !failed.includes(theme.id);
  const allowVideo =
    available && !paused && !reduce && !outside && !hidden && !film;
  useEffect(() => {
    if (!allowVideo) {
      setClip("");
      return;
    }
    // Keep the outgoing film mounted through the crossfade to avoid a poster flash.
    const retire = setTimeout(() => setClip(""), 1300);
    const timer = setTimeout(
      () => setClip(theme.id),
      theme.id === "italy" ? 1850 : 4200,
    );
    return () => {
      clearTimeout(timer);
      clearTimeout(retire);
    };
  }, [theme, allowVideo]);
  const failure = () => setFailed((list) => [...list, theme.id]);
  useEffect(() => {
    const node = hero.current!;
    const observer = new IntersectionObserver(([entry]) =>
      setOutside(!entry.isIntersecting),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const node = hero.current!;
    if (reduce || paused || outside || hidden) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const rect = node.getBoundingClientRect();
      node.style.setProperty(
        "--pan-x",
        (e.clientX / rect.width - 0.5) * -2 + "%",
      );
      node.style.setProperty(
        "--pan-y",
        ((e.clientY - rect.top) / rect.height - 0.5) * -2 + "%",
      );
    };
    const reset = () => {
      node.style.removeProperty("--pan-x");
      node.style.removeProperty("--pan-y");
    };
    node.addEventListener("pointermove", move);
    node.addEventListener("pointerleave", reset);
    return () => {
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerleave", reset);
      reset();
    };
  }, [reduce, paused, outside, hidden]);
  const playing =
    !paused && !reduce && !hidden && !outside && !reading && !film;
  useEffect(() => {
    const changed = () => hide(document.hidden);
    document.addEventListener("visibilitychange", changed);
    return () => document.removeEventListener("visibilitychange", changed);
  }, []);
  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => select((slide + 1) % themes.length), 10000);
    return () => clearTimeout(id);
  }, [slide, playing]);

  return (
    <section
      className="hero"
      ref={hero}
      onKeyDown={(event) => {
        if (film) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const next =
          (slide + (event.key === "ArrowLeft" ? -1 : 1) + themes.length) %
          themes.length;
        select(next);
        if ((event.target as Element).closest(".strip"))
          hero.current
            ?.querySelectorAll<HTMLButtonElement>(".strip button")
            [next].focus();
      }}
      aria-label="Featured places"
      data-scene={theme.id}
      data-playing={playing}
    >
      <div className="hero-images" aria-hidden="true">
        {themes.map((th, i) => (
          <div
            key={th.id}
            className={i === slide ? "live" : ""}
            style={{ backgroundImage: 'url("' + th.img + '")' }}
          >
            {allowVideo && clip === th.id && (
              <video
                onPlaying={(e) => e.currentTarget.classList.add("running")}
                onError={() => setFailed((list) => [...list, th.id])}
                autoPlay
                loop
                muted
                playsInline
                poster={th.img}
                src={th.video}
              />
            )}
          </div>
        ))}
      </div>
      <div className="shade" />
      <div className="hero-body">
        <div key={theme.id} className="eyebrow">
          <span className="frame-number">
            0{slide + 1} <i />
          </span>
          {theme.name} &nbsp; / &nbsp; {theme.scene}
        </div>
        <h1>
          <span>The world is</span>{" "}
          <span>
            <em>closer</em> than
          </span>{" "}
          <span>you think.</span>
        </h1>
        <div className="story-actions">
          <a
            href={"#place/" + theme.id}
            className="location"
            onFocus={() => hold(true)}
            onBlur={() => hold(false)}
            onMouseEnter={() => hold(true)}
            onMouseLeave={() => hold(false)}
          >
            Explore {theme.name} ·{" "}
            {theme.id === "japan" ? "Lake Kawaguchi" : theme.site}{" "}
            <Icon name="arrow" size={18} />
          </a>
          {available && (
            <button
              className="screening"
              onClick={() => {
                setFilm(true);
                dialog.current?.showModal();
              }}
              onFocus={() => hold(true)}
              onBlur={() => hold(false)}
              onMouseEnter={() => hold(true)}
              onMouseLeave={() => hold(false)}
            >
              <svg
                viewBox="0 0 36 36"
                width="36"
                height="36"
                aria-hidden="true"
              >
                <circle
                  cx="18"
                  cy="18"
                  r="17"
                  stroke="currentColor"
                  fill="none"
                />
                <path d="M15 12 24 18 15 24Z" fill="currentColor" />
              </svg>
              Watch film
            </button>
          )}
        </div>
      </div>
      <dialog
        ref={dialog}
        className="screening-room"
        aria-label={theme.site + " film"}
        onClose={() => setFilm(false)}
      >
        {film && (
          <>
            {available ? (
              <video
                playsInline
                autoPlay
                muted
                controls
                loop
                poster={theme.img}
                src={theme.video}
                onError={failure}
              />
            ) : (
              <p>Film unavailable. The panorama is still available.</p>
            )}
            <button
              aria-label="Close film"
              onClick={() => dialog.current?.close()}
            >
              <Icon name="close" />
            </button>
          </>
        )}
      </dialog>
      <div className="hero-foot">
        <a
          href={"#map/" + theme.id}
          onPointerEnter={() => void import("./World").catch(() => {})}
          className="viewpoint"
          aria-label={"Locate " + theme.site + " on the globe"}
          onFocus={() => hold(true)}
          onBlur={() => hold(false)}
          onMouseEnter={() => hold(true)}
          onMouseLeave={() => hold(false)}
        >
          <span
            className="mini-orbit"
            aria-hidden="true"
            style={{
              backgroundImage: "url(" + asset("/media/earth-day.webp") + ")",
              backgroundPosition:
                ["89%", "52%", "52%"][slide] +
                " " +
                ["30%", "22%", "14%"][slide],
            }}
          />
          <Icon name="world" size={28} />
          <span>
            {theme.site} <Icon name="arrow" size={15} />
            <small className="coords">{theme.coord}</small>
          </span>
        </a>
        <div className="strip">
          {themes.map((th, i) => (
            <button
              key={th.id}
              aria-label={"Show " + th.name}
              aria-pressed={slide === i}
              onClick={() => select(i)}
            >
              <img src={th.img} alt="" />
              <span>{th.name}</span>
            </button>
          ))}
        </div>
        <div className="controls">
          <button
            aria-label="Previous panorama"
            onClick={() => select((slide + themes.length - 1) % themes.length)}
          >
            <Icon name="back" size={16} />
          </button>
          {!reduce && (
            <button
              aria-label={paused ? "Resume slideshow" : "Pause slideshow"}
              onClick={() => pause(!paused)}
            >
              <Icon name={paused ? "play" : "pause"} size={13} />
            </button>
          )}
          <button
            aria-label="Next panorama"
            onClick={() => select((slide + 1) % themes.length)}
          >
            <Icon name="chev" size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}
