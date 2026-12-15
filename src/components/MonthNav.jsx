import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BORDER_SOFT, INK, SURFACE } from "../theme";
import { addMonths } from "../lib/dates";
import { fmtMonthLabel } from "../lib/format";

export default function MonthNav({ month, onChange }) {
  return (
    <div className="flex items-center gap-1 shrink-0 bg-white/70 backdrop-blur-md rounded-full p-1 border shadow-sm" style={{ borderColor: BORDER_SOFT, backgroundColor: SURFACE }}>
      <button aria-label="Mês anterior" onClick={() => onChange(addMonths(month, -1))} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full hover:bg-black/5 cursor-pointer transition-colors"><ChevronLeft size={16} /></button>
      <span className="text-xs sm:text-sm font-bold px-2.5 whitespace-nowrap" style={{ minWidth: 120, textAlign: "center", color: INK }}>{fmtMonthLabel(month)}</span>
      <button aria-label="Próximo mês" onClick={() => onChange(addMonths(month, 1))} className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-full hover:bg-black/5 cursor-pointer transition-colors"><ChevronRight size={16} /></button>
    </div>
  );
}
