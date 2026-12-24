import { useMemo, useState } from "react";
import {
  SlidersHorizontal, CreditCard, TrendingDown, TrendingUp,
  Sparkles, ArrowRight, ShieldCheck, Info, RotateCcw, CalendarCheck, Wallet, Search
} from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

function formatCurrency(value) {
  return "₹" + Number(value).toLocaleString("en-IN");
}

function UtilizationBar({ value, label, variant }) {
  return (
    <div className="simulation-bar-group">
      <div className="simulation-bar-heading">
        <span>{label}</span>
        <strong>{value.toFixed(1)}%</strong>
      </div>
      <div className="simulation-bar-track">
        <div
          className={`simulation-bar-fill ${variant}`}
          style={{ width: `${Math.min(value, 100)}%` }}
        />
      </div>
    </div>
  );
}

export default function WhatIfSimulator() {
  const { profile, showToast } = useWorkspace();
  const [limitOverride, setLimitOverride] = useState(null);
  const [balanceOverride, setBalanceOverride] = useState(null);
  const [repaymentOverride, setRepaymentOverride] = useState(null);

  const creditLimit = limitOverride !== null ? limitOverride : Math.max(0, Number(profile?.creditLimit) || 0);
  const balance = balanceOverride !== null
    ? Math.min(balanceOverride, creditLimit || balanceOverride)
    : Math.min(Math.max(0, Number(profile?.cardBalance) || 0), creditLimit || Math.max(0, Number(profile?.cardBalance) || 0));
  const repayment = repaymentOverride !== null
    ? Math.min(repaymentOverride, balance)
    : Math.round(balance * 0.25);

  const setCreditLimit = (valOrFn) => {
    setLimitOverride(prev => {
      const current = prev !== null ? prev : Math.max(0, Number(profile?.creditLimit) || 0);
      return typeof valOrFn === "function" ? valOrFn(current) : valOrFn;
    });
  };
  const setBalance = (valOrFn) => {
    setBalanceOverride(prev => {
      const current = prev !== null ? prev : Math.max(0, Number(profile?.cardBalance) || 0);
      return typeof valOrFn === "function" ? valOrFn(current) : valOrFn;
    });
  };
  const setRepayment = (valOrFn) => {
    setRepaymentOverride(prev => {
      const current = prev !== null ? prev : Math.round(balance * 0.25);
      return typeof valOrFn === "function" ? valOrFn(current) : valOrFn;
    });
  };

  // Additional holistic what-if factors (transparent directional estimate only)
  const [paymentBehavior, setPaymentBehavior] = useState("ontime");
  const [loanRepayment, setLoanRepayment] = useState(0);
  const [newEnquiries, setNewEnquiries] = useState(0);

  const totalLoanBalance = useMemo(
    () => (profile?.loans || []).reduce((sum, l) => sum + (Number(l.balance) || 0), 0),
    [profile?.loans]
  );

  const simulation = useMemo(() => {
    const safeBalance = Math.min(balance, creditLimit);
    const remainingBalance = Math.max(0, safeBalance - repayment);

    const currentUtilization =
      creditLimit > 0 ? (safeBalance / creditLimit) * 100 : 0;

    const newUtilization =
      creditLimit > 0 ? (remainingBalance / creditLimit) * 100 : 0;

    // Transparent, rule-based directional estimate (never a guaranteed bureau score change)
    let estimatedLow = 0;
    let estimatedHigh = 0;
    const drivers = [];

    const utilDrop = currentUtilization - newUtilization;
    if (utilDrop >= 40) {
      estimatedLow += 15;
      estimatedHigh += 35;
      drivers.push("Large drop in credit card utilization (strongly supportive factor).");
    } else if (utilDrop >= 20) {
      estimatedLow += 8;
      estimatedHigh += 20;
      drivers.push("Meaningful utilization reduction across revolving credit.");
    } else if (utilDrop >= 5) {
      estimatedLow += 3;
      estimatedHigh += 10;
      drivers.push("Modest utilization improvement.");
    }

    if (paymentBehavior === "ontime") {
      estimatedLow += 5;
      estimatedHigh += 15;
      drivers.push("Consistent on-time payments over upcoming billing cycles.");
    } else if (paymentBehavior === "late1") {
      estimatedLow -= 45;
      estimatedHigh -= 20;
      drivers.push("A single 30+ DPD late payment can meaningfully hurt credit health.");
    } else if (paymentBehavior === "missed2") {
      estimatedLow -= 85;
      estimatedHigh -= 45;
      drivers.push("Multiple missed payments create severe negative payment-history impact.");
    }

    if (loanRepayment >= 50000) {
      estimatedLow += 5;
      estimatedHigh += 12;
      drivers.push("Substantial loan principal repayment reduces overall debt load.");
    } else if (loanRepayment >= 15000) {
      estimatedLow += 2;
      estimatedHigh += 6;
      drivers.push("Extra loan repayment gradually lowers outstanding balance.");
    }

    if (newEnquiries > 0) {
      estimatedLow -= newEnquiries * 8;
      estimatedHigh -= newEnquiries * 3;
      drivers.push(`${newEnquiries} new credit application${newEnquiries === 1 ? "" : "s"} may add short-term enquiry pressure.`);
    }

    const sentiment =
      estimatedHigh > 0 && estimatedLow >= 0 ? "positive" :
      estimatedHigh < 0 ? "negative" : "mixed";

    return {
      currentUtilization,
      newUtilization,
      remainingBalance,
      reduction: currentUtilization - newUtilization,
      repayment,
      estimatedLow,
      estimatedHigh,
      sentiment,
      drivers
    };
  }, [creditLimit, balance, repayment, paymentBehavior, loanRepayment, newEnquiries]);

  // Dynamic quick-repayment options derived from the user's current balance
  const scenarios = useMemo(() => {
    if (balance <= 0) return [];
    const percents = [0.1, 0.25, 0.5, 0.75];
    const amounts = percents.map(pct => {
      const raw = balance * pct;
      const step = raw >= 10000 ? 1000 : 100;
      return Math.max(step, Math.min(balance, Math.round(raw / step) * step));
    });
    return [...new Set(amounts)].sort((a, b) => a - b);
  }, [balance]);

  const loadFromProfile = () => {
    setLimitOverride(null);
    setBalanceOverride(null);
    setRepaymentOverride(null);
    showToast("Synced with your current workspace profile.");
  };

  const reset = () => {
    setLimitOverride(null);
    setBalanceOverride(null);
    setRepaymentOverride(null);
    setPaymentBehavior("ontime");
    setLoanRepayment(0);
    setNewEnquiries(0);
  };

  const guidance =
    simulation.newUtilization <= 10
      ? "Your simulated utilization is low. Continue monitoring your balances and paying on time."
      : simulation.newUtilization <= 30
      ? "Your simulated utilization is within a commonly suggested range. Maintaining this habit may support healthier credit management."
      : simulation.newUtilization <= 50
      ? "Your simulated utilization is still elevated. Consider a repayment amount that fits your monthly budget."
      : "Your simulated utilization remains high. Explore a manageable repayment plan rather than stretching your finances.";

  const rangeLabel =
    simulation.estimatedLow === simulation.estimatedHigh
      ? `${simulation.estimatedLow > 0 ? "+" : ""}${simulation.estimatedLow} pts`
      : `${simulation.estimatedLow > 0 ? "+" : ""}${simulation.estimatedLow} to ${simulation.estimatedHigh > 0 ? "+" : ""}${simulation.estimatedHigh} pts`;

  return (
    <div className="simulator-page">
      <div className="simulator-page-heading">
        <div>
          <span className="eyebrow">INTERACTIVE CREDIT TOOL</span>
          <h1>What-If Simulator</h1>
          <p>
            Explore different repayment scenarios and understand how
            they change your credit utilization and overall credit-health outlook.
          </p>
        </div>

        <div className="simulator-heading-icon">
          <SlidersHorizontal size={25} />
        </div>
      </div>

      <div className="simulation-notice">
        <Info size={18} />
        <p>
          This tool simulates utilization directly and shows transparent, educational directional estimates
          for other behaviours. Actual CIBIL scores depend on proprietary bureau models and cannot be guaranteed.
        </p>
      </div>

      <div className="simulator-main-grid">
        <section className="panel simulation-controls" data-tour-target="simulator-controls">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CUSTOMIZE YOUR SCENARIO</span>
              <h2>Your credit details</h2>
            </div>
            <button type="button" className="report-secondary-button" onClick={loadFromProfile}>
              Load my profile
            </button>
          </div>

          <div className="simulation-input">
            <label>Total credit limit</label>
            <div className="simulation-input-wrap">
              <span>₹</span>
              <input
                type="number"
                min="1"
                value={creditLimit}
                onChange={(e) => {
                  const value = Math.max(1, Number(e.target.value) || 1);
                  setCreditLimit(value);
                  setBalance(prev => Math.min(prev, value));
                }}
              />
            </div>
          </div>

          <div className="simulation-input">
            <label>Current outstanding balance</label>
            <div className="simulation-input-wrap">
              <span>₹</span>
              <input
                type="number"
                min="0"
                max={creditLimit}
                value={balance}
                onChange={(e) => {
                  const value = Math.max(
                    0,
                    Math.min(creditLimit, Number(e.target.value) || 0)
                  );
                  setBalance(value);
                  setRepayment(prev => Math.min(prev, value));
                }}
              />
            </div>
          </div>

          <div className="repayment-selector">
            <div className="repayment-heading">
              <div>
                <span className="eyebrow">EXPERIMENT WITH REPAYMENT</span>
                <h3>How much would you repay?</h3>
              </div>
              <div className="repayment-amount">
                {formatCurrency(repayment)}
              </div>
            </div>

            <input
              className="repayment-range"
              type="range"
              min="0"
              max={Math.max(balance, 1)}
              step="1000"
              value={Math.min(repayment, balance)}
              onChange={(e) => setRepayment(Number(e.target.value))}
              disabled={balance === 0}
            />

            <div className="range-labels">
              <span>₹0</span>
              <span>{formatCurrency(balance)}</span>
            </div>

            <div className="scenario-shortcuts">
              <span>Quick scenarios</span>
              <div className="scenario-buttons">
                {scenarios.length === 0 ? (
                  <span className="cw-muted-small">Enter a balance above ₹0 to view quick scenarios.</span>
                ) : (
                  scenarios.map(amount => (
                    <button
                      key={amount}
                      className={repayment === amount ? "scenario-selected" : ""}
                      onClick={() => setRepayment(amount)}
                    >
                      {amount >= 1000 ? `₹${(amount / 1000).toFixed(amount % 1000 === 0 ? 0 : 1)}k` : `₹${amount}`}
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          <button className="simulation-reset" onClick={reset}>
            <RotateCcw size={15} /> Reset simulation
          </button>
        </section>

        <section className="panel simulation-results">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">YOUR SIMULATED RESULTS</span>
              <h2>Before vs. after</h2>
            </div>
            <Sparkles color="#16865f" size={22} />
          </div>

          <div className="simulation-comparison">
            <div className="comparison-card">
              <span>BEFORE REPAYMENT</span>
              <strong>{simulation.currentUtilization.toFixed(1)}%</strong>
              <p>{formatCurrency(balance)} outstanding</p>
            </div>

            <div className="comparison-arrow">
              <ArrowRight size={23} />
            </div>

            <div className="comparison-card after">
              <span>AFTER REPAYMENT</span>
              <strong>{simulation.newUtilization.toFixed(1)}%</strong>
              <p>{formatCurrency(simulation.remainingBalance)} remaining</p>
            </div>
          </div>

          <div className="simulation-bars">
            <UtilizationBar
              value={simulation.currentUtilization}
              label="Current utilization"
              variant="before"
            />
            <UtilizationBar
              value={simulation.newUtilization}
              label="Simulated utilization"
              variant="after"
            />
          </div>

          <div className="simulation-summary">
            <div>
              <span>Simulated repayment</span>
              <strong>{formatCurrency(simulation.repayment)}</strong>
            </div>
            <div>
              <span>Utilization reduction</span>
              <strong className="reduction-value">
                {simulation.reduction.toFixed(1)} percentage points
              </strong>
            </div>
          </div>

          <div className="simulation-insight">
            <div className="insight-symbol">
              <TrendingDown size={20} />
            </div>
            <div>
              <strong>Your simulation insight</strong>
              <p>{guidance}</p>
            </div>
          </div>
        </section>
      </div>

      {/* EXTENDED BEHAVIOUR SIMULATOR */}
      <section className="panel cw-extended-sim">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">BEHAVIOUR SCENARIOS (ESTIMATE ONLY)</span>
            <h2>Explore payment, loan &amp; enquiry impact</h2>
            <p>Combine repayment with payment habits and new credit applications to see an illustrative directional range.</p>
          </div>
          <CreditCard color="#16865f" size={22} />
        </div>

        <div className="cw-sim-extra-grid">
          <div className="cw-sim-extra-controls">
            <div className="analyzer-input-group">
              <label><CalendarCheck size={14} style={{ verticalAlign: "middle" }} /> Upcoming payment behaviour</label>
              <select
                value={paymentBehavior}
                onChange={e => setPaymentBehavior(e.target.value)}
              >
                <option value="ontime">Pay all bills &amp; EMIs on time</option>
                <option value="late1">1 delayed payment (30+ days past due)</option>
                <option value="missed2">2+ missed payments / EMIs</option>
              </select>
            </div>

            <div className="analyzer-input-group">
              <label><Wallet size={14} style={{ verticalAlign: "middle" }} /> Extra loan repayment (₹) {totalLoanBalance > 0 ? `· Listed debt: ${formatCurrency(totalLoanBalance)}` : ""}</label>
              <input
                type="number"
                min="0"
                step="5000"
                value={loanRepayment}
                onChange={e => setLoanRepayment(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>

            <div className="analyzer-input-group">
              <label><Search size={14} style={{ verticalAlign: "middle" }} /> New credit applications / hard enquiries</label>
              <input
                type="range"
                min="0"
                max="5"
                step="1"
                value={newEnquiries}
                onChange={e => setNewEnquiries(Number(e.target.value))}
                style={{ accentColor: "#15966b" }}
              />
              <div className="range-labels">
                <span>0 enquiries</span>
                <strong>{newEnquiries} planned</strong>
                <span>5 enquiries</span>
              </div>
            </div>
          </div>

          <div className={`cw-directional-box ${simulation.sentiment}`}>
            <span className="eyebrow">ILLUSTRATIVE DIRECTIONAL RANGE</span>
            <div className="cw-directional-value">
              {simulation.sentiment === "negative" ? <TrendingDown size={24} /> : <TrendingUp size={24} />}
              <strong>{rangeLabel}</strong>
            </div>
            <p className="cw-muted-small">
              Not a guaranteed CIBIL score change. Actual impact varies by bureau history, credit age and lender reporting cycle.
            </p>
            <ul className="cw-driver-list">
              {simulation.drivers.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="panel simulation-education">
        <div className="panel-heading">
          <div>
            <span className="eyebrow">LEARN AS YOU EXPLORE</span>
            <h2>Understanding credit utilization</h2>
          </div>
          <ShieldCheck color="#16865f" size={22} />
        </div>

        <div className="education-grid">
          <div>
            <strong>What is utilization?</strong>
            <p>
              It is the percentage of your available revolving credit
              that you are currently using.
            </p>
          </div>
          <div>
            <strong>Why does it matter?</strong>
            <p>
              Credit utilization is an important factor considered
              in many credit scoring models.
            </p>
          </div>
          <div>
            <strong>What can you do?</strong>
            <p>
              Track your balances, make payments on time and avoid
              taking on repayments you cannot comfortably afford.
            </p>
          </div>
        </div>
      </section>

      <div className="simulation-disclaimer">
        <ShieldCheck size={15} />
        <span>
          CreditWise educational simulator. No actual payments are made.
          No credit score increase is guaranteed.
        </span>
      </div>
    </div>
  );
}
