import { useEffect, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, BookOpen, CalendarDays,
  CheckCircle2, CreditCard, Lightbulb, ShieldCheck, SlidersHorizontal,
  Target, Trophy, X
} from "lucide-react";

const TOUR_STEPS = [
  {
    feature: "Overview",
    title: "What is your credit health right now?",
    icon: Activity,
    what: "See your credit score, card usage, payment status and improvement progress.",
    why: "A quick summary helps you understand what may need attention first.",
    action: "Check your current credit health.",
    page: "Overview",
    target: '[data-tour-target="overview-score"]'
  },
  {
    feature: "Credit Health",
    title: "Understand your financial position.",
    icon: CreditCard,
    what: "Enter your cards, balances, loans and payment history.",
    why: "Your results use the details you enter, not a live credit-bureau connection.",
    action: "Add your credit information.",
    page: "Credit Health",
    target: '[data-tour-target="credit-health-inputs"]'
  },
  {
    feature: "What-If Simulator",
    title: "Explore a money decision before you make it.",
    icon: SlidersHorizontal,
    what: "Try a card repayment scenario and compare your balance and credit utilization.",
    why: "It helps you explore possibilities without promising an exact score change.",
    action: "Try a repayment scenario.",
    page: "What-If Simulator",
    target: '[data-tour-target="simulator-controls"]'
  },
  {
    feature: "Payment Tracker",
    title: "Never miss an important payment.",
    icon: CalendarDays,
    what: "Add card bills, EMIs and due dates, then mark bills as paid.",
    why: "One clear list helps you plan for upcoming and overdue payments.",
    action: "Add your next payment.",
    page: "Payment Tracker",
    target: '[data-tour-target="payment-add"]'
  },
  {
    feature: "Improvement Plan",
    title: "Know what to do next.",
    icon: Target,
    what: "Get practical tasks based on the credit details you have entered.",
    why: "A prioritized plan turns information into manageable steps.",
    action: "Follow your recommended action plan.",
    page: "Improvement Plan",
    target: '[data-tour-target="improvement-tasks"]'
  },
  {
    feature: "Credit Habits",
    title: "Build better financial habits.",
    icon: Trophy,
    what: "Track regular payment, spending and account check-in habits.",
    why: "Small, repeatable actions make it easier to stay organized.",
    action: "Start with one simple habit.",
    page: "Credit Habits",
    target: '[data-tour-target="habit-list"]'
  },
  {
    feature: "Learn",
    title: "Understand credit without complicated language.",
    icon: BookOpen,
    what: "Read short lessons with everyday examples and quick quizzes.",
    why: "You can build confidence with the basics at your own pace.",
    action: "Start with the basics of credit scores.",
    page: "Learn",
    target: '[data-tour-target="learn-lesson"]'
  },
  {
    feature: "AI Coach",
    title: "Get help whenever you need it.",
    icon: Lightbulb,
    what: "Ask questions about scores, payments, loans or financial habits.",
    why: "The Coach can explain unfamiliar terms and guide you step by step.",
    action: "Ask the AI Coach a question.",
    page: "AI Credit Coach",
    target: '[data-tour-target="coach-input"]'
  }
];

