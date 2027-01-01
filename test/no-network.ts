const real = globalThis.fetch;
const LOCAL = ["localhost", "127.0.0.1"];

export function blockNetwork(): void {
  const guarded = (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input);
    return LOCAL.includes(url.hostname)
      ? real(input, init)
      : Promise.reject(new Error(`A test tried to fetch ${url}. Hand the code a fake.`));
  };
  globalThis.fetch = Object.assign(guarded, { preconnect: () => undefined });
}

blockNetwork();
