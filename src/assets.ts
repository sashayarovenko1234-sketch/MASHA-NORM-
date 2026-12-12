export const isPages = import.meta.env.MODE === "pages";
export function asset(path: string) {
  return (isPages ? "./public/" : "./") + path.replace(/^\//, "");
}
