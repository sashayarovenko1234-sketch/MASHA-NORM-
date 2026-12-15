import streets from "./data/vladivostok-streets.json";
import { useEffect, useRef, useState } from "react";
import { asset } from "./assets";
import places from "./data/vladivostok-places.json";
import "./map-motion.css";

type Stop = (typeof places)[number];
type Point = { x: number; y: number };
type Group = Point & { items: Stop[] };
// Coordinates in OpenMapTiles units, relative to tile 14194/6013 at z14.
function project(p: Stop) {
  const x = (((p.lon + 180) / 360) * 16384 - 14194) * 4096;
  const y =
    ((1 - Math.asinh(Math.tan((p.lat * Math.PI) / 180)) / Math.PI) * 8192 -
      6013) *
    4096;
  return { x, y };
}
const points = places.map(project);
const centralStation = places.find((p) => p.id === "railway-station")!;
const xs = points.map((p) => p.x),
  ys = points.map((p) => p.y);
const width = 680,
  height = 510;
const origin = {
  x: (Math.min(...xs) + Math.max(...xs)) / 2,
  y: (Math.min(...ys) + Math.max(...ys)) / 2,
};
const baseScale = Math.min(
  (width - 90) / (Math.max(...xs) - Math.min(...xs)),
  (height - 90) / (Math.max(...ys) - Math.min(...ys)),
);
// Southbound span from the local OpenMapTiles road layer in city.svg.
const bridgeStart = { x: 3064, y: 1050 };
const bridgeEnd = { x: 3024, y: 3652 };
const bridgeCenter = {
  x: (bridgeStart.x + bridgeEnd.x) / 2,
  y: (bridgeStart.y + bridgeEnd.y) / 2,
};
const bridgeZoom = (height - 110) / ((bridgeEnd.y - bridgeStart.y) * baseScale);

