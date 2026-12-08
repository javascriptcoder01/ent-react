// useGoogleMaps.js — Google Maps JS API ek hi baar load hoti hai (script tag)
import { useEffect, useState } from "react";

const MISSING_KEY = "Google Maps API key set nahi hai (VITE_GOOGLE_MAPS_API_KEY)";
const LOAD_FAILED = "Google Maps load nahi ho paya, internet / API key check karein";

let loadPromise = null;

function loadGoogleMaps() {
  if (window.google?.maps) return Promise.resolve(window.google);

  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error(MISSING_KEY));

  loadPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`;
    script.async = true;
    const fail = () => {
      loadPromise = null; // agli baar dobara try ho sake
      script.remove();
      reject(new Error(LOAD_FAILED));
    };
    script.onload = () => (window.google?.maps ? resolve(window.google) : fail());
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return loadPromise;
}

export function useGoogleMaps() {
  const [state, setState] = useState(() => ({ google: window.google?.maps ? window.google : null, error: null }));

  useEffect(() => {
    let active = true;
    loadGoogleMaps()
      .then((google) => active && setState({ google, error: null }))
      .catch((error) => active && setState({ google: null, error: error.message }));
    return () => {
      active = false;
    };
  }, []);

  return { loaded: Boolean(state.google), error: state.error, google: state.google };
}
