export const queryKeys = {
  patients: {
    all: ["patients"] as const,
    profile: (appointmentId: string) =>
      ["patients", "profile", appointmentId] as const,
    imageInvoice: (appointmentId: string) =>
      ["patients", "image-invoice", appointmentId] as const,
    superbillPrefill: (appointmentId: string, documentType: string) =>
      ["patients", "superbill-prefill", appointmentId, documentType] as const,
    superbillPcpSearch: (
      appointmentId: string,
      params: { name: string; npi: string; state: string; city: string },
    ) => ["patients", "superbill-pcp-search", appointmentId, params] as const,
    superbillIcd10Options: (appointmentId: string) =>
      ["patients", "superbill-icd10-options", appointmentId] as const,
  },

  dashboard: {
    all: ["dashboard"] as const,
  },
} as const;
