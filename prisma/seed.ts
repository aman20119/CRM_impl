import "dotenv/config";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import { scoreLead } from "../src/lib/ai";
import { DEFAULT_TEMPLATES } from "../src/lib/messaging/defaults";

const db = new PrismaClient({ adapter: new PrismaLibSql({ url: process.env.DATABASE_URL! }) });
const withSample = process.argv.includes("--sample");

let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]!;
const between = (min: number, max: number) => Math.floor(min + rand() * (max - min + 1));
const daysAgo = (d: number, h = 10) => {
  const date = new Date();
  date.setDate(date.getDate() - d);
  date.setHours(h, between(0, 59), 0, 0);
  return date;
};

const CATALOG = [
  { make: "BMW", model: "3er", variants: ["320d xDrive", "330e M Sport", "M340i"], base: 52000, body: "Limousine" },
  { make: "BMW", model: "X5", variants: ["xDrive40i", "xDrive30d", "xDrive50e"], base: 82000, body: "SUV" },
  { make: "Audi", model: "A4", variants: ["Avant 40 TDI", "45 TFSI quattro", "S4 Avant"], base: 49000, body: "Kombi" },
  { make: "Audi", model: "Q5", variants: ["40 TDI quattro", "55 TFSI e", "Sportback 45 TFSI"], base: 61000, body: "SUV" },
  { make: "Audi", model: "e-tron GT", variants: ["quattro", "RS"], base: 106000, body: "Coupé" },
  { make: "Mercedes-Benz", model: "C-Klasse", variants: ["C 220 d", "C 300 e", "AMG C 43"], base: 54000, body: "Limousine" },
  { make: "Mercedes-Benz", model: "GLC", variants: ["GLC 300 4MATIC", "GLC 220 d", "GLC 400 e"], base: 66000, body: "SUV" },
  { make: "Mercedes-Benz", model: "EQE", variants: ["EQE 350+", "EQE 500 4MATIC"], base: 79000, body: "Limousine" },
  { make: "Porsche", model: "911", variants: ["Carrera", "Carrera 4S", "Turbo S"], base: 128000, body: "Coupé" },
  { make: "Porsche", model: "Taycan", variants: ["4S", "Turbo", "GTS"], base: 112000, body: "Limousine" },
  { make: "Volkswagen", model: "Golf", variants: ["GTI", "R 2.0 TSI", "eTSI Life"], base: 38000, body: "Kompakt" },
  { make: "Volkswagen", model: "ID.4", variants: ["Pro", "GTX"], base: 46000, body: "SUV" },
  { make: "Volvo", model: "XC60", variants: ["B5 AWD", "T8 Recharge"], base: 59000, body: "SUV" },
  { make: "Skoda", model: "Octavia", variants: ["Combi RS", "Combi Style TDI"], base: 36000, body: "Kombi" },
] as const;

const WMI: Record<string, string> = { BMW: "WBA", Audi: "WAU", "Mercedes-Benz": "W1K", Porsche: "WP0", Volkswagen: "WVW", Volvo: "YV1", Skoda: "TMB" };
const COLORS = ["Saphirschwarz", "Alpinweiß", "Mineralgrau", "Portimao Blau", "Navarra Blau", "Obsidianschwarz", "Kreide", "Polarweiß"];
const FIRST = ["Lukas", "Anna", "Maximilian", "Sophie", "Felix", "Marie", "Jonas", "Lea", "Paul", "Hannah", "Leon", "Emma", "Elias", "Mia", "Noah", "Laura", "Tim", "Julia", "David", "Katharina"];
const LAST = ["Müller", "Schmidt", "Schneider", "Fischer", "Weber", "Meyer", "Wagner", "Becker", "Schulz", "Hoffmann", "Koch", "Richter", "Klein", "Wolf", "Schröder", "Neumann", "Braun", "Zimmermann"];
const CITIES = [["80331", "München"], ["70173", "Stuttgart"], ["60311", "Frankfurt am Main"], ["50667", "Köln"], ["20095", "Hamburg"], ["10115", "Berlin"], ["40213", "Düsseldorf"]] as const;
const SOURCES = ["WEBSITE", "MOBILE_DE", "AUTOSCOUT24", "WALK_IN", "PHONE", "REFERRAL", "SOCIAL"] as const;
const LEAD_STATUSES = ["NEW", "NEW", "CONTACTED", "CONTACTED", "TEST_DRIVE", "NEGOTIATION", "WON", "LOST"] as const;
const FUEL_FOR = (variant: string) =>
  /e-tron|EQE|Taycan|ID\.|Pro|GTX/.test(variant) ? "ELECTRIC" : /330e|50e|55 TFSI e|300 e|400 e|T8/.test(variant) ? "PHEV" : /d\b|TDI|30d/.test(variant) ? "DIESEL" : /eTSI|B5/.test(variant) ? "HYBRID" : "PETROL";

