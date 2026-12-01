// features/messages/components/patient-results.tsx

"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";

import type { Conversation } from "@/features/messages/types/messages-types";
import {
  searchPatients,
  type PatientSummary,
} from "@/features/patients/api/patients-api";
import { patientSearchQueryKey } from "@/features/patients/hooks/use-patient-search";
import { normalizeApiError } from "@/lib/api/api-error";

/** Shortest search that also looks up patients (as the standalone inbox did). */
export const PATIENT_SEARCH_MIN = 2;

const DEBOUNCE_MS = 300;

/** The last ten digits of a number: how one patient is matched across formats. */
export function lastTenDigits(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "").slice(-10);
}

function useDebounced(value: string, delay: number): string {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}

type PatientResultsProps = {
  search: string;
  conversations: Conversation[];
  onStart: (phone: string, name: string) => void;
};

/**
 * Patients from the appointment database (GET /patients/search) who match the
 * search but have no conversation yet - one row per phone number - so staff
 * can message someone who has never texted us. Shown under the conversations.
 */
export function PatientResults({ search, conversations, onStart }: PatientResultsProps) {
  const term = search.trim();
  const debounced = useDebounced(term, DEBOUNCE_MS);
  const enabled = debounced.length >= PATIENT_SEARCH_MIN;

  const query = useQuery<PatientSummary[], Error>({
    queryKey: patientSearchQueryKey({ q: debounced }),
    enabled,
    staleTime: 30_000,

    queryFn: async () => {
      try {
        return await searchPatients({ q: debounced });
      } catch (error) {
        throw normalizeApiError(error, "Unable to search patients.");
      }
    },
  });

  const patients = useMemo(() => {
    const known = new Set(
      conversations.map((conversation) =>
        lastTenDigits(conversation.patient_phone || conversation.id),
      ),
    );
    const seen = new Set<string>();

    return (query.data ?? []).filter((patient) => {
      const key = lastTenDigits(patient.phone);

      if (key.length < 10 || known.has(key) || seen.has(key)) {
        return false;
      }

      seen.add(key);

      return true;
    });
  }, [conversations, query.data]);

  if (term.length < PATIENT_SEARCH_MIN) {
    return null;
  }

  // Still typing, or the search is running: the rows would be for an older term.
  const pending = debounced !== term || (query.isFetching && !query.data);

  return (
    <section aria-label="Patients">
      <h4 className="border-b border-[#e4ddd0] bg-[#f5f1e8] px-4 pt-3 pb-1.5 text-[10px] font-bold tracking-wider text-[#999999] uppercase">
        Patients
      </h4>

      {pending ? (
        <p className="px-4 py-3 text-xs text-[#777777]">Searching patients…</p>
      ) : query.isError ? (
        <p role="alert" className="px-4 py-3 text-xs font-semibold text-[#cc3333]">
          {query.error.message}
        </p>
      ) : patients.length === 0 ? (
        <p className="px-4 py-3 text-xs text-[#777777]">No other patients found.</p>
      ) : (
        <ul>
          {patients.map((patient) => (
            <li key={lastTenDigits(patient.phone)}>
              <button
                type="button"
                onClick={() => onStart(patient.phone ?? "", patient.patient)}
                className="flex w-full items-start gap-3 border-b border-[#e4ddd0] px-4 py-3 text-left transition-colors hover:bg-[#f5f1e8]"
              >
                <UserPlus className="mt-0.5 size-4 shrink-0 text-[#8b6f47]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-[#2d2d2d]">
                    {patient.patient} · {patient.phone}
                  </span>
                  <span className="block truncate text-xs text-[#777777]">
                    {patient.latestExam} · {patient.latestClinicName}
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold text-[#8b6f47]">
                    + Start conversation
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}