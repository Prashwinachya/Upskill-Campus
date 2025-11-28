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
  type Role,
  type User,
  type Location,
  type Equipment,
  type WorkOrder,
  type MaintenanceRecord,
  type SparePart,
  type Inventory,
  type WorkOrderPart,
  type InsertRole,
  type InsertUser,
  type InsertLocation,
  type InsertEquipment,
  type InsertWorkOrder,
  type InsertMaintenanceRecord,
  type InsertSparePart,
  type InsertInventory,
  type InsertWorkOrderPart,
  type UserWithRole,
  type EquipmentWithLocation,
  type WorkOrderWithRelations,
  type MaintenanceRecordWithRelations,
  type InventoryWithRelations,
  type WorkOrderPartWithRelations,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, lte, desc, sql } from "drizzle-orm";

export interface IStorage {
  getRoles(): Promise<Role[]>;
  createRole(role: InsertRole): Promise<Role>;

  getUsers(): Promise<UserWithRole[]>;
  getUser(id: number): Promise<UserWithRole | undefined>;
  getUserByUsername(username: string): Promise<UserWithRole | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: number): Promise<boolean>;

  getLocations(): Promise<Location[]>;
  createLocation(location: InsertLocation): Promise<Location>;

  getEquipment(): Promise<EquipmentWithLocation[]>;
  getEquipmentById(id: number): Promise<EquipmentWithLocation | undefined>;
  createEquipment(eq: InsertEquipment): Promise<Equipment>;
  updateEquipment(id: number, eq: Partial<InsertEquipment>): Promise<Equipment | undefined>;
  deleteEquipment(id: number): Promise<boolean>;

  getWorkOrders(equipmentId?: number): Promise<WorkOrderWithRelations[]>;
  getWorkOrderById(id: number): Promise<WorkOrderWithRelations | undefined>;
  getRecentWorkOrders(limit: number): Promise<WorkOrderWithRelations[]>;
  createWorkOrder(wo: InsertWorkOrder): Promise<WorkOrder>;
  updateWorkOrder(id: number, wo: Partial<InsertWorkOrder>): Promise<WorkOrder | undefined>;
  closeWorkOrder(id: number): Promise<WorkOrder | undefined>;

  getMaintenanceRecords(equipmentId?: number, woId?: number): Promise<MaintenanceRecordWithRelations[]>;
  createMaintenanceRecord(record: InsertMaintenanceRecord): Promise<MaintenanceRecord>;

  getSpareParts(): Promise<SparePart[]>;
  getSparePartById(id: number): Promise<SparePart | undefined>;
  createSparePart(part: InsertSparePart): Promise<SparePart>;
  updateSparePart(id: number, part: Partial<InsertSparePart>): Promise<SparePart | undefined>;
  deleteSparePart(id: number): Promise<boolean>;

  getInventory(): Promise<InventoryWithRelations[]>;
  getLowStockInventory(): Promise<InventoryWithRelations[]>;
  createInventory(inv: InsertInventory): Promise<Inventory>;
  updateInventory(id: number, inv: Partial<InsertInventory>): Promise<Inventory | undefined>;
  consumeInventory(partId: number, quantity: number): Promise<boolean>;

  getWorkOrderParts(woId: number): Promise<WorkOrderPartWithRelations[]>;
  createWorkOrderPart(wop: InsertWorkOrderPart): Promise<WorkOrderPart>;

  getDashboardStats(): Promise<{
    totalEquipment: number;
    operationalEquipment: number;
    openWorkOrders: number;
    lowStockParts: number;
  }>;
}

export class DatabaseStorage implements IStorage {
  async getRoles(): Promise<Role[]> {
    return db.select().from(roles);
  }

  async createRole(role: InsertRole): Promise<Role> {
    const [newRole] = await db.insert(roles).values(role).returning();
    return newRole;
  }

