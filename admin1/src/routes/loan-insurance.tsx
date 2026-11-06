import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { DataTable, Column } from "@/components/admin/DataTable";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { format } from "date-fns";

export const Route = createFileRoute("/loan-insurance")({
  head: () => ({ meta: [{ title: "Loan & Insurance — needs2u Admin" }, { name: "description", content: "Partner leads submitted through the Loan and Insurance Facilitation forms." }] }),
  component: LoanInsurance,
});

const loanCols: Column<any>[] = [
  { key: "partnerName", label: "Partner" },
  { key: "partnerPhone", label: "Phone", mono: true },
  { key: "loanType", label: "Loan Type", status: true },
  { key: "desiredAmount", label: "Amount Requested", mono: true, className: "text-right" },
  { key: "tenurePreferenceMonths", label: "Tenure (mo.)", mono: true, className: "text-right" },
  { key: "monthlyIncome", label: "Monthly Income", mono: true, className: "text-right" },
  { key: "existingLoansEmi", label: "Existing EMI", mono: true, className: "text-right" },
  { key: "bankName", label: "Bank" },
  { key: "bankAccountHolderName", label: "Account Holder" },
  { key: "accountNumber", label: "Account No.", mono: true },
  { key: "ifscCode", label: "IFSC", mono: true },
  { key: "status", label: "Status", status: true },
  { key: "createdAt", label: "Submitted", mono: true },
];

const insuranceCols: Column<any>[] = [
  { key: "partnerName", label: "Partner" },
  { key: "partnerPhone", label: "Phone", mono: true },
  { key: "insuranceType", label: "Insurance Type", status: true },
  { key: "nomineeName", label: "Nominee" },
  { key: "nomineeRelation", label: "Relation" },
  { key: "nomineePhone", label: "Nominee Phone", mono: true },
  { key: "declarationNotes", label: "Declaration Notes" },
  { key: "status", label: "Status", status: true },
  { key: "createdAt", label: "Submitted", mono: true },
];

function LoanInsurance() {
  const { data: rawLoans = [], isLoading: loansLoading } = useQuery({
    queryKey: ["loan-applications"],
    queryFn: api.getLoanApplications,
  });
  const { data: rawInsurance = [], isLoading: insuranceLoading } = useQuery({
    queryKey: ["insurance-applications"],
    queryFn: api.getInsuranceApplications,
  });

  const loanRows = rawLoans.map((l: any) => ({
    ...l,
    partnerName: l.worker?.name || "—",
    partnerPhone: l.worker?.phone || "—",
    desiredAmount: `₹${Number(l.desiredAmount || 0).toLocaleString("en-IN")}`,
    tenurePreferenceMonths: l.tenurePreferenceMonths ?? "—",
    monthlyIncome: l.monthlyIncome ? `₹${Number(l.monthlyIncome).toLocaleString("en-IN")}` : "—",
    existingLoansEmi: l.existingLoansEmi ? `₹${Number(l.existingLoansEmi).toLocaleString("en-IN")}` : "—",
    bankName: l.bankName || "—",
    bankAccountHolderName: l.bankAccountHolderName || "—",
    accountNumber: l.accountNumber || "—",
    ifscCode: l.ifscCode || "—",
    createdAt: format(new Date(l.createdAt), "dd MMM yyyy, HH:mm"),
  }));

  const insuranceRows = rawInsurance.map((i: any) => ({
    ...i,
    partnerName: i.worker?.name || "—",
    partnerPhone: i.worker?.phone || "—",
    nomineeName: i.nomineeName || "—",
    nomineeRelation: i.nomineeRelation || "—",
    nomineePhone: i.nomineePhone || "—",
    declarationNotes: i.declarationNotes || "—",
    createdAt: format(new Date(i.createdAt), "dd MMM yyyy, HH:mm"),
  }));

  return (
    <AdminShell>
      <PageHeader
        title="Loan & Insurance Facilitation"
        description="Partner leads submitted through the in-app Loan and Insurance Application forms. Needs2U is a lead-generation bridge only — these are shared with lending/insurance partners, not processed here."
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={loansLoading} label="Loan Leads" value={rawLoans.length.toString()} delta="" trend="up" />
          <KpiCard loading={loansLoading} label="Loan Amount Requested (Total)" value={`₹${rawLoans.reduce((s: number, l: any) => s + Number(l.desiredAmount || 0), 0).toLocaleString("en-IN")}`} delta="" trend="up" />
          <KpiCard loading={insuranceLoading} label="Insurance Leads" value={rawInsurance.length.toString()} delta="" trend="up" />
          <KpiCard label="Insurance Partner Onboarded" value="No" delta="" trend="down" />
        </div>

        <Tabs defaultValue="loan">
          <TabsList>
            <TabsTrigger value="loan">Loan Applications</TabsTrigger>
            <TabsTrigger value="insurance">Insurance Applications</TabsTrigger>
          </TabsList>

          <TabsContent value="loan" className="mt-4">
            <DataTable title="Loan Applications" columns={loanCols} rows={loanRows} pageSize={15} loading={loansLoading} />
            {!loansLoading && loanRows.length === 0 && (
              <div className="mt-3 text-xs text-muted-foreground">No loan applications submitted yet.</div>
            )}
          </TabsContent>

          <TabsContent value="insurance" className="mt-4">
            <DataTable title="Insurance Applications" columns={insuranceCols} rows={insuranceRows} pageSize={15} loading={insuranceLoading} />
            {!insuranceLoading && insuranceRows.length === 0 && (
              <div className="mt-3 text-xs text-muted-foreground">No insurance applications submitted yet.</div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AdminShell>
  );
}
