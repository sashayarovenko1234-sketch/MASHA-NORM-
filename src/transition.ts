import { asset } from "./assets";
import { flushSync } from "react-dom";

// Only animate loaded, visible photos. Plain navigation remains available
// for direct URLs, off-screen cards, reduced motion and older browsers.
export function openGuide(route: string, render: () => void) {
  if (
    /^map(\/|$)/.test(route) &&
    document.querySelector(".hero") &&
    document.documentElement.dataset.motion === "on" &&
    typeof document.startViewTransition === "function" &&
    !document.hidden
  ) {
    const root = document.documentElement;
    const arrive = () => {
      if (location.hash !== "#" + route) return;
      root.classList.add("enter-orbit");
      const transition = document.startViewTransition(() => {
        if (location.hash === "#" + route) flushSync(render);
      });
      transition.finished.finally(() => root.classList.remove("enter-orbit"));
    };
    void import("./World").then(arrive, () => {
      if (location.hash === "#" + route) render();
    });
    return;
  }
  if (
    route === "city/vladivostok" &&
    document.querySelector(".port-descent") &&
    document.documentElement.dataset.motion === "on" &&
    document.startViewTransition && !document.hidden
  ) {
    const root = document.documentElement;
    const photo = new Image();
    photo.src = asset("/media/voyage/lights.webp");
    const arrived = () => {
      if (location.hash !== "#" + route) return;
      root.style.setProperty("--flight-clouds", "url(" + new URL(asset("/media/earth-clouds.webp"), document.baseURI).href + ")");
      root.classList.add("port-arrival");
      const transition = document.startViewTransition(() => {
        if (location.hash === "#" + route) flushSync(render);
      });
      transition.finished.finally(() => {
        root.classList.remove("port-arrival");
        root.style.removeProperty("--flight-clouds");
      });
    };
    void Promise.race([
      Promise.all([import("./CityExplorer"), photo.decode()]),
      new Promise(resolve => setTimeout(resolve, 900)),
    ]).then(arrived, arrived);
    return;
  }
  const match = /^place\/([\w-]+)$/.exec(route);
  if (
    !match ||
    document.documentElement.dataset.motion !== "on" ||
    !document.startViewTransition ||
    document.hidden
  )
    return render();

  const image = document.querySelector<HTMLImageElement>(
    '.card-image[href="#place/' + match[1] + '"] img',
  );
  if (!image?.naturalWidth) return render();
  const box = image.getBoundingClientRect();
  if (box.bottom <= 0 || box.top >= innerHeight) return render();

  image.style.viewTransitionName = "atlas-photo";
  const transition = document.startViewTransition(() => {
    image.style.removeProperty("view-transition-name");
    // Another hash change may have arrived while Chromium took its snapshot.
    if (location.hash === "#" + route) flushSync(render);
  });
  transition.finished.finally(() =>
    image.style.removeProperty("view-transition-name"),
  );
}
