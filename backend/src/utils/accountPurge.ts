import prisma from '../prismaClient';

export interface PurgeResult {
  success: boolean;
  // Present only when success is false — each entry is a human-readable
  // reason this account can't be safely deleted yet (e.g. "3 booking(s)").
  blockers?: string[];
}

// User/Worker have several *required*, non-cascading relations (Booking,
// Property, PropertyChat, B2BBusiness, Transaction) — Postgres defaults to
// RESTRICT, so a plain prisma.user.delete()/worker.delete() throws a
// foreign-key error for almost any account that was ever actually used.
// Those particular relations are financial/business records or hold their
// own further dependents — deleting them automatically as a side effect of
// "purge this account" risks destroying data that needs to survive the
// account (audit trail) or has its own consequences (yanking a live
// listing). So: purge what's genuinely just personal/operational data
// alongside the account, but refuse (not force) when business-critical
// records are still attached, for manual review instead of guessing at
// what's safe to cascade away.
//
// Shared by the scheduled 30-day sweep (server.ts) and admin1's own
// "Delete Permanently" button (users.ts/workers.ts) — one place for this
// safety logic so the two can't drift apart from each other.
export async function purgeUserAccount(userId: string): Promise<PurgeResult> {
  const [bookingCount, propertyCount, chatCount, businessCount] = await Promise.all([
    prisma.booking.count({ where: { OR: [{ userId }, { propertyOwnerId: userId }] } }),
    prisma.property.count({ where: { ownerId: userId } }),
    prisma.propertyChat.count({ where: { OR: [{ enquirerId: userId }, { ownerId: userId }] } }),
    // A listing the owner already removed (archived for its history) does
    // not hold the account back; it is detached from the account below.
    prisma.b2BBusiness.count({ where: { userId, archivedAt: null } }),
  ]);
  const blockers: string[] = [];
  if (bookingCount) blockers.push(`${bookingCount} booking(s)`);
  if (propertyCount) blockers.push(`${propertyCount} propert${propertyCount === 1 ? 'y' : 'ies'}`);
  if (chatCount) blockers.push(`${chatCount} property chat(s)`);
  if (businessCount) blockers.push(`${businessCount} B2B business(es)`);
  if (blockers.length > 0) {
    return { success: false, blockers };
  }

  await prisma.$transaction([
    // Removed listings stay, for the buyers who dealt with them, but no
    // longer belong to anyone.
    prisma.b2BBusiness.updateMany({ where: { userId, archivedAt: { not: null } }, data: { userId: null, email: null, phone: null, altPhone: null, whatsapp: null } }),
    prisma.b2BPlanRequest.deleteMany({ where: { userId } }),
    prisma.ticket.deleteMany({ where: { userId } }),
    prisma.message.deleteMany({ where: { userId } }),
    prisma.notification.deleteMany({ where: { userId } }),
    prisma.userMilestone.deleteMany({ where: { userId } }),
    prisma.deletedAccount.deleteMany({ where: { accountType: 'user', originalAccountId: userId } }),
    prisma.user.delete({ where: { id: userId } }),
  ]);
  return { success: true };
}

export async function purgeWorkerAccount(workerId: string): Promise<PurgeResult> {
  // LoanApplication/InsuranceApplication were missing from this check
  // entirely (in both this function and the sweep it was extracted from)
  // — their workerId is a required, RESTRICT-by-default relation, so any
  // worker who'd ever submitted either form made prisma.worker.delete()
  // throw a raw foreign-key error instead of a clean "still has X" message.
  // Treated as a blocker, not auto-deleted, for the same reason bookings/
  // transactions are: these are lead/consent records with their own
  // compliance significance, not safe to guess away silently.
  const [bookingCount, transactionCount, loanApplicationCount, insuranceApplicationCount] = await Promise.all([
    prisma.booking.count({ where: { workerId } }),
    prisma.transaction.count({ where: { workerId } }),
    prisma.loanApplication.count({ where: { workerId } }),
    prisma.insuranceApplication.count({ where: { workerId } }),
  ]);
  const blockers: string[] = [];
  if (bookingCount) blockers.push(`${bookingCount} booking(s)`);
  if (transactionCount) blockers.push(`${transactionCount} transaction(s)`);
  if (loanApplicationCount) blockers.push(`${loanApplicationCount} loan application(s)`);
  if (insuranceApplicationCount) blockers.push(`${insuranceApplicationCount} insurance application(s)`);
  if (blockers.length > 0) {
    return { success: false, blockers };
  }

  await prisma.$transaction([
    prisma.ticket.deleteMany({ where: { workerId } }),
    prisma.message.deleteMany({ where: { workerId } }),
    prisma.notification.deleteMany({ where: { workerId } }),
    prisma.vehicle.deleteMany({ where: { workerId } }),
    prisma.workerKYC.deleteMany({ where: { workerId } }),
    prisma.workerBankInfo.deleteMany({ where: { workerId } }),
    prisma.deletedAccount.deleteMany({ where: { accountType: 'worker', originalAccountId: workerId } }),
    prisma.worker.delete({ where: { id: workerId } }),
  ]);
  return { success: true };
}
