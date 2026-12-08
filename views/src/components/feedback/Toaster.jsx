import { useEffect, useState } from "react";
import { toast } from "@/utils/toast";
import ErrorMessage from "./ErrorMessage";

export default function Toaster() {
  const [items, setItems] = useState([]);

  useEffect(
    () =>
      toast.subscribe((item) => {
        setItems((current) => [...current.slice(-3), item]);
        setTimeout(() => setItems((current) => current.filter((i) => i.id !== item.id)), 5000);
      }),
    [],
  );

  return (
    <div aria-live="polite" className="no-print fixed top-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {items.map((item) => (
        <div key={item.id} className="rounded-md bg-surface shadow-lg">
          <ErrorMessage tone={item.type} message={item.message} />
        </div>
      ))}
    </div>
  );
}
