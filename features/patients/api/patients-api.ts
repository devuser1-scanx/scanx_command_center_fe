// features/patients/api/patients-api.ts

import { apiClient, apiRequestBlob } from "@/lib/api/client";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { TimelineAppointment } from "@/features/dashboard/admin/timeline-utils";

type Tone = TimelineAppointment["tone"];

export type PatientSummary = {
  phone: string | null;
  patient: string;
  appointmentCount: number;
  latestAppointmentId: string;
  latestClinicName: string;
  latestExam: string;
  latestTime: string;
  latestStatus: string;
  latestTone: Tone;
};

export type VisitSummary = {
  appointmentId: string;
  date: string;
  time: string;
  clinicName: string;
  exam: string;
  status: string;
  tone: Tone;
  price: number | null;
  amountPaid: number | null;
  paid: boolean | null;
  reportFileName: string | null;
};

export type PatientIntake = {
  dob: string | null;
  gender: string | null;
  height: number | null;
  weight: number | null;
  reason: string | null;
  reasonOther: string | null;
  examDate: string | null;
  physicianName: string | null;
  physicianEmail: string | null;
  physicianFaxNo: string | null;
  doctorOrderValue: string | null;
  bloodPressureSys: number | null;
  bloodPressureDia: number | null;
  smsConsentValue: string | null;
  hippaResponse: string | null;
  acceptTerms: string | null;
};

export type CheckinInfo = {
  status: string | null;
  checkinTime: string | null;
  location: string | null;
};

export type FormStatusItem = {
  source: string;
  formType: string | null;
  status: string | null;
  sentAt: string | null;
  submittedAt: string | null;
};

export type MessageItem = {
  direction: string | null;
  channel: string | null;
  body: string | null;
  status: string | null;
  timestamp: string | null;
};

export type CallLogItem = {
  direction: string;
  status: string | null;
  duration: number | null;
  createdAt: string | null;
};

export type ReportItem = {
  fileName: string | null;
  deliveryLink: string | null;
  linkExpiresAt: string | null;
  accessed: boolean | null;
  createdAt: string | null;
};

export type UploadItem = {
  fileName: string | null;
  fileType: string | null;
  uploadedAt: string | null;
  verified: boolean | null;
};

export type PaymentInfo = {
  price: number | null;
  amountPaid: number | null;
  paid: boolean | null;
  paymentLink: string | null;
};

export type FaxTransmissionItem = {
  id: number;
  fileName: string;
  status: string;
  emailMessageId: string | null;
  errorMessage: string | null;
};

export type SendFaxResult = {
  destinationNumber: string;
  emailMessageId: string | null;
  transmissions: FaxTransmissionItem[];
  createdAt: string;
};

export type FaxReportLookupResult = {
  found: boolean;
  fileName: string | null;
};

export type MailTransmissionItem = {
  id: number;
  fileName: string;
  status: string;
  gmailMessageId: string | null;
  errorMessage: string | null;
};

export type SendMailResult = {
  toAddresses: string;
  gmailMessageId: string | null;
  transmissions: MailTransmissionItem[];
  createdAt: string;
};

export type SmsPrefillResult = {
  phone: string | null;
  directionsLink: string | null;
  googleReviewLink: string | null;
};

export type ReportLinkResult = {
  url: string;
  expiresAt: string;
};

export type RescheduleLinkResult = {
  url: string;
};

export type PcpFormLinkResult = {
  url: string;
};

export type ScrotalFormLinkResult = {
  url: string;
};

export type TransvagFormLinkResult = {
  url: string;
};

export type SendSmsResult = {
  id: number;
  destinationNumber: string;
  status: string;
  twilioMessageSid: string | null;
  errorMessage: string | null;
  createdAt: string;
};

