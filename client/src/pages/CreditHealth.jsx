import { useMemo, useState } from "react";
import {
  Activity, CreditCard, Wallet, CalendarCheck,
  TrendingUp, AlertTriangle, ShieldCheck, Info,
  Plus, Trash2, Check, Layers, SearchCheck, ThumbsUp, ThumbsDown
} from "lucide-react";

import { analyzeCreditProfile } from "../utils/creditCalculations";
import { useWorkspace } from "../context/WorkspaceContext";

const EMPTY_PROFILE = {
  cardBalance: 0,
  creditLimit: 0,
  totalPayments: 0,
  onTimePayments: 0,
  creditCards: 0,
  loans: [],
  creditAge: 0,
  recentEnquiries: 0
};

const FACTOR_WEIGHTS = [
  { name: "Payment History", weight: 35, note: "Whether bills and EMIs are paid by their due dates." },
  { name: "Credit Utilization", weight: 30, note: "Share of revolving credit card limit currently used." },
  { name: "Credit History Length", weight: 15, note: "Age of oldest account and overall seasoning." },
  { name: "Credit Mix", weight: 10, note: "Balance between revolving credit (cards) and installment loans." },
  { name: "Recent Enquiries", weight: 10, note: "Hard checks triggered when applying for new credit." }
];

function MetricCard({ icon: Icon, title, value, description, color }) {
  return (
    <div className="panel analyzer-metric">
      <div className={`analyzer-icon ${color}`}>
        <Icon size={21} />
      </div>
      <span className="analyzer-label">{title}</span>
      <strong className="analyzer-value">{value}</strong>
      <p>{description}</p>
    </div>
  );
}

