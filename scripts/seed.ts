/**
 * Demo data for local development. Runs as the owner role (bypasses RLS).
 *   npm run db:seed
 */
import { and, eq, isNull } from "drizzle-orm";
import { createDb } from "../src/db/client";
import * as s from "../src/db/schema";
import { hashPassword } from "../src/lib/auth/password";
import { generatePaymentRef, generatePublicToken } from "../src/lib/payments/reference";

const DEMO_EMAIL = "demo@stayly.local";
const DEMO_PASSWORD = "stayly-demo";

const { db, pool } = createDb(process.env.DATABASE_ADMIN_URL!, 1);

async function main() {
  const existing = await db.select().from(s.tenants).where(eq(s.tenants.slug, "demo"));
  if (existing.length) {
    // Databases seeded before login existed have a demo user without a password.
    const updated = await db
      .update(s.users)
      .set({ passwordHash: await hashPassword(DEMO_PASSWORD) })
      .where(and(eq(s.users.email, DEMO_EMAIL), isNull(s.users.passwordHash)))
      .returning({ id: s.users.id });
    console.log(
      updated.length
        ? `Seed: set password for ${DEMO_EMAIL}.`
        : "Seed: tenant 'demo' already exists, nothing to do.",
    );
    printLogin();
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .insert(s.plans)
      .values([
        { code: "free", name: "Miễn phí", maxRooms: 5, priceMonthly: 0, znsQuotaMonthly: 0 },
        { code: "starter", name: "Cơ bản", maxRooms: 30, priceMonthly: 99_000, znsQuotaMonthly: 100 },
        { code: "pro", name: "Chuyên nghiệp", maxRooms: null, priceMonthly: 299_000, znsQuotaMonthly: 500 },
      ])
      .onConflictDoNothing();
    const [starter] = await tx.select().from(s.plans).where(eq(s.plans.code, "starter"));

    const [tenant] = await tx
      .insert(s.tenants)
      .values({
        name: "Nhà trọ Demo",
        slug: "demo",
        planId: starter?.id,
        trialEndsAt: new Date(Date.now() + 14 * 86_400_000),
        settings: { invoiceRoundingStep: 1000, defaultPaymentDueDays: 5 },
      })
      .returning();
    const tenantId = tenant.id;

    const [owner] = await tx
      .insert(s.users)
      .values({
        email: DEMO_EMAIL,
        fullName: "Chủ trọ Demo",
        phone: "0900000000",
        passwordHash: await hashPassword(DEMO_PASSWORD),
      })
      .returning();
    await tx.insert(s.memberships).values({ tenantId, userId: owner.id, role: "owner" });

    const [house] = await tx
      .insert(s.properties)
      .values({ tenantId, name: "Dãy trọ Hoa Sứ", address: "12 Đường số 5, TP. Thủ Đức", billingDay: 1 })
      .returning();

    const roomRows = await tx
      .insert(s.rooms)
      .values(
        ["P101", "P102", "P103", "P201", "P202", "P203"].map((code, i) => ({
          tenantId,
          propertyId: house.id,
          code,
          floor: code.startsWith("P1") ? 1 : 2,
          areaM2: 20 + i,
          baseRent: code.startsWith("P1") ? 2_800_000 : 3_000_000,
          maxOccupants: 3,
        })),
      )
      .returning();

    const svc = await tx
      .insert(s.services)
      .values([
        { tenantId, propertyId: house.id, name: "Điện", kind: "electricity", calcMethod: "metered", unitName: "kWh", unitPrice: 3_500, sortOrder: 1 },
        { tenantId, propertyId: house.id, name: "Nước", kind: "water", calcMethod: "per_person", unitName: "người", unitPrice: 100_000, sortOrder: 2 },
        { tenantId, propertyId: house.id, name: "Internet", kind: "internet", calcMethod: "per_room", unitName: "phòng", unitPrice: 100_000, sortOrder: 3 },
        { tenantId, propertyId: house.id, name: "Gửi xe", kind: "parking", calcMethod: "per_unit", unitName: "xe", unitPrice: 80_000, sortOrder: 4, isDefault: false },
      ])
      .returning();

    const [renter] = await tx
      .insert(s.renters)
      .values({ tenantId, fullName: "Nguyễn Văn An", phone: "0911111111" })
      .returning();

    const room = roomRows[0];
    const [contract] = await tx
      .insert(s.contracts)
      .values({
        tenantId,
        roomId: room.id,
        code: "HD-2026-0001",
        status: "active",
        startDate: "2026-06-01",
        rentAmount: room.baseRent,
        depositAmount: room.baseRent,
        occupants: 2,
      })
      .returning();
    await tx.update(s.rooms).set({ status: "occupied" }).where(eq(s.rooms.id, room.id));
    await tx.insert(s.contractMembers).values({ tenantId, contractId: contract.id, renterId: renter.id, isPrimary: true });
    await tx.insert(s.contractServices).values(
      svc.map((x) => ({ tenantId, contractId: contract.id, serviceId: x.id, quantity: 1 })),
    );

    const elec = svc.find((x) => x.kind === "electricity")!;
    await tx.insert(s.meterReadings).values({
      tenantId,
      roomId: room.id,
      serviceId: elec.id,
      period: "2026-11-01",
      previousValue: 1150,
      currentValue: 1200,
    });

    await tx.insert(s.bankAccounts).values({
      tenantId,
      provider: "manual",
      bankBin: "970436",
      bankName: "Vietcombank",
      accountNumber: "0123456789",
      accountName: "NGUYEN VAN CHU TRO",
      isDefault: true,
    });

    // One empty draft invoice so the public page / matching flows have something to point at.
    await tx.insert(s.invoices).values({
      tenantId,
      contractId: contract.id,
      roomId: room.id,
      code: "HDN-202611-0001",
      period: "2026-11-01",
      publicToken: generatePublicToken(),
      paymentRef: generatePaymentRef(),
    });

    console.log(`Seed: created tenant ${tenantId} with ${roomRows.length} rooms, 1 contract.`);
  });
  printLogin();
}

function printLogin() {
  console.log(`Demo login: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