export type PatientProfile = {
  patient: string;
  phone: string | null;
  email: string | null;
  visits: VisitSummary[];
  selectedAppointmentId: string;
  intake: PatientIntake | null;
  checkin: CheckinInfo | null;
  forms: FormStatusItem[];
  messages: MessageItem[];
  callLogs: CallLogItem[];
  reports: ReportItem[];
  uploads: UploadItem[];
  payment: PaymentInfo;
};

type ApiPatientSummary = {
  phone: string | null;
  patient: string;
  appointment_count: number;
  latest_appointment_id: string;
  latest_clinic_name: string;
  latest_exam: string;
  latest_time: string;
  latest_status: string;
  latest_tone: Tone;
};

type ApiPatientSearchResponse = {
  items: ApiPatientSummary[];
};

type ApiVisitSummary = {
  appointment_id: string;
  date: string;
  time: string;
  clinic_name: string;
  exam: string;
  status: string;
  tone: Tone;
  price: number | null;
  amount_paid: number | null;
  paid: boolean | null;
  report_file_name: string | null;
};

type ApiPatientIntake = {
  dob: string | null;
  gender: string | null;
  height: number | null;
  weight: number | null;
  reason: string | null;
  reason_other: string | null;
  exam_date: string | null;
  physician_name: string | null;
  physician_email: string | null;
  physician_fax_no: string | null;
  doctor_order_value: string | null;
  blood_pressure_sys: number | null;
  blood_pressure_dia: number | null;
  sms_consent_value: string | null;
  hippa_response: string | null;
  accept_terms: string | null;
};

type ApiCheckinInfo = {
  status: string | null;
  checkin_time: string | null;
  location: string | null;
};

type ApiFormStatusItem = {
  source: string;
  form_type: string | null;
  status: string | null;
  sent_at: string | null;
  submitted_at: string | null;
};

type ApiMessageItem = {
  direction: string | null;
  channel: string | null;
  body: string | null;
  status: string | null;
  timestamp: string | null;
};

type ApiCallLogItem = {
  direction: string;
  status: string | null;
  duration: number | null;
  created_at: string | null;
};

type ApiReportItem = {
  file_name: string | null;
  delivery_link: string | null;
  link_expires_at: string | null;
  accessed: boolean | null;
  created_at: string | null;
};

type ApiUploadItem = {
  file_name: string | null;
  file_type: string | null;
  uploaded_at: string | null;
  verified: boolean | null;
};

type ApiPaymentInfo = {
  price: number | null;
  amount_paid: number | null;
  paid: boolean | null;
  payment_link: string | null;
};

type ApiPatientProfileResponse = {
  patient: string;
  phone: string | null;
  email: string | null;
  visits: ApiVisitSummary[];
  selected_appointment_id: string;
  intake: ApiPatientIntake | null;
  checkin: ApiCheckinInfo | null;
  forms: ApiFormStatusItem[];
  messages: ApiMessageItem[];
  call_logs: ApiCallLogItem[];
  reports: ApiReportItem[];
  uploads: ApiUploadItem[];
  payment: ApiPaymentInfo;
};

type ApiFaxTransmissionItem = {
  id: number;
  file_name: string;
  status: string;
  email_message_id: string | null;
  error_message: string | null;
};

type ApiSendFaxResponse = {
  destination_number: string;
  email_message_id: string | null;
  transmissions: ApiFaxTransmissionItem[];
  created_at: string;
};

type ApiFaxReportLookupResponse = {
  found: boolean;
  file_name: string | null;
};

type ApiMailTransmissionItem = {
  id: number;
  file_name: string;
  status: string;
  gmail_message_id: string | null;
  error_message: string | null;
};

type ApiSendMailResponse = {
  to_addresses: string;
  gmail_message_id: string | null;
  transmissions: ApiMailTransmissionItem[];
  created_at: string;
};

type ApiSmsPrefillResponse = {
  phone: string | null;
  directions_link: string | null;
  google_review_link: string | null;
};

type ApiSendSmsResponse = {
  id: number;
  destination_number: string;
  status: string;
  twilio_message_sid: string | null;
  error_message: string | null;
  created_at: string;
};

