
import FinancePage from "@/components/finance/FinancePage";
import PaymentBoardPanel from "@/components/finance/PaymentBoardPanel";

export default function FinancePayments() {

  return (
    <FinancePage
      title="Payments."
      lede="Pay what is approved, keep the proof, and see what has gone out."
      path="/app/finance/payments"
      phoneBare
    >
      <PaymentBoardPanel />
    </FinancePage>
  );
}
