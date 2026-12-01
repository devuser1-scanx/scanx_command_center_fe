// features/messages/components/message-attachments.tsx

"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, LoaderCircle, Paperclip, Play, RotateCw } from "lucide-react";

import { getAttachment } from "@/features/messages/api/messages-api";
import type { InboxAttachment } from "@/features/messages/types/messages-types";
import { ApiError, normalizeApiError } from "@/lib/api/api-error";
import { cn } from "@/lib/utils";

type Kind = "image" | "pdf" | "audio" | "video" | "file";

/**
 * Kept apart from the Messages queries (["messages", ...]) so the refresh after
 * every send does not download the files again.
 */
const attachmentKey = (conversationId: string, messageId: string, index: number) =>
  ["messages-attachment", conversationId, messageId, index] as const;

/** The kind of file, or null while its type is unknown (older messages). */
function kindOf(contentType: string | null | undefined): Kind | null {
  const type = (contentType ?? "").split(";")[0].trim().toLowerCase();

  if (!type) {
    return null;
  }

  if (type.startsWith("image/")) {
    return "image";
  }

  if (type === "application/pdf") {
    return "pdf";
  }

  if (type.startsWith("audio/")) {
    return "audio";
  }

  if (type.startsWith("video/")) {
    return "video";
  }

  return "file";
}

const EXTENSIONS: Record<Kind, string> = {
  image: "",
  pdf: ".pdf",
  audio: "",
  video: "",
  file: "",
};

function fileName(index: number, kind: Kind, blob: Blob | undefined): string {
  const subtype = (blob?.type ?? "").split("/")[1]?.split(";")[0];
  const extension =
    EXTENSIONS[kind] ||
    (subtype && /^[a-z0-9.+-]{1,10}$/.test(subtype) && subtype !== "octet-stream"
      ? `.${subtype === "jpeg" ? "jpg" : subtype}`
      : "");

  return `attachment-${index + 1}${extension}`;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

type MessageAttachmentsProps = {
  conversationId: string;
  messageId: string;
  media: InboxAttachment[];
};

/** The files a patient sent with one message, shown inside its bubble. */
export function MessageAttachments({
  conversationId,
  messageId,
  media,
}: MessageAttachmentsProps) {
  return (
    <div className="flex flex-col gap-2">
      {media.map((attachment) => (
        <AttachmentItem
          key={attachment.index}
          conversationId={conversationId}
          messageId={messageId}
          attachment={attachment}
        />
      ))}
    </div>
  );
}

function AttachmentItem({
  conversationId,
  messageId,
  attachment,
}: {
  conversationId: string;
  messageId: string;
  attachment: InboxAttachment;
}) {
  const queryClient = useQueryClient();
  const known = kindOf(attachment.content_type);
  // Videos and other files load when asked for; the rest (and files of an
  // unknown type, to find out what they are) as soon as they are shown.
  const [requested, setRequested] = useState(false);
  const loadNow = (known !== "video" && known !== "file") || requested;
  const queryKey = attachmentKey(conversationId, messageId, attachment.index);

  async function load(): Promise<Blob> {
    try {
      return await getAttachment(conversationId, messageId, attachment.index);
    } catch (error) {
      throw normalizeApiError(error, "Unable to load the attachment.");
    }
  }

  const query = useQuery<Blob, Error>({
    queryKey,
    queryFn: load,
    enabled: loadNow,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    // Too large, or gone: asking again will not help.
    retry: (count, error) =>
      !(error instanceof ApiError && [404, 413].includes(error.status ?? 0)) && count < 1,
  });

  const blob = query.data;
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);

  useEffect(() => {
    return () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [url]);

  const kind: Kind = known ?? kindOf(blob?.type) ?? "file";
  const name = fileName(attachment.index, kind, blob);

  async function download() {
    try {
      saveBlob(await queryClient.fetchQuery({ queryKey, queryFn: load, staleTime: Infinity }), name);
    } catch {
      // The error shows below (the query holds it).
      setRequested(true);
    }
  }

  if (query.isError) {
    const tooLarge = query.error instanceof ApiError && query.error.status === 413;

    return (
      <FileCard icon={<Paperclip className="size-4" />} title="Attachment">
        <span className="text-xs text-[#cc3333]">{query.error.message}</span>
        {!tooLarge ? (
          <CardButton onClick={() => void query.refetch()}>
            <RotateCw className="size-3.5" />
            Try again
          </CardButton>
        ) : null}
      </FileCard>
    );
  }

  if (loadNow && !url) {
    return (
      <div className="flex h-16 w-48 items-center justify-center gap-2 rounded-lg bg-[#f5f1e8] text-xs text-[#777777]">
        <LoaderCircle className="size-4 animate-spin" />
        Loading attachment…
      </div>
    );
  }

  if (kind === "image" && url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" title="Open full size">
        {/* A blob from the API: next/image cannot optimize it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt="Image sent by the patient"
          className="max-h-60 max-w-full rounded-lg border border-[#e4ddd0] object-contain"
        />
      </a>
    );
  }

  if (kind === "audio" && url) {
    return <audio controls src={url} className="w-64 max-w-full" />;
  }

  if (kind === "video") {
    return url ? (
      <video controls src={url} className="max-h-72 max-w-full rounded-lg" />
    ) : (
      <FileCard icon={<Play className="size-4" />} title="Video">
        <CardButton onClick={() => setRequested(true)}>
          <Play className="size-3.5" />
          Load video
        </CardButton>
      </FileCard>
    );
  }

  if (kind === "pdf" && url) {
    return (
      <FileCard icon={<FileText className="size-4" />} title="PDF document">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-semibold text-[#8b6f47] hover:underline"
        >
          Open
        </a>
        <CardButton onClick={() => void download()}>
          <Download className="size-3.5" />
          Download
        </CardButton>
      </FileCard>
    );
  }

  // Any other file is only ever downloaded, never opened in the page.
  return (
    <FileCard icon={<Paperclip className="size-4" />} title="File">
      <CardButton onClick={() => void download()} disabled={query.isFetching}>
        {query.isFetching ? (
          <LoaderCircle className="size-3.5 animate-spin" />
        ) : (
          <Download className="size-3.5" />
        )}
        Download
      </CardButton>
    </FileCard>
  );
}

function FileCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-48 items-center gap-3 rounded-lg border border-[#e4ddd0] bg-[#faf7f0] px-3 py-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-white text-[#8b6f47]">
        {icon}
      </span>
      <span className="shrink-0 text-sm font-semibold text-[#2d2d2d]">{title}</span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 gap-y-1">
        {children}
      </span>
    </div>
  );
}

function CardButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex items-center gap-1 text-xs font-semibold text-[#8b6f47] hover:underline",
        "disabled:cursor-not-allowed disabled:opacity-60",
      )}
    >
      {children}
    </button>
  );
}