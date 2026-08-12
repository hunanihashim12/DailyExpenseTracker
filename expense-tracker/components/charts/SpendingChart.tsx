"use client";
import { Card } from "@/components/ui/card";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { formatCurrency } from "@/lib/utils/format";

export function SpendingChart({ data }: { data: { label: string; amount: number }[] }) {
  return (
    <Card>
      <h3 className="mb-4 text-sm font-semibold text-gray-700">Daily spending (last 14 days)</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
            <defs>
              <linearGradient id="spend" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3757ff" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#3757ff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f6" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#98a2b3" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "#98a2b3" }} axisLine={false} tickLine={false} width={50} />
            <Tooltip formatter={(v: number) => formatCurrency(v)} contentStyle={{ borderRadius: 12, border: "1px solid #eef1f6" }} />
            <Area type="monotone" dataKey="amount" stroke="#3757ff" strokeWidth={2} fill="url(#spend)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
