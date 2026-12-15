
const STORAGE_KEY = 'ticket-booking.demo-user-id';

let cached: string | undefined;

export function getDemoUserId(): string {
  cached ??= readOrCreate();
  return cached;
}

function readOrCreate(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);

    if (existing) return existing;

    const created = `demo-${crypto.randomUUID()}`;

    localStorage.setItem(STORAGE_KEY, created);

    return created;
  } catch {
    return `demo-${crypto.randomUUID()}`;
  }
}

export function resetDemoUserIdCache(): void {
  cached = undefined;
}
