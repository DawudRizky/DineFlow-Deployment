import { resolve } from "node:path";

export const uploadDirectory = () =>
  resolve(process.env.UPLOAD_DIR ?? "./uploads");
