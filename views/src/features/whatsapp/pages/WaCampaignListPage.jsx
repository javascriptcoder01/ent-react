// import { useEffect } from "react";
// import { useDispatch, useSelector } from "react-redux";
// import { Link, useSearchParams } from "react-router-dom";
// import Button from "@/components/common/Button";
// import Card from "@/components/common/Card";
// import DataTable from "@/components/common/DataTable";
// import { downloadCsv, formatDateTime } from "@/utils/formatters";
// import { WaBadge } from "../components/WaUi";
// import { WA_RECIPIENT_STATUSES } from "../whatsapp.constants";
// import { selectWaCampaigns, selectWaCampaignsLoading, selectWaRecipients, selectWaRecipientsLoading } from "../whatsappSelectors";
// import { whatsappActions as a } from "../whatsappSlice";

// const TONE = Object.fromEntries(WA_RECIPIENT_STATUSES.map(([status, badge]) => [status, badge]));
// TONE.sending = "bg-indigo-50 text-indigo-600";

// function Progress({ campaign }) {
//     const counts = campaign.counts ?? {};
//     const total = campaign.total || 1;
//     return (
//         <div className="min-w-48 space-y-1">
//             <div className="flex h-2 overflow-hidden rounded-full bg-gray-100">
//                 {WA_RECIPIENT_STATUSES.filter(([status]) => status !== "queued").map(([status, , bar]) => (
//                     <span key={status} className={bar} style={{ width: `${((counts[status] ?? 0) / total) * 100}%` }} />
//                 ))}
//             </div>
//             <p className="text-xs">
//                 {WA_RECIPIENT_STATUSES.filter(([status]) => counts[status]).map(([status]) => `${counts[status]} ${status}`).join(" · ")}
//                 {counts.sending ? ` · ${counts.sending} sending` : ""}
//             </p>
//         </div>
//     );
// }

// export default function WaCampaignListPage() {
//     const dispatch = useDispatch();
//     const campaigns = useSelector(selectWaCampaigns);
//     const loading = useSelector(selectWaCampaignsLoading);
//     const recipients = useSelector(selectWaRecipients);
//     const recipientsLoading = useSelector(selectWaRecipientsLoading);

//     const [params, setParams] = useSearchParams();
//     const selectedId = Number(params.get("wa")) || null;
//     const selected = campaigns.find((c) => c.id === selectedId);
//     const progressKey = JSON.stringify(selected?.counts ?? {});

//     // Queued messages are sent only while this page is open
//     useEffect(() => {
//         dispatch(a.startCampaignPolling());
//         return () => dispatch(a.stopCampaignPolling());
//     }, [dispatch]);

//     // Reload the message table when another campaign is picked or its counts change
//     useEffect(() => {
//         if (selectedId) dispatch(a.fetchRecipientsRequest(selectedId));
//         else dispatch(a.clearRecipients());
//     }, [selectedId, progressKey, dispatch]);

//     const exportCsv = () =>
//         downloadCsv(
//             `whatsapp_campaign_${selectedId}.csv`,
//             ["Client", "Mobile", "Status", "Error", "Sent At"],
//             recipients.map((r) => [r.clientName ?? "", r.mobile ?? "", r.status, r.error ?? "", r.sentAt ? formatDateTime(r.sentAt) : ""]),
//         );

//     const columns = [
//         { key: "id", header: "ID" },
//         { key: "templateName", header: "Template" },
//         { key: "total", header: "Recipients" },
//         { key: "progress", header: "Progress", render: (c) => <Progress campaign={c} /> },
//         {
//             key: "status",
//             header: "Status",
//             render: (c) => <WaBadge className={c.status === "completed" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}>{c.status}</WaBadge>,
//         },
//         { key: "createdBy", header: "Created By" },
//         { key: "createdAt", header: "Created At", render: (c) => formatDateTime(c.createdAt) },
//         { key: "view", header: "Messages", render: (c) => <Button variant="label" size="sm" icon="bx-show" onClick={() => setParams({ wa: c.id })}>View</Button> },
//     ];

//     const messageColumns = [
//         { key: "clientName", header: "Client", render: (r) => r.clientName || "N/A" },
//         { key: "mobile", header: "Mobile", render: (r) => r.mobile || "N/A" },
//         { key: "status", header: "Status", render: (r) => <WaBadge className={TONE[r.status]}>{r.status}</WaBadge> },
//         { key: "error", header: "Error", render: (r) => r.error || "-" },
//         { key: "sentAt", header: "Sent At", render: (r) => formatDateTime(r.sentAt, "-") },
//     ];

//     return (
//         <>
//             <Card
//                 title="WhatsApp Campaigns"
//                 bodyClassName=""
//                 actions={
//                     <>
//                         <Link className="btn btn-outline" to="/marketing/templates">Templates</Link>
//                         <Link className="btn btn-primary" to="/marketing/campaigns?new=whatsapp">New Campaign</Link>
//                     </>
//                 }
//             >
//                 <p className="border-b border-border px-5 py-2 text-xs">Keep this page open while a campaign is running: queued messages are sent in batches from here.</p>
//                 <DataTable columns={columns} rows={campaigns} loading={loading} pageSize={10} emptyText="No WhatsApp campaigns yet" />
//             </Card>

//             {selectedId && (
//                 <Card
//                     title={`Campaign #${selectedId} messages`}
//                     bodyClassName=""
//                     actions={
//                         <>
//                             <Button variant="outline" icon="bx-download" disabled={!recipients.length} onClick={exportCsv}>Export CSV</Button>
//                             <Button variant="outline" icon="bx-x" onClick={() => setParams({})}>Close</Button>
//                         </>
//                     }
//                 >
//                     <DataTable columns={messageColumns} rows={recipients} loading={recipientsLoading && !recipients.length} pageSize={20} emptyText="No messages" />
//                 </Card>
//             )}
//         </>
//     );
// }


