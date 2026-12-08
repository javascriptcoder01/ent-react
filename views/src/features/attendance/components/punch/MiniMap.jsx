// Chhota map: office ka circle + aapka blue dot. Maps na chale to kuch nahi dikhta.
import { useEffect, useRef } from "react";
import { useGoogleMaps } from "@/hooks/useGoogleMaps";
import { useAuthFailure } from "../settings/OfficeMap";

export default function MiniMap({ office, coords }) {
  const { google, error } = useGoogleMaps();
  const authFailed = useAuthFailure();
  const node = useRef(null);
  const objects = useRef(null);

  const officeLat = Number(office.latitude);
  const officeLng = Number(office.longitude);
  const { latitude, longitude } = coords;
  const radius = Number(office.radiusMeters);

  useEffect(() => {
    if (!google || !node.current) return;
    objects.current ??= {
      map: new google.maps.Map(node.current, { disableDefaultUI: true, gestureHandling: "cooperative", zoom: 16 }),
      circle: new google.maps.Circle({ strokeColor: "#696cff", strokeWeight: 2, fillColor: "#696cff", fillOpacity: 0.15 }),
      dot: new google.maps.Marker({
        icon: { path: google.maps.SymbolPath?.CIRCLE ?? 0, scale: 7, fillColor: "#1a73e8", fillOpacity: 1, strokeColor: "#fff", strokeWeight: 2 },
      }),
    };
    const { map, circle, dot } = objects.current;
    const me = { lat: latitude, lng: longitude };

    circle.setMap(map);
    circle.setCenter({ lat: officeLat, lng: officeLng });
    circle.setRadius(radius);
    dot.setMap(map);
    dot.setPosition(me);

    // office circle aur aap dono dikhein
    const bounds = circle.getBounds?.();
    if (bounds) {
      bounds.extend(me);
      map.fitBounds(bounds);
    } else {
      map.setCenter(me);
    }
  }, [google, officeLat, officeLng, radius, latitude, longitude]);

  if (error || authFailed) return null;
  return <div ref={node} className={`mt-3 w-full rounded-md border border-border ${google ? "h-48" : "hidden"}`} />;
}
