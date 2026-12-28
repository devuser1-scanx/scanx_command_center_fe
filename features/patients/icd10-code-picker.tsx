// features/patients/icd10-code-picker.tsx

"use client";

import { useState } from "react";

import type {
  Icd10Option,
  Icd10Options,
} from "@/features/patients/api/patients-api";
import { useIcd10Options } from "@/features/patients/hooks/use-superbill";
import { SUPERBILL_MAX_LENGTHS } from "@/features/patients/schemas/superbill-schema";

const secondaryButtonClasses =
  "rounded-md border border-[#e4ddd0] bg-white px-3 py-1.5 text-sm font-semibold text-[#2d2d2d] transition hover:bg-[#f5f1e8]";

const primaryButtonClasses =
  "rounded-md bg-[#8b6f47] px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-[#6f5636] disabled:pointer-events-none disabled:opacity-50";

/** "r14.0, R10.9" -> ["R14.0", "R10.9"], without duplicates. */
function parseCodes(value: string): string[] {
  return [
    ...new Set(value.toUpperCase().split(/[\s,;]+/).filter(Boolean)),
  ];
}

type Icd10CodePickerProps = {
  appointmentId: string;
  /** The current icd10_codes and diagnosis_description values. */
  codes: string;
  diagnosis: string;
  /** The diagnosis the backend prefilled: not a hand edit. */
  prefilledDiagnosis: string;
  onApply: (codes: string, diagnosis: string) => void;
  /**
   * Itemized receipt: the form has no code field, so only the diagnosis is
   * written (onApply's codes are to be ignored) and the "not on the list"
   * note is dropped.
   */
  diagnosisOnly?: boolean;
  /** The field laid out beside the button (codes, or the diagnosis). */
  children: React.ReactNode;
};

/**
 * "Find ICD-10 Code" for the superbill: the likely codes for this exam, from
 * our own backend. Nothing is selected on the patient's behalf and nothing
 * is written until Apply. The fields can always be typed in by hand.
 */
