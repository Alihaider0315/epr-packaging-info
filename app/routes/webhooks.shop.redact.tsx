import type { ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // GDPR shop/redact: sent 48 hours after a shop uninstalls the app.
  // Erase everything this app stored for the shop: its sessions and its
  // EPR default details. (EPR info written to product metafields
  // belongs to the merchant's products and stays in their store, where
  // they can keep or delete it — it is their compliance data, not ours.)
  await db.session.deleteMany({ where: { shop } });
  await db.eprSettings.deleteMany({ where: { shop } });

  return new Response();
};
