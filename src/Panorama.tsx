import { useEffect, useState } from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
export const themes = [
  {
    name: "Japan",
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
    video: asset("/media/como-panorama.mp4"),
    coord: "46°00′ N  ·  9°16′ E",
    id: "italy",
    scene: "Lombardy",
  },
  {
    name: "Norway",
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
  const theme = themes[slide];
  const playing = !paused && !reduce && !hidden && !reading;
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
            {th.video && i === slide && !reduce && !paused && !hidden && (
              <video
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
          <i />
          {theme.name} &nbsp; / &nbsp; {theme.scene}
        </div>
        <h1>
          The world is
          <br />
          <em>closer</em> than you think.
        </h1>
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
      </div>
      <div className="hero-foot">
        <a
          href={"#map/" + theme.id}
          className="viewpoint"
          aria-label={"Locate " + theme.site + " on the globe"}
          onFocus={() => hold(true)}
          onBlur={() => hold(false)}
          onMouseEnter={() => hold(true)}
          onMouseLeave={() => hold(false)}
        >
          <Icon name="world" size={28} />
          <span>
            {theme.site}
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