export default function CreditHealth() {
  const { profile: savedProfile, backendConnected, updateProfile, showToast } = useWorkspace();
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [newLoanName, setNewLoanName] = useState("");

  const profile = useMemo(() => {
    if (draft) return draft;
    return {
      cardBalance: savedProfile?.cardBalance ?? EMPTY_PROFILE.cardBalance,
      creditLimit: savedProfile?.creditLimit ?? EMPTY_PROFILE.creditLimit,
      totalPayments: savedProfile?.totalPayments ?? EMPTY_PROFILE.totalPayments,
      onTimePayments: savedProfile?.onTimePayments ?? EMPTY_PROFILE.onTimePayments,
      creditCards: savedProfile?.creditCards ?? EMPTY_PROFILE.creditCards,
      loans: Array.isArray(savedProfile?.loans)
        ? savedProfile.loans
        : EMPTY_PROFILE.loans,
      creditAge: savedProfile?.creditAge ?? EMPTY_PROFILE.creditAge,
      recentEnquiries: savedProfile?.recentEnquiries ?? EMPTY_PROFILE.recentEnquiries
    };
  }, [draft, savedProfile]);

  const dirty = draft !== null;

  const analysis = useMemo(
    () => analyzeCreditProfile(profile),
    [profile]
  );

  const updateField = (field, value) => {
    setDraft(prev => {
      const base = prev || profile;
      return {
        ...base,
        [field]: Math.max(0, Number(value) || 0)
      };
    });
  };

  const updateLoan = (index, field, value) => {
    setDraft(prev => {
      const base = prev || profile;
      return {
        ...base,
        loans: base.loans.map((loan, i) =>
          i === index ? { ...loan, [field]: Math.max(0, Number(value) || 0) } : loan
        )
      };
    });
  };

  const addLoan = () => {
    const trimmed = newLoanName.trim();
    if (!trimmed) return;
    setDraft(prev => {
      const base = prev || profile;
      return {
        ...base,
        loans: [
          ...base.loans,
          { id: `loan_${Date.now()}`, name: trimmed, balance: 0, emi: 0, dueDay: 5 }
        ]
      };
    });
    setNewLoanName("");
  };

  const removeLoan = (index) => {
    setDraft(prev => {
      const base = prev || profile;
      return {
        ...base,
        loans: base.loans.filter((_, i) => i !== index)
      };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({
        ...profile,
        activityLabel: "Credit Health profile updated"
      });
      setDraft(null);
      showToast("Saved to your workspace profile.");
    } catch (err) {
      showToast(err.message || "Could not save profile.", "error");
    } finally {
      setSaving(false);
    }
  };

  const utilizationColor =
    analysis.utilization <= 30 ? "green" :
    analysis.utilization <= 50 ? "orange" : "red";

  const paymentColor =
    analysis.paymentHistory >= 95 ? "green" :
    analysis.paymentHistory >= 80 ? "orange" : "red";

  const creditMixLabel =
    profile.creditCards > 0 && profile.loans.length > 0
      ? "Balanced mix (cards + loans)"
      : profile.creditCards > 0 || profile.loans.length > 0
      ? "Single credit type"
      : "No active accounts listed";
  const hasCreditInfo = Boolean(
    profile.creditLimit ||
    profile.cardBalance ||
    profile.totalPayments ||
    profile.creditCards ||
    profile.loans.length
  );

  const positiveFactors = [];
  const negativeFactors = [];

  if (profile.totalPayments > 0 && analysis.paymentHistory >= 95) {
    positiveFactors.push(`Strong payment history (${analysis.paymentHistory}% on time across ${profile.totalPayments} payments).`);
  } else if (profile.totalPayments > 0 && analysis.paymentHistory < 95) {
    negativeFactors.push(`${profile.totalPayments - profile.onTimePayments} delayed or missed payment(s) recorded (${analysis.paymentHistory}% on-time).`);
  }

  if (profile.creditLimit > 0 && analysis.utilization <= 30) {
    positiveFactors.push(`Utilization is ${analysis.utilization}%, within a commonly suggested ≤30% range.`);
  } else if (profile.creditLimit > 0 && analysis.utilization > 30) {
    negativeFactors.push(`Credit utilization is ${analysis.utilization}%, above the commonly suggested 30% range.`);
  }

  if (profile.creditAge >= 3) {
    positiveFactors.push(`Established credit history length of ${profile.creditAge} years.`);
  } else {
    negativeFactors.push(`Relatively young credit history (${profile.creditAge} years). Seasoning takes consistent time.`);
  }

  if (profile.creditCards > 0 && profile.loans.length > 0) {
    positiveFactors.push(`Diversified credit mix: ${profile.creditCards} card(s) and ${profile.loans.length} loan(s).`);
  } else {
    negativeFactors.push("Limited credit mix — though you should never take unnecessary loans just to diversify.");
  }

  if ((profile.recentEnquiries || 0) <= 1) {
    positiveFactors.push(`Low recent enquiry count (${profile.recentEnquiries || 0}).`);
  } else {
    negativeFactors.push(`${profile.recentEnquiries} recent credit enquiries may signal frequent credit applications.`);
  }

  return (
    <div className="analyzer-page">
      <div className="analyzer-heading">
        <div>
          <span className="eyebrow">CREDIT ANALYSIS</span>
          <h1>Understand your credit health</h1>
          <p>
            Review your financial profile, identify potential risks
            and discover opportunities to improve your credit habits.
          </p>
        </div>
        <div className="analyzer-heading-icon">
          <Activity size={25} />
        </div>
      </div>

      <div className="analyzer-notice">
        <Info size={18} />
        <span>
          Enter your own figures to explore your credit health.
          These calculations are educational indicators, not live CIBIL data or an official bureau score.
        </span>
      </div>

      {!hasCreditInfo && (
        <div className="cw-empty-inline cw-credit-empty">
          <Info size={20} />
          <div><strong>No credit information yet</strong><p>Add your financial details to get a clearer picture of your credit health. You can start with one card or loan.</p></div>
        </div>
      )}

      <div className="cw-terms" aria-label="Credit terms explained">
        <details><summary>Credit utilization</summary><p>How much of your available card limit you are currently using.</p></details>
        <details><summary>Outstanding balance</summary><p>The amount you still need to repay.</p></details>
        <details><summary>EMI</summary><p>A fixed amount you pay every month towards a loan.</p></details>
        <details><summary>Credit enquiry</summary><p>When a lender checks your credit profile after you apply for credit.</p></details>
      </div>

      <div className="analyzer-metrics">
        <MetricCard
          icon={CreditCard}
          title="Credit utilization"
          value={`${analysis.utilization}%`}
          description={analysis.utilizationStatus.label + " utilization"}
          color="orange"
        />
        <MetricCard
          icon={CalendarCheck}
          title="Payment history"
          value={`${analysis.paymentHistory}%`}
          description={`${profile.onTimePayments} of ${profile.totalPayments} payments on time`}
          color="green"
        />
        <MetricCard
          icon={Wallet}
          title="Outstanding debt"
          value={`₹${analysis.outstandingDebt.toLocaleString("en-IN")}`}
          description="Across your listed loans"
          color="blue"
        />
        <MetricCard
          icon={TrendingUp}
          title="Credit history"
          value={`${profile.creditAge} years`}
          description={`${analysis.totalAccounts} active account${analysis.totalAccounts === 1 ? "" : "s"}`}
          color="purple"
        />
      </div>

      <div className="analyzer-columns">
        <section className="panel analyzer-form" data-tour-target="credit-health-inputs">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR FINANCIAL DETAILS</span>
              <h2>Credit profile inputs</h2>
            </div>
            <ShieldCheck color="#16865f" size={23} />
          </div>

          <div className="analyzer-input-group">
            <label>Total credit card limit (₹)</label>
            <input
              type="number"
              min="0"
              value={profile.creditLimit}
              onChange={e => updateField("creditLimit", e.target.value)}
            />
          </div>

          <div className="analyzer-input-group">
            <label title="The amount you still need to repay on your cards.">Current credit card outstanding balance (₹)</label>
            <input
              type="number"
              min="0"
              value={profile.cardBalance}
              onChange={e => updateField("cardBalance", e.target.value)}
            />
          </div>

          <div className="analyzer-input-group">
            <label>Total payments recorded</label>
            <input
              type="number"
              min="0"
              value={profile.totalPayments}
              onChange={e => updateField("totalPayments", e.target.value)}
            />
          </div>

          <div className="analyzer-input-group">
            <label>Payments made on time</label>
            <input
              type="number"
              min="0"
              max={profile.totalPayments}
              value={profile.onTimePayments}
              onChange={e => updateField(
                "onTimePayments",
                Math.min(Number(e.target.value), profile.totalPayments)
              )}
            />
          </div>

          <div className="analyzer-input-group">
            <label>Number of credit cards</label>
            <input
              type="number"
              min="0"
              value={profile.creditCards}
              onChange={e => updateField("creditCards", e.target.value)}
            />
          </div>

          <div className="analyzer-input-group">
            <label>Credit history (years)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={profile.creditAge}
              onChange={e => updateField("creditAge", e.target.value)}
            />
          </div>

          <div className="analyzer-input-group">
            <label title="A credit enquiry is when a lender checks your profile after you apply for credit.">Recent credit enquiries (last 6 months)</label>
            <input
              type="number"
              min="0"
              value={profile.recentEnquiries ?? 0}
              onChange={e => updateField("recentEnquiries", e.target.value)}
            />
          </div>

          <div className="loan-inputs">
            <h3>Outstanding loan balances</h3>
            {profile.loans.map((loan, index) => (
              <div className="cw-loan-row" key={loan.id || `${loan.name}-${index}`}>
                <div className="cw-loan-head">
                  <label>{loan.name}</label>
                  <button
                    type="button"
                    className="cw-icon-action danger"
                    onClick={() => removeLoan(index)}
                    title={`Remove ${loan.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <div className="cw-loan-grid">
                  <div className="analyzer-input-group">
                    <label>Balance (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={loan.balance}
                      onChange={e => updateLoan(index, "balance", e.target.value)}
                    />
                  </div>
                  <div className="analyzer-input-group">
                    <label>Monthly EMI (₹)</label>
                    <input
                      type="number"
                      min="0"
                      value={loan.emi || 0}
                      onChange={e => updateLoan(index, "emi", e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ))}

            <div className="cw-add-loan-bar">
              <input
                type="text"
                placeholder="Add loan (e.g., Car Loan)"
                value={newLoanName}
                onChange={e => setNewLoanName(e.target.value)}
                maxLength={50}
              />
              <button type="button" className="report-secondary-button" onClick={addLoan}>
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div className="cw-form-actions" style={{ justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                className="analyzer-reset"
                type="button"
                onClick={() => setDraft(null)}
                disabled={!dirty}
              >
                Revert changes
              </button>
              <button
                className="analyzer-reset"
                type="button"
                onClick={() => setDraft(EMPTY_PROFILE)}
              >
                Clear fields
              </button>
            </div>
            <button
              className="report-primary-button"
              type="button"
              onClick={handleSave}
              disabled={saving || !backendConnected}
            >
              <Check size={15} /> {saving ? "Saving…" : dirty ? "Save to workspace" : "Saved"}
            </button>
          </div>
        </section>

        <div className="analyzer-results">
          <section className="panel result-panel">
            <span className="eyebrow">CREDIT UTILIZATION</span>
            <h2>Your utilization analysis</h2>

            <div className="result-number">
              {analysis.utilization}%
              <span className={`result-status ${utilizationColor}`}>
                {analysis.utilizationStatus.label}
              </span>
            </div>

            <div className="result-track">
              <div
                className={utilizationColor}
                style={{ width: `${Math.min(analysis.utilization, 100)}%` }}
              />
            </div>

            <div className="result-legend">
              <span>₹{profile.cardBalance.toLocaleString("en-IN")} used</span>
              <span>₹{profile.creditLimit.toLocaleString("en-IN")} limit</span>
            </div>

            <div className="analyzer-insight">
              <AlertTriangle size={19} />
              <div>
                <strong>{analysis.utilizationStatus.label} utilization</strong>
                <p>{analysis.utilizationStatus.message}</p>
              </div>
            </div>
          </section>

          <section className="panel result-panel">
            <span className="eyebrow">PAYMENT BEHAVIOUR</span>
            <h2>Repayment consistency</h2>

            <div className="result-number">
              {analysis.paymentHistory}%
              <span className={`result-status ${paymentColor}`}>
                {analysis.paymentHistory >= 95 ? "Strong" :
                 analysis.paymentHistory >= 80 ? "Moderate" : "Needs attention"}
              </span>
            </div>

            <div className="result-track">
              <div
                className={paymentColor}
                style={{ width: `${analysis.paymentHistory}%` }}
              />
            </div>

            <p className="result-description">
              {profile.onTimePayments} payments were on time out of
              {" "}{profile.totalPayments} recorded payments.
            </p>
          </section>

          <section className="panel result-panel">
            <span className="eyebrow">MIX &amp; ENQUIRIES</span>
            <h2>Credit mix &amp; recent enquiries</h2>
            <div className="cw-mix-grid">
              <div className="cw-mix-box">
                <Layers size={18} color="#16865f" />
                <div>
                  <strong>{creditMixLabel}</strong>
                  <span>{profile.creditCards} credit card(s) · {profile.loans.length} loan(s)</span>
                </div>
              </div>
              <div className="cw-mix-box">
                <SearchCheck size={18} color={(profile.recentEnquiries || 0) <= 1 ? "#16865f" : "#b67a32"} />
                <div>
                  <strong>{profile.recentEnquiries || 0} recent enquir{(profile.recentEnquiries || 0) === 1 ? "y" : "ies"}</strong>
                  <span>{(profile.recentEnquiries || 0) <= 1 ? "Low enquiry pressure" : "Consider spacing new applications"}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="panel result-panel">
            <span className="eyebrow">POSITIVE VS NEGATIVE FACTORS</span>
            <h2>What is helping &amp; what needs work</h2>

            <div className="cw-factors-grid">
              <div>
                <h3 className="cw-factor-title pos"><ThumbsUp size={14} /> Positive factors</h3>
                {positiveFactors.length === 0 ? (
                  <p className="cw-muted-small">Enter your credit details to see positive factors.</p>
                ) : (
                  <ul className="cw-factor-list">
                    {positiveFactors.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="cw-factor-title neg"><ThumbsDown size={14} /> Areas to improve</h3>
                {negativeFactors.length === 0 ? (
                  <p className="cw-muted-small">No immediate risk indicators in your entered data.</p>
                ) : (
                  <ul className="cw-factor-list">
                    {negativeFactors.map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="panel result-panel">
            <span className="eyebrow">PERSONALIZED INSIGHTS</span>
            <h2>What you should focus on</h2>

            <div className="insight-list">
              {analysis.utilization > 30 && (
                <div className="insight-item">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>Review your credit utilization</strong>
                    <p>Consider a manageable repayment plan to reduce outstanding card balances.</p>
                  </div>
                </div>
              )}

              {analysis.paymentHistory < 100 && (
                <div className="insight-item">
                  <CalendarCheck size={18} />
                  <div>
                    <strong>Maintain timely payments</strong>
                    <p>Pay future EMIs and card bills by their due dates.</p>
                  </div>
                </div>
              )}

              {analysis.utilization <= 30 && analysis.paymentHistory === 100 && (
                <div className="insight-item">
                  <ShieldCheck size={18} />
                  <div>
                    <strong>Continue healthy habits</strong>
                    <p>Your entered utilization and payment history look positive. Continue monitoring them.</p>
                  </div>
                </div>
              )}

              {profile.creditLimit === 0 && (
                <div className="insight-item">
                  <Info size={18} />
                  <div>
                    <strong>Credit limit unavailable</strong>
                    <p>Enter a positive credit limit to calculate utilization.</p>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* SCORE BREAKDOWN EDUCATION */}
      <section className="panel cw-breakdown-panel">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">EDUCATIONAL BREAKDOWN</span>
            <h2>How credit scoring factors generally weigh in</h2>
            <p>Illustrative general weighting across typical bureau models — exact CIBIL formulas are proprietary and not publicly disclosed.</p>
          </div>
          <ShieldCheck size={21} color="#16865f" />
        </div>
        <div className="cw-weights-grid">
          {FACTOR_WEIGHTS.map(factor => (
            <div className="cw-weight-item" key={factor.name}>
              <div className="cw-weight-top">
                <strong>{factor.name}</strong>
                <span>~{factor.weight}%</span>
              </div>
              <div className="mini-progress">
                <div className="green" style={{ width: `${factor.weight * 2.2}%` }} />
              </div>
              <p>{factor.note}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
