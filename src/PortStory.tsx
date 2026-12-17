import { useEffect, useRef, useState } from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
import "./port-story.css";

const frames = [
  {
    image: "voyage/autumn",
    title: "Above the harbour",
    caption: "From above, Golden Bridge draws the two shores together.",
  },
  {
    image: "voyage/street",
    title: "Admirala Fokina",
    caption:
      "Follow the pedestrian street down the hill towards the waterfront.",
  },
  {
    image: "voyage/lighthouse",
    title: "The water’s edge",
    caption: "A narrow spit of shingle leads out to Tokarevsky Lighthouse.",
  },
  {
    image: "voyage/city",
    title: "After dusk",
    caption:
      "In the old centre, the last blue light catches the windows above the street.",
  },
].map((frame) => ({ ...frame, src: asset("media/" + frame.image + ".webp") }));

// Shape filtered noise into overlapping swells, generated only on request.
function surf() {
  const audio = new AudioContext();
  const noise = audio.createBuffer(1, audio.sampleRate * 8, audio.sampleRate);
  const channel = noise.getChannelData(0);
  for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.frequency.value = 650;
  const wave = audio.createOscillator();
  wave.frequency.value = 1 / 9;
  const sweep = audio.createGain();
  sweep.gain.value = 510;
  wave.connect(sweep).connect(filter.frequency);
  const volume = audio.createGain();
  volume.gain.value = 0;
  volume.gain.linearRampToValueAtTime(0.23, audio.currentTime + 1);
  source.connect(filter).connect(volume).connect(audio.destination);
  source.start();
  wave.start();
  return audio;
}

function Frame({ index, moving }: { index: number; moving: boolean }) {
  const frame = frames[index];
  return (
    <>
      {frames.map((item, i) => (
        <img
          key={item.src}
          className="port-negative"
          alt=""
          src={item.src}
          loading="lazy"
          data-active={index === i}
          data-moving={moving}
        />
      ))}
      <div key={index} className="port-caption">
        <h2>{frame.title}</h2>
        <p>{frame.caption}</p>
      </div>
    </>
  );
}

function Screening({
  start,
  autoplay,
  close,
}: {
  start: number;
  autoplay: boolean;
  close: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const [index, select] = useState(start);
  const showVideo = index === 0 && !failed;
  const [playing, play] = useState(autoplay);
  const [audible, sound] = useState(false);
  const [hidden, hide] = useState(document.hidden);
  const active = playing && !hidden;
  function step(direction: number) {
    select((current) => (current + direction + frames.length) % frames.length);
  }

  useEffect(() => {
    const element = modal.current!;
    element.showModal();
    const update = () => hide(document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => {
      element.close();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);

  useEffect(() => {
    const clip = video.current;
    if (showVideo && clip) {
      if (!active) return;
      let cancelled = false;
      clip.play().catch(() => {
        if (!cancelled) fail(true);
      });
      return () => {
        cancelled = true;
        clip.pause();
      };
    }
    if (!active) return;
    const timer = window.setTimeout(() => {
      if (index === frames.length - 1) play(false);
      else step(1);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [index, active, showVideo]);

  useEffect(() => {
    if (!audible || hidden) return;
    const audio = surf();
    return () => {
      void audio.close();
    };
  }, [audible, hidden]);

  return (
    <dialog
      ref={modal}
      className="port-screen"
      aria-label="Vladivostok photo journey"
      onCancel={close}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
      }}
    >
      <Frame index={index} moving={active && !showVideo} />
      {showVideo && (
        <video
          ref={video}
          className="port-negative"
          data-active="true"
          muted
          playsInline
          poster={frames[0].src}
          src={asset("/media/port-film.mp4")}
          aria-label="Aerial view of Golden Bridge over Golden Horn Bay"
          onError={() => fail(true)}
          onEnded={() => select(1)}
        />
      )}
      <div className="port-bar">
        <span>
          Vladivostok &nbsp; / &nbsp; {index + 1} of {frames.length}
        </span>
        <button aria-label="Close photo journey" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      <div className="port-controls">
        {typeof AudioContext !== "undefined" && (
          <button aria-pressed={audible} onClick={() => sound(!audible)}>
            Surf {audible ? "on" : "off"}
          </button>
        )}
        <button aria-label="Previous photograph" onClick={() => step(-1)}>
          <Icon name="back" />
        </button>
        <button
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
          onClick={() => {
            if (!playing && index === frames.length - 1) select(0);
            play(!playing);
          }}
        >
          <Icon name={playing ? "pause" : "play"} />
        </button>
        <button aria-label="Next photograph" onClick={() => step(1)}>
          <Icon name="chev" />
        </button>
      </div>
    </dialog>
  );
}

export default function PortStory({
  paused,
  film,
  closeFilm,
}: {
  paused: boolean;
  film: boolean;
  closeFilm: () => void;
}) {
  const track = useRef<HTMLElement>(null);
  const [index, select] = useState(0);
  const [expanded, expand] = useState(false);
  useEffect(() => {
    if (paused) return;
    const element = track.current!;
    function sync() {
      const { top, height } = element.getBoundingClientRect();
      const travel = height - element.firstElementChild!.clientHeight;
      if (travel <= 0) return;
      const progress = Math.max(0, Math.min(1, -top / travel));
      const position = progress * (frames.length - 1);
      const nearest = Math.round(position);
      element.style.setProperty("--approach", String(position - nearest));
      select(nearest);
    }
    sync();
    window.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    return () => {
      element.style.removeProperty("--approach");
      window.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, [paused]);

  function jump(next: number) {
    const element = track.current!;
    const { top, height } = element.getBoundingClientRect();
    const travel = height - element.firstElementChild!.clientHeight;
    if (!paused && travel > 0) {
      window.scrollBy({
        top: top + (travel * next) / (frames.length - 1),
        behavior: "instant",
      });
    }
    select(next);
  }
  return (
    <section
      ref={track}
      id="port-story"
      data-paused={paused}
      aria-label="Vladivostok in photographs"
    >
      <div className="port-stage">
        <Frame index={index} moving={!paused && !film && !expanded} />
        <div className="port-bar">
          <span>Photo journal &nbsp; / &nbsp; Vladivostok</span>
          <button onClick={() => expand(true)}>
            Full screen <Icon name="layers" size={17} />
          </button>
        </div>
        <div className="port-strip">
          {frames.map((item, i) => (
            <button
              key={item.src}
              aria-pressed={i === index}
              aria-label={item.title}
              onClick={() => jump(i)}
            >
              <img src={item.src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      </div>
      {(expanded || film) && (
        <Screening
          start={film ? 0 : index}
          autoplay={film && !paused}
          close={() => {
            expand(false);
            if (film) closeFilm();
          }}
        />
      )}
    </section>
  );
}
