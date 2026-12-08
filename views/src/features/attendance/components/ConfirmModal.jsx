// ConfirmModal.jsx — delete jaise kaam se pehle puchho
import Button from "@/components/common/Button";
import Modal from "@/features/attendance/components/AttModal";

export default function ConfirmModal({ open, title, message, confirmLabel = "Delete", cancelLabel = "Cancel", confirmVariant = "danger", loading, onConfirm, onClose }) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>{cancelLabel}</Button>
          <Button variant={confirmVariant} loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </>
      }
    >
      <p>{message}</p>
    </Modal>
  );
}