import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import Button from "@/components/common/Button";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import { downloadCsv, formatDateTime } from "@/utils/formatters";
import WaReportImport from "../components/WaReportImport";
import { WaBadge } from "../components/WaUi";
import { WA_RECIPIENT_STATUSES } from "../whatsapp.constants";
import { selectWaCampaigns, selectWaCampaignsLoading, selectWaRecipients, selectWaRecipientsLoading } from "../whatsappSelectors";
import { whatsappActions as a } from "../whatsappSlice";

const TONE = Object.fromEntries(WA_RECIPIENT_STATUSES.map(([status, badge]) => [status, badge]));
TONE.sending = "bg-indigo-50 text-indigo-600";

function Progress({ campaign }) {
    const counts = campaign.counts ?? {};
    const total = campaign.total || 1;
    return (
        <div className="min-w-48 space-y-1">
            <div className="flex h-2 overflow-hidden rounded-full bg-gray-100">
                {WA_RECIPIENT_STATUSES.filter(([status]) => status !== "queued").map(([status, , bar]) => (
                    <span key={status} className={bar} style={{ width: `${((counts[status] ?? 0) / total) * 100}%` }} />
                ))}
            </div>
            <p className="text-xs">
                {WA_RECIPIENT_STATUSES.filter(([status]) => counts[status]).map(([status]) => `${counts[status]} ${status}`).join(" · ")}
                {counts.sending ? ` · ${counts.sending} sending` : ""}
            </p>
        </div>
    );
}

export default function WaCampaignListPage() {
    const dispatch = useDispatch();
    const campaigns = useSelector(selectWaCampaigns);
    const loading = useSelector(selectWaCampaignsLoading);
    const recipients = useSelector(selectWaRecipients);
    const recipientsLoading = useSelector(selectWaRecipientsLoading);

    const [params, setParams] = useSearchParams();
    const selectedId = Number(params.get("wa")) || null;
    const selected = campaigns.find((c) => c.id === selectedId);
    const progressKey = JSON.stringify(selected?.counts ?? {});

    // Queued messages are sent only while this page is open
    useEffect(() => {
        dispatch(a.startCampaignPolling());
        return () => dispatch(a.stopCampaignPolling());
    }, [dispatch]);

    // Reload the message table when another campaign is picked or its counts change
    useEffect(() => {
        if (selectedId) dispatch(a.fetchRecipientsRequest(selectedId));
        else dispatch(a.clearRecipients());
    }, [selectedId, progressKey, dispatch]);

    const exportCsv = () =>
        downloadCsv(
            `whatsapp_campaign_${selectedId}.csv`,
            ["Client", "Mobile", "Status", "Error", "Sent At"],
            recipients.map((r) => [r.clientName ?? "", r.mobile ?? "", r.status, r.error ?? "", r.sentAt ? formatDateTime(r.sentAt) : ""]),
        );

    const columns = [
        { key: "id", header: "ID" },
        { key: "templateName", header: "Template" },
        { key: "total", header: "Recipients" },
        { key: "progress", header: "Progress", render: (c) => <Progress campaign={c} /> },
        {
            key: "status",
            header: "Status",
            render: (c) => <WaBadge className={c.status === "completed" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}>{c.status}</WaBadge>,
        },
        { key: "createdBy", header: "Created By" },
        { key: "createdAt", header: "Created At", render: (c) => formatDateTime(c.createdAt) },
        { key: "view", header: "Messages", render: (c) => <Button variant="label" size="sm" icon="bx-show" onClick={() => setParams({ wa: c.id })}>View</Button> },
    ];

    const messageColumns = [
        { key: "clientName", header: "Client", render: (r) => r.clientName || "N/A" },
        { key: "mobile", header: "Mobile", render: (r) => r.mobile || "N/A" },
        { key: "status", header: "Status", render: (r) => <WaBadge className={TONE[r.status]}>{r.status}</WaBadge> },
        { key: "error", header: "Error", render: (r) => r.error || "-" },
        { key: "sentAt", header: "Sent At", render: (r) => formatDateTime(r.sentAt, "-") },
    ];

    return (
        <>
            <Card
                title="WhatsApp Campaigns"
                bodyClassName=""
                actions={
                    <>
                        <Link className="btn btn-outline" to="/marketing/templates">Templates</Link>
                        <Link className="btn btn-primary" to="/marketing/campaigns?new=whatsapp">New Campaign</Link>
                    </>
                }
            >
                <p className="border-b border-border px-5 py-2 text-xs">Keep this page open while a campaign is running: queued messages are sent in batches from here.</p>
                <DataTable columns={columns} rows={campaigns} loading={loading} pageSize={10} emptyText="No WhatsApp campaigns yet" />
            </Card>

            {selectedId && (
                <Card
                    title={`Campaign #${selectedId} messages`}
                    bodyClassName=""
                    actions={
                        <>
                            <WaReportImport campaignId={selectedId} onDone={() => dispatch(a.fetchRecipientsRequest(selectedId))} />
                            <Button variant="outline" icon="bx-download" disabled={!recipients.length} onClick={exportCsv}>Export CSV</Button>
                            <Button variant="outline" icon="bx-x" onClick={() => setParams({})}>Close</Button>
                        </>
                    }
                >
                    <DataTable columns={messageColumns} rows={recipients} loading={recipientsLoading && !recipients.length} pageSize={20} emptyText="No messages" />
                </Card>
            )}
        </>
    );
}