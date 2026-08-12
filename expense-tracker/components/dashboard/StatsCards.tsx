"use client";
import { Card } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils/format";
import { TrendingDown, Calendar, CalendarDays, PiggyBank, Tag } from "lucide-react";

export function StatsCards({
  monthTotal,
  todayTotal,
  weekTotal,
  remainingBudget,
  monthlyBudget,
  topCategory,
}: {
  monthTotal: number;
  todayTotal: number;
  weekTotal: number;
  remainingBudget: number | null;
  monthlyBudget: number | null;
  topCategory: { name: string; amount: number } | null;
}) {
  const stats = [
    { label: "Total spent this month", value: formatCurrency(monthTotal), icon: TrendingDown, tone: "text-red-500 bg-red-50" },
    { label: "Today's spending", value: formatCurrency(todayTotal), icon: Calendar, tone: "text-brand-600 bg-brand-50" },
    { label: "This week's spending", value: formatCurrency(weekTotal), icon: CalendarDays, tone: "text-amber-600 bg-amber-50" },
    {
      label: "Remaining budget",
      value: monthlyBudget ? formatCurrency(Math.max(remainingBudget ?? 0, 0)) : "Not set",
      icon: PiggyBank,
      tone: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Top spending category",
      value: topCategory ? `${topCategory.name} · ${formatCurrency(topCategory.amount)}` : "—",
      icon: Tag,
      tone: "text-purple-600 bg-purple-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {stats.map(({ label, value, icon: Icon, tone }) => (
        <Card key={label} className="animate-fade-in">
          <div className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl ${tone}`}>
            <Icon size={18} />
          </div>
          <p className="text-xs font-medium text-gray-500">{label}</p>
          <p className="mt-1 truncate text-xl font-semibold text-gray-900">{value}</p>
        </Card>
      ))}
    </div>
  );
}
