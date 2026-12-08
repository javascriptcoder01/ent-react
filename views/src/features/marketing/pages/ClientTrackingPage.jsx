import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { clientApi } from "@/api/services/marketing.api";
import Badge from "@/components/common/Badge";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import Loader from "@/components/common/Loader";
import Tabs from "@/components/common/Tabs";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import FollowUpPanel from "@/components/tracking/FollowUpPanel";
import { useAsync } from "@/hooks/useAsync";
import { PRIORITY_TONES, STATUS_TONES } from "@/utils/constants";
import ClientDetails from "../components/ClientDetails";
import ClientDocumentPanel from "../components/ClientDocumentPanel";
import ClientInteractionPanel from "../components/ClientInteractionPanel";
import ClientLeadsPanel from "../components/ClientLeadsPanel";

export default function ClientTrackingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = params.get("id");
  const { data: client, loading, error } = useAsync(() => clientApi.byId(id), [id]);
  const [leadVersion, setLeadVersion] = useState(0);

  if (loading) return <Loader />;
  if (!client) return <ErrorMessage message={error || "Client not found"} />;

  return (
    <>
      <Card
        title={`Client #${client.id} — ${client.clientName}`}
        actions={
          <>
            <Badge tone={STATUS_TONES[client.clientStatus]}>{client.clientStatus}</Badge>
            <Badge tone={PRIORITY_TONES[client.priority]}>{client.priority}</Badge>
            <Button variant="outline" size="sm" icon="bx-edit" onClick={() => navigate(`/marketing/add-client?id=${client.id}`)}>Edit</Button>
          </>
        }
      >
        <ClientDetails client={client} />
      </Card>
      <div className="card">
        <Tabs
          tabs={[
            { id: "followup", label: "Follow Up", content: <FollowUpPanel recordId={id} api={clientApi} /> },
            { id: "interactions", label: "Interactions", content: <ClientInteractionPanel clientId={id} onLeadCreated={() => setLeadVersion((v) => v + 1)} /> },
            { id: "documents", label: "Documents", content: <ClientDocumentPanel clientId={id} /> },
            { id: "leads", label: "Leads", content: <ClientLeadsPanel clientId={id} version={leadVersion} /> },
          ]}
        />
      </div>
    </>
  );
}