export default function CityMap({
  stops,
  active,
  select,
}: {
  stops: Stop[];
  active: Stop;
  select: (p: Stop) => void;
}) {
  const bridge = stops.find((p) => p.id === "golden-bridge");
  const [crossing, setCrossing] = useState(false);
  const mapRef = useRef<HTMLElement>(null);
  const [group, open] = useState<string>("");
  const [camera, move] = useState({ ...origin, zoom: 1 });
  const animation = useRef(0);
  const drag = useRef<{ point: Point; start: Point } | null>(null);
  useEffect(() => () => cancelAnimationFrame(animation.current), []);
  const [pinned, pin] = useState<Stop | null>(null);
  const scale = baseScale * camera.zoom;
  const bound = (v: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(v, hi));
  function constrain(center: Point, zoom: number) {
    const t = 1 - 1 / zoom;
    const dx = (t * width) / 2 / baseScale,
      dy = (t * height) / 2 / baseScale;
    return {
      x: bound(center.x, origin.x - dx, origin.x + dx),
      y: bound(center.y, origin.y - dy, origin.y + dy),
      zoom,
    };
  }
  function focus(center: Point, level: number, drive = false) {
    setCrossing(drive);
    open("");
    cancelAnimationFrame(animation.current);
    const target = constrain(center, bound(level, 1, 64));
    if (
      document.documentElement.dataset.motion === "off" ||
      mapRef.current?.closest(".is-still")
    )
      return move(target);
    const start = performance.now();
    function animate(now: number) {
      const t = bound((now - start) / (drive ? 800 : 540), 0, 1);
      if (t === 1) return move(target);
      const ease = 1 - (1 - t) ** 3;
      const zoom = camera.zoom * (target.zoom / camera.zoom) ** ease;
      move(
        constrain(
          {
            x: camera.x + (target.x - camera.x) * ease,
            y: camera.y + (target.y - camera.y) * ease,
          },
          zoom,
        ),
      );
      animation.current = requestAnimationFrame(animate);
    }
    animation.current = requestAnimationFrame(animate);
  }
  function local(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * width) / r.width,
      y: ((e.clientY - r.top) * height) / r.height,
    };
  }
  const groups: Group[] = [];
  const toScreen = ({ x, y }: Point) => ({
    x: (x - camera.x) * scale + width / 2,
    y: (y - camera.y) * scale + height / 2,
  });
  for (const p of pinned
    ? [pinned, ...stops.filter((s) => s !== pinned)]
    : stops) {
    const pt = toScreen(project(p));
    if (pt.x < 14 || pt.x > width - 14 || pt.y < 14 || pt.y > height - 14)
      continue;
    const existing = groups.find(
      (g) => Math.hypot(g.x - pt.x, g.y - pt.y) < 42,
    );
    if (existing) existing.items.push(p);
    else groups.push({ ...pt, items: [p] });
  }
  // Mercator ground resolution at the viewport centre.
  const latitude = Math.atan(
    Math.sinh(Math.PI * (1 - (2 * (6013 + camera.y / 4096)) / 16384)),
  );
  const metersPerUnit =
    (40075016.686 * Math.cos(latitude)) / (16384 * 4096 * scale);
  const bar =
    [10000, 5000, 2000, 1000, 500, 200, 100, 50].find(
      (d) => d / metersPerUnit <= 110,
    ) ?? 50;
  const labels: (Point & { name: string })[] = [];
  if (camera.zoom >= 8)
    for (const street of streets) {
      const { x, y } = toScreen(street);
      if (x < 85 || x > width - 85 || y < 20 || y > height - 20) continue;
      if (
        labels.some(
          (l) =>
            l.name === street.name ||
            (Math.abs(l.x - x) < 155 && Math.abs(l.y - y) < 44),
        )
      )
        continue;
      if (groups.some((g) => Math.abs(g.x - x) < 90 && Math.abs(g.y - y) < 30))
        continue;
      labels.push({ name: street.name, x, y });
    }
  const start = toScreen(bridgeStart);
  const end = toScreen(bridgeEnd);
  const corner = toScreen({ x: -98304, y: -81920 });
  const expanded = groups.find(
    (g) => g.items[0].id === group && g.items.length > 1,
  );
  return (
    <figure ref={mapRef} className="ce-map">
      <div className="ce-navigation">
        <button onClick={() => focus(origin, 1)} disabled={camera.zoom === 1}>
          Overview
        </button>
        <button onClick={() => focus(project(centralStation), 16)}>
          Centre
        </button>
        <button
          onClick={() => {
            pin(active);
            focus(project(active), 32);
          }}
        >
          Find on map
        </button>
        {bridge && (
          <button
            aria-pressed={crossing}
            onClick={() => {
              if (crossing) return setCrossing(false);
              select(bridge);
              pin(bridge);
              focus(bridgeCenter, bridgeZoom, true);
            }}
          >
            Bridge drive
          </button>
        )}
        <button
          aria-label="Zoom out"
          disabled={camera.zoom <= 1}
          onClick={() => focus(camera, camera.zoom / 2)}
        >
          −
        </button>
        <button
          aria-label="Zoom in"
          disabled={camera.zoom >= 64}
          onClick={() => focus(camera, camera.zoom * 2)}
        >
          +
        </button>
      </div>
      <svg
        tabIndex={0}
        data-zoom={camera.zoom}
        className={camera.zoom > 1 ? "ce-zoomed" : ""}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            open("");
            return;
          }
          if (e.key === "+" || e.key === "-") {
            e.preventDefault();
            focus(camera, camera.zoom * (e.key === "+" ? 2 : 0.5));
            return;
          }
          if (!e.key.startsWith("Arrow") || camera.zoom === 1) return;
          e.preventDefault();
          const dx =
            Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
          const dy =
            Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
          focus(
            {
              x: camera.x + (dx * 115) / scale,
              y: camera.y + (dy * 115) / scale,
            },
            camera.zoom,
          );
        }}
        onPointerDown={(e) => {
          if ((e.target as Element).closest(".ce-marker")) return;
          open("");
          if (camera.zoom === 1) return;
          cancelAnimationFrame(animation.current);
          setCrossing(false);
          drag.current = { point: camera, start: local(e) };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const pt = local(e);
          move(
            constrain(
              {
                x: d.point.x + (d.start.x - pt.x) / scale,
                y: d.point.y + (d.start.y - pt.y) / scale,
              },
              camera.zoom,
            ),
          );
        }}
        onLostPointerCapture={() => (drag.current = null)}
        viewBox="0 0 680 510"
        aria-label="Map of Vladivostok and the surrounding bays"
      >
        <image
          href={asset("/media/vladivostok/city.svg")}
          x={corner.x}
          y={corner.y}
          width={196608 * scale}
          height={196608 * scale}
        />
        {crossing && (
          <g className="ce-crossing" pointerEvents="none" aria-hidden="true">
            <path
              d={`M${start.x} ${start.y} L${end.x} ${end.y}`}
              stroke="#ff9262"
              strokeWidth="5"
              strokeLinecap="round"
              pathLength="1"
            />
            <g transform={`translate(${start.x} ${start.y})`}>
              <g
                className="ce-car"
                style={
                  {
                    "--dx": end.x - start.x + "px",
                    "--dy": end.y - start.y + "px",
                  } as React.CSSProperties
                }
              >
                <rect
                  x="-7"
                  y="-13"
                  width="14"
                  height="26"
                  rx="5"
                  fill="#fff5df"
                  stroke="#132f34"
                  strokeWidth="2"
                />
                <path d="M-5 -7H5L4 -3H-4Z M-4 3H4L5 8H-5Z" fill="#234549" />
                <path d="M-5 -11h3M2 -11h3" stroke="#be4420" strokeWidth="2" />
              </g>
            </g>
          </g>
        )}
        <g className="ce-roads" pointerEvents="none">
          {labels.map((l) => (
            <text key={l.name} x={l.x} y={l.y} textAnchor="middle">
              {l.name}
            </text>
          ))}
        </g>
        {groups.map(({ x, y, items }) => {
          const one = items.length === 1;
          const item = items[0];
          function pick() {
            if (one) {
              setCrossing(false);
              select(item);
              open("");
            } else open(group === item.id ? "" : item.id);
          }
          return (
            <g
              className="ce-marker"
              key={item.id}
              tabIndex={0}
              role="button"
              aria-label={
                one
                  ? "Show " + item.name
                  : "Browse " + items.length + " places near " + item.name
              }
              data-count={items.length}
              aria-pressed={items.includes(active)}
              aria-expanded={one ? undefined : expanded?.items[0] === item}
              onClick={pick}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  pick();
                }
              }}
            >
              {items.includes(active) && (
                <ellipse
                  key={active.id}
                  className="ce-pulse"
                  cx={x}
                  cy={y}
                  rx={one ? 16 : 21}
                  ry={one ? 16 : 21}
                  pointerEvents="none"
                />
              )}
              <circle className="ce-disc" cx={x} cy={y} r={one ? 14 : 19} />
              <text x={x} y={y + 4} textAnchor="middle">
                {one ? places.indexOf(item) + 1 : items.length + "×"}
              </text>
              <title>
                {one ? item.name : items.length + " stops · " + item.area}
              </title>
            </g>
          );
        })}
        <g transform="translate(14 460)" pointerEvents="none">
          <rect
            fill="#132f34"
            fillOpacity=".87"
            width={bar / metersPerUnit + 24}
            height={38}
            rx="3"
          />
          <text x="12" y="17" fontSize="12" fill="#fff">
            {bar >= 1000 ? bar / 1000 + " km" : bar + " m"}
          </text>
          <path
            d={"M12 23v5h" + bar / metersPerUnit + "v-5"}
            fill="none"
            stroke="white"
            strokeWidth="2"
          />
        </g>
      </svg>
      {expanded && (
        <div className="ce-group">
          <div>
            <strong>{expanded.items.length} nearby places</strong>
            <button onClick={() => open("")}>Close</button>
          </div>
          {expanded.items.map((p) => (
            <button
              key={p.id}
              aria-pressed={p === active}
              onClick={() => {
                setCrossing(false);
                select(p);
              }}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
      <figcaption>
        {crossing && <strong>Golden Bridge · Illustrated crossing. </strong>}
        Select × for nearby places. Zoom in and drag or use the arrow keys.{" "}
        <a href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>{" "}
        · <a href="https://openfreemap.org/">OpenFreeMap</a> ·{" "}
        <a href="https://openmaptiles.org/">OpenMapTiles</a>
      </figcaption>
    </figure>
  );
}
