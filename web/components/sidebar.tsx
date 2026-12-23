// Links to the pages that exist, with the ones used every day at the top.

import type { ComponentChildren } from "preact";
import type { Page } from "../lib/page";

export function Sidebar({ page }: { page: Page }) {
  return (
    <nav aria-label="Pages">
      <div>
        <Item to="today" name="Today" page={page}>
          <circle cx="9" cy="9" r="6.5" />
          <path d="M9 5.5V9l2.5 1.5" />
        </Item>
        <Item to="fretboard" name="Fretboard" page={page}>
          <path d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13M6.5 3v12M11.5 3v12" />
        </Item>
        <Item to="ear" name="Ear" page={page}>
          <path d="M6 13.5c1.5 2 4 1.5 4-1 0-2 3.5-2.5 3.5-6a4.5 4.5 0 0 0-9 0M7 7a2 2 0 0 1 4 0" />
        </Item>
        <Item to="tuner" name="Tuner" page={page}>
          <path d="M2.5 13a6.5 6.5 0 0 1 13 0M9 13l2.5-5M2.5 13h13" />
        </Item>
      </div>
      <div>
        <Item to="check" name="Guitar check" page={page}>
          <path d="M3 7.5v3M6 5v8M9 3v12M12 6v6M15 7.5v3" />
        </Item>
      </div>
    </nav>
  );
}

interface ItemProps {
  to: Page;
  name: string;
  page: Page;
  children: ComponentChildren;
}

function Item({ to, name, page, children }: ItemProps) {
  return (
    <a href={`#/${to}`} aria-current={to === page ? "page" : undefined}>
      <svg aria-hidden="true" viewBox="0 0 18 18">
        {children}
      </svg>
      {name}
    </a>
  );
}
