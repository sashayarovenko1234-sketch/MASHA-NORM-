import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
import { Skyline } from "./Skyline";
import { HarbourLight } from "./HarbourLight";
import PortStory from "./PortStory";
import "./port-experience.css";

const Tour = lazy(() => import("./HarbourTour"));
import type { JournalEntry } from "./PhotoJournal";
const Journal = lazy(() => import("./PhotoJournal"));
const Harbor = lazy(() => import("./Harbor"));
const PortModels = lazy(() => import("./PortModels"));
const day = ["Dawn", "Morning", "Sunset", "Night"];
const seasons = ["Spring", "Summer", "Autumn", "Winter"];
const photos = [
  "dawn",
  "morning",
  "sunset",
  "lights",
  "spring",
  "summer",
  "autumn",
  "winter",
];
const photograph = (index: number) =>
  asset("media/voyage/" + photos[index] + ".webp");

function Viewport({ id, children }: { id: string; children: ReactNode }) {
  const section = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: "480px" },
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={section} id={id} className="port-chapter" tabIndex={-1}>
      {ready && (
        <Suspense fallback={<p className="wrap">Opening 3D view…</p>}>
          {children}
        </Suspense>
      )}
    </div>
  );
}

function Panorama({ scene, paused }: { scene: number; paused: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const [{ display, previous }, setDisplay] = useState({
    display: 3,
    previous: 3,
  });
  const [error, fail] = useState(false);
  useEffect(() => {
    let current = true;
    const image = new Image();
    image.src = photograph(scene);
    fail(false);
    image.decode().then(
      () => {
        if (current)
          setDisplay((old) =>
            old.display === scene
              ? old
              : { display: scene, previous: old.display },
          );
      },
      () => {
        if (current) fail(true);
      },
    );
    return () => {
      current = false;
    };
  }, [scene]);
  useEffect(() => {
    const node = frame.current!.parentElement!;
    if (paused) return;
    function move(event: PointerEvent) {
      if (event.pointerType === "mouse" && scrollY < innerHeight) {
        node.style.setProperty(
          "--pan",
          (0.5 - event.clientX / innerWidth) * 18 + "px",
        );
      }
    }
    function drift() {
      node.style.setProperty(
        "--lift",
        Math.min(innerHeight, scrollY) * 0.17 + "px",
      );
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("scroll", drift);
    return () => {
      node.style.removeProperty("--pan");
      node.style.removeProperty("--lift");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", drift);
    };
  }, [paused]);
  return (
    <>
      <div
        ref={frame}
        className="port-pan"
        aria-hidden="true"
        style={{
          background: "center / cover url(" + photograph(previous) + ")",
        }}
      >
        <div className="port-print" key={display}>
          <img
            src={photograph(display)}
            fetchPriority="high"
            alt=""
            onError={(e) => {
              if (!e.currentTarget.src.endsWith("vladivostok-wide.webp"))
                e.currentTarget.src = asset("media/vladivostok-wide.webp");
            }}
          />
          {!paused && display === 3 && <HarbourLight />}
          {!paused && [0, 3, 5].includes(display) && (
            <div className="port-haze" />
          )}
          {display === 3 && (
            <div className="port-beacons">
              <i />
              <i />
            </div>
          )}
        </div>
      </div>
      {display === 3 && (
        <div
          className="port-pylon"
          aria-hidden="true"
          style={{ backgroundImage: "url(" + photograph(3) + ")" }}
        />
      )}
      {error && (
        <span className="port-error" role="status">
          Photograph unavailable
        </span>
      )}
    </>
  );
}

type Props = {
  paused: boolean;
  reduce: boolean;
  toggle: () => void;
  showAlbum: () => void;
  onPlace: (id: string) => void;
};
export function PortExperience({
  paused,
  reduce,
  toggle,
  onPlace,
  showAlbum,
}: Props) {
  const [journal, openJournal] = useState<JournalEntry | null>(() => {
    const section = ["photography", "panoramas", "compare", "films"].indexOf(
      new URLSearchParams(location.hash.split("?")[1]).get("view") ?? "",
    );
    return section < 0 ? null : { section };
  });
  const [skyline, openSkyline] = useState(false);
  const [tour, showTour] = useState(
    () =>
      new URLSearchParams(location.hash.split("?")[1]).get("view") === "tour",
  );
  const [film, play] = useState(false);
  const [seasonal, switchMode] = useState(false);
  const directHarbour = location.hash.endsWith("?view=harbour");
  const [time, setTime] = useState(directHarbour ? 1 : 3);
  const [season, setSeason] = useState(directHarbour ? 1 : 2);
  function visit(id: string) {
    const target = document.getElementById(id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ behavior: paused ? "instant" : "smooth" });
  }
  useEffect(() => {
    if (directHarbour) {
      document
        .getElementById("port-harbor")
        ?.scrollIntoView({ behavior: "instant" });
    }
  }, []);
  return (
    <>
      {journal && (
        <Suspense
          fallback={
            <div className="tour-loading" role="status">
              Opening photographs…
            </div>
          }
        >
          <Journal
            entry={journal}
            paused={paused}
            close={() => {
              openJournal(null);
              if (
                /\?view=(photography|panoramas|compare|films)$/.test(
                  location.hash,
                )
              )
                history.replaceState(null, "", "#city/vladivostok");
            }}
          />
        </Suspense>
      )}
      {tour && (
        <Suspense
          fallback={
            <div role="status" className="tour-loading">
              Opening tour…
            </div>
          }
        >
          <Tour
            still={paused}
            close={() => {
              showTour(false);
              if (location.hash.endsWith("?view=tour"))
                history.replaceState(null, "", "#city/vladivostok");
            }}
          />
        </Suspense>
      )}
      <section className="ce-cover" aria-label="Vladivostok panorama">
        <Panorama
          scene={seasonal ? season + 4 : time}
          paused={paused || film || skyline || tour || !!journal}
        />
        <div className="port-intro">
          <a href="#country/RU">
            <i />
            Russia &nbsp; / &nbsp; Primorsky Krai
          </a>
          <h1>Vladivostok</h1>
          <p>Where the hills meet the Pacific</p>
          <div className="port-actions">
            <button onClick={() => showTour(true)}>
              <Icon name="play" size={18} />
              Experience Vladivostok <small>1:00</small>
            </button>
            <button onClick={() => play(true)}>
              <Icon name="play" size={18} />
              Watch film
            </button>
            <button onClick={() => visit("port-harbor")}>
              <Icon name="layers" />
              Explore in 3D
            </button>
          </div>
        </div>
        <button
          className="sky-entry"
          aria-label="360° panorama from 2007"
          onClick={() => openSkyline(true)}
        >
          <strong>360°</strong>
          <span>2007 archive</span>
        </button>
        {skyline && (
          <Skyline paused={paused} close={() => openSkyline(false)} />
        )}
        <div className="port-deck">
          <div className="port-index">
            <button onClick={() => visit("port-places")}>
              105 places <Icon name="arrow" size={18} />
            </button>
            <button
              className="port-album-link"
              onClick={() => {
                showAlbum();
                visit("port-places");
              }}
            >
              Photo atlas <Icon name="arrow" size={18} />
            </button>
            <a href="#map/vladivostok?cinema=1">
              <Icon name="world" size={16} />
              43°07′ N &nbsp; 131°53′ E
            </a>
          </div>
          <div className="port-selector">
            <div className="port-modes">
              <button
                aria-pressed={!seasonal}
                onClick={() => switchMode(false)}
              >
                Time of day
              </button>
              <button aria-pressed={seasonal} onClick={() => switchMode(true)}>
                Seasons
              </button>
              {!reduce && (
                <button
                  aria-label={paused ? "Resume motion" : "Pause motion"}
                  onClick={toggle}
                >
                  <Icon name={paused ? "play" : "pause"} size={16} />
                </button>
              )}
            </div>
            <div className="port-reel">
              {(seasonal ? seasons : day).map((label, i) => (
                <button
                  key={label}
                  aria-pressed={(seasonal ? season : time) === i}
                  onClick={() => (seasonal ? setSeason(i) : setTime(i))}
                >
                  <span
                    style={{
                      backgroundImage:
                        "url(" + photograph(i + (seasonal ? 4 : 0)) + ")",
                    }}
                  />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="port-journal" aria-label="Photographic collections">
        <div>
          <span>Vladivostok · Photo journal</span>
          <h2>Above the bay</h2>
        </div>
        <div className="port-prints">
          {["From above", "Panoramas", "Day & night", "Films"].map(
            (name, i) => (
              <button key={name} onClick={() => openJournal({ section: i })}>
                <img
                  loading="lazy"
                  alt=""
                  src={asset(
                    "media/" +
                      [
                        "album/u-gb-1.webp",
                        "album/u-rb-26.webp",
                        "album/u-vc-69.webp",
                        "journal/lighthouse.webp",
                      ][i],
                  )}
                />
                {i === 2 && (
                  <img
                    loading="lazy"
                    alt=""
                    src={asset("media/album/u-vc-54.webp")}
                  />
                )}
                <span>
                  {name} <Icon name="arrow" />
                </span>
              </button>
            ),
          )}
        </div>
      </section>
      <PortStory
        paused={paused || !!journal}
        film={film}
        closeFilm={() => play(false)}
      />
      <Viewport id="port-harbor">
        <div className="port-light">
          <select
            aria-label="Harbour lighting"
            value={time}
            onChange={(event) => setTime(+event.target.value)}
          >
            {day.map((t, i) => (
              <option value={i} key={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            aria-label="Harbour season"
            value={season}
            onChange={(event) => setSeason(+event.target.value)}
          >
            {seasons.map((t, i) => (
              <option value={i} key={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <Harbor
          time={time}
          season={season}
          paused={paused || film || skyline || tour || !!journal}
          onPhoto={(place) =>
            openJournal({ section: place === 5 ? 1 : 4, place })
          }
          onPlace={onPlace}
        />
      </Viewport>
      <Viewport id="port-models">
        <PortModels paused={paused || film || skyline || tour || !!journal} />
      </Viewport>
    </>
  );
}
