import { z } from "zod";
import { Registration } from "./model.ts";

/**
 * The registration schema as JSON Schema (draft 2020-12), with the descriptions that cite the
 * Code: the basis of the API's OpenAPI description.
 */
export function registrationJsonSchema() {
  return z.toJSONSchema(Registration, { target: "draft-2020-12" });
}
