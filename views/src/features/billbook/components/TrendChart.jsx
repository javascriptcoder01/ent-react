import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import EmptyState from "@/components/feedback/EmptyState";
import { formatINR, formatShortINR } from "@/utils/billbook";
import Skeleton from "./Skeleton";

const CREDIT = "#71dd37";
const DEBIT = "#ff3e1d";

// Credit vs Debit per day (month / short custom range) or per month (year / long range)
export default function TrendChart({ trend, loading }) {
  const points = trend?.points ?? [];
  const empty = !points.some((p) => p.credit || p.debit);

  return (
    <section className="card min-w-0" aria-label="Credit vs Debit">
      <div className="card-header">
        <div>
          <h5 className="text-base">Credit vs Debit</h5>
          <p className="text-xs">{trend?.unit === "month" ? "Monthly" : "Daily"}</p>
        </div>
      </div>
      <div className="card-body">
        {loading && !trend ? (
          <Skeleton className="h-72 w-full" />
        ) : empty ? (
          <EmptyState icon="bx-bar-chart-alt-2" message="No entries in this period." />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e4e6e8" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={8} />
                <YAxis tickFormatter={formatShortINR} tick={{ fontSize: 11 }} width={52} />
                <Tooltip formatter={(value, name) => [formatINR(value), name]} cursor={{ fill: "rgba(105,108,255,0.06)" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="credit" name="Credit" fill={CREDIT} radius={[3, 3, 0, 0]} maxBarSize={28} />
                <Bar dataKey="debit" name="Debit" fill={DEBIT} radius={[3, 3, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}
