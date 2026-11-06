import prisma from '../prismaClient';

// Service Options: the layer under a sub-service, for Skilled Professionals
// (AC & Cooling Services > AC Installation > Split AC). Admin adds, edits and
// deletes them like sub-services; a field left blank follows the sub-service,
// which in turn follows its service.
export const SERVICE_OPTION_CATEGORY_IDS = ['skilled-professionals'];

const normalize = (name: unknown): string => String(name ?? '').trim().toLowerCase();

// An option goes through the cart and onto the booking by this name, the same
// way a sub-service goes by its own (see subServicePreference on Booking), so
// the bill, the partner's job card and receipts all show it as it is. Keep in
// step with the customer app's lib/serviceOptionRow.ts.
export const serviceOptionBookingName = (subServiceName: string, optionName: string): string =>
  `${subServiceName} - ${optionName}`;

// Adds each sub-service's options. The table is made by the start-up SQL, which
// runs after a new server begins taking traffic, so for that moment a missing
// table means no options rather than failing the catalog and every booking.
export const withServiceOptions = async <T extends { id: string }>(subServices: T[]): Promise<(T & { serviceOptions: any[] })[]> => {
  let options: any[] = [];
  if (subServices.length > 0) {
    try {
      options = await prisma.serviceOption.findMany({
        where: { subServiceId: { in: subServices.map((s) => s.id) } },
        orderBy: { sortOrder: 'asc' },
      });
    } catch (error: any) {
      if (error?.code !== 'P2021') throw error;
    }
  }
  return subServices.map((s) => ({
    ...s,
    serviceOptions: options.filter((o) => o.subServiceId === s.id).map((o) => ({ ...o, _id: o.id })),
  }));
};

export type ServicePick = { subService: any; option: any | null };

// What a booking's subServicePreference picked: one sub-service or option, or
// (from the cart) several joined with commas. The whole text is tried as one
// name first: several real names contain a comma themselves ("Tap, Mixer
// Repair"), and splitting those would look for two that do not exist.
export const matchServicePicks = (
  subServices: { name: string; serviceOptions?: { name: string }[] }[],
  preference: string,
): { single: ServicePick | null; bundle: ServicePick[] } => {
  const byName = new Map<string, ServicePick>();
  for (const subService of subServices) byName.set(normalize(subService.name), { subService, option: null });
  for (const subService of subServices) {
    for (const option of subService.serviceOptions || []) {
      const key = normalize(serviceOptionBookingName(subService.name, option.name));
      if (!byName.has(key)) byName.set(key, { subService, option });
    }
  }

  const whole = byName.get(normalize(preference));
  if (whole) return { single: whole, bundle: [] };

  const names = preference.split(',').map((name) => name.trim()).filter(Boolean);
  if (names.length === 1) return { single: byName.get(normalize(names[0])) || null, bundle: [] };

  const found = names.map((name) => byName.get(normalize(name))).filter((pick): pick is ServicePick => !!pick);
  return { single: null, bundle: [...new Set(found)] };
};
