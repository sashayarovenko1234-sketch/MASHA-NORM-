export const isPages = import.meta.env.MODE === "pages";
export function asset(path: string) {
  return (isPages ? "./public/" : "./") + path.replace(/^\//, "");
}

export function wideCover(place: { id: string; image: string }) {
  return ["vladivostok", "japan", "maafushi"].includes(place.id)
    ? asset("/media/" + place.id + "-wide.webp")
    : place.image;
}
