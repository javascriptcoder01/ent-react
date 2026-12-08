import { useSearchParams } from "react-router-dom";
import WaCampaignProgress from "@/features/whatsapp/components/WaCampaignProgress";
import EmailCampaignProgress from "../components/progress/EmailCampaignProgress";

export default function CampaignListPage() {
  // ?email=<run id> and ?wa=<campaign id> keep the open detail panels in the URL
  const [params, setParams] = useSearchParams();
  const selected = (key) => Number(params.get(key)) || null;

  const select = (key) => (id) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (id) next.set(key, id);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  return (
    <>
      <EmailCampaignProgress selectedId={selected("email")} onSelect={select("email")} />
      <WaCampaignProgress selectedId={selected("wa")} onSelect={select("wa")} />
    </>
  );
}
