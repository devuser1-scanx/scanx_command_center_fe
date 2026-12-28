// features/patients/schemas/superbill-schema.ts

import { z } from "zod";

import type {
  SuperbillDocumentType,
  SuperbillForm,
  SuperbillRequestBody,
} from "@/features/patients/api/patients-api";

/** Input limits, matching the backend's SuperbillForm. */
export const SUPERBILL_MAX_LENGTHS = {
  patient_name: 120,
  date_of_birth: 30,
  phone: 30,
  email: 254,
  service_location: 200,
  pcp_name: 120,
  pcp_practice: 120,
  pcp_npi: 20,
  pcp_phone: 30,
  exam_performed_by: 120,
  interpreting_physician: 120,
  interpreting_physician_npi: 20,
  cpt_codes: 60,
  modifier: 20,
  description: 120,
  icd10_codes: 60,
  diagnosis_description: 200,
  payment_method: 40,
} as const;

export const PAYMENT_METHOD_SUGGESTIONS = [
  "CREDIT CARD",
  "CASH",
  "CHECK",
  "DEBIT CARD",
] as const;

const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// Deliberately loose: the backend does the real email validation on send.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(field: keyof typeof SUPERBILL_MAX_LENGTHS) {
  const max = SUPERBILL_MAX_LENGTHS[field];

  return z.string().max(max, `Must be ${max} characters or fewer.`);
}

const money = z
  .string()
  .trim()
  .min(1, "Enter an amount.")
  .regex(MONEY_PATTERN, "Enter an amount of 0 or more, up to 2 decimals.");

export const superbillSchema = z.object({
  patient_name: text("patient_name")
    .trim()
    .min(1, "Patient name is required."),
  date_of_birth: text("date_of_birth"),
  phone: text("phone"),
  email: text("email")
    .trim()
    .refine(
      (value) => value === "" || EMAIL_PATTERN.test(value),
      "Enter a valid email address.",
    ),
  date_of_service: z
    .string()
    .regex(ISO_DATE_PATTERN, "Date of service is required."),
  service_location: text("service_location"),
  pcp_name: text("pcp_name"),
  pcp_practice: text("pcp_practice"),
  pcp_npi: text("pcp_npi"),
  pcp_phone: text("pcp_phone"),
  exam_performed_by: text("exam_performed_by"),
  interpreting_physician: text("interpreting_physician"),
  interpreting_physician_npi: text("interpreting_physician_npi"),
  cpt_codes: text("cpt_codes"),
  modifier: text("modifier"),
  description: text("description"),
  icd10_codes: text("icd10_codes"),
  diagnosis_description: text("diagnosis_description"),
  total: money,
  amount_paid: money,
  payment_method: text("payment_method"),
  // "" in the form means "no date paid"; it is sent as null.
  date_paid: z
    .string()
    .refine(
      (value) => value === "" || ISO_DATE_PATTERN.test(value),
      "Enter a valid date.",
    ),
});

export type SuperbillFormValues = z.infer<typeof superbillSchema>;

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

/** Money parsed to cents, or null when the text isn't a valid amount. */
export function parseCents(value: string): number | null {
  const trimmed = value.trim();

  if (!MONEY_PATTERN.test(trimmed)) {
    return null;
  }

  return Math.round(Number(trimmed) * 100);
}

/** max(total - amount_paid, 0), exactly as the PDF works it out. */
export function computeBalanceDue(total: string, amountPaid: string): string {
  const totalCents = parseCents(total);
  const paidCents = parseCents(amountPaid);

  if (totalCents === null || paidCents === null) {
    return "—";
  }

  return `$${(Math.max(totalCents - paidCents, 0) / 100).toFixed(2)}`;
}

export function toFormValues(form: SuperbillForm): SuperbillFormValues {
  return { ...form, date_paid: form.date_paid ?? "" };
}

/**
 * Fields the itemized receipt does not have. They are not shown in receipt
 * mode, and they are always sent blank, so nothing staff cannot see is ever
 * sent (the server ignores them on a receipt either way).
 */
export const RECEIPT_REMOVED_FIELDS = [
  "date_of_birth",
  "pcp_name",
  "pcp_practice",
  "pcp_npi",
  "pcp_phone",
  "interpreting_physician_npi",
  "cpt_codes",
  "modifier",
  "icd10_codes",
] as const satisfies readonly (keyof SuperbillFormValues)[];

export function isFieldShown(
  field: keyof SuperbillFormValues,
  documentType: SuperbillDocumentType,
): boolean {
  return (
    documentType !== "itemized_receipt" ||
    !(RECEIPT_REMOVED_FIELDS as readonly string[]).includes(field)
  );
}

/** The request body for preview and send, built from validated values. */
export function toRequestBody(
  values: SuperbillFormValues,
  documentType: SuperbillDocumentType,
): SuperbillRequestBody {
  const body: SuperbillRequestBody = {
    ...values,
    total: (parseCents(values.total)! / 100).toFixed(2),
    amount_paid: (parseCents(values.amount_paid)! / 100).toFixed(2),
    date_paid: values.date_paid || null,
    document_type: documentType,
  };

  if (documentType === "itemized_receipt") {
    for (const field of RECEIPT_REMOVED_FIELDS) {
      body[field] = "";
    }
  }

  return body;
}
