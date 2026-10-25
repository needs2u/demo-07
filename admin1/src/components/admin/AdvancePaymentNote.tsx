// A Cash on Delivery booking whose service needs an advance (Catalog): what
// was paid online while booking, and what is paid to the partner after the
// service. Draws nothing for any other booking. `row` is the details-dialog
// layout ("Advance: ..."); without it, a short line under the amount.
export function AdvancePaymentNote({ booking, row = false }: { booking: any; row?: boolean }) {
  if (booking?.paymentStatus !== "Advance Paid") return null;
  const advance = Number(booking.advanceAmount) || 0;
  const afterService = booking.payAfterService != null
    ? Number(booking.payAfterService) || 0
    : Math.max(0, (Number(booking.totalAmount) || 0) - advance);
  const text = `₹${advance.toFixed(2)} paid online · ₹${afterService.toFixed(2)} ${booking.status === "Completed" ? "paid in cash after" : "in cash after the service"}`;
  if (row) {
    return (
      <p>
        <span className="text-muted-foreground inline-block w-24">Advance:</span> <span className="font-medium">{text}</span>
      </p>
    );
  }
  return <span className="text-[10px] text-emerald-700 whitespace-nowrap">Advance {text}</span>;
}
