// features/fax-portal/case/prefill-link-dialog.tsx

"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  usePrefillLinkDraft,
  useSendPrefillLink,
} from "@/features/fax-portal/hooks/use-case";
import type { PrefillLinkChoices } from "@/features/fax-portal/types/fax-portal-types";

const FIELD =
  "mt-1 w-full rounded-md border border-[#e4ddd0] px-2 py-1.5 text-sm text-[#2d2d2d] outline-none focus:border-[#8b6f47]";

type PrefillLinkDialogProps = {
  referralId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

/**
 * Confirms texting the patient a personal link. Opening it takes them to the
 * Acuity booking page for their exam and clinic with their details already
 * filled in, so they only choose a date and time.
 */
export function PrefillLinkDialog({
  referralId,
  open,
  onOpenChange,
}: PrefillLinkDialogProps) {
  // Only what the agent changes; the rest comes from the referral.
  const [choices, setChoices] = useState<PrefillLinkChoices>({});
  const draft = usePrefillLinkDraft(referralId, choices, open);
  const send = useSendPrefillLink(referralId);

  async function handleSend() {
    try {
      await send.mutateAsync(choices);
      toast.success("The booking link was texted to the patient.");
      onOpenChange(false);
    } catch {
      // The hook already showed the reason.
    }
  }

  const blocked = draft.data?.blocked_reason ?? null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Send prefill link to patient</DialogTitle>
        </DialogHeader>

        {draft.isPending ? (
          <p role="status" className="py-6 text-center text-sm text-[#6f5636]">
            Preparing the text…
          </p>
        ) : draft.isError ? (
          <p role="alert" className="py-4 text-center text-sm text-[#c0392b]">
            {draft.error.message}
          </p>
        ) : (
          <div className="space-y-3 text-sm text-[#2d2d2d]">
            <p>
              {draft.data.as_card
                ? "The patient gets this as the exam card from the Inbox, with its picture and booking button."
                : "The patient gets this text."}{" "}
              The link first asks whether we may fill in the booking form for
              them: yes opens it filled in, no opens it blank. It expires in 7
              days.
            </p>

            {draft.data.as_card && (
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3">
                <label className="text-xs font-semibold uppercase text-[#999999]">
                  Mr. / Ms.
                  <select
                    value={choices.title ?? draft.data.title ?? ""}
                    onChange={(event) =>
                      setChoices({ ...choices, title: event.target.value })
                    }
                    className={FIELD}
                  >
                    <option value="" disabled>
                      Choose
                    </option>
                    {draft.data.title_options.map((title) => (
                      <option key={title} value={title}>
                        {title}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-xs font-semibold uppercase text-[#999999]">
                  Exam type
                  <select
                    value={choices.exam_key ?? draft.data.exam_key ?? ""}
                    onChange={(event) =>
                      setChoices({ ...choices, exam_key: event.target.value })
                    }
                    className={FIELD}
                  >
                    <option value="" disabled>
                      Choose
                    </option>
                    {draft.data.exam_options.map((exam) => (
                      <option key={exam.key} value={exam.key}>
                        {exam.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="col-span-2 text-xs font-semibold uppercase text-[#999999]">
                  Ordering doctor
                  <input
                    type="text"
                    maxLength={100}
                    value={choices.doctor_name ?? draft.data.doctor_name}
                    onChange={(event) =>
                      setChoices({
                        ...choices,
                        doctor_name: event.target.value,
                      })
                    }
                    placeholder="e.g. Dr. Sarah Johnson"
                    className={`${FIELD} normal-case`}
                  />
                </label>
              </div>
            )}

            <p className="whitespace-pre-wrap rounded-md border border-[#e4ddd0] bg-[#faf8f3] p-3 text-xs leading-relaxed">
              {draft.data.message}
            </p>

            {blocked && (
              <p
                role="alert"
                className="rounded-md bg-[#fcf1dc] px-3 py-2 text-xs text-[#b7791f]"
              >
                {blocked}
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            disabled={send.isPending}
            className="rounded-md border border-[#e4ddd0] px-4 py-2 text-sm font-semibold text-[#2d2d2d] transition hover:bg-[#f5f1e8] disabled:pointer-events-none disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={
              send.isPending ||
              !draft.data ||
              draft.isPlaceholderData ||
              blocked !== null
            }
            className="rounded-md bg-[#2f6fc0] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#265a9e] disabled:pointer-events-none disabled:opacity-50"
          >
            {send.isPending ? "Sending…" : "Send link"}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
