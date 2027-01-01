import type { ComponentChildren } from "preact";

interface Props {
  name?: string;
  title: string;
  children?: ComponentChildren;
  aside?: ComponentChildren;
}

export function PageHead({ name, title, children, aside }: Props) {
  return (
    <header class="page-head">
      <div>
        {name === undefined ? null : <p class="page-name">{name}</p>}
        <h1 aria-live="polite">{title}</h1>
        {children}
      </div>
      {aside}
    </header>
  );
}
