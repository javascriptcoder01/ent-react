import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { whatsappApi } from "@/api/services/whatsapp.api";
import CampaignDetails from "@/features/marketing/components/progress/CampaignDetails";
import CampaignProgressCard from "@/features/marketing/components/progress/CampaignProgressCard";
import ProgressBar from "@/features/marketing/components/progress/ProgressBar";
import { downloadCsv, formatDateTime, titleCase } from "@/utils/formatters";
import { toast } from "@/utils/toast";
import { errorText } from "@/utils/whatsapp";
import { WA_RECIPIENT_STATUSES } from "../whatsapp.constants";
import { selectWaCampaigns, selectWaCampaignsError, selectWaCampaignsLoading, selectWaRecipients, selectWaRecipientsError, selectWaRecipientsLoading } from "../whatsappSelectors";
import { whatsappActions as a } from "../whatsappSlice";
import { WaBadge } from "./WaUi";

const NOTE = "Keep this page open while a campaign is Running: it sends the next batch of 200 numbers every few seconds. Sent = accepted by Authkey. Delivered / Read will update once the Authkey delivery webhook is connected.";
const statusTone = (status) => (status === "completed" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700");

// A row being sent right now still counts as queued; "sent" is only what has not moved to delivered / read
const toCounts = ({ counts = {} }) => ({ ...counts, queued: (counts.queued ?? 0) + (counts.sending ?? 0), sending: 0 });
const sentTotal = (c) => (c.sent ?? 0) + (c.delivered ?? 0) + (c.read ?? 0);

const toMessage = (r) => ({ ...r, status: r.status === "sending" ? "queued" : r.status, updatedAt: formatDateTime(r.sentAt ?? r.updatedAt, "—") });

const exportMessages = (id, rows) =>
    downloadCsv(
        `whatsapp-campaign-${id}.csv`,
        ["Name", "Mobile", "Status", "Updated At", "Error"],
        rows.map((r) => [r.clientName, r.mobile, r.status, r.updatedAt, r.error]),
    );

export default function WaCampaignProgress({ selectedId, onSelect }) {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const campaigns = useSelector(selectWaCampaigns);
    const loading = useSelector(selectWaCampaignsLoading);
    const recipients = useSelector(selectWaRecipients);
    const recipientsLoading = useSelector(selectWaRecipientsLoading);
    const campaignsError = useSelector(selectWaCampaignsError);
    const recipientsError = useSelector(selectWaRecipientsError);

    const selected = campaigns.find((c) => c.id === selectedId);
    const progressKey = JSON.stringify(selected?.counts ?? {});

    // Queued messages are sent only while this page is open
    useEffect(() => {
        dispatch(a.startCampaignPolling());
        return () => dispatch(a.stopCampaignPolling());
    }, [dispatch]);

    // Reload the message table when another campaign is picked or its counts change
    useEffect(() => {
        if (selectedId > 0) dispatch(a.fetchRecipientsRequest(selectedId));
        else dispatch(a.clearRecipients());
    }, [selectedId, progressKey, dispatch]);

    const messages = recipients.map(toMessage);

    const exportList = (rows) =>
        downloadCsv(
            "whatsapp-campaigns.csv",
            ["ID", "Template", "Total", "Queued", "Sent", "Failed", "Skipped", "Status", "Done By", "Created At"],
            rows.map((r) => {
                const c = toCounts(r);
                return [r.id, r.templateName, r.total, c.queued, sentTotal(c), c.failed ?? 0, c.skipped ?? 0, r.status, r.createdBy, formatDateTime(r.createdAt)];
            }),
        );

    const downloadOne = async (campaign) => {
        try {
            const list = (await whatsappApi.recipients(campaign.id)).recipients ?? [];
            exportMessages(campaign.id, list.map(toMessage));
        } catch (e) {
            toast.error(errorText(e, "Could not export"));
        }
    };

    const columns = [
        { key: "id", header: "ID" },
        {
            key: "campaign",
            header: "Campaign",
            render: (c) => (
                <>
                    <span className="block font-medium text-heading">{c.templateName}</span>
                    <span className="text-xs">Template {c.wid} · Authkey{c.delayMs > 0 ? ` · ${c.delayMs.toLocaleString("en-IN")} ms delay` : ""}</span>
                </>
            ),
        },
        {
            key: "progress",
            header: "Progress",
            render: (c) => {
                const counts = toCounts(c);
                return (
                    <div className="min-w-48 space-y-1">
                        <ProgressBar statuses={WA_RECIPIENT_STATUSES} counts={counts} total={c.total} />
                        <p className="text-xs">{c.total - counts.queued} / {c.total} processed ({Math.round(((c.total - counts.queued) / (c.total || 1)) * 100)}%)</p>
                    </div>
                );
            },
        },
        { key: "sent", header: "Sent", render: (c) => sentTotal(toCounts(c)) },
        { key: "failed", header: "Failed", render: (c) => <span className={c.counts?.failed ? "text-danger" : ""}>{c.counts?.failed ?? 0}</span> },
        { key: "skipped", header: "Skipped", render: (c) => c.counts?.skipped ?? 0 },
        { key: "status", header: "Status", render: (c) => <WaBadge className={statusTone(c.status)}>{titleCase(c.status)}</WaBadge> },
        { key: "createdBy", header: "Done By" },
        { key: "createdAt", header: "Created At", render: (c) => formatDateTime(c.createdAt) },
        {
            key: "actions",
            header: "Actions",
            render: (c) => (
                <div className="flex gap-2">
                    <button type="button" className="btn btn-primary btn-sm" title="View progress" aria-label="View progress" onClick={() => onSelect(c.id)}>
                        <i className="bx bx-show" />
                    </button>
                    <button type="button" className="btn btn-label btn-sm" title="Download report" aria-label="Download report" onClick={() => downloadOne(c)}>
                        <i className="bx bx-download" />
                    </button>
                </div>
            ),
        },
    ];

    return (
        <CampaignProgressCard
            title="WhatsApp Campaign Progress"
            note={NOTE}
            columns={columns}
            rows={campaigns}
            loading={loading}
            // pehle se data ho to ek fail hui refresh table nahi hatati (toast aata hai)
            error={campaigns.length ? null : campaignsError}
            onRetry={() => dispatch(a.startCampaignPolling())}
            searchText={(c) => [c.id, c.templateName, c.wid, c.status, c.createdBy].join(" ")}
            onExport={exportList}
            onNew={() => navigate("/marketing/campaigns?new=whatsapp")}
        >
            {selected && (
                <CampaignDetails
                    key={selected.id}
                    title={`${selected.templateName} (#${selected.id})`}
                    icon="bx-message-rounded"
                    subtitle={`Template ${selected.wid} · Authkey${selected.delayMs > 0 ? ` · ${selected.delayMs.toLocaleString("en-IN")} ms delay` : ""} · by ${selected.createdBy} · ${formatDateTime(selected.createdAt)}`}
                    badge={<WaBadge className={statusTone(selected.status)}>{titleCase(selected.status)}</WaBadge>}
                    statuses={WA_RECIPIENT_STATUSES}
                    counts={toCounts(selected)}
                    total={selected.total}
                    rows={messages}
                    loading={recipientsLoading && !recipients.length}
                    error={recipients.length ? null : recipientsError}
                    onRetry={() => dispatch(a.fetchRecipientsRequest(selected.id))}
                    columns={[
                        { key: "clientName", header: "Name", render: (r) => r.clientName || "N/A" },
                        { key: "mobile", header: "Mobile", render: (r) => r.mobile || "N/A" },
                    ]}
                    onExport={(rows) => exportMessages(selected.id, rows)}
                    onClose={() => onSelect(null)}
                    showBalance
                />
            )}
        </CampaignProgressCard>
    );
}