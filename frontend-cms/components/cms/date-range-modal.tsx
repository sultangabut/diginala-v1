
import { useState, type FormEvent } from "react";
import { Button, Input, Modal } from "@/components/ui";

type DateRangeModalProps = {
  open: boolean;
  initialStartDate: string;
  initialEndDate: string;
  maxDate: string;
  onClose: () => void;
  onApply: (startDate: string, endDate: string) => void;
};

export function DateRangeModal({
  open,
  initialStartDate,
  initialEndDate,
  maxDate,
  onClose,
  onApply,
}: DateRangeModalProps) {
  return (
    <Modal
      open={open}
      size="compact"
      title="Rentang"
      onClose={onClose}
    >
      {open && (
        <DateRangeForm
          initialStartDate={initialStartDate}
          initialEndDate={initialEndDate}
          maxDate={maxDate}
          onClose={onClose}
          onApply={onApply}
        />
      )}
    </Modal>
  );
}

function DateRangeForm({
  initialStartDate,
  initialEndDate,
  maxDate,
  onClose,
  onApply,
}: Omit<DateRangeModalProps, "open">) {
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate);
  const invalidRange = !startDate || !endDate || startDate > endDate;

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (invalidRange) return;
    onApply(startDate, endDate);
  }

  return (
    <form onSubmit={apply} className="space-y-5">
      <div className="grid gap-3">
        <label className="grid gap-1.5 text-xs font-medium text-slate-700">
          Mulai
          <Input
            type="date"
            aria-label="Mulai"
            value={startDate}
            max={endDate || maxDate}
            required
            onChange={(event) => setStartDate(event.currentTarget.value)}
          />
        </label>
        <label className="grid gap-1.5 text-xs font-medium text-slate-700">
          Sampai
          <Input
            type="date"
            aria-label="Sampai"
            value={endDate}
            min={startDate || undefined}
            max={maxDate}
            required
            onChange={(event) => setEndDate(event.currentTarget.value)}
          />
        </label>
      </div>
      <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={invalidRange}>
          Terapkan
        </Button>
      </footer>
    </form>
  );
}
