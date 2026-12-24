import { useState } from "react";
import { BookOpen, CheckCircle2, Circle } from "lucide-react";
import { useWorkspace } from "../context/WorkspaceContext";

const lessons = [
  { id:"score", title:"What is a credit score?", text:"A credit score is a number that helps lenders judge how carefully you have handled credit in the past.", example:"A score of 620 means the lender may ask for more checks. A higher score can make approval easier.", quiz:"Which can help build a score?", options:["Paying dues on time","Ignoring bills","Taking many loans"], answer:0, explanation:"Regular on-time payments show that you can repay responsibly." },
  { id:"importance", title:"Why is a good credit score important?", text:"A stronger score can make loans and cards easier to qualify for, with better terms.", example:"Two people may borrow ₹1 lakh; the person with the stronger profile may receive a lower interest offer.", quiz:"Why does a score matter?", options:["It is only for banks","It helps lenders judge past repayment","It changes every day"], answer:1, explanation:"Lenders use credit history and scores as one of several decision signals." },
  { id:"cards", title:"How do credit cards work?", text:"A card lets you buy now and pay later. Your card statement lists the amount due and the due date.", example:"If you spend ₹5,000, a bill is created. Paying on time avoids late fees.", quiz:"What happens if you miss the due date?", options:["Nothing changes","A fee or late marker may apply","The card limit doubles"], answer:1, explanation:"Missing a card payment can add fees and a late-payment record." },
  { id:"utilization", title:"What is credit utilization?", text:"It shows how much of your card limit you are using.", example:"A ₹40,000 limit with ₹10,000 spent means 25% utilization.", quiz:"What is ₹10,000 used from ₹40,000?", options:["10%","25%","50%"], answer:1, explanation:"₹10,000 ÷ ₹40,000 × 100 = 25%." },
  { id:"missed", title:"What happens when you miss a payment?", text:"A missed payment can lead to fees and may affect your repayment history.", example:"If an EMI of ₹3,000 is missed, it may increase the balance and hurt the repayment record.", quiz:"What is the safest response?", options:["Ignore it","Pay as soon as possible and check with the lender","Apply for another card"], answer:1, explanation:"Contact the lender quickly and keep proof that you paid." },
  { id:"emi", title:"What are EMIs?", text:"An EMI is a fixed monthly amount paid for a loan until it is cleared.", example:"A ₹50,000 loan can have a monthly EMI of ₹4,700 for a set period.", quiz:"What does an EMI usually include?", options:["Repayment and interest","Only a penalty","Only a credit score"], answer:0, explanation:"EMI payments usually include part of the loan balance and interest." },
  { id:"report", title:"What is credit history?", text:"Credit history is a record of how long you have used credit and how regularly you have repaid it.", example:"Paying your card and loan bills on time helps show steady repayment over time.", quiz:"Which action can support a healthy credit history?", options:["Ignoring due dates","Making payments on time","Applying for many loans"], answer:1, explanation:"Regular on-time payments help build a positive repayment record." },
  { id:"improve", title:"How can I improve my credit score?", text:"The reliable habits are paying on time, lowering card usage and keeping applications limited.", example:"Paying ₹5,000 off a ₹20,000 card balance lowers usage from 25% to 0% for that card.", quiz:"Which habit is helpful?", options:["Paying dues on time","Missing minimum dues","Applying for many cards"], answer:0, explanation:"No result is guaranteed, but on-time payments are a strong foundation." },
  { id:"enquiries", title:"What are credit enquiries?", text:"An enquiry happens when a lender checks your credit while deciding whether to approve an application.", example:"Applying for two loans in one week creates more checks than applying for one.", quiz:"What should you avoid?", options:["Checking your own credit","Many unnecessary applications","Paying bills"], answer:1, explanation:"Applying only when needed helps keep hard enquiry activity lower." },
  { id:"habits", title:"Good and bad financial habits", text:"Good habits are regular reviews and payments. Bad habits are using too much credit or missing dues.", example:"Budget ₹3,000 for bills before spending the rest on optional purchases.", quiz:"Which is a good habit?", options:["Using the full card limit","Avoiding due dates","Paying bills on time"], answer:2, explanation:"On-time payments protect the repayment record." }
];

export default function Learn() {
  const { learningProgress, updateLearningProgress, showToast } = useWorkspace();
  const [active, setActive] = useState(lessons[0]);
  const [answer, setAnswer] = useState(null);
  const progressMap = Object.fromEntries((learningProgress || []).map(p => [p.lessonId, p]));
  const completedCount = lessons.filter(l => progressMap[l.id]?.completed).length;

  async function submitQuiz() {
    if (answer === null) return showToast("Choose one answer.", "error");
    const passed = answer === active.answer;
    if (passed) {
      await updateLearningProgress(active.id, { completed: true, quizPassed: true, quizAnswer: String(answer) });
      showToast("Lesson completed.");
    }
  }

  return (
    <div className="analyzer-page">
      <div className="analyzer-heading"><div><span className="eyebrow">LEARN</span><h1>Credit basics</h1><p>Short lessons for beginners. {completedCount} of 10 lessons completed.</p></div><div className="analyzer-heading-icon"><BookOpen size={25}/></div></div>
      <div className="learn-layout">
        <aside className="panel learn-list">
          {lessons.map((lesson, index) => <button key={lesson.id} className={active.id === lesson.id ? "learn-active" : ""} onClick={() => { setActive(lesson); setAnswer(null); }}>
            {progressMap[lesson.id]?.completed ? <CheckCircle2 size={17}/> : <Circle size={17}/>}<span>{index + 1}. {lesson.title}</span>
          </button>)}
        </aside>
        <section className="panel learn-lesson" data-tour-target="learn-lesson">
          <span className="eyebrow">SHORT LESSON</span><h2>{active.title}</h2><p>{active.text}</p>
          <div className="analyzer-notice"><strong>Example:</strong><span>{active.example}</span></div>
          <h3>Quick quiz</h3><p>{active.quiz}</p>
          <div className="cw-quiz-options">{active.options.map((option, index) => <button key={option} className={answer === index ? "selected" : ""} onClick={() => setAnswer(index)}>{option}</button>)}</div>
          {answer !== null && <div className={answer === active.answer ? "cw-inline-success" : "cw-inline-error"}>{answer === active.answer ? "Correct. " : "Not quite. "} {active.explanation}</div>}
          <button className="cw-primary" type="button" onClick={submitQuiz}>Complete lesson</button>
        </section>
      </div>
    </div>
  );
}
