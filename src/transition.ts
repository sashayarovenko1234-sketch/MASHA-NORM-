import { flushSync } from "react-dom";

// Only animate loaded, visible photos. Plain navigation remains available
// for direct URLs, off-screen cards, reduced motion and older browsers.
export function openGuide(route: string, render: () => void) {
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
