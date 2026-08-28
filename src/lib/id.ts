// Stable, collision-resistant IDs with a human-readable prefix.
// Works in both server (route handlers) and browser contexts.

function randomPart(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    }
  } catch {
    // fall through
  }
  return (
    Date.now().toString(36) + Math.random().toString(36).slice(2, 12)
  );
}

export function newId(prefix: string): string {
  return `${prefix}_${randomPart()}`;
}
