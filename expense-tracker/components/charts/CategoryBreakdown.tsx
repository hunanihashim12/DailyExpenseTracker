"use client";
import { Card } from "@/components/ui/card";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { formatCurrency } from "@/lib/utils/format";

const COLORS = ["#3757ff", "#5c81ff", "#9fb6ff", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];

export function CategoryBreakdown({ data }: { data: { name: string; value: number }[] }) {
  if (!data.length) {
    return (
      <Card>
        <h3 className="mb-2 text-sm font-semibold text-gray-700">Category breakdown</h3>
        <p className="py-10 text-center text-sm text-gray-400">No expenses yet this month.</p>
      </Card>
    );
  }
  return (
    <Card>
      <h3 className="mb-4 text-sm font-semibold text-gray-700">Category breakdown</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={2}>
              {data.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(v: number) => formatCurrency(v)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
        {data.slice(0, 6).map((d, i) => (
          <div key={d.name} className="flex items-center gap-1.5 text-xs text-gray-600">
            <span className="h-2 w-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
            {d.name}
          </div>
        ))}
      </div>
    </Card>
  );
}
