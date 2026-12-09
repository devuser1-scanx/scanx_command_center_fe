// features/patients/pcp-registry-search.tsx

"use client";

import { useId, useState } from "react";

import type {
  PcpSearchParams,
  PcpSearchResultItem,
} from "@/features/patients/api/patients-api";
import { usePcpSearch } from "@/features/patients/hooks/use-superbill";
import { cn } from "@/lib/utils";

const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI",
  "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN",
  "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH",
  "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA",
  "WV", "WI", "WY",
] as const;

const smallInputClasses =
  "mt-1 w-full rounded-md border border-[#e4ddd0] px-2.5 py-1.5 text-sm text-[#2d2d2d] outline-none focus:border-[#8b6f47]";

const smallLabelClasses = "text-[11px] font-semibold uppercase text-[#999999]";

type PcpRegistrySearchProps = {
  appointmentId: string;
  /** The current pcp_name value: what a name search looks up. */
  pcpName: string;
  /** Fills the form from the chosen result. */
  onPick: (result: PcpSearchResultItem) => void;
  /** The PCP name input, laid out beside the search button. */
  children: React.ReactNode;
};

/**
 * "Search NPI Registry" for the superbill's primary care provider. Results
 * are always listed for staff to choose from, even a single match; nothing
 * is filled until a row is picked. The search is optional: the PCP fields
 * can always be typed in by hand.
 */
export function PcpRegistrySearch({
  appointmentId,
  pcpName,
  onPick,
  children,
}: PcpRegistrySearchProps) {
  const npiInputId = useId();
  const stateInputId = useId();
  const cityInputId = useId();

  const [npi, setNpi] = useState("");
  const [state, setState] = useState("TX");
  const [city, setCity] = useState("");
  // The search being shown; null keeps the results panel closed.
  const [submitted, setSubmitted] = useState<PcpSearchParams | null>(null);

  const searchQuery = usePcpSearch(appointmentId, submitted);

  const name = pcpName.trim().slice(0, 120);
  const npiValue = npi.trim();
  const canSearch = name !== "" || npiValue !== "";
  const isSearching = submitted !== null && searchQuery.isFetching;

  function runSearch() {
    if (!canSearch) {
      return;
    }

    setSubmitted({
      name: npiValue ? "" : name,
      npi: npiValue,
      state,
      city: city.trim(),
    });
  }

  /** Enter in a search input searches instead of submitting the form. */
  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      runSearch();
    }
  }

  function handlePick(result: PcpSearchResultItem) {
    onPick(result);
    setSubmitted(null);
  }

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">{children}</div>

        <button
          type="button"
          onClick={runSearch}
          disabled={!canSearch || isSearching}
          title={
            canSearch
              ? undefined
              : "Enter the PCP name, or an NPI under Search options"
          }
          className="shrink-0 rounded-md border border-[#8b6f47] px-3 py-2 text-sm font-semibold text-[#8b6f47] transition hover:bg-[#f5f1e8] disabled:pointer-events-none disabled:opacity-50"
        >
          {isSearching ? "Searching…" : "Search NPI Registry"}
        </button>
      </div>

      <details className="group text-sm">
        <summary className="cursor-pointer select-none text-xs font-semibold text-[#8b6f47]">
          Search options (NPI, state, city)
        </summary>

        <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem_1fr]">
          <div>
            <label htmlFor={npiInputId} className={smallLabelClasses}>
              Search by NPI
            </label>
            <input
              id={npiInputId}
              value={npi}
              onChange={(event) => setNpi(event.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={20}
              inputMode="numeric"
              placeholder="10-digit NPI (name is ignored)"
              autoComplete="off"
              className={smallInputClasses}
            />
          </div>

          <div>
            <label htmlFor={stateInputId} className={smallLabelClasses}>
              State
            </label>
            <select
              id={stateInputId}
              value={state}
              onChange={(event) => setState(event.target.value)}
              className={cn(smallInputClasses, "bg-white")}
            >
              <option value="">All states</option>
              {US_STATES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={cityInputId} className={smallLabelClasses}>
              City
            </label>
            <input
              id={cityInputId}
              value={city}
              onChange={(event) => setCity(event.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={60}
              placeholder="Optional"
              autoComplete="off"
              className={smallInputClasses}
            />
          </div>
        </div>
      </details>

      {submitted !== null && (
        <div className="rounded-md border border-[#e4ddd0] bg-[#fbfaf7] p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs text-[#777777]">
              {searchQuery.data
                ? `NPI Registry: ${searchQuery.data.searched}`
                : "NPI Registry"}
            </p>

            <button
              type="button"
              onClick={() => setSubmitted(null)}
              className="shrink-0 text-xs font-semibold text-[#8b6f47] hover:underline"
            >
              Enter manually
            </button>
          </div>

          {searchQuery.isPending && (
            <p className="py-3 text-sm text-[#777777]">
              Searching the NPI Registry…
            </p>
          )}

          {searchQuery.isError && (
            <p role="alert" className="py-2 text-sm font-semibold text-[#cc3333]">
              {searchQuery.error.message}
            </p>
          )}

          {searchQuery.data && (
            <div className="mt-2 space-y-2">
              {searchQuery.data.message && (
                <p className="rounded-md bg-[#fff8e6] px-3 py-2 text-xs text-[#7a4b00]">
                  {searchQuery.data.message}
                </p>
              )}

              {searchQuery.data.results.length === 0 ? (
                <p className="text-sm text-[#777777]">
                  You can enter the PCP details manually.
                </p>
              ) : (
                <ul className="max-h-72 space-y-1.5 overflow-y-auto">
                  {searchQuery.data.results.map((result) => (
                    <li key={result.npi}>
                      <PcpResultRow result={result} onPick={handlePick} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PcpResultRow({
  result,
  onPick,
}: {
  result: PcpSearchResultItem;
  onPick: (result: PcpSearchResultItem) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(result)}
      className="block w-full rounded-md border border-[#e4ddd0] bg-white px-3 py-2 text-left transition hover:border-[#8b6f47] hover:bg-[#fffdf8]"
    >
      <span className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold text-[#2d2d2d]">
          {result.displayName}
        </span>

        {result.kind === "organization" && (
          <span className="rounded-full bg-[#eaf1ff] px-2 py-0.5 text-[10px] font-bold uppercase text-[#2563eb]">
            Practice
          </span>
        )}

        <span className="ml-auto text-xs text-[#777777]">
          NPI {result.npi}
        </span>
      </span>

      {result.specialty && (
        <span className="mt-0.5 block text-xs text-[#555555]">
          {result.specialty}
        </span>
      )}

      <span className="mt-0.5 block text-xs text-[#777777]">
        {[result.address, result.phone].filter(Boolean).join(" · ") ||
          "No address or phone on file"}
      </span>
    </button>
  );
}
