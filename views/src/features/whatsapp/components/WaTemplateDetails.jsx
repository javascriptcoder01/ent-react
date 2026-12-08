import DetailList from "@/components/common/DetailList";
import { formatDateTime, titleCase } from "@/utils/formatters";
import { countVariables, TEMPLATE_STATUS_TONE } from "@/utils/whatsapp";
import WaPanel from "./WaPanel";
import WaPreview from "./WaPreview";
import { WaBadge } from "./WaUi";

export default function WaTemplateDetails({ template: t, onClose }) {
    return (
        <WaPanel title={t.name} onClose={onClose}>
            <div className="grid gap-4 lg:grid-cols-2">
                <DetailList
                    className="grid-cols-2 content-start"
                    items={[
                        ["Template ID", t.wid],
                        ["Category", t.category],
                        ["Type", t.type === "media" ? `Media · ${titleCase(t.headerFormat, "")}` : "Text"],
                        ["Language", t.language],
                        ["Status", <WaBadge key="status" className={TEMPLATE_STATUS_TONE[t.status]}>{t.status}</WaBadge>],
                        ["Variables", countVariables(t.body)],
                        ["Created By", t.createdBy],
                        ["Last Updated", formatDateTime(t.updatedAt)],
                    ]}
                />
                <WaPreview t={t} />
            </div>
        </WaPanel>
    );
}
