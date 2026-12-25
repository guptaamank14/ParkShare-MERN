export const MIN_BOOKING_MS = 30 * 60 * 1000;
export const MAX_BOOKING_MS = 24 * 60 * 60 * 1000;

export const validateBookingRange = (startValue, endValue, now = Date.now()) => {
  const start = new Date(startValue).getTime();
  const end = new Date(endValue).getTime();
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "Choose valid start and end times.";
  if (start <= now) return "Start time must be in the future.";
  if (end <= start) return "End time must be after start time.";
  if (end - start < MIN_BOOKING_MS) return "Bookings must be at least 30 minutes.";
  if (end - start > MAX_BOOKING_MS) return "Bookings can be up to 24 hours.";
  return "";
};

export const toLocalInputValue = (date = new Date()) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
};

const defaultStart = new Date(Date.now() + 60 * 60_000);
const defaultEnd = new Date(Date.now() + 2 * 60 * 60_000);
export const DEFAULT_START_INPUT = toLocalInputValue(defaultStart);
export const DEFAULT_END_INPUT = toLocalInputValue(defaultEnd);

export const formatDateTime = (date) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date));

export const durationLabel = (start, end) => {
  const minutes = Math.round((new Date(end) - new Date(start)) / 60_000);
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} hr${hours === 1 ? "" : "s"}` : "", remainder ? `${remainder} min` : ""]
    .filter(Boolean)
    .join(" ");
};

export const rupees = (amount) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount ?? 0);
