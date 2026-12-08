import { leadApi } from "@/api/services/sales.api";
import Button from "@/components/common/Button";
import DataTable from "@/components/common/DataTable";
import IconLink from "@/components/common/IconLink";
import InlineSelect from "@/components/common/InlineSelect";
import Input from "@/components/common/Input";
import { useAction } from "@/hooks/useAction";
import { useAsync } from "@/hooks/useAsync";
import { useForm } from "@/hooks/useForm";
import { formatDate, toDateInput } from "@/utils/formatters";

const STATUSES = ["Not Accepted", "Accepted"].map((v) => ({ value: v, label: v }));

export default function QuotationPanel({ leadId }) {
  const { data, loading, error, reload } = useAsync(() => leadApi.quotations(leadId), [leadId], []);
  const { values, bind, reset } = useForm({ quotation_date: toDateInput(), details: "", amount: "" });
  const [run, saving] = useAction();

  const submit = async (event) => {
    event.preventDefault();
    if (await run(() => leadApi.saveQuotation({ ...values, lead_id: leadId }), { success: (r) => r.message })) {
      reset({ quotation_date: toDateInput(), details: "", amount: "" });
      reload();
    }
  };

  const setStatus = async (quotation, status) => {
    const result = await leadApi.setQuotationStatus(quotation.id, status);
    reload();
    return result;
  };

  const columns = [
    { key: "date", header: "Date", render: (q) => formatDate(q.date) },
    { key: "details", header: "Details" },
    { key: "amount", header: "Amount", render: (q) => `₹${Number(q.amount).toLocaleString("en-IN")}` },
    {
      key: "status",
      header: "Status",
      render: (q) => (
        <span className="flex items-center gap-2">
          <InlineSelect label="Quotation status" value={q.status} options={STATUSES} success="Quotation updated" onSave={(v) => setStatus(q, v)} />
          {q.status === "Accepted" && <IconLink solid to={`/marketing/generate-invoice?id=${leadId}`} icon="bx-receipt" label="Generate invoice" />}
        </span>
      ),
    },
    { key: "sentBy", header: "Sent By" },
  ];

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="grid items-end gap-3 md:grid-cols-[12rem_1fr_12rem_auto]">
        <Input label="Quotation Date" type="date" required {...bind("quotation_date")} />
        <Input label="Details" required {...bind("details")} />
        <Input label="Amount (₹)" type="number" min="1" step="0.01" required {...bind("amount")} />
        <Button type="submit" loading={saving}>Save</Button>
      </form>
      <DataTable columns={columns} rows={data} loading={loading} error={error} emptyText="No quotations yet" />
    </div>
  );
}
