"use client";
import {
  effectiveAccess,
  permissionLabels,
  rolePermissions,
  globalFinancePermissions,
  type Permission,
  type invitationAccessSchema,
  type z,
} from "@dineflow/contracts";
import { Field } from "../../components/ui";
export type AccessDraft = z.infer<typeof invitationAccessSchema>;
export type AccessAccount = { id: string; name: string; active: boolean };
export function AccessFields({
  role,
  draft,
  onChange: setDraft,
  accounts,
}: {
  role: string;
  draft: AccessDraft;
  onChange: (update: (d: AccessDraft) => AccessDraft) => void;
  accounts: AccessAccount[];
}) {
  const options = rolePermissions(role);
  const policy = effectiveAccess({ role: role, ...draft });
  function scope(selected: boolean) {
    setDraft((d) => ({
      ...d,
      accountScope: selected ? "SELECTED" : "ALL",
      accountIds: selected ? d.accountIds : [],
      permissions: selected
        ? d.permissions.filter((p) => !globalFinancePermissions.includes(p))
        : d.permissions,
    }));
  }
  function toggle(p: Permission, checked: boolean) {
    setDraft((d) => ({
      ...d,
      permissions: checked
        ? [
            ...new Set([
              ...d.permissions,
              p,
              ...(p === "attachment.create"
                ? ["attachment.read" as const]
                : []),
              ...(p !== "pos.pay" ? ["finance.read" as const] : []),
            ]),
          ]
        : d.permissions.filter(
            (v) =>
              v !== p &&
              (p !== "finance.read" || v === "pos.pay") &&
              (p !== "attachment.read" || v !== "attachment.create"),
          ),
    }));
  }
  return (
    <>
      <Field label="Cakupan akun">
        <select
          value={draft.accountScope}
          onChange={(e) => scope(e.target.value === "SELECTED")}
        >
          <option value="ALL">Semua akun outlet ini, termasuk akun baru</option>
          <option value="SELECTED">Hanya akun yang dipilih</option>
        </select>
      </Field>
      {draft.accountScope === "SELECTED" && (
        <fieldset>
          <legend>Akun yang diizinkan</legend>
          <p className="muted">
            Tanpa pilihan berarti tidak ada akses akun. Akun baru harus
            ditambahkan owner secara manual.
          </p>
          {accounts.map((a) => (
            <label className="option" key={a.id}>
              <input
                type="checkbox"
                checked={draft.accountIds.includes(a.id)}
                onChange={(e) => {
                  setDraft((d) => ({
                    ...d,
                    accountIds: e.target.checked
                      ? [...d.accountIds, a.id]
                      : d.accountIds.filter((id) => id !== a.id),
                  }));
                }}
              />
              {a.name}
              {!a.active ? " (diarsipkan)" : ""}
            </label>
          ))}
        </fieldset>
      )}
      <label className="option">
        <input
          type="checkbox"
          checked={draft.customPermissions}
          onChange={(e) => {
            setDraft((d) => ({
              ...d,
              customPermissions: e.target.checked,
              permissions: e.target.checked ? policy.permissions : [],
            }));
          }}
        />
        Sesuaikan izin peran
      </label>
      <fieldset>
        <legend>Izin {role}</legend>
        {options.map((p) => (
          <label className="option" key={p}>
            <input
              type="checkbox"
              disabled={
                !draft.customPermissions ||
                (draft.accountScope === "SELECTED" &&
                  globalFinancePermissions.includes(p))
              }
              checked={policy.permissions.includes(p)}
              onChange={(e) => toggle(p, e.target.checked)}
            />
            {permissionLabels[p]}
          </label>
        ))}
      </fieldset>
    </>
  );
}
