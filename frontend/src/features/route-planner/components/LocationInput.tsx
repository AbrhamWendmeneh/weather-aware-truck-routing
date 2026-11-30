import { MapPin } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { FieldError, FieldLabel } from "@/components/forms/Field";
import type { LocationRef } from "@/services/api/types";
import { useLocationSearch } from "../hooks/useLocationSearch";

interface LocationInputProps {
  id: string;
  label: string;
  value: LocationRef | null;
  onChange: (value: LocationRef | null) => void;
  error: string | undefined;
  disabled: boolean;
}

/** Combobox: free typing filters suggestions, but only a selected suggestion is a valid value. */
export function LocationInput({ id, label, value, onChange, error, disabled }: LocationInputProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(value?.label ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useLocationSearch(query, open);

  // Keep the text in step with changes made elsewhere: swap, reset, sample trip, history.
  useEffect(() => {
    if (value) setQuery(value.label);
    else if (document.activeElement !== inputRef.current) setQuery("");
  }, [value]);

  function pick(location: LocationRef) {
    onChange(location);
    setQuery(location.label);
    setOpen(false);
  }

  function handleBlur() {
    setOpen(false);
    // Accept text that exactly matches a suggestion, so tabbing on does not lose the entry.
    const typed = query.trim().toLowerCase();
    const match = search.options.find((o) => o.label.toLowerCase() === typed);
    if (!value && match) pick(match);
  }

  function handleKeyDown(e: KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => Math.max(0, Math.min(a + step, search.options.length - 1)));
    } else if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "Enter" && open) {
      const option = search.options[active];
      if (option && !search.loading) {
        e.preventDefault();
        pick(option);
      }
    }
  }

  const status = search.loading
    ? "Searching…"
    : (search.error ?? (search.options.length === 0 ? "No matching locations." : null));
  const activeOption = open && !status ? search.options[active] : undefined;

  return (
    <div className="relative">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <input
        ref={inputRef}
        id={id}
        className="input"
        role="combobox"
        autoComplete="off"
        placeholder="Search for a city"
        value={query}
        disabled={disabled}
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeOption ? `${listId}-${active}` : undefined}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => setOpen(true)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
          if (value) onChange(null);
        }}
      />
      <div
        id={listId}
        role="listbox"
        aria-label={`${label} suggestions`}
        hidden={!open}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-60 overflow-auto rounded border border-line-strong bg-surface py-1 shadow-raised"
      >
        {!status &&
          search.options.map((o, i) => (
            // Keyboard selection is handled on the input via aria-activedescendant.
            // eslint-disable-next-line jsx-a11y/click-events-have-key-events
            <div
              key={o.id}
              id={`${listId}-${i}`}
              role="option"
              tabIndex={-1}
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              onMouseEnter={() => setActive(i)}
              className="flex items-center gap-2 px-3 py-2 aria-selected:bg-brand-tint"
            >
              <MapPin size={15} className="text-ink-muted" aria-hidden />
              {o.label}
            </div>
          ))}
        {status && <p className="px-3 py-2 text-ink-muted">{status}</p>}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
