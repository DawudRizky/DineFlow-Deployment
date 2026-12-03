import type { PrintDocument } from "@dineflow/contracts";
export const printDocumentUrl = (type: PrintDocument["type"], id: string) =>
  `/print/${type}/${id}`;
