// Aap office se kitni door hain — sirf hint, faisla punch ke waqt server karta hai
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
  if (!office) return { tone: "warning", text: "Contact admin to set office location" };
  const acc = `Accuracy ±${Math.round(accuracy)} m`;
  if (maxAccuracy && accuracy > maxAccuracy) return { tone: "warning", text: `GPS accuracy kam hai, thoda khule me aayein · ${acc}` };
  if (inRange) {
    return { tone: "success", text: `You are in office range · ${formatDistance(distanceMeters)} distance (limit ${office.radiusMeters}) · ${acc}` };
  }
  const far = `Office se ${formatDistance(distanceMeters)} door hain`;
  return { tone: "error", text: punchedIn ? `${far} · ${acc}` : `${far} — punch in nahi hoga` };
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
      {loading && !coords && <Loader label="Location le rahe hain…" />}
      {error && (
        <>
          <ErrorMessage message={error} />
          <p className="mt-2 text-xs">
            Chalu karne ke liye: address bar ke lock (🔒) icon → Permissions → Location → Allow, phir “Refresh location” dabayein. Phone
            me GPS / Location bhi on rakhein.
          </p>
        </>
      )}
      {status && <ErrorMessage tone={status.tone} message={status.text} />}
      {nearest?.office && <MiniMap office={nearest.office} coords={coords} />}
    </Card>
  );
}
