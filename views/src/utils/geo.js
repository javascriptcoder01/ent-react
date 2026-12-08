// geo.js — browser location + distance. Distance sirf UI hint hai, faisla server karta hai.
const EARTH_RADIUS_M = 6371000;
const DEFAULT_RADIUS_M = 150;
const toRad = (deg) => (Number(deg) * Math.PI) / 180;

const INSECURE = "Location sirf HTTPS ya localhost pe chalti hai";
const UNSUPPORTED = "Is browser mein location support nahi hai";
const ERRORS = {
  1: "Location permission allow karein", // PERMISSION_DENIED
  2: "Location nahi mil rahi, GPS / internet on karke dobara try karein", // POSITION_UNAVAILABLE
  3: "Location lene mein zyada time lag gaya, dobara try karein", // TIMEOUT
};

export function getCurrentPosition({ timeout = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (window.isSecureContext === false) return reject(new Error(INSECURE));
    if (!navigator.geolocation) return reject(new Error(UNSUPPORTED));

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
      (error) => reject(new Error(ERRORS[error.code] ?? ERRORS[2])),
      { enableHighAccuracy: true, maximumAge: 0, timeout },
    );
  });
}

// a, b = { latitude, longitude }
export function haversineMeters(a, b) {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Sabse nazdeeki active office (backend jaisa hi logic)
export function distanceToOffice(coords, offices = []) {
  let nearest = null;
  if (coords) {
    for (const office of offices) {
      if (office.isActive === false) continue;
      const distance = haversineMeters(coords, office);
      if (!nearest || distance < nearest.distance) nearest = { office, distance };
    }
  }
  if (!nearest) return { office: null, distanceMeters: null, inRange: false };

  return {
    office: nearest.office,
    distanceMeters: Math.round(nearest.distance),
    inRange: nearest.distance <= Number(nearest.office.radiusMeters ?? DEFAULT_RADIUS_M),
  };
}