type ApiReportLinkResponse = {
  url: string;
  expires_at: string;
};

type ApiRescheduleLinkResponse = {
  url: string;
};

type ApiPcpFormLinkResponse = {
  url: string;
};

type ApiScrotalFormLinkResponse = {
  url: string;
};

type ApiTransvagFormLinkResponse = {
  url: string;
};

function mapPatientSummary(item: ApiPatientSummary): PatientSummary {
  return {
    phone: item.phone,
    patient: item.patient,
    appointmentCount: item.appointment_count,
    latestAppointmentId: item.latest_appointment_id,
    latestClinicName: item.latest_clinic_name,
    latestExam: item.latest_exam,
    latestTime: item.latest_time,
    latestStatus: item.latest_status,
    latestTone: item.latest_tone,
  };
}

function mapVisitSummary(item: ApiVisitSummary): VisitSummary {
  return {
    appointmentId: item.appointment_id,
    date: item.date,
    time: item.time,
    clinicName: item.clinic_name,
    exam: item.exam,
    status: item.status,
    tone: item.tone,
    price: item.price,
    amountPaid: item.amount_paid,
    paid: item.paid,
    reportFileName: item.report_file_name ?? null,
  };
}

function mapIntake(item: ApiPatientIntake): PatientIntake {
  return {
    dob: item.dob,
    gender: item.gender,
    height: item.height,
    weight: item.weight,
    reason: item.reason,
    reasonOther: item.reason_other,
    examDate: item.exam_date,
    physicianName: item.physician_name,
    physicianEmail: item.physician_email,
    physicianFaxNo: item.physician_fax_no,
    doctorOrderValue: item.doctor_order_value,
    bloodPressureSys: item.blood_pressure_sys,
    bloodPressureDia: item.blood_pressure_dia,
    smsConsentValue: item.sms_consent_value,
    hippaResponse: item.hippa_response,
    acceptTerms: item.accept_terms,
  };
}

function mapCheckin(item: ApiCheckinInfo): CheckinInfo {
  return {
    status: item.status,
    checkinTime: item.checkin_time,
    location: item.location,
  };
}

function mapFormStatus(item: ApiFormStatusItem): FormStatusItem {
  return {
    source: item.source,
    formType: item.form_type,
    status: item.status,
    sentAt: item.sent_at,
    submittedAt: item.submitted_at,
  };
}

function mapMessage(item: ApiMessageItem): MessageItem {
  return {
    direction: item.direction,
    channel: item.channel,
    body: item.body,
    status: item.status,
    timestamp: item.timestamp,
  };
}

function mapCallLog(item: ApiCallLogItem): CallLogItem {
  return {
    direction: item.direction,
    status: item.status,
    duration: item.duration,
    createdAt: item.created_at,
  };
}

function mapReport(item: ApiReportItem): ReportItem {
  return {
    fileName: item.file_name,
    deliveryLink: item.delivery_link,
    linkExpiresAt: item.link_expires_at,
    accessed: item.accessed,
    createdAt: item.created_at,
  };
}

function mapUpload(item: ApiUploadItem): UploadItem {
  return {
    fileName: item.file_name,
    fileType: item.file_type,
    uploadedAt: item.uploaded_at,
    verified: item.verified,
  };
}

function mapPayment(item: ApiPaymentInfo): PaymentInfo {
  return {
    price: item.price,
    amountPaid: item.amount_paid,
    paid: item.paid,
    paymentLink: item.payment_link,
  };
}

function mapPatientProfile(
  item: ApiPatientProfileResponse,
): PatientProfile {
  return {
    patient: item.patient,
    phone: item.phone,
    email: item.email,
    visits: item.visits.map(mapVisitSummary),
    selectedAppointmentId: item.selected_appointment_id,
    intake: item.intake ? mapIntake(item.intake) : null,
    checkin: item.checkin ? mapCheckin(item.checkin) : null,
    forms: item.forms.map(mapFormStatus),
    messages: item.messages.map(mapMessage),
    callLogs: item.call_logs.map(mapCallLog),
    reports: item.reports.map(mapReport),
    uploads: item.uploads.map(mapUpload),
    payment: mapPayment(item.payment),
  };
}

