import type { LoaderFunctionArgs } from "@remix-run/node";
import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Page,
  Layout,
  Text,
  Card,
  Button,
  BlockStack,
  List,
  InlineStack,
  Badge,
  Banner,
} from "@shopify/polaris";
import { TitleBar } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import {
  eprStatus,
  metafieldFragment,
  valuesFromNode,
} from "../epr";

const SCAN_QUERY = `#graphql
  query EprScan {
    products(first: 250) {
      nodes {
        id
        ${metafieldFragment()}
      }
      pageInfo { hasNextPage }
    }
  }`;

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session, admin } = await authenticate.admin(request);

  const settings = await prisma.eprSettings.findUnique({
    where: { shop: session.shop },
  });
  const defaultsReady = Boolean(
    settings?.franceIdu.trim() && settings?.germanyLucid.trim(),
  );

  let scanned = 0;
  let complete = 0;
  let partial = 0;
  let missing = 0;
  let hasMore = false;
  try {
    const response = await admin.graphql(SCAN_QUERY);
    const gql: any = await response.json();
    const nodes = gql?.data?.products?.nodes ?? [];
    hasMore = Boolean(gql?.data?.products?.pageInfo?.hasNextPage);
    for (const node of nodes) {
      scanned += 1;
      const status = eprStatus(valuesFromNode(node));
      if (status === "complete") complete += 1;
      else if (status === "partial") partial += 1;
      else missing += 1;
    }
  } catch {
    // Stats are best-effort; the settings/products pages still work.
  }

  return json({ defaultsReady, scanned, complete, partial, missing, hasMore });
};

export default function Index() {
  const { defaultsReady, scanned, complete, partial, missing, hasMore } =
    useLoaderData<typeof loader>();

  return (
    <Page>
      <TitleBar title="EPR Packaging Info" />
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <BlockStack gap="400">
              {!defaultsReady && (
                <Banner tone="warning" title="Start with your default details">
                  <Text as="p" variant="bodyMd">
                    Enter your EPR registration numbers (France IDU,
                    Germany LUCID and any others that apply to you) once on
                    the Default details page, then apply them to your
                    products in one click.
                  </Text>
                </Banner>
              )}
              <Card>
                <BlockStack gap="400">
                  <BlockStack gap="200">
                    <Text as="h2" variant="headingMd">
                      Show your EPR packaging info on every product page
                    </Text>
                    <Text variant="bodyMd" as="p">
                      Selling into France, Germany or other EU countries
                      means extended producer responsibility (EPR) duties:
                      a France IDU number and Triman / Info-tri sorting
                      information, a Germany LUCID registration number,
                      WEEE numbers for electronics, and more. This app puts
                      those numbers and your packaging sorting information
                      on your product pages — no theme code edits. It only
                      displays what you enter; it does not register you
                      with any authority.
                    </Text>
                    <Text variant="bodyMd" as="p">
                      <b>Free and unlimited.</b> Other EPR display apps cap
                      their free plans (checked December 2026: free up to
                      20 products, or 3 passports) or charge monthly. Here
                      there are no caps:
                      unlimited products, per-product overrides, and the
                      details are stored as standard product metafields you
                      can also see and edit in the Shopify admin.
                    </Text>
                  </BlockStack>
                  <BlockStack gap="200">
                    <Text as="h3" variant="headingMd">
                      Quick start
                    </Text>
                    <List type="number">
                      <List.Item>
                        Open Default details and enter your EPR numbers and
                        default packaging sorting information.
                      </List.Item>
                      <List.Item>
                        Click &quot;Apply defaults to products&quot; — the
                        details are written to every product (empty fields
                        only, unless you choose overwrite).
                      </List.Item>
                      <List.Item>
                        Open Products to fix any product that needs different
                        details or its own packaging materials list.
                      </List.Item>
                      <List.Item>
                        In the theme editor, add the EPR Packaging Info block
                        to your product template and style it to match your
                        store.
                      </List.Item>
                    </List>
                  </BlockStack>
                  <InlineStack gap="300">
                    <Button variant="primary" url="/app/settings">
                      Default details
                    </Button>
                    <Button url="/app/products">Products</Button>
                  </InlineStack>
                </BlockStack>
              </Card>
              <Card>
                <BlockStack gap="300">
                  <Text as="h3" variant="headingMd">
                    Product coverage
                    {hasMore ? ` (first ${scanned} products)` : ""}
                  </Text>
                  <InlineStack gap="300" wrap>
                    <Badge tone="success">{`${complete} complete`}</Badge>
                    <Badge tone="attention">{`${partial} partial`}</Badge>
                    <Badge tone={missing > 0 ? "critical" : undefined}>
                      {`${missing} missing`}
                    </Badge>
                  </InlineStack>
                  <Text as="p" variant="bodySm" tone="subdued">
                    &quot;Complete&quot; means at least one EPR number and
                    your sorting information are filled in. Which numbers
                    you need depends on the countries and product
                    categories you sell. This app helps you display the
                    information; it is not legal advice, does not register
                    you anywhere, and you remain responsible for checking
                    your obligations.
                  </Text>
                </BlockStack>
              </Card>
            </BlockStack>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
