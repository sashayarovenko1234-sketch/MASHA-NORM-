import { asset } from "./assets";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./style.css";
import "./cinematic.css";
import "./palettes.css";
import type { Place } from "./model";
const root = createRoot(document.getElementById("root")!);
async function start() {
  try {
    const response = await fetch(asset("/data/destinations-en.json"));
    if (!response.ok) throw Error();
    const places = await response.json();
    if (!Array.isArray(places) || !places.length) throw Error();
    const optional = async (name: string) => {
      try {
        return await (await fetch(asset("/data/" + name + ".json"))).json();
      } catch {
        return {};
      }
    };
    const [climate, entry, fx, stays] = await Promise.all(
      ["climate", "entry-en", "rates", "stays"].map(optional),
    );
    for (const p of places as Place[]) {
      p.image = asset(p.image);
      for (const photo of p.gallery ?? []) photo.image = asset(photo.image);
      p.stays = stays[p.id] || [];
      p.climate = climate[p.id];
      p.visa = entry.countries?.[p.iso];
      p.visaSource = entry.source;
      p.visaDate = entry.date;
      p.rate = fx.rates?.[p.currency || ""];
      p.rateDate = fx.date;
    }
    root.render(<App places={places} />);
  } catch {
    root.render(
      <main className="wrap interior">
        <h1>Destinations are temporarily unavailable</h1>
        <button onClick={start}>Try again</button>
      </main>,
    );
  }
}
start();
