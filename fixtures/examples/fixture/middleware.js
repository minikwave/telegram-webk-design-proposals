export function getMiddleware() { return {get: () => () => true, destroy() {}}; }
