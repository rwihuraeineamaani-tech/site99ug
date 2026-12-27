import { ReactNode } from "react";
import { Inbox } from "lucide-react";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  width?: string;
  align?: "left" | "right" | "center";
  hideOnMobile?: boolean;
  cell: (row: T) => ReactNode;
};

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  onRowClick,
  empty = "Nothing here yet.",
  loading,
  className,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
  loading?: boolean;
  className?: string;
}) {
  const alignClass = (a?: Column<T>["align"]) =>
    a === "right" ? "text-right" : a === "center" ? "text-center" : "text-left";

  if (loading) {
    return (
      <div className="surface rounded-xl divide-y divide-rule overflow-hidden" aria-busy="true" aria-label="Loading">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-12 animate-pulse surface-sunken" />
        ))}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="surface rounded-xl px-6 py-12 text-center">
        <div className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-lg bg-paper-sunken text-ink-faint">
          <Inbox className="h-5 w-5" aria-hidden />
        </div>
        <p className="mx-auto max-w-sm text-sm text-ink-soft">{empty}</p>
      </div>
    );
  }

  return (
    <div className={cn("surface rounded-xl overflow-hidden", className)}>
      <div className="divide-y divide-rule md:hidden">
        {rows.map((row) => (
          <div
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={cn("grid gap-3 p-4", onRowClick && "cursor-pointer active:bg-paper-sunken")}
          >
            {columns.map((column, index) => (
              <div key={column.key} className={cn(index === 0 ? "block" : column.hideOnMobile ? "hidden" : "grid grid-cols-[minmax(5.5rem,0.35fr)_1fr] items-start gap-3")}>
                {index > 0 && <span className="pt-0.5 text-xs font-semibold text-ink-soft">{column.header}</span>}
                <div className={cn("min-w-0", index > 0 && column.align === "right" && "text-right")}>{column.cell(row)}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="hidden overflow-x-auto md:block">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="rule-b bg-paper-sunken/70">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                style={c.width ? { width: c.width } : undefined}
                className={cn(
                  "px-4 py-3 text-xs font-semibold text-ink-soft whitespace-nowrap",
                  alignClass(c.align),
                  c.hideOnMobile && "hidden md:table-cell"
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-rule">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(
                "transition-colors",
                onRowClick && "cursor-pointer"
              )}
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    "px-4 py-3.5 align-middle",
                    alignClass(c.align),
                    c.hideOnMobile && "hidden md:table-cell"
                  )}
                >
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}


export default DataTable;