async function main() {
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password || password.length < 8) throw new Error("Set SEED_ADMIN_PASSWORD (min. 8 chars) in .env");
  const passwordHash = await bcrypt.hash(password, 12);

  const owner = await db.user.upsert({
    where: { email: "owner@autopilot.example" },
    update: {},
    create: { name: "Thomas Berger", email: "owner@autopilot.example", passwordHash, role: "OWNER" },
  });
  console.log(`Owner account: ${owner.email} (password = SEED_ADMIN_PASSWORD from .env)`);

  const existingKeys = new Set((await db.messageTemplate.findMany({ select: { key: true } })).map((t) => t.key));
  const newTemplates = DEFAULT_TEMPLATES.filter((t) => !existingKeys.has(t.key));
  if (newTemplates.length) await db.messageTemplate.createMany({ data: newTemplates });
  console.log(`Message templates: ${newTemplates.length} added`);

  if (!withSample) return;
  if ((await db.vehicle.count()) > 0) {
    console.log("Sample data already present – skipping.");
    return;
  }

  const team = [
    owner,
    await db.user.create({ data: { name: "Sarah Krüger", email: "manager@autopilot.example", passwordHash, role: "MANAGER" } }),
    await db.user.create({ data: { name: "Daniel Vogel", email: "sales1@autopilot.example", passwordHash, role: "SALES" } }),
    await db.user.create({ data: { name: "Lena Hartmann", email: "sales2@autopilot.example", passwordHash, role: "SALES" } }),
    await db.user.create({ data: { name: "Peter Lang", email: "accounting@autopilot.example", passwordHash, role: "ACCOUNTING" } }),
  ];
  const sellers = team.slice(1, 4);

  const vehicles = [];
  for (let i = 0; i < 34; i++) {
    const m = pick(CATALOG);
    const variant = pick(m.variants);
    const isNew = rand() < 0.35;
    const year = isNew ? 2026 : between(2019, 2025);
    const age = 2026 - year;
    const mileage = isNew ? between(5, 50) : between(8000, 22000) * Math.max(1, age);
    const list = Math.round((m.base * (isNew ? 1 : Math.pow(0.86, age)) * (1 - mileage / 900000) * (0.95 + rand() * 0.12)) / 100) * 100;
    const purchase = Math.round((list * (isNew ? 0.86 : 0.8 + rand() * 0.08)) / 100) * 100;
    const stockDays = between(2, 140);
    const firstReg = isNew ? null : new Date(year, between(0, 11), between(1, 28));
    const nextHu = firstReg ? daysAgo(-between(-10, 700)) : null;
    vehicles.push(
      await db.vehicle.create({
        data: {
          condition: isNew ? "NEW" : "USED",
          make: m.make,
          model: m.model,
          variant,
          vin: WMI[m.make] + Array.from({ length: 14 }, () => pick([..."ABCDEFGHJKLMNPRSTUVWXYZ0123456789"])).join(""),
          hsn: String(between(1000, 9999)),
          tsn: `A${between(10, 99)}${String.fromCharCode(65 + between(0, 25))}${between(10, 99)}`.slice(0, 3),
          year,
          firstRegistration: firstReg,
          mileageKm: mileage,
          fuel: FUEL_FOR(variant),
          transmission: rand() < 0.9 ? "AUTOMATIC" : "MANUAL",
          powerKw: between(110, 450),
          color: pick(COLORS),
          bodyType: m.body,
          previousOwners: isNew ? 0 : between(1, 3),
          nextInspection: nextHu,
          purchasePrice: purchase,
          listPrice: list,
          taxation: isNew ? "REGULAR" : rand() < 0.6 ? "MARGIN" : "REGULAR",
          status: i < 26 ? (rand() < 0.15 ? "RESERVED" : "IN_STOCK") : rand() < 0.2 ? "IN_TRANSIT" : "SOLD",
          titleLocation: pick(["SAFE", "SAFE", "BANK", "SUPPLIER"]),
          stockSince: daysAgo(stockDays),
          features: "LED-Matrix, Head-Up-Display, Harman Kardon, Panoramadach, Adaptiver Tempomat, Sitzheizung",
        },
      }),
    );
  }

  const customers = [];
  for (let i = 0; i < 26; i++) {
    const first = pick(FIRST);
    const last = pick(LAST);
    const [zip, city] = pick(CITIES);
    const business = rand() < 0.2;
    const consent = rand() < 0.7;
    customers.push(
      await db.customer.create({
        data: {
          type: business ? "BUSINESS" : "PRIVATE",
          salutation: pick(["MR", "MS"]),
          firstName: first,
          lastName: last,
          company: business ? `${last} ${pick(["GmbH", "AG", "& Co. KG"])}` : null,
          vatId: business ? `DE${between(100000000, 999999999)}` : null,
          email: `${first}.${last}`.toLowerCase().replace(/ü/g, "ue").replace(/ö/g, "oe").replace(/ä/g, "ae") + "@example.com",
          phone: `+49 1${between(51, 79)} ${between(1000000, 9999999)}`,
          street: `${pick(["Haupt", "Bahnhof", "Garten", "Linden", "Schiller", "Goethe"])}straße ${between(1, 120)}`,
          zip,
          city,
          consentEmail: consent,
          consentPhone: consent || rand() < 0.5,
          consentWhatsapp: consent && rand() < 0.5,
          consentAt: consent ? daysAgo(between(5, 200)) : null,
          ownerId: pick(sellers).id,
          createdAt: daysAgo(between(5, 200)),
        },
      }),
    );
  }

  for (let i = 0; i < 42; i++) {
    const status = pick(LEAD_STATUSES);
    const vehicle = rand() < 0.8 ? pick(vehicles.slice(0, 26)) : null;
    const created = between(0, 50);
    const updated = Math.max(0, created - between(0, created));
    const first = pick(FIRST);
    const last = pick(LAST);
    const lead = {
      firstName: first,
      lastName: last,
      email: rand() < 0.85 ? `${first}.${last}${i}`.toLowerCase().replace(/[üöä]/g, "e") + "@example.com" : null,
      phone: rand() < 0.75 ? `+49 1${between(51, 79)} ${between(1000000, 9999999)}` : null,
      source: pick(SOURCES),
      status,
      budget: vehicle && rand() < 0.7 ? Math.round((vehicle.listPrice * (0.75 + rand() * 0.35)) / 500) * 500 : null,
      interest: vehicle ? `Interesse am ${vehicle.make} ${vehicle.model} ${vehicle.variant ?? ""}. Bitte um Rückruf.` : "Suche einen sportlichen Kombi bis 50.000 €.",
      nextFollowUp: status === "WON" || status === "LOST" ? null : daysAgo(between(-5, 4), between(9, 17)),
      lostReason: status === "LOST" ? pick(["Preis zu hoch", "Bei Wettbewerber gekauft", "Kein Interesse mehr"]) : null,
      vehicleId: vehicle?.id ?? null,
      assignedToId: pick(sellers).id,
      createdAt: daysAgo(created),
      updatedAt: daysAgo(updated),
    };
    const { score } = scoreLead({ ...lead, vehicle, activityCount: between(0, 4), testDriveCount: status === "TEST_DRIVE" || status === "NEGOTIATION" ? 1 : 0 });
    const created_ = await db.lead.create({ data: { ...lead, score } });
    await db.activity.create({
      data: { type: pick(["CALL", "EMAIL", "WHATSAPP", "NOTE"]), subject: pick(["Erstkontakt", "Rückruf vereinbart", "Angebot besprochen", "Probefahrt angefragt"]), leadId: created_.id, userId: lead.assignedToId, createdAt: daysAgo(updated, between(9, 18)) },
    });
  }

  const leads = await db.lead.findMany();
  for (let i = 0; i < 14; i++) {
    const day = between(-6, 10);
    const lead = pick(leads);
    await db.testDrive.create({
      data: {
        scheduledAt: day === 0 || i < 3 ? daysAgo(0, 10 + i * 2) : daysAgo(day, between(9, 17)),
        durationMin: pick([30, 45, 60]),
        status: day > 0 ? pick(["COMPLETED", "COMPLETED", "NO_SHOW"]) : "SCHEDULED",
        licenseChecked: day > 0,
        consentSigned: day > 0,
        rating: day > 0 ? between(3, 5) : null,
        feedback: day > 0 ? pick(["Sehr begeistert vom Fahrverhalten", "Möchte noch Leasingangebot", "Zu laut auf der Autobahn"]) : null,
        vehicleId: lead.vehicleId ?? pick(vehicles).id,
        leadId: lead.id,
        salespersonId: lead.assignedToId,
      },
    });
  }

  const sold = vehicles.filter((v) => v.status === "SOLD" || v.status === "RESERVED");
  const stages = ["QUOTE", "NEGOTIATION", "CONTRACT", "WON", "DELIVERED", "DELIVERED", "WON", "LOST"] as const;
  let n = 1;
  for (const v of sold) {
    const stage = v.status === "SOLD" ? pick(["WON", "DELIVERED", "DELIVERED"] as const) : pick(stages);
    const monthsBack = between(0, 5);
    const created = daysAgo(monthsBack * 30 + between(0, 25));
    await db.deal.create({
      data: {
        number: `AP-2026-${String(n++).padStart(4, "0")}`,
        stage,
        price: v.listPrice,
        discount: Math.round((v.listPrice * rand() * 0.04) / 100) * 100,
        tradeInValue: rand() < 0.3 ? between(8, 25) * 1000 : 0,
        financing: pick(["CASH", "FINANCE", "LEASING"]),
        taxation: v.taxation,
        deliveryDate: stage === "DELIVERED" ? created : null,
        customerId: pick(customers).id,
        vehicleId: v.id,
        salespersonId: pick(sellers).id,
        createdAt: created,
        updatedAt: created,
      },
    });
  }
  for (let i = 0; i < 6; i++) {
    const v = pick(vehicles.slice(0, 26));
    await db.deal.create({
      data: {
        number: `AP-2026-${String(n++).padStart(4, "0")}`,
        stage: pick(["QUOTE", "NEGOTIATION", "CONTRACT"] as const),
        price: v.listPrice,
        discount: 0,
        financing: pick(["CASH", "FINANCE", "LEASING"]),
        taxation: v.taxation,
        customerId: pick(customers).id,
        vehicleId: v.id,
        salespersonId: pick(sellers).id,
        createdAt: daysAgo(between(0, 12)),
      },
    });
  }
  console.log(`Sample data: ${vehicles.length} vehicles, ${customers.length} customers, ${leads.length} leads, ${n - 1} deals.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
