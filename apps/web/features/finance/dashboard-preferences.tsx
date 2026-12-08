"use client";
import {
  dashboardWidgetLabels,
  type DashboardLayout,
} from "@dineflow/contracts";
import { useState } from "react";
import { Dialog } from "../../components/dialog";
import { ErrorMessage } from "../../components/ui";
import { api } from "../../lib/api";
import { useAction } from "../../lib/hooks";
export function DashboardPreferences({
  layout,
  onClose,
  onSaved,
}: {
  layout: DashboardLayout;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [draft, setDraft] = useState(layout);
  const action = useAction();
  return (
    <Dialog label="Atur kartu dashboard" onClose={onClose}>
      <p>Preferensi berlaku untuk akun Anda di outlet aktif.</p>
      {draft.map((widget, index) => (
        <div className="line-item" key={widget.id}>
          <label className="option">
            <input
              type="checkbox"
              checked={widget.visible}
              onChange={(e) =>
                setDraft(
                  draft.map((w) =>
                    w.id === widget.id
                      ? { ...w, visible: e.target.checked }
                      : w,
                  ),
                )
              }
            />
            {dashboardWidgetLabels[widget.id]}
          </label>
          <div className="actions">
            {[-1, 1].map((delta) => (
              <button
                className="button secondary"
                key={delta}
                disabled={index + delta < 0 || index + delta >= draft.length}
                aria-label={`${delta < 0 ? "Naikkan" : "Turunkan"} ${dashboardWidgetLabels[widget.id]}`}
                onClick={() => {
                  const next = [...draft];
                  [next[index], next[index + delta]] = [
                    next[index + delta],
                    next[index],
                  ];
                  setDraft(next);
                }}
              >
                {delta < 0 ? "Naik" : "Turun"}
              </button>
            ))}
          </div>
        </div>
      ))}
      <ErrorMessage message={action.error} />
      <button
        className="button"
        disabled={action.busy}
        onClick={() =>
          void action.run(async () => {
            await api("/workspaces/dashboard", {
              method: "PATCH",
              body: draft,
            });
            await onSaved();
            onClose();
          })
        }
      >
        Simpan tampilan
      </button>
    </Dialog>
  );
}
