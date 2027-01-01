import type { Page } from "../lib/page";

export function Sidebar({ page }: { page: Page }) {
  return (
    <nav aria-label="Pages">
      <div>
        <Item to="today" name="Today" page={page} />
        <Item to="fretboard" name="Fretboard" page={page} />
        <Item to="ear" name="Ear" page={page} />
        <Item to="tuner" name="Tuner" page={page} />
      </div>
      <div>
        <Item to="check" name="Guitar check" page={page} />
      </div>
    </nav>
  );
}

interface ItemProps {
  to: Page;
  name: string;
  page: Page;
}

function Item({ to, name, page }: ItemProps) {
  return (
    <a href={`#/${to}`} aria-current={to === page ? "page" : undefined}>
      {name}
    </a>
  );
}
