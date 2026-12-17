// features/dashboard/admin/timeline-by-appointment.tsx

"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import { addDays, format, parseISO } from "date-fns";

import type { Clinic } from "@/features/dashboard/admin/api/dashboard-api";
import { ClinicTimelineColumn } from "@/features/dashboard/admin/clinic-timeline-column";
import { TimelineDatePicker } from "@/features/dashboard/admin/timeline-date-picker";

export type {
  TimelineAppointment,
  AppointmentLayout,
} from "@/features/dashboard/admin/timeline-utils";
export {
  computeAppointmentLayout,
  getStatusClasses,
  parseTimeToMinutes,
} from "@/features/dashboard/admin/timeline-utils";

type TimelineByAppointmentProps = {
  clinics: Clinic[];
  /** ISO calendar date (yyyy-MM-dd) currently shown. */
  date: string;
  onDateChange: (isoDate: string) => void;
};

const DAY_HOURS = 24;
const DEFAULT_START_HOUR = 8.5;
const DEFAULT_END_HOUR = 18;
const DEFAULT_HOUR_SPAN = DEFAULT_END_HOUR - DEFAULT_START_HOUR;
const GUTTER_WIDTH_BASE = 56;
const CLINIC_HEADER_HEIGHT_BASE = 36;
const MIN_COLUMN_WIDTH_BASE = 220;
/** Default density never drops below this, so a 30-minute card fits two lines of text. */
const DEFAULT_MIN_PX_PER_HOUR = 80;
const ZOOM_DEFAULT = 1;
const ZOOM_MAX = 2.4;
const ZOOM_STEP = 0.2;
/** Never let zoom-out density fall below this - past it a 30-minute card can't hold a line of text. */
const MIN_READABLE_PX_PER_HOUR = 36;
/** How far the earlier/later buttons move the timeline. */
const SCROLL_STEP_PX = 320;
/** Matches the backend's own fallback (app/services/dashboard.py). */
const FALLBACK_TIME_ZONE = "America/Chicago";

/**
 * Scales the grid's fixed-pixel dimensions (hour height, gutter width,
 * column header, card text) up on very large displays - sizes that read fine
 * on a laptop are thin and hard to read on a wall-mounted 75" 4K panel.
 */
function getScaleForContainerWidth(width: number): number {
  if (width >= 3200) {
    return 1.5;
  }

  if (width >= 2400) {
    return 1.3;
  }

  if (width >= 1800) {
    return 1.15;
  }

  return 1;
}

/**
 * The grid's time axis represents each appointment's own clinic-local
 * time (the backend converts appointment_datetime into clinic.timezone
 * before sending it), not the visitor's browser timezone. The "now" line
 * has to be computed the same way, or it drifts out of alignment with the
 * cards whenever the browser isn't in the clinics' timezone.
 */
function getMinutesSinceMidnightInTimeZone(
  date: Date,
  timeZone: string,
): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const hour = Number(
    parts.find((part) => part.type === "hour")?.value ?? "0",
  );
  const minute = Number(
    parts.find((part) => part.type === "minute")?.value ?? "0",
  );

  return hour * 60 + minute;
}

function formatTimeInTimeZone(
  date: Date,
  timeZone: string,
): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/** en-CA formats as yyyy-MM-dd, matching the ISO calendar date the API expects. */
function getIsoDateInTimeZone(
  date: Date,
  timeZone: string,
): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(
    date,
  );
}

function stepIsoDate(isoDate: string, days: number): string {
  return format(addDays(parseISO(isoDate), days), "yyyy-MM-dd");
}

function formatHour(hour: number): string {
  if (hour === 0) {
    return "12am";
  }

  if (hour === 12) {
    return "Noon";
  }

  return hour > 12 ? `${hour - 12}pm` : `${hour}am`;
}

const HOURS = Array.from({ length: DAY_HOURS }, (_, hour) => hour);

