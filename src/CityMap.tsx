import { useState } from "react";
import { asset } from "./assets";
import places from "./data/vladivostok-places.json";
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
const xs = points.map((p) => p.x),
  ys = points.map((p) => p.y);
const width = 680,
  height = 510;
const origin = {
  x: (Math.min(...xs) + Math.max(...xs)) / 2,
  y: (Math.min(...ys) + Math.max(...ys)) / 2,
};
const scale = Math.min(
  (width - 90) / (Math.max(...xs) - Math.min(...xs)),
  (height - 90) / (Math.max(...ys) - Math.min(...ys)),
);
export default function CityMap({
  stops,
  active,
  select,
}: {
  stops: Stop[];
  active: Stop;
  select: (p: Stop) => void;
}) {
  const [group, open] = useState<string>("");
  const groups: Group[] = [];
  const toScreen = ({ x, y }: Point) => ({
    x: (x - origin.x) * scale + width / 2,
    y: (y - origin.y) * scale + height / 2,
  });
  for (const p of stops) {
    const pt = toScreen(project(p));
    const existing = groups.find(
      (g) => Math.hypot(g.x - pt.x, g.y - pt.y) < 42,
    );
    if (existing) existing.items.push(p);
    else groups.push({ ...pt, items: [p] });
  }
  const corner = toScreen({ x: -98304, y: -81920 });
  const expanded = groups.find(
    (g) => g.items[0].id === group && g.items.length > 1,
  );
  return (
    <figure className="ce-map">
      <svg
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
        {groups.map(({ x, y, items }) => {
          const one = items.length === 1;
          const item = items[0];
          function pick() {
            if (one) {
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
              onClick={() => select(p)}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
      <figcaption>
        Numbers identify stops. Select a group marked × to see nearby places.{" "}
        <a href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap contributors
        </a>{" "}
        · <a href="https://openfreemap.org/">OpenFreeMap</a> ·{" "}
        <a href="https://openmaptiles.org/">OpenMapTiles</a>
      </figcaption>
    </figure>
  );
}
