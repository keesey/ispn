import type { RegistrationRef } from "@ispn/regnum-schema";
import Link from "next/link";
import { findRecord, findRecordById, recordPath } from "@/lib/records";

/** The name a replacement name replaces (Art. 13.7), linked to its page if it has a public one. */
export async function ReplacedName({
  id,
  number,
  spelling,
}: RegistrationRef & { spelling: string }) {
  const record = (await findRecordById(id)) ?? (number ? await findRecord(number) : undefined);
  const name = <em>{spelling || record?.name || "None"}</em>;
  return record ? <Link href={recordPath(record)}>{name}</Link> : name;
}
