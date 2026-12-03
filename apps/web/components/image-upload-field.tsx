"use client";
import { imageAccept } from "@dineflow/contracts";
import { uploadImage } from "../lib/api";
import { Field } from "./ui";
export function ImageUploadField({
  label,
  disabled = false,
  run,
  onUploaded,
}: {
  label: string;
  disabled?: boolean;
  run: (action: () => Promise<void>) => Promise<unknown>;
  onUploaded: (key: string) => void;
}) {
  return (
    <Field label={label}>
      <input
        type="file"
        accept={imageAccept}
        disabled={disabled}
        onChange={(event) => {
          const input = event.currentTarget;
          const file = input.files?.[0];
          if (file)
            void run(async () => {
              try {
                onUploaded(await uploadImage(file));
              } finally {
                input.value = "";
              }
            });
        }}
      />
    </Field>
  );
}