export async function searchPatients(params: {
  q?: string;
  date?: string;
}): Promise<PatientSummary[]> {
  const query = new URLSearchParams();

  if (params.q) {
    query.set("q", params.q);
  }

  if (params.date) {
    query.set("date", params.date);
  }

  const queryString = query.toString();

  const response = await apiClient.get<ApiPatientSearchResponse>(
    queryString
      ? `${API_ENDPOINTS.patients.search}?${queryString}`
      : API_ENDPOINTS.patients.search,
  );

  return response.items.map(mapPatientSummary);
}

export async function getPatientProfile(
  appointmentId: string,
): Promise<PatientProfile> {
  const response = await apiClient.get<ApiPatientProfileResponse>(
    API_ENDPOINTS.patients.detail(appointmentId),
  );

  return mapPatientProfile(response);
}

function mapFaxTransmission(
  item: ApiFaxTransmissionItem,
): FaxTransmissionItem {
  return {
    id: item.id,
    fileName: item.file_name,
    status: item.status,
    emailMessageId: item.email_message_id,
    errorMessage: item.error_message,
  };
}

export async function sendFax(
  appointmentId: string,
  input: {
    destinationNumber: string;
    subject: string;
    includeReport: boolean;
    files: File[];
  },
): Promise<SendFaxResult> {
  const formData = new FormData();

  formData.append("destination_number", input.destinationNumber);

  if (input.subject) {
    formData.append("subject", input.subject);
  }

  formData.append("include_report", String(input.includeReport));

  for (const file of input.files) {
    formData.append("files", file);
  }

  const response = await apiClient.post<ApiSendFaxResponse>(
    API_ENDPOINTS.patients.sendFax(appointmentId),
    formData,
  );

  return {
    destinationNumber: response.destination_number,
    emailMessageId: response.email_message_id,
    transmissions: response.transmissions.map(mapFaxTransmission),
    createdAt: response.created_at,
  };
}

export async function getFaxReportLookup(
  appointmentId: string,
): Promise<FaxReportLookupResult> {
  const response = await apiClient.get<ApiFaxReportLookupResponse>(
    API_ENDPOINTS.patients.faxReportLookup(appointmentId),
  );

  return {
    found: response.found,
    fileName: response.file_name,
  };
}

function mapMailTransmission(
  item: ApiMailTransmissionItem,
): MailTransmissionItem {
  return {
    id: item.id,
    fileName: item.file_name,
    status: item.status,
    gmailMessageId: item.gmail_message_id,
    errorMessage: item.error_message,
  };
}

export async function sendMail(
  appointmentId: string,
  input: {
    to: string;
    cc: string;
    bcc: string;
    subject: string;
    bodyHtml: string;
    includeReport: boolean;
    files: File[];
  },
): Promise<SendMailResult> {
  const formData = new FormData();

  formData.append("to", input.to);

  if (input.cc) {
    formData.append("cc", input.cc);
  }

  if (input.bcc) {
    formData.append("bcc", input.bcc);
  }

  formData.append("subject", input.subject);
  formData.append("body_html", input.bodyHtml);
  formData.append("include_report", String(input.includeReport));

  for (const file of input.files) {
    formData.append("files", file);
  }

  const response = await apiClient.post<ApiSendMailResponse>(
    API_ENDPOINTS.patients.sendMail(appointmentId),
    formData,
  );

  return {
    toAddresses: response.to_addresses,
    gmailMessageId: response.gmail_message_id,
    transmissions: response.transmissions.map(mapMailTransmission),
    createdAt: response.created_at,
  };
}

