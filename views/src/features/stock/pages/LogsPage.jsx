import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import { formatDateTime } from "@/utils/formatters";
import { useAppSelector } from "@/hooks/useAppSelector";
import { selectStockLogs } from "../stockSelector";
import { stockActions } from "../stockSlice";
import { Page } from "../components/Modal";

const COLUMNS = [
    { key: "at", header: "Date & Time", render: (l) => formatDateTime(l.at) },
    { key: "user", header: "User" },
    { key: "module", header: "Module" },
    { key: "action", header: "Action" },
    { key: "details", header: "Details" },
];

export default function LogsPage() {
    const dispatch = useDispatch();
    // The logs come from the API (GET /stock/logs); the in-memory store is only for the Orders screens
    const { items: logs, loading, error } = useAppSelector(selectStockLogs);
    const [search, setSearch] = useState("");
    const [user, setUser] = useState("");
    useEffect(() => {
        dispatch(stockActions.fetchLogsRequest());
    }, [dispatch]);
    const users = [...new Set(logs.map((l) => l.user).filter(Boolean))];
    const rows = logs.filter((l) => `${l.module} ${l.action} ${l.details}`.toLowerCase().includes(search.toLowerCase()) && (!user || l.user === user));
    return (
        <Page title="Activity Logs" permission="activity-logs">
            <FilterBar>
                <Input type="search" placeholder="Search logs" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Users" options={users.map((u) => ({ value: u, label: u }))} value={user} onChange={(e) => setUser(e.target.value)} />
            </FilterBar>
            <DataTable columns={COLUMNS} rows={rows} loading={loading} error={error} emptyText="No activity yet" />
        </Page>
    );
}
