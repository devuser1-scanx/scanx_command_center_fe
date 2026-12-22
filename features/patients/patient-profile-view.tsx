// features/patients/patient-profile-view.tsx

"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { patientConversationId } from "@/features/messages/components/messages-format";
import {
  ActionButton,
  ActionMenuButton,
} from "@/features/patients/patient-action-buttons";
import { useImageInvoice } from "@/features/patients/hooks/use-image-invoice";
import { useManualCheckIn } from "@/features/patients/hooks/use-manual-check-in";
import { usePatientProfile } from "@/features/patients/hooks/use-patient-profile";
import { useRequestSonographerImages } from "@/features/patients/hooks/use-request-sonographer-images";
import { useSendImageInvoice } from "@/features/patients/hooks/use-send-image-invoice";
import { SendFaxDialog } from "@/features/patients/send-fax-dialog";
import {
  SendMailDialog,
  type MailPurpose,
} from "@/features/patients/send-mail-dialog";
import {
  SendSmsDialog,
  type SmsPurpose,
} from "@/features/patients/send-sms-dialog";
import { SendSuperbillDialog } from "@/features/patients/send-superbill-dialog";
import { getStatusClasses } from "@/features/dashboard/admin/timeline-utils";
import {
  isDialable,
  useDialer,
} from "@/features/calls/providers/dialer-provider";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/constants/permissions";
import { CALLS_ROUTES, WORKSPACE_ROUTES } from "@/lib/constants/routes";
import { cn } from "@/lib/utils";

type PatientProfileViewProps = {
  appointmentId: string;
};

function formatCurrency(value: number | null): string {
  if (value === null) {
    return "—";
  }

  return `$${value.toFixed(2)}`;
}