export async function getSmsPrefill(
  appointmentId: string,
): Promise<SmsPrefillResult> {
  const response = await apiClient.get<ApiSmsPrefillResponse>(
    API_ENDPOINTS.patients.smsPrefill(appointmentId),
  );

  return {
    phone: response.phone,
    directionsLink: response.directions_link,
    googleReviewLink: response.google_review_link,
  };
}

export async function sendSms(
  appointmentId: string,
  input: {
    purpose: string;
    destinationNumber: string;
    body: string;
  },
): Promise<SendSmsResult> {
  const formData = new FormData();

  formData.append("purpose", input.purpose);
  formData.append("destination_number", input.destinationNumber);
  formData.append("body", input.body);

  const response = await apiClient.post<ApiSendSmsResponse>(
    API_ENDPOINTS.patients.sendSms(appointmentId),
    formData,
  );

  return {
    id: response.id,
    destinationNumber: response.destination_number,
    status: response.status,
    twilioMessageSid: response.twilio_message_sid,
    errorMessage: response.error_message,
    createdAt: response.created_at,
  };
}

export async function getReportLink(
  appointmentId: string,
): Promise<ReportLinkResult> {
  const response = await apiClient.post<ApiReportLinkResponse>(
    API_ENDPOINTS.patients.reportLink(appointmentId),
  );

  return {
    url: response.url,
    expiresAt: response.expires_at,
  };
}

export async function getRescheduleLink(
  appointmentId: string,
): Promise<RescheduleLinkResult> {
  const response = await apiClient.post<ApiRescheduleLinkResponse>(
    API_ENDPOINTS.patients.rescheduleLink(appointmentId),
  );

  return {
    url: response.url,
  };
}

export async function getPcpFormLink(
  appointmentId: string,
): Promise<PcpFormLinkResult> {
  const response = await apiClient.post<ApiPcpFormLinkResponse>(
    API_ENDPOINTS.patients.pcpFormLink(appointmentId),
  );

  return {
    url: response.url,
  };
}

export async function getScrotalFormLink(
  appointmentId: string,
): Promise<ScrotalFormLinkResult> {
  const response = await apiClient.post<ApiScrotalFormLinkResponse>(
    API_ENDPOINTS.patients.scrotalFormLink(appointmentId),
  );

  return {
    url: response.url,
  };
}

export async function getTransvagFormLink(
  appointmentId: string,
): Promise<TransvagFormLinkResult> {
  const response = await apiClient.post<ApiTransvagFormLinkResponse>(
    API_ENDPOINTS.patients.transvagFormLink(appointmentId),
  );

  return {
    url: response.url,
  };
}

export type ManualCheckInIntegrationStatuses = {
  audit: string;
  acuity: string;
  googleChat: string;
  paymentReminderRcs: string;
};

export type ManualCheckInResult = {
  success: boolean;
  message: string;
  appointmentId: string;
  checkedIn: boolean;
  checkedInAt: string | null;
  alreadyCheckedIn: boolean;
  integrations: ManualCheckInIntegrationStatuses;
};

type ApiManualCheckInResponse = {
  success: boolean;
  message: string;
  appointment_id: string;
  checked_in: boolean;
  checked_in_at: string | null;
  already_checked_in: boolean;
  integrations: {
    audit: string;
    acuity: string;
    google_chat: string;
    payment_reminder_rcs: string;
  };
};

export async function manualCheckIn(
  appointmentId: string,
): Promise<ManualCheckInResult> {
  const response = await apiClient.post<ApiManualCheckInResponse>(
    API_ENDPOINTS.patients.manualCheckIn(appointmentId),
  );

  return {
    success: response.success,
    message: response.message,
    appointmentId: response.appointment_id,
    checkedIn: response.checked_in,
    checkedInAt: response.checked_in_at,
    alreadyCheckedIn: response.already_checked_in,
    integrations: {
      audit: response.integrations.audit,
      acuity: response.integrations.acuity,
      googleChat: response.integrations.google_chat,
      paymentReminderRcs:
        response.integrations.payment_reminder_rcs,
    },
  };
}

