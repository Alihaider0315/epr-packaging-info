import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Form, useActionData, useLoaderData, useNavigation } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  TextField,
  Button,
  Banner,
  Checkbox,
  InlineStack,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useRef, useState } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  DEFAULT_KEYS,
  bulkSetMetafields,
  metafieldFragment,
  metafieldInput,
  validateValues,
  valuesFromNode,
  type EprFieldKey,
  type EprValues,
} from "../epr";

// Map settings columns to metafield keys.
const SETTINGS_TO_KEY: Record<string, EprFieldKey> = {
  franceIdu: "france_idu",
  germanyLucid: "germany_lucid",
  weeeNumber: "weee_number",
  spainEpr: "spain_epr",
  italyEpr: "italy_epr",
  batteryEpr: "battery_epr",
  defaultSortingInfo: "sorting_info",
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const settings = await prisma.eprSettings.findUnique({
    where: { shop: session.shop },
  });
  return json({
    settings: {
      franceIdu: settings?.franceIdu ?? "",
      germanyLucid: settings?.germanyLucid ?? "",
      weeeNumber: settings?.weeeNumber ?? "",
      spainEpr: settings?.spainEpr ?? "",
      italyEpr: settings?.italyEpr ?? "",
      batteryEpr: settings?.batteryEpr ?? "",
      defaultSortingInfo: settings?.defaultSortingInfo ?? "",
    },
  });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "save");

  const data: Record<string, string> = {};
  for (const column of Object.keys(SETTINGS_TO_KEY)) {
    data[column] = String(form.get(column) || "").trim();
  }

  const asValues: Partial<EprValues> = {};
  for (const [column, key] of Object.entries(SETTINGS_TO_KEY)) {
    asValues[key] = data[column];
  }
  const invalid = validateValues(asValues);
  if (invalid) return json({ ok: false, message: invalid }, { status: 400 });

  await prisma.eprSettings.upsert({
    where: { shop: session.shop },
    create: { shop: session.shop, ...data },
    update: data,
  });

  if (intent === "save") {
    return json({
      ok: true,
      message:
        "Default details saved. Use “Apply defaults to products” to write them onto your products.",
    });
  }

  // intent === "apply": write defaults onto products as metafields.
  const overwrite = form.get("overwrite") === "on";
  const defaults = DEFAULT_KEYS.filter((key) => asValues[key]?.trim());
  if (!defaults.length) {
    return json(
      {
        ok: false,
        message: "Fill in at least one default field before applying.",
      },
      { status: 400 },
    );
  }

  const inputs: ReturnType<typeof metafieldInput>[] = [];
  let productsSeen = 0;
  let cursor: string | null = null;
  // Cap the scan at 1,000 products per apply so the request stays fast;
  // the merchant can run it again (fill-empty mode skips finished ones).
  for (let page = 0; page < 4; page += 1) {
    const response = await admin.graphql(
      `#graphql
      query EprApplyScan($cursor: String) {
        products(first: 250, after: $cursor) {
          nodes {
            id
            ${metafieldFragment()}
          }
          pageInfo { hasNextPage endCursor }
        }
      }`,
      { variables: { cursor } },
    );
    const gql: any = await response.json();
    if (gql?.errors?.length) {
      return json(
        { ok: false, message: gql.errors.map((e: any) => e.message).join("; ") },
        { status: 502 },
      );
    }
    const nodes = gql?.data?.products?.nodes ?? [];
    for (const node of nodes) {
      productsSeen += 1;
      const existing = valuesFromNode(node);
      for (const key of defaults) {
        if (overwrite || !existing[key].trim()) {
          inputs.push(metafieldInput(node.id, key, asValues[key]!));
        }
      }
    }
    const pageInfo = gql?.data?.products?.pageInfo;
    if (!pageInfo?.hasNextPage) break;
    cursor = pageInfo.endCursor;
  }

  const error = await bulkSetMetafields(admin, inputs);
  if (error) return json({ ok: false, message: error }, { status: 502 });

  return json({
    ok: true,
    message: `Defaults applied: ${inputs.length} field${inputs.length === 1 ? "" : "s"} written across ${productsSeen} product${productsSeen === 1 ? "" : "s"}${overwrite ? " (overwrite mode)" : " (empty fields only)"}. Add the EPR Packaging Info block in the theme editor to show them.`,
  });
};

