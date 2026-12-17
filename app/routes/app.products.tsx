import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { Form, useLoaderData } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  Text,
  TextField,
  Button,
  Badge,
  InlineStack,
  IndexTable,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { useState } from "react";
import { authenticate } from "../shopify.server";
import {
  eprStatus,
  metafieldFragment,
  valuesFromNode,
} from "../epr";

function numericId(gid: string) {
  return gid.split("/").pop() ?? gid;
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim();

  const response = await admin.graphql(
    `#graphql
    query EprProducts($query: String) {
      products(first: 50, query: $query) {
        nodes {
          id
          title
          status
          ${metafieldFragment()}
        }
      }
    }`,
    { variables: { query: q ? `title:*${q.replace(/["\\]/g, "")}*` : null } },
  );
  const gql: any = await response.json();
  const products = (gql?.data?.products?.nodes ?? []).map((node: any) => ({
    id: numericId(node.id),
    title: node.title,
    status: eprStatus(valuesFromNode(node)),
  }));

  return json({ q, products });
};

const STATUS_BADGE = {
  complete: { tone: "success" as const, label: "Complete" },
  partial: { tone: "attention" as const, label: "Partial" },
  missing: { tone: "critical" as const, label: "Missing" },
};

export default function Products() {
  const { q, products } = useLoaderData<typeof loader>();
  const [search, setSearch] = useState(q);

  return (
    <Page>
      <TitleBar title="Products — EPR details" />
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <BlockStack gap="400">
              <Card>
                <Form method="get">
                  <InlineStack gap="300" blockAlign="end">
                    <div style={{ flex: 1 }}>
                      <TextField
                        label="Search products by title"
                        name="q"
                        value={search}
                        onChange={setSearch}
                        autoComplete="off"
                        placeholder="e.g. candle"
                      />
                    </div>
                    <Button submit>Search</Button>
                  </InlineStack>
                </Form>
              </Card>
              <Card padding="0">
                {products.length === 0 ? (
                  <BlockStack gap="200">
                    <div style={{ padding: "16px" }}>
                      <Text as="p" variant="bodyMd">
                        No products found{q ? ` for “${q}”` : ""}.
                      </Text>
                    </div>
                  </BlockStack>
                ) : (
                  <IndexTable
                    resourceName={{ singular: "product", plural: "products" }}
                    itemCount={products.length}
                    selectable={false}
                    headings={[
                      { title: "Product" },
                      { title: "EPR details" },
                      { title: "" },
                    ]}
                  >
                    {products.map((product: any, index: number) => (
                      <IndexTable.Row
                        id={product.id}
                        key={product.id}
                        position={index}
                      >
                        <IndexTable.Cell>
                          <Text as="span" variant="bodyMd" fontWeight="semibold">
                            {product.title}
                          </Text>
                        </IndexTable.Cell>
                        <IndexTable.Cell>
                          <Badge tone={STATUS_BADGE[product.status as keyof typeof STATUS_BADGE].tone}>
                            {STATUS_BADGE[product.status as keyof typeof STATUS_BADGE].label}
                          </Badge>
                        </IndexTable.Cell>
                        <IndexTable.Cell>
                          <Button url={`/app/products/${product.id}`}>
                            Edit details
                          </Button>
                        </IndexTable.Cell>
                      </IndexTable.Row>
                    ))}
                  </IndexTable>
                )}
              </Card>
              <Text as="p" variant="bodySm" tone="subdued">
                Showing up to 50 products. &quot;Complete&quot; = at least
                one EPR number and sorting information filled in. Use Default
                details to fill many products at once; use Edit details for
                per-product overrides and packaging_materials (model, batch, serial).
              </Text>
            </BlockStack>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
