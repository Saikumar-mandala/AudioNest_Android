// Shared mutable ref so components outside the navigator can navigate.
export const navigationRef = { current: null };

const routeListeners = new Set();

export function getCurrentRouteName() {
  return navigationRef.current?.getCurrentRoute()?.name || null;
}

export function subscribeRoute(fn) {
  routeListeners.add(fn);
  fn(getCurrentRouteName());
  return () => { routeListeners.delete(fn); };
}

export function notifyRouteChange() {
  const name = getCurrentRouteName();
  routeListeners.forEach((fn) => {
    try { fn(name); } catch {}
  });
}
