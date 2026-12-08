// Google Map: place search, click / drag se point, radius ka circle
import { useEffect, useRef, useState } from "react";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useGoogleMaps } from "@/hooks/useGoogleMaps";

const INDIA = { lat: 22.97, lng: 78.65 };
const AUTH_ERROR = "Google Maps key reject ho gayi (key / billing / allowed domain check karein)";

// galat key par Google sirf ek baar yeh function bulata hai
let authFailed = false;
const authListeners = new Set();

export function useAuthFailure() {
  const [failed, setFailed] = useState(authFailed);
  useEffect(() => {
    window.gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach((listener) => listener(true));
    };
    authListeners.add(setFailed);
    return () => authListeners.delete(setFailed);
  }, []);
  return failed;
}

// search box: naya PlaceAutocompleteElement, na ho to purana Autocomplete
function addSearch(google, holder, onPlace) {
  const { places } = google.maps;
  if (places.PlaceAutocompleteElement) {
    const element = new places.PlaceAutocompleteElement();
    element.style.width = "100%";
    element.addEventListener("gmp-select", async ({ placePrediction }) => {
      const place = placePrediction.toPlace();
      await place.fetchFields({ fields: ["location"] });
      if (place.location) onPlace(place.location);
    });
    holder.replaceChildren(element);
    return;
  }
  const input = document.createElement("input");
  input.className = "input";
  input.placeholder = "Search a place";
  // Enter se office form submit na ho
  input.addEventListener("keydown", (event) => event.key === "Enter" && event.preventDefault());
  holder.replaceChildren(input);
  const autocomplete = new places.Autocomplete(input, { fields: ["geometry"] });
  autocomplete.addListener("place_changed", () => {
    const location = autocomplete.getPlace().geometry?.location;
    if (location) onPlace(location);
  });
}

// point: { lat, lng } | null. onError: map na chale to parent manual inputs khol de
export default function OfficeMap({ point, radius, onPick, onError }) {
  const { loaded, error: loadError, google } = useGoogleMaps();
  const authError = useAuthFailure();
  const error = loadError || (authError ? AUTH_ERROR : null);
  const mapNode = useRef(null);
  const searchNode = useRef(null);
  const objects = useRef(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => onError(Boolean(error)), [error, onError]);

  useEffect(() => {
    if (!google || !mapNode.current || objects.current) return undefined;

    const map = new google.maps.Map(mapNode.current, { center: INDIA, zoom: 4, streetViewControl: false, mapTypeControl: false });
    const marker = new google.maps.Marker({ draggable: true });
    const circle = new google.maps.Circle({ strokeColor: "#696cff", strokeWeight: 2, fillColor: "#696cff", fillOpacity: 0.15, clickable: false });
    const emit = (latLng) => pick.current({ lat: latLng.lat(), lng: latLng.lng() });

    map.addListener("click", (event) => emit(event.latLng));
    marker.addListener("dragend", (event) => emit(event.latLng));
    addSearch(google, searchNode.current, emit);
    objects.current = { map, marker, circle };

    return () => {
      google.maps.event.clearInstanceListeners(map);
      google.maps.event.clearInstanceListeners(marker);
      marker.setMap(null);
      circle.setMap(null);
      objects.current = null;
    };
  }, [google]);

  const lat = point?.lat;
  const lng = point?.lng;

  // point badle to marker + map wahan le jao
  useEffect(() => {
    if (!objects.current) return;
    const { map, marker, circle } = objects.current;
    const visible = lat !== undefined;
    marker.setMap(visible ? map : null);
    circle.setMap(visible ? map : null);
    if (!visible) return;
    marker.setPosition({ lat, lng });
    circle.setCenter({ lat, lng });
    map.panTo({ lat, lng });
    if (map.getZoom() < 15) map.setZoom(17);
  }, [google, lat, lng]);

  useEffect(() => {
    objects.current?.circle.setRadius(Number(radius) || 0);
  }, [google, radius]);

  if (error) return <ErrorMessage tone="warning" message={`${error}. Neeche latitude / longitude haath se bharein.`} />;

  return (
    <div className="space-y-2">
      <div ref={searchNode} />
      {!loaded && <Loader label="Map load ho raha hai..." />}
      <div ref={mapNode} className={`w-full rounded-md border border-border ${loaded ? "h-72 md:h-96" : "h-0"}`} />
    </div>
  );
}
