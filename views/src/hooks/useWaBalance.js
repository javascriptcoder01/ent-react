import { useEffect, useState } from "react";
import { whatsappApi } from "@/api/services/whatsapp.api";

const INITIAL = { balance: null, currency: "INR", costPerMessage: 0.95, loading: true, error: false };

// Live Authkey wallet balance. Polls the server while the tab is visible and keeps the last good value on errors.
export function useWaBalance(intervalMs = 5000) {
    const [state, setState] = useState(INITIAL);

    useEffect(() => {
        let alive = true;
        let inflight = false;

        const load = async () => {
            if (document.hidden || inflight) return;
            inflight = true;
            try {
                const d = await whatsappApi.balance();
                if (alive) {
                    setState({
                        balance: Number(d.balance),
                        currency: d.currency ?? "INR",
                        costPerMessage: Number(d.costPerMessage) || 0.95,
                        loading: false,
                        error: false,
                    });
                }
            } catch {
                if (alive) setState((s) => ({ ...s, loading: false, error: true }));
            } finally {
                inflight = false;
            }
        };

        load();
        const timer = setInterval(load, intervalMs);
        const onVisible = () => load();
        document.addEventListener("visibilitychange", onVisible);
        return () => {
            alive = false;
            clearInterval(timer);
            document.removeEventListener("visibilitychange", onVisible);
        };
    }, [intervalMs]);

    return state;
}