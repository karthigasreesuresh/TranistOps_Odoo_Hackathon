import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET: Paginated, searchable, sorted driver records OR CSV export
export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const category = searchParams.get("category") || "";
    const sort = searchParams.get("sort") || "createdAt";
    const order = searchParams.get("order") || "desc";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const isCsvExport = searchParams.get("export") === "csv";

    // Build filter block
    const where: any = {};
    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { licenseNumber: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }
    if (category) {
      where.licenseCategory = category;
    }
    if (status) {
      let dbStatus = status;
      if (status === "On Trip") dbStatus = "On_Trip";
      if (status === "Off Duty") dbStatus = "Off_Duty";
      where.status = dbStatus;
    }

    // CSV Export Flow
    if (isCsvExport) {
      const drivers = await db.driver.findMany({
        where,
        orderBy: { [sort]: order },
      });

      let csvContent = "Driver Name,License Number,License Category,License Expiry Date,Contact Number,Email,Experience (years),Address,Safety Score,Status\n";
      drivers.forEach((d) => {
        const expiryStr = new Date(d.licenseExpiryDate).toISOString().split("T")[0];
        const nameEsc = d.name.replace(/"/g, '""');
        const emailEsc = (d.email || "").replace(/"/g, '""');
        const addressEsc = (d.address || "").replace(/"/g, '""');

        csvContent += `"${nameEsc}","${d.licenseNumber}","${d.licenseCategory}","${expiryStr}","${d.contactNumber}","${emailEsc}",${d.yearsOfExperience},"${addressEsc}",${d.safetyScore},"${d.status}"\n`;
      });

      return new Response(csvContent, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="drivers_export_${Date.now()}.csv"`,
        },
      });
    }

    // Normal Paginated JSON Flow
    const skip = (page - 1) * limit;

    const [drivers, totalCount] = await Promise.all([
      db.driver.findMany({
        where,
        orderBy: { [sort]: order },
        skip,
        take: limit,
      }),
      db.driver.count({ where }),
    ]);

    return NextResponse.json({
      drivers,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error("GET Drivers API Error:", error);
    return NextResponse.json({ error: "Failed to retrieve drivers directory" }, { status: 500 });
  }
}

// POST: Create a single driver OR Batch Import from CSV
export async function POST(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || (sessionUser.role !== "Fleet Manager" && sessionUser.role !== "Safety Officer")) {
      return NextResponse.json({ error: "Access denied. Safety Officers or Fleet Managers only." }, { status: 403 });
    }

    const body = await req.json();

    // 1. BATCH CSV IMPORT FLOW
    if (body.csvData) {
      const csvString: string = body.csvData;
      const lines = csvString.split(/\r?\n/).filter((l) => l.trim().length > 0);

      if (lines.length < 2) {
        return NextResponse.json({ error: "Empty or invalid CSV file." }, { status: 400 });
      }

      const importedDrivers: any[] = [];
      const validationErrors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const row = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || lines[i].split(",");

        if (row.length < 5) {
          validationErrors.push(`Row ${i + 1} has insufficient columns.`);
          continue;
        }

        const name = row[0].replace(/"/g, "").trim();
        const licenseNum = row[1].replace(/"/g, "").trim();
        const category = row[2].replace(/"/g, "").trim();
        const expiryStr = row[3].replace(/"/g, "").trim();
        const phone = row[4].replace(/"/g, "").trim();
        const email = row[5] ? row[5].replace(/"/g, "").trim() : null;
        const experience = row[6] ? parseInt(row[6].replace(/"/g, "").trim()) : 0;
        const address = row[7] ? row[7].replace(/"/g, "").trim() : null;
        const safetyRating = row[8] ? parseFloat(row[8].replace(/"/g, "").trim()) : 100.00;
        const statusValue = row[9] ? row[9].replace(/"/g, "").trim() : "Available";

        if (!name || !licenseNum || !category || !expiryStr || !phone) {
          validationErrors.push(`Row ${i + 1}: Missing mandatory driver parameters.`);
          continue;
        }

        // Validate Status mapping
        let targetStatus: any = "Available";
        if (statusValue.toLowerCase() === "on trip" || statusValue === "On_Trip") targetStatus = "On_Trip";
        else if (statusValue.toLowerCase() === "off duty" || statusValue === "Off_Duty") targetStatus = "Off_Duty";
        else if (statusValue.toLowerCase() === "suspended") targetStatus = "Suspended";

        // Check duplicate license
        const isDuplicate = await db.driver.findUnique({
          where: { licenseNumber: licenseNum },
        });

        if (isDuplicate) {
          validationErrors.push(`Row ${i + 1}: License '${licenseNum}' already exists.`);
          continue;
        }

        importedDrivers.push({
          name,
          licenseNumber: licenseNum,
          licenseCategory: category,
          licenseExpiryDate: new Date(expiryStr),
          contactNumber: phone,
          email,
          yearsOfExperience: experience,
          address,
          safetyScore: safetyRating,
          status: targetStatus,
        });
      }

      if (validationErrors.length > 0) {
        return NextResponse.json({ error: "Import failed due to validation checks", details: validationErrors }, { status: 400 });
      }

      // Execute bulk creation transaction
      let importedCount = 0;
      await db.$transaction(async (tx) => {
        for (const d of importedDrivers) {
          const created = await tx.driver.create({ data: d });
          importedCount++;

          // Write audit log
          await tx.auditLog.create({
            data: {
              userId: sessionUser.id,
              action: "DRIVER_ADDED",
              entityName: "drivers",
              entityId: created.id,
              ipAddress,
              userAgent,
              newValues: { name: created.name, license: created.licenseNumber, importType: "CSV_Batch" },
            },
          });
        }
      });

      return NextResponse.json({ success: true, message: `Successfully imported ${importedCount} drivers.` });
    }

    // 2. SINGLE DRIVER CREATION FLOW
    const { name, licenseNumber, licenseCategory, licenseExpiryDate, contactNumber, email, yearsOfExperience, address, emergencyContact, safetyScore, status: rawStatus } = body;

    if (!name || !licenseNumber || !licenseCategory || !licenseExpiryDate || !contactNumber) {
      return NextResponse.json({ error: "Mandatory fields are missing." }, { status: 400 });
    }

    // Duplicate license check
    const existing = await db.driver.findUnique({
      where: { licenseNumber },
    });

    if (existing) {
      return NextResponse.json({ error: `License number '${licenseNumber}' is already registered.` }, { status: 400 });
    }

    let parsedStatus: any = "Available";
    if (rawStatus === "On Trip" || rawStatus === "On_Trip") parsedStatus = "On_Trip";
    else if (rawStatus === "Off Duty" || rawStatus === "Off_Duty") parsedStatus = "Off_Duty";
    else if (rawStatus === "Suspended") parsedStatus = "Suspended";

    const newDriver = await db.driver.create({
      data: {
        name,
        licenseNumber,
        licenseCategory,
        licenseExpiryDate: new Date(licenseExpiryDate),
        contactNumber,
        email: email || null,
        address: address || null,
        emergencyContact: emergencyContact || null,
        yearsOfExperience: parseInt(yearsOfExperience || "0"),
        safetyScore: safetyScore ? parseFloat(safetyScore) : 100.00,
        status: parsedStatus,
      },
    });

    // Record audit log
    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "DRIVER_ADDED",
        entityName: "drivers",
        entityId: newDriver.id,
        ipAddress,
        userAgent,
        newValues: { name: newDriver.name, license: newDriver.licenseNumber, importType: "Manual" },
      },
    });

    return NextResponse.json({ success: true, driver: newDriver });
  } catch (error: any) {
    console.error("POST Create Driver Error:", error);
    return NextResponse.json({ error: error.message || "An error occurred registering the driver." }, { status: 500 });
  }
}
