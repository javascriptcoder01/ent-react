// ================= Geo helpers (office range check) =================

const EARTH_RADIUS_M = 6371000;
const DEFAULT_RADIUS_M = 150;
const toRad = (deg) => (deg * Math.PI) / 180;

// null / "" / boolean ko Number() 0 bana deta hai, isliye pehle hi reject
const toNumber = (value) => (value === null || value === "" || typeof value === "boolean" ? NaN : Number(value));

export function isValidLatLng(lat, lng) {
    const la = toNumber(lat);
    const ln = toNumber(lng);
    return Number.isFinite(la) && Number.isFinite(ln) && Math.abs(la) <= 90 && Math.abs(ln) <= 180;
}

// a, b = { lat, lng }
export function haversineMeters(a, b) {
    const dLat = toRad(Number(b.lat) - Number(a.lat));
    const dLng = toRad(Number(b.lng) - Number(a.lng));
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(Number(a.lat))) * Math.cos(toRad(Number(b.lat))) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

const isActive = (office) => office.isActive !== false && office.isActive !== 0;

// Sabse nazdeeki active office (multiple branches)
function findNearest(point, offices) {
    let nearest = null;
    for (const office of offices) {
        if (!isActive(office) || !isValidLatLng(office.latitude, office.longitude)) continue;
        const distance = haversineMeters(point, { lat: office.latitude, lng: office.longitude });
        if (!nearest || distance < nearest.distance) nearest = { office, distance };
    }
    return nearest;
}

const result = (code, nearest = null) => ({
    inRange: code === null,
    code,
    office: nearest?.office ?? null,
    distanceMeters: nearest ? Math.round(nearest.distance) : null,
    radiusMeters: nearest ? Number(nearest.office.radiusMeters ?? DEFAULT_RADIUS_M) : null,
});

export function checkOfficeRange(point, offices = [], { maxAccuracyMeters } = {}) {
    if (!point || !isValidLatLng(point.lat, point.lng)) return result("INVALID_LOCATION");

    const hasAccuracy = point.accuracy !== undefined && point.accuracy !== null && point.accuracy !== "";
    const accuracy = hasAccuracy ? toNumber(point.accuracy) : null;
    if (hasAccuracy && !(accuracy >= 0)) return result("INVALID_LOCATION");

    const nearest = findNearest(point, offices);
    if (!nearest) return result("OFFICE_NOT_SET");
    if (hasAccuracy && maxAccuracyMeters != null && accuracy > Number(maxAccuracyMeters)) return result("LOW_ACCURACY", nearest);

    const radius = Number(nearest.office.radiusMeters ?? DEFAULT_RADIUS_M);
    return result(nearest.distance > radius ? "OUT_OF_RANGE" : null, nearest);
}
