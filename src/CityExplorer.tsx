import { PortAlbum, PlacePhotos } from "./PortAlbum";
import { asset } from "./assets";
import { PortExperience } from "./PortExperience";
import { useEffect, useState, lazy, Suspense } from "react";
import places from "./data/vladivostok-places.json";
const CityMap = lazy(() => import("./CityMap"));
import { read, save, type Query } from "./model";
import { Icon } from "./Icon";
import "./city-explorer.css";

const categories = [
  ["sightseeing", "Sightseeing"],
  ["beaches", "Beaches"],
  ["nature", "Nature"],
  ["food", "Food"],
  ["culture", "Culture"],
  ["photo-spots", "Photo spots"],
  ["nightlife", "Nightlife"],
  ["shopping", "Shopping"],
];
type Stop = (typeof places)[number];
const categoryName = (key: string) =>
  categories.find(([id]) => id === key)?.[1] ?? key;
const stopNumber = (p: Stop) => String(places.indexOf(p) + 1).padStart(2, "0");
function DayPicker({ stop, q }: { stop: Stop; q: Query }) {
  const key = "plan/vladivostok";
  const plan = read<{ date: string; days: string[] } | null>(key, null);
  const days: string[] =
    Array.isArray(plan?.days) &&
    plan.days.length &&
    plan.days.every((d) => typeof d === "string")
      ? plan.days
      : Array(q.nights + 1).fill("");
  const [day, choose] = useState(0);
  const [error, fail] = useState(false);
  const [, refresh] = useState(0);
  const included = days[day].split(" · ").includes(stop.name);
  function add() {
    const next = days.slice();
    next[day] = [days[day], stop.name].filter(Boolean).join(" · ");
    save(key, { date: plan?.date ?? q.date, days: next });
    fail(read<{ days: string[] } | null>(key, null)?.days?.[day] !== next[day]);
    refresh((v) => v + 1);
  }
  return (
    <div className="ce-save">
      <select
        aria-label="Itinerary day"
        value={day}
        onChange={(e) => choose(Number(e.target.value))}
      >
        {days.map((_, i) => (
          <option value={i} key={i}>
            Day {i + 1}
          </option>
        ))}
      </select>
      <button className="primary" disabled={included} onClick={add}>
        {included ? "Added to plan" : "Add to plan"}
      </button>
      <a className="under" href="#plan/vladivostok">
        View itinerary
      </a>
      {error && (
        <span role="alert">
          Could not save your plan. Check browser storage.
        </span>
      )}
    </div>
  );
}
export default function CityExplorer({
  q,
  reduce,
}: {
  q: Query;
  reduce: boolean;
}) {
  const directAlbum = new URLSearchParams(location.hash.split("?")[1]).get("view") === "gallery";
  const [paused, pause] = useState(false);
  const still = reduce || paused;
  useEffect(() => {
    if (directAlbum || new URLSearchParams(location.hash.split("?")[1]).has("place")) {
      document.querySelector(".ce-content")?.scrollIntoView();
    }
  }, []);
  const [category, filter] = useState("all");
  const [view, setView] = useState<"list" | "map" | "gallery">(directAlbum ? "gallery" : "list");
  const [selected, select] = useState(
    () =>
      places.find(
        (p) =>
          p.id ===
          new URLSearchParams(location.hash.split("?")[1]).get("place"),
      ) ?? places[0],
  );
  const [term, search] = useState("");
  const [setting, setSetting] = useState("");
  const query = term.toLowerCase().trim();
  const filtered = places.filter(
    (p) =>
      (category === "all" || p.category === category) &&
      (!setting || p.setting === setting) &&
      (!query ||
        [p.name, p.area, p.description, categoryName(p.category)]
          .join(" ")
          .toLowerCase()
          .includes(query)),
  );
  const active = filtered.includes(selected) ? selected : filtered[0];
  const reset = () => {
    filter("all");
    search("");
    setSetting("");
  };
  function openPhoto(p: Stop) {
    reset();
    select(p);
    setView("list");
    requestAnimationFrame(() =>
      document.querySelector(".ce-layout")?.scrollIntoView({ block: "start" }),
    );
  }
  return (
    <article className={still ? "city-explorer is-still" : "city-explorer"}>
      <PortExperience
        paused={still}
        reduce={reduce}
        toggle={() => pause(!paused)}
        showAlbum={() => setView("gallery")}
        onPlace={(id) => {
          const place = places.find((p) => p.id === id);
          if (place) openPhoto(place);
        }}
      />
      <div className="ce-content" id="port-places" tabIndex={-1}>
        <div className="ce-section-title">
          <div>
            <p className="eyebrow">City field guide · {places.length} stops</p>
            <h2>Places to explore</h2>
          </div>
          <div className="ce-tabs">
            {(["list", "map", "gallery"] as const).map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v === "list" ? "List" : v === "map" ? "Map" : "Gallery"}
              </button>
            ))}
          </div>
        </div>
        {view === "gallery" ? (
          <PortAlbum visit={openPhoto} categoryName={categoryName} />
        ) : (
          <>
            <div className="ce-tools">
              <input
                type="search"
                aria-label="Search places in Vladivostok"
                placeholder="Search by name, area or activity"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Setting"
                value={setting}
                onChange={(e) => setSetting(e.target.value)}
              >
                <option value="">All settings</option>
                <option>Outdoors</option>
                <option>Indoors</option>
                <option value="Mixed">Indoor &amp; outdoor</option>
              </select>
              <span role="status">
                {filtered.length} of {places.length} places
              </span>
              <button
                className="under"
                onClick={reset}
                disabled={!term && !setting && category === "all"}
              >
                Reset filters
              </button>
            </div>
            <div className="ce-filters" aria-label="Place categories">
              {[["all", "All places"], ...categories].map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={category === key}
                  onClick={() => filter(key)}
                >
                  {label}
                </button>
              ))}
            </div>
            {!active ? (
              <p className="empty">
                No places match these filters. Try another area or reset the
                filters.
              </p>
            ) : (
              <div className="ce-layout">
                {view === "map" ? (
                  <Suspense fallback={<p>Loading city map…</p>}>
                    <CityMap
                      key={JSON.stringify([category, setting, term])}
                      stops={filtered}
                      active={active}
                      select={select}
                    />
                  </Suspense>
                ) : (
                  <div
                    className="ce-place-list"
                    aria-label="Places"
                    ref={(el) => {
                      if (el) {
                        const b = el.querySelector<HTMLElement>(
                          "[aria-pressed=true]",
                        );
                        if (
                          b &&
                          (b.offsetTop < el.scrollTop ||
                            b.offsetTop + b.offsetHeight >
                              el.scrollTop + el.clientHeight)
                        )
                          el.scrollTop = b.offsetTop;
                      }
                    }}
                  >
                    {filtered.map((p) => (
                      <button
                        key={p.id}
                        aria-pressed={active.id === p.id}
                        onClick={() => select(p)}
                      >
                        <span className="ce-no">{stopNumber(p)}</span>
                        <span>
                          {p.name}
                          <small>
                            {categoryName(p.category)} · {p.area}
                          </small>
                        </span>
                        <Icon name="arrow" size={18} />
                      </button>
                    ))}
                  </div>
                )}
                <section className="ce-details" aria-live="polite">
                  <div className="ce-details-top">
                    <span>{categoryName(active.category)}</span>
                    <span>
                      {stopNumber(active)} / {places.length}
                    </span>
                  </div>
                  <PlacePhotos key={active.id} stop={active} />
                  <h3>{active.name}</h3>
                  <div className="ce-meta">
                    {active.area} · {active.setting}
                  </div>
                  <p>{active.description}</p>
                  <dl>
                    {[
                      ["When to go", active.season],
                      ["What to bring", active.pack],
                      ["Costs & access", active.fees],
                    ].map(([l, v]) => (
                      <div key={l}>
                        <dt>{l}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <DayPicker stop={active} q={q} />
                  <div className="ce-links">
                    <a
                      href={
                        "https://www.openstreetmap.org/?mlat=" +
                        active.lat +
                        "&mlon=" +
                        active.lon +
                        "#map=17/" +
                        active.lat +
                        "/" +
                        active.lon
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open location ↗
                    </a>
                    <a href={"#city/vladivostok?place=" + active.id}>
                      Permalink
                    </a>
                    <a
                      className="under"
                      href={active.source}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {active.sourceLabel} ↗
                    </a>
                  </div>
                </section>
              </div>
            )}
          </>
        )}
        <p className="ce-credits">
          Check current opening hours, admission and access with the venue
          before setting out.{" "}
          <a href={asset("/credits.html#vladivostok")}>
            Photo and map credits ↗
          </a>
        </p>
        <div className="ce-next">
          <a href="#place/vladivostok">
            Vladivostok travel guide <Icon name="arrow" />
          </a>
          <a href="#budget/vladivostok">
            Plan an in-country budget <Icon name="arrow" />
          </a>
        </div>
      </div>
    </article>
  );
}