export function Icd10CodePicker({
  appointmentId,
  codes,
  diagnosis,
  prefilledDiagnosis,
  onApply,
  diagnosisOnly = false,
  children,
}: Icd10CodePickerProps) {
  const [open, setOpen] = useState(false);
  // Stays true once asked for, so the loaded list outlives the panel and
  // the "not on the list" note keeps working after it closes.
  const [requested, setRequested] = useState(false);
  const [lastApplied, setLastApplied] = useState<string | null>(null);

  const optionsQuery = useIcd10Options(appointmentId, requested);
  const isLoading = open && optionsQuery.isFetching;

  const options = optionsQuery.data?.options ?? [];
  const listedCodes = new Set(options.map((option) => option.code));
  const unlistedCodes =
    options.length > 0 && !diagnosisOnly
      ? parseCodes(codes).filter((code) => !listedCodes.has(code))
      : [];

  const currentDiagnosis = diagnosis.trim();
  const diagnosisEdited =
    currentDiagnosis !== "" &&
    currentDiagnosis !== prefilledDiagnosis.trim() &&
    currentDiagnosis !== lastApplied;

  function handleApply(nextCodes: string, nextDiagnosis: string) {
    onApply(nextCodes, nextDiagnosis);
    setLastApplied(nextDiagnosis);
    setOpen(false);
  }

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">{children}</div>

        <button
          type="button"
          onClick={() => {
            setRequested(true);
            setOpen(true);
          }}
          disabled={isLoading}
          aria-expanded={open}
          className="shrink-0 rounded-md border border-[#8b6f47] px-3 py-2 text-sm font-semibold text-[#8b6f47] transition hover:bg-[#f5f1e8] disabled:pointer-events-none disabled:opacity-50"
        >
          {isLoading ? "Loading…" : "Find ICD-10 Code"}
        </button>
      </div>

      {unlistedCodes.length > 0 && (
        <p className="text-xs text-[#7a4b00]">
          Not on the ScanX list for this exam: {unlistedCodes.join(", ")}
        </p>
      )}

      {open && (
        <div className="rounded-md border border-[#e4ddd0] bg-[#fbfaf7] p-3">
          {optionsQuery.data ? (
            <OptionsPanel
              data={optionsQuery.data}
              codes={diagnosisOnly ? "" : codes}
              diagnosisOnly={diagnosisOnly}
              diagnosis={currentDiagnosis}
              diagnosisEdited={diagnosisEdited}
              onApply={handleApply}
              onCancel={() => setOpen(false)}
            />
          ) : (
            <div className="space-y-2">
              {optionsQuery.isError && !optionsQuery.isFetching ? (
                <>
                  <p
                    role="alert"
                    className="text-sm font-semibold text-[#cc3333]"
                  >
                    {optionsQuery.error.message}
                  </p>
                  <p className="text-sm text-[#777777]">
                    {diagnosisOnly
                      ? "You can also type the diagnosis by hand."
                      : "You can also type the codes by hand."}
                  </p>
                </>
              ) : (
                <p className="text-sm text-[#777777]">Loading ICD-10 codes…</p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={secondaryButtonClasses}
                >
                  Cancel
                </button>

                {optionsQuery.isError && !optionsQuery.isFetching && (
                  <button
                    type="button"
                    onClick={() => optionsQuery.refetch()}
                    className={primaryButtonClasses}
                  >
                    Try again
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Mounted on each opening, so the selection starts from the form's codes. */
function OptionsPanel({
  data,
  codes,
  diagnosisOnly,
  diagnosis,
  diagnosisEdited,
  onApply,
  onCancel,
}: {
  data: Icd10Options;
  codes: string;
  diagnosisOnly: boolean;
  diagnosis: string;
  diagnosisEdited: boolean;
  onApply: (codes: string, diagnosis: string) => void;
  onCancel: () => void;
}) {
  const [initialCodes] = useState(() =>
    parseCodes(codes).filter((code) =>
      data.options.some((option) => option.code === code),
    ),
  );
  // In the order selected, which is the order they are written in.
  const [selected, setSelected] = useState(initialCodes);
  const [filter, setFilter] = useState("");
  const [confirming, setConfirming] = useState(false);

  const nextCodes = selected.join(", ");
  const nextDiagnosis = selected
    .map(
      (code) =>
        data.options.find((option) => option.code === code)?.description ?? "",
    )
    .join("; ");

  const tooMany =
    (!diagnosisOnly && nextCodes.length > SUPERBILL_MAX_LENGTHS.icd10_codes) ||
    nextDiagnosis.length > SUPERBILL_MAX_LENGTHS.diagnosis_description;
  const canApply = selected.length > 0 && !tooMany;

  // Codes in the form that Apply would remove without staff having unticked
  // them here: not on the list, or typed in while the picker was open.
  const droppedCodes = parseCodes(codes).filter(
    (code) => !selected.includes(code) && !initialCodes.includes(code),
  );
  const dropsDiagnosis = diagnosisEdited && diagnosis !== nextDiagnosis;
  const needsConfirm = droppedCodes.length > 0 || dropsDiagnosis;

  const needle = filter.trim().toLowerCase();
  const visible = data.options.filter(
    (option) =>
      option.code.toLowerCase().includes(needle) ||
      option.description.toLowerCase().includes(needle),
  );
  const suggested = visible.filter((option) => option.suggested);
  const others = visible.filter((option) => !option.suggested);

  const reasonParts = [
    data.reason.trim(),
    data.reasonOther.trim() && `"${data.reasonOther.trim()}"`,
  ].filter(Boolean);

  function toggle(code: string) {
    setConfirming(false);
    setSelected((current) =>
      current.includes(code)
        ? current.filter((existing) => existing !== code)
        : [...current, code],
    );
  }

  function handleApplyClick() {
    if (needsConfirm) {
      setConfirming(true);
      return;
    }

    onApply(nextCodes, nextDiagnosis);
  }

  return (
    <div
      className="space-y-3"
      onKeyDown={(event) => {
        // Enter in the filter or on a checkbox must not submit the form.
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
          event.preventDefault();
        }
      }}
    >
      <div className="space-y-0.5 text-xs text-[#777777]">
        {data.examType.trim() && <p>Exam: {data.examType}</p>}
        {reasonParts.length > 0 && (
          <p>Patient&apos;s reason: {reasonParts.join(" - ")}</p>
        )}
      </div>

      {data.message && (
        <p className="rounded-md bg-[#fff8e6] px-3 py-2 text-xs text-[#7a4b00]">
          {data.message}
        </p>
      )}

      {data.options.length === 0 ? (
        <p className="text-sm text-[#777777]">
          {diagnosisOnly
            ? "You can type the diagnosis by hand."
            : "You can type the ICD-10 codes and diagnosis by hand."}
        </p>
      ) : (
        <>
          <input
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder="Filter by code or description"
            aria-label="Filter ICD-10 codes"
            autoComplete="off"
            className="w-full rounded-md border border-[#e4ddd0] bg-white px-2.5 py-1.5 text-sm text-[#2d2d2d] outline-none focus:border-[#8b6f47]"
          />

          <div className="max-h-72 space-y-3 overflow-y-auto">
            <OptionGroup
              title="Matches the patient's reason"
              options={suggested}
              selected={selected}
              onToggle={toggle}
            />
            <OptionGroup
              title="Other codes for this exam"
              options={others}
              selected={selected}
              onToggle={toggle}
            />

            {visible.length === 0 && (
              <p className="text-sm text-[#777777]">
                No codes match this filter.
              </p>
            )}
          </div>

          {selected.length > 0 && (
            <p className="text-xs text-[#555555]">
              Selected: <span className="font-semibold">{nextCodes}</span>
            </p>
          )}

          {tooMany && (
            <p role="alert" className="text-sm font-semibold text-[#cc3333]">
              Too many codes selected
            </p>
          )}
        </>
      )}

      {confirming && canApply && needsConfirm ? (
        <div
          role="alert"
          className="space-y-2 rounded-md border border-[#f5c97a] bg-[#fff8e6] px-3 py-2 text-sm text-[#7a4b00]"
        >
          <p className="font-semibold">Replace what is in the form?</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {droppedCodes.length > 0 && (
              <li>These codes will be removed: {droppedCodes.join(", ")}</li>
            )}
            {dropsDiagnosis && (
              <li>The diagnosis description you edited will be replaced.</li>
            )}
          </ul>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className={secondaryButtonClasses}
            >
              Go back
            </button>
            <button
              type="button"
              onClick={() => onApply(nextCodes, nextDiagnosis)}
              className={primaryButtonClasses}
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className={secondaryButtonClasses}
          >
            Cancel
          </button>

          {data.options.length > 0 && (
            <button
              type="button"
              onClick={handleApplyClick}
              disabled={!canApply}
              className={primaryButtonClasses}
            >
              Apply
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function OptionGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: Icd10Option[];
  selected: string[];
  onToggle: (code: string) => void;
}) {
  if (options.length === 0) {
    return null;
  }

  return (
    <div role="group" aria-label={title}>
      <p className="mb-1 text-[11px] font-semibold uppercase text-[#999999]">
        {title}
      </p>

      <ul className="space-y-1">
        {options.map((option) => (
          <li key={option.code}>
            <label className="flex cursor-pointer items-start gap-2 rounded-md border border-[#e4ddd0] bg-white px-3 py-2 text-sm transition hover:border-[#8b6f47]">
              <input
                type="checkbox"
                checked={selected.includes(option.code)}
                onChange={() => onToggle(option.code)}
                className="mt-0.5 accent-[#8b6f47]"
              />
              <span className="w-20 shrink-0 font-bold text-[#2d2d2d]">
                {option.code}
              </span>
              <span className="text-[#555555]">{option.description}</span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
