import { useMemo, useState } from "react";
import { CalendarDays, Plus, CheckCircle2, AlertCircle, Pencil, Trash2, X } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";
import { formatAmount, formatDueDate, localDateKey, parseLocalDate, summarizePayments } from "../utils/paymentSummary";

const EMPTY = { name: "", type: "Credit Card", amount: "", dueDate: "", status: "Upcoming" };

export default function PaymentTracker() {
  const { payments, addPayment, updatePayment, deletePayment, showToast } = useWorkspace();
  const [draft, setDraft] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(false);

  const summaries = useMemo(() => summarizePayments(payments), [payments]);

  function startEdit(payment) {
    setEditing(payment.id);
    setDraft({ name: payment.name, type: payment.type, amount: payment.amount, dueDate: payment.dueDate ? localDateKey(payment.dueDate) : "", status: payment.isPaid ? "Paid" : "Upcoming" });
    setOpen(true);
  }

  async function save(e) {
    e.preventDefault();
    if (!draft.name.trim() || !parseLocalDate(draft.dueDate)) return showToast("Enter a payment name and a valid due date.", "error");
    const wasEditing = Boolean(editing);
    try {
      if (editing) await updatePayment(editing, draft);
      else await addPayment(draft);
      setDraft(EMPTY);
      setEditing(null);
      setOpen(false);
      showToast(wasEditing ? "Payment updated." : "Payment added.");
    } catch (err) {
      showToast(err.message || "Could not save payment.", "error");
    }
  }

  async function markPaid(payment) {
    try {
      await updatePayment(payment.id, { status: "Paid" });
      showToast("Marked as paid.");
    } catch (err) {
      showToast(err.message || "Could not update payment.", "error");
    }
  }

  async function removePayment(payment) {
    try {
      await deletePayment(payment.id);
      showToast("Payment deleted.");
    } catch (err) {
      showToast(err.message || "Could not delete payment.", "error");
    }
  }

  const nearest = summaries.nearest;
  const reminder = !nearest
    ? "You're all caught up—there are no unpaid payments."
    : nearest.daysRemaining < 0
      ? `${nearest.name} was due ${Math.abs(nearest.daysRemaining)} day${Math.abs(nearest.daysRemaining) === 1 ? "" : "s"} ago.`
      : nearest.daysRemaining === 0
        ? `${nearest.name}: ${formatAmount(nearest.amount)} is due today.`
        : `Your next payment of ${formatAmount(nearest.amount)} for ${nearest.name} is due in ${nearest.daysRemaining} day${nearest.daysRemaining === 1 ? "" : "s"}.`;
  const paymentGroups = [
    { title: "Overdue", rows: [...summaries.overdue].sort((a, b) => b.daysRemaining - a.daysRemaining) },
    { title: "Due today", rows: summaries.dueToday },
    { title: "Upcoming payments", rows: summaries.upcoming },
    { title: "Check due date", rows: summaries.withoutDueDate },
    { title: "Paid payments", rows: summaries.paid }
  ].filter(group => group.rows.length > 0);

  function renderPayment(payment) {
    return (
        <div className="cw-payment-row" key={payment.rowKey}>
          <div className={`cw-payment-status ${payment.isPaid ? "paid" : payment.status === "Overdue" ? "overdue" : "upcoming"}`}>{payment.isPaid ? <CheckCircle2 size={18}/> : <AlertCircle size={18}/>}</div>
          <div className="cw-payment-main"><strong>{payment.name}</strong><span>{payment.type} · {formatDueDate(payment.dueDate ? localDateKey(payment.dueDate) : "")} · {payment.status}</span></div>
          <strong>{formatAmount(payment.amount)}</strong>
          {!payment.isPaid && payment.id && <button className="report-secondary-button" onClick={() => markPaid(payment)}><CheckCircle2 size={15}/> Mark paid</button>}
          {payment.id && <button className="cw-icon-button" title="Edit payment" aria-label={`Edit ${payment.name}`} onClick={() => startEdit(payment)}><Pencil size={16}/></button>}
          {payment.id && <button className="cw-icon-button" title="Delete payment" aria-label={`Delete ${payment.name}`} onClick={() => removePayment(payment)}><Trash2 size={16}/></button>}
        </div>
    );
  }

  return (
    <div className="analyzer-page">
      <div className="analyzer-heading">
        <div><span className="eyebrow">PAYMENT TRACKER</span><h1>Payments Due</h1><p>Keep one simple list of bills and loan payments.</p></div>
        <button data-tour-target="payment-add" className="cw-primary" onClick={() => { setEditing(null); setDraft(EMPTY); setOpen(true); }}><Plus size={16}/> Add payment</button>
      </div>

      <div className="analyzer-metrics">
        <div className="panel analyzer-metric">
          <div className="analyzer-icon orange"><CalendarDays size={21}/></div>
          <span className="analyzer-label">Due this month</span>
          <strong className="analyzer-value">{formatAmount(summaries.dueThisMonthAmount)}</strong>
          <p>{summaries.dueThisMonth.length} unpaid payment{summaries.dueThisMonth.length === 1 ? "" : "s"}</p>
        </div>
        <div className="panel analyzer-metric">
          <div className="analyzer-icon red"><AlertCircle size={21}/></div>
          <span className="analyzer-label">Overdue</span>
          <strong className="analyzer-value">{summaries.overdue.length} payment{summaries.overdue.length === 1 ? "" : "s"}</strong>
          <p>{formatAmount(summaries.overdueAmount)} overdue</p>
        </div>
      </div>

      <div className={`analyzer-notice ${nearest?.status === "Overdue" ? "payment-reminder-overdue" : ""}`}>
        <CalendarDays size={18}/><span>{reminder}</span>
      </div>

      {open && (
        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="panel-heading"><div><span className="eyebrow">{editing ? "EDIT PAYMENT" : "NEW PAYMENT"}</span><h2>{editing ? "Update payment" : "Add payment"}</h2></div><button className="report-secondary-button" onClick={() => setOpen(false)}><X size={15}/> Close</button></div>
          <form className="cw-form-grid" onSubmit={save}>
            <label><span>Payment name</span><input value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Example: HDFC credit card" required/></label>
            <label><span>Payment type</span><select value={draft.type} onChange={e => setDraft({ ...draft, type: e.target.value })}><option>Credit Card</option><option>Personal Loan</option><option>Education Loan</option><option>Other</option></select></label>
            <label><span>Amount (₹)</span><input type="number" min="0" value={draft.amount} onChange={e => setDraft({ ...draft, amount: e.target.value })} placeholder="5000"/></label>
            <label><span>Due date</span><input type="date" value={draft.dueDate} onChange={e => setDraft({ ...draft, dueDate: e.target.value })} required/></label>
            <div className="cw-form-actions"><button className="cw-primary" type="submit">{editing ? "Save changes" : "Add payment"}</button></div>
          </form>
        </div>
      )}

      <section className="panel">
        <div className="panel-heading"><div><span className="eyebrow">YOUR LIST</span><h2>Payments and payment history</h2></div></div>
        {summaries.records.length === 0 ? (
          <div className="cw-empty"><CalendarDays size={28}/><strong>No payments yet</strong><p>You haven't added any payments yet. Add your first EMI or credit card bill.</p></div>
        ) : (
          <div className="cw-payment-list">{paymentGroups.map(group => (
            <section className="cw-payment-group" key={group.title}>
              <h3>{group.title} <span>({group.rows.length})</span></h3>
              {group.rows.map(renderPayment)}
            </section>
          ))}</div>
        )}
      </section>
    </div>
  );
}
