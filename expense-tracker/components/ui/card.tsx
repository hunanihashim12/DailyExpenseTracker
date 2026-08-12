import { cx } from "@/lib/utils/format";
import { HTMLAttributes } from "react";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx("rounded-2xl border border-gray-100 bg-white p-5 shadow-card", className)}
      {...props}
    />
  );
}
