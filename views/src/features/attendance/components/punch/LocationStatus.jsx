// How far you are from the office — a hint only; the server decides at punch time
import { useEffect } from "react";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import Loader from "@/components/common/Loader";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useGeolocation } from "@/hooks/useGeolocation";
import { distanceToOffice } from "@/utils/geo";
import MiniMap from "./MiniMap";

const formatDistance = (meters) => (meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`);

function describe({ office, distanceMeters, inRange }, accuracy, maxAccuracy, punchedIn) {
  if (!office) return { tone: "warning", text: "Office location is not set. Please contact your administrator." };
  const acc = `Accuracy ±${Math.round(accuracy)} m`;
  if (maxAccuracy && accuracy > maxAccuracy) return { tone: "warning", text: `GPS accuracy is low. Please move to an open area · ${acc}` };
  if (inRange) {
    return { tone: "success", text: `You are within the office range · ${formatDistance(distanceMeters)} away (limit ${office.radiusMeters} m) · ${acc}` };
  }
  const far = `You are ${formatDistance(distanceMeters)} away from the office`;
  return { tone: "error", text: punchedIn ? `${far} · ${acc}` : `${far} — punch-in is not allowed` };
}

export default function LocationStatus({ offices, maxAccuracy, punchedIn }) {
  const { coords, accuracy, error, loading, request } = useGeolocation();

  useEffect(() => {
    request();
  }, [request]);

  const nearest = coords ? distanceToOffice(coords, offices) : null;
  const status = nearest && describe(nearest, accuracy, maxAccuracy, punchedIn);

  return (
    <Card
      title="Location"
      actions={
        <Button variant="outline" size="sm" icon="bx-refresh" loading={loading} onClick={request}>
          Refresh location
        </Button>
      }
    >
      {loading && !coords && <Loader label="Getting your location…" />}
      {error && (
        <>
          <ErrorMessage message={error} />
          <p className="mt-2 text-xs">
            To enable location: click the lock (🔒) icon in the address bar → Permissions → Location → Allow, then tap “Refresh location”.
            On a phone, also keep GPS / Location turned on.
          </p>
        </>
      )}
      {status && <ErrorMessage tone={status.tone} message={status.text} />}
      {nearest?.office && <MiniMap office={nearest.office} coords={coords} />}
    </Card>
  );
}