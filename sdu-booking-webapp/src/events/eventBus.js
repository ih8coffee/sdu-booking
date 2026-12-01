const handlers = new Map();

export function subscribe(type, handler) {
  if (!handlers.has(type)) handlers.set(type, new Set());
  handlers.get(type).add(handler);
  return () => handlers.get(type).delete(handler);
}

export function publish(event) {
  (handlers.get(event.type) || []).forEach((handler) => handler(event));
}
