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
  operatorAssignments,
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

  // Operator assignments
  getEquipmentAssignedToOperator(userId: number): Promise<EquipmentWithLocation[]>;
  createOperatorAssignment(equipmentId: number, operatorUserId: number): Promise<boolean>;
  deleteOperatorAssignment(equipmentId: number, operatorUserId: number): Promise<boolean>;
  getOperatorsAssignedToEquipment(equipmentId: number): Promise<UserWithRole[]>;
  getAllOperatorAssignments(): Promise<{ id: number; equipment: EquipmentWithLocation; operator: UserWithRole }[]>;
  createOperatorAssignmentsBulk(pairs: { equipmentId: number; operatorUserId: number }[]): Promise<void>;
  deleteOperatorAssignmentsBulk(pairs: { equipmentId: number; operatorUserId: number }[]): Promise<void>;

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

  async getEquipmentAssignedToOperator(userId: number): Promise<EquipmentWithLocation[]> {
    const results = await db
      .select()
      .from(operatorAssignments)
      .leftJoin(equipment, eq(operatorAssignments.equipmentId, equipment.equipmentId))
      .leftJoin(locations, eq(equipment.locationId, locations.locationId))
      .where(eq(operatorAssignments.operatorUserId, userId));

    return results
      .filter((r) => !!r.equipment)
      .map((r) => ({
        ...r.equipment!,
        location: r.locations || null,
      }));
  }

  async createOperatorAssignment(equipmentId: number, operatorUserId: number): Promise<boolean> {
    await db.insert(operatorAssignments).values({ equipmentId, operatorUserId }).onConflictDoNothing();
    return true;
  }

  async deleteOperatorAssignment(equipmentId: number, operatorUserId: number): Promise<boolean> {
    await db
      .delete(operatorAssignments)
      .where(and(eq(operatorAssignments.equipmentId, equipmentId), eq(operatorAssignments.operatorUserId, operatorUserId)));
    return true;
  }

  async getOperatorsAssignedToEquipment(equipmentId: number): Promise<UserWithRole[]> {
    const rows = await db
      .select()
      .from(operatorAssignments)
      .leftJoin(users, eq(operatorAssignments.operatorUserId, users.userId))
      .leftJoin(roles, eq(users.roleId, roles.roleId))
      .where(eq(operatorAssignments.equipmentId, equipmentId));
    return rows
      .filter(r => !!r.users)
      .map(r => ({
        ...r.users!,
        role: r.roles!,
      }));
  }

  async getAllOperatorAssignments(): Promise<{ id: number; equipment: EquipmentWithLocation; operator: UserWithRole }[]> {
    const rows = await db
      .select()
      .from(operatorAssignments)
      .leftJoin(equipment, eq(operatorAssignments.equipmentId, equipment.equipmentId))
      .leftJoin(locations, eq(equipment.locationId, locations.locationId))
      .leftJoin(users, eq(operatorAssignments.operatorUserId, users.userId))
      .leftJoin(roles, eq(users.roleId, roles.roleId));
    return rows
      .filter(r => r.equipment && r.users)
      .map(r => ({
        id: r.operator_assignments.id,
        equipment: { ...r.equipment!, location: r.locations || null },
        operator: { ...r.users!, role: r.roles! },
      }));
  }

  async createOperatorAssignmentsBulk(pairs: { equipmentId: number; operatorUserId: number }[]): Promise<void> {
    if (!pairs.length) return;
    await db.insert(operatorAssignments).values(pairs).onConflictDoNothing();
  }

  async deleteOperatorAssignmentsBulk(pairs: { equipmentId: number; operatorUserId: number }[]): Promise<void> {
    for (const p of pairs) {
      await db.delete(operatorAssignments).where(and(eq(operatorAssignments.equipmentId, p.equipmentId), eq(operatorAssignments.operatorUserId, p.operatorUserId)));
    }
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

class InMemoryStorage implements IStorage {
  private _roles: Role[] = [];
  private _users: User[] = [];
  private _locations: Location[] = [];
  private _equipment: Equipment[] = [];
  private _workOrders: WorkOrder[] = [];
  private _maintenanceRecords: MaintenanceRecord[] = [];
  private _spareParts: SparePart[] = [];
  private _inventory: Inventory[] = [];
  private _workOrderParts: WorkOrderPart[] = [];
  private _operatorAssignments: { id: number; equipmentId: number; operatorUserId: number }[] = [];

  constructor() {
    this._roles = [
      { roleId: 1, name: "Admin" },
      { roleId: 2, name: "Manager" },
      { roleId: 3, name: "Technician" },
      { roleId: 4, name: "Operator" },
    ];
    this._users = [
      { userId: 1, username: "admin", fullName: "System Administrator", email: "admin@iems.com", passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", roleId: 1, createdAt: new Date() },
      { userId: 2, username: "jsmith", fullName: "John Smith", email: "jsmith@iems.com", passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", roleId: 2, createdAt: new Date() },
      { userId: 3, username: "mjohnson", fullName: "Maria Johnson", email: "mjohnson@iems.com", passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", roleId: 3, createdAt: new Date() },
      { userId: 4, username: "rwilson", fullName: "Robert Wilson", email: "rwilson@iems.com", passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", roleId: 3, createdAt: new Date() },
      { userId: 5, username: "abrown", fullName: "Alice Brown", email: "abrown@iems.com", passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", roleId: 4, createdAt: new Date() },
      { userId: 6, username: "dlee", fullName: "David Lee", email: "dlee@iems.com", passwordHash: "ef92b778bafe771e89245b89ecbc08a44a4e166c06659911881f383d4473e94f", roleId: 4, createdAt: new Date() },
    ];
    this._locations = [
      { locationId: 1, name: "Plant A - Main Floor", description: "" },
    ];
    this._equipment = [
      { equipmentId: 1, assetTag: "CNC-001", name: "CNC Milling Machine #1", type: "CNC Machine", locationId: 1, status: "operational", notes: "", purchaseDate: null, createdAt: new Date() },
    ];
  }

  async getRoles(): Promise<Role[]> { return this._roles; }
  async createRole(role: InsertRole): Promise<Role> {
    const id = (this._roles.at(-1)?.roleId || 0) + 1;
    const r = { roleId: id, name: role.name };
    this._roles.push(r);
    return r;
  }

  async getUsers(): Promise<UserWithRole[]> {
    return this._users.map(u => ({ ...u, role: this._roles.find(r => r.roleId === u.roleId)! }));
  }
  async getUser(id: number): Promise<UserWithRole | undefined> {
    const u = this._users.find(x => x.userId === id);
    return u ? { ...u, role: this._roles.find(r => r.roleId === u.roleId)! } : undefined;
  }
  async getUserByUsername(username: string): Promise<UserWithRole | undefined> {
    const u = this._users.find(x => x.username === username);
    return u ? { ...u, role: this._roles.find(r => r.roleId === u.roleId)! } : undefined;
  }
  async createUser(user: InsertUser): Promise<User> {
    const id = (this._users.at(-1)?.userId || 0) + 1;
    const u: User = { userId: id, username: user.username, fullName: user.fullName, email: user.email, passwordHash: user.passwordHash, roleId: user.roleId, createdAt: new Date() };
    this._users.push(u);
    return u;
  }
  async updateUser(id: number, user: Partial<InsertUser>): Promise<User | undefined> {
    const idx = this._users.findIndex(x => x.userId === id);
    if (idx < 0) return undefined;
    const current = this._users[idx];
    const updated: User = { ...current, ...user } as User;
    this._users[idx] = updated;
    return updated;
  }
  async deleteUser(id: number): Promise<boolean> {
    const before = this._users.length;
    this._users = this._users.filter(x => x.userId !== id);
    return this._users.length !== before;
  }

  async getLocations(): Promise<Location[]> { return this._locations; }
  async createLocation(location: InsertLocation): Promise<Location> {
    const id = (this._locations.at(-1)?.locationId || 0) + 1;
    const loc: Location = { locationId: id, name: location.name, description: location.description ?? null } as Location;
    this._locations.push(loc);
    return loc;
  }

  async getEquipment(): Promise<EquipmentWithLocation[]> {
    return this._equipment.map(e => ({ ...e, location: this._locations.find(l => l.locationId === e.locationId) || null }));
  }
  async getEquipmentById(id: number): Promise<EquipmentWithLocation | undefined> {
    const e = this._equipment.find(x => x.equipmentId === id);
    return e ? { ...e, location: this._locations.find(l => l.locationId === e.locationId) || null } : undefined;
  }
  async createEquipment(eq: InsertEquipment): Promise<Equipment> {
    const id = (this._equipment.at(-1)?.equipmentId || 0) + 1;
    const e: Equipment = { 
      equipmentId: id, 
      assetTag: eq.assetTag, 
      name: eq.name, 
      type: eq.type, 
      locationId: eq.locationId ?? null, 
      status: eq.status ?? "operational", 
      notes: eq.notes ?? null, 
      purchaseDate: eq.purchaseDate ?? null,
      createdAt: new Date()
    } as Equipment;
    this._equipment.push(e);
    return e;
  }
  async updateEquipment(id: number, data: Partial<InsertEquipment>): Promise<Equipment | undefined> {
    const idx = this._equipment.findIndex(x => x.equipmentId === id);
    if (idx < 0) return undefined;
    const updated: Equipment = { ...this._equipment[idx], ...data } as Equipment;
    this._equipment[idx] = updated;
    return updated;
  }
  async deleteEquipment(id: number): Promise<boolean> {
    const before = this._equipment.length;
    this._equipment = this._equipment.filter(x => x.equipmentId !== id);
    return this._equipment.length !== before;
  }

  async getWorkOrders(equipmentId?: number): Promise<WorkOrderWithRelations[]> {
    const list = equipmentId ? this._workOrders.filter(w => w.equipmentId === equipmentId) : this._workOrders;
    return list.map(w => ({
      ...w,
      equipment: this._equipment.find(e => e.equipmentId === w.equipmentId)!,
      creator: this._users.find(u => u.userId === w.createdBy)!,
      assignee: w.assignedTo ? this._users.find(u => u.userId === w.assignedTo) ?? null : null,
    }));
  }
  async getWorkOrderById(id: number): Promise<WorkOrderWithRelations | undefined> {
    const w = this._workOrders.find(x => x.woId === id);
    if (!w) return undefined;
    return {
      ...w,
      equipment: this._equipment.find(e => e.equipmentId === w.equipmentId)!,
      creator: this._users.find(u => u.userId === w.createdBy)!,
      assignee: w.assignedTo ? this._users.find(u => u.userId === w.assignedTo) ?? null : null,
    };
  }
  async getRecentWorkOrders(limit: number): Promise<WorkOrderWithRelations[]> {
    const sorted = [...this._workOrders].sort((a,b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
    return this.getWorkOrders().then(all => all.slice(0, limit));
  }
  async createWorkOrder(wo: InsertWorkOrder): Promise<WorkOrder> {
    const id = (this._workOrders.at(-1)?.woId || 0) + 1;
    const w: WorkOrder = { woId: id, title: wo.title, equipmentId: wo.equipmentId, createdBy: wo.createdBy, assignedTo: wo.assignedTo ?? null, priority: wo.priority ?? "low", status: wo.status ?? "open", description: wo.description ?? null, dueDate: wo.dueDate ?? null, createdAt: new Date(), closedAt: null } as WorkOrder;
    this._workOrders.push(w);
    return w;
  }
  async updateWorkOrder(id: number, wo: Partial<InsertWorkOrder>): Promise<WorkOrder | undefined> {
    const idx = this._workOrders.findIndex(x => x.woId === id);
    if (idx < 0) return undefined;
    const updated: WorkOrder = { ...this._workOrders[idx], ...wo } as WorkOrder;
    this._workOrders[idx] = updated;
    return updated;
  }
  async closeWorkOrder(id: number): Promise<WorkOrder | undefined> {
    const idx = this._workOrders.findIndex(x => x.woId === id);
    if (idx < 0) return undefined;
    const updated: WorkOrder = { ...this._workOrders[idx], status: "closed", closedAt: new Date() } as WorkOrder;
    this._workOrders[idx] = updated;
    return updated;
  }

  async getMaintenanceRecords(equipmentId?: number, woId?: number): Promise<MaintenanceRecordWithRelations[]> {
    let list = [...this._maintenanceRecords];
    if (equipmentId) list = list.filter(r => r.equipmentId === equipmentId);
    if (woId) list = list.filter(r => r.woId === woId);
    return list.map(r => ({
      ...r,
      workOrder: this._workOrders.find(w => w.woId === r.woId) || null,
      equipment: this._equipment.find(e => e.equipmentId === r.equipmentId)!,
      performer: this._users.find(u => u.userId === r.performedBy)!,
    }));
  }
  async createMaintenanceRecord(record: InsertMaintenanceRecord): Promise<MaintenanceRecord> {
    const id = (this._maintenanceRecords.at(-1)?.maintenanceId || 0) + 1;
    const r: MaintenanceRecord = { maintenanceId: id, woId: record.woId ?? null, equipmentId: record.equipmentId, performedBy: record.performedBy, description: record.description, cost: record.cost ?? null, performedAt: new Date() } as MaintenanceRecord;
    this._maintenanceRecords.push(r);
    return r;
  }

  async getSpareParts(): Promise<SparePart[]> { return this._spareParts; }
  async getSparePartById(id: number): Promise<SparePart | undefined> { return this._spareParts.find(p => p.partId === id); }
  async createSparePart(part: InsertSparePart): Promise<SparePart> {
    const id = (this._spareParts.at(-1)?.partId || 0) + 1;
    const p: SparePart = { partId: id, partName: part.partName, partNumber: part.partNumber, unit: part.unit, unitCost: part.unitCost, description: part.description ?? null } as SparePart;
    this._spareParts.push(p);
    return p;
  }
  async updateSparePart(id: number, part: Partial<InsertSparePart>): Promise<SparePart | undefined> {
    const idx = this._spareParts.findIndex(x => x.partId === id);
    if (idx < 0) return undefined;
    const updated: SparePart = { ...this._spareParts[idx], ...part } as SparePart;
    this._spareParts[idx] = updated;
    return updated;
  }
  async deleteSparePart(id: number): Promise<boolean> {
    const before = this._spareParts.length;
    this._spareParts = this._spareParts.filter(x => x.partId !== id);
    return this._spareParts.length !== before;
  }

  async getInventory(): Promise<InventoryWithRelations[]> {
    return this._inventory.map(i => ({ ...i, part: this._spareParts.find(p => p.partId === i.partId)!, location: this._locations.find(l => l.locationId === i.locationId)! }));
  }
  async getLowStockInventory(): Promise<InventoryWithRelations[]> {
    const list = this._inventory.filter(i => i.quantity <= i.reorderLevel);
    return list.map(i => ({ ...i, part: this._spareParts.find(p => p.partId === i.partId)!, location: this._locations.find(l => l.locationId === i.locationId)! }));
  }
  async createInventory(inv: InsertInventory): Promise<Inventory> {
    const id = (this._inventory.at(-1)?.inventoryId || 0) + 1;
    const i: Inventory = { inventoryId: id, partId: inv.partId, locationId: inv.locationId, quantity: inv.quantity, reorderLevel: inv.reorderLevel, lastUpdated: new Date() } as Inventory;
    this._inventory.push(i);
    return i;
  }
  async updateInventory(id: number, inv: Partial<InsertInventory>): Promise<Inventory | undefined> {
    const idx = this._inventory.findIndex(x => x.inventoryId === id);
    if (idx < 0) return undefined;
    const updated: Inventory = { ...this._inventory[idx], ...inv, lastUpdated: new Date() } as Inventory;
    this._inventory[idx] = updated;
    return updated;
  }
  async consumeInventory(partId: number, quantity: number): Promise<boolean> {
    const idx = this._inventory.findIndex(x => x.partId === partId);
    if (idx < 0) return false;
    if (this._inventory[idx].quantity < quantity) return false;
    this._inventory[idx].quantity -= quantity;
    this._inventory[idx].lastUpdated = new Date();
    return true;
  }

  async getWorkOrderParts(woId: number): Promise<WorkOrderPartWithRelations[]> {
    const list = this._workOrderParts.filter(w => w.woId === woId);
    return list.map(w => ({ ...w, part: this._spareParts.find(p => p.partId === w.partId)! }));
  }
  async createWorkOrderPart(wop: InsertWorkOrderPart): Promise<WorkOrderPart> {
    const id = (this._workOrderParts.at(-1)?.id || 0) + 1;
    const w: WorkOrderPart = { id, woId: wop.woId, partId: wop.partId, qtyUsed: wop.qtyUsed, unitCostAtUse: wop.unitCostAtUse } as WorkOrderPart;
    this._workOrderParts.push(w);
    return w;
  }

  async getEquipmentAssignedToOperator(userId: number): Promise<EquipmentWithLocation[]> {
    const eqIds = this._operatorAssignments.filter(o => o.operatorUserId === userId).map(o => o.equipmentId);
    return this.getEquipment().then(list => list.filter(e => e.equipmentId && eqIds.includes(e.equipmentId)));
  }
  async createOperatorAssignment(equipmentId: number, operatorUserId: number): Promise<boolean> {
    const id = (this._operatorAssignments.at(-1)?.id || 0) + 1;
    this._operatorAssignments.push({ id, equipmentId, operatorUserId });
    return true;
  }
  async deleteOperatorAssignment(equipmentId: number, operatorUserId: number): Promise<boolean> {
    const before = this._operatorAssignments.length;
    this._operatorAssignments = this._operatorAssignments.filter(x => !(x.equipmentId === equipmentId && x.operatorUserId === operatorUserId));
    return before !== this._operatorAssignments.length;
  }
  async getOperatorsAssignedToEquipment(equipmentId: number): Promise<UserWithRole[]> {
    const userIds = this._operatorAssignments.filter(o => o.equipmentId === equipmentId).map(o => o.operatorUserId);
    return this.getUsers().then(list => list.filter(u => userIds.includes(u.userId)));
  }
  async getAllOperatorAssignments(): Promise<{ id: number; equipment: EquipmentWithLocation; operator: UserWithRole }[]> {
    const res: { id: number; equipment: EquipmentWithLocation; operator: UserWithRole }[] = [];
    for (const o of this._operatorAssignments) {
      const e = await this.getEquipmentById(o.equipmentId);
      const u = await this.getUser(o.operatorUserId);
      if (e && u) res.push({ id: o.id, equipment: e, operator: u });
    }
    return res;
  }
  async createOperatorAssignmentsBulk(pairs: { equipmentId: number; operatorUserId: number }[]): Promise<void> {
    for (const p of pairs) await this.createOperatorAssignment(p.equipmentId, p.operatorUserId);
  }
  async deleteOperatorAssignmentsBulk(pairs: { equipmentId: number; operatorUserId: number }[]): Promise<void> {
    for (const p of pairs) await this.deleteOperatorAssignment(p.equipmentId, p.operatorUserId);
  }

  async getDashboardStats(): Promise<{ totalEquipment: number; operationalEquipment: number; openWorkOrders: number; lowStockParts: number; }> {
    const totalEquipment = this._equipment.length;
    const operationalEquipment = this._equipment.filter(e => e.status === "operational").length;
    const openWorkOrders = this._workOrders.filter(w => w.status !== "closed").length;
    const lowStockParts = this._inventory.filter(i => i.quantity <= i.reorderLevel).length;
    return { totalEquipment, operationalEquipment, openWorkOrders, lowStockParts };
  }
}

const useDb = process.env.USE_DB === "true" && !!db;
export const storage: IStorage = useDb ? new DatabaseStorage() : new InMemoryStorage();
