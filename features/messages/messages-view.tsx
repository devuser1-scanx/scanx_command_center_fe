// features/messages/messages-view.tsx

"use client";

import { useCallback, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { CalendarPlus, MessageSquarePlus, PhoneMissed, Send } from "lucide-react";

import { ConfirmDialog } from "@/components/users/confirm-dialog";
import { ChatPanel, NoConversationSelected } from "@/features/messages/components/chat-panel";
import { ConversationList } from "@/features/messages/components/conversation-list";
import {
  conversationTitle,
  patientConversationId,
} from "@/features/messages/components/messages-format";
import {
  GenericSalesCardDialog,
  MissedCallCardDialog,
  NewConversationDialog,
  RcsCardDialog,
} from "@/features/messages/components/message-dialogs";
import { useMessagesActions } from "@/features/messages/hooks/use-messages-actions";
import {
  useConversationMessages,
  useConversations,
} from "@/features/messages/hooks/use-messages-queries";
import { usePatientProfile } from "@/features/patients/hooks/use-patient-profile";
import type { Conversation } from "@/features/messages/types/messages-types";
import { usePermission } from "@/hooks/use-permission";
import { MODULE_PERMISSIONS, PERMISSIONS } from "@/lib/constants/permissions";
import { cn } from "@/lib/utils";

type OpenDialog = "new" | "rcs" | "missed" | "generic" | null;

/**
 * The open conversation is kept in the URL (/messages?conversation=<id>), so
 * links to it - the Google Chat "Open Inbox" button - and the browser's Back
 * button work.
 */
const CONVERSATION_PARAM = "conversation";

/**
 * /messages?patient=<appointment id> (the patient profile's Send Text Message
 * button): opens that patient's conversation if they have one, otherwise the
 * new-conversation form for their number. Only the appointment id is in the
 * address, never the patient's name or number.
 */
const PATIENT_PARAM = "patient";

/** Stands in for a linked conversation that is not among the newest ones listed. */
function conversationStub(id: string): Conversation {
  return {
    id,
    patient_phone: `+${id}`,
    patient_name: null,
    business_phone: null,
    status: "open",
    assigned_to: null,
    last_message: null,
    last_message_at: null,
    created_at: null,
    unread_count: 0,
  };
}

const toolbarButton =
  "inline-flex items-center gap-2 rounded-md border border-[#dddddd] bg-white px-3 py-2 text-xs font-semibold text-[#2d2d2d] transition hover:border-[#8b6f47] hover:text-[#8b6f47]";

/**
 * The Patient Inbox: the patients' conversations on the left, the open one on
 * the right (one at a time on small screens). It shows the same conversations
 * as the standalone Inbox - they are shared - and refreshes every few seconds.
 */
export function MessagesView() {
  const { hasPermission } = usePermission();
  const canSend = hasPermission(PERMISSIONS.MESSAGES_SEND);
  const canSearchPatients = canSend && hasPermission(MODULE_PERMISSIONS.patients);

  const conversationsQuery = useConversations();
  const { remove } = useMessagesActions();

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const patientAppointmentId = searchParams.get(PATIENT_PARAM);
  const patientProfile = usePatientProfile(patientAppointmentId ?? "");
  const patientChatId = patientAppointmentId
    ? patientConversationId(patientProfile.data?.phone)
    : null;
  // Whether that patient already has a conversation (null until known). The
  // conversation's own messages answer it, so an old one that is no longer
  // among the newest listed is still found.
  const patientChat = useConversationMessages(patientChatId);
  const patientHasChat = patientChat.data ? patientChat.data.items.length > 0 : null;
  const activeId =
    patientChatId && patientHasChat
      ? patientChatId
      : searchParams.get(CONVERSATION_PARAM);
  const startingPatientChat =
    patientChatId !== null && patientHasChat === false && patientProfile.data;

  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [toDelete, setToDelete] = useState<Conversation | null>(null);
  const [startWith, setStartWith] = useState<{ phone: string; name: string } | null>(
    null,
  );

  const setActiveId = useCallback(
    (conversationId: string | null) => {
      const params = new URLSearchParams(searchParams.toString());

      // Choosing a conversation ends any "open this patient's chat" request.
      params.delete(PATIENT_PARAM);

      if (conversationId) {
        params.set(CONVERSATION_PARAM, conversationId);
      } else {
        params.delete(CONVERSATION_PARAM);
      }

      const query = params.toString();

      // Next.js keeps useSearchParams in step with the history API, so this
      // switches conversations without a server round-trip.
      window.history.pushState(null, "", query ? `${pathname}?${query}` : pathname);
    },
    [pathname, searchParams],
  );

  const conversations = conversationsQuery.data?.items;
  const active = activeId
    ? (conversations?.find((conversation) => conversation.id === activeId) ??
      (conversations ? conversationStub(activeId) : null))
    : null;

  function openNewConversation() {
    setStartWith(null);
    setDialog("new");
  }

  function dismissPatientRequest() {
    const params = new URLSearchParams(searchParams.toString());

    params.delete(PATIENT_PARAM);

    const query = params.toString();

    // Replaces the entry, so Back does not reopen the form.
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
  }

  function startWithPatient(phone: string, name: string) {
    setStartWith({ phone, name });
    setDialog("new");
  }

  function handleSent(conversationId: string) {
    setDialog(null);
    setActiveId(conversationId);
    toast.success("Message sent.");
  }

  async function confirmDelete() {
    if (!toDelete) {
      return;
    }

    try {
      await remove.mutateAsync(toDelete.id);

      if (activeId === toDelete.id) {
        setActiveId(null);
      }

      toast.success("Conversation deleted.");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setToDelete(null);
    }
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm">
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-[#2d2d2d]">Messages</h2>
          <p className="mt-1 text-sm text-[#777777]">
            Patient text conversations, shared with the Patient Inbox.
          </p>
        </div>

        {canSend ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openNewConversation}
              className="inline-flex items-center gap-2 rounded-md bg-[#8b6f47] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#6f5636]"
            >
              <MessageSquarePlus className="size-4" />
              New conversation
            </button>
            <button type="button" onClick={() => setDialog("rcs")} className={toolbarButton}>
              <Send className="size-4" />
              RCS card
            </button>
            <button type="button" onClick={() => setDialog("missed")} className={toolbarButton}>
              <PhoneMissed className="size-4" />
              Missed call card
            </button>
            <button type="button" onClick={() => setDialog("generic")} className={toolbarButton}>
              <CalendarPlus className="size-4" />
              Generic sales card
            </button>
          </div>
        ) : null}
      </section>

      <section className="flex h-[calc(100dvh-16rem)] min-h-[28rem] overflow-hidden rounded-2xl border border-[#e4ddd0] bg-white shadow-sm">
        <div
          className={cn(
            "min-h-0 w-full shrink-0 border-r border-[#e4ddd0] md:block md:w-80",
            active ? "hidden" : "block",
          )}
        >
          <ConversationList
            conversations={conversations ?? []}
            activeId={activeId}
            search={search}
            loading={conversationsQuery.isLoading}
            error={conversationsQuery.isError ? conversationsQuery.error.message : null}
            canDelete={canSend}
            onSearch={setSearch}
            onSelect={setActiveId}
            onDelete={setToDelete}
            canSearchPatients={canSearchPatients}
            onStartWithPatient={startWithPatient}
          />
        </div>

        <div className={cn("min-h-0 min-w-0 flex-1", active ? "block" : "hidden md:block")}>
          {active ? (
            <ChatPanel
              key={active.id}
              conversation={active}
              canSend={canSend}
              onBack={() => setActiveId(null)}
            />
          ) : (
            <NoConversationSelected />
          )}
        </div>
      </section>

      {dialog === "new" ? (
        <NewConversationDialog
          onClose={() => setDialog(null)}
          onSent={handleSent}
          initialPhone={startWith?.phone}
          patientName={startWith?.name}
        />
      ) : null}
      {startingPatientChat && patientProfile.data ? (
        <NewConversationDialog
          onClose={dismissPatientRequest}
          onSent={handleSent}
          initialPhone={`+${patientChatId}`}
          patientName={patientProfile.data.patient}
        />
      ) : null}
      {dialog === "rcs" ? (
        <RcsCardDialog onClose={() => setDialog(null)} onSent={handleSent} />
      ) : null}
      {dialog === "missed" ? (
        <MissedCallCardDialog onClose={() => setDialog(null)} onSent={handleSent} />
      ) : null}
      {dialog === "generic" ? (
        <GenericSalesCardDialog onClose={() => setDialog(null)} onSent={handleSent} />
      ) : null}

      <ConfirmDialog
        open={toDelete !== null}
        title="Delete this conversation?"
        description={
          toDelete
            ? `The whole conversation with ${conversationTitle(toDelete)} will be deleted for everyone, including in the standalone Patient Inbox. This can't be undone.`
            : ""
        }
        confirmLabel="Delete conversation"
        destructive
        pending={remove.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}