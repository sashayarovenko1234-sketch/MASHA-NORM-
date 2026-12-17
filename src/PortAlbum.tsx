import { useState, useRef, useEffect } from "react";
import { asset } from "./assets";
import { Icon } from "./Icon";
import places from "./data/vladivostok-places.json";
import photographs from "./data/port-photos.json";
import tips from "./data/port-tips.json";

type Stop = (typeof places)[number];
type Photograph = {
  id: string;
  file: string;
  author: string;
  license: string;
  url: string;
  season?: string;
};
const notes: Record<string, string> = tips;
const credits = asset("/credits.html#vladivostok");
const original: Photograph[] = [
  ["lighthouse", "voyage/lighthouse", "Ted.ns", "CC BY-SA 4.0"],
  ["vladivostok-funicular", "vladivostok/2", "Chakat Rimm"],
  ["railway-station", "vladivostok/1", "Marc Heiden (Gorilla Jones)"],
  ["gum-kunst-albers", "vladivostok/5", "Digr"],
  ["nicholas-arch", "vladivostok/6", "Digr"],
  ["golden-bridge", "vladivostok/7", "Daniil Ryzhkov"],
  ["millionka-quarter", "vladivostok/8", "Dmitry Kiselev"],
  ["golden-horn", "vladivostok/9", "Vladimir Kobzar"],
  ["lazurnaya-bay", "voyage/summer", "Sergeisemenoff", "CC BY-SA 3.0", "Summer"],
].map(([id, path, author, license = "CC BY-SA 3.0", season]) => ({
  id,
  file: path + ".webp",
  author,
  license,
  url: credits, season,
}));

function entry(photo: Photograph) {
  const stop = places.find((place) => place.id === photo.id);
  if (!stop) return [];
  return [{ ...photo, stop, src: asset("/media/" + photo.file) }];
}

const allFrames = [
  ...original,
  ...photographs.map((photo) => ({ ...photo, file: "album/" + photo.file })),
].flatMap(entry);

type Frame = (typeof allFrames)[number];
const byPlace = new Map<string, Frame[]>();
for (const frame of allFrames) {
  const group = byPlace.get(frame.id) ?? [];
  group.push(frame);
  byPlace.set(frame.id, group);
}

// Show one view of each place before showing the second angle.
const groups = Array.from(byPlace.values());
const album = Array.from({ length: Math.max(...groups.map(group => group.length)) },
  (_, i) => groups.flatMap(group => group[i] ? [group[i]] : [])
).flat();

export function PlacePhotos({ stop }: { stop: Stop }) {
  const [expanded, expand] = useState(false);
  const frames = byPlace.get(stop.id);
  if (!frames) return null;
  return <>
    <button className="ce-photo-open" aria-label={"Open photographs of " + stop.name}
      aria-haspopup="dialog" onClick={() => expand(true)}>
      <img className="ce-photo" src={frames[0].src} alt={stop.name} />
      <span><Icon name="layers" size={16}/>{frames.length} {frames.length === 1 ? "photo" : "photos"}</span>
    </button>
    {expanded && <Lightbox frames={frames} start={0} close={() => expand(false)} visit={() => expand(false)}/>}
  </>;
}

function Lightbox({
  frames,
  start,
  close,
  visit,
}: {
  frames: Frame[];
  start: number;
  close: () => void;
  visit: (stop: Stop) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [index, setIndex] = useState(start);
  const photo = frames[index];
  const canStep = frames.length > 1;
  function step(delta: number) {
    setIndex((value) => (value + delta + frames.length) % frames.length);
  }
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="ce-lightbox"
      aria-label="Vladivostok photo viewer"
      onCancel={close}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
      }}
    >
      <div className="ce-filmbar">
        <span>Vladivostok</span>
        <span>
          {index + 1} / {frames.length}
        </span>
        <button aria-label="Close photo" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      <div
        className="ce-frame"
        onTouchStart={(event) => {
          const touch = event.touches[0];
          swipe.current =
            event.touches.length === 1
              ? { x: touch.clientX, y: touch.clientY }
              : null;
        }}
        onTouchEnd={(event) => {
          if (!swipe.current) return;
          const touch = event.changedTouches[0];
          const dx = touch.clientX - swipe.current.x;
          const dy = touch.clientY - swipe.current.y;
          swipe.current = null;
          if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 1.5))
            step(dx < 0 ? 1 : -1);
        }}
      >
        <img key={photo.src} src={photo.src} alt={photo.stop.name} />
        {canStep && (
          <>
            <button aria-label="Previous photo" onClick={() => step(-1)}>
              <Icon name="back" />
            </button>
            <button aria-label="Next photo" onClick={() => step(1)}>
              <Icon name="chev" />
            </button>
          </>
        )}
      </div>
      <div className="ce-caption" aria-live="polite">
        <div>
          <span>
            {photo.stop.area}
            {photo.season && " · " + photo.season}
          </span>
          <h3>{photo.stop.name}</h3>
          <a href={photo.url} target="_blank" rel="noreferrer">
            {photo.author} · {photo.license} ↗
          </a>
        </div>
        {notes[photo.id] && (
          <div>
            <span>Photo tip</span>
            <p>{notes[photo.id]}</p>
          </div>
        )}
        <button onClick={() => visit(photo.stop)}>
          View place <Icon name="arrow" size={18} />
        </button>
      </div>
    </dialog>
  );
}

