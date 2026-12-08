import Button from "./Button";

export default function Pagination({ page, totalPages, onChange, info }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
      <span className="text-xs">{info}</span>
      <div className="flex items-center gap-3">
        <Button variant="outline" size="sm" icon="bx-chevron-left" disabled={page <= 1} onClick={() => onChange(page - 1)}>Prev</Button>
        <span>Page {page} of {totalPages || 1}</span>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
