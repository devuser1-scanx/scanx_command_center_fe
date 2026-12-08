// features/patients/hooks/use-superbill.ts

import { useMutation, useQuery } from "@tanstack/react-query";

import {
  getSuperbillPrefill,
  previewSuperbill,
  sendSuperbill,
  type SendSuperbillResult,
  type SuperbillForm,
  type SuperbillPrefill,
} from "@/features/patients/api/patients-api";
import { normalizeApiError } from "@/lib/api/api-error";
import { queryKeys } from "@/lib/query/query-keys";

/**
 * The backend's suggested superbill values. Not cached between openings
 * (gcTime 0): each opening starts from fresh appointment data rather than
 * flashing the previous suggestion first.
 */
export function useSuperbillPrefill(appointmentId: string, enabled: boolean) {
  return useQuery<SuperbillPrefill, Error>({
    queryKey: queryKeys.patients.superbillPrefill(appointmentId),

    queryFn: async () => {
      try {
        return await getSuperbillPrefill(appointmentId);
      } catch (error) {
        throw normalizeApiError(error, "Unable to load the superbill details.");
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
  return useMutation<Blob, Error, SuperbillForm>({
    mutationFn: async (form) => {
      try {
        return await previewSuperbill(appointmentId, form);
      } catch (error) {
        throw normalizeApiError(
          error,
          "Unable to generate the superbill preview.",
        );
      }
    },
  });
}

/** Emails the PDF. Errors are handled by the dialog. */
export function useSendSuperbill(appointmentId: string) {
  return useMutation<SendSuperbillResult, Error, SuperbillForm>({
    mutationFn: async (form) => {
      try {
        return await sendSuperbill(appointmentId, form);
      } catch (error) {
        throw normalizeApiError(error, "Unable to send the superbill.");
      }
    },
  });
}
