import Button from "@/components/common/Button";

export const lineTotal = (row) => (Number(row.quantity) || 0) * (Number(row.nights ?? 1) || 0) * (Number(row.rate) || 0);

export default function InvoiceLines({ title, fields, rows, onChange, blank, money }) {
  const update = (index, key, value) => onChange(rows.map((row, i) => (i === index ? { ...row, [key]: value } : row)));

  return (
    <section>
      <h6 className="mb-2">{title}</h6>
      <div className="overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              {fields.map((f) => <th key={f.key}>{f.label}</th>)}
              <th className="text-right">Amount</th>
              <th className="no-print" />
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                {fields.map((f) => (
                  <td key={f.key} className={f.type ? "w-28" : "min-w-52"}>
                    <input className="input" aria-label={f.label} type={f.type || "text"} min={f.type ? 0 : undefined} value={row[f.key]} onChange={(e) => update(index, f.key, e.target.value)} />
                  </td>
                ))}
                <td className="text-right">{money(lineTotal(row))}</td>
                <td className="no-print"><Button variant="icon" icon="bx-x" aria-label="Remove line" onClick={() => onChange(rows.filter((_, i) => i !== index))} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button variant="label" size="sm" icon="bx-plus" className="no-print mt-2" onClick={() => onChange([...rows, { ...blank }])}>Add Line</Button>
    </section>
  );
}
