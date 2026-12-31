// Request only during a user action; never block logging indefinitely.
export function currentLocation(): Promise<{
  latitude: number;
  longitude: number;
}> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Location unavailable"));
      return;
    }
    let settled = false;
    const timer = setTimeout(() => finish(), 8500);
    function finish(coords?: { latitude: number; longitude: number }) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (coords) resolve(coords);
      else reject(new Error("Location unavailable"));
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        finish({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => finish(),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 },
    );
  });
}
