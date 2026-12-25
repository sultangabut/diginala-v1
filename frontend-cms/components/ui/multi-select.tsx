
import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "./cn";

export type MultiSelectOption = {
  label: string;
  value: string;
};

type MultiSelectProps = {
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  emptyLabel?: string;
  searchable?: boolean;
  selectAllLabel?: string;
  onChange: (value: string[]) => void;
  options: MultiSelectOption[];
  value: string[];
};

export function MultiSelect({
  ariaLabel,
  className,
  disabled = false,
  emptyLabel = "Semua",
  searchable = false,
  selectAllLabel,
  onChange,
  options,
  value,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionsId = useId();
  const unavailable = disabled || options.length === 0;
  const selectedOptionCount = options.filter((option) =>
    value.includes(option.value),
  ).length;
  const allSelected = selectedOptionCount === options.length;
  const partiallySelected =
    selectedOptionCount > 0 && selectedOptionCount < options.length;
  const filteredOptions = searchable
    ? options.filter((option) =>
        option.label.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
      )
    : options;
  const selectedLabel =
    selectAllLabel && allSelected
      ? selectAllLabel
      : value.length === 0
      ? emptyLabel
      : value.length === 1
        ? options.find((option) => option.value === value[0])?.label ?? value[0]
        : `${value.length} dipilih`;

  useEffect(() => {
    if (!open) return;

    function closeFromOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    }

    document.addEventListener("pointerdown", closeFromOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeFromOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  function toggleOption(optionValue: string, checked: boolean) {
    onChange(
      checked
        ? [...new Set([...value, optionValue])]
        : value.filter((selected) => selected !== optionValue),
    );
  }

  return (
    <div ref={rootRef} className={cn("relative w-full min-w-0", className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`${ariaLabel}, ${selectedLabel}`}
        aria-expanded={open}
        aria-controls={open ? optionsId : undefined}
        disabled={unavailable}
        onClick={() => {
          setSearch("");
          setOpen((current) => !current);
        }}
        className="flex h-[34px] w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 outline-none transition-colors hover:border-slate-300 focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
      >
        <span className="truncate">{selectedLabel}</span>
        <ChevronDown
          size={16}
          className="shrink-0 text-slate-500"
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={optionsId}
          role="group"
          aria-label={`Pilihan ${ariaLabel.toLowerCase()}`}
          className="absolute left-0 top-full z-50 mt-1.5 max-h-60 min-w-full w-max max-w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg shadow-slate-950/10"
        >
          {searchable && (
            <label className="relative block pb-1.5">
              <span className="sr-only">Cari {ariaLabel.toLowerCase()}</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                placeholder="Cari"
                className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-2.5 pr-2 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-brand focus:ring-2 focus:ring-brand/10"
              />
            </label>
          )}
          {selectAllLabel && (
            <label className="flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(element) => {
                  if (element) element.indeterminate = partiallySelected;
                }}
                onChange={(event) =>
                  onChange(
                    event.currentTarget.checked
                      ? options.map((option) => option.value)
                      : [],
                  )
                }
                className="size-4 shrink-0 rounded border-slate-300 text-brand focus:ring-brand"
              />
              <span className="min-w-0 truncate">{selectAllLabel}</span>
            </label>
          )}
          <div
            className={cn(
              "overflow-y-auto",
              searchable ? "max-h-48" : "max-h-60",
            )}
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option) => (
                <label
                  key={option.value}
                  className="flex min-h-8 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={value.includes(option.value)}
                    onChange={(event) =>
                      toggleOption(option.value, event.currentTarget.checked)
                    }
                    className="size-4 shrink-0 rounded border-slate-300 text-brand focus:ring-brand"
                  />
                  <span className="min-w-0 truncate">{option.label}</span>
                </label>
              ))
            ) : (
              <p className="m-0 px-2 py-2 text-xs text-slate-500">
                Tidak ditemukan
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
