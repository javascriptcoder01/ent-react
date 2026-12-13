import { useState } from "react";
import { Link } from "react-router-dom";
import { tutorialApi } from "@/api/services/tutorial.api";
import Card from "@/components/common/Card";
import DataTable from "@/components/common/DataTable";
import Input from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import ViewToggle, { useViewMode } from "@/components/common/ViewToggle";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDate } from "@/utils/formatters";
import { formatFileSize, searchByName } from "../tutorialUtils";

const VIEW_KEY = "tutorials.view";
// Cards are this page's default (useViewMode falls back to "list" when nothing was chosen yet)
try {
  if (localStorage.getItem(VIEW_KEY) === null) localStorage.setItem(VIEW_KEY, "grid");
} catch {
  /* storage blocked: the page opens as a list */
}

// Employees: every Active user manual as a card (or a table row) -> Read (in the app) or Download (PDF)
export default function TutorialsPage() {
  const { data, loading, error } = useAsync(() => tutorialApi.list(), [], { tutorials: [], canManage: false });
  const [search, setSearch] = useState("");
  const [view, setView] = useViewMode(VIEW_KEY);

  const manuals = searchByName(data.tutorials, search);
  const emptyText = search.trim() ? "No user manuals match this name." : "No user manuals have been published yet.";

  const columns = [
    {
      key: "title",
      header: "Manual Name",
      render: (t) => (
        <Link to={`/tutorials/${t.id}`} className="flex min-w-0 items-center gap-2.5 hover:text-primary">
          <i className="bx bxs-file-pdf text-2xl text-danger" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-medium text-heading">{t.title}</span>
            {t.description && <span className="line-clamp-1 text-xs">{t.description}</span>}
          </span>
        </Link>
      ),
    },
    { key: "fileSize", header: "Size", render: (t) => <span className="whitespace-nowrap">{formatFileSize(t.fileSize)}</span> },
    { key: "updatedAt", header: "Last Updated", render: (t) => <span className="whitespace-nowrap">{formatDate(t.updatedAt)}</span> },
    {
      key: "actions",
      header: "Actions",
      render: (t) => (
        <div className="flex gap-2">
          <Link to={`/tutorials/${t.id}`} className="btn btn-primary btn-sm">
            <i className="bx bx-book-reader" aria-hidden="true" /> Read
          </Link>
          <a href={tutorialApi.downloadUrl(t.id)} className="btn btn-outline btn-sm" aria-label={`Download ${t.title} as PDF`}>
            <i className="bx bx-download" aria-hidden="true" /> Download
          </a>
        </div>
      ),
    },
  ];

  return (
    <Card
      title="User Manuals"
      bodyClassName={view === "grid" ? "p-5" : ""}
      actions={
        <>
          <Input type="search" placeholder="Search by manual name" aria-label="Search by manual name" value={search} onChange={(e) => setSearch(e.target.value)} />
          <ViewToggle view={view} onChange={setView} label="User manuals view" />
          {/* {data.canManage && (
            <Link to="/management/tutorials" className="btn btn-outline">
              <i className="bx bx-cog" aria-hidden="true" /> Manage manuals
            </Link>
          )} */}
        </>
      }
    >
      {view === "list" ? (
        <DataTable columns={columns} rows={manuals} loading={loading} error={error} pageSize={10} emptyText={emptyText} />
      ) : error ? (
        <ErrorMessage message={error} />
      ) : loading ? (
        <Loader />
      ) : !manuals.length ? (
        <EmptyState icon="bx-book-open" message={emptyText} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {manuals.map((t) => (
            <article key={t.id} className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition hover:border-primary/40">
              <Link to={`/tutorials/${t.id}`} className="flex flex-1 items-start gap-3 px-4 py-4 hover:bg-primary-soft/20" aria-label={`Read ${t.title}`}>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-3xl text-danger" aria-hidden="true">
                  <i className="bx bxs-file-pdf" />
                </span>
                <div className="min-w-0">
                  <h6 className="break-words text-base">{t.title}</h6>
                  <p className="mt-1 line-clamp-2 text-sm">{t.description || "User manual"}</p>
                  <p className="mt-2 text-xs">
                    PDF · {formatFileSize(t.fileSize)} · Updated {formatDate(t.updatedAt)}
                  </p>
                </div>
              </Link>
              <div className="grid grid-cols-2 gap-2 border-t border-border bg-body/50 px-4 py-3">
                <Link to={`/tutorials/${t.id}`} className="btn btn-primary btn-sm">
                  <i className="bx bx-book-reader" aria-hidden="true" /> Read
                </Link>
                <a href={tutorialApi.downloadUrl(t.id)} className="btn btn-outline btn-sm" aria-label={`Download ${t.title} as PDF`}>
                  <i className="bx bx-download" aria-hidden="true" /> Download
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </Card>
  );
}
