// Mock ResizeObserver (PrimeNG components need this)
globalThis.ResizeObserver = class ResizeObserver {
  observe() {
    /* noop */
  }
  unobserve() {
    /* noop */
  }
  disconnect() {
    /* noop */
  }
};

// Mock EventSource (@adonisjs/transmit-client needs this in test env)
if (!('EventSource' in globalThis)) {
  class MockEventSource {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSED = 2;

    readonly CONNECTING = 0;
    readonly OPEN = 1;
    readonly CLOSED = 2;

    readyState = MockEventSource.OPEN;
    url: string;
    withCredentials = false;
    onopen: ((this: EventSource, ev: Event) => unknown) | null = null;
    onmessage: ((this: EventSource, ev: MessageEvent) => unknown) | null = null;
    onerror: ((this: EventSource, ev: Event) => unknown) | null = null;

    constructor(url: string | URL) {
      this.url = String(url);
    }

    addEventListener() {
      /* noop */
    }

    removeEventListener() {
      /* noop */
    }

    dispatchEvent() {
      return false;
    }

    close() {
      this.readyState = MockEventSource.CLOSED;
    }
  }

  Object.defineProperty(globalThis, 'EventSource', {
    writable: true,
    configurable: true,
    value: MockEventSource,
  });
}
