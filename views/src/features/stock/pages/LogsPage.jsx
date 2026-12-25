import { useState } from "react";
import DataTable from "@/components/common/DataTable";
import FilterBar from "@/components/common/FilterBar";
import Input, { Select } from "@/components/common/Input";
import { formatDateTime } from "@/utils/formatters";
import { useStore } from "../components/stockDummyData";
import { Page } from "../components/Modal";

const COLUMNS = [
    { key: "at", header: "Date & Time", render: (l) => formatDateTime(l.at) },
    { key: "user", header: "User" },
    { key: "module", header: "Module" },
    { key: "action", header: "Action" },
    { key: "details", header: "Details" },
];

export default function LogsPage() {
    const { logs } = useStore();
    const [search, setSearch] = useState("");
    const [user, setUser] = useState("");
    const rows = logs.filter((l) => `${l.module} ${l.action} ${l.details}`.toLowerCase().includes(search.toLowerCase()) && (!user || l.user === user));
    return (
        <Page title="Activity Logs" permission="activity-logs">
            <FilterBar>
                <Input type="search" placeholder="Search logs" value={search} onChange={(e) => setSearch(e.target.value)} />
                <Select placeholder="All Users" options={["Admin", "Employee"].map((u) => ({ value: u, label: u }))} value={user} onChange={(e) => setUser(e.target.value)} />
            </FilterBar>
            <DataTable columns={COLUMNS} rows={rows} emptyText="No activity yet" />
        </Page>
    );
}