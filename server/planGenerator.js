const crypto = require("crypto");

function formatINR(value) {
  return "₹" + Math.round(Number(value) || 0).toLocaleString("en-IN");
}

function makeId(prefix) {
  return `${prefix}_${crypto.randomBytes(4).toString("hex")}`;
}

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Generates a personalized, transparent improvement plan from the user's actual credit profile.
 * Never guarantees a bureau score increase.
 */
function generateImprovementPlan(profile, settings = {}) {
  const creditLimit = Math.max(0, Number(profile.creditLimit) || 0);
  const cardBalance = Math.max(0, Number(profile.cardBalance) || 0);
  const totalPayments = Math.max(0, Number(profile.totalPayments) || 0);
  const onTimePayments = Math.min(Math.max(0, Number(profile.onTimePayments) || 0), totalPayments);
  const missedPayments = Math.max(0, totalPayments - onTimePayments);
  const creditAge = Math.max(0, Number(profile.creditAge) || 0);
  const creditCards = Math.max(0, Number(profile.creditCards) || 0);
  const recentEnquiries = Math.max(0, Number(profile.recentEnquiries) || 0);
  const loans = Array.isArray(profile.loans) ? profile.loans : [];
  const totalLoanBalance = loans.reduce((sum, l) => sum + Math.max(0, Number(l.balance) || 0), 0);
  const totalEmi = loans.reduce((sum, l) => sum + Math.max(0, Number(l.emi) || 0), 0);
  const targetUtilization = Math.min(50, Math.max(5, Number(settings?.account?.utilizationGoal) || 30));

  const utilization = creditLimit > 0 ? (cardBalance / creditLimit) * 100 : 0;
  const paymentRate = totalPayments > 0 ? (onTimePayments / totalPayments) * 100 : 100;

  const tasks = [];
  const milestones = [];

  // 1. Utilization-based recommendations
  if (creditLimit > 0 && utilization > targetUtilization) {
    const targetBalance = Math.round((creditLimit * targetUtilization) / 100);
    const amountToReduce = Math.max(0, cardBalance - targetBalance);
    const halfwayBalance = Math.round((creditLimit * Math.min(50, (utilization + targetUtilization) / 2)) / 100);
    const halfwayReduce = Math.max(0, cardBalance - halfwayBalance);

    if (utilization > 50) {
      tasks.push({
        id: makeId("task"),
        title: `Lower credit card balance by ${formatINR(halfwayReduce)}`,
        description: `Create a manageable repayment schedule to move utilization from ${utilization.toFixed(1)}% down toward ${Math.round((halfwayBalance / creditLimit) * 100)}%, without straining your essential expenses.`,
        why: `Your current balance is ${formatINR(cardBalance)} on a ${formatINR(creditLimit)} limit (${utilization.toFixed(1)}% utilization). High utilization is a major credit health drag.`,
        priority: "High",
        timeframe: "This Week",
        category: "Utilization",
        impact: "High educational impact",
        completed: false,
        completedAt: null,
        source: "generated",
        targetDate: addDaysISO(7)
      });
    }

    tasks.push({
      id: makeId("task"),
      title: `Work toward ${targetUtilization}% utilization (${formatINR(targetBalance)} balance)`,
      description: `Plan to reduce revolving card debt by ${formatINR(amountToReduce)} over the next few billing cycles. Pay the full statement balance whenever financially possible.`,
      why: `Keeping utilization at or below ${targetUtilization}% demonstrates lower reliance on revolving credit. Your target is set to ${targetUtilization}% in Settings.`,
      priority: utilization > 50 ? "High" : "Medium",
      timeframe: "Month 1",
      category: "Utilization",
      impact: "High educational impact",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(30)
    });

    milestones.push({
      id: makeId("ms"),
      label: `Week 2–4: Reduce card balance from ${formatINR(cardBalance)} toward ${formatINR(halfwayBalance)}`,
      period: "Weekly",
      targetMetric: `${Math.round((halfwayBalance / creditLimit) * 100)}% utilization`,
      category: "Utilization"
    });
    milestones.push({
      id: makeId("ms"),
      label: `Month 2: Reach ${targetUtilization}% utilization (${formatINR(targetBalance)} remaining)`,
      period: "Monthly",
      targetMetric: `${targetUtilization}% utilization`,
      category: "Utilization"
    });
  } else if (creditLimit > 0) {
    tasks.push({
      id: makeId("task"),
      title: `Keep utilization under ${targetUtilization}% before statement generation`,
      description: `Continue monitoring your balance (${formatINR(cardBalance)} of ${formatINR(creditLimit)}) before your card's monthly statement date.`,
      why: `Your current utilization is ${utilization.toFixed(1)}%, which is already within your ${targetUtilization}% target range.`,
      priority: "Low",
      timeframe: "Ongoing",
      category: "Utilization",
      impact: "Maintenance habit",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(30)
    });
  } else {
    tasks.push({
      id: makeId("task"),
      title: "Add your credit card limit and balance in Credit Health",
      description: "Enter your actual revolving credit card limits and current statement balances so CreditWise can calculate personalized utilization targets.",
      why: "No credit card limit is currently recorded in your profile, so utilization milestones cannot be calculated yet.",
      priority: "Medium",
      timeframe: "This Week",
      category: "Profile",
      impact: "Enables accurate planning",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(3)
    });
  }

  // 2. Payment history recommendations
  if (missedPayments > 0 || paymentRate < 100) {
    tasks.push({
      id: makeId("task"),
      title: "Set up auto-pay or calendar reminders for every due date",
      description: `Enable auto-debit for at least the minimum due on credit cards and keep sufficient balance in your bank account 3 days before each EMI${totalEmi > 0 ? ` (${formatINR(totalEmi)}/month total)` : ""}. Aim to pay the full statement balance to avoid interest.`,
      why: `Your profile shows ${missedPayments} late/missed payment${missedPayments === 1 ? "" : "s"} out of ${totalPayments} recorded payments (${paymentRate.toFixed(1)}% on-time). Payment history carries the largest weight in credit scoring.`,
      priority: "High",
      timeframe: "This Week",
      category: "Payments",
      impact: "Critical habit",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(5)
    });

    milestones.push({
      id: makeId("ms"),
      label: "Month 1: Achieve 100% on-time payments for all cards and EMIs",
      period: "Monthly",
      targetMetric: "0 missed payments",
      category: "Payments"
    });
  } else {
    tasks.push({
      id: makeId("task"),
      title: "Maintain your 100% on-time payment streak",
      description: `Verify upcoming due dates and ensure automatic debits or reminders remain active for all ${creditCards + loans.length} accounts.`,
      why: `All ${totalPayments} recorded payments in your profile are on time. Protecting this streak is the strongest foundation for long-term credit health.`,
      priority: "Medium",
      timeframe: "Ongoing",
      category: "Payments",
      impact: "Protects core factor",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(30)
    });
  }

  // 3. Loan debt & EMI management
  if (loans.length > 0 && totalLoanBalance > 0) {
    const highestLoan = [...loans].sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0))[0];
    tasks.push({
      id: makeId("task"),
      title: `Track monthly EMIs across ${loans.length} active loan${loans.length === 1 ? "" : "s"}`,
      description: `Review your repayment schedule for ${loans.map(l => l.name).join(", ")} (combined balance ${formatINR(totalLoanBalance)}). Check if prepaying high-interest debt fits your emergency-fund budget.`,
      why: `Your largest listed loan is ${highestLoan.name} at ${formatINR(highestLoan.balance)}. Consistent EMI repayment strengthens credit mix and reduces debt load over time.`,
      priority: totalLoanBalance > 100000 ? "Medium" : "Low",
      timeframe: "Month 1",
      category: "Debt",
      impact: "Long-term debt reduction",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(28)
    });
  }

  // 4. Account detail review
  tasks.push({
    id: makeId("task"),
    title: "Review your credit account details",
    description: "Check your listed card and loan balances, repayment details and recent payment activity.",
    why: "Keeping account details current helps you plan repayments and notice discrepancies.",
    priority: missedPayments > 0 || (profile.score && profile.score < 680) ? "High" : "Medium",
    timeframe: "This Week",
    category: "Review",
    impact: "Account awareness",
    completed: false,
    completedAt: null,
    source: "generated",
    targetDate: addDaysISO(10)
  });

  // 5. Recent credit enquiries
  if (recentEnquiries >= 2) {
    tasks.push({
      id: makeId("task"),
      title: "Pause new credit card and loan applications for 3–6 months",
      description: "Avoid applying for multiple credit products simultaneously while your existing accounts season and balances come down.",
      why: `Your profile shows ${recentEnquiries} recent credit enquiries. Frequent hard enquiries can signal credit hunger to lenders.`,
      priority: "High",
      timeframe: "Month 2–3",
      category: "Enquiries",
      impact: "Prevents enquiry drag",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(90)
    });
  } else {
    tasks.push({
      id: makeId("task"),
      title: "Apply for new credit only when genuinely needed",
      description: "Space out credit applications and compare eligibility carefully before authorizing a hard credit bureau check.",
      why: `You currently report ${recentEnquiries} recent enquiry. Keeping hard enquiries low supports a steadier credit profile.`,
      priority: "Low",
      timeframe: "Ongoing",
      category: "Enquiries",
      impact: "Preventive habit",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(60)
    });
  }

  // 6. Credit history length
  if (creditAge < 5 && creditCards > 0) {
    tasks.push({
      id: makeId("task"),
      title: "Keep your oldest no-fee credit card active and in good standing",
      description: "Avoid closing your oldest credit account unnecessarily; make a small planned purchase occasionally and repay it in full.",
      why: `Your credit history length is ${creditAge} years. Closing older accounts can shorten your average history over time and reduce total available limit.`,
      priority: "Medium",
      timeframe: "Month 2–3",
      category: "History",
      impact: "Builds history depth",
      completed: false,
      completedAt: null,
      source: "generated",
      targetDate: addDaysISO(60)
    });
  }

  // Monthly account review and habits
  milestones.push({
    id: makeId("ms"),
    label: "Week 1: Review account details and confirm listed balances",
    period: "Weekly",
    targetMetric: "Account details checked",
    category: "Review"
  });
  milestones.push({
    id: makeId("ms"),
    label: "Month 3: Re-evaluate utilization, payment streak & enquiry count in Credit Health",
    period: "Monthly",
    targetMetric: "Quarterly check-in",
    category: "Review"
  });

  const priorityOrder = { High: 0, Medium: 1, Low: 2 };
  tasks.sort((a, b) => (priorityOrder[a.priority] ?? 3) - (priorityOrder[b.priority] ?? 3));

  return {
    generatedAt: new Date().toISOString(),
    basedOn: {
      score: Number(profile.score) || 0,
      utilization: Number(utilization.toFixed(1)),
      paymentRate: Number(paymentRate.toFixed(1)),
      totalLoanBalance,
      creditAge,
      recentEnquiries,
      targetUtilization
    },
    disclaimer: "Educational action plan generated from your entered profile. Credit score changes depend on lender reporting and bureau models, and cannot be guaranteed.",
    milestones,
    tasks
  };
}

module.exports = { generateImprovementPlan };
