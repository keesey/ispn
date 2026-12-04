import type { Author, NameRegistration } from "@ispn/regnum-schema";

/** A new, empty name registration for the form, its first author the person signed in. */
export function emptyRegistration(author: Partial<Author>): NameRegistration {
  return {
    kind: "name",
    id: "",
    status: "draft",
    history: [],
    submitterId: "",
    annotations: [],
    attachments: [],
    name: { type: "new", spelling: "" },
    definitionalAuthors: [{ family: "", email: "", ...author }],
    definition: { type: "minimum-clade", text: "", specifiers: [], referencePhylogenies: [] },
  };
}