  async getUsers(): Promise<UserWithRole[]> {
    const result = await db
      .select()
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.roleId));
    return result.map((r) => ({
      ...r.users,
      role: r.roles!,
    }));
  }

  async getUser(id: number): Promise<UserWithRole | undefined> {
    const [result] = await db
      .select()
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.roleId))
      .where(eq(users.userId, id));
    if (!result) return undefined;
    return { ...result.users, role: result.roles! };
  }

  async getUserByUsername(username: string): Promise<UserWithRole | undefined> {
    const [result] = await db
      .select()
      .from(users)
      .leftJoin(roles, eq(users.roleId, roles.roleId))
      .where(eq(users.username, username));
    if (!result) return undefined;
    return { ...result.users, role: result.roles! };
  }

  async createUser(user: InsertUser): Promise<User> {
    const [newUser] = await db.insert(users).values(user).returning();
    return newUser;
  }

  async updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db
      .update(users)
      .set(user)
      .where(eq(users.userId, id))
      .returning();
    return updated;
  }

  async deleteUser(id: number): Promise<boolean> {
    const result = await db.delete(users).where(eq(users.userId, id));
    return true;
  }

  async getLocations(): Promise<Location[]> {
    return db.select().from(locations);
  }

  async createLocation(location: InsertLocation): Promise<Location> {
    const [newLocation] = await db.insert(locations).values(location).returning();
    return newLocation;
  }

  async getEquipment(): Promise<EquipmentWithLocation[]> {
    const result = await db
      .select()
      .from(equipment)
      .leftJoin(locations, eq(equipment.locationId, locations.locationId));
    return result.map((r) => ({
      ...r.equipment,
      location: r.locations,
    }));
  }

  async getEquipmentById(id: number): Promise<EquipmentWithLocation | undefined> {
    const [result] = await db
      .select()
      .from(equipment)
      .leftJoin(locations, eq(equipment.locationId, locations.locationId))
      .where(eq(equipment.equipmentId, id));
    if (!result) return undefined;
    return { ...result.equipment, location: result.locations };
  }

  async createEquipment(eq: InsertEquipment): Promise<Equipment> {
    const [newEquipment] = await db.insert(equipment).values(eq).returning();
    return newEquipment;
  }

  async updateEquipment(id: number, data: Partial<InsertEquipment>): Promise<Equipment | undefined> {
    const [updated] = await db
      .update(equipment)
      .set(data)
      .where(eq(equipment.equipmentId, id))
      .returning();
    return updated;
  }

  async deleteEquipment(id: number): Promise<boolean> {
    await db.delete(equipment).where(eq(equipment.equipmentId, id));
    return true;
  }

  async getWorkOrders(equipmentId?: number): Promise<WorkOrderWithRelations[]> {
    let query = db
      .select()
      .from(workOrders)
      .leftJoin(equipment, eq(workOrders.equipmentId, equipment.equipmentId))
      .leftJoin(users, eq(workOrders.createdBy, users.userId))
      .orderBy(desc(workOrders.createdAt));

    const results = equipmentId
      ? await query.where(eq(workOrders.equipmentId, equipmentId))
      : await query;

    const assigneeMap = new Map<number, User>();
    for (const r of results) {
      if (r.work_orders.assignedTo && !assigneeMap.has(r.work_orders.assignedTo)) {
        const [assignee] = await db
          .select()
          .from(users)
          .where(eq(users.userId, r.work_orders.assignedTo));
        if (assignee) assigneeMap.set(r.work_orders.assignedTo, assignee);
      }
    }

    return results.map((r) => ({
      ...r.work_orders,
      equipment: r.equipment!,
      creator: r.users!,
      assignee: r.work_orders.assignedTo
        ? assigneeMap.get(r.work_orders.assignedTo) || null
        : null,
    }));
  }

  async getWorkOrderById(id: number): Promise<WorkOrderWithRelations | undefined> {
    const [result] = await db
      .select()
      .from(workOrders)
      .leftJoin(equipment, eq(workOrders.equipmentId, equipment.equipmentId))
      .leftJoin(users, eq(workOrders.createdBy, users.userId))
      .where(eq(workOrders.woId, id));

    if (!result) return undefined;

    let assignee: User | null = null;
    if (result.work_orders.assignedTo) {
      const [a] = await db
        .select()
        .from(users)
        .where(eq(users.userId, result.work_orders.assignedTo));
      assignee = a || null;
    }

    return {
      ...result.work_orders,
      equipment: result.equipment!,
      creator: result.users!,
      assignee,
    };
  }

  async getRecentWorkOrders(limit: number): Promise<WorkOrderWithRelations[]> {
    const results = await db
      .select()
      .from(workOrders)
      .leftJoin(equipment, eq(workOrders.equipmentId, equipment.equipmentId))
      .leftJoin(users, eq(workOrders.createdBy, users.userId))
      .orderBy(desc(workOrders.createdAt))
      .limit(limit);

    const assigneeMap = new Map<number, User>();
    for (const r of results) {
      if (r.work_orders.assignedTo && !assigneeMap.has(r.work_orders.assignedTo)) {
        const [assignee] = await db
          .select()
          .from(users)
          .where(eq(users.userId, r.work_orders.assignedTo));
        if (assignee) assigneeMap.set(r.work_orders.assignedTo, assignee);
      }
    }

    return results.map((r) => ({
      ...r.work_orders,
      equipment: r.equipment!,
      creator: r.users!,
      assignee: r.work_orders.assignedTo
        ? assigneeMap.get(r.work_orders.assignedTo) || null
        : null,
    }));
  }

  async createWorkOrder(wo: InsertWorkOrder): Promise<WorkOrder> {
    const [newWo] = await db.insert(workOrders).values(wo).returning();
    return newWo;
  }

  async updateWorkOrder(id: number, wo: Partial<InsertWorkOrder>): Promise<WorkOrder | undefined> {
    const [updated] = await db
      .update(workOrders)
      .set(wo)
      .where(eq(workOrders.woId, id))
      .returning();
    return updated;
  }

  async closeWorkOrder(id: number): Promise<WorkOrder | undefined> {
    const [updated] = await db
      .update(workOrders)
      .set({ status: "closed", closedAt: new Date() })
      .where(eq(workOrders.woId, id))
      .returning();
    return updated;
  }

  async getMaintenanceRecords(equipmentId?: number, woId?: number): Promise<MaintenanceRecordWithRelations[]> {
    let conditions = [];
    if (equipmentId) conditions.push(eq(maintenanceRecords.equipmentId, equipmentId));
    if (woId) conditions.push(eq(maintenanceRecords.woId, woId));

    const query = db
      .select()
      .from(maintenanceRecords)
      .leftJoin(workOrders, eq(maintenanceRecords.woId, workOrders.woId))
      .leftJoin(equipment, eq(maintenanceRecords.equipmentId, equipment.equipmentId))
      .leftJoin(users, eq(maintenanceRecords.performedBy, users.userId))
      .orderBy(desc(maintenanceRecords.performedAt));

    const results = conditions.length > 0
      ? await query.where(and(...conditions))
      : await query;

    return results.map((r) => ({
      ...r.maintenance_records,
      workOrder: r.work_orders,
      equipment: r.equipment!,
      performer: r.users!,
    }));
  }

  async createMaintenanceRecord(record: InsertMaintenanceRecord): Promise<MaintenanceRecord> {
    const [newRecord] = await db.insert(maintenanceRecords).values(record).returning();
    return newRecord;
  }

  async getSpareParts(): Promise<SparePart[]> {
    return db.select().from(spareParts);
  }

  async getSparePartById(id: number): Promise<SparePart | undefined> {
    const [part] = await db.select().from(spareParts).where(eq(spareParts.partId, id));
    return part;
  }

  async createSparePart(part: InsertSparePart): Promise<SparePart> {
    const [newPart] = await db.insert(spareParts).values(part).returning();
    return newPart;
  }

  async updateSparePart(id: number, part: Partial<InsertSparePart>): Promise<SparePart | undefined> {
    const [updated] = await db
      .update(spareParts)
      .set(part)
      .where(eq(spareParts.partId, id))
      .returning();
    return updated;
  }

  async deleteSparePart(id: number): Promise<boolean> {
    await db.delete(spareParts).where(eq(spareParts.partId, id));
    return true;
  }

  async getInventory(): Promise<InventoryWithRelations[]> {
    const results = await db
      .select()
      .from(inventory)
      .leftJoin(spareParts, eq(inventory.partId, spareParts.partId))
      .leftJoin(locations, eq(inventory.locationId, locations.locationId));

    return results.map((r) => ({
      ...r.inventory,
      part: r.spare_parts!,
      location: r.locations!,
    }));
  }

  async getLowStockInventory(): Promise<InventoryWithRelations[]> {
    const results = await db
      .select()
      .from(inventory)
      .leftJoin(spareParts, eq(inventory.partId, spareParts.partId))
      .leftJoin(locations, eq(inventory.locationId, locations.locationId))
      .where(lte(inventory.quantity, inventory.reorderLevel));

    return results.map((r) => ({
      ...r.inventory,
      part: r.spare_parts!,
      location: r.locations!,
    }));
  }

  async createInventory(inv: InsertInventory): Promise<Inventory> {
    const [newInv] = await db.insert(inventory).values(inv).returning();
    return newInv;
  }

  async updateInventory(id: number, inv: Partial<InsertInventory>): Promise<Inventory | undefined> {
    const [updated] = await db
      .update(inventory)
      .set({ ...inv, lastUpdated: new Date() })
      .where(eq(inventory.inventoryId, id))
      .returning();
    return updated;
  }

  async consumeInventory(partId: number, quantity: number): Promise<boolean> {
    const [inv] = await db
      .select()
      .from(inventory)
      .where(eq(inventory.partId, partId));

    if (!inv || inv.quantity < quantity) return false;

    await db
      .update(inventory)
      .set({
        quantity: inv.quantity - quantity,
        lastUpdated: new Date(),
      })
      .where(eq(inventory.inventoryId, inv.inventoryId));

    return true;
  }

  async getWorkOrderParts(woId: number): Promise<WorkOrderPartWithRelations[]> {
    const results = await db
      .select()
      .from(workOrderParts)
      .leftJoin(spareParts, eq(workOrderParts.partId, spareParts.partId))
      .where(eq(workOrderParts.woId, woId));

    return results.map((r) => ({
      ...r.work_order_parts,
      part: r.spare_parts!,
    }));
  }

  async createWorkOrderPart(wop: InsertWorkOrderPart): Promise<WorkOrderPart> {
    const [newWop] = await db.insert(workOrderParts).values(wop).returning();
    return newWop;
  }

  async getDashboardStats(): Promise<{
    totalEquipment: number;
    operationalEquipment: number;
    openWorkOrders: number;
    lowStockParts: number;
  }> {
    const [eqStats] = await db
      .select({
        total: sql<number>`count(*)::int`,
        operational: sql<number>`count(*) filter (where ${equipment.status} = 'operational')::int`,
      })
      .from(equipment);

    const [woStats] = await db
      .select({
        open: sql<number>`count(*) filter (where ${workOrders.status} != 'closed')::int`,
      })
      .from(workOrders);

    const [invStats] = await db
      .select({
        lowStock: sql<number>`count(*) filter (where ${inventory.quantity} <= ${inventory.reorderLevel})::int`,
      })
      .from(inventory);

    return {
      totalEquipment: eqStats?.total || 0,
      operationalEquipment: eqStats?.operational || 0,
      openWorkOrders: woStats?.open || 0,
      lowStockParts: invStats?.lowStock || 0,
    };
  }
}

export const storage = new DatabaseStorage();
