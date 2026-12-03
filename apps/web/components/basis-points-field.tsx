"use client";
import { settingsLimits } from "@dineflow/contracts";
import { Field } from "./ui";

export function BasisPointsField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (bps: number) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        step="0.01"
        min={0}
        max={settingsLimits.maxRateBps / 100}
        value={value / 100}
        onChange={(event) =>
          onChange(Math.round(Number(event.target.value) * 100))
        }
      />
    </Field>
  );
}
