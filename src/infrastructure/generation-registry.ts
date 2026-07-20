const controllers = new Map<string, AbortController>();

export function beginGeneration(visitId: string) {
  const controller = new AbortController(); controllers.set(visitId, controller); return controller;
}
export function endGeneration(visitId: string, controller: AbortController) {
  if (controllers.get(visitId) === controller) controllers.delete(visitId);
}
export function interruptGeneration(visitId: string) {
  const controller = controllers.get(visitId); if (!controller) return false; controller.abort(); return true;
}
export function hasLiveGeneration(visitId: string) { return controllers.has(visitId); }
