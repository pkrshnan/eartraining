// The path the app is served under: "" on its own, or such as "/ear" beside other apps. Pages are
// in the address's hash, so the path before it is always the app's own.

export function basePath(pathname: string): string {
  return pathname.replace(/\/$/, "");
}

export function atBase(path: string): string {
  return basePath(location.pathname) + path;
}
