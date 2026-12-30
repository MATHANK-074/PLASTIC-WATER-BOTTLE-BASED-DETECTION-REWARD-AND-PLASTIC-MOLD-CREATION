import { Recycle } from "lucide-react";

export default function Logo({ collapsed = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
        <Recycle className="h-5 w-5" />
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight text-slate-900">
            ECO ADMIN
          </div>
          <div className="truncate text-[11px] font-medium text-slate-500">
            Plastic Recycling Management System
          </div>
        </div>
      )}
    </div>
  );
}
