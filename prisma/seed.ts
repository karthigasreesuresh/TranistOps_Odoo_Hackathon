import { PrismaClient, DriverStatus, VehicleStatus, TripStatus } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import bcrypt from "bcrypt";

// Load configuration for Prisma 7
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Starting database seed with metric parameters...");

  // 1. Seed Permissions
  const permissionsList = [
    { name: "VIEW_DASHBOARD", description: "Access general operation KPIs on dashboard" },
    { name: "FLEET_ALL", description: "Full vehicle registry and maintenance access" },
    { name: "TRIPS_ALL", description: "Trip scheduling and dispatches" },
    { name: "DRIVERS_ALL", description: "Driver licenses, profiles, and safety stats" },
    { name: "FINANCE_ALL", description: "Fuel receipts, tolls, expenses, and analytics sheets" },
    { name: "SETTINGS_ALL", description: "Manage operator accounts, roles, and settings" },
  ];

  console.log("Seeding permissions...");
  const dbPermissions: { [key: string]: any } = {};
  for (const perm of permissionsList) {
    const created = await prisma.permission.upsert({
      where: { name: perm.name },
      update: {},
      create: { name: perm.name },
    });
    dbPermissions[perm.name] = created;
  }

  // 2. Seed Roles and Associate Permissions
  const rolesWithPermissions = [
    {
      name: "Fleet Manager",
      description: "Full platform control and fleet operations administration",
      perms: ["VIEW_DASHBOARD", "FLEET_ALL", "TRIPS_ALL", "DRIVERS_ALL", "FINANCE_ALL", "SETTINGS_ALL"],
    },
    {
      name: "Dispatcher",
      description: "Manages trip schedules, routes, and dispatches drivers",
      perms: ["VIEW_DASHBOARD", "TRIPS_ALL"],
    },
    {
      name: "Safety Officer",
      description: "Monitors driver licensing, safety scores, and safety compliance reports",
      perms: ["VIEW_DASHBOARD", "DRIVERS_ALL"],
    },
    {
      name: "Financial Analyst",
      description: "Manages fuel receipts, travel expenses, operational costs, and reports",
      perms: ["VIEW_DASHBOARD", "FINANCE_ALL"],
    },
  ];

  console.log("Seeding roles and linking permissions...");
  const dbRoles: { [key: string]: any } = {};
  for (const r of rolesWithPermissions) {
    const role = await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: {
        name: r.name,
        description: r.description,
      },
    });
    dbRoles[r.name] = role;

    await prisma.rolePermission.deleteMany({
      where: { roleId: role.id },
    });

    await prisma.rolePermission.createMany({
      data: r.perms.map((pName) => ({
        roleId: role.id,
        permissionId: dbPermissions[pName].id,
      })),
    });
  }

  // 3. Seed Default Role Demo Users
  console.log("Seeding demo accounts...");
  const defaultPasswordHash = await bcrypt.hash("Password@123", 10);

  const managerUser = await prisma.user.upsert({
    where: { email: "manager@transitops.com" },
    update: { passwordHash: defaultPasswordHash, roleId: dbRoles["Fleet Manager"].id },
    create: {
      email: "manager@transitops.com",
      passwordHash: defaultPasswordHash,
      firstName: "Alex",
      lastName: "Mercer",
      roleId: dbRoles["Fleet Manager"].id,
      status: "active",
    },
  });

  const dispatcherUser = await prisma.user.upsert({
    where: { email: "dispatcher@transitops.com" },
    update: { passwordHash: defaultPasswordHash, roleId: dbRoles["Dispatcher"].id },
    create: {
      email: "dispatcher@transitops.com",
      passwordHash: defaultPasswordHash,
      firstName: "Sarah",
      lastName: "Jenkins",
      roleId: dbRoles["Dispatcher"].id,
      status: "active",
    },
  });

  const safetyUser = await prisma.user.upsert({
    where: { email: "safety@transitops.com" },
    update: { passwordHash: defaultPasswordHash, roleId: dbRoles["Safety Officer"].id },
    create: {
      email: "safety@transitops.com",
      passwordHash: defaultPasswordHash,
      firstName: "Robert",
      lastName: "Chen",
      roleId: dbRoles["Safety Officer"].id,
      status: "active",
    },
  });

  const financeUser = await prisma.user.upsert({
    where: { email: "finance@transitops.com" },
    update: { passwordHash: defaultPasswordHash, roleId: dbRoles["Financial Analyst"].id },
    create: {
      email: "finance@transitops.com",
      passwordHash: defaultPasswordHash,
      firstName: "Elena",
      lastName: "Rostova",
      roleId: dbRoles["Financial Analyst"].id,
      status: "active",
    },
  });

  // 4. Seed Vehicles (Fleet Registry)
  console.log("Seeding vehicles...");
  const vehicle1 = await prisma.vehicle.upsert({
    where: { registrationNumber: "TX-784-KLP" },
    update: {},
    create: {
      registrationNumber: "TX-784-KLP",
      name: "Freightliner",
      model: "Cascadia",
      type: "Semi Truck",
      maxLoadCapacity: 20400.0, // kg
      odometer: 12450,
      acquisitionCost: 145000.0,
      purchaseDate: new Date("2024-01-15"),
      status: VehicleStatus.Available,
    },
  });

  const vehicle2 = await prisma.vehicle.upsert({
    where: { registrationNumber: "CA-902-ZQA" },
    update: {},
    create: {
      registrationNumber: "CA-902-ZQA",
      name: "Ford",
      model: "F-550 Super Duty",
      type: "Flatbed",
      maxLoadCapacity: 8850.0, // kg
      odometer: 48900,
      acquisitionCost: 89000.0,
      purchaseDate: new Date("2023-04-10"),
      status: VehicleStatus.On_Trip,
    },
  });

  const vehicle3 = await prisma.vehicle.upsert({
    where: { registrationNumber: "NY-452-MMB" },
    update: {},
    create: {
      registrationNumber: "NY-452-MMB",
      name: "Mercedes-Benz",
      model: "Sprinter",
      type: "Cargo Van",
      maxLoadCapacity: 2270.0, // kg
      odometer: 73100,
      acquisitionCost: 52000.0,
      purchaseDate: new Date("2022-09-01"),
      status: VehicleStatus.In_Shop,
    },
  });

  // 5. Seed Drivers
  console.log("Seeding drivers...");
  const driver1 = await prisma.driver.upsert({
    where: { licenseNumber: "DL-TX98412" },
    update: {},
    create: {
      name: "John Doe",
      email: "john.doe@transitops.com",
      licenseNumber: "DL-TX98412",
      licenseCategory: "Class A CDL",
      licenseExpiryDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000), // Expiries in 15 days
      contactNumber: "+1-555-0199",
      address: "102 Industrial Blvd, Austin, TX",
      emergencyContact: "Jane Doe (+1-555-0100)",
      safetyScore: 98.5,
      yearsOfExperience: 6,
      status: DriverStatus.Available,
    },
  });

  const driver2 = await prisma.driver.upsert({
    where: { licenseNumber: "DL-CA00921" },
    update: {},
    create: {
      name: "Marcus Ramos",
      email: "marcus.ramos@transitops.com",
      licenseNumber: "DL-CA00921",
      licenseCategory: "Class A CDL",
      licenseExpiryDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000), // Expiries in 45 days
      contactNumber: "+1-555-0155",
      address: "405 Sunset Blvd, Los Angeles, CA",
      emergencyContact: "Rita Ramos (+1-555-0200)",
      safetyScore: 92.0,
      yearsOfExperience: 8,
      status: DriverStatus.On_Trip,
    },
  });

  // 5.1 Seed Violations for Drivers
  console.log("Seeding driver safety violations...");
  await prisma.violation.deleteMany({});
  await prisma.violation.create({
    data: {
      driverId: driver2.id,
      type: "Speeding Infraction",
      fineAmount: 150.00,
      date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // 10 days ago
      status: "Paid",
      notes: "Radar clocked driver going 82 mph in a 70 mph lane."
    }
  });

  // 6. Seed Trips
  console.log("Seeding trips...");
  const trip1 = await prisma.trip.upsert({
    where: { tripNumber: "TRIP-2026-1001" },
    update: {},
    create: {
      tripNumber: "TRIP-2026-1001",
      driverId: driver2.id,
      vehicleId: vehicle2.id,
      status: TripStatus.Dispatched,
      originAddress: "Dallas Logistics Center, TX",
      destinationAddress: "Houston Port Terminal, TX",
      scheduledStart: new Date("2026-07-15T08:00:00Z"),
      scheduledEnd: new Date("2026-07-15T13:00:00Z"),
      estimatedDistanceKm: 386.24,
      cargoType: "Industrial Valves",
      cargoWeight: 8391.4, // kg
      revenue: 618.00,
      notes: "Customer requires dock delivery before 2 PM.",
    },
  });

  const trip2 = await prisma.trip.upsert({
    where: { tripNumber: "TRIP-2026-1002" },
    update: {},
    create: {
      tripNumber: "TRIP-2026-1002",
      driverId: driver1.id,
      vehicleId: vehicle1.id,
      status: TripStatus.Completed,
      originAddress: "Austin warehouse, TX",
      destinationAddress: "San Antonio Hub, TX",
      scheduledStart: new Date(Date.now() - 24 * 60 * 60 * 1000),
      scheduledEnd: new Date(Date.now() - 20 * 60 * 60 * 1000),
      actualStart: new Date(Date.now() - 24 * 60 * 60 * 1000),
      actualEnd: new Date(Date.now() - 20 * 60 * 60 * 1000),
      estimatedDistanceKm: 128.5,
      actualDistanceKm: 128.5,
      cargoType: "Electronic Parts",
      cargoWeight: 1200.0,
      revenue: 205.60,
      fuelConsumed: 45.2,
      notes: "Completed without incident.",
    },
  });

  // 7. Seed Fuel Logs
  console.log("Seeding fuel logs...");
  await prisma.fuelLog.create({
    data: {
      vehicleId: vehicle2.id,
      driverId: driver2.id,
      refuelDate: new Date(),
      fuelQtyLiters: 180.5,
      cost: 295.5,
      odometerReading: 49100,
      fuelStation: "Pilot Travel Center #29",
    },
  });

  // 8. Seed Maintenance Logs
  console.log("Seeding maintenance logs...");
  await prisma.maintenanceLog.create({
    data: {
      vehicleId: vehicle3.id,
      maintenanceType: "Routine inspection",
      description: "Perform standard 50k oil and brake inspection check.",
      cost: 450.0,
      estimatedCost: 450.0,
      status: "in_progress",
      scheduledDate: new Date(),
      performedBy: "Fleet Care Center Austin",
      workshop: "Fleet Care Center Austin",
      mechanic: "David Miller",
    },
  });

  // 9. Seed Expenses
  console.log("Seeding expenses...");
  await prisma.expense.create({
    data: {
      tripId: trip1.id,
      driverId: driver2.id,
      category: "toll",
      amount: 45.0,
      date: new Date(),
      description: "I-10 Tollway bridge fees.",
      status: "approved",
      approvedById: managerUser.id,
      approvedAt: new Date(),
    },
  });

  await prisma.expense.create({
    data: {
      tripId: trip1.id,
      driverId: driver2.id,
      category: "lodging",
      amount: 120.0,
      date: new Date(),
      description: "Overnight layover stay in Houston.",
      status: "pending",
    },
  });

  // 10. Seed Documents (expiring warnings)
  console.log("Seeding vehicle / driver documents...");
  await prisma.document.create({
    data: {
      entityType: "vehicle",
      entityId: vehicle1.id,
      documentType: "registration",
      documentNumber: "DOT-8941-K",
      expiryDate: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000), // Expiries in 18 days
      fileUrl: "/docs/dot-safety-card.pdf",
      status: "active",
    },
  });

  await prisma.document.create({
    data: {
      entityType: "vehicle",
      entityId: vehicle2.id,
      documentType: "insurance",
      documentNumber: "INS-CA-00921",
      expiryDate: new Date(Date.now() + 40 * 24 * 60 * 60 * 1000), // Expiries in 40 days
      fileUrl: "/docs/insurance.pdf",
      status: "active",
    },
  });

  // 11. Seed Audit Logs for Activity Timeline
  console.log("Seeding setup and operations audit logs...");
  await prisma.auditLog.deleteMany({}); // clear for clean timeline
  await prisma.auditLog.createMany({
    data: [
      {
        userId: managerUser.id,
        action: "VEHICLE_REGISTER",
        entityName: "vehicles",
        entityId: vehicle1.id,
        ipAddress: "192.168.1.10",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        newValues: { name: vehicle1.name, reg: vehicle1.registrationNumber },
      },
      {
        userId: managerUser.id,
        action: "DRIVER_ADDED",
        entityName: "drivers",
        entityId: driver1.id,
        ipAddress: "192.168.1.10",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        newValues: { name: driver1.name, license: driver1.licenseNumber },
      },
      {
        userId: dispatcherUser.id,
        action: "TRIP_CREATED",
        entityName: "trips",
        entityId: trip1.id,
        ipAddress: "192.168.1.12",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
        newValues: { tripNumber: trip1.tripNumber, route: `${trip1.originAddress} to ${trip1.destinationAddress}` },
      },
      {
        userId: dispatcherUser.id,
        action: "TRIP_DISPATCHED",
        entityName: "trips",
        entityId: trip1.id,
        ipAddress: "192.168.1.12",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
        newValues: { tripNumber: trip1.tripNumber },
      },
      {
        userId: dispatcherUser.id,
        action: "TRIP_COMPLETED",
        entityName: "trips",
        entityId: trip2.id,
        ipAddress: "192.168.1.12",
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15",
        newValues: { tripNumber: trip2.tripNumber },
      },
      {
        userId: managerUser.id,
        action: "MAINTENANCE_STARTED",
        entityName: "vehicles",
        entityId: vehicle3.id,
        ipAddress: "192.168.1.10",
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0.0.0",
        newValues: { vehicleName: vehicle3.name, action: "Inspection Started" },
      },
      {
        userId: financeUser.id,
        action: "FUEL_LOG_ADDED",
        entityName: "vehicles",
        entityId: vehicle2.id,
        ipAddress: "192.168.1.15",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) Mobile/15E148",
        newValues: { amount: "$295.50", liters: "180.5L" },
      },
      {
        userId: financeUser.id,
        action: "EXPENSE_ADDED",
        entityName: "trips",
        entityId: trip1.id,
        ipAddress: "192.168.1.15",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) Mobile/15E148",
        newValues: { category: "lodging", amount: "$120.00" },
      },
    ]
  });

  console.log("Database seed completed successfully with metric parameters!");
}

main()
  .catch((e) => {
    console.error("Error during seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
