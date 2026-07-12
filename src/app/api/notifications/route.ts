import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ninetyDays = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

    // Fetch alerts in parallel
    const [expiringDrivers, expiringDocs, vehiclesInShop, pendingExpenses, recentCompletedTri] = await Promise.all([
      db.driver.findMany({
        where: { licenseExpiryDate: { lte: ninetyDays } },
        orderBy: { licenseExpiryDate: "asc" },
        take: 3,
      }),
      db.document.findMany({
        where: { expiryDate: { lte: ninetyDays } },
        orderBy: { expiryDate: "asc" },
        take: 3,
      }),
      db.vehicle.findMany({
        where: { status: "In_Shop" },
        take: 3,
      }),
      db.expense.findMany({
        where: { status: "pending" },
        include: { driver: true },
        take: 3,
      }),
      db.trip.findMany({
        where: { status: "Completed" },
        orderBy: { updatedAt: "desc" },
        take: 3,
      }),
    ]);

    const notifications: any[] = [];
    let idCounter = 1;

    // CDL Expirations
    expiringDrivers.forEach((d) => {
      const days = Math.ceil((d.licenseExpiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      notifications.push({
        id: `drv-${idCounter++}`,
        title: "CDL License Expiry Warning",
        message: `Driver ${d.name}'s license is expiring in ${days} days. Action required.`,
        type: "alert",
        isRead: false,
        createdAt: d.licenseExpiryDate,
      });
    });

    // Doc Expirations
    expiringDocs.forEach((doc) => {
      const days = Math.ceil((doc.expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      notifications.push({
        id: `doc-${idCounter++}`,
        title: "Document Renewal Required",
        message: `Document '${doc.documentType}' is expiring in ${days} days.`,
        type: "alert",
        isRead: false,
        createdAt: doc.expiryDate,
      });
    });

    // In Shop Vehicles
    vehiclesInShop.forEach((v) => {
      notifications.push({
        id: `maint-${idCounter++}`,
        title: "Vehicle Sent to Shop",
        message: `Vehicle ${v.name} (${v.registrationNumber}) has status In Shop.`,
        type: "reminder",
        isRead: false,
        createdAt: v.updatedAt,
      });
    });

    // Pending Expenses
    pendingExpenses.forEach((exp) => {
      notifications.push({
        id: `exp-${idCounter++}`,
        title: "Pending Expense Claim",
        message: `Driver ${exp.driver.name} submitted a claim of $${exp.amount} for approval.`,
        type: "system",
        isRead: false,
        createdAt: exp.createdAt,
      });
    });

    // Completed Trips
    recentCompletedTri.forEach((trip) => {
      notifications.push({
        id: `trip-${idCounter++}`,
        title: "Dispatch Completed",
        message: `Trip ${trip.tripNumber} has been successfully completed.`,
        type: "system",
        isRead: false,
        createdAt: trip.updatedAt,
      });
    });

    // Sort by date desc
    notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    return NextResponse.json({ notifications });
  } catch (error) {
    console.error("Notifications API Error:", error);
    return NextResponse.json({ error: "Failed to load notifications" }, { status: 500 });
  }
}
