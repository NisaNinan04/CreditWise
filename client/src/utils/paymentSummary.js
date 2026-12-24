const DAY_MS = 24 * 60 * 60 * 1000;

export function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseLocalDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
    ? date
    : null;
}

export function formatAmount(amount) {
  return `₹${Number(amount || 0).toLocaleString("en-IN")}`;
}

export function formatDueDate(value) {
  const date = parseLocalDate(value);
  return date
    ? date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "Due date unavailable";
}

function dayNumber(date) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
}

export function summarizePayments(payments, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const seenIds = new Set();
  const records = (Array.isArray(payments) ? payments : [])
    .filter(payment => {
      if (!payment || typeof payment !== "object") return false;
      if (!payment.id) return true;
      if (seenIds.has(payment.id)) return false;
      seenIds.add(payment.id);
      return true;
    })
    .map((payment, index) => {
      const dueDate = parseLocalDate(payment.dueDate);
      const isPaid = String(payment.status || "").toLowerCase() === "paid";
      const daysRemaining = dueDate ? dayNumber(dueDate) - dayNumber(today) : null;
      return {
        ...payment,
        rowKey: payment.id || `${payment.name || "payment"}-${payment.dueDate || "no-date"}-${index}`,
        dueDate,
        isPaid,
        daysRemaining,
        status: isPaid ? "Paid" : daysRemaining === null ? "Date unavailable" : daysRemaining < 0 ? "Overdue" : daysRemaining === 0 ? "Due today" : "Upcoming"
      };
    });

  const unpaid = records.filter(payment => !payment.isPaid);
  const dueThisMonth = unpaid.filter(payment =>
    payment.dueDate &&
    payment.dueDate.getFullYear() === today.getFullYear() &&
    payment.dueDate.getMonth() === today.getMonth()
  );
  const overdue = unpaid.filter(payment => payment.daysRemaining !== null && payment.daysRemaining < 0);
  const upcoming = unpaid
    .filter(payment => payment.daysRemaining !== null && payment.daysRemaining > 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);
  const nearest = [...unpaid]
    .filter(payment => payment.daysRemaining !== null)
    .sort((a, b) => Math.abs(a.daysRemaining) - Math.abs(b.daysRemaining) || a.daysRemaining - b.daysRemaining)[0] || null;

  return {
    records,
    unpaid,
    dueThisMonth,
    dueThisMonthAmount: dueThisMonth.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0),
    overdue,
    overdueAmount: overdue.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0),
    upcoming,
    nearest,
    dueToday: unpaid.filter(payment => payment.daysRemaining === 0),
    withoutDueDate: unpaid.filter(payment => payment.daysRemaining === null),
    paid: records.filter(payment => payment.isPaid)
  };
}
