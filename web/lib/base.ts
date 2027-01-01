export function basePath(pathname: string): string {
  return pathname.replace(/\/$/, "");
}

export function atBase(path: string): string {
  return basePath(location.pathname) + path;
}
