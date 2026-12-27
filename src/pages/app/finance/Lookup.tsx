import FinancePage from "@/components/finance/FinancePage";
import LookupPanel from "@/components/finance/LookupPanel";

export default function FinanceLookup() {
  return (
    <FinancePage
      title="Look up."
      lede="Find any money by name, amount, transaction ID or number."
      path="/app/finance/lookup"
    >
      <LookupPanel />
    </FinancePage>
  );
}
