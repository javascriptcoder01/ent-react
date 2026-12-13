import { useState } from "react";
import { Link } from "react-router-dom";
import { tutorialApi } from "@/api/services/tutorial.api";
import Card from "@/components/common/Card";
import Input from "@/components/common/Input";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDate } from "@/utils/formatters";
import { formatFileSize } from "../tutorialUtils";

// Employees: every Active user manual as a card -> Read (in the app) or Download (PDF)
export default function TutorialsPage() {
  const { data, loading, error } = useAsync(() => tutorialApi.list(), [], { tutorials: [], canManage: false });
  const [search, setSearch] = useState("");

  const query = search.trim().toLowerCase();
  const manuals = data.tutorials.filter((t) => `${t.title} ${t.description ?? ""}`.toLowerCase().includes(query));

  return (
    <Card
      title="User Manuals"
      bodyClassName="p-5"
      actions={
        <>
          <Input type="search" placeholder="Search manuals" aria-label="Search manuals" value={search} onChange={(e) => setSearch(e.target.value)} />
          {data.canManage && (
            <Link to="/management/tutorials" className="btn btn-outline">
              <i className="bx bx-cog" aria-hidden="true" /> Manage manuals
            </Link>
          )}
        </>
      }
    >
      {error ? (
        <ErrorMessage message={error} />
      ) : loading ? (
        <Loader />
      ) : !manuals.length ? (
        <EmptyState icon="bx-book-open" message={query ? "No user manuals match your search." : "No user manuals have been published yet."} />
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
