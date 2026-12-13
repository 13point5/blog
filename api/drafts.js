import { get, put, del } from "@vercel/blob";
import { backupHandler } from "../lib/backup.mjs";

// A Vercel Node function, separate from the static site.
export default backupHandler({ get, put, del });
