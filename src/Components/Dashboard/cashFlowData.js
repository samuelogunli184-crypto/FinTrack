const DAY_MS = 24 * 60 * 60 * 1000;
export const CASH_FLOW_INTERVALS = [
  { value: "days", label: "Days" },
  { value: "weeks", label: "Weeks" },
  { value: "months", label: "Months" },
  { value: "years", label: "Years" },
];

const RANGE_OPTIONS = {
  days: [
    { value: "today", label: "Today" },
    { value: "last7days", label: "Last 7 days" },
    { value: "last30days", label: "Last 30 days" },
    { value: "thisMonth", label: "This month" },
  ],
  weeks: [
    { value: "thisWeek", label: "This week" },
    { value: "previousWeek", label: "Previous week" },
    { value: "last6weeks", label: "Last 6 weeks" },
    { value: "last12weeks", label: "Last 12 weeks" },
  ],
  months: [
    { value: "thisMonth", label: "This month · weeks" },
    { value: "last6months", label: "Last 6 months" },
    { value: "last12months", label: "Last 12 months" },
    { value: "chooseMonth", label: "Choose month…" },
  ],
  years: [
    { value: "thisYear", label: "This year · months" },
    { value: "last5years", label: "Last 5 years" },
    { value: "chooseYear", label: "Choose year…" },
  ],
};

export function getCashFlowRangeOptions(interval) {
  return RANGE_OPTIONS[interval] || RANGE_OPTIONS.months;
}

function dayNumber(year, month, day) {
  return Math.floor(Date.UTC(year, month, day) / DAY_MS);
}

function dateFromDayNumber(day) {
  const date = new Date(day * DAY_MS);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() };
}

function getTransactionDay(transaction) {
  const value = transaction?.date;
  if (value == null || value === "") return null;

  if (typeof value === "string") {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]) - 1;
      const day = Number(match[3]);
      const result = dayNumber(year, month, day);
      const check = dateFromDayNumber(result);
      if (check.year !== year || check.month !== month || check.day !== day) {
        return null;
      }
      return result;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : dayNumber(date.getFullYear(), date.getMonth(), date.getDate());
}

function mondayOf(day) {
  const date = new Date(day * DAY_MS);
  return day - ((date.getUTCDay() + 6) % 7);
}

function formatDay(day, options = { month: "short", day: "numeric" }) {
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(day * DAY_MS));
}

function formatWeekdayDay(day) {
  const date = dateFromDayNumber(day);
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "UTC",
  }).format(new Date(day * DAY_MS));
  return `${weekday} ${date.day}`;
}

function formatRange(start, end) {
  return `${formatDay(start)} – ${formatDay(end, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })}`;
}

function monthValueToParts(value, fallback) {
  const match = typeof value === "string" && value.match(/^(\d{4})-(\d{2})$/);
  if (!match) return fallback;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  if (month < 0 || month > 11) return fallback;
  return { year, month };
}

function getPeriod(interval, range, today, selectedMonth, selectedYear) {
  const current = dateFromDayNumber(today);
  const currentMonday = mondayOf(today);
  if (range === "today") return { start: today, end: today, group: "day" };
  if (range === "last7days") return { start: today - 6, end: today, group: "day" };
  if (range === "last30days") return { start: today - 29, end: today, group: "day" };
  if (range === "thisMonth" && interval === "days") {
    return { start: dayNumber(current.year, current.month, 1), end: today, group: "day" };
  }
  if (range === "thisWeek") {
    return { start: currentMonday, end: today, group: "day" };
  }
  if (range === "previousWeek") {
    return { start: currentMonday - 7, end: currentMonday - 1, group: "day" };
  }
  if (range === "last6weeks" || range === "last12weeks") {
    const count = range === "last6weeks" ? 6 : 12;
    return { start: currentMonday - (count - 1) * 7, end: today, group: "week" };
  }
  if (range === "thisMonth" && interval === "months") {
    return {
      start: dayNumber(current.year, current.month, 1),
      end: today,
      group: "week",
    };
  }
  if (range === "chooseMonth") {
    const parts = monthValueToParts(selectedMonth, current);
    const start = dayNumber(parts.year, parts.month, 1);
    const end = Math.min(dayNumber(parts.year, parts.month + 1, 0), today);
    return { start, end, group: "week" };
  }
  if (range === "last6months" || range === "last12months") {
    const count = range === "last6months" ? 6 : 12;
    const start = dayNumber(current.year, current.month - count + 1, 1);
    return {
      start,
      end: today,
      group: "month",
    };
  }
  if (range === "thisYear" && interval === "years") {
    return {
      start: dayNumber(current.year, 0, 1),
      end: today,
      group: "month",
    };
  }
  if (range === "chooseYear") {
    const year = Number.isInteger(selectedYear) && selectedYear >= 1900
      ? Math.min(selectedYear, current.year)
      : current.year;
    const end = dayNumber(year, 11, 31);
    return {
      start: dayNumber(year, 0, 1),
      end: Math.min(end, today),
      group: "month",
    };
  }
  if (range === "last5years") {
    return {
      start: dayNumber(current.year - 4, 0, 1),
      end: today,
      group: "year",
    };
  }
  return {
    start: dayNumber(current.year, current.month - 5, 1),
    end: today,
    group: "month",
  };
}