function formatDateTime(value: string | null): string {
  if (!value) {
    return "—";
  }

  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm">
      <h3 className="text-base font-bold text-[#2d2d2d]">
        {title}
      </h3>

      <div className="mt-3">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase text-[#999999]">
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-[#2d2d2d]">
        {value || "—"}
      </p>
    </div>
  );
}

const VISITS_PER_PAGE = 15;

export function PatientProfileView({
  appointmentId,
}: PatientProfileViewProps) {
  const profileQuery = usePatientProfile(appointmentId);
  const manualCheckInMutation = useManualCheckIn(appointmentId);
  const { hasPermission } = usePermission();
  const dialer = useDialer();
  const router = useRouter();

  const canSendImageInvoice = hasPermission(
    PERMISSIONS.PATIENTS_IMAGE_INVOICE,
  );
  const imageInvoiceQuery = useImageInvoice(
    appointmentId,
    canSendImageInvoice,
  );
  const sendImageInvoiceMutation = useSendImageInvoice(appointmentId);

  const canRequestImages = hasPermission(
    PERMISSIONS.PATIENTS_IMAGE_REQUEST,
  );
  const requestImagesMutation =
    useRequestSonographerImages(appointmentId);
  const [isImageRequestDialogOpen, setIsImageRequestDialogOpen] =
    useState(false);

  const [isImageInvoiceDialogOpen, setIsImageInvoiceDialogOpen] =
    useState(false);
  const [isFaxDialogOpen, setIsFaxDialogOpen] = useState(false);
  const [isMailDialogOpen, setIsMailDialogOpen] = useState(false);
  const [mailPurpose, setMailPurpose] = useState<MailPurpose>("report");
  const [smsPurpose, setSmsPurpose] = useState<SmsPurpose | null>(null);
  const [isSuperbillDialogOpen, setIsSuperbillDialogOpen] = useState(false);
  const [isManualCheckInDialogOpen, setIsManualCheckInDialogOpen] =
    useState(false);
  const [visitsPage, setVisitsPage] = useState(1);

  const canSendMessages = hasPermission(PERMISSIONS.MESSAGES_SEND);

  const canManualCheckIn = hasPermission(
    PERMISSIONS.APPOINTMENTS_UPDATE,
  );

  const [manualCheckInCooldown, setManualCheckInCooldown] =
  useState(false);

    
  /**
   * Reset to page 1 whenever a different patient is loaded.
   *
   * Adjusted during render (rather than in a useEffect) per React's
   * guidance for resetting state when a prop changes - see
   * https://react.dev/learn/you-might-not-need-an-effect
   */
  const [lastAppointmentId, setLastAppointmentId] = useState(appointmentId);

  if (appointmentId !== lastAppointmentId) {
    setLastAppointmentId(appointmentId);
    setVisitsPage(1);
  }

  if (profileQuery.isLoading) {
    return (
      <section className="rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm">
        <p className="text-sm text-[#777777]">
          Loading patient profile…
        </p>
      </section>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <section className="rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm">
        <p className="text-sm font-semibold text-[#cc3333]">
          {profileQuery.error?.message ??
            "Unable to load this patient's profile."}
        </p>

        <Link
          href="/patients"
          className="mt-3 inline-block text-sm font-semibold text-[#8b6f47] hover:underline"
        >
          Back to Patients
        </Link>
      </section>
    );
  }

  const profile = profileQuery.data;
  const selectedVisit = profile.visits.find(
    (visit) =>
      visit.appointmentId === profile.selectedAppointmentId,
  );

  async function handleManualCheckIn() {
    try {
      const result = await manualCheckInMutation.mutateAsync();

      setIsManualCheckInDialogOpen(false);

      if (result.alreadyCheckedIn) {
        toast.info("Patient is already checked in.");
        return;
      }

      const integrationStatuses = Object.values(
        result.integrations,
      );
      const hasIntegrationFailure = integrationStatuses.some(
        (integrationStatus) =>
          integrationStatus.startsWith("failed"),
      );

      if (hasIntegrationFailure) {
        toast.warning(
          "Patient checked in successfully, but one or more follow-up integrations did not complete.",
        );
        return;
      }

      toast.success("Patient checked in successfully.");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to check in this patient.",
      );
    }
  }

  // Invoices are only ever sent to the appointment's own email address, shown
  // read-only in the confirmation - there is nothing to type or mistype.
  const imageInvoice = imageInvoiceQuery.data ?? null;
  const imageInvoiceActive =
    imageInvoice?.status === "sent" ||
    imageInvoice?.status === "paid" ||
    imageInvoice?.status === "pending";

  function handleImageInvoiceClick() {
    // The button is never disabled; an invoice that is already out is
    // explained here instead of opening the dialog (the backend would refuse
    // the send with a 409 anyway).
    if (imageInvoice?.status === "paid") {
      toast.info("The image invoice for this appointment has already been paid.");
      return;
    }

    if (imageInvoiceActive) {
      toast.info(
        "An image invoice has already been sent for this appointment and is awaiting payment.",
      );
      return;
    }

    if (!profile.email?.trim()) {
      toast.error(
        "This appointment has no email address. Add the patient's email to the appointment before sending an invoice.",
      );
      return;
    }

    setIsImageInvoiceDialogOpen(true);
  }

  async function handleSendImageInvoice() {
    try {
      const invoice = await sendImageInvoiceMutation.mutateAsync();

      setIsImageInvoiceDialogOpen(false);
      toast.success(`Image invoice sent to ${invoice.customerEmail}.`);
    } catch (error) {
      setIsImageInvoiceDialogOpen(false);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to send the image invoice.",
      );
    }
  }

  async function handleRequestImages() {
    try {
      const result = await requestImagesMutation.mutateAsync();

      setIsImageRequestDialogOpen(false);

      if (result.status === "already_open") {
        toast.info(
          `There's already an open request for this patient (posted ${formatDateTime(result.cardPostedAt)}).`,
        );
        return;
      }

      toast.success("Request sent to the sonographer in Google Chat.");
    } catch (error) {
      setIsImageRequestDialogOpen(false);
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to notify the sonographer.",
      );
    }
  }

  const patientPhone = profile.phone ?? "";
  const canCallPatient = dialer.canDial && isDialable(patientPhone);
  const canTextPatient =
    canSendMessages && patientConversationId(profile.phone) !== null;

  function handleCallPatient() {
    if (dialer.active) {
      toast.error("You are already on a call. Hang up before calling another number.");
      return;
    }

    // The call is placed right away from the dialer page, and ends back here.
    void dialer.startCall(patientPhone, appointmentId, {
      returnTo: `${WORKSPACE_ROUTES.patients}/${appointmentId}`,
    });
    router.push(CALLS_ROUTES.dialer);
  }

  function handleTextPatient() {
    // The Messages page opens this patient's chat, or a new one if they have none.
    router.push(`/messages?patient=${encodeURIComponent(appointmentId)}`);
  }

  const totalVisitPages = Math.max(
    1,
    Math.ceil(profile.visits.length / VISITS_PER_PAGE),
  );
  const currentVisitsPage = Math.min(visitsPage, totalVisitPages);
  const visibleVisits = profile.visits.slice(
    (currentVisitsPage - 1) * VISITS_PER_PAGE,
    currentVisitsPage * VISITS_PER_PAGE,
  );

  return (
    <div className="space-y-5">
      <Link
        href="/patients"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#8b6f47] hover:underline"
      >
        ← Back to Patients
      </Link>

      <section className="rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <h2 className="text-2xl font-bold text-[#2d2d2d]">
              {profile.patient}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMailPurpose("report");
                setIsMailDialogOpen(true);
              }}
              className="rounded-md bg-[#2563eb] px-20 py-4 text-xl font-semibold text-white transition hover:bg-[#1d4ed8]"
            >
              Mail
            </button>

            <button
              type="button"
              onClick={() => setIsFaxDialogOpen(true)}
              className="rounded-md bg-[#8b6f47] px-20 py-4 text-xl font-semibold text-white transition hover:bg-[#6f5636]"
            >
              Fax
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-[#e4ddd0] pt-4">
          {canManualCheckIn && (
            <ActionButton
              label={
                manualCheckInMutation.isPending
                  ? "Checking In…"
                  : "Manual Check-in"
              }
              className="bg-[#04863B] hover:bg-[#037333]"
              disabled={manualCheckInMutation.isPending}
              onClick={() =>
                setIsManualCheckInDialogOpen(true)
              }
            />
          )}

          {dialer.canDial && (
            <ActionButton
              label="Call Patient"
              className="bg-[#334155] hover:bg-[#1e293b]"
              disabled={!canCallPatient}
              onClick={handleCallPatient}
            />
          )}

          {canSendMessages && (
            <ActionButton
              label="Send Text Message"
              className="bg-[#0e7490] hover:bg-[#155e75]"
              disabled={!canTextPatient}
              onClick={handleTextPatient}
            />
          )}

          <ActionButton
            label="Waiting"
            className="bg-[#b45309] hover:bg-[#92400e]"
            onClick={() => setSmsPurpose("waiting")}
          />

          <ActionMenuButton
            label="Reschedule Link"
            className="bg-[#7c3aed] hover:bg-[#6d28d9]"
            options={["Mail", "Text"]}
            onSelect={(option) => {
              if (option === "Text") {
                setSmsPurpose("reschedule");
              } else if (option === "Mail") {
                setMailPurpose("reschedule");
                setIsMailDialogOpen(true);
              }
            }}
          />

          <ActionButton
            label="Ask For Review"
            className="bg-[#16a34a] hover:bg-[#15803d]"
            onClick={() => setSmsPurpose("ask_for_review")}
          />

          <ActionButton
            label="Payment Link"
            className="bg-[#ca8a04] hover:bg-[#a16207]"
            onClick={() => setSmsPurpose("payment_link")}
          />

          {canSendImageInvoice && (
            <ActionButton
              label="Send Image Invoice ($45)"
              className="bg-[#0d9488] hover:bg-[#0f766e]"
              onClick={handleImageInvoiceClick}
            />
          )}

          {canRequestImages && (
            <ActionButton
              label={
                requestImagesMutation.isPending
                  ? "Notifying…"
                  : "Notify sonographer to send images"
              }
              className="bg-[#0369a1] hover:bg-[#075985]"
              disabled={requestImagesMutation.isPending}
              onClick={() => setIsImageRequestDialogOpen(true)}
            />
          )}

          <ActionButton
            label="Send Superbill"
            className="bg-[#1e40af] hover:bg-[#1e3a8a]"
            onClick={() => setIsSuperbillDialogOpen(true)}
          />

          <ActionButton
            label="Directions"
            className="bg-[#0891b2] hover:bg-[#0e7490]"
            onClick={() => setSmsPurpose("directions")}
          />

          <ActionButton
            label="Send PCP Form"
            className="bg-[#4338ca] hover:bg-[#3730a3]"
            onClick={() => setSmsPurpose("pcp_form")}
          />

          <ActionButton
            label="Send Scrotal Form"
            className="bg-[#0f766e] hover:bg-[#115e59]"
            onClick={() => setSmsPurpose("scrotal_form")}
          />

          <ActionButton
            label="Send TV/Consent Form"
            className="bg-[#c2410c] hover:bg-[#9a3412]"
            onClick={() => setSmsPurpose("transvag_form")}
          />

          <ActionMenuButton
            label="Report"
            className="bg-[#be123c] hover:bg-[#9f1239]"
            options={["Text", "Email", "FAX"]}
            onSelect={(option) => {
              if (option === "Text") {
                setSmsPurpose("report");
              } else if (option === "Email") {
                setMailPurpose("report");
                setIsMailDialogOpen(true);
              } else if (option === "FAX") {
                setIsFaxDialogOpen(true);
              }
            }}
          />
        </div>

        {canSendImageInvoice && imageInvoice && (
          <p className="mt-3 text-center text-xs text-[#777777]">
            Image invoice ($
            {(imageInvoice.amountCents / 100).toFixed(2)}):{" "}
            <span className="font-semibold text-[#2d2d2d]">
              {imageInvoice.status === "paid"
                ? `paid ${formatDateTime(imageInvoice.paidAt)}`
                : imageInvoice.status === "sent"
                  ? `sent to ${imageInvoice.customerEmail} ${formatDateTime(imageInvoice.sentAt)} - awaiting payment`
                  : imageInvoice.status}
            </span>
            {imageInvoice.status === "failed" && imageInvoice.errorMessage
              ? ` (${imageInvoice.errorMessage})`
              : null}
            {imageInvoice.hostedInvoiceUrl &&
            (imageInvoice.status === "sent" ||
              imageInvoice.status === "paid") ? (
              <>
                {" · "}
                <a
                  href={imageInvoice.hostedInvoiceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#8b6f47] hover:underline"
                >
                  View invoice
                </a>
              </>
            ) : null}
          </p>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[280px_1fr]">
        <section className="rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-[#2d2d2d]">
            Visit history
          </h3>

          <div className="mt-3 space-y-2">
            {visibleVisits.map((visit) => {
              const classes = getStatusClasses(visit.tone);
              const isSelected =
                visit.appointmentId ===
                profile.selectedAppointmentId;

              return (
                <Link
                  key={visit.appointmentId}
                  href={`/patients/${encodeURIComponent(visit.appointmentId)}`}
                  className={cn(
                    "block rounded-xl border p-3 transition",
                    isSelected
                      ? "border-[#8b6f47] bg-[#fbfaf7]"
                      : "border-[#e4ddd0] hover:border-[#8b6f47]",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#2d2d2d]">
                      {visit.date}
                    </span>

                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        classes.badge,
                      )}
                    >
                      {visit.status}
                    </span>
                  </div>

                  <p className="mt-1 truncate text-xs text-[#777777]">
                    {visit.exam}
                  </p>

                  <p className="text-xs text-[#777777]">
                    {visit.clinicName} · {visit.time}
                  </p>
                </Link>
              );
            })}
          </div>

          {totalVisitPages > 1 && (
            <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#e4ddd0] pt-3">
              <button
                type="button"
                onClick={() =>
                  setVisitsPage((page) => Math.max(1, page - 1))
                }
                disabled={currentVisitsPage <= 1}
                className="rounded-md border border-[#e4ddd0] px-2.5 py-1 text-xs font-semibold text-[#2d2d2d] transition hover:bg-[#f5f1e8] disabled:pointer-events-none disabled:opacity-50"
              >
                Prev
              </button>

              <span className="text-xs text-[#777777]">
                Page {currentVisitsPage} of {totalVisitPages}
              </span>

              <button
                type="button"
                onClick={() =>
                  setVisitsPage((page) =>
                    Math.min(totalVisitPages, page + 1),
                  )
                }
                disabled={currentVisitsPage >= totalVisitPages}
                className="rounded-md border border-[#e4ddd0] px-2.5 py-1 text-xs font-semibold text-[#2d2d2d] transition hover:bg-[#f5f1e8] disabled:pointer-events-none disabled:opacity-50"
              >
                Next
              </button>
            </div>
          )}
        </section>

        <div className="space-y-5">
          <SectionCard title="Selected visit">
            {selectedVisit ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Field label="Date" value={selectedVisit.date} />
                <Field label="Time" value={selectedVisit.time} />
                <Field
                  label="Clinic"
                  value={selectedVisit.clinicName}
                />
                <Field label="Exam" value={selectedVisit.exam} />
                <Field
                  label="Appointment ID"
                  value={selectedVisit.appointmentId}
                />
                <Field
                  label="Status"
                  value={selectedVisit.status}
                />
                {selectedVisit.reportFileName && (
                  <Field
                    label="Report Filename"
                    value={selectedVisit.reportFileName}
                  />
                )}
              </div>
            ) : (
              <p className="text-sm text-[#777777]">
                Visit details unavailable.
              </p>
            )}
          </SectionCard>

          <SectionCard title="Patient intake">
            {profile.intake ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Field label="DOB" value={profile.intake.dob} />
                <Field
                  label="Gender"
                  value={profile.intake.gender}
                />
                <Field
                  label="Height"
                  value={
                    profile.intake.height
                      ? `${profile.intake.height} in`
                      : null
                  }
                />
                <Field
                  label="Weight"
                  value={
                    profile.intake.weight
                      ? `${profile.intake.weight} lb`
                      : null
                  }
                />
                <Field
                  label="Blood pressure"
                  value={
                    profile.intake.bloodPressureSys &&
                    profile.intake.bloodPressureDia
                      ? `${profile.intake.bloodPressureSys}/${profile.intake.bloodPressureDia}`
                      : null
                  }
                />
                <Field
                  label="Reason for exam"
                  value={profile.intake.reason}
                />
                <Field
                  label="Reason (other)"
                  value={profile.intake.reasonOther}
                />
                <Field
                  label="Referring physician"
                  value={profile.intake.physicianName}
                />
                <Field
                  label="Physician email"
                  value={profile.intake.physicianEmail}
                />
                <Field
                  label="Physician fax"
                  value={profile.intake.physicianFaxNo}
                />
                <Field
                  label="SMS consent"
                  value={profile.intake.smsConsentValue}
                />
                <Field
                  label="HIPAA acknowledged"
                  value={profile.intake.hippaResponse}
                />
                <Field
                  label="Terms accepted"
                  value={profile.intake.acceptTerms}
                />
              </div>
            ) : (
              <p className="text-sm text-[#777777]">
                No intake form on file for this visit.
              </p>
            )}
          </SectionCard>

          <SectionCard title="Check-in">
            {profile.checkin ? (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Field
                  label="Status"
                  value={profile.checkin.status}
                />
                <Field
                  label="Checked in at"
                  value={formatDateTime(
                    profile.checkin.checkinTime,
                  )}
                />
                <Field
                  label="Location"
                  value={profile.checkin.location}
                />
              </div>
            ) : (
              <p className="text-sm text-[#777777]">
                Not checked in yet.
              </p>
            )}
          </SectionCard>

          <SectionCard title="Forms">
            {profile.forms.length === 0 ? (
              <p className="text-sm text-[#777777]">
                No forms on file for this visit.
              </p>
            ) : (
              <div className="space-y-2">
                {profile.forms.map((form, index) => (
                  <div
                    key={`${form.source}-${index}`}
                    className="flex items-center justify-between rounded-xl border border-[#e4ddd0] bg-[#fbfaf7] p-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#2d2d2d]">
                        {form.formType ?? "Intake form"}
                      </p>

                      <p className="text-xs text-[#777777]">
                        Sent {formatDateTime(form.sentAt)}
                        {form.submittedAt
                          ? ` · Submitted ${formatDateTime(form.submittedAt)}`
                          : ""}
                      </p>
                    </div>

                    <span className="shrink-0 rounded-full bg-[#eaf1ff] px-2.5 py-1 text-[10px] font-bold uppercase text-[#2563eb]">
                      {form.status ?? "Unknown"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Communications">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Phone" value={profile.phone} />
              <Field label="Email" value={profile.email} />
            </div>
          </SectionCard>

          <SectionCard title="Reports & uploads">
            {profile.reports.length === 0 &&
            profile.uploads.length === 0 ? (
              <p className="text-sm text-[#777777]">
                No reports or uploads on file for this visit.
              </p>
            ) : (
              <div className="space-y-2">
                {profile.reports.map((report, index) => (
                  <div
                    key={`report-${index}`}
                    className="flex items-center justify-between rounded-xl border border-[#e4ddd0] bg-[#fbfaf7] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#2d2d2d]">
                        {report.fileName ?? "Report"}
                      </p>

                      <p className="text-xs text-[#777777]">
                        {formatDateTime(report.createdAt)}
                        {report.accessed
                          ? " · Accessed"
                          : " · Not accessed"}
                      </p>
                    </div>

                    {report.deliveryLink && (
                      <a
                        href={report.deliveryLink}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 rounded-md bg-[#8b6f47] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        Open
                      </a>
                    )}
                  </div>
                ))}

                {profile.uploads.map((upload, index) => (
                  <div
                    key={`upload-${index}`}
                    className="flex items-center justify-between rounded-xl border border-[#e4ddd0] bg-[#fbfaf7] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#2d2d2d]">
                        {upload.fileName ?? "Upload"}
                      </p>

                      <p className="text-xs text-[#777777]">
                        {upload.fileType ?? "Unknown type"} ·{" "}
                        {formatDateTime(upload.uploadedAt)}
                      </p>
                    </div>

                    <span
                      className={cn(
                        "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase",
                        upload.verified
                          ? "bg-[#e6f7ed] text-[#16803c]"
                          : "bg-[#fff2df] text-[#b45309]",
                      )}
                    >
                      {upload.verified ? "Verified" : "Pending"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          <SectionCard title="Payment">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field
                label="Price"
                value={formatCurrency(profile.payment.price)}
              />
              <Field
                label="Amount paid"
                value={formatCurrency(
                  profile.payment.amountPaid,
                )}
              />
              <Field
                label="Paid"
                value={profile.payment.paid ? "Yes" : "No"}
              />
            </div>

            {profile.payment.paymentLink && (
              <a
                href={profile.payment.paymentLink}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-block text-sm font-semibold text-[#8b6f47] hover:underline"
              >
                Open payment link
              </a>
            )}
          </SectionCard>
        </div>
      </div>

      <ConfirmDialog
        open={isManualCheckInDialogOpen}
        onOpenChange={setIsManualCheckInDialogOpen}
        title="Manual Check-in"
        description={`Check in ${profile.patient} for appointment ${profile.selectedAppointmentId}? This will update ScanX and trigger the configured check-in integrations.`}
        confirmLabel="Check In Patient"
        pendingLabel="Checking In…"
        isPending={manualCheckInMutation.isPending}
        onConfirm={handleManualCheckIn}
      />

      <ConfirmDialog
        open={isImageInvoiceDialogOpen}
        onOpenChange={setIsImageInvoiceDialogOpen}
        title="Send Image Invoice"
        description={`Send a $45.00 invoice for ${profile.patient}'s ultrasound exam images to ${profile.email ?? ""}? Stripe will email it to the patient with a link to pay online.`}
        confirmLabel="Send Invoice"
        pendingLabel="Sending…"
        isPending={sendImageInvoiceMutation.isPending}
        onConfirm={handleSendImageInvoice}
      />

      <ConfirmDialog
        open={isImageRequestDialogOpen}
        onOpenChange={setIsImageRequestDialogOpen}
        title="Notify Sonographer"
        description={`Post a "Send Images to Patient" card in Google Chat asking the sonographer to send ${profile.patient}'s ultrasound images (appointment ${appointmentId})? This works whether or not the report has been sent or the images paid for.`}
        confirmLabel="Notify Sonographer"
        pendingLabel="Notifying…"
        isPending={requestImagesMutation.isPending}
        onConfirm={handleRequestImages}
      />

      <SendFaxDialog
        open={isFaxDialogOpen}
        onOpenChange={setIsFaxDialogOpen}
        appointmentId={profile.selectedAppointmentId}
        physicianFaxNo={profile.intake?.physicianFaxNo ?? null}
        patientName={profile.patient}
        examType={selectedVisit?.exam ?? null}
      />

      <SendMailDialog
        open={isMailDialogOpen}
        onOpenChange={setIsMailDialogOpen}
        appointmentId={profile.selectedAppointmentId}
        purpose={mailPurpose}
        patientEmail={profile.email}
        patientName={profile.patient}
        dob={profile.intake?.dob ?? null}
        examType={selectedVisit?.exam ?? null}
      />

      <SendSuperbillDialog
        open={isSuperbillDialogOpen}
        onOpenChange={setIsSuperbillDialogOpen}
        appointmentId={profile.selectedAppointmentId}
      />

      <SendSmsDialog
        open={smsPurpose !== null}
        onOpenChange={(open) => {
          if (!open) {
            setSmsPurpose(null);
          }
        }}
        appointmentId={profile.selectedAppointmentId}
        purpose={smsPurpose ?? "ask_for_review"}
        patientName={profile.patient}
        patientPhone={profile.phone}
        paymentLink={profile.payment.paymentLink}
        clinicName={selectedVisit?.clinicName ?? null}
      />
    </div>
  );
}
