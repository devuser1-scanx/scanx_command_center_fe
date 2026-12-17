// features/dashboard/admin/clinic-timeline-column.tsx

"use client";

import { useMemo } from "react";
import Link from "next/link";

import type { Clinic } from "@/features/dashboard/admin/api/dashboard-api";
import { useDashboardTimeline } from "@/features/dashboard/admin/hooks/use-dashboard-timeline";
import {
  CHECKED_IN_ACCENT_HEX,
  computeAppointmentLayout,
  formatTime12Hour,
  getStatusClasses,
  parseTimeToMinutes,
} from "@/features/dashboard/admin/timeline-utils";
import { cn } from "@/lib/utils";

/** Shortest a card is ever drawn, so it stays readable and clickable when zoomed out. */
const MIN_CARD_HEIGHT_PX_BASE = 18;
/** Below this card height there is only room for the first line. */
const TWO_LINE_CARD_HEIGHT_PX_BASE = 34;
const CARD_GAP_PX = 2;

type ClinicTimelineColumnProps = {
  clinic: Clinic;
  date: string;
  pxPerHour: number;
  /** Scales card sizing up on large displays; see timeline-by-appointment.tsx. */
  scale: number;
};

function formatEndTime(
  time: string,
  durationMinutes: number,
): string {
  const end = parseTimeToMinutes(time) + durationMinutes;
  const hour = Math.floor(end / 60) % 24;
  const minute = end % 60;

  return formatTime12Hour(
    `${hour}:${String(minute).padStart(2, "0")}`,
  );
}

export function ClinicTimelineColumn({
  clinic,
  date,
  pxPerHour,
  scale,
}: ClinicTimelineColumnProps) {
  const timelineQuery = useDashboardTimeline({
    clinicId: clinic.id,
    date,
  });

  const appointments = timelineQuery.data;

  const layout = useMemo(() => {
    const sorted = [...(appointments ?? [])].sort(
      (first, second) =>
        parseTimeToMinutes(first.time) -
        parseTimeToMinutes(second.time),
    );

    return computeAppointmentLayout(sorted);
  }, [appointments]);

  if (timelineQuery.isError) {
    return (
      <p className="sticky top-16 px-3 py-3 text-xs font-semibold text-[#cc3333] 3xl:text-sm">
        Unable to load {clinic.name}&apos;s appointments.
      </p>
    );
  }

  if (timelineQuery.isLoading) {
    return (
      <p className="sticky top-16 px-3 py-3 text-xs text-[#777777] 3xl:text-sm">
        Loading…
      </p>
    );
  }

  return (
    <>
      {layout.map(({ appointment, laneIndex, laneCount }) => {
        const classes = getStatusClasses(appointment.tone);
        // The "Paid" status color already communicates payment on its own;
        // for every other paid appointment (Confirmed, Checked In, ...) show
        // the small dollar marker instead.
        const showPaidMarker =
          appointment.paid && appointment.status !== "Paid";

        const topPx =
          (parseTimeToMinutes(appointment.time) / 60) * pxPerHour;

        const heightPx = Math.max(
          MIN_CARD_HEIGHT_PX_BASE * scale,
          (appointment.durationMinutes / 60) * pxPerHour -
            CARD_GAP_PX,
        );

        const timeRange = `${formatTime12Hour(appointment.time)} - ${formatEndTime(
          appointment.time,
          appointment.durationMinutes,
        )}`;

        return (
          <Link
            key={appointment.id}
            href={`/patients/${encodeURIComponent(appointment.id)}`}
            title={`${appointment.patient}: ${appointment.exam}\n${timeRange}\n${appointment.status}${appointment.paid ? " (paid)" : ""}`}
            className={cn(
              "absolute z-[1] block overflow-hidden rounded-[3px] border border-white/60 px-1.5 text-xs leading-4 transition hover:z-[5] hover:shadow-lg 3xl:text-sm 3xl:leading-5 5xl:text-base 5xl:leading-6",
              classes.card,
              classes.text,
            )}
            style={{
              top: topPx + CARD_GAP_PX / 2,
              height: heightPx,
              left: `calc(${(laneIndex / laneCount) * 100}% + 1px)`,
              width: `calc(${100 / laneCount}% - 2px)`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="min-w-0 truncate">
                <span className="font-bold">
                  {appointment.patient}:
                </span>{" "}
                {appointment.exam}
                <span className="ml-2">{timeRange}</span>
              </p>

              {showPaidMarker && (
                <span
                  className="flex size-3.5 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-extrabold 3xl:size-4 3xl:text-xs"
                  style={{ color: CHECKED_IN_ACCENT_HEX }}
                  title="Paid"
                >
                  $
                </span>
              )}
            </div>

            {heightPx >= TWO_LINE_CARD_HEIGHT_PX_BASE * scale && (
              <p className={cn("truncate", classes.mutedText)}>
                {appointment.status}
              </p>
            )}
          </Link>
        );
      })}
    </>
  );
}
