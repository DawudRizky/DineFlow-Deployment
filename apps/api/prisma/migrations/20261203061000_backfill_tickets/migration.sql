-- Backfill legacy local tickets once; subsequent prints use frozen metadata.
UPDATE "Ticket" t SET "snapshot" = jsonb_build_object(
 'number',o."number",
 'outlet',jsonb_build_object('name',u."name",'paperWidth',u."paperWidth",'table',d."label"),
 'lines',(SELECT jsonb_agg(jsonb_build_object('name',l."name",'quantity',l."quantity",'note',l."note",'modifiers',COALESCE((SELECT jsonb_agg(jsonb_build_object('name',m->>'name')) FROM jsonb_array_elements(l."modifiers") m),'[]'::jsonb))) FROM "OrderLine" l WHERE l."orderId"=o."id")
) FROM "Order" o JOIN "Outlet" u ON u."id"=o."outletId" JOIN "DiningSession" s ON s."id"=o."sessionId" JOIN "DiningTable" d ON d."id"=s."tableId"
WHERE t."orderId"=o."id" AND t."snapshot"='{}'::jsonb;
