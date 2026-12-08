// useGeolocation.js
import { useCallback, useState } from "react";
import { getCurrentPosition } from "@/utils/geo";

export function useGeolocation() {
  const [state, setState] = useState({ coords: null, error: null, loading: false });

  const request = useCallback(async () => {
    setState((prev) => ({ ...prev, error: null, loading: true }));
    try {
      const coords = await getCurrentPosition();
      setState({ coords, error: null, loading: false });
      return coords;
    } catch (error) {
      setState({ coords: null, error: error.message, loading: false });
      return null;
    }
  }, []);

  return { ...state, accuracy: state.coords?.accuracy ?? null, request };
}
