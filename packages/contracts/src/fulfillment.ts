export const locationLabel = (table?: { label: string } | null) =>
  table ? `Meja ${table.label}` : "Bawa pulang";

/** A paid, accepted takeaway can be handed over directly by POS staff. */
export const canHandOverTakeaway = (status: string, paid: boolean) =>
  paid && ["ACCEPTED", "PREPARING", "READY"].includes(status);
