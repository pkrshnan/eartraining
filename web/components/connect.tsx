import type { Guitar } from "../lib/guitar";
import { useStore } from "../lib/store";
import { PageHead } from "./page-head";

export function Connect({ guitar }: { guitar: Guitar }) {
  return (
    <div class="page connect">
      <PageHead title="Plug your guitar into the front jack of the Scarlett and turn Inst on.">
        <p>When the browser asks for a microphone, choose Scarlett Solo Input 1.</p>
        <p>To hear yourself, turn on Direct on the Scarlett and use its headphone jack.</p>
        <ConnectButton guitar={guitar} />
      </PageHead>
    </div>
  );
}

export function ConnectButton({ guitar }: { guitar: Guitar }) {
  const { phase, problem } = useStore(guitar.store);
  const connecting = phase === "connecting";
  return (
    <>
      <Problem text={problem} />
      <button
        type="button"
        class="primary action"
        disabled={connecting}
        onClick={() => void guitar.connect()}
      >
        {connecting ? "Connecting" : "Connect guitar"}
      </button>
    </>
  );
}

export function Problem({ text }: { text: string | null }) {
  return text === null ? null : (
    <p class="problem" role="alert">
      {text}
    </p>
  );
}

export function useConnected(guitar: Guitar): boolean {
  const { phase, inputs } = useStore(guitar.store);
  return phase === "open" || (phase === "connecting" && inputs.length > 0);
}
