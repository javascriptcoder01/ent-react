import { Link, useParams } from "react-router-dom";
import { tutorialApi } from "@/api/services/tutorial.api";
import Loader from "@/components/common/Loader";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorMessage from "@/components/feedback/ErrorMessage";
import { useAsync } from "@/hooks/useAsync";
import { formatDate } from "@/utils/formatters";
import { formatFileSize } from "../tutorialUtils";

// One user manual: the PDF inside the app, with Download / Open in new tab; other manuals on the side (large screens)
export default function TutorialViewerPage() {
  const { id } = useParams();
  const { data: manual, loading, error } = useAsync(() => tutorialApi.byId(id), [id]);
  const { data: others } = useAsync(() => tutorialApi.list(), [], { tutorials: [], canManage: false });

  if (loading) return <Loader />;
  if (!manual) return <ErrorMessage message={error || "User manual not found."} />;

  const fileUrl = tutorialApi.fileUrl(manual.id);

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <section className="card min-w-0 overflow-hidden xl:col-span-9" aria-label={manual.title}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-primary-soft/40 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/tutorials" className="btn btn-icon" title="All user manuals" aria-label="Back to all user manuals">
              <i className="bx bx-arrow-back" aria-hidden="true" />
            </Link>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-danger/10 text-2xl text-danger" aria-hidden="true">
              <i className="bx bxs-file-pdf" />
            </span>
            <div className="min-w-0">
              <h4 className="truncate text-lg">{manual.title}</h4>
              <p className="text-xs">
                PDF · {formatFileSize(manual.fileSize)} · Updated {formatDate(manual.updatedAt)}
              </p>
            </div>
          </div>
          {manual.fileAvailable && (
          <div className="flex flex-wrap items-center gap-2">
            <a href={fileUrl} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm">
              <i className="bx bx-link-external" aria-hidden="true" /> Open in new tab
            </a>
            <a href={tutorialApi.downloadUrl(manual.id)} className="btn btn-primary btn-sm" aria-label={`Download ${manual.title} as PDF`}>
              <i className="bx bx-download" aria-hidden="true" /> Download PDF
            </a>
          </div>
          )}
        </div>
        {manual.description && <p className="border-b border-border px-5 py-3 text-sm">{manual.description}</p>}
        {manual.fileAvailable ? (
          <>
            <iframe src={fileUrl} title={`${manual.title} – user manual`} className="block h-[calc(100vh-220px)] min-h-[560px] w-full border-0 bg-body" />
            <p className="border-t border-border px-5 py-2.5 text-xs">
              <i className="bx bx-info-circle" aria-hidden="true" /> If the PDF does not appear on your device, use <span className="font-medium">Open in new tab</span> or{" "}
              <span className="font-medium">Download PDF</span>.
            </p>
          </>
        ) : (
          // The record exists but its PDF does not (e.g. lost in a deploy before PDFs were stored in the database)
          <div className="py-6">
            <EmptyState icon="bx-error-circle" message="The PDF of this manual is not available right now. Please ask your administrator to upload it again." />
            {others.canManage && (
              <p className="pb-4 text-center">
                <Link to="/management/tutorials" className="btn btn-primary">
                  <i className="bx bx-upload" aria-hidden="true" /> Upload the PDF again
                </Link>
              </p>
            )}
          </div>
        )}
      </section>

      <aside className="card hidden overflow-hidden xl:col-span-3 xl:block" aria-label="Other user manuals">
        <div className="flex items-center gap-2 border-b border-border bg-primary-soft/40 px-5 py-3.5">
          <i className="bx bx-book-open text-lg text-primary" aria-hidden="true" />
          <h5 className="text-base">All manuals</h5>
        </div>
        <nav>
          <ul className="divide-y divide-border">
            {others.tutorials.map((t) => (
              <li key={t.id}>
                <Link
                  to={`/tutorials/${t.id}`}
                  aria-current={t.id === manual.id ? "page" : undefined}
                  className={`flex items-center gap-2 px-5 py-3 text-sm hover:bg-body ${t.id === manual.id ? "bg-primary-soft/50 font-semibold text-primary" : "text-heading"}`}
                >
                  <i className="bx bxs-file-pdf text-lg text-danger" aria-hidden="true" />
                  <span className="min-w-0 truncate">{t.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
    </div>
  );
}