export function TimelineByAppointment({
  clinics,
  date,
  onDateChange,
}: TimelineByAppointmentProps) {
  const scrollRef =
    useRef<HTMLDivElement | null>(null);

  /** Hour at the top of the viewport, kept steady while zooming. */
  const topHourRef = useRef(DEFAULT_START_HOUR);
  /** scrollTop we last set ourselves, so its scroll event isn't read as the user's. */
  const appliedScrollTopRef = useRef(0);

  const [zoom, setZoom] = useState(ZOOM_DEFAULT);
  const [now, setNow] = useState(() => new Date());
  const [containerSize, setContainerSize] = useState({
    width: 0,
    height: 0,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 30_000);

    return () => clearInterval(interval);
  }, []);

  /**
   * Measures the scroll container so the grid can fit whatever screen it's
   * on - from a laptop to a 75" wall display.
   */
  useEffect(() => {
    const element = scrollRef.current;

    if (!element || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];

      if (entry) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  const scale = getScaleForContainerWidth(containerSize.width);
  const gutterWidth = Math.round(GUTTER_WIDTH_BASE * scale);
  const headerHeight = Math.round(
    CLINIC_HEADER_HEIGHT_BASE * scale,
  );
  const minColumnWidth = Math.round(MIN_COLUMN_WIDTH_BASE * scale);

  /**
   * At zoom = 1 (the default), the business-hours window fills the height
   * of the board, unless that would make cards too short to read. The whole
   * day is always rendered, so other hours are a scroll away.
   */
  const basePxPerHour = Math.max(
    DEFAULT_MIN_PX_PER_HOUR * scale,
    (containerSize.height - headerHeight) / DEFAULT_HOUR_SPAN,
  );
  const zoomMin = Math.min(
    ZOOM_DEFAULT,
    (MIN_READABLE_PX_PER_HOUR * scale) / basePxPerHour,
  );
  const clampedZoom = Math.min(
    ZOOM_MAX,
    Math.max(zoomMin, zoom),
  );
  const pxPerHour = basePxPerHour * clampedZoom;
  const contentHeight = DAY_HOURS * pxPerHour;

  useLayoutEffect(() => {
    const element = scrollRef.current;

    if (!element) {
      return;
    }

    element.scrollTop = topHourRef.current * pxPerHour;
    appliedScrollTopRef.current = element.scrollTop;
  }, [pxPerHour]);

  function handleScroll() {
    const element = scrollRef.current;

    if (
      !element ||
      Math.abs(element.scrollTop - appliedScrollTopRef.current) < 1
    ) {
      return;
    }

    topHourRef.current = element.scrollTop / pxPerHour;
  }

  /**
   * The grid's time axis is clinic-local time, not the visitor's browser
   * timezone, so the "now" line has to be computed in the same zone the
   * cards are positioned in. All clinics currently share one timezone;
   * this takes the first one that has it set.
   */
  const clinicTimeZone =
    clinics.find((clinic) => clinic.timezone)?.timezone ??
    FALLBACK_TIME_ZONE;

  const todayIso = getIsoDateInTimeZone(now, clinicTimeZone);
  const isViewingToday = date === todayIso;

  const nowMinutes = getMinutesSinceMidnightInTimeZone(
    now,
    clinicTimeZone,
  );
  const nowTopPx = (nowMinutes / 60) * pxPerHour;

  function goToPreviousDay() {
    onDateChange(stepIsoDate(date, -1));
  }

  function goToNextDay() {
    onDateChange(stepIsoDate(date, 1));
  }

  function goToToday() {
    onDateChange(todayIso);
  }

  function zoomIn() {
    setZoom((current) =>
      Math.min(current + ZOOM_STEP, ZOOM_MAX),
    );
  }

  function zoomOut() {
    setZoom((current) =>
      Math.max(current - ZOOM_STEP, zoomMin),
    );
  }

  function resetZoom() {
    setZoom(ZOOM_DEFAULT);
    topHourRef.current = DEFAULT_START_HOUR;

    scrollRef.current?.scrollTo({
      top: DEFAULT_START_HOUR * basePxPerHour,
      behavior: "smooth",
    });
  }

  function scrollTimeline(
    direction: "earlier" | "later",
  ) {
    scrollRef.current?.scrollBy({
      top:
        direction === "earlier"
          ? -SCROLL_STEP_PX
          : SCROLL_STEP_PX,
      behavior: "smooth",
    });
  }

  useEffect(() => {
    const scrollElement = scrollRef.current;

    if (!scrollElement) {
      return;
    }

    /**
     * React registers onWheel as a passive listener, so calling
     * preventDefault() from a JSX handler can't stop the browser's own
     * Ctrl/Cmd+scroll page-zoom. Attaching a native, non-passive
     * listener here is the only way to actually intercept it.
     */
    function handleNativeWheel(event: WheelEvent) {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }

      event.preventDefault();

      setZoom((current) => {
        const next =
          event.deltaY < 0
            ? current + ZOOM_STEP
            : current - ZOOM_STEP;

        return Math.min(
          ZOOM_MAX,
          Math.max(zoomMin, next),
        );
      });
    }

    scrollElement.addEventListener(
      "wheel",
      handleNativeWheel,
      { passive: false },
    );

    return () =>
      scrollElement.removeEventListener(
        "wheel",
        handleNativeWheel,
      );
  }, [zoomMin]);

  return (
    <section className="rounded-2xl border border-[#e4ddd0] bg-white p-5 shadow-sm 4xl:p-8">
      <div className="mb-4 flex flex-col justify-between gap-3 lg:flex-row lg:items-start 4xl:mb-6">
        <div>
          <h3 className="text-xl font-bold text-[#2d2d2d] 3xl:text-2xl 5xl:text-3xl">
            Timeline by appointment
          </h3>

          <p className="mt-1 text-sm text-[#777777] 3xl:text-base 5xl:text-lg">
            All clinics, 8:30 AM to 6 PM by default — scroll or zoom out to see the full day.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 3xl:gap-3">
          <div className="flex rounded-md border border-[#e4ddd0] bg-[#fbfaf7] p-1">
            <button
              type="button"
              onClick={goToPreviousDay}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#2d2d2d] hover:bg-white 3xl:h-9 3xl:w-9"
              aria-label="Previous day"
            >
              <ChevronLeft className="size-4 3xl:size-5" />
            </button>

            <button
              type="button"
              onClick={goToNextDay}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#2d2d2d] hover:bg-white 3xl:h-9 3xl:w-9"
              aria-label="Next day"
            >
              <ChevronRight className="size-4 3xl:size-5" />
            </button>
          </div>

          <TimelineDatePicker
            value={date}
            onChange={onDateChange}
          />

          {!isViewingToday && (
            <button
              type="button"
              onClick={goToToday}
              className="rounded-md border border-[#e4ddd0] bg-[#fbfaf7] px-3 py-1.5 text-xs font-bold text-[#6f5636] transition hover:border-[#8b6f47] hover:text-[#8b6f47] 3xl:px-4 3xl:py-2 3xl:text-sm"
            >
              Today
            </button>
          )}

          <button
            type="button"
            onClick={() => scrollTimeline("earlier")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#e4ddd0] bg-[#fbfaf7] text-[#2d2d2d] transition hover:border-[#8b6f47] hover:text-[#8b6f47] 3xl:h-11 3xl:w-11"
            aria-label="Show earlier times"
          >
            <ChevronLeft className="size-4 3xl:size-5" />
          </button>

          <button
            type="button"
            onClick={() => scrollTimeline("later")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#e4ddd0] bg-[#fbfaf7] text-[#2d2d2d] transition hover:border-[#8b6f47] hover:text-[#8b6f47] 3xl:h-11 3xl:w-11"
            aria-label="Show later times"
          >
            <ChevronRight className="size-4 3xl:size-5" />
          </button>

          {isViewingToday && (
            <span className="rounded-full bg-[#fff2df] px-3 py-1.5 text-xs font-bold text-[#b45309] 3xl:px-4 3xl:py-2 3xl:text-sm 5xl:text-base">
              Now {formatTimeInTimeZone(now, clinicTimeZone)}
            </span>
          )}

          <div className="flex rounded-md border border-[#e4ddd0] bg-[#fbfaf7] p-1">
            <button
              type="button"
              onClick={zoomOut}
              disabled={clampedZoom <= zoomMin}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#2d2d2d] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 3xl:h-9 3xl:w-9"
              aria-label="Zoom timeline out"
            >
              <Minus className="size-4 3xl:size-5" />
            </button>

            <button
              type="button"
              onClick={resetZoom}
              className="inline-flex h-7 items-center gap-1 rounded px-2 text-xs font-bold text-[#6f5636] hover:bg-white 3xl:h-9 3xl:text-sm"
              aria-label="Reset timeline zoom"
            >
              <RotateCcw className="size-3.5 3xl:size-4" />
              {Math.round(clampedZoom * 100)}%
            </button>

            <button
              type="button"
              onClick={zoomIn}
              disabled={clampedZoom >= ZOOM_MAX}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#2d2d2d] hover:bg-white disabled:cursor-not-allowed disabled:opacity-40 3xl:h-9 3xl:w-9"
              aria-label="Zoom timeline in"
            >
              <Plus className="size-4 3xl:size-5" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-[75vh] min-h-[480px] overflow-auto rounded-xl border border-[#e4ddd0] bg-[#fbfaf7]"
      >
        <div
          className="flex"
          style={{
            minWidth:
              gutterWidth + clinics.length * minColumnWidth,
          }}
        >
          <div
            className="sticky left-0 z-30 shrink-0 border-r border-[#e4ddd0] bg-white"
            style={{ width: gutterWidth }}
          >
            <div
              className="sticky top-0 z-10 flex items-center justify-center border-b border-[#e4ddd0] bg-white text-[#8b6f47]"
              style={{ height: headerHeight }}
            >
              <Clock className="size-4 3xl:size-5" aria-hidden="true" />
            </div>

            <div
              className="relative"
              style={{ height: contentHeight }}
            >
              {HOURS.map((hour) => (
                <span
                  key={hour}
                  className="absolute right-2 whitespace-nowrap pt-0.5 text-xs font-bold text-[#777777] 3xl:text-sm 5xl:text-base"
                  style={{ top: hour * pxPerHour }}
                >
                  {formatHour(hour)}
                </span>
              ))}

              {isViewingToday && (
                <span
                  className="absolute -right-1 size-2.5 -translate-y-1/2 rounded-full bg-[#dc2626]"
                  style={{ top: nowTopPx }}
                />
              )}
            </div>
          </div>

          {clinics.map((clinic) => (
            <div
              key={clinic.id}
              className="flex-1 border-r border-[#e4ddd0] last:border-r-0"
              style={{ minWidth: minColumnWidth }}
            >
              <div
                className="sticky top-0 z-20 flex items-center justify-center border-b border-[#e4ddd0] bg-white px-3"
                style={{ height: headerHeight }}
              >
                <span className="truncate text-sm font-bold text-[#2d2d2d] 3xl:text-base 5xl:text-lg">
                  {clinic.name}
                </span>
              </div>

              <div
                className="relative isolate"
                style={{ height: contentHeight }}
              >
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="pointer-events-none absolute inset-x-0 border-t border-[#e4ddd0]"
                    style={{
                      top: hour * pxPerHour,
                      height: pxPerHour,
                    }}
                  >
                    <div className="h-1/2 border-b border-dotted border-[#e4ddd0]" />
                  </div>
                ))}

                <ClinicTimelineColumn
                  clinic={clinic}
                  date={date}
                  pxPerHour={pxPerHour}
                  scale={scale}
                />

                {isViewingToday && (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-10 h-px bg-[#dc2626]"
                    style={{ top: nowTopPx }}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