export default function Settings() {
  const { settings } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";
  const [overwrite, setOverwrite] = useState(false);
  const intentRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(settings);
  const set = (column: string) => (value: string) =>
    setForm((prev) => ({ ...prev, [column]: value }));

  return (
    <Page>
      <TitleBar title="Default EPR details" />
      <BlockStack gap="500">
        {actionData && (
          <Banner tone={actionData.ok ? "success" : "critical"}>
            <Text as="p" variant="bodyMd">
              {actionData.message}
            </Text>
          </Banner>
        )}
        <Layout>
          <Layout.Section>
            <Form method="post">
              <BlockStack gap="400">
                <Card>
                  <BlockStack gap="400">
                    <BlockStack gap="100">
                      <Text as="h2" variant="headingMd">
                        France & Germany
                      </Text>
                      <Text as="p" variant="bodySm" tone="subdued">
                        Your France IDU (identifiant unique) and Germany
                        LUCID numbers, exactly as issued to you. Leave a
                        field empty if it does not apply to your store.
                      </Text>
                    </BlockStack>
                    <TextField
                      label="France EPR IDU number"
                      name="franceIdu"
                      value={form.franceIdu}
                      onChange={set("franceIdu")}
                      autoComplete="off"
                    />
                    <TextField
                      label="Germany LUCID registration number"
                      name="germanyLucid"
                      value={form.germanyLucid}
                      onChange={set("germanyLucid")}
                      autoComplete="off"
                    />
                    <TextField
                      label="WEEE registration number (electronics)"
                      name="weeeNumber"
                      value={form.weeeNumber}
                      onChange={set("weeeNumber")}
                      autoComplete="off"
                    />
                  </BlockStack>
                </Card>
                <Card>
                  <BlockStack gap="400">
                    <BlockStack gap="100">
                      <Text as="h2" variant="headingMd">
                        More EPR numbers
                      </Text>
                      <Text as="p" variant="bodySm" tone="subdued">
                        Only fill in the numbers you actually hold. This app
                        displays them; it does not register you with any
                        authority or eco-organism.
                      </Text>
                    </BlockStack>
                    <TextField
                      label="Spain EPR number"
                      name="spainEpr"
                      value={form.spainEpr}
                      onChange={set("spainEpr")}
                      autoComplete="off"
                    />
                    <TextField
                      label="Italy EPR number"
                      name="italyEpr"
                      value={form.italyEpr}
                      onChange={set("italyEpr")}
                      autoComplete="off"
                    />
                    <TextField
                      label="Battery EPR number"
                      name="batteryEpr"
                      value={form.batteryEpr}
                      onChange={set("batteryEpr")}
                      autoComplete="off"
                    />
                  </BlockStack>
                </Card>
                <Card>
                  <BlockStack gap="400">
                    <BlockStack gap="100">
                      <Text as="h2" variant="headingMd">
                        Default packaging sorting information
                      </Text>
                      <Text as="p" variant="bodySm" tone="subdued">
                        Your Triman / Info-tri style sorting instructions as
                        plain text, in the language of the countries you
                        sell to. One instruction per line. Products with
                        their own sorting information keep theirs unless you
                        overwrite. Note: the official Triman logo itself has
                        usage rules — this app shows text, not the logo.
                      </Text>
                    </BlockStack>
                    <TextField
                      label="Sorting information"
                      name="defaultSortingInfo"
                      value={form.defaultSortingInfo}
                      onChange={set("defaultSortingInfo")}
                      multiline={5}
                      autoComplete="off"
                      placeholder={
                        "Box: recycle with cardboard.\nPlastic film: check local sorting rules."
                      }
                    />
                  </BlockStack>
                </Card>
                <Card>
                  <BlockStack gap="400">
                    <Text as="h2" variant="headingMd">
                      Apply to products
                    </Text>
                    <Text as="p" variant="bodyMd">
                      Writes these defaults onto your products as metafields
                      (up to 1,000 products per run). By default only empty
                      fields are filled, so per-product overrides are kept.
                    </Text>
                    <Checkbox
                      label="Overwrite existing product details with these defaults"
                      name="overwrite"
                      checked={overwrite}
                      onChange={setOverwrite}
                    />
                    <input type="hidden" name="intent" value="save" ref={intentRef} />
                    <InlineStack gap="300">
                      <Button
                        variant="primary"
                        submit
                        loading={busy}
                        onClick={() => {
                          if (intentRef.current) intentRef.current.value = "apply";
                        }}
                      >
                        Apply defaults to products
                      </Button>
                      <Button
                        submit
                        loading={busy}
                        onClick={() => {
                          if (intentRef.current) intentRef.current.value = "save";
                        }}
                      >
                        Save defaults only
                      </Button>
                    </InlineStack>
                  </BlockStack>
                </Card>
              </BlockStack>
            </Form>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
