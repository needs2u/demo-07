import * as React from "react";
import { format } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { DateRange } from "react-day-picker";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export interface DateFilter {
  range?: string;
  from?: string;
  to?: string;
}

export function DateRangePicker({
  value,
  onChange,
  className,
}: {
  value: DateFilter;
  onChange: (value: DateFilter) => void;
  className?: string;
}) {
  const [date, setDate] = React.useState<DateRange | undefined>(() => {
    if (value.from && value.to) {
      return {
        from: new Date(value.from),
        to: new Date(value.to),
      };
    }
    return undefined;
  });

  const ranges = ["1D", "7D", "30D", "MTD", "QTD", "YTD"];
  const dateLabels: Record<string, string> = {
    "1D": "Today",
    "7D": "Last 7 days",
    "30D": "Last 30 days",
    "MTD": "This Month",
    "QTD": "Quarter to date",
    "YTD": "Year to date",
  };

  const currentMode = value.range && value.range !== "CUSTOM" ? value.range : "CUSTOM";

  const handleSelectRange = (v: string) => {
    if (v !== "CUSTOM") {
      onChange({ range: v });
      setDate(undefined);
    } else {
      onChange({ range: "CUSTOM", from: date?.from?.toISOString(), to: date?.to?.toISOString() });
    }
  };

  const handleCalendarSelect = (range: DateRange | undefined) => {
    setDate(range);
    if (range?.from && range?.to) {
      onChange({
        range: "CUSTOM",
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      });
    }
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Select value={currentMode} onValueChange={handleSelectRange}>
        <SelectTrigger className="h-8 w-[150px] text-xs bg-background">
          <SelectValue placeholder="Select range" />
        </SelectTrigger>
        <SelectContent>
          {ranges.map((r) => (
            <SelectItem key={r} value={r} className="text-xs">
              📅 {dateLabels[r]}
            </SelectItem>
          ))}
          <SelectItem value="CUSTOM" className="text-xs">📅 Custom Calendar</SelectItem>
        </SelectContent>
      </Select>

      {currentMode === "CUSTOM" && (
        <Popover>
          <PopoverTrigger asChild>
            <Button
              id="date"
              variant={"outline"}
              className={cn(
                "h-8 w-[220px] justify-start text-left font-normal text-xs bg-background",
                !date && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-3.5 w-3.5" />
              {date?.from ? (
                date.to ? (
                  <>
                    {format(date.from, "LLL dd, y")} -{" "}
                    {format(date.to, "LLL dd, y")}
                  </>
                ) : (
                  format(date.from, "LLL dd, y")
                )
              ) : (
                <span>Pick a date range</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              initialFocus
              mode="range"
              defaultMonth={date?.from}
              selected={date}
              onSelect={handleCalendarSelect}
              numberOfMonths={2}
            />
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
