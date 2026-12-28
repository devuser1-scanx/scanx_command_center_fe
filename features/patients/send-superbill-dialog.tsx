// features/patients/send-superbill-dialog.tsx

"use client";

import { useEffect, useId, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useForm,
  useWatch,
  type FieldErrors,
  type UseFormRegisterReturn,
} from "react-hook-form";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type {
  PcpSearchResultItem,
  SuperbillDocumentType,
  SuperbillPrefill,
  SuperbillRequestBody,
} from "@/features/patients/api/patients-api";
import { Icd10CodePicker } from "@/features/patients/icd10-code-picker";
import { PcpRegistrySearch } from "@/features/patients/pcp-registry-search";
import {
  usePreviewSuperbill,
  useSendSuperbill,
  useSuperbillPrefill,
} from "@/features/patients/hooks/use-superbill";
import {
  computeBalanceDue,
  isFieldShown,
  isValidEmail,
  PAYMENT_METHOD_SUGGESTIONS,
  SUPERBILL_MAX_LENGTHS,
  superbillSchema,
  toFormValues,
  toRequestBody,
  type SuperbillFormValues,
} from "@/features/patients/schemas/superbill-schema";
import { ApiError, type ApiErrorResponse } from "@/lib/api/api-error";
import { cn } from "@/lib/utils";

type SendSuperbillDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  /** Superbill, or the itemized receipt (the same form with fewer fields). */
  documentType: SuperbillDocumentType;
};

const DOCUMENT_LABELS: Record<
  SuperbillDocumentType,
  { title: string; noun: string; loading: string }
> = {
  superbill: {
    title: "Send Superbill",
    noun: "superbill",
    loading: "Loading superbill details…",
  },
  itemized_receipt: {
    title: "Send Itemized Receipt",
    noun: "itemized receipt",
    loading: "Loading itemized receipt details…",
  },
};

const inputClasses =
  "mt-1 w-full rounded-md border px-3 py-2 text-sm text-[#2d2d2d] outline-none focus:border-[#8b6f47] read-only:bg-[#f5f5f5]";

const secondaryButtonClasses =
  "rounded-md border border-[#e4ddd0] px-4 py-2 text-sm font-semibold text-[#2d2d2d] transition hover:bg-[#f5f1e8] disabled:pointer-events-none disabled:opacity-50";

const primaryButtonClasses =
  "rounded-md bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1d4ed8] disabled:pointer-events-none disabled:opacity-50";

const FIELD_NAMES = Object.keys(
  superbillSchema.shape,
) as (keyof SuperbillFormValues)[];

