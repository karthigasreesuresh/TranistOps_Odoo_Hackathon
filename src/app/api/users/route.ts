import { NextRequest, NextResponse } from "next/server";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

// GET: Paginated, filtered, and searchable list of users (Fleet Manager only)
export async function GET(req: NextRequest) {
  try {
    const requester = await getCurrentUser();
    if (!requester || requester.role !== "Fleet Manager") {
      return NextResponse.json(
        { error: "Access denied. Only Fleet Managers can manage users." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const roleIdParam = searchParams.get("roleId") || "";
    const status = searchParams.get("status") || "";
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "10");

    const skip = (page - 1) * limit;

    // Build filter where block
    const where: any = {};

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: "insensitive" } },
        { lastName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    if (roleIdParam) {
      where.roleId = parseInt(roleIdParam);
    }

    if (status) {
      where.status = status;
    }

    // Query data in parallel
    const [users, totalCount] = await Promise.all([
      db.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          status: true,
          roleId: true,
          createdAt: true,
          role: {
            select: {
              id: true,
              name: true,
              description: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      db.user.count({ where }),
    ]);

    const roles = await db.role.findMany({
      select: {
        id: true,
        name: true,
        description: true,
      },
    });

    return NextResponse.json({
      users,
      totalCount,
      roles,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error("Fetch Users Filtered API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred retrieving operators list." },
      { status: 500 }
    );
  }
}

// PUT: Update a user's role or status with audit trails
export async function PUT(req: NextRequest) {
  const ipAddress = req.headers.get("x-forwarded-for") || "unknown";
  const userAgent = req.headers.get("user-agent") || "unknown";

  try {
    const requester = await getCurrentUser();
    if (!requester || requester.role !== "Fleet Manager") {
      return NextResponse.json(
        { error: "Access denied. Only Fleet Managers can modify user privileges." },
        { status: 403 }
      );
    }

    const { userId, roleId, status } = await req.json();

    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required." },
        { status: 400 }
      );
    }

    // Fetch target user details before modification
    const targetUser = await db.user.findUnique({
      where: { id: userId },
      include: { role: true },
    });

    if (!targetUser) {
      return NextResponse.json(
        { error: "User not found." },
        { status: 404 }
      );
    }

    // Security check: cannot edit own role or status
    if (targetUser.id === requester.id) {
      return NextResponse.json(
        { error: "Security restriction: You cannot modify your own administrator privileges." },
        { status: 400 }
      );
    }

    const updateData: any = {};
    const auditLogsToCreate: any[] = [];

    // Process role change if provided
    if (roleId !== undefined && roleId !== null && parseInt(roleId) !== targetUser.roleId) {
      const targetRole = await db.role.findUnique({
        where: { id: parseInt(roleId) },
      });

      if (!targetRole) {
        return NextResponse.json(
          { error: "Role definition not found." },
          { status: 404 }
        );
      }

      updateData.roleId = parseInt(roleId);
      
      auditLogsToCreate.push({
        userId: requester.id,
        action: "ROLE_CHANGE",
        entityName: "users",
        entityId: targetUser.id,
        oldValues: { roleName: targetUser.role.name, roleId: targetUser.roleId },
        newValues: { roleName: targetRole.name, roleId: targetRole.id },
        ipAddress,
        userAgent,
      });
    }

    // Process status update (active / inactive) if provided
    if (status !== undefined && status !== null && status !== targetUser.status) {
      if (status !== "active" && status !== "inactive" && status !== "suspended") {
        return NextResponse.json(
          { error: "Invalid status value. Must be active, inactive or suspended." },
          { status: 400 }
        );
      }

      updateData.status = status;

      auditLogsToCreate.push({
        userId: requester.id,
        action: "USER_STATUS_CHANGE",
        entityName: "users",
        entityId: targetUser.id,
        oldValues: { status: targetUser.status },
        newValues: { status },
        ipAddress,
        userAgent,
      });
    }

    // Perform database updates
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { error: "No updates were provided." },
        { status: 400 }
      );
    }

    const updatedUser = await db.user.update({
      where: { id: userId },
      data: updateData,
      include: { role: true },
    });

    // Write all audit logs
    for (const log of auditLogsToCreate) {
      await db.auditLog.create({ data: log });
    }

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        email: updatedUser.email,
        role: updatedUser.role.name,
        status: updatedUser.status,
      },
    });
  } catch (error) {
    console.error("Update Operator API Error:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred updating operator account." },
      { status: 500 }
    );
  }
}
