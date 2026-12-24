
export function calculateUtilization(balance, creditLimit) {
  if (creditLimit <= 0) return 0;

  return Number(((balance / creditLimit) * 100).toFixed(2));
}

export function calculatePaymentHistory(totalPayments, onTimePayments) {
  if (totalPayments <= 0) return 0;

  const validPayments = Math.min(
    Math.max(0, onTimePayments),
    totalPayments
  );

  return Number(
    ((validPayments / totalPayments) * 100).toFixed(2)
  );
}

export function calculateOutstandingDebt(loans) {
  return loans.reduce(
    (total, loan) => total + Math.max(0, Number(loan.balance) || 0),
    0
  );
}

export function getUtilizationStatus(utilization) {
  if (utilization <= 10) return {
    label: "Low",
    message: "Your credit utilization is relatively low.",
    color: "green"
  };

  if (utilization <= 30) return {
    label: "Moderate",
    message: "Your utilization is within a commonly suggested range.",
    color: "green"
  };

  if (utilization <= 50) return {
    label: "Elevated",
    message: "Consider reducing your outstanding credit balance.",
    color: "orange"
  };

  return {
    label: "High",
    message: "High utilization may negatively affect your credit profile.",
    color: "red"
  };
}

export function analyzeCreditProfile(profile) {
  const utilization = calculateUtilization(
    profile.cardBalance,
    profile.creditLimit
  );

  const paymentHistory = calculatePaymentHistory(
    profile.totalPayments,
    profile.onTimePayments
  );

  const outstandingDebt = calculateOutstandingDebt(profile.loans);

  return {
    utilization,
    paymentHistory,
    outstandingDebt,
    utilizationStatus: getUtilizationStatus(utilization),
    totalAccounts: profile.loans.length + profile.creditCards
  };
}
