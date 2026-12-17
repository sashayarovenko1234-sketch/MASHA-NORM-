import "./orbit.css";
import { asset } from "./assets";
import { Relief } from "./Relief";
import { originFor } from "./airports";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  geoDistance,
  geoEquirectangular,
  geoGraticule10,
  geoOrthographic,
  geoPath,
} from "d3-geo";
import { feature } from "topojson-client";
import geography from "world-atlas/countries-110m.json";
import { costs, rub, type Place, type Query } from "./model";
import { Icon } from "./Icon";
const land = feature(
  geography as any,
  geography.objects.countries as any,
) as any;
export default function World({ places, q }: { places: Place[]; q: Query }) {
  const specified = location.hash.split("?")[0].split("/")[1];
  const directCinema =
    new URLSearchParams(location.hash.split("?")[1]).get("cinema") === "1";
  const [relief, setRelief] = useState(true);
  const [clouds, setClouds] = useState(true);
  const [pins, setPins] = useState(!directCinema);
  const [orbit, spin] = useState(false);
  const [cinema, expand] = useState(directCinema);
  const [idle, setIdle] = useState(false);
  const wake = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const showControls = useCallback(() => {
    setIdle(false);
    clearTimeout(wake.current);
    if (cinema && !pins && document.documentElement.dataset.motion !== "off")
      wake.current = setTimeout(() => setIdle(true), 3200);
  }, [cinema, pins]);
  useEffect(() => {
    showControls();
    return () => clearTimeout(wake.current);
  }, [showControls]);
  const globe = useRef<SVGSVGElement>(null);
  const suppress = useRef(false);
  const wrap = (v: number) => ((((v + 180) % 360) + 360) % 360) - 180;
  useEffect(() => {
    if (!orbit) return;
    let token = 0,
      last = performance.now();
    function step(now: number) {
      const seconds = Math.min(0.075, Math.max(0, now - last) / 1000);
      last = now;
      if (!document.hidden)
        rotate(([lon, lat]) => [wrap(lon + seconds * 4), lat]);
      token = requestAnimationFrame(step);
    }
    token = requestAnimationFrame(step);
    return () => cancelAnimationFrame(token);
  }, [orbit]);
  useEffect(() => {
    if (!cinema) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    globe.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        expand(false);
        if (directCinema) setPins(true);
      }
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", escape);
    };
  }, [cinema]);
  const [night, setNight] = useState(false);
  const [failed, setFailed] = useState(false);
  const fallback = useCallback(() => {
    setFailed(true);
    setRelief(false);
    setNight(false);
  }, []);
  const [id, setId] = useState(
      places.find((p) => p.id === specified)?.id ?? "japan",
    ),
    [query, search] = useState(""),
    [cap, budget] = useState(""),
    [sphere, mode] = useState(true),
    [zoom, scale] = useState(1);
  const [visaOnly, setVisa] = useState(false),
    [priceLayer, setPrice] = useState(false),
    [country, setCountry] = useState(""),
    [hover, setHover] = useState<Place | null>(null);
  const amounts = useMemo(
    () =>
      Object.fromEntries(
        places.map((v) => {
          const c = costs(v.id, q.tier, q);
          return [
            v.id,
            c.every((n) => n !== null)
              ? c.reduce<number>((s, n) => s + (n || 0), 0)
              : null,
          ];
        }),
      ),
    [places, q],
  );
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const p = places.find((v) => v.id === id) || places[0];
  const [center, rotate] = useState<[number, number]>([p.lon - 12, p.lat - 5]);
  const drag = useRef<{
    x: number;
    y: number;
    center: [number, number];
    pointer: number;
  } | null>(null);
  const filtered = useMemo(
    () =>
      places.filter((v) => {
        if (
          (visaOnly && v.visa !== "Visa-free" && v.iso !== "RU") ||
          (country && v.country !== country)
        )
          return false;
        if (
          !(v.name + " " + v.country)
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        )
          return false;
        if (!cap) return true;
        const amount = amounts[v.id];
        return amount !== null && amount <= Number(cap);
      }),
    [places, query, cap, amounts, visaOnly, country],
  );
  const camera = useRef({ center, zoom });
  useLayoutEffect(() => {
    camera.current = { center, zoom };
  }, [center, zoom]);
  const requestedZoom = useRef(1);
  const zoomFrame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(zoomFrame.current), []);
  const adjustZoom = useCallback((step: number) => {
    const { zoom } = camera.current;
    cancelAnimationFrame(zoomFrame.current);
    const target = Math.min(4, Math.max(0.75, requestedZoom.current + step));
    requestedZoom.current = target;
    if (document.documentElement.dataset.motion === "off") return scale(target);
    const start = performance.now();
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / 320));
      scale(zoom + (target - zoom) * (1 - (1 - t) ** 3));
      if (t < 1) zoomFrame.current = requestAnimationFrame(tick);
    }
    zoomFrame.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => {
    const svg = globe.current;
    if (!svg) return;
    let accumulated = 0;
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      accumulated +=
        e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 160 : 1);
      if (Math.abs(accumulated) >= 48) {
        adjustZoom(accumulated > 0 ? -0.25 : 0.25);
        accumulated = 0;
      }
    };
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, [adjustZoom]);
  const focus = useCallback((dest: Place, resetZoom = false) => {
    const { center, zoom } = camera.current;
    spin(false);
    setPins(true);
    setId(dest.id);
    setHover(null);
    cancelAnimationFrame(frame.current);
    const target: [number, number] = [
      wrap(dest.lon - 7 / (resetZoom ? 1 : zoom)),
      dest.lat,
    ];
    if (document.documentElement.dataset.motion === "off") {
      rotate(target);
      return;
    }
    const started = performance.now(),
      delta = ((((target[0] - center[0] + 540) % 360) + 360) % 360) - 180;
    function step(now: number) {
      const t = Math.min(1, Math.max(0, now - started) / 780),
        e = 1 - (1 - t) ** 3;
      rotate([
        wrap(center[0] + delta * e),
        center[1] + (target[1] - center[1]) * e,
      ]);
      if (t < 1) frame.current = requestAnimationFrame(step);
    }
    frame.current = requestAnimationFrame(step);
  }, []);
  useEffect(() => {
    setHover(null);
    if (filtered.length && !filtered.includes(p)) focus(filtered[0]);
  }, [filtered, p, focus]);
  function pan(dx: number, dy: number) {
    spin(false);
    cancelAnimationFrame(frame.current);
    rotate(([lon, lat]) => [
      wrap(lon + dx / zoom),
      Math.max(-89, Math.min(89, lat + dy / zoom)),
    ]);
  }
  function reset() {
    cancelAnimationFrame(zoomFrame.current);
    requestedZoom.current = 1;
    scale(1);
    focus(p, true);
  }
  const proj = sphere
    ? geoOrthographic()
        .rotate([-center[0], -center[1]])
        .scale(270 * zoom)
        .translate([450, 315])
    : geoEquirectangular()
        .rotate([-center[0], 0])
        .scale(140 * zoom)
        .translate([450, 315 + (center[1] * zoom * 140 * Math.PI) / 180]);
  const path = geoPath(proj);
  const city = originFor(q.origin);
  const origin: [number, number] | undefined = city
    ? [city.lon, city.lat]
    : undefined;
  const visible = (lon: number, lat: number) =>
    !sphere || geoDistance([lon, lat], center) < Math.PI / 2;
  const selected = filtered.some((v) => v.id === p.id);
  const point = proj([p.lon, p.lat]);
  const preview =
    hover && filtered.includes(hover) && visible(hover.lon, hover.lat)
      ? hover
      : selected
        ? p
        : null;
  return (
    <section className="atlas-map" data-cinema={cinema}>
      <div className="map-menu">
        <span className="eyebrow">
          <i />
          ATLAS · {filtered.length} destinations
        </span>
        <h1>World map</h1>
        <label className="quick">
          <Icon name="search" />
          <input
            aria-label="Country or city"
            placeholder="Country or city"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label className="field">
          In-country group budget limit, ₽
          <input
            type="number"
            min="0"
            placeholder="Any"
            value={cap}
            onChange={(e) => budget(e.target.value)}
          />
        </label>
        <label className="field">
          Country
          <select
            aria-label="Country"
            value={country}
            onChange={(e) => setCountry(e.target.value)}
          >
            <option value="">Worldwide</option>
            {useMemo(
              () =>
                [...new Set(places.map((v) => v.country))]
                  .sort()
                  .map((v) => <option key={v}>{v}</option>),
              [places],
            )}
          </select>
        </label>
        <div className="map-filters">
          <label>
            <input
              type="checkbox"
              checked={visaOnly}
              onChange={(e) => setVisa(e.target.checked)}
            />{" "}
            Visa-free
          </label>
          <label>
            <input
              type="checkbox"
              checked={priceLayer}
              onChange={(e) => setPrice(e.target.checked)}
            />{" "}
            Budget
          </label>
        </div>
        {useMemo(
          () => (
            <div className="map-list">
              {filtered.map((v) => (
                <button
                  key={v.id}
                  aria-current={v === p}
                  onClick={() => focus(v)}
                >
                  {v.name}
                  <small>{v.country}</small>
                </button>
              ))}
              {!filtered.length && <p>No destinations match these filters.</p>}
            </div>
          ),
          [filtered, p, focus],
        )}
      </div>
      <div
        className="map-panel"
        data-terrain={sphere && relief}
        data-idle={idle}
        onPointerMove={showControls}
        onPointerDown={showControls}
        onKeyDown={showControls}
        onFocus={showControls}
      >
        <div className="map-actions">
          {sphere && (
            <button
              aria-pressed={relief}
              onClick={() => {
                setFailed(false);
                setRelief(!relief);
              }}
            >
              Terrain
            </button>
          )}
          {sphere && relief && (
            <button aria-pressed={night} onClick={() => setNight(!night)}>
              Night lights
            </button>
          )}
          <button
            onClick={() => {
              spin(false);
              mode(!sphere);
              setHover(null);
            }}
          >
            {sphere ? "Flat map" : "Globe"}
          </button>
          {sphere && relief && (
            <button aria-pressed={clouds} onClick={() => setClouds(!clouds)}>
              Clouds
            </button>
          )}
          <button
            aria-pressed={pins}
            onClick={() => {
              setHover(null);
              setPins(!pins);
            }}
          >
            Places
          </button>
        </div>
        <div className="orbital-tools">
          {sphere && (
            <button
              title={orbit ? "Pause rotation" : "Rotate globe"}
              aria-label={orbit ? "Pause rotation" : "Rotate globe"}
              aria-pressed={orbit}
              onClick={() => {
                cancelAnimationFrame(frame.current);
                spin(!orbit);
                setHover(null);
              }}
            >
              <Icon name={orbit ? "pause" : "play"} size={16} />
            </button>
          )}
          <button
            title="Zoom in"
            aria-label="Zoom in"
            disabled={zoom >= 4}
            onClick={() => adjustZoom(0.25)}
          >
            +
          </button>
          <button
            title="Zoom out"
            aria-label="Zoom out"
            disabled={zoom <= 0.75}
            onClick={() => adjustZoom(-0.25)}
          >
            −
          </button>
          <button
            title="Return to destination"
            aria-label="Reset view"
            onClick={reset}
          >
            <Icon name="compass" />
          </button>
          <button
            title={cinema ? "Exit cinema" : "Cinema view"}
            aria-label={cinema ? "Exit cinema" : "Cinema view"}
            onClick={() => {
              if (cinema && directCinema) setPins(true);
              expand(!cinema);
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path
                d={
                  cinema
                    ? "M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"
                    : "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"
                }
              />
            </svg>
          </button>
        </div>
        {sphere && failed && (
          <span className="earth-note" role="status">
            Terrain unavailable · Vector map
          </span>
        )}
        {sphere && relief && night && (
          <a className="earth-note" href={asset("/credits.html")}>
            NASA Black Marble · 2016
          </a>
        )}
        {sphere && relief && (
          <span className="earth-loading" role="status">
            Loading Earth…
          </span>
        )}
        <svg
          viewBox="0 0 900 640"
          className="earth"
          ref={globe}
          tabIndex={0}
          role="group"
          aria-label="Destination map. Drag or use arrow keys to rotate. Use plus and minus to zoom."
          onKeyDown={(e) => {
            if (
              e.target !== e.currentTarget ||
              e.ctrlKey ||
              e.metaKey ||
              e.altKey
            )
              return;
            if (e.key === "+" || e.key === "=" || e.key === "-")
              adjustZoom(e.key === "-" ? -0.25 : 0.25);
            else if (e.key.startsWith("Arrow"))
              pan(
                (Number(e.key === "ArrowRight") -
                  Number(e.key === "ArrowLeft")) *
                  12,
                (Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown")) *
                  12,
              );
            else if (e.key === "Home") reset();
            else return;
            e.preventDefault();
          }}
          onDoubleClick={(e) => {
            if (!(e.target as Element).closest("[data-marker]"))
              adjustZoom(0.5);
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            spin(false);
            cancelAnimationFrame(frame.current);
            suppress.current = false;
            drag.current = {
              x: e.clientX,
              y: e.clientY,
              center,
              pointer: e.pointerId,
            };
            if (!(e.target as Element).closest("[data-marker]"))
              e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerCancel={() => (drag.current = null)}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={(e) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId))
              drag.current = null;
          }}
          onPointerMove={(e) => {
            const a = drag.current;
            if (!a || a.pointer !== e.pointerId) return;
            const dx = e.clientX - a.x,
              dy = e.clientY - a.y;
            if (!suppress.current && Math.hypot(dx, dy) < 4) return;
            suppress.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setHover(null);
            const rect = e.currentTarget.getBoundingClientRect();
            const unit =
              180 /
              Math.PI /
              (sphere ? 270 : 140) /
              zoom /
              Math.min(rect.width / 900, rect.height / 640);
            rotate([
              wrap(a.center[0] - dx * unit),
              Math.max(-89, Math.min(89, a.center[1] + dy * unit)),
            ]);
          }}
        >
          {(!sphere || !relief) && (
            <>
              <defs>
                <radialGradient id="ocean" cx=".35" cy=".29" r=".8">
                  <stop stopColor="#57736a" />
                  <stop offset=".7" stopColor="#294640" />
                  <stop offset="1" stopColor="#132924" />
                </radialGradient>
                <radialGradient id="rim" cx=".32" cy=".32" r=".72">
                  <stop offset=".42" stopColor="#15231f" stopOpacity="0" />
                  <stop offset="1" stopColor="#071410" stopOpacity=".72" />
                </radialGradient>
              </defs>
              <path
                d={path({ type: "Sphere" }) || ""}
                fill="url(#ocean)"
                stroke="#819486"
              />
              {land.features.map((f: any, i: number) => (
                <path
                  key={i}
                  d={path(f) || ""}
                  fill="#b9bb9a"
                  stroke="#71867a"
                  strokeWidth=".65"
                />
              ))}
              <path
                d={path(geoGraticule10()) || ""}
                fill="none"
                stroke="#d4e6cd"
                strokeOpacity=".14"
                strokeWidth=".7"
              />
              {sphere && (
                <path d={path({ type: "Sphere" }) || ""} fill="url(#rim)" />
              )}
            </>
          )}
          {sphere && relief && (
            <Relief
              clouds={clouds}
              center={center}
              zoom={zoom}
              night={night}
              unavailable={fallback}
            />
          )}
          {pins && selected && origin && (
            <path
              d={
                path({
                  type: "LineString",
                  coordinates: [origin, [p.lon, p.lat]],
                }) || ""
              }
              stroke="#ffc28e"
              strokeWidth="2"
              fill="none"
              className="flight"
            />
          )}
          {pins &&
            filtered
              .filter((v) => visible(v.lon, v.lat))
              .map((v) => {
                const [cx, cy] = proj([v.lon, v.lat])!;
                return (
                  <g
                    key={v.id}
                    data-marker={v.id}
                    opacity={
                      sphere && v !== p
                        ? Math.min(
                            1,
                            Math.max(
                              0.18,
                              Math.cos(geoDistance([v.lon, v.lat], center)) *
                                3.6,
                            ),
                          )
                        : 1
                    }
                    onPointerEnter={() => {
                      if (!drag.current && !orbit) setHover(v);
                    }}
                    onPointerLeave={() => setHover(null)}
                    onClick={() => {
                      if (!suppress.current) focus(v);
                    }}
                    className="marker"
                  >
                    <title>
                      {v.name} · {v.country}
                    </title>
                    <circle cx={cx} cy={cy} r="9" fill="transparent" />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={v === p ? 4.7 : v === hover ? 4 : 2.35}
                      fill={
                        priceLayer
                          ? amounts[v.id] === null
                            ? "#b9b8ad"
                            : amounts[v.id]! < 100000
                              ? "#83c995"
                              : amounts[v.id]! < 250000
                                ? "#ffc376"
                                : "#ef8073"
                          : v.id === id
                            ? "#ffb17a"
                            : sphere && relief && night
                              ? "#72e0ff"
                              : "#ffe6c1"
                      }
                      stroke="#0d283d"
                      strokeWidth=".85"
                    />
                  </g>
                );
              })}
          {pins && selected && point && visible(p.lon, p.lat) && (
            <g pointerEvents="none">
              <circle
                cx={point[0]}
                cy={point[1]}
                r="10"
                stroke="#fff4d1"
                strokeWidth="1.25"
                fill="#ffb47940"
              />
              <circle
                cx={point[0]}
                cy={point[1]}
                r="4"
                fill="#ffb67e"
                stroke="white"
              />
              <text
                textAnchor={point[0] > 665 ? "end" : "start"}
                x={point[0] + (point[0] > 665 ? -15 : 15)}
                y={point[1] + (point[1] < 40 ? 20 : -10)}
                className="map-label"
              >
                {p.name}
              </text>
            </g>
          )}
        </svg>
        {pins && priceLayer && (
          <div className="map-key">
            In-country budget · green below 100,000 ₽ · amber below 250,000 ₽ ·
            red from 250,000 ₽ · grey when unavailable
          </div>
        )}
        {p.id === "vladivostok" && selected && (
          <a className="port-descent" href="#city/vladivostok">
            <Icon name="plane" size={18}/> Fly to Vladivostok
          </a>
        )}
        {pins && preview && (
          <a href={"#place/" + preview.id} className="map-card">
            {preview.image && <img src={preview.image} alt="" />}
            <div>
              <small>{preview.country}</small>
              <h3>{preview.name}</h3>
              <span>
                {amounts[preview.id] !== null
                  ? rub(amounts[preview.id]!)
                  : "Budget unavailable"}{" "}
                · View guide →
              </span>
            </div>
          </a>
        )}
        <a className="carto" href={asset("/credits.html#earth")}>
          {sphere && relief ? "Solar System Scope · NASA" : "Natural Earth"} ↗
        </a>
      </div>
    </section>
  );
}
