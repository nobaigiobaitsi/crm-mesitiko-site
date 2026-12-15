import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

// A real PostgreSQL engine with the minimal Supabase auth/storage schema contract.
// Supabase's HTTP Auth and Storage services are outside this test harness.
test("migrations enforce roles, assignment, validation, audit and private photos", async () => {
  const db = new PGlite();
  const owner = "00000000-0000-4000-8000-000000000001",
    tech = "00000000-0000-4000-8000-000000000002",
    agent = "00000000-0000-4000-8000-000000000003",
    outsider = "00000000-0000-4000-8000-000000000004";
  const property = "10000000-0000-4000-8000-000000000001",
    contact = "10000000-0000-4000-8000-000000000002",
    photo = "20000000-0000-4000-8000-000000000001";
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema storage;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      grant usage on schema public,auth,storage to anon,authenticated;
      grant execute on function auth.uid() to anon,authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select,insert,delete on storage.objects to authenticated;
    `);
    await db.exec(
      await readFile(
        new URL("../supabase/001_crm.sql", import.meta.url),
        "utf8",
      ),
    );
    await db.exec(
      await readFile(
        new URL("../supabase/002_team_and_photos.sql", import.meta.url),
        "utf8",
      ),
    );
    for (const migration of ["003_website_publication.sql", "004_photo_order.sql", "005_contact_details.sql"]) {
      await db.exec(await readFile(new URL("../supabase/" + migration, import.meta.url), "utf8"));
    }
    for (const [id, role] of [
      [owner, "owner"],
      [tech, "technical"],
      [agent, "agent"],
    ]) {
      await db.query("insert into auth.users(id) values ($1)", [id]);
      await db.query(
        "insert into public.crm_members(id,name,role) values ($1,$2,$3)",
        [id, role, role],
      );
    }
    await db.query("insert into auth.users(id) values ($1)", [outsider]);
    async function as(id, role = "authenticated") {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        id,
      ]);
      await db.exec(`set role ${role}`);
    }
    const data = {
      title: "Test home",
      code: "LF-TEST",
      area: "Athens",
      price: "100000",
      sqm: "90",
      beds: "2",
      type: "Διαμέρισμα",
      transaction: "Πώληση",
      status: "Διαθέσιμο",
      publication: "Εγκεκριμένο",
    };
    await as(owner);
    await db.query(
      "insert into public.crm_records(id,kind,data,assigned_to) values ($1,'contact',$2,$3)",
      [
        contact,
        JSON.stringify({ title: "Test contact", type: "Κατασκευαστική" }),
        owner,
      ],
    );
    await db.query(
      "insert into public.crm_records(id,kind,data,assigned_to) values ($1,'property',$2,$3)",
      [property, JSON.stringify(data), agent],
    );
    assert.equal(
      (await db.query("select * from public.crm_audit")).rows.length,
      2,
    );
    for (const type of ["Ιδιοκτήτης", "Αγοραστής", "Ενοικιαστής", "Συνεργάτης", "Κατασκευαστική"]) {
      const { rows } = await db.query(
        "update public.crm_records set data=data || $2::jsonb where id=$1 returning data",
        [contact, JSON.stringify({ type, website: "example.gr" })],
      );
      assert.equal(rows[0].data.website, "example.gr");
      assert.equal(rows[0].data.type, type);
    }
    await assert.rejects(
      db.query("update public.crm_records set data=data || $2::jsonb where id=$1", [
        contact, JSON.stringify({ type: "Unknown" }),
      ]),
      /ιδιότητα/,
    );
    await as(tech);
    assert.equal(
      (await db.query("select * from public.crm_records")).rows.length,
      2,
    );
    await db.query(
      "update public.crm_records set data=jsonb_set(data,'{notes}','\"Tech update\"') where id=$1",
      [property],
    );
    await as(agent);
    assert.equal(
      (await db.query("select * from public.crm_records")).rows.length,
      1,
    );
    assert.equal(
      (await db.query("select * from public.crm_audit")).rows.length,
      0,
    );
    assert.equal(
      (
        await db.query(
          "delete from public.crm_records where id=$1 returning id",
          [property],
        )
      ).rows.length,
      0,
    );
    await assert.rejects(
      db.query("update public.crm_records set assigned_to=$1 where id=$2", [
        owner,
        property,
      ]),
    );
    await assert.rejects(
      db.query(
        "update public.crm_records set data=jsonb_set(data,'{contact}',to_jsonb($1::text)) where id=$2",
        [contact, property],
      ),
      /προσβάσιμη/,
    );
    await db.query(
      "update public.crm_records set data=jsonb_set(data,'{notes}','\"Agent update\"') where id=$1",
      [property],
    );
    assert.equal(
      (
        await db.query("select data from public.crm_records where id=$1", [
          property,
        ])
      ).rows[0].data.publication,
      "Προς έγκριση",
    );
    await assert.rejects(
      db.query(
        "update public.crm_records set data=jsonb_set(data,'{publication}','\"Εγκεκριμένο\"') where id=$1",
        [property],
      ),
      /έγκριση/,
    );
    await assert.rejects(
      db.query(
        "update public.crm_records set data=jsonb_set(data,'{price}','\"-1\"') where id=$1",
        [property],
      ),
      /αριθμός/,
    );
    await assert.rejects(
      db.query(
        "update public.crm_records set data=jsonb_set(data,'{sqm}','null') where id=$1",
        [property],
      ),
      /κείμενο/,
    );
    await assert.rejects(
      db.query("update public.crm_members set role='owner' where id=$1", [
        agent,
      ]),
    );
    await assert.rejects(
      db.query(
        "insert into public.crm_audit(record_id,action,title) values ($1,'DELETE','fake')",
        [property],
      ),
    );
    const path = `${property}/${photo}.jpg`;
    await db.query(
      "insert into storage.objects(bucket_id,name) values('property-photos',$1)",
      [path],
    );
    await db.query(
      "insert into public.crm_photos(id,property_id,path) values($1,$2,$3)",
      [photo, property, path],
    );
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      1,
    );
    assert.equal(
      (await db.query("delete from storage.objects returning id")).rows.length,
      0,
    );
    assert.equal(
      (await db.query("delete from public.crm_photos returning id")).rows
        .length,
      0,
    );
    await as(outsider);
    for (const table of [
      "crm_records",
      "crm_members",
      "crm_audit",
      "crm_photos",
    ])
      assert.equal(
        (await db.query(`select * from public.${table}`)).rows.length,
        0,
      );
    assert.equal(
      (await db.query("select * from storage.objects")).rows.length,
      0,
    );
    await as("", "anon");
    await assert.rejects(db.query("select * from public.crm_records"));
    await as(owner);
    await assert.rejects(
      db.query("delete from public.crm_records where id=$1", [property]),
      /foreign key/,
    );
    await db.exec("delete from storage.objects; delete from public.crm_photos");
    await db.query("delete from public.crm_records where id=$1", [property]);
    assert.equal(
      (await db.query("select * from public.crm_audit where action='DELETE'"))
        .rows.length,
      1,
    );
    // Apply the new migration to a populated CRM, as the office will do on upgrade.
    await db.exec("reset role");
    await db.exec(await readFile(new URL("../supabase/006_private_properties.sql", import.meta.url), "utf8"));
    await as(owner);
    assert.equal((await db.query("select id from public.crm_records where id=$1", [contact])).rows.length, 1);
    const privateId = "30000000-0000-4000-8000-000000000001";
    const privatePhoto = "40000000-0000-4000-8000-000000000001";
    const privatePath = `${privateId}/${privatePhoto}.jpg`;
    const privateData = {
      title: "Private example", code: "LF-PR-1", area: "Γλυφάδα", type: "Διαμέρισμα",
      status: "Διαθέσιμο", transaction: "Πώληση", contact, notes: "Confidential",
    };
    await db.query("insert into public.crm_private_properties(id,data,assigned_to) values ($1,$2,$3)", [privateId, privateData, owner]);
    await assert.rejects(db.query("delete from public.crm_records where id=$1", [contact]), /foreign key/);
    await assert.rejects(db.query("update public.crm_private_properties set data=data || $2::jsonb where id=$1",
      [privateId, { publication: "Εγκεκριμένο" }]), /πεδία/);
    assert.deepEqual((await db.query("select id from public.crm_records where id=$1", [privateId])).rows, []);
    assert.deepEqual((await db.query("select id from public.crm_audit where record_id=$1", [privateId])).rows, []);
    await db.query("insert into storage.objects(bucket_id,name) values('private-property-photos',$1)", [privatePath]);
    await db.query("insert into public.crm_private_photos(id,property_id,path) values($1,$2,$3)", [privatePhoto,privateId,privatePath]);
    assert.equal((await db.query("select count(*)::int as n from public.crm_private_photos")).rows[0].n,1);
    await db.query("select public.leaf_reorder_private_photos($1,$2)", [privateId,[privatePhoto]]);
    await assert.rejects(db.query("select public.leaf_reorder_private_photos($1,$2)", [privateId,[]]), /άλλαξαν/);
    await db.exec("reset role");
    assert.equal((await db.query("select public from storage.buckets where id='private-property-photos'")).rows[0].public,false);
    await db.exec("set role service_role");
    await assert.rejects(db.query("select public.leaf_website_commit($1,$2)", [privateId,{id:"private"}]), /εγκεκριμένο/);
    assert.deepEqual((await db.query("select public.leaf_website_export() as snapshot")).rows[0].snapshot.listings,[]);
    await as(tech);
    assert.equal((await db.query("select id from public.crm_private_properties")).rows.length,1);
    await as(agent);
    assert.deepEqual((await db.query("select id from public.crm_private_properties")).rows,[]);
    assert.deepEqual((await db.query("select id from public.crm_private_photos")).rows,[]);
    assert.deepEqual((await db.query("select name from storage.objects where bucket_id='private-property-photos'")).rows,[]);
    await assert.rejects(db.query("select public.leaf_reorder_private_photos($1,$2)", [privateId,[privatePhoto]]), /επιτρέπεται/);
    await as(owner);
    await db.query("update public.crm_private_properties set assigned_to=$1 where id=$2", [agent,privateId]);
    await as(agent);
    assert.equal((await db.query("select path from public.crm_private_photos")).rows[0].path, privatePath);
    assert.equal((await db.query("select name from storage.objects where bucket_id='private-property-photos'")).rows[0].name, privatePath);
    await db.query("update public.crm_private_properties set data=data || $2::jsonb where id=$1", [privateId,{price:"125000"}]);
    assert.deepEqual((await db.query("delete from public.crm_private_properties returning id")).rows,[]);
    await as("", "anon");
    await assert.rejects(db.query("select id from public.crm_private_properties"));
    await assert.rejects(db.query("select path from public.crm_private_photos"));
    await as(owner);
    await db.exec("delete from storage.objects where bucket_id='private-property-photos'; delete from public.crm_private_photos;");
    assert.equal((await db.query("delete from public.crm_private_properties returning id")).rows[0].id, privateId);
    // Migration 007 runs against existing members and uses the selected user's UID.
    await db.exec("reset role");
    const approvalSql = (await readFile(new URL("../supabase/007_agent_approval.sql", import.meta.url), "utf8"))
      .replace("YOUR_USER_UID", tech);
    await db.exec(approvalSql);
    await db.exec(approvalSql);
    assert.deepEqual((await db.query("select id from public.crm_members where listing_approver")).rows, [{ id: tech }]);
    const other = "10000000-0000-4000-8000-000000000005";
    const taskData = { title: "Call", date: "2026-12-10", priority: "Κανονική", status: "Ανοιχτή", property: other };
    const requestData = { title: "Search", budget: "500000", transaction: "Πώληση", status: "Ενεργή" };
    const draft = { ...data, publication: "Πρόχειρο" };
    const pending = { ...data, publication: "Προς έγκριση" };
    const insertProperty = (id, values, member) => db.query(
      "insert into public.crm_records(id,kind,data,assigned_to) values ($1,'property',$2,$3) returning *",
      [id, values, member],
    );
    const editProperty = (changes) => db.query(
      "update public.crm_records set data=data || $2::jsonb where id=$1 returning *", [property, changes],
    );
    const publish = (actor, version, title) => db.query(
      "select public.leaf_website_commit($1,$2,$3,$4)", [property, { id: "listing", title }, actor, version],
    );
    await as(tech);
    await insertProperty(other, { ...data, code: "LF-OTHER", contact, notes: "hidden", address: "hidden",
      website_json: JSON.stringify({ locales: { el: { description: "Greek description", secret: "hidden" } }, private: "hidden" }) }, owner);
    const otherPath = other + "/" + photo + ".jpg";
    await db.query("insert into storage.objects(bucket_id,name) values('property-photos',$1)", [otherPath]);
    await db.query("insert into public.crm_photos(property_id,id,path) values($1,$2,$3)", [other, photo, otherPath]);
    await as(agent);
    const summaries = (await db.query("select * from public.crm_other_listings()")).rows;
    assert.equal(summaries.length, 1);
    assert.equal(summaries[0].data.code, "LF-OTHER");
    assert.equal(JSON.parse(summaries[0].data.website_json).locales.el.description, "Greek description");
    assert.equal(summaries[0].data.website_json.includes("hidden"), false);
    for (const key of ["address", "notes", "contact"]) assert.equal(key in summaries[0].data, false);
    assert.equal((await db.query("select * from public.crm_records where id=$1", [other])).rows.length, 0);
    assert.equal((await db.query("update public.crm_records set data=data where id=$1 returning id", [other])).rows.length, 0);
    assert.equal((await db.query("select * from storage.objects where name=$1", [otherPath])).rows.length, 1);
    assert.equal((await db.query("select * from public.crm_photos where property_id=$1", [other])).rows.length, 1);
    await assert.rejects(db.query("select public.leaf_reorder_photos($1,$2)", [other,[photo]]), /επιτρέπεται/);
    await assert.rejects(db.query("update public.crm_members set listing_approver=true where id=$1", [agent]));
    await assert.rejects(insertProperty(property, data, agent), /έγκριση/);
    await assert.rejects(insertProperty(property, pending, owner));
    await insertProperty(property, draft, agent);
    await editProperty({ publication: "Προς έγκριση" });
    await insertProperty("10000000-0000-4000-8000-000000000007", { ...pending, code: "LF-DIRECT" }, agent);
    await assert.rejects(editProperty({ publication: "Εγκεκριμένο" }), /έγκριση/);
    const myContact = (await db.query(
      "insert into public.crm_records(kind,data,assigned_to) values ('contact',$1,$2) returning id",
      [{ title: "My contact", type: "Αγοραστής" }, agent],
    )).rows[0].id;
    for (const [kind, values] of [["request", { ...requestData, contact: myContact }], ["task", taskData]]) {
      const result = await db.query("insert into public.crm_records(kind,data,assigned_to) values($1,$2,$3) returning id",
        [kind, values, agent]);
      assert.equal(result.rows.length, 1);
    }
    // Upgrade an existing request without changing its finite budget.
    await db.exec("reset role");
    const optionalBudgetSql = await readFile(new URL("../supabase/008_optional_request_budget.sql", import.meta.url), "utf8");
    await db.exec(optionalBudgetSql);
    await db.exec(optionalBudgetSql);
    await as(agent);
    assert.equal((await db.query("select data->>'budget' as budget from public.crm_records where kind='request'")).rows[0].budget, "500000");
    const insertRequest = (values) => db.query(
      "insert into public.crm_records(kind,data,assigned_to) values('request',$1,$2) returning id,data",
      [values, agent],
    );
    const unlimited = { title: "Unlimited search", contact: myContact, transaction: "Πώληση", status: "Ενεργή" };
    const savedRequest = (await insertRequest(unlimited)).rows[0];
    assert.equal(Object.hasOwn(savedRequest.data, "budget"), false);
    const area = "Κηφισιά · Γλυφάδα · Βάρη - Βάρκιζα";
    const multiArea = (await insertRequest({ ...unlimited, area })).rows[0];
    assert.equal(multiArea.data.area, area);
    for (const budget of ["", "0", "120000.50"]) {
      const saved = (await insertRequest({ ...unlimited, budget })).rows[0];
      assert.equal(saved.data.budget, budget);
    }
    const updateBudget = (budget) => db.query(
      "update public.crm_records set data=data || $2::jsonb where id=$1 returning data",
      [savedRequest.id, { budget }],
    );
    assert.equal((await updateBudget("250000")).rows[0].data.budget, "250000");
    assert.equal((await updateBudget("")).rows[0].data.budget, "");
    const withoutBudget = await db.query(
      "update public.crm_records set data=data - 'budget' where id=$1 returning data", [savedRequest.id],
    );
    assert.equal(Object.hasOwn(withoutBudget.rows[0].data, "budget"), false);
    for (const budget of ["-1", "abc", "100.001"]) {
      await assert.rejects(insertRequest({ ...unlimited, budget }), /Μη έγκυρος αριθμός: budget/);
      await assert.rejects(updateBudget(budget), /Μη έγκυρος αριθμός: budget/);
    }
    for (const field of ["contact", "transaction", "status"]) {
      const incomplete = { ...unlimited };
      delete incomplete[field];
      await assert.rejects(insertRequest(incomplete), /Λείπει υποχρεωτικό πεδίο/);
    }
    await assert.rejects(publish(agent, null, "agent"));
    await as(owner);
    await assert.rejects(editProperty({ publication: "Εγκεκριμένο" }), /έγκριση/);
    await assert.rejects(publish(owner, null, "owner"));
    await as(tech);
    const approved = (await editProperty({ publication: "Εγκεκριμένο", contact })).rows[0];
    const version = async () => (await db.query("select updated_at::text as v from public.crm_records where id=$1",[property])).rows[0].v;
    assert.equal(approved.data.publication, "Εγκεκριμένο");
    const initialVersion = await version();
    await db.exec("set role service_role");
    await assert.rejects(publish(owner, initialVersion, "wrong UID"), /επιτρέπεται/);
    await publish(tech, initialVersion, "first");
    await as(agent);
    const newPhoto = "20000000-0000-4000-8000-000000000006";
    await db.query("insert into public.crm_photos(property_id,id,path) values($1,$2,$3)", [property,newPhoto,property+"/"+newPhoto+".jpg"]);
    const status = async () => (await db.query("select data->>'publication' as state from public.crm_records where id=$1", [property])).rows[0].state;
    assert.equal(await status(), "Προς έγκριση");
    await as(tech);
    await editProperty({ publication: "Εγκεκριμένο" });
    await as(agent);
    await db.query("select public.leaf_reorder_photos($1,$2)", [property,[newPhoto]]);
    assert.equal(await status(), "Προς έγκριση");
    await as(tech);
    await editProperty({ publication: "Εγκεκριμένο" });
    await as(agent);
    await editProperty({ title: "agent changes" });
    assert.equal(await status(), "Προς έγκριση");
    const pendingVersion = await version();
    await db.exec("set role service_role");
    await assert.rejects(publish(tech, pendingVersion, "pending"), /έγκριση/);
    assert.equal((await db.query("select public.leaf_website_export() as snapshot")).rows[0].snapshot.listings[0].title, "first");
    await as(tech);
    await editProperty({ publication: "Εγκεκριμένο" });
    const finalVersion = await version();
    await db.exec("set role service_role");
    await assert.rejects(publish(tech, initialVersion, "stale"), /άλλαξε/);
    await publish(tech, finalVersion, "final");
    await as(outsider);
    assert.deepEqual((await db.query("select * from public.crm_other_listings()")).rows, []);
    await db.exec("reset role");
    await db.query("update public.crm_members set active=false where id=$1", [
      agent,
    ]);
    await as(agent);
    assert.deepEqual((await db.query("select * from public.crm_other_listings()")).rows, []);
    assert.equal(
      (await db.query("select * from public.crm_records")).rows.length,
      0,
    );
  } finally {
    await db.close();
  }
});
