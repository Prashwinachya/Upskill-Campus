import { db } from "./db";
import {
  roles,
  users,
  locations,
  equipment,
  workOrders,
  maintenanceRecords,
  spareParts,
  inventory,
  workOrderParts,
} from "@shared/schema";
import { eq } from "drizzle-orm";
import * as crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

async function seed() {
  console.log("Seeding database...");

  const existingRoles = await db.select().from(roles);
  if (existingRoles.length > 0) {
    console.log("Database already seeded. Skipping...");
    return;
  }

  const roleData = [
    { name: "Admin" },
    { name: "Manager" },
    { name: "Technician" },
    { name: "Operator" },
  ];
  const insertedRoles = await db.insert(roles).values(roleData).returning();
  console.log(`Inserted ${insertedRoles.length} roles`);

  const userData = [
    {
      username: "admin",
      fullName: "System Administrator",
      email: "admin@iems.com",
      passwordHash: hashPassword("password123"),
      roleId: insertedRoles[0].roleId,
    },
    {
      username: "jsmith",
      fullName: "John Smith",
      email: "jsmith@iems.com",
      passwordHash: hashPassword("password123"),
      roleId: insertedRoles[1].roleId,
    },
    {
      username: "mjohnson",
      fullName: "Maria Johnson",
      email: "mjohnson@iems.com",
      passwordHash: hashPassword("password123"),
      roleId: insertedRoles[2].roleId,
    },
    {
      username: "rwilson",
      fullName: "Robert Wilson",
      email: "rwilson@iems.com",
      passwordHash: hashPassword("password123"),
      roleId: insertedRoles[2].roleId,
    },
    {
      username: "abrown",
      fullName: "Alice Brown",
      email: "abrown@iems.com",
      passwordHash: hashPassword("password123"),
      roleId: insertedRoles[3].roleId,
    },
    {
      username: "dlee",
      fullName: "David Lee",
      email: "dlee@iems.com",
      passwordHash: hashPassword("password123"),
      roleId: insertedRoles[3].roleId,
    },
  ];
  const insertedUsers = await db.insert(users).values(userData).returning();
  console.log(`Inserted ${insertedUsers.length} users`);

  const locationData = [
    { name: "Plant A - Main Floor", description: "Primary production area with CNC machines and assembly lines" },
    { name: "Plant A - Warehouse", description: "Storage facility for raw materials and finished goods" },
    { name: "Plant B - Maintenance Bay", description: "Dedicated maintenance and repair workshop" },
  ];
  const insertedLocations = await db.insert(locations).values(locationData).returning();
  console.log(`Inserted ${insertedLocations.length} locations`);

  const equipmentData = [
    { assetTag: "CNC-001", name: "CNC Milling Machine #1", type: "CNC Machine", locationId: insertedLocations[0].locationId, status: "operational", notes: "Primary milling station" },
    { assetTag: "CNC-002", name: "CNC Milling Machine #2", type: "CNC Machine", locationId: insertedLocations[0].locationId, status: "operational", notes: "Secondary milling station" },
    { assetTag: "LTH-001", name: "Industrial Lathe #1", type: "Lathe", locationId: insertedLocations[0].locationId, status: "operational", notes: "High-precision lathe for fine work" },
    { assetTag: "PMP-001", name: "Hydraulic Press Pump", type: "Pump", locationId: insertedLocations[0].locationId, status: "down", notes: "Awaiting replacement parts" },
    { assetTag: "CNV-001", name: "Assembly Line Conveyor", type: "Conveyor", locationId: insertedLocations[0].locationId, status: "operational", notes: "Main assembly line conveyor belt" },
    { assetTag: "WLD-001", name: "Welding Station #1", type: "Welding Equipment", locationId: insertedLocations[0].locationId, status: "operational", notes: "MIG welding station" },
    { assetTag: "FRK-001", name: "Forklift #1", type: "Material Handling", locationId: insertedLocations[1].locationId, status: "operational", notes: "Warehouse forklift - 3 ton capacity" },
    { assetTag: "FRK-002", name: "Forklift #2", type: "Material Handling", locationId: insertedLocations[1].locationId, status: "decommissioned", notes: "Retired - replaced by FRK-003" },
    { assetTag: "CMP-001", name: "Air Compressor", type: "Compressor", locationId: insertedLocations[2].locationId, status: "operational", notes: "Powers pneumatic tools" },
    { assetTag: "GEN-001", name: "Backup Generator", type: "Generator", locationId: insertedLocations[2].locationId, status: "operational", notes: "Emergency power supply" },
  ];
  const insertedEquipment = await db.insert(equipment).values(equipmentData).returning();
  console.log(`Inserted ${insertedEquipment.length} equipment items`);

  const workOrderData = [
    { title: "Monthly preventive maintenance", equipmentId: insertedEquipment[0].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[2].userId, priority: "medium", status: "closed", description: "Regular monthly checkup and lubrication", dueDate: new Date("2024-11-15") },
    { title: "Hydraulic seal replacement", equipmentId: insertedEquipment[3].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[2].userId, priority: "high", status: "in_progress", description: "Replace worn hydraulic seals causing pressure loss", dueDate: new Date("2024-12-01") },
    { title: "Conveyor belt tension adjustment", equipmentId: insertedEquipment[4].equipmentId, createdBy: insertedUsers[4].userId, assignedTo: insertedUsers[3].userId, priority: "low", status: "open", description: "Belt slipping under heavy load", dueDate: new Date("2024-12-10") },
    { title: "Emergency repair - spindle issue", equipmentId: insertedEquipment[1].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[2].userId, priority: "urgent", status: "closed", description: "Spindle vibration causing quality issues", dueDate: new Date("2024-11-10") },
    { title: "Annual inspection", equipmentId: insertedEquipment[6].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[3].userId, priority: "medium", status: "open", description: "Annual safety inspection for forklift", dueDate: new Date("2024-12-20") },
    { title: "Welding tip replacement", equipmentId: insertedEquipment[5].equipmentId, createdBy: insertedUsers[4].userId, priority: "low", status: "open", description: "Welding tips worn, need replacement", dueDate: new Date("2024-12-15") },
    { title: "Compressor filter change", equipmentId: insertedEquipment[8].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[2].userId, priority: "medium", status: "closed", description: "Quarterly air filter replacement", dueDate: new Date("2024-11-01") },
    { title: "Generator load test", equipmentId: insertedEquipment[9].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[3].userId, priority: "medium", status: "open", description: "Quarterly load test and fuel check", dueDate: new Date("2024-12-05") },
    { title: "CNC calibration", equipmentId: insertedEquipment[0].equipmentId, createdBy: insertedUsers[1].userId, assignedTo: insertedUsers[2].userId, priority: "high", status: "in_progress", description: "Precision calibration after tool change", dueDate: new Date("2024-11-28") },
    { title: "Lathe chuck inspection", equipmentId: insertedEquipment[2].equipmentId, createdBy: insertedUsers[4].userId, priority: "low", status: "open", description: "Check chuck jaws for wear", dueDate: new Date("2024-12-25") },
  ];
  const insertedWorkOrders = await db.insert(workOrders).values(workOrderData).returning();
  console.log(`Inserted ${insertedWorkOrders.length} work orders`);

  await db.update(workOrders)
    .set({ closedAt: new Date("2024-11-16") })
    .where(eq(workOrders.woId, insertedWorkOrders[0].woId));
  
  await db.update(workOrders)
    .set({ closedAt: new Date("2024-11-11") })
    .where(eq(workOrders.woId, insertedWorkOrders[3].woId));
  
  await db.update(workOrders)
    .set({ closedAt: new Date("2024-11-02") })
    .where(eq(workOrders.woId, insertedWorkOrders[6].woId));

  const maintenanceData = [
    { woId: insertedWorkOrders[0].woId, equipmentId: insertedEquipment[0].equipmentId, performedBy: insertedUsers[2].userId, description: "Completed monthly PM - lubricated all moving parts, checked belt tension, verified spindle runout", cost: "150.00" },
    { woId: insertedWorkOrders[3].woId, equipmentId: insertedEquipment[1].equipmentId, performedBy: insertedUsers[2].userId, description: "Replaced spindle bearings, balanced spindle, tested at various RPMs", cost: "850.00" },
    { woId: insertedWorkOrders[6].woId, equipmentId: insertedEquipment[8].equipmentId, performedBy: insertedUsers[2].userId, description: "Replaced air filter, drained condensate, checked oil level", cost: "75.00" },
    { equipmentId: insertedEquipment[0].equipmentId, performedBy: insertedUsers[2].userId, description: "Routine tool wear inspection", cost: "50.00" },
    { equipmentId: insertedEquipment[4].equipmentId, performedBy: insertedUsers[3].userId, description: "Cleaned conveyor rollers and sensors", cost: "25.00" },
    { equipmentId: insertedEquipment[6].equipmentId, performedBy: insertedUsers[3].userId, description: "Changed hydraulic fluid, inspected forks", cost: "200.00" },
    { woId: insertedWorkOrders[1].woId, equipmentId: insertedEquipment[3].equipmentId, performedBy: insertedUsers[2].userId, description: "Partial seal replacement completed, waiting for additional parts", cost: "300.00" },
    { equipmentId: insertedEquipment[9].equipmentId, performedBy: insertedUsers[3].userId, description: "Fuel system inspection and battery check", cost: "45.00" },
  ];
  const insertedMaintenance = await db.insert(maintenanceRecords).values(maintenanceData).returning();
  console.log(`Inserted ${insertedMaintenance.length} maintenance records`);

  const sparePartsData = [
    { partName: "Oil Filter", partNumber: "OF-5742", unit: "pcs", unitCost: "12.50", description: "Universal oil filter for CNC machines" },
    { partName: "Hydraulic Seal Kit", partNumber: "HS-2201", unit: "kit", unitCost: "85.00", description: "Complete seal kit for hydraulic pumps" },
    { partName: "Spindle Bearing", partNumber: "SB-7700", unit: "pcs", unitCost: "245.00", description: "High-precision spindle bearing" },
    { partName: "Conveyor Belt", partNumber: "CB-1500", unit: "pcs", unitCost: "350.00", description: "Industrial conveyor belt - 10m length" },
    { partName: "Welding Tips (Pack)", partNumber: "WT-100P", unit: "pcs", unitCost: "25.00", description: "Pack of 10 MIG welding tips" },
    { partName: "Air Filter Element", partNumber: "AF-3300", unit: "pcs", unitCost: "18.00", description: "Compressor air filter element" },
    { partName: "Hydraulic Fluid", partNumber: "HF-46", unit: "ltr", unitCost: "8.50", description: "ISO 46 hydraulic fluid" },
    { partName: "Coolant Concentrate", partNumber: "CC-200", unit: "ltr", unitCost: "15.00", description: "Water-soluble cutting fluid concentrate" },
  ];
  const insertedParts = await db.insert(spareParts).values(sparePartsData).returning();
  console.log(`Inserted ${insertedParts.length} spare parts`);

  const inventoryData = [
    { partId: insertedParts[0].partId, locationId: insertedLocations[1].locationId, quantity: 25, reorderLevel: 10 },
    { partId: insertedParts[1].partId, locationId: insertedLocations[2].locationId, quantity: 3, reorderLevel: 5 },
    { partId: insertedParts[2].partId, locationId: insertedLocations[2].locationId, quantity: 4, reorderLevel: 2 },
    { partId: insertedParts[3].partId, locationId: insertedLocations[1].locationId, quantity: 2, reorderLevel: 1 },
    { partId: insertedParts[4].partId, locationId: insertedLocations[0].locationId, quantity: 8, reorderLevel: 5 },
    { partId: insertedParts[5].partId, locationId: insertedLocations[2].locationId, quantity: 6, reorderLevel: 8 },
    { partId: insertedParts[6].partId, locationId: insertedLocations[1].locationId, quantity: 50, reorderLevel: 20 },
    { partId: insertedParts[7].partId, locationId: insertedLocations[0].locationId, quantity: 15, reorderLevel: 10 },
  ];
  const insertedInventory = await db.insert(inventory).values(inventoryData).returning();
  console.log(`Inserted ${insertedInventory.length} inventory items`);

  const workOrderPartsData = [
    { woId: insertedWorkOrders[0].woId, partId: insertedParts[0].partId, qtyUsed: 1, unitCostAtUse: "12.50" },
    { woId: insertedWorkOrders[3].woId, partId: insertedParts[2].partId, qtyUsed: 2, unitCostAtUse: "245.00" },
    { woId: insertedWorkOrders[6].woId, partId: insertedParts[5].partId, qtyUsed: 1, unitCostAtUse: "18.00" },
    { woId: insertedWorkOrders[1].woId, partId: insertedParts[1].partId, qtyUsed: 1, unitCostAtUse: "85.00" },
  ];
  const insertedWOP = await db.insert(workOrderParts).values(workOrderPartsData).returning();
  console.log(`Inserted ${insertedWOP.length} work order parts`);

  console.log("Seeding completed successfully!");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  });
