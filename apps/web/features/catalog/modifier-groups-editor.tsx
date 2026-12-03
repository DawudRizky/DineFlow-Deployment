"use client";
import { modifierLimits } from "@dineflow/contracts";
import { X } from "lucide-react";
import { Field } from "../../components/ui";
import {
  newModifierGroup,
  newModifierOption,
  type ModifierGroupDraft,
} from "./editor-model";

export function ModifierGroupsEditor({
  groups,
  onChange,
}: {
  groups: ModifierGroupDraft[];
  onChange: (groups: ModifierGroupDraft[]) => void;
}) {
  function group(index: number, change: Partial<ModifierGroupDraft>) {
    onChange(
      groups.map((value, position) =>
        position === index ? { ...value, ...change } : value,
      ),
    );
  }
  function option(
    groupIndex: number,
    optionIndex: number,
    change: Partial<ModifierGroupDraft["options"][number]>,
  ) {
    group(groupIndex, {
      options: groups[groupIndex].options.map((value, position) =>
        position === optionIndex ? { ...value, ...change } : value,
      ),
    });
  }
  return (
    <>
      <h3>Varian & tambahan</h3>
      {groups.map((value, index) => (
        <fieldset key={index}>
          <legend>Kelompok {index + 1}</legend>
          <div className="form-grid">
            <Field label="Nama kelompok">
              <input
                maxLength={modifierLimits.nameLength}
                value={value.name}
                required
                onChange={(event) => group(index, { name: event.target.value })}
              />
            </Field>
            <div className="inline-form">
              <Field label="Minimal dipilih">
                <input
                  type="number"
                  min={0}
                  max={modifierLimits.maxSelections}
                  value={value.min}
                  onChange={(event) =>
                    group(index, { min: Number(event.target.value) })
                  }
                />
              </Field>
              <Field label="Maksimal dipilih">
                <input
                  type="number"
                  min={1}
                  max={modifierLimits.maxSelections}
                  value={value.max}
                  onChange={(event) =>
                    group(index, { max: Number(event.target.value) })
                  }
                />
              </Field>
            </div>
          </div>
          {value.options.map((entry, position) => (
            <div className="inline-form" key={position}>
              <input
                aria-label="Nama pilihan"
                required
                placeholder="Nama pilihan"
                maxLength={modifierLimits.nameLength}
                value={entry.name}
                onChange={(event) =>
                  option(index, position, { name: event.target.value })
                }
              />
              <input
                aria-label="Harga tambahan"
                type="number"
                min={0}
                max={modifierLimits.maxPrice}
                value={entry.price}
                onChange={(event) =>
                  option(index, position, { price: Number(event.target.value) })
                }
              />
              <label className="option">
                <input
                  type="checkbox"
                  checked={entry.available}
                  onChange={(event) =>
                    option(index, position, { available: event.target.checked })
                  }
                />
                Aktif
              </label>
              <button
                type="button"
                className="icon-button"
                aria-label="Hapus pilihan"
                onClick={() =>
                  group(index, {
                    options: value.options.filter(
                      (_, optionIndex) => position !== optionIndex,
                    ),
                  })
                }
              >
                <X size={16} />
              </button>
            </div>
          ))}
          <div className="actions">
            <button
              type="button"
              className="text-button"
              disabled={value.options.length >= modifierLimits.maxOptions}
              onClick={() =>
                group(index, {
                  options: [...value.options, newModifierOption()],
                })
              }
            >
              Tambah pilihan
            </button>
            <button
              type="button"
              className="text-button danger-text"
              onClick={() =>
                onChange(groups.filter((_, position) => position !== index))
              }
            >
              Hapus kelompok
            </button>
          </div>
        </fieldset>
      ))}
      <button
        type="button"
        className="button secondary"
        disabled={groups.length >= modifierLimits.maxGroups}
        onClick={() => onChange([...groups, newModifierGroup()])}
      >
        Tambah kelompok varian
      </button>
    </>
  );
}