export default function GettingStarted({ open, onClose, onFinish, onNavigate }) {
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [targetReady, setTargetReady] = useState(false);
  const current = TOUR_STEPS[step];

  useEffect(() => {
    if (!open || !started) return undefined;

    let attempts = 0;
    let target = null;
    let frameId;

    function locateTarget() {
      target = document.querySelector(current.target);
      if (
        target &&
        target.getClientRects().length > 0 &&
        window.getComputedStyle(target).visibility !== "hidden"
      ) {
        target.classList.add("cw-tour-highlight");
        target.scrollIntoView({ behavior: "smooth", block: "center" });
        setTargetReady(true);
        return;
      }

      if (attempts < 12) {
        attempts += 1;
        frameId = window.requestAnimationFrame(locateTarget);
      } else {
        setTargetReady(false);
      }
    }

    frameId = window.requestAnimationFrame(locateTarget);

    return () => {
      window.cancelAnimationFrame(frameId);
      target?.classList.remove("cw-tour-highlight");
    };
  }, [open, started, current.target]);

  if (!open) return null;

  function startTour() {
    setStep(0);
    setTargetReady(false);
    setStarted(true);
    onNavigate("Overview");
  }

  function navigateToStep(index) {
    const nextStep = TOUR_STEPS[index];
    setStep(index);
    setTargetReady(false);
    onNavigate(nextStep.page);
  }

  async function finishAndGo(page) {
    await onFinish();
    if (page) onNavigate(page);
  }

  if (!started) {
    return (
      <div className="cw-tour-backdrop" role="presentation">
        <section className="cw-tour-dialog cw-welcome-dialog" role="dialog" aria-modal="true" aria-labelledby="cw-tour-title">
          <button className="cw-tour-close" aria-label="Close introduction" onClick={onClose}><X size={20} /></button>
          <div className="cw-welcome">
            <div className="cw-welcome-icon"><ShieldCheck size={30} /></div>
            <span className="eyebrow">YOUR PERSONAL CREDIT GUIDE</span>
            <h1 id="cw-tour-title">Welcome to CreditWise AI</h1>
            <p className="cw-welcome-lead">Your personal guide to understanding, managing, and improving your credit health.</p>
            <p>New to credit? No problem. We'll help you understand your credit score, track your payments, and build better financial habits step by step.</p>
            <div className="cw-welcome-actions">
              <button className="cw-primary" onClick={startTour}>Take a Quick Tour <ArrowRight size={17} /></button>
              <button className="report-secondary-button" onClick={() => finishAndGo("Overview")}>Skip and Go to Dashboard</button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const StepIcon = current.icon;
  const isLastStep = step === TOUR_STEPS.length - 1;

  return (
    <section className="cw-tour-stage" role="dialog" aria-modal="false" aria-labelledby="cw-tour-title">
      <div className="cw-tour-stage-header">
        <span className="cw-tour-progress-label">Step {step + 1} of {TOUR_STEPS.length}</span>
        <button className="cw-tour-stage-close" aria-label="Close tour" onClick={onFinish}><X size={18} /></button>
      </div>
      <div className="cw-tour-progress-track" aria-hidden="true">
        <i style={{ width: `${((step + 1) / TOUR_STEPS.length) * 100}%` }} />
      </div>
      <div className="cw-tour-stage-content" aria-live="polite">
        <div className="cw-tour-stage-feature">
          <span className="cw-tour-stage-icon"><StepIcon size={20} /></span>
          <span className="eyebrow">{current.feature.toUpperCase()}</span>
        </div>
        <h2 id="cw-tour-title">{current.title}</h2>
        <div className="cw-tour-explanation">
          <strong>What it does</strong>
          <p>{current.what}</p>
        </div>
        <div className="cw-tour-explanation">
          <strong>Why it helps</strong>
          <p>{current.why}</p>
        </div>
        <div className="cw-tour-action">
          <CheckCircle2 size={17} />
          <span><strong>Your next step</strong><br />{current.action}</span>
        </div>
        {!targetReady && (
          <p className="cw-tour-target-message" role="status">
            This section is not visible right now. Use Next or Previous to continue the tour.
          </p>
        )}
      </div>
      <div className="cw-tour-stage-footer">
        <button className="cw-tour-text-button" onClick={onFinish}>Skip Tour</button>
        <div>
          <button className="report-secondary-button" disabled={step === 0} onClick={() => navigateToStep(step - 1)}>
            <ArrowLeft size={15} /> Previous
          </button>
          {isLastStep
            ? <button className="cw-primary" onClick={onFinish}>Finish <CheckCircle2 size={16} /></button>
            : <button className="cw-primary" onClick={() => navigateToStep(step + 1)}>Next <ArrowRight size={16} /></button>}
        </div>
      </div>
    </section>
  );
}
