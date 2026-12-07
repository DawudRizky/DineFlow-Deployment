import type { ReceiptIdentity } from "@dineflow/contracts";
export function ReceiptIdentityHeader({
  identity,
}: {
  identity: ReceiptIdentity;
}) {
  return (
    <div className="receipt-identity">
      {identity.logoKey && (
        <img
          className="receipt-logo"
          src={`/uploads/${identity.logoKey}`}
          alt="Logo pada struk"
        />
      )}
      <h2>{identity.name}</h2>
      {identity.header && <p>{identity.header}</p>}
      {identity.address && <p>{identity.address}</p>}
      {identity.phone && <p>Tel: {identity.phone}</p>}
      {identity.email && <p>{identity.email}</p>}
      {identity.website && <p>{identity.website}</p>}
    </div>
  );
}
