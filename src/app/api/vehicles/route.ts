import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET: Paginated, searchable, sorted vehicle records OR CSV export
export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type") || "";
    const status = searchParams.get("status") || "";
    const sort = searchParams.get("sort") || "createdAt";
    const order = searchParams.get("order") || "desc";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");
    const isCsvExport = searchParams.get("export") === "csv";

    // Build filter block
    const where: any = {};
    if (search) {
      where.OR = [
        { registrationNumber: { contains: search, mode: "insensitive" } },
        { name: { contains: search, mode: "insensitive" } },
        { model: { contains: search, mode: "insensitive" } },
      ];
    }
    if (type) {
      where.type = type;
    }
    if (status) {
      // Map status from spaced (UI) to underscore (DB)
      let dbStatus = status;
      if (status === "On Trip") dbStatus = "On_Trip";
      if (status === "In Shop") dbStatus = "In_Shop";
      where.status = dbStatus;
    }

    // CSV Export Flow
    if (isCsvExport) {
      const vehicles = await db.vehicle.findMany({
        where,
        orderBy: { [sort]: order },
      });

      // Construct CSV
      let csvContent = "Registration Number,Brand,Model,Type,Max Capacity (kg),Odometer (km),Acquisition Cost ($),Purchase Date,Status\n";
      vehicles.forEach((v) => {
        const purchaseStr = v.purchaseDate ? new Date(v.purchaseDate).toISOString().split("T")[0] : "N/A";
        // Escape commas
        const nameEsc = v.name.replace(/"/g, '""');
        const modelEsc = (v.model || "").replace(/"/g, '""');
        
        csvContent += `"${v.registrationNumber}","${nameEsc}","${modelEsc}","${v.type}",${v.maxLoadCapacity},${v.odometer},${v.acquisitionCost},"${purchaseStr}","${v.status}"\n`;
      });

      return new Response(csvContent, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="fleet_export_${Date.now()}.csv"`,
        },
      });
    }

    // Normal Paginated JSON Flow
    const skip = (page - 1) * limit;

    const [vehicles, totalCount] = await Promise.all([
      db.vehicle.findMany({
        where,
        orderBy: { [sort]: order },
        skip,
        take: limit,
      }),
      db.vehicle.count({ where }),
    ]);

    return NextResponse.json({
      vehicles,
      totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error("GET Vehicles API Error:", error);
    return NextResponse.json({ error: "Failed to retrieve vehicles list" }, { status: 500 });
  }
}

// POST: Create a single vehicle OR Batch Import from CSV
export async function POST(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser || sessionUser.role !== "Fleet Manager") {
      return NextResponse.json({ error: "Access denied. Fleet Managers only." }, { status: 403 });
    }

    const body = await req.json();

    // 1. BATCH CSV IMPORT FLOW
    if (body.csvData) {
      const csvString: string = body.csvData;
      const lines = csvString.split(/\r?\n/).filter((l) => l.trim().length > 0);
      
      if (lines.length < 2) {
        return NextResponse.json({ error: "Empty or invalid CSV file." }, { status: 400 });
      }

      // Parse records (Skip header)
      const importedVehicles: any[] = [];
      const validationErrors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        // Custom simple CSV splitter handling quoted values
        const row = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || lines[i].split(",");
        
        if (row.length < 8) {
          validationErrors.push(`Row ${i + 1} has insufficient columns.`);
          continue;
        }

        const regNum = row[0].replace(/"/g, "").trim();
        const brandName = row[1].replace(/"/g, "").trim();
        const modelName = row[2].replace(/"/g, "").trim();
        const typeName = row[3].replace(/"/g, "").trim();
        const maxCapacity = parseFloat(row[4].replace(/"/g, "").trim());
        const odometer = parseInt(row[5].replace(/"/g, "").trim());
        const cost = parseFloat(row[6].replace(/"/g, "").trim());
        const purchaseStr = row[7].replace(/"/g, "").trim();
        const statusValue = row[8] ? row[8].replace(/"/g, "").trim() : "Available";

        if (!regNum || !brandName || !typeName) {
          validationErrors.push(`Row ${i + 1}: Missing mandatory registration or brand.`);
          continue;
        }

        // Validate Status enum mapping
        let targetStatus: any = "Available";
        if (statusValue.toLowerCase() === "on trip" || statusValue === "On_Trip") targetStatus = "On_Trip";
        else if (statusValue.toLowerCase() === "in shop" || statusValue === "In_Shop") targetStatus = "In_Shop";
        else if (statusValue.toLowerCase() === "retired") targetStatus = "Retired";

        // Check if registration exists
        const isDuplicate = await db.vehicle.findUnique({
          where: { registrationNumber: regNum },
        });

        if (isDuplicate) {
          validationErrors.push(`Row ${i + 1}: Registration '${regNum}' already exists.`);
          continue;
        }

        importedVehicles.push({
          registrationNumber: regNum,
          name: brandName,
          model: modelName || null,
          type: typeName,
          maxLoadCapacity: maxCapacity || 2000,
          odometer: odometer || 0,
          acquisitionCost: cost || 25000,
          purchaseDate: purchaseStr ? new Date(purchaseStr) : new Date(),
          status: targetStatus,
        });
      }

      if (validationErrors.length > 0) {
        return NextResponse.json({ error: "Import failed due to validation checks", details: validationErrors }, { status: 400 });
      }

      // Execute bulk creation
      let importedCount = 0;
      await db.$transaction(async (tx) => {
        for (const v of importedVehicles) {
          const created = await tx.vehicle.create({ data: v });
          importedCount++;

          // Write audit log
          await tx.auditLog.create({
            data: {
              userId: sessionUser.id,
              action: "VEHICLE_REGISTER",
              entityName: "vehicles",
              entityId: created.id,
              ipAddress,
              userAgent,
              newValues: { name: created.name, model: created.model, reg: created.registrationNumber, importType: "CSV_Batch" },
            },
          });
        }
      });

      return NextResponse.json({ success: true, message: `Successfully imported ${importedCount} vehicles.` });
    }

    // 2. SINGLE VEHICLE CREATION FLOW
    const { registrationNumber, name, model, type, maxLoadCapacity, odometer, acquisitionCost, purchaseDate, status: rawStatus } = body;

    if (!registrationNumber || !name || !type || !maxLoadCapacity || !acquisitionCost) {
      return NextResponse.json({ error: "Mandatory fields are missing." }, { status: 400 });
    }

    // Duplicate Registration check
    const existing = await db.vehicle.findUnique({
      where: { registrationNumber },
    });

    if (existing) {
      return NextResponse.json({ error: `Registration number '${registrationNumber}' is already registered in the system.` }, { status: 400 });
    }

    let parsedStatus: any = "Available";
    if (rawStatus === "On Trip" || rawStatus === "On_Trip") parsedStatus = "On_Trip";
    else if (rawStatus === "In Shop" || rawStatus === "In_Shop") parsedStatus = "In_Shop";
    else if (rawStatus === "Retired") parsedStatus = "Retired";

    const newVehicle = await db.vehicle.create({
      data: {
        registrationNumber,
        name,
        model: model || null,
        type,
        maxLoadCapacity: parseFloat(maxLoadCapacity),
        odometer: parseInt(odometer || "0"),
        acquisitionCost: parseFloat(acquisitionCost),
        purchaseDate: purchaseDate ? new Date(purchaseDate) : null,
        status: parsedStatus,
      },
    });

    // Record audit log
    await db.auditLog.create({
      data: {
        userId: sessionUser.id,
        action: "VEHICLE_REGISTER",
        entityName: "vehicles",
        entityId: newVehicle.id,
        ipAddress,
        userAgent,
        newValues: { name: newVehicle.name, model: newVehicle.model, reg: newVehicle.registrationNumber, importType: "Manual" },
      },
    });

    return NextResponse.json({ success: true, vehicle: newVehicle });
  } catch (error: any) {
    console.error("POST Create Vehicle Error:", error);
    return NextResponse.json({ error: error.message || "An error occurred registering the vehicle." }, { status: 500 });
  }
}