/**
 * The fixed $45 Stripe invoice for a patient's ultrasound exam images.
 * status: pending | sent | paid | failed | void | uncollectible
 */
export type ImageInvoice = {
  id: number;
  appointmentId: string;
  status: string;
  amountCents: number;
  currency: string;
  customerEmail: string;
  hostedInvoiceUrl: string | null;
  errorMessage: string | null;
  sentAt: string | null;
  paidAt: string | null;
  createdAt: string;
};

type ApiImageInvoice = {
  id: number;
  appointment_id: string;
  status: string;
  amount_cents: number;
  currency: string;
  customer_email: string;
  hosted_invoice_url: string | null;
  error_message: string | null;
  sent_at: string | null;
  paid_at: string | null;
  created_at: string;
};

function mapImageInvoice(item: ApiImageInvoice): ImageInvoice {
  return {
    id: item.id,
    appointmentId: item.appointment_id,
    status: item.status,
    amountCents: item.amount_cents,
    currency: item.currency,
    customerEmail: item.customer_email,
    hostedInvoiceUrl: item.hosted_invoice_url,
    errorMessage: item.error_message,
    sentAt: item.sent_at,
    paidAt: item.paid_at,
    createdAt: item.created_at,
  };
}

/** The latest image invoice for the appointment, or null if none was sent. */
export async function getImageInvoice(
  appointmentId: string,
): Promise<ImageInvoice | null> {
  const response = await apiClient.get<ApiImageInvoice | null>(
    API_ENDPOINTS.patients.imageInvoice(appointmentId),
  );

  return response ? mapImageInvoice(response) : null;
}

export async function sendImageInvoice(
  appointmentId: string,
): Promise<ImageInvoice> {
  const response = await apiClient.post<ApiImageInvoice>(
    API_ENDPOINTS.patients.imageInvoice(appointmentId),
  );

  return mapImageInvoice(response);
}

/**
 * "Notify sonographer to send images": the notification service posts its
 * "Send Images to Patient" card in Google Chat.
 * status: posted (new card) | already_open (an earlier card is still open)
 */
export type ImageRequest = {
  status: "posted" | "already_open";
  appointmentId: string;
  deliveryId: number | null;
  patient: string | null;
  cardPostedAt: string | null;
};

type ApiImageRequest = {
  status: "posted" | "already_open";
  appointment_id: string;
  delivery_id: number | null;
  patient: string | null;
  card_posted_at: string | null;
};

export async function requestSonographerImages(
  appointmentId: string,
): Promise<ImageRequest> {
  const response = await apiClient.post<ApiImageRequest>(
    API_ENDPOINTS.patients.imageRequest(appointmentId),
  );

  return {
    status: response.status,
    appointmentId: response.appointment_id,
    deliveryId: response.delivery_id,
    patient: response.patient,
    cardPostedAt: response.card_posted_at,
  };
}

/**
 * The superbill: a paid-invoice PDF the patient can submit to their insurer.
 *
 * The form is sent to the backend exactly as typed, in its snake_case wire
 * shape, because preview and send must receive the identical body (the PDF
 * is deterministic for a given form, so the emailed attachment then matches
 * what staff previewed). Decimals travel as strings like "124.00".
 *
 * The same form and endpoints also make the itemized receipt (for patients
 * with no doctor or doctor's order), chosen by document_type.
 */
export type SuperbillDocumentType = "superbill" | "itemized_receipt";

/** The request body for preview and send: the form plus its document type. */
export type SuperbillRequestBody = SuperbillForm & {
  /** Always sent: the server makes a superbill when it is missing. */
  document_type: SuperbillDocumentType;
};

export type SuperbillForm = {
  patient_name: string;
  date_of_birth: string;
  phone: string;
  email: string;
  date_of_service: string;
  service_location: string;
  pcp_name: string;
  pcp_practice: string;
  pcp_npi: string;
  pcp_phone: string;
  exam_performed_by: string;
  interpreting_physician: string;
  interpreting_physician_npi: string;
  cpt_codes: string;
  modifier: string;
  description: string;
  icd10_codes: string;
  diagnosis_description: string;
  total: string;
  amount_paid: string;
  payment_method: string;
  date_paid: string | null;
};

