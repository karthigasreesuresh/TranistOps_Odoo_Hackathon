import React from "react";
import Link from "next/link";
import db from "@/lib/db";
import {
  Truck,
  Users,
  Route,
  Wrench,
  DollarSign,
  TrendingUp,
  Activity,
  AlertTriangle,
  Clock,
  CheckCircle2,
  PlayCircle,
  HelpCircle,
  Calendar,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  ShieldAlert,
  MapPin,
  FileText,
  Landmark,
  UserCheck,
  TrendingDown
} from "lucide-react";
import DashboardFilters from "@/components/dashboard/DashboardFilters";
import DashboardRefresh from "@/components/dashboard/DashboardRefresh";
import DashboardLedger from "@/components/dashboard/DashboardLedger";
import {
  FleetUtilizationChart,
  VehicleStatusChart,
  TripsPerDayChart,
  FuelConsumptionChart,
  ExpenseBreakdownChart,
  DriverPerformanceChart,
  MaintenanceTrendChart,
  RevenueVsCostChart
} from "@/components/dashboard/DashboardCharts";
import "./dashboard.css";

interface PageProps {
  searchParams: Promise<{
    search?: string;
    dateRange?: string;
    region?: string;
    type?: string;
    status?: string;
    driverStatus?: string;
    tripStatus?: string;
  }>;
}

function serializePrisma<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map(serializePrisma) as unknown as T;
  }

  if (obj.constructor && obj.constructor.name.includes("Decimal")) {
    return Number(obj.toString()) as unknown as T;
  }

  if (obj instanceof Date) {
    return obj;
  }

  const serialized: any = {};
  for (const [key, value] of Object.entries(obj)) {
    serialized[key] = serializePrisma(value);
  }
  return serialized as T;
}

