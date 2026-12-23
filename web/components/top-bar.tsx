// The bar across the top of a run: stop, what it is, and how far along.

interface Props {
  title: string;
  done: number;
  total: number;
  onStop: () => void;
}

export function TopBar({ title, done, total, onStop }: Props) {
  const steps = Array.from({ length: total }, (_, step) => step);
  return (
    <header>
      <button type="button" class="close" aria-label="Stop" onClick={onStop}>
        <svg aria-hidden="true" viewBox="0 0 18 18">
          <path d="M4 4l10 10M14 4L4 14" />
        </svg>
      </button>
      <strong class="run-title">{title}</strong>
      <div class="steps" aria-hidden="true">
        {steps.map((step) => (
          <span key={step} class={step < done ? "step done" : "step"} />
        ))}
      </div>
      <span class="count">
        {done} of {total}
      </span>
    </header>
  );
}
