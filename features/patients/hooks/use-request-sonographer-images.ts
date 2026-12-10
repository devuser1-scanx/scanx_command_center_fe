// features/patients/hooks/use-request-sonographer-images.ts

import { useMutation } from "@tanstack/react-query";

import {
  requestSonographerImages,
  type ImageRequest,
} from "@/features/patients/api/patients-api";
import { normalizeApiError } from "@/lib/api/api-error";

export function useRequestSonographerImages(appointmentId: string) {
  return useMutation<ImageRequest, Error>({
    mutationFn: async () => {
      try {
        return await requestSonographerImages(appointmentId);
      } catch (error) {
        throw normalizeApiError(
          error,
          "Unable to notify the sonographer. Please try again.",
        );
      }
    },
  });
}
