const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const UNAVAILABLE = { message: "No previous data", direction: null, tone: "neutral" };

function getCalendarDay(year, month, day) {
  return Math.floor(Date.UTC(year, month, day) / DAY_IN_MILLISECONDS);
}

function getValidatedCalendarDay(year, month, day) {
  const calendarDay = getCalendarDay(year, month, day);
  const check = new Date(calendarDay * DAY_IN_MILLISECONDS);

  return check.getUTCFullYear() === year &&
    check.getUTCMonth() === month &&
    check.getUTCDate() === day
    ? calendarDay
    : null;
}

function getWeekPeriods(now) {
  const currentEnd = getCalendarDay(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const currentStart = currentEnd - ((now.getDay() + 6) % 7);

  return {
    currentStart,
    currentEnd,
    previousStart: currentStart - 7,
    previousEnd: currentEnd - 7,
  };
}

function getTransactionDate(transaction) {
  const value = transaction.date;
  if (value == null || value === "") return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return getCalendarDay(
      value.getFullYear(),
      value.getMonth(),
      value.getDate()
    );
  }

  if (typeof value === "string") {
    const calendarDate = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (calendarDate) {
      const [, year, month, day] = calendarDate;
      const calendarDay = getValidatedCalendarDay(
        Number(year),
        Number(month) - 1,
        Number(day)
      );
      if (calendarDay == null) return null;
      if (value.length > 10 && Number.isNaN(new Date(value).getTime())) {
        return null;
      }
      return calendarDay;
    }
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : getCalendarDay(date.getFullYear(), date.getMonth(), date.getDate());
}

function unavailableResult(message = UNAVAILABLE.message) {
  return {
    balance: { ...UNAVAILABLE },
    income: { ...UNAVAILABLE, message },
    expenses: { ...UNAVAILABLE, message },
    cashflow: { ...UNAVAILABLE, message },
  };
}

function getComparison(
  currentValue,
  previousValue,
  favorableUp = true,
  isValid = true
) {
  if (!isValid) {
    return {
      message: "Invalid transaction data",
      direction: null,
      tone: "neutral",
    };
  }

  if (currentValue === 0 && previousValue === 0) {
    return { message: "No activity", direction: null, tone: "neutral" };
  }

  if (currentValue === previousValue) {
    return { percentage: 0, direction: "neutral", tone: "neutral" };
  }

  if (previousValue === 0) {
    return {
      message: currentValue === 0 ? "No activity" : "New activity",
      direction: null,
      tone: favorableUp === (currentValue > 0) ? "positive" : "negative",
    };
  }

  const percentage =
    ((currentValue - previousValue) / Math.abs(previousValue)) * 100;

  if (!Number.isFinite(percentage)) return { ...UNAVAILABLE };

  const increased = percentage > 0;
  const favorable = increased === favorableUp;

  return {
    percentage,
    direction: increased ? "up" : "down",
    tone: favorable ? "positive" : "negative",
  };
}

export function getWeeklyPerformance(
  transactions,
  now = new Date(),
  { status = "loaded" } = {}
) {
  if (status === "loading") return unavailableResult("Loading data");
  if (status === "error") return unavailableResult("Unable to load data");
  if (
    status !== "loaded" ||
    !Array.isArray(transactions) ||
    !(now instanceof Date) ||
    Number.isNaN(now.getTime())
  ) {
    return unavailableResult();
  }

  const { currentStart, currentEnd, previousStart, previousEnd } =
    getWeekPeriods(now);
  const periods = {
    current: { income: 0, expenses: 0 },
    previous: { income: 0, expenses: 0 },
  };
  let hasInvalidTransaction = false;

  transactions.forEach((transaction) => {
    if (!transaction || typeof transaction !== "object") {
      hasInvalidTransaction = true;
      return;
    }

    const date = getTransactionDate(transaction);
    const amount =
      transaction.amount == null ? Number.NaN : Number(transaction.amount);

    if (
      date == null ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !["income", "expense"].includes(transaction.type)
    ) {
      hasInvalidTransaction = true;
      return;
    }

    let period;
    if (date >= currentStart && date <= currentEnd) {
      period = periods.current;
    } else if (date >= previousStart && date <= previousEnd) {
      period = periods.previous;
    }

    if (!period) return;

    const type = transaction.type === "income" ? "income" : "expenses";
    const total = period[type] + amount;
    if (!Number.isFinite(total)) {
      hasInvalidTransaction = true;
      return;
    }

    period[type] = total;
  });

  const currentCashflow = periods.current.income - periods.current.expenses;
  const previousCashflow = periods.previous.income - periods.previous.expenses;
  const isValid = !hasInvalidTransaction;

  return {
    balance: { ...UNAVAILABLE },
    income: getComparison(
      periods.current.income,
      periods.previous.income,
      true,
      isValid
    ),
    expenses: getComparison(
      periods.current.expenses,
      periods.previous.expenses,
      false,
      isValid
    ),
    cashflow: getComparison(
      currentCashflow,
      previousCashflow,
      true,
      isValid
    ),
  };
}
