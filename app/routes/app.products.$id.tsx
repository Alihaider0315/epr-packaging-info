import type { ActionFunctionArgs, LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import {
  Form,
  useActionData,
  useLoaderData,
  useNavigation,
} from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  TextField,
  Button,
  Banner,
  Badge,
  InlineStack,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  EPR_KEYS,
  eprStatus,
  metafieldFragment,
  saveProductEpr,
  validateValues,
  valuesFromNode,
  type EprValues,
} from "../epr";

const PRODUCT_QUERY = `#graphql
  query EprProduct($id: ID!) {
    product(id: $id) {
      id
      title
      ${metafieldFragment()}
    }
  }`;

function productGid(id: string) {
  return id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`;
}

export const loader = async ({ request, params }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);
  const response = await admin.graphql(PRODUCT_QUERY, {
    variables: { id: productGid(params.id ?? "") },
  });
  const gql: any = await response.json();
  const product = gql?.data?.product;
  if (!product) {
    throw new Response("Product not found", { status: 404 });
  }
  const settings = await prisma.eprSettings.findUnique({
    where: { shop: session.shop },
  });
  return json({
    title: product.title,
    values: valuesFromNode(product),
    defaults: {
      france_idu: settings?.franceIdu ?? "",
      germany_lucid: settings?.germanyLucid ?? "",
      weee_number: settings?.weeeNumber ?? "",
      spain_epr: settings?.spainEpr ?? "",
      italy_epr: settings?.italyEpr ?? "",
      battery_epr: settings?.batteryEpr ?? "",
      sorting_info: settings?.defaultSortingInfo ?? "",
      packaging_materials: "",
    } as EprValues,
  });
};

export const action = async ({ request, params }: ActionFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const form = await request.formData();
  const values = {} as EprValues;
  for (const key of EPR_KEYS) {
    values[key] = String(form.get(key) || "").trim();
  }
  const invalid = validateValues(values);
  if (invalid) return json({ ok: false, message: invalid }, { status: 400 });

  const error = await saveProductEpr(admin, productGid(params.id ?? ""), values);
  if (error) return json({ ok: false, message: error }, { status: 502 });

  return json({
    ok: true,
    message:
      "EPR details saved for this product. Empty fields were removed, so the storefront block only shows what is filled in.",
  });
};

const STATUS_BADGE = {
  complete: { tone: "success" as const, label: "Complete" },
  partial: { tone: "attention" as const, label: "Partial" },
  missing: { tone: "critical" as const, label: "Missing" },
};

export default function EditProduct() {
  const { title, values, defaults } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const busy = navigation.state !== "idle";
  const [form, setForm] = useState<EprValues>(values);
  const set = (key: keyof EprValues) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const status = eprStatus(form);
  const hasDefaults = Object.values(defaults).some((v) => v.trim());

  const fillFromDefaults = () => {
    setForm((prev) => {
      const next = { ...prev };
      for (const key of EPR_KEYS) {
        if (!next[key].trim() && defaults[key].trim()) {
          next[key] = defaults[key];
        }
      }
      return next;
    });
  };

  return (
    <Page backAction={{ content: "Products", url: "/app/products" }}>
      <TitleBar title={`EPR details — ${title}`} />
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
                <InlineStack gap="300" blockAlign="center">
                  <Badge tone={STATUS_BADGE[status].tone}>
                    {STATUS_BADGE[status].label}
                  </Badge>
                  {hasDefaults && (
                    <Button onClick={fillFromDefaults}>
                      Fill empty fields from defaults
                    </Button>
                  )}
                </InlineStack>
                <Card>
                  <BlockStack gap="400">
                    <Text as="h2" variant="headingMd">
                      France & Germany
                    </Text>
                    <TextField
                      label="France EPR IDU number"
                      name="france_idu"
                      value={form.france_idu}
                      onChange={set("france_idu")}
                      autoComplete="off"
                    />
                    <TextField
                      label="Germany LUCID registration number"
                      name="germany_lucid"
                      value={form.germany_lucid}
                      onChange={set("germany_lucid")}
                      autoComplete="off"
                    />
                    <TextField
                      label="WEEE registration number (electronics)"
                      name="weee_number"
                      value={form.weee_number}
                      onChange={set("weee_number")}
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
                        Only fill in numbers you actually hold for this
                        product. Leave the rest empty.
                      </Text>
                    </BlockStack>
                    <TextField
                      label="Spain EPR number"
                      name="spain_epr"
                      value={form.spain_epr}
                      onChange={set("spain_epr")}
                      autoComplete="off"
                    />
                    <TextField
                      label="Italy EPR number"
                      name="italy_epr"
                      value={form.italy_epr}
                      onChange={set("italy_epr")}
                      autoComplete="off"
                    />
                    <TextField
                      label="Battery EPR number"
                      name="battery_epr"
                      value={form.battery_epr}
                      onChange={set("battery_epr")}
                      autoComplete="off"
                    />
                  </BlockStack>
                </Card>
                <Card>
                  <BlockStack gap="400">
                    <Text as="h2" variant="headingMd">
                      Packaging materials &amp; sorting information
                    </Text>
                    <TextField
                      label="Packaging materials"
                      name="packaging_materials"
                      value={form.packaging_materials}
                      onChange={set("packaging_materials")}
                      multiline={2}
                      autoComplete="off"
                      placeholder={"Cardboard box, plastic film"}
                      helpText="What this product ships in, one material per line. Shown under the sorting information."
                    />
                    <TextField
                      label="Sorting information"
                      name="sorting_info"
                      value={form.sorting_info}
                      onChange={set("sorting_info")}
                      multiline={5}
                      autoComplete="off"
                      placeholder={
                        "Box: recycle with cardboard.\nPlastic film: check local sorting rules."
                      }
                      helpText="Triman / Info-tri style sorting instructions as plain text, in the language of the countries you sell to. One instruction per line."
                    />
                  </BlockStack>
                </Card>
                <InlineStack gap="300">
                  <Button variant="primary" submit loading={busy}>
                    Save EPR details
                  </Button>
                  <Button url="/app/products">Back to products</Button>
                </InlineStack>
              </BlockStack>
            </Form>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
