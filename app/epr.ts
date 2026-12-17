// Shared EPR field definitions + metafield helpers.
//
// EPR details live on each product as metafields in the "epr"
// namespace. The theme block renders them straight from Liquid
// (product.metafields.epr.*), so the storefront never calls this
// server and keeps showing the info even if the app is down. The
// metafields are also visible/editable in the Shopify admin product
// page — no lock-in.
//
// Fields: EPR registration numbers the merchant already holds
// (France IDU, Germany LUCID, WEEE, Spain/Italy/battery EPR), plain-text
// packaging sorting information (Triman / Info-tri style), and the
// per-product packaging materials list. Display only — this app does
// not register the merchant with any authority and is not legal advice.

export const EPR_NAMESPACE = "epr";

export type EprFieldKey =
  | "france_idu"
  | "germany_lucid"
  | "weee_number"
  | "spain_epr"
  | "italy_epr"
  | "battery_epr"
  | "sorting_info"
  | "packaging_materials";

export type EprValues = Record<EprFieldKey, string>;

export const EMPTY_EPR: EprValues = {
  france_idu: "",
  germany_lucid: "",
  weee_number: "",
  spain_epr: "",
  italy_epr: "",
  battery_epr: "",
  sorting_info: "",
  packaging_materials: "",
};

const FIELD_TYPES: Record<EprFieldKey, string> = {
  france_idu: "single_line_text_field",
  germany_lucid: "single_line_text_field",
  weee_number: "single_line_text_field",
  spain_epr: "single_line_text_field",
  italy_epr: "single_line_text_field",
  battery_epr: "single_line_text_field",
  sorting_info: "multi_line_text_field",
  packaging_materials: "multi_line_text_field",
};

export const EPR_KEYS = Object.keys(FIELD_TYPES) as EprFieldKey[];

// Fields that come from the shop-wide defaults. Packaging materials are
// per-product only (they differ per product).
export const DEFAULT_KEYS: EprFieldKey[] = EPR_KEYS.filter(
  (key) => key !== "packaging_materials",
);

export function metafieldFragment() {
  return EPR_KEYS.map(
    (key) => `${key}: metafield(namespace: "${EPR_NAMESPACE}", key: "${key}") { value }`,
  ).join("\n        ");
}

export function valuesFromNode(node: any): EprValues {
  const values = { ...EMPTY_EPR };
  for (const key of EPR_KEYS) {
    values[key] = node?.[key]?.value ?? "";
  }
  return values;
}

// Completeness for the admin status badges. Which EPR numbers a store
// needs depends on the countries/categories it sells, so "complete"
// means at least one registration number plus sorting information.
export function eprStatus(values: EprValues): "complete" | "partial" | "missing" {
  const numberKeys = [
    "france_idu", "germany_lucid", "weee_number",
    "spain_epr", "italy_epr", "battery_epr",
  ] as const;
  const hasNumber = numberKeys.some((key) => values[key].trim());
  const hasSorting = Boolean(values.sorting_info.trim());
  if (hasNumber && hasSorting) return "complete";
  if (hasNumber || hasSorting || values.packaging_materials.trim()) {
    return "partial";
  }
  return "missing";
}

export function validateValues(values: Partial<EprValues>): string | null {
  for (const key of EPR_KEYS) {
    if ((values[key] ?? "").length > 2000) {
      return "One of the fields is too long (2,000 characters maximum per field).";
    }
  }
  return null;
}

type AdminGraphql = (
  query: string,
  options?: { variables?: Record<string, unknown> },
) => Promise<Response>;

const METAFIELDS_SET = `#graphql
  mutation EprMetafieldsSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      userErrors { field message }
    }
  }`;

const METAFIELDS_DELETE = `#graphql
  mutation EprMetafieldsDelete($metafields: [MetafieldIdentifierInput!]!) {
    metafieldsDelete(metafields: $metafields) {
      userErrors { field message }
    }
  }`;

function userErrorMessage(gql: any, root: string): string | null {
  const errors = gql?.data?.[root]?.userErrors ?? gql?.errors;
  if (errors?.length) {
    return errors.map((e: any) => e.message).join("; ");
  }
  return null;
}

// Write the given field values to one product. Empty values delete the
// metafield, so clearing a field in the admin really removes it from
// the storefront instead of leaving a blank block behind.
export async function saveProductEpr(
  admin: { graphql: AdminGraphql },
  productId: string,
  values: Partial<EprValues>,
): Promise<string | null> {
  const toSet = EPR_KEYS.filter(
    (key) => key in values && values[key]?.trim(),
  ).map((key) => ({
    ownerId: productId,
    namespace: EPR_NAMESPACE,
    key,
    type: FIELD_TYPES[key],
    value: values[key]!.trim(),
  }));
  const toDelete = EPR_KEYS.filter(
    (key) => key in values && !values[key]?.trim(),
  ).map((key) => ({ ownerId: productId, namespace: EPR_NAMESPACE, key }));

  if (toSet.length) {
    const response = await admin.graphql(METAFIELDS_SET, {
      variables: { metafields: toSet },
    });
    const error = userErrorMessage(await response.json(), "metafieldsSet");
    if (error) return error;
  }
  if (toDelete.length) {
    const response = await admin.graphql(METAFIELDS_DELETE, {
      variables: { metafields: toDelete },
    });
    const error = userErrorMessage(await response.json(), "metafieldsDelete");
    if (error) return error;
  }
  return null;
}

// Bulk-write metafield inputs in batches of 25 (the metafieldsSet
// limit). Returns an error message or null.
export async function bulkSetMetafields(
  admin: { graphql: AdminGraphql },
  inputs: Array<{
    ownerId: string;
    namespace: string;
    key: string;
    type: string;
    value: string;
  }>,
): Promise<string | null> {
  for (let i = 0; i < inputs.length; i += 25) {
    const response = await admin.graphql(METAFIELDS_SET, {
      variables: { metafields: inputs.slice(i, i + 25) },
    });
    const error = userErrorMessage(await response.json(), "metafieldsSet");
    if (error) return error;
  }
  return null;
}

export function metafieldInput(
  productId: string,
  key: EprFieldKey,
  value: string,
) {
  return {
    ownerId: productId,
    namespace: EPR_NAMESPACE,
    key,
    type: FIELD_TYPES[key],
    value: value.trim(),
  };
}
