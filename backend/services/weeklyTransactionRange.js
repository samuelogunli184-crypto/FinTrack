const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function getCalendarDay(value) {
  if (typeof value !== "string") return null;

  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const dayNumber = Math.floor(
    Date.UTC(year, month, day) / DAY_IN_MILLISECONDS
  );
  const date = new Date(dayNumber * DAY_IN_MILLISECONDS);

  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month &&
    date.getUTCDate() === day
    ? dayNumber
    : null;
}

function getWeeklyTransactionRange(asOfDate) {
  const currentEndDay = getCalendarDay(asOfDate);
  if (currentEndDay == null) return null;

  const date = new Date(currentEndDay * DAY_IN_MILLISECONDS);
  const currentStartDay =
    currentEndDay - ((date.getUTCDay() + 6) % 7);
  const previousStartDay = currentStartDay - 7;
  const previousEndDay = currentEndDay - 7;

  return {
    currentStart: new Date(currentStartDay * DAY_IN_MILLISECONDS),
    currentEndExclusive: new Date(
      (currentEndDay + 1) * DAY_IN_MILLISECONDS
    ),
    previousStart: new Date(previousStartDay * DAY_IN_MILLISECONDS),
    previousEndExclusive: new Date(
      (previousEndDay + 1) * DAY_IN_MILLISECONDS
    ),
    queryStart: new Date(previousStartDay * DAY_IN_MILLISECONDS),
    queryEndExclusive: new Date(
      (currentEndDay + 1) * DAY_IN_MILLISECONDS
    ),
  };
}

module.exports = { getCalendarDay, getWeeklyTransactionRange };