export type SuperbillClinician = {
  id: number;
  role: string;
  displayName: string;
  npi: string | null;
};

export type SuperbillPrefill = {
  appointmentId: string;
  documentType: SuperbillDocumentType;
  invoiceNumber: string;
  paymentMode: string | null;
  form: SuperbillForm;
  warnings: string[];
  sonographers: SuperbillClinician[];
  interpretingPhysicians: SuperbillClinician[];
};

export type SendSuperbillResult = {
  documentType: SuperbillDocumentType;
  invoiceNumber: string;
  toAddress: string;
  gmailMessageId: string;
  sentAt: string;
};

type ApiSuperbillClinician = {
  id: number;
  role: string;
  display_name: string;
  npi: string | null;
};

/** Every field may come back null from the prefill; the form uses "". */
type ApiSuperbillForm = {
  [K in keyof SuperbillForm]: string | number | null;
};

type ApiSuperbillPrefillResponse = {
  appointment_id: string;
  document_type?: SuperbillDocumentType | null;
  invoice_number: string;
  payment_mode: string | null;
  form: ApiSuperbillForm;
  warnings: string[] | null;
  sonographers: ApiSuperbillClinician[] | null;
  interpreting_physicians: ApiSuperbillClinician[] | null;
};

type ApiSendSuperbillResponse = {
  document_type?: SuperbillDocumentType | null;
  invoice_number: string;
  to_address: string;
  gmail_message_id: string;
  sent_at: string;
};

function mapSuperbillClinician(
  item: ApiSuperbillClinician,
): SuperbillClinician {
  return {
    id: item.id,
    role: item.role,
    displayName: item.display_name,
    npi: item.npi,
  };
}