export function PortAlbum({
  visit,
  categoryName,
}: {
  visit: (stop: Stop) => void;
  categoryName: (key: string) => string;
}) {
  const [start, open] = useState<number | null>(null);
  const [category, filter] = useState("");
  const [place, setPlace] = useState("");
  const [season, setSeason] = useState("");
  const [limit, setLimit] = useState(15);
  const locations = places.filter(stop => byPlace.has(stop.id) && (!category || stop.category === category))
    .sort((a,b) => a.name.localeCompare(b.name, "en"));
  const matching = album.filter(photo => (!place || photo.id === place) &&
    (!category || photo.stop.category === category));
  const frames = matching.filter(photo => !season || photo.season === season);
  const seasons = ["Spring", "Summer", "Autumn", "Winter"].filter(
    key => matching.some(photo => photo.season === key)
  );
  return (
    <section aria-label="Photographed places">
      <div className="ce-album-header">
        <span role="status">
          {frames.length} {frames.length === 1 ? "photograph" : "photographs"}
        </span>
        <select
          value={category}
          aria-label="Photo category"
          onChange={(event) => {
            filter(event.target.value);
            setPlace("");
            setSeason("");
            setLimit(15);
          }}
        >
          <option value="">All categories</option>
          {[...new Set(album.map((photo) => photo.stop.category))].map(
            (key) => (
              <option key={key} value={key}>
                {categoryName(key)}
              </option>
            ),
          )}
        </select>
        <select aria-label="Photographed place" value={place} onChange={event => {
          setPlace(event.target.value);
          setSeason("");
          setLimit(15);
        }}>
          <option value="">All {locations.length} places</option>
          {locations.map(stop => <option key={stop.id} value={stop.id}>{stop.name}</option>)}
        </select>
        <select aria-label="Photo season" disabled={!seasons.length} value={season} onChange={event => {
          setSeason(event.target.value);
          setLimit(15);
        }}>
          <option value="">All seasons</option>
          {seasons.map(key => <option key={key}>{key}</option>)}
        </select>
      </div>
      <div className="ce-gallery">
        {frames.slice(0, limit).map((photo, index) => (
          <figure key={photo.src}>
            <a
              href={photo.src}
              aria-label={"Enlarge " + photo.stop.name}
              aria-haspopup="dialog"
              onClick={(event) => {
                if (
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                open(index);
              }}
            >
              <img
                src={photo.src}
                alt={photo.stop.name}
                fetchPriority={index < 2 ? "auto" : "low"}
                decoding="async"
              />
              <Icon name="search" size={18} />
            </a>
            <figcaption>
              <button onClick={() => visit(photo.stop)}>
                <span>
                  <small>
                    {categoryName(photo.stop.category)}
                    {photo.season && " · " + photo.season}
                  </small>
                  {photo.stop.name}
                </span>
                <Icon name="arrow" size={20} />
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
      {frames.length > limit && <button className="ce-load" onClick={() => setLimit(limit + 15)}>
        Show more photos · {limit} of {frames.length}
      </button>}
      {start !== null && (
        <Lightbox
          frames={frames}
          start={start}
          close={() => open(null)}
          visit={visit}
        />
      )}
    </section>
  );
}
