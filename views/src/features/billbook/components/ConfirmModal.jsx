import Button from "@/components/common/Button";
import Modal from "@/components/common/Modal";

// Yes / no dialog built on the shared Modal (the shared PromptModal is a one-field text dialog, not a confirmation)
export default function ConfirmModal({ open, title, message, confirmLabel = "Confirm", cancelLabel = "Cancel", tone = "danger", busy, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={tone} loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}