function toText(value: string | number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

function mapSuperbillForm(form: ApiSuperbillForm): SuperbillForm {
  return {
    patient_name: toText(form.patient_name),
    date_of_birth: toText(form.date_of_birth),
    phone: toText(form.phone),
    email: toText(form.email),
    date_of_service: toText(form.date_of_service),
    service_location: toText(form.service_location),
    pcp_name: toText(form.pcp_name),
    pcp_practice: toText(form.pcp_practice),
    pcp_npi: toText(form.pcp_npi),
    pcp_phone: toText(form.pcp_phone),
    exam_performed_by: toText(form.exam_performed_by),
    interpreting_physician: toText(form.interpreting_physician),
    interpreting_physician_npi: toText(form.interpreting_physician_npi),
    cpt_codes: toText(form.cpt_codes),
    modifier: toText(form.modifier),
    description: toText(form.description),
    icd10_codes: toText(form.icd10_codes),
    diagnosis_description: toText(form.diagnosis_description),
    total: toText(form.total),
    amount_paid: toText(form.amount_paid),
    payment_method: toText(form.payment_method),
    date_paid: form.date_paid ? String(form.date_paid) : null,
  };
}

export async function getSuperbillPrefill(
  appointmentId: string,
  documentType: SuperbillDocumentType,
): Promise<SuperbillPrefill> {
  const query = new URLSearchParams({ document_type: documentType });

  const response = await apiClient.get<ApiSuperbillPrefillResponse>(
    `${API_ENDPOINTS.patients.superbillPrefill(appointmentId)}?${query.toString()}`,
  );

  return {
    appointmentId: response.appointment_id,
    documentType: response.document_type ?? documentType,
    invoiceNumber: response.invoice_number,
    paymentMode: response.payment_mode,
    form: mapSuperbillForm(response.form),
    warnings: response.warnings ?? [],
    sonographers: (response.sonographers ?? []).map(mapSuperbillClinician),
    interpretingPhysicians: (response.interpreting_physicians ?? []).map(
      mapSuperbillClinician,
    ),
  };
}

/** Renders the superbill or receipt PDF for the given form (nothing is sent). */
export async function previewSuperbill(
  appointmentId: string,
  form: SuperbillRequestBody,
): Promise<Blob> {
  return apiRequestBlob(API_ENDPOINTS.patients.superbillPreview(appointmentId), {
    method: "POST",
    body: form,
    headers: { Accept: "application/pdf" },
  });
}

/** Emails the PDF to form.email. Each call sends another email. */
export async function sendSuperbill(
  appointmentId: string,
  form: SuperbillRequestBody,
): Promise<SendSuperbillResult> {
  const response = await apiClient.post<ApiSendSuperbillResponse>(
    API_ENDPOINTS.patients.superbillSend(appointmentId),
    form,
  );

  return {
    documentType: response.document_type ?? form.document_type,
    invoiceNumber: response.invoice_number,
    toAddress: response.to_address,
    gmailMessageId: response.gmail_message_id,
    sentAt: response.sent_at,
  };
}

export type Icd10Option = {
  code: string;
  description: string;
  /** Matches the patient's reason for the exam. A hint, never a selection. */
  suggested: boolean;
};

export type Icd10Options = {
  examType: string;
  reason: string;
  reasonOther: string;
  options: Icd10Option[];
  message: string | null;
};

type ApiIcd10OptionsResponse = {
  exam_type: string | null;
  reason: string | null;
  reason_other: string | null;
  options: Icd10Option[];
  message: string | null;
};

/** The likely ICD-10 codes for the appointment's exam, in display order. */
export async function getSuperbillIcd10Options(
  appointmentId: string,
): Promise<Icd10Options> {
  const response = await apiClient.get<ApiIcd10OptionsResponse>(
    API_ENDPOINTS.patients.superbillIcd10Options(appointmentId),
  );

  return {
    examType: response.exam_type ?? "",
    reason: response.reason ?? "",
    reasonOther: response.reason_other ?? "",
    options: response.options,
    message: response.message,
  };
}

/** What to look up in the NPI Registry. An npi, when given, wins over name. */
export type PcpSearchParams = {
  name: string;
  npi: string;
  /** 2-letter code; "" searches all states. */
  state: string;
  city: string;
};

export type PcpSearchResultItem = {
  npi: string;
  kind: "individual" | "organization";
  displayName: string;
  credential: string | null;
  specialty: string | null;
  phone: string | null;
  address: string | null;
};

export type PcpSearchResult = {
  searched: string;
  results: PcpSearchResultItem[];
  truncated: boolean;
  message: string | null;
};

type ApiPcpSearchResultItem = {
  npi: string;
  kind: "individual" | "organization";
  display_name: string;
  credential: string | null;
  specialty: string | null;
  phone: string | null;
  address: string | null;
};

type ApiPcpSearchResponse = {
  searched: string;
  results: ApiPcpSearchResultItem[];
  truncated: boolean;
  message: string | null;
};

export async function searchSuperbillPcp(
  appointmentId: string,
  params: PcpSearchParams,
): Promise<PcpSearchResult> {
  const query = new URLSearchParams();

  if (params.npi) {
    query.set("npi", params.npi);
  } else {
    query.set("name", params.name);
  }

  // Always sent: "" means all states, while leaving it out means TX.
  query.set("state", params.state);

  if (params.city) {
    query.set("city", params.city);
  }

  const response = await apiClient.get<ApiPcpSearchResponse>(
    `${API_ENDPOINTS.patients.superbillPcpSearch(appointmentId)}?${query.toString()}`,
  );

  return {
    searched: response.searched,
    results: response.results.map((item) => ({
      npi: item.npi,
      kind: item.kind,
      displayName: item.display_name,
      credential: item.credential,
      specialty: item.specialty,
      phone: item.phone,
      address: item.address,
    })),
    truncated: response.truncated,
    message: response.message,
  };
}