export function SendSuperbillDialog({
  open,
  onOpenChange,
  appointmentId,
  documentType,
}: SendSuperbillDialogProps) {
  const labels = DOCUMENT_LABELS[documentType];
  const prefillQuery = useSuperbillPrefill(appointmentId, documentType, open);
  const previewMutation = usePreviewSuperbill(appointmentId);
  const sendMutation = useSendSuperbill(appointmentId);

  // Closing mid-send would hide the outcome of an email that may still go
  // out; keep the dialog open until the request settles.
  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && sendMutation.isPending) {
      return;
    }

    if (!nextOpen) {
      previewMutation.reset();
      sendMutation.reset();
    }

    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>
            Review the details, generate a preview, then email the{" "}
            {labels.noun} PDF to the patient.
          </DialogDescription>
        </DialogHeader>

        {prefillQuery.isPending && (
          <p className="py-10 text-center text-sm text-[#777777]">
            {labels.loading}
          </p>
        )}

        {prefillQuery.isError && (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm font-semibold text-[#cc3333]">
              {prefillQuery.error.message}
            </p>

            <button
              type="button"
              onClick={() => prefillQuery.refetch()}
              className={secondaryButtonClasses}
            >
              Try again
            </button>
          </div>
        )}

        {open && prefillQuery.data && (
          <SuperbillEditor
            key={`${documentType}-${prefillQuery.dataUpdatedAt}`}
            documentType={documentType}
            prefill={prefillQuery.data}
            previewMutation={previewMutation}
            sendMutation={sendMutation}
            onClose={() => handleOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

type PreviewState = {
  url: string;
  /** The exact body that produced this PDF; Send posts it unchanged. */
  body: SuperbillRequestBody;
};

function SuperbillEditor({
  documentType,
  prefill,
  previewMutation,
  sendMutation,
  onClose,
}: {
  documentType: SuperbillDocumentType;
  prefill: SuperbillPrefill;
  previewMutation: ReturnType<typeof usePreviewSuperbill>;
  sendMutation: ReturnType<typeof useSendSuperbill>;
  onClose: () => void;
}) {
  const isReceipt = documentType === "itemized_receipt";
  const sonographerListId = useId();
  const physicianListId = useId();
  const paymentMethodListId = useId();

  const [preview, setPreview] = useState<PreviewState | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors },
  } = useForm<SuperbillFormValues>({
    resolver: zodResolver(superbillSchema),
    defaultValues: toFormValues(prefill.form),
    mode: "onTouched",
  });

  const [total, amountPaid, pcpName, icd10Codes, diagnosis] = useWatch({
    control,
    name: [
      "total",
      "amount_paid",
      "pcp_name",
      "icd10_codes",
      "diagnosis_description",
    ],
  });

  // The PCP name may come from the patient's intake form (often the
  // referring doctor, not the PCP). Flag it until staff change it.
  const prefilledPcpName = prefill.form.pcp_name.trim();
  const showPcpIntakeHint =
    prefilledPcpName !== "" && pcpName.trim() === prefilledPcpName;

  // Revoke each preview's object URL once it is replaced or the editor
  // unmounts (the dialog closed).
  const previewUrl = preview?.url ?? null;

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  /**
   * Show a backend error. 422 field errors are put on their fields (and the
   * form is shown again so they are visible); everything else is a toast
   * with the backend's detail message.
   */
  function handleApiError(error: Error) {
    toast.error(error.message);

    if (!(error instanceof ApiError) || error.status !== 422) {
      return;
    }

    const detail = (error.details as ApiErrorResponse | undefined)?.detail;

    if (!Array.isArray(detail)) {
      return;
    }

    let mapped = false;

    for (const item of detail) {
      const field = item.loc?.at(-1);

      if (
        typeof field === "string" &&
        FIELD_NAMES.includes(field as keyof SuperbillFormValues) &&
        isFieldShown(field as keyof SuperbillFormValues, documentType)
      ) {
        setError(field as keyof SuperbillFormValues, {
          type: "server",
          message: item.msg ?? "Invalid value.",
        });
        mapped = true;
      }
    }

    if (mapped) {
      setPreview(null);
    }
  }

  const handleGeneratePreview = handleSubmit((values) => {
    const body = toRequestBody(values, documentType);

    previewMutation.mutate(body, {
      onSuccess: (blob) => {
        setPreview({ url: URL.createObjectURL(blob), body });
      },
      onError: handleApiError,
    });
  });

  function handleSend() {
    if (!preview || sendMutation.isPending) {
      return;
    }

    sendMutation.mutate(preview.body, {
      onSuccess: (result) => {
        toast.success(
          result.documentType === "itemized_receipt"
            ? `Itemized receipt ${result.invoiceNumber} sent to ${result.toAddress}`
            : `Superbill ${result.invoiceNumber} sent to ${result.toAddress}`,
        );
        onClose();
      },
      onError: handleApiError,
    });
  }

  const previewEmail = preview?.body.email ?? "";
  const canSend = preview !== null && isValidEmail(previewEmail);

  /** A picked NPI Registry result overwrites name, NPI and (if known) phone. */
  function handlePickPcp(result: PcpSearchResultItem) {
    const options = { shouldDirty: true, shouldValidate: true };

    setValue(
      "pcp_name",
      result.displayName.slice(0, SUPERBILL_MAX_LENGTHS.pcp_name),
      options,
    );
    setValue(
      "pcp_npi",
      result.npi.slice(0, SUPERBILL_MAX_LENGTHS.pcp_npi),
      options,
    );

    if (result.phone) {
      setValue(
        "pcp_phone",
        result.phone.slice(0, SUPERBILL_MAX_LENGTHS.pcp_phone),
        options,
      );
    }
  }

  /**
   * The ICD-10 picker writes the codes and their descriptions together; a
   * receipt has no code field, so there only the diagnosis is written.
   */
  function handleApplyIcd10(codes: string, description: string) {
    const options = { shouldDirty: true, shouldValidate: true };

    if (!isReceipt) {
      setValue("icd10_codes", codes, options);
    }

    setValue("diagnosis_description", description, options);
  }

  const interpretingPhysicianField = register("interpreting_physician", {
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      // A receipt has no physician NPI field to fill.
      if (isReceipt) {
        return;
      }

      const match = prefill.interpretingPhysicians.find(
        (physician) => physician.displayName === event.target.value,
      );

      if (match) {
        setValue("interpreting_physician_npi", match.npi ?? "", {
          shouldDirty: true,
          shouldValidate: true,
        });
      }
    },
  });

  const diagnosisField = (
    <TextField
      label="Diagnosis description"
      rows={3}
      field={register("diagnosis_description")}
      maxLength={SUPERBILL_MAX_LENGTHS.diagnosis_description}
      errors={errors}
      name="diagnosis_description"
    />
  );

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-md bg-[#fbfaf7] px-3 py-2 text-sm">
        <span>
          <span className="text-xs font-semibold uppercase text-[#999999]">
            Invoice number{" "}
          </span>
          <span className="font-semibold text-[#2d2d2d]">
            {prefill.invoiceNumber}
          </span>
        </span>

        {prefill.paymentMode && (
          <span className="text-xs text-[#777777]">
            Payment mode on record: {prefill.paymentMode}
          </span>
        )}
      </div>

      {prefill.warnings.length > 0 && (
        <div
          role="status"
          className="rounded-md border border-[#f5c97a] bg-[#fff8e6] px-4 py-3 text-sm text-[#7a4b00]"
        >
          <p className="font-semibold">Please review before sending:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {prefill.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Hidden rather than unmounted while previewing, so every value is
          kept exactly as typed when staff go back to edit. */}
      <form
        className={cn("space-y-5", preview && "hidden")}
        onSubmit={handleGeneratePreview}
        noValidate
      >
        <FieldGroup title="Patient">
          <TextField
            label="Patient name"
            required
            field={register("patient_name")}
            maxLength={SUPERBILL_MAX_LENGTHS.patient_name}
            errors={errors}
            name="patient_name"
          />
          {!isReceipt && (
            <TextField
              label="Date of birth"
              placeholder="MM/DD/YYYY"
              field={register("date_of_birth")}
              maxLength={SUPERBILL_MAX_LENGTHS.date_of_birth}
              errors={errors}
              name="date_of_birth"
            />
          )}
          <TextField
            label="Phone"
            type="tel"
            field={register("phone")}
            maxLength={SUPERBILL_MAX_LENGTHS.phone}
            errors={errors}
            name="phone"
          />
          <TextField
            label="Email (recipient)"
            type="email"
            field={register("email")}
            maxLength={SUPERBILL_MAX_LENGTHS.email}
            errors={errors}
            name="email"
          />
          <TextField
            label="Date of service"
            type="date"
            required
            field={register("date_of_service")}
            errors={errors}
            name="date_of_service"
          />
        </FieldGroup>

        <FieldGroup title="Service location" columns={1}>
          <TextField
            label="Service location"
            field={register("service_location")}
            maxLength={SUPERBILL_MAX_LENGTHS.service_location}
            errors={errors}
            name="service_location"
          />
        </FieldGroup>

        {!isReceipt && (
        <FieldGroup title="Primary care provider">
          <PcpRegistrySearch
            appointmentId={prefill.appointmentId}
            pcpName={pcpName}
            onPick={handlePickPcp}
          >
            <TextField
              label="Name"
              hint={
                showPcpIntakeHint
                  ? "From intake form, please verify"
                  : undefined
              }
              field={register("pcp_name")}
              maxLength={SUPERBILL_MAX_LENGTHS.pcp_name}
              errors={errors}
              name="pcp_name"
            />
          </PcpRegistrySearch>
          <TextField
            label="Practice"
            field={register("pcp_practice")}
            maxLength={SUPERBILL_MAX_LENGTHS.pcp_practice}
            errors={errors}
            name="pcp_practice"
          />
          <TextField
            label="NPI"
            field={register("pcp_npi")}
            maxLength={SUPERBILL_MAX_LENGTHS.pcp_npi}
            errors={errors}
            name="pcp_npi"
          />
          <TextField
            label="Phone"
            type="tel"
            field={register("pcp_phone")}
            maxLength={SUPERBILL_MAX_LENGTHS.pcp_phone}
            errors={errors}
            name="pcp_phone"
          />
        </FieldGroup>
        )}

        <FieldGroup title="Care team">
          <TextField
            label="Exam performed by"
            placeholder="Pick a sonographer or type a name"
            list={sonographerListId}
            field={register("exam_performed_by")}
            maxLength={SUPERBILL_MAX_LENGTHS.exam_performed_by}
            errors={errors}
            name="exam_performed_by"
          />
          <TextField
            label="Interpreting physician"
            placeholder="Pick a physician or type a name"
            list={physicianListId}
            field={interpretingPhysicianField}
            maxLength={SUPERBILL_MAX_LENGTHS.interpreting_physician}
            errors={errors}
            name="interpreting_physician"
          />
          {!isReceipt && (
            <TextField
              label="Physician NPI"
              field={register("interpreting_physician_npi")}
              maxLength={SUPERBILL_MAX_LENGTHS.interpreting_physician_npi}
              errors={errors}
              name="interpreting_physician_npi"
            />
          )}

          <datalist id={sonographerListId}>
            {prefill.sonographers.map((person) => (
              <option key={person.id} value={person.displayName} />
            ))}
          </datalist>

          <datalist id={physicianListId}>
            {prefill.interpretingPhysicians.map((person) => (
              <option key={person.id} value={person.displayName} />
            ))}
          </datalist>
        </FieldGroup>

        <FieldGroup title="Service">
          {!isReceipt && (
            <>
              <TextField
                label="CPT codes"
                placeholder="e.g. 76856, 76830"
                field={register("cpt_codes")}
                maxLength={SUPERBILL_MAX_LENGTHS.cpt_codes}
                errors={errors}
                name="cpt_codes"
              />
              <TextField
                label="Modifier"
                field={register("modifier")}
                maxLength={SUPERBILL_MAX_LENGTHS.modifier}
                errors={errors}
                name="modifier"
              />
            </>
          )}
          <div className="sm:col-span-2">
            <TextField
              label="Description"
              field={register("description")}
              maxLength={SUPERBILL_MAX_LENGTHS.description}
              errors={errors}
              name="description"
            />
          </div>
          {isReceipt ? (
            // No code field on a receipt: the picker sits by the diagnosis
            // and fills only that.
            <Icd10CodePicker
              appointmentId={prefill.appointmentId}
              codes=""
              diagnosis={diagnosis}
              prefilledDiagnosis={prefill.form.diagnosis_description}
              onApply={handleApplyIcd10}
              diagnosisOnly
            >
              {diagnosisField}
            </Icd10CodePicker>
          ) : (
            <>
              <Icd10CodePicker
                appointmentId={prefill.appointmentId}
                codes={icd10Codes}
                diagnosis={diagnosis}
                prefilledDiagnosis={prefill.form.diagnosis_description}
                onApply={handleApplyIcd10}
              >
                <TextField
                  label="ICD-10 codes"
                  placeholder="e.g. R10.2"
                  field={register("icd10_codes")}
                  maxLength={SUPERBILL_MAX_LENGTHS.icd10_codes}
                  errors={errors}
                  name="icd10_codes"
                />
              </Icd10CodePicker>
              <div className="sm:col-span-2">{diagnosisField}</div>
            </>
          )}
        </FieldGroup>

        <FieldGroup title="Payment">
          <TextField
            label="Total ($)"
            inputMode="decimal"
            placeholder="0.00"
            field={register("total")}
            errors={errors}
            name="total"
          />
          <TextField
            label="Amount paid ($)"
            inputMode="decimal"
            placeholder="0.00"
            field={register("amount_paid")}
            errors={errors}
            name="amount_paid"
          />
          <TextField
            label="Payment method"
            placeholder="e.g. CREDIT CARD"
            list={paymentMethodListId}
            field={register("payment_method")}
            maxLength={SUPERBILL_MAX_LENGTHS.payment_method}
            errors={errors}
            name="payment_method"
          />
          <TextField
            label="Date paid"
            type="date"
            field={register("date_paid")}
            errors={errors}
            name="date_paid"
          />

          <div>
            <span className="text-xs font-semibold uppercase text-[#999999]">
              Balance due
            </span>
            <p className="mt-1 rounded-md border border-[#e4ddd0] bg-[#f5f5f5] px-3 py-2 text-sm font-semibold text-[#2d2d2d]">
              {computeBalanceDue(total, amountPaid)}
            </p>
          </div>

          <datalist id={paymentMethodListId}>
            {PAYMENT_METHOD_SUGGESTIONS.map((method) => (
              <option key={method} value={method} />
            ))}
          </datalist>
        </FieldGroup>

        <DialogFooter>
          <button
            type="button"
            onClick={onClose}
            disabled={previewMutation.isPending}
            className={secondaryButtonClasses}
          >
            Close
          </button>

          <button
            type="submit"
            disabled={previewMutation.isPending}
            className={primaryButtonClasses}
          >
            {previewMutation.isPending
              ? "Generating preview…"
              : "Generate Preview"}
          </button>
        </DialogFooter>
      </form>

      {preview && (
        <div className="space-y-4">
          <iframe
            src={preview.url}
            title={`${isReceipt ? "Itemized receipt" : "Superbill"} ${prefill.invoiceNumber} preview`}
            className="h-[65vh] w-full rounded-lg border border-[#e4ddd0]"
          />

          <p className="text-sm text-[#777777]">
            {canSend ? (
              <>
                This PDF will be emailed to{" "}
                <span className="font-semibold text-[#2d2d2d]">
                  {previewEmail}
                </span>
                .
              </>
            ) : (
              <span className="font-semibold text-[#cc3333]">
                Add a valid patient email before sending: choose Cancel to
                edit the form.
              </span>
            )}
          </p>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setPreview(null)}
              disabled={sendMutation.isPending}
              className={secondaryButtonClasses}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={handleSend}
              disabled={!canSend || sendMutation.isPending}
              className={primaryButtonClasses}
            >
              {sendMutation.isPending ? "Sending…" : "Send"}
            </button>
          </DialogFooter>
        </div>
      )}
    </>
  );
}

function FieldGroup({
  title,
  columns = 2,
  children,
}: {
  title: string;
  columns?: 1 | 2;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold text-[#2d2d2d]">{title}</legend>

      <div
        className={cn(
          "grid grid-cols-1 gap-4",
          columns === 2 && "sm:grid-cols-2",
        )}
      >
        {children}
      </div>
    </fieldset>
  );
}

function TextField({
  label,
  name,
  field,
  errors,
  required = false,
  hint,
  rows,
  type = "text",
  ...inputProps
}: {
  label: string;
  name: keyof SuperbillFormValues;
  field: UseFormRegisterReturn;
  errors: FieldErrors<SuperbillFormValues>;
  required?: boolean;
  /** A short note shown beside the label. */
  hint?: string;
  /** Renders a textarea with this many rows instead of an input. */
  rows?: number;
} & Pick<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "placeholder" | "maxLength" | "list" | "inputMode"
>) {
  const id = useId();
  const error = errors[name]?.message;

  return (
    <div>
      <label
        htmlFor={id}
        className="text-xs font-semibold uppercase text-[#999999]"
      >
        {label}
        {required && <span className="text-[#cc3333]"> *</span>}
        {hint && (
          <span className="ml-2 rounded-full bg-[#fff8e6] px-2 py-0.5 text-[10px] font-semibold normal-case text-[#7a4b00]">
            {hint}
          </span>
        )}
      </label>

      {rows ? (
        <textarea
          id={id}
          rows={rows}
          aria-invalid={Boolean(error)}
          className={cn(
            inputClasses,
            "resize-y",
            error ? "border-[#cc3333]" : "border-[#e4ddd0]",
          )}
          placeholder={inputProps.placeholder}
          maxLength={inputProps.maxLength}
          {...field}
        />
      ) : (
        <input
          id={id}
          type={type}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          className={cn(
            inputClasses,
            error ? "border-[#cc3333]" : "border-[#e4ddd0]",
          )}
          {...inputProps}
          {...field}
        />
      )}

      {error && <p className="mt-1 text-xs text-[#cc3333]">{error}</p>}
    </div>
  );
}
