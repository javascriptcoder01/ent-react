import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { campaignApi } from "@/api/services/marketing.api";
import Button from "@/components/common/Button";
import Input, { Textarea } from "@/components/common/Input";
import Modal from "@/components/common/Modal";
import WaPanel from "@/features/whatsapp/components/WaPanel";
import { useAction } from "@/hooks/useAction";
import { useForm } from "@/hooks/useForm";
import { toast } from "@/utils/toast";

const EMPTY_EMAIL = { subject: "", senderName: "", content: "" };

export default function EmailCampaignPanel({ selected, onClose }) {
  const navigate = useNavigate();
  const { values, bind } = useForm(EMPTY_EMAIL);
  const [run, sending] = useAction();
  const [confirming, setConfirming] = useState(false);
  const withEmail = [...selected.values()].filter((c) => c.email?.trim()).length;

  const submit = (event) => {
    event.preventDefault();
    if (!selected.size) return toast.error("Select at least one client");
    if (!withEmail) return toast.error("None of the selected clients has an email address");
    if (!values.subject.trim() || !values.content.trim()) return toast.error("Subject and content are required");
    setConfirming(true);
  };

  const send = async () => {
    setConfirming(false);
    const ok = await run(() => campaignApi.send({ ...values, clientIds: [...selected.keys()] }), { success: "Campaign sent", failure: "Error sending campaign" });
    if (ok) navigate("/marketing/campaignlist");
  };

  return (
    <WaPanel title="Email Campaign" icon="bx-envelope" onClose={onClose}>
      <p className="mb-4 flex items-start gap-2 rounded-md bg-warning/15 px-4 py-3 text-xs text-warning">
        <i className="bx bx-error text-base" />
        <span>Mailchimp sends this to the <strong>selected clients only</strong>. New addresses are added to your audience list; unsubscribed ones do not receive it.</span>
      </p>

      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-3 lg:grid-cols-2">
          <Input label="Email Subject" placeholder="Enter email subject" {...bind("subject")} />
          <Input label="Sender Name" placeholder="Enter sender name" {...bind("senderName")} />
        </div>
        <Textarea label="Email Content (HTML allowed)" placeholder="Compose your email here..." rows={6} {...bind("content")} />
        <div>
          <span className="label">Preview</span>
          <iframe
            title="Email preview"
            sandbox=""
            srcDoc={values.content || '<p style="color:#999;font-family:sans-serif">Your email content will appear here...</p>'}
            className="h-40 w-full rounded-md border border-border bg-white"
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="mr-auto text-xs">{selected.size} selected · {withEmail} with email</span>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" icon="bx-send" loading={sending}>Send Campaign</Button>
        </div>
      </form>

      <Modal
        open={confirming}
        title="Send email campaign?"
        onClose={() => setConfirming(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button onClick={send}>Send now</Button>
          </>
        }
      >
        <p>&quot;{values.subject}&quot; will be sent to {withEmail} selected client(s). It cannot be undone.</p>
      </Modal>
    </WaPanel>
  );
}
