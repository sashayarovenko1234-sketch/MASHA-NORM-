import { useState } from "react";
import snapshot from "./data/indicators.json";

const labels = {
  forest: [
    "Forest cover",
    "%",
    "Share of land area. Access to trails and parks varies by city.",
  ],
  urban: [
    "Urban population",
    "%",
    "Share of residents living in urban areas under national definitions.",
  ],
  pm25: [
    "Fine particle exposure",
    " µg/m³",
    "Annual population-weighted PM2.5 exposure. Lower is cleaner.",
  ],
  arrivals: [
    "International arrivals",
    "",
    "Historical tourism volume. A visitor can be counted more than once.",
  ],
} as const;
type Key = keyof typeof labels;
const names: Record<string, string> = snapshot.countries;
const countries = Object.keys(names).sort((a, b) =>
  names[a].localeCompare(names[b], "en"),
);
const keys = Object.keys(labels) as Key[];

function reading(key: Key, iso: string) {
  const values: Record<string, number> = snapshot.indicators[key].values;
  const raw = values[iso];
  if (!Number.isFinite(raw)) return <span>Unavailable</span>;
  const all = Object.values(values);
  const below = all.filter((n) => n < raw).length;
  const tied = all.filter((n) => n === raw).length;
  const rank = below + (tied - 1) / 2;
  const score = 1 + Math.round((9 * rank) / (all.length - 1));
  return (
    <div className="signal-value" key={iso} data-signal={key}>
      <div>
        <strong>
          {raw.toLocaleString("en-US", { maximumFractionDigits: 2 })}
          {labels[key][1]}
        </strong>
        <span>{score} / 10</span>
      </div>
      <div className="country-score-ticks" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <i
            key={i}
            className={i < score ? "lit" : ""}
            style={{ animationDelay: i * 38 + "ms" }}
          />
        ))}
      </div>
    </div>
  );
}

export function CountrySignals({ iso }: { iso: string }) {
  const [other, compare] = useState(iso === "JP" ? "RU" : "JP");
  return (
    <section
      className="country-section signals"
      aria-label="Country comparison"
    >
      <div className="eyebrow">
        <i />
        World Development Indicators
      </div>
      <h2>Beyond the guidebook</h2>
      <div className="signal-row signal-head">
        <small>National figures · {countries.length} countries</small>
        <strong>{names[iso]}</strong>
        <select
          aria-label="Compare country indicators with"
          value={other}
          onChange={(e) => compare(e.target.value)}
        >
          {countries
            .filter((id) => id !== iso)
            .map((id) => (
              <option key={id} value={id}>
                {names[id]}
              </option>
            ))}
        </select>
      </div>
      {keys.map((key) => {
        const { code, year } = snapshot.indicators[key];
        return (
          <div key={key} className="signal-row">
            <div>
              <a
                href={"https://data.worldbank.org/indicator/" + code}
                target="_blank"
                rel="noreferrer"
              >
                {labels[key][0]} · {year} ↗
              </a>
              <small>{labels[key][2]}</small>
            </div>
            {reading(key, iso)}
            {reading(key, other)}
          </div>
        );
      })}
      <p className="sub">
        A higher score means a higher measured value. For cleaner air, look for
        a lower PM2.5 score. Local air quality and crowds can differ from
        national patterns.
      </p>
      <details>
        <summary>How the scores work and where the numbers come from</summary>
        <p>
          Each row uses the latest year available for all {countries.length}{" "}
          countries in the 2019–2025 data. We rank values from low to high,
          average tied ranks and round the relative rank to a scale from 1 to
          10. The scores show position in this collection. They do not measure
          travel quality.
        </p>
        <p>
          Source · World Bank, World Development Indicators. Database update{" "}
          {snapshot.indicators.pm25.updated}. Each row links to its source and
          methodology. ATLAS calculated the relative scores.
        </p>
      </details>
    </section>
  );
}
