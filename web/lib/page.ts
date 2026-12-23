// Which page is open, kept in the address so reload and the back button work.

import { useEffect, useState } from "preact/hooks";

export type Page = "today" | "fretboard" | "ear" | "tuner" | "check";

export const PAGE_TITLES: Record<Page, string> = {
  today: "Today",
  fretboard: "Fretboard",
  ear: "Ear",
  tuner: "Tuner",
  check: "Guitar check",
};

export function pageFrom(hash: string): Page {
  const name = hash.replace(/^#\//, "");
  return name in PAGE_TITLES ? (name as Page) : "today";
}

export function usePage(): Page {
  const [page, setPage] = useState(() => pageFrom(location.hash));
  useEffect(() => {
    const follow = () => setPage(pageFrom(location.hash));
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, []);
  useEffect(() => {
    document.title = PAGE_TITLES[page];
  }, [page]);
  return page;
}
