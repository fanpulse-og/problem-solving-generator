import { afterEach } from 'vitest';

// Hand control back to the event loop between tests (see setupFiles in vite.config.ts).
afterEach(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
