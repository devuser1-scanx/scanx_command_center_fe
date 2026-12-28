// features/patients/hooks/use-superbill.ts

import { useMutation, useQuery } from "@tanstack/react-query";

import {
  getSuperbillIcd10Options,
  getSuperbillPrefill,
  previewSuperbill,
  searchSuperbillPcp,
  sendSuperbill,
  type Icd10Options,
  type PcpSearchParams,
  type PcpSearchResult,
  type SendSuperbillResult,
  type SuperbillDocumentType,
  type SuperbillRequestBody,
  type SuperbillPrefill,
} from "@/features/patients/api/patients-api";
import { normalizeApiError } from "@/lib/api/api-error";
import { queryKeys } from "@/lib/query/query-keys";

/**
 * The backend's suggested superbill values. Not cached between openings
 * (gcTime 0): each opening starts from fresh appointment data rather than
 * flashing the previous suggestion first.
 */
export function useSuperbillPrefill(
  appointmentId: string,
  documentType: SuperbillDocumentType,
  enabled: boolean,
) {
  return useQuery<SuperbillPrefill, Error>({
    queryKey: queryKeys.patients.superbillPrefill(appointmentId, documentType),

    queryFn: async () => {
      try {
        return await getSuperbillPrefill(appointmentId, documentType);
      } catch (error) {
        throw normalizeApiError(
          error,
          documentType === "itemized_receipt"
            ? "Unable to load the itemized receipt details."
            : "Unable to load the superbill details.",
        );
      }
    },

    enabled: enabled && Boolean(appointmentId),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
}

/** Renders the PDF for a form. Errors are handled by the dialog. */
export function usePreviewSuperbill(appointmentId: string) {
  return useMutation<Blob, Error, SuperbillRequestBody>({
    mutationFn: async (form) => {
      try {
        return await previewSuperbill(appointmentId, form);
      } catch (error) {
        throw normalizeApiError(error, "Unable to generate the preview.");
      }
    },
  });
}

/** Emails the PDF. Errors are handled by the dialog. */
export function useSendSuperbill(appointmentId: string) {
  return useMutation<SendSuperbillResult, Error, SuperbillRequestBody>({
    mutationFn: async (form) => {
      try {
        return await sendSuperbill(appointmentId, form);
      } catch (error) {
        throw normalizeApiError(error, "Unable to send the email.");
      }
    },
  });
}

/**
 * The ICD-10 codes to choose from for this exam. Loaded once per opening of
 * the superbill dialog (when staff first ask for it), then kept until the
 * dialog closes. Not retried: the picker shows the error with a retry.
 */
export function useIcd10Options(appointmentId: string, enabled: boolean) {
  return useQuery<Icd10Options, Error>({
    queryKey: queryKeys.patients.superbillIcd10Options(appointmentId),

    queryFn: async () => {
      try {
        return await getSuperbillIcd10Options(appointmentId);
      } catch (error) {
        throw normalizeApiError(error, "Unable to load the ICD-10 codes.");
      }
    },

    enabled: enabled && Boolean(appointmentId),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/**
 * NPI Registry lookup for the PCP. Runs only for a submitted search (params
 * not null); each distinct query is cached for a few minutes, so repeating
 * a search is instant. Not retried: a 422 is the user's input, and on a 502
 * staff can retry or type the details in.
 */
export function usePcpSearch(
  appointmentId: string,
  params: PcpSearchParams | null,
) {
  return useQuery<PcpSearchResult, Error>({
    queryKey: queryKeys.patients.superbillPcpSearch(
      appointmentId,
      params ?? { name: "", npi: "", state: "", city: "" },
    ),

    queryFn: async () => {
      try {
        return await searchSuperbillPcp(appointmentId, params!);
      } catch (error) {
        throw normalizeApiError(
          error,
          "The NPI Registry search failed. Try again, or enter the PCP details manually.",
        );
      }
    },

    enabled: params !== null && Boolean(appointmentId),
    staleTime: 5 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
