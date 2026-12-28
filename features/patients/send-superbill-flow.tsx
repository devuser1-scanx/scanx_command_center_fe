// features/patients/send-superbill-flow.tsx

"use client";

import { useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { SuperbillDocumentType } from "@/features/patients/api/patients-api";
import { SendSuperbillDialog } from "@/features/patients/send-superbill-dialog";

type SendSuperbillFlowProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
};

type Stage = "choose" | "confirm-superbill" | "form";

const choiceButtonClasses =
  "flex w-full flex-col items-start gap-1 rounded-xl border border-[#e4ddd0] bg-white px-4 py-3 text-left transition hover:border-[#8b6f47] hover:bg-[#fbfaf7] focus-visible:border-[#8b6f47] focus-visible:outline-none";

/**
 * The "Send Superbill" action: staff first choose between a superbill and
 * an itemized receipt (nothing is preselected), confirm the superbill
 * choice, then fill in the form. Closing any step ends the whole flow.
 */
export function SendSuperbillFlow({
  open,
  onOpenChange,
  appointmentId,
}: SendSuperbillFlowProps) {
  const [stage, setStage] = useState<Stage>("choose");
  const [documentType, setDocumentType] =
    useState<SuperbillDocumentType>("superbill");

  /**
   * Start at the chooser each time the flow opens.
   *
   * Adjusted during render (rather than in a useEffect) per React's
   * guidance for resetting state when a prop changes - see
   * https://react.dev/learn/you-might-not-need-an-effect
   */
  const [wasOpen, setWasOpen] = useState(open);

  if (open !== wasOpen) {
    setWasOpen(open);

    if (open) {
      setStage("choose");
    }
  }

  function closeAll(nextOpen: boolean) {
    if (!nextOpen) {
      onOpenChange(false);
    }
  }

  function openForm(type: SuperbillDocumentType) {
    setDocumentType(type);
    setStage("form");
  }

  return (
    <>
      <Dialog open={open && stage === "choose"} onOpenChange={closeAll}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>What would you like to send?</DialogTitle>
            <DialogDescription>
              Choose the document to email to the patient.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setStage("confirm-superbill")}
              className={choiceButtonClasses}
            >
              <span className="text-sm font-bold text-[#2d2d2d]">
                Send Superbill
              </span>
              <span className="text-xs text-[#777777]">
                For patients referred by a doctor, to claim from their insurer.
              </span>
            </button>

            <button
              type="button"
              onClick={() => openForm("itemized_receipt")}
              className={choiceButtonClasses}
            >
              <span className="text-sm font-bold text-[#2d2d2d]">
                Send Itemized Receipt
              </span>
              <span className="text-xs text-[#777777]">
                For patients without a doctor or doctor&apos;s order.
              </span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={open && stage === "confirm-superbill"}
        onOpenChange={closeAll}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Send a superbill?</DialogTitle>
            <DialogDescription>
              Superbills are for patients referred by a doctor. Before
              continuing, confirm the patient&apos;s primary care provider
              details are correct. If the patient has no doctor or
              doctor&apos;s order, send an itemized receipt instead.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="rounded-md border border-[#e4ddd0] px-4 py-2 text-sm font-semibold text-[#2d2d2d] transition hover:bg-[#f5f1e8]"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={() => openForm("superbill")}
              className="rounded-md bg-[#2563eb] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1d4ed8]"
            >
              Yes, continue
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SendSuperbillDialog
        open={open && stage === "form"}
        onOpenChange={closeAll}
        appointmentId={appointmentId}
        documentType={documentType}
      />
    </>
  );
}
