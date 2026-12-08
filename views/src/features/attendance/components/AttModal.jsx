// Common Modal (Esc se band hota hai) + khulte hi pehle input par focus
import { useEffect, useRef } from "react";
import Modal from "@/components/common/Modal";

const FIELDS = "input:not([disabled]):not([readonly]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]):not([readonly])";

function FocusFirst() {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current?.closest("[role=dialog]");
    // input na ho (confirm dialog) to pehle button par
    (dialog?.querySelector(FIELDS) ?? dialog?.querySelector("button"))?.focus();
  }, []);
  return <span ref={ref} hidden />;
}

export default function AttModal({ children, ...props }) {
  return (
    <Modal {...props}>
      <FocusFirst />
      {children}
    </Modal>
  );
}