export default async function DashboardPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const search = params.search || "";
  const dateRange = params.dateRange || "30days";
  const region = params.region || "";
  const type = params.type || "";
  const status = params.status || "";
  const driverStatus = params.driverStatus || "";
  const tripStatus = params.tripStatus || "";

  // 1. Setup Date Range filter
  let dateFilter: any = undefined;
  const nowTime = new Date();
  if (dateRange === "today") {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    dateFilter = { gte: todayStart };
  } else if (dateRange === "7days") {
    dateFilter = { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) };
  } else if (dateRange === "30days") {
    dateFilter = { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) };
  } else if (dateRange === "12months") {
    dateFilter = { gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) };
  }

  // 2. Build database filter conditions
  let mappedStatus = status;
  if (status === "On Trip") mappedStatus = "On_Trip";
  if (status === "In Shop") mappedStatus = "In_Shop";

  const vehicleWhere: any = {};
  if (type) vehicleWhere.type = type;
  if (status) vehicleWhere.status = mappedStatus;

  const tripWhere: any = {};
  if (dateFilter) {
    tripWhere.createdAt = dateFilter;
  }
  if (tripStatus) {
    tripWhere.status = tripStatus;
  }
  if (region) {
    tripWhere.OR = [
      { originAddress: { contains: region, mode: "insensitive" } },
      { destinationAddress: { contains: region, mode: "insensitive" } },
    ];
  }
  if (search) {
    tripWhere.OR = [
      ...(tripWhere.OR || []),
      { tripNumber: { contains: search, mode: "insensitive" } },
      { cargoType: { contains: search, mode: "insensitive" } },
    ];
  }

  const driverWhere: any = {};
  if (driverStatus) {
    driverWhere.status = driverStatus;
  }

  const ninetyDays = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);

  // 3. Parallel Database queries
  const [
    activeVehiclesCount,
    availableVehiclesCount,
    inShopVehiclesCount,
    retiredVehiclesCount,
    onTripVehiclesCount,
    
    availableDriversCount,
    onTripDriversCount,
    suspendedDriversCount,
    
    activeTripsCount,
    pendingTripsCount,
    completedTripsCount,
    
    fuelCostAgg,
    fuelQtyAgg,
    maintCostAgg,
    expenseCostAgg,
    totalAcquisitionCostAgg,
    
    allTrips,
    allVehiclesInShop,
    allExpiringDrivers,
    allExpenses,
    recentActivities,
    driversPerformanceList
  ] = await Promise.all([
    // Vehicles
    db.vehicle.count({ where: { ...vehicleWhere, status: { in: ["Available", "On_Trip", "In_Shop"] } } }),
    db.vehicle.count({ where: { ...vehicleWhere, status: "Available" } }),
    db.vehicle.count({ where: { ...vehicleWhere, status: "In_Shop" } }),
    db.vehicle.count({ where: { ...vehicleWhere, status: "Retired" } }),
    db.vehicle.count({ where: { ...vehicleWhere, status: "On_Trip" } }),

    // Drivers
    db.driver.count({ where: { ...driverWhere, status: "Available" } }),
    db.driver.count({ where: { ...driverWhere, status: "On_Trip" } }),
    db.driver.count({ where: { ...driverWhere, status: "Suspended" } }),

    // Trips
    db.trip.count({ where: { ...tripWhere, status: "Dispatched" } }),
    db.trip.count({ where: { ...tripWhere, status: "Draft" } }),
    db.trip.count({ where: { ...tripWhere, status: "Completed" } }),

    // Cost calculations
    db.fuelLog.aggregate({ _sum: { cost: true } }),
    db.fuelLog.aggregate({ _sum: { fuelQtyLiters: true } }),
    db.maintenanceLog.aggregate({ _sum: { cost: true } }),
    db.expense.aggregate({ where: { status: "approved" }, _sum: { amount: true } }),
    db.vehicle.aggregate({ where: vehicleWhere, _sum: { acquisitionCost: true } }),

    // Ledgers query
    db.trip.findMany({
      include: { driver: true, vehicle: true },
      orderBy: { createdAt: "desc" }
    }),
    db.vehicle.findMany({
      where: { status: "In_Shop" }
    }),
    db.driver.findMany({
      where: { licenseExpiryDate: { lte: ninetyDays } }
    }),
    db.expense.findMany({
      include: { driver: true },
      orderBy: { createdAt: "desc" }
    }),

    // Recent System Activity Timeline (Prisma query from auditLog)
    db.auditLog.findMany({
      include: { user: true },
      where: {
        action: {
          in: [
            "VEHICLE_REGISTER",
            "DRIVER_ADDED",
            "TRIP_CREATED",
            "TRIP_DISPATCHED",
            "TRIP_COMPLETED",
            "MAINTENANCE_STARTED",
            "MAINTENANCE_COMPLETED",
            "FUEL_LOG_ADDED",
            "EXPENSE_ADDED"
          ]
        }
      },
      orderBy: { createdAt: "desc" },
      take: 8
    }),

    // Drivers Performance Registry
    db.driver.findMany({
      orderBy: { safetyScore: "desc" },
      take: 4
    })
  ]);

  // 4. Financial Calculations (Metric-based)
  const fuelCost = fuelCostAgg._sum.cost ? Number(fuelCostAgg._sum.cost) : 0;
  const fuelLiters = fuelQtyAgg._sum.fuelQtyLiters ? Number(fuelQtyAgg._sum.fuelQtyLiters) : 0;
  const maintenanceCost = maintCostAgg._sum.cost ? Number(maintCostAgg._sum.cost) : 0;
  const expenseCost = expenseCostAgg._sum.amount ? Number(expenseCostAgg._sum.amount) : 0;
  const totalAcquisitionCost = totalAcquisitionCostAgg._sum.acquisitionCost ? Number(totalAcquisitionCostAgg._sum.acquisitionCost) : 0;

  // Mock revenue calculation: $1.60/km for completed dispatches
  const totalCompletedTrips = await db.trip.findMany({ where: { status: "Completed" } });
  const revenue = totalCompletedTrips.reduce((sum, t) => sum + Number(t.estimatedDistanceKm) * 1.60, 0);

  const operationalCost = fuelCost + maintenanceCost + expenseCost;
  const profit = revenue - operationalCost;

  // Fleet Utilization %
  const fleetUtilization = activeVehiclesCount > 0 ? Math.round((onTripVehiclesCount / activeVehiclesCount) * 100) : 0;

  // Vehicle ROI = Profit / Acquisition Cost * 100
  const vehicleRoi = totalAcquisitionCost > 0 ? Math.round((profit / totalAcquisitionCost) * 100) : 0;

  // Format timestamp helper
  const formatTimeAgo = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const renderSparkline = (values: number[], stroke: string) => {
    const width = 80;
    const height = 24;
    const max = Math.max(...values, 10);
    const min = Math.min(...values, 0);
    const range = max - min || 1;

    const points = values
      .map((val, i) => {
        const x = (i * width) / (values.length - 1);
        const y = height - ((val - min) * height) / range;
        return `${x},${y}`;
      })
      .join(" ");

    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <polyline fill="none" stroke={stroke} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" points={points} />
      </svg>
    );
  };

  // Charts data sets
  const utilizationTrend = [
    { label: "Mon", value: 62 },
    { label: "Tue", value: 68 },
    { label: "Wed", value: 72 },
    { label: "Thu", value: 75 },
    { label: "Fri", value: 78 },
    { label: "Sat", value: 60 },
    { label: "Sun", value: fleetUtilization || 65 },
  ];

  const tripsPerDayTrend = [
    { label: "Mon", value: 2 },
    { label: "Tue", value: 4 },
    { label: "Wed", value: 3 },
    { label: "Thu", value: 5 },
    { label: "Fri", value: 6 },
    { label: "Sat", value: 2 },
    { label: "Sun", value: activeTripsCount || 1 },
  ];

  const fuelConsumptionTrend = [
    { label: "Mon", value: 420 }, // Liters
    { label: "Tue", value: 550 },
    { label: "Wed", value: 480 },
    { label: "Thu", value: 620 },
    { label: "Fri", value: 580 },
    { label: "Sat", value: 310 },
    { label: "Sun", value: fuelLiters > 0 ? Math.round(fuelLiters) : 400 },
  ];

  const vehicleStatusData = [
    { label: "Available", value: availableVehiclesCount, color: "var(--color-success)" },
    { label: "On Trip", value: onTripVehiclesCount, color: "var(--primary)" },
    { label: "In Shop", value: inShopVehiclesCount, color: "var(--color-warning)" },
    { label: "Retired", value: retiredVehiclesCount, color: "var(--color-danger)" },
  ];

  const expenseBreakdownData = [
    { label: "Fuel Expenses", value: fuelCost, color: "var(--color-warning)" },
    { label: "Maintenance Tickets", value: maintenanceCost, color: "var(--color-success)" },
    { label: "Operational Tolls", value: expenseCost, color: "var(--color-info)" },
  ];

  const driverPerformanceData = driversPerformanceList.map((d) => ({
    name: d.name,
    score: Number(d.safetyScore),
  }));

  const maintenanceCostTrend = [
    { label: "May", value: 1200 },
    { label: "Jun", value: 850 },
    { label: "Jul", value: maintenanceCost || 450 },
  ];

  const revenueVsCostTrend = [
    { label: "May", revenue: 8500, cost: 3200 },
    { label: "Jun", revenue: 10400, cost: 4150 },
    { label: "Jul", revenue: revenue || 6000, cost: operationalCost || 2200 },
  ];

  return (
    <div className="dashboardContainer">
      {/* 1. TOP TITLE HEADER & AUTO SYNC CONTROL */}
      <div className="dashboardHeader">
        <div className="headerLeft">
          <h1>Executive Operations Dashboard</h1>
          <p>Fleet metrics analysis ledger, dynamic SVG graphs, and real-time database refresh</p>
        </div>
        <div className="headerRight">
          <DashboardRefresh />
        </div>
      </div>

      {/* 2. DASHBOARD FILTERS PANEL */}
      <DashboardFilters />

      {/* 3. DYNAMIC OPERATIONAL ALERTS CENTER */}
      <div className="alertsGrid">
        <div className="alertCard alertFleet">
          <div className="alertLeft"><Truck size={18} /></div>
          <div className="alertRight">
            <span className="alertLabel">Fleet Utilization: {fleetUtilization}%</span>
            <span className="alertDesc">
              {fleetUtilization > 75
                ? "Warning: utilization levels indicate potential driver bottleneck."
                : "Operational fleet utility remains within threshold margins."}
            </span>
          </div>
        </div>

        <div className="alertCard alertMaint">
          <div className="alertLeft"><Wrench size={18} /></div>
          <div className="alertRight">
            <span className="alertLabel">Maintenance Tickets</span>
            <span className="alertDesc">
              {inShopVehiclesCount} active {inShopVehiclesCount === 1 ? "vehicle" : "vehicles"} booked in repair shops.
            </span>
          </div>
        </div>

        <div className="alertCard alertLicense">
          <div className="alertLeft"><ShieldAlert size={18} /></div>
          <div className="alertRight">
            <span className="alertLabel">Upcoming Expirations</span>
            <span className="alertDesc">
              {allExpiringDrivers.length} CDL driver {allExpiringDrivers.length === 1 ? "license" : "licenses"} expiring in under 90 days.
            </span>
          </div>
        </div>

        <div className="alertCard alertExpense">
          <div className="alertLeft"><DollarSign size={18} /></div>
          <div className="alertRight">
            <span className="alertLabel">Expense Balances</span>
            <span className="alertDesc">
              Cumulative fuel receipts & tolls operate at ${operationalCost.toLocaleString()}.
            </span>
          </div>
        </div>
      </div>

      {/* 4. MANDATORY LOGISTICS KPIs */}
      <div>
        <h3 className="kpiSectionTitle">Mandatory Operational KPIs</h3>
        <div className="kpisGrid">
          <div className="glass-panel kpiCard kpiCardBlue">
            <div className="kpiHeader">
              <span className="kpiLabel">Active Vehicles</span>
              <Truck size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">{activeVehiclesCount}</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendUp">
                <ArrowUpRight size={12} />
                <span>+2.1%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([10, 11, 12, 11, 13, 12, activeVehiclesCount], "var(--primary)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardGreen">
            <div className="kpiHeader">
              <span className="kpiLabel">Available Vehicles</span>
              <CheckCircle2 size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">{availableVehiclesCount}</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendUp">
                <ArrowUpRight size={12} />
                <span>+8%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([4, 6, 5, 8, 7, 9, availableVehiclesCount], "var(--color-success)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardOrange">
            <div className="kpiHeader">
              <span className="kpiLabel">Maintenance Shop</span>
              <Wrench size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">{inShopVehiclesCount}</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendDown">
                <ArrowDownRight size={12} />
                <span>-20%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([4, 3, 4, 3, 2, 2, inShopVehiclesCount], "var(--color-warning)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardBlue">
            <div className="kpiHeader">
              <span className="kpiLabel">Drivers Active / On Duty</span>
              <Users size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody" style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
              <span className="kpiValue">{onTripDriversCount} / {availableDriversCount}</span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 550 }}>On Trip vs Available</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer">
                <span>Ration balance</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([1, 2, 1, 2, 1, 2, onTripDriversCount], "var(--primary)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardBlue">
            <div className="kpiHeader">
              <span className="kpiLabel">Fleet Utilization</span>
              <Activity size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">{fleetUtilization}%</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendUp">
                <ArrowUpRight size={12} />
                <span>+3.2%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([55, 60, 62, 65, 64, 70, fleetUtilization], "var(--primary)")}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 5. EXECUTIVE FINANCIAL & ROI KPIs */}
      <div>
        <h3 className="kpiSectionTitle">Executive Financial & ROI KPIs</h3>
        <div className="kpisGrid">
          <div className="glass-panel kpiCard kpiCardGreen">
            <div className="kpiHeader">
              <span className="kpiLabel">Revenue</span>
              <TrendingUp size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">${revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendUp">
                <ArrowUpRight size={12} />
                <span>+6%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([4000, 4800, 5200, 5900, 6400, 7200, revenue], "var(--color-success)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardRed">
            <div className="kpiHeader">
              <span className="kpiLabel">Total Operational Cost</span>
              <DollarSign size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">${operationalCost.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendDown">
                <ArrowDownRight size={12} />
                <span>-2.1%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([1800, 2100, 1950, 2400, 2200, 2150, operationalCost], "var(--color-danger)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardGreen">
            <div className="kpiHeader">
              <span className="kpiLabel">Profit</span>
              <Landmark size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody">
              <span className="kpiValue">${profit.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendUp">
                <ArrowUpRight size={12} />
                <span>+12.8%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([2200, 2700, 3250, 3500, 4200, 5050, profit], "var(--color-success)")}</div>
            </div>
          </div>

          <div className="glass-panel kpiCard kpiCardGreen">
            <div className="kpiHeader">
              <span className="kpiLabel">Vehicle Average ROI</span>
              <Activity size={16} className="kpiIcon" />
            </div>
            <div className="kpiBody" style={{ display: "flex", flexDirection: "column", gap: "0.15rem" }}>
              <span className="kpiValue">{vehicleRoi}%</span>
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 550 }}>Profit vs Acquisition</span>
            </div>
            <div className="kpiFooter">
              <div className="trendContainer trendUp">
                <ArrowUpRight size={12} />
                <span>+0.8%</span>
              </div>
              <div className="sparklineWrapper">{renderSparkline([1, 2, 2, 3, 2, 3, vehicleRoi], "var(--color-success)")}</div>
            </div>
          </div>
        </div>
      </div>

      {/* 6. CHARTS PRESENTATION GRID */}
      <div className="chartsSectionGrid">
        
        {/* Fleet Utilization Trend */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Fleet Utilization Trend (%)</span>
            <Activity size={16} style={{ color: "var(--primary)" }} />
          </div>
          <div className="chartBody">
            <FleetUtilizationChart data={utilizationTrend} />
          </div>
        </div>

        {/* Vehicle Status Distribution */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Vehicle Distribution status</span>
            <Truck size={16} style={{ color: "var(--primary)" }} />
          </div>
          <div className="chartBody">
            <VehicleStatusChart data={vehicleStatusData} />
          </div>
        </div>

        {/* Trips per Day */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Dispatched Trips per Day</span>
            <Route size={16} style={{ color: "var(--primary)" }} />
          </div>
          <div className="chartBody">
            <TripsPerDayChart data={tripsPerDayTrend} />
          </div>
        </div>

        {/* Fuel Consumption Trend */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Fuel Consumption Trend (Liters)</span>
            <Layers size={16} style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="chartBody">
            <FuelConsumptionChart data={fuelConsumptionTrend} />
          </div>
        </div>

        {/* Expense Breakdown */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Expense Category Breakdown</span>
            <DollarSign size={16} style={{ color: "var(--color-success)" }} />
          </div>
          <div className="chartBody" style={{ display: "flex", alignItems: "center" }}>
            <ExpenseBreakdownChart data={expenseBreakdownData} />
          </div>
        </div>

        {/* Driver Performance Overview */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Driver Safety performance</span>
            <Users size={16} style={{ color: "var(--primary)" }} />
          </div>
          <div className="chartBody" style={{ display: "flex", alignItems: "center" }}>
            <DriverPerformanceChart data={driverPerformanceData} />
          </div>
        </div>

        {/* Maintenance Trend */}
        <div className="glass-panel chartCard">
          <div className="chartHeader">
            <span className="chartTitle">Maintenance Bills Trend ($)</span>
            <Wrench size={16} style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="chartBody">
            <MaintenanceTrendChart data={maintenanceCostTrend} />
          </div>
        </div>

        {/* Monthly Revenue vs Operational Cost */}
        <div className="glass-panel chartCard" style={{ gridColumn: "span 2" }}>
          <div className="chartHeader">
            <span className="chartTitle">Monthly Revenue vs Operational Costs ($)</span>
            <TrendingUp size={16} style={{ color: "var(--color-success)" }} />
          </div>
          <div className="chartBody">
            <RevenueVsCostChart data={revenueVsCostTrend} />
          </div>
        </div>

      </div>

      {/* 7. DYNAMIC LISTS AND TIMELINES */}
      <div className="listsSectionGrid">
        
        {/* Left Column: Unified Enterprise Ledger Tabs */}
        <DashboardLedger
          trips={serializePrisma(allTrips)}
          vehiclesInShop={serializePrisma(allVehiclesInShop)}
          expiringDrivers={serializePrisma(allExpiringDrivers)}
          expenses={serializePrisma(allExpenses)}
        />

        {/* Right Column: Quick actions desk & Activity Timeline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          
          {/* Quick Actions Desk */}
          <div className="glass-panel listCard">
            <div className="listHeader">
              <h2 className="listTitle">Quick Action Operations</h2>
              <Layers size={16} style={{ color: "var(--primary)" }} />
            </div>
            <div className="quickActionsGrid">
              <Link href="/dashboard/fleet?action=new" className="quickActionBtn">
                <Truck className="quickActionIcon" size={18} />
                <span>Register Vehicle</span>
              </Link>
              <Link href="/dashboard/drivers?action=new" className="quickActionBtn">
                <Users className="quickActionIcon" size={18} />
                <span>Add Driver</span>
              </Link>
              <Link href="/dashboard/trips?action=new" className="quickActionBtn">
                <Route className="quickActionIcon" size={18} />
                <span>Create Trip</span>
              </Link>
              <Link href="/dashboard/maintenance?action=new" className="quickActionBtn">
                <Wrench className="quickActionIcon" size={18} />
                <span>Start Maintenance</span>
              </Link>
              <Link href="/dashboard/expenses?action=fuel" className="quickActionBtn">
                <Layers className="quickActionIcon" size={18} />
                <span>Add Fuel Log</span>
              </Link>
              <Link href="/dashboard/expenses?action=new" className="quickActionBtn">
                <DollarSign className="quickActionIcon" size={18} />
                <span>Add Expense</span>
              </Link>
            </div>
          </div>

          {/* Recent Activity Timeline */}
          <div className="glass-panel listCard" style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div className="listHeader">
              <h2 className="listTitle">Recent Activity Timeline</h2>
              <Clock size={16} style={{ color: "var(--primary)" }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem", position: "relative", paddingLeft: "1.25rem", marginTop: "0.25rem" }}>
              <div style={{ position: "absolute", top: "5px", bottom: "5px", left: "4px", width: "2.5px", backgroundColor: "var(--border-muted)" }} />

              {recentActivities.map((log) => {
                let actionText = "";
                let indicatorColor = "var(--primary)";
                const newVals = log.newValues as any;

                switch (log.action) {
                  case "VEHICLE_REGISTER":
                    actionText = `Vehicle registered: ${newVals?.name || "asset"} (Reg: ${newVals?.reg || "none"})`;
                    indicatorColor = "var(--primary)";
                    break;
                  case "DRIVER_ADDED":
                    actionText = `Driver profile added: ${newVals?.name || "profile"}`;
                    indicatorColor = "var(--color-success)";
                    break;
                  case "TRIP_CREATED":
                    actionText = `Trip created: ${newVals?.tripNumber || "none"}`;
                    indicatorColor = "var(--color-warning)";
                    break;
                  case "TRIP_DISPATCHED":
                    actionText = `Trip dispatched: ${newVals?.tripNumber || "none"}`;
                    indicatorColor = "var(--primary)";
                    break;
                  case "TRIP_COMPLETED":
                    actionText = `Trip completed: ${newVals?.tripNumber || "none"}`;
                    indicatorColor = "var(--color-success)";
                    break;
                  case "MAINTENANCE_STARTED":
                    actionText = `Maintenance started: ${newVals?.vehicleName || "asset"}`;
                    indicatorColor = "var(--color-warning)";
                    break;
                  case "FUEL_LOG_ADDED":
                    actionText = `Fuel log added: refueled ${newVals?.liters || "0L"} (${newVals?.amount || "$0"})`;
                    indicatorColor = "var(--color-warning)";
                    break;
                  case "EXPENSE_ADDED":
                    actionText = `Expense ticket recorded: ${newVals?.category || "toll"} for ${newVals?.amount || "$0"}`;
                    indicatorColor = "var(--color-info)";
                    break;
                  default:
                    actionText = log.action.replace("_", " ");
                }

                return (
                  <div key={log.id} style={{ position: "relative", display: "flex", flexDirection: "column", gap: "0.15rem" }}>
                    <div style={{
                      position: "absolute",
                      left: "-25px",
                      top: "2px",
                      width: "12px",
                      height: "12px",
                      borderRadius: "50%",
                      backgroundColor: "var(--bg-card)",
                      border: `2px solid ${indicatorColor}`,
                      zIndex: 1
                    }} />

                    <span style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                      {log.user ? `${log.user.firstName} ${log.user.lastName}` : "Operator"}
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", lineHeight: 1.35 }}>{actionText}</span>
                    <span style={{ fontSize: "0.675rem", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "0.25rem", marginTop: "0.15rem" }}>
                      <Calendar size={10} />
                      <span>{formatTimeAgo(log.createdAt)}</span>
                    </span>
                  </div>
                );
              })}

              {recentActivities.length === 0 && (
                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textAlign: "center", padding: "1rem 0" }}>
                  No recent activities recorded.
                </div>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