function makeGroups(period) {
  const groups = [];
  if (period.group === "day") {
    for (let day = period.start; day <= period.end; day += 1) {
      groups.push({
        key: `day-${day}`,
        start: day,
        end: day,
        label: formatWeekdayDay(day),
        fullLabel: formatDay(day, {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
      });
    }
  } else if (period.group === "week") {
    let start = mondayOf(period.start);
    while (start <= period.end) {
      const end = start + 6;
      const visibleStart = Math.max(start, period.start);
      const visibleEnd = Math.min(end, period.end);
      groups.push({
        key: `week-${start}`,
        start: visibleStart,
        end: visibleEnd,
        label: formatDay(visibleStart, { month: "short", day: "numeric" }),
        fullLabel: `${formatDay(visibleStart, {
          month: "long",
          day: "numeric",
          year: "numeric",
        })} – ${formatDay(visibleEnd, {
          month: "long",
          day: "numeric",
          year: "numeric",
        })}`,
      });
      start += 7;
    }
  } else if (period.group === "month") {
    const first = dateFromDayNumber(period.start);
    const last = dateFromDayNumber(period.end);
    let year = first.year;
    let month = first.month;
    while (year < last.year || (year === last.year && month <= last.month)) {
      const start = dayNumber(year, month, 1);
      const end = dayNumber(year, month + 1, 0);
      groups.push({
        key: `month-${year}-${month}`,
        start: Math.max(start, period.start),
        end: Math.min(end, period.end),
        label: new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" })
          .format(new Date(start * DAY_MS)),
        fullLabel: new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
          .format(new Date(start * DAY_MS)),
      });
      month += 1;
      if (month === 12) {
        month = 0;
        year += 1;
      }
    }
  } else {
    const firstYear = dateFromDayNumber(period.start).year;
    const lastYear = dateFromDayNumber(period.end).year;
    for (let year = firstYear; year <= lastYear; year += 1) {
      groups.push({
        key: `year-${year}`,
        start: Math.max(dayNumber(year, 0, 1), period.start),
        end: Math.min(dayNumber(year, 11, 31), period.end),
        label: String(year),
        fullLabel: String(year),
      });
    }
  }
  return groups;
}

function niceCeiling(value) {
  if (!(value > 0) || !Number.isFinite(value)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const fraction = value / magnitude;
  const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return niceFraction * magnitude;
}

function formatAxisValue(value) {
  if (value === 0) return "₦0";
  const absolute = Math.abs(value);
  if (absolute >= 1_000_000) {
    return `₦${Number((value / 1_000_000).toPrecision(2))}m`;
  }
  if (absolute >= 1_000) {
    return `₦${Number((value / 1_000).toPrecision(2))}k`;
  }
  return `₦${Number(value.toPrecision(2)).toLocaleString("en-NG")}`;
}

export function getCashFlowData({
  transactions = [],
  interval = "months",
  range = "last6months",
  selectedMonth,
  selectedYear,
  now = new Date(),
} = {}) {
  const today = dayNumber(now.getFullYear(), now.getMonth(), now.getDate());
  const period = getPeriod(interval, range, today, selectedMonth, selectedYear);
  const points = makeGroups(period).map((group) => ({
    ...group,
    income: 0,
    expense: 0,
  }));

  if (Array.isArray(transactions)) {
    transactions.forEach((transaction) => {
      const day = getTransactionDay(transaction);
      const amount = transaction?.amount == null ? Number.NaN : Number(transaction.amount);
      if (
        day == null ||
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !["income", "expense"].includes(transaction.type)
      ) {
        return;
      }
      const point = points.find((item) => day >= item.start && day <= item.end);
      if (point) point[transaction.type] += amount;
    });
  }

  const income = points.reduce((sum, point) => sum + point.income, 0);
  const expenses = points.reduce((sum, point) => sum + point.expense, 0);
  const highestValue = Math.max(
    0,
    ...points.flatMap((point) => [point.income, point.expense])
  );
  const tickStep = niceCeiling((highestValue > 0 ? highestValue * 1.15 : 4) / 4);
  const axisMaximum = tickStep * 4;
  const ticks = Array.from({ length: 5 }, (_, index) => {
    const value = Number((tickStep * index).toPrecision(12));
    return { value, label: formatAxisValue(value) };
  });

  const label = range === "thisWeek" || range === "previousWeek"
    ? formatRange(period.start, period.end)
    : formatRange(period.start, period.end);

  return {
    points,
    income,
    expenses,
    axisMaximum,
    ticks,
    hasActivity: income > 0 || expenses > 0,
    rangeLabel: label,
  };
}
