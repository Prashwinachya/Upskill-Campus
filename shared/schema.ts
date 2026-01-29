import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, serial, integer, numeric, timestamp, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const roles = pgTable("roles", {
  roleId: serial("role_id").primaryKey(),
  name: varchar("name", { length: 50 }).notNull().unique(),
});

export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
}));

export const users = pgTable("users", {
  userId: serial("user_id").primaryKey(),
  username: varchar("username", { length: 100 }).notNull().unique(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  email: varchar("email", { length: 200 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  roleId: integer("role_id").references(() => roles.roleId).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, {
    fields: [users.roleId],
    references: [roles.roleId],
  }),
  createdWorkOrders: many(workOrders, { relationName: "createdBy" }),
  assignedWorkOrders: many(workOrders, { relationName: "assignedTo" }),
  maintenanceRecords: many(maintenanceRecords),
}));

export const locations = pgTable("locations", {
  locationId: serial("location_id").primaryKey(),
  name: varchar("name", { length: 200 }).notNull(),
  description: text("description"),
});

export const locationsRelations = relations(locations, ({ many }) => ({
  equipment: many(equipment),
  inventory: many(inventory),
}));

export const equipmentStatusEnum = ["operational", "down", "decommissioned"] as const;

export const equipment = pgTable("equipment", {
  equipmentId: serial("equipment_id").primaryKey(),
  assetTag: varchar("asset_tag", { length: 50 }).notNull().unique(),
  name: varchar("name", { length: 200 }).notNull(),
  type: varchar("type", { length: 100 }).notNull(),
  locationId: integer("location_id").references(() => locations.locationId),
  status: varchar("status", { length: 50 }).notNull().default("operational"),
  purchaseDate: timestamp("purchase_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const equipmentRelations = relations(equipment, ({ one, many }) => ({
  location: one(locations, {
    fields: [equipment.locationId],
    references: [locations.locationId],
  }),
  workOrders: many(workOrders),
  maintenanceRecords: many(maintenanceRecords),
}));

export const workOrderPriorityEnum = ["low", "medium", "high", "urgent"] as const;
export const workOrderStatusEnum = ["open", "in_progress", "closed"] as const;

export const workOrders = pgTable("work_orders", {
  woId: serial("wo_id").primaryKey(),
  title: varchar("title", { length: 300 }).notNull(),
  equipmentId: integer("equipment_id").references(() => equipment.equipmentId).notNull(),
  createdBy: integer("created_by").references(() => users.userId).notNull(),
  assignedTo: integer("assigned_to").references(() => users.userId),
  priority: varchar("priority", { length: 20 }).notNull().default("medium"),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  dueDate: timestamp("due_date"),
  description: text("description"),
  closedAt: timestamp("closed_at"),
});

export const workOrdersRelations = relations(workOrders, ({ one, many }) => ({
  equipment: one(equipment, {
    fields: [workOrders.equipmentId],
    references: [equipment.equipmentId],
  }),
  creator: one(users, {
    fields: [workOrders.createdBy],
    references: [users.userId],
    relationName: "createdBy",
  }),
  assignee: one(users, {
    fields: [workOrders.assignedTo],
    references: [users.userId],
    relationName: "assignedTo",
  }),
  maintenanceRecords: many(maintenanceRecords),
  workOrderParts: many(workOrderParts),
}));

export const maintenanceRecords = pgTable("maintenance_records", {
  maintenanceId: serial("maintenance_id").primaryKey(),
  woId: integer("wo_id").references(() => workOrders.woId),
  equipmentId: integer("equipment_id").references(() => equipment.equipmentId).notNull(),
  performedBy: integer("performed_by").references(() => users.userId).notNull(),
  performedAt: timestamp("performed_at").defaultNow().notNull(),
  description: text("description").notNull(),
  cost: numeric("cost", { precision: 10, scale: 2 }),
});

export const maintenanceRecordsRelations = relations(maintenanceRecords, ({ one }) => ({
  workOrder: one(workOrders, {
    fields: [maintenanceRecords.woId],
    references: [workOrders.woId],
  }),
  equipment: one(equipment, {
    fields: [maintenanceRecords.equipmentId],
    references: [equipment.equipmentId],
  }),
  performer: one(users, {
    fields: [maintenanceRecords.performedBy],
    references: [users.userId],
  }),
}));

export const sparePartUnitEnum = ["pcs", "ltr", "kit"] as const;

export const spareParts = pgTable("spare_parts", {
  partId: serial("part_id").primaryKey(),
  partName: varchar("part_name", { length: 200 }).notNull(),
  partNumber: varchar("part_number", { length: 100 }).notNull(),
  unit: varchar("unit", { length: 20 }).notNull().default("pcs"),
  unitCost: numeric("unit_cost", { precision: 10, scale: 2 }).notNull(),
  description: text("description"),
});

export const sparePartsRelations = relations(spareParts, ({ many }) => ({
  inventory: many(inventory),
  workOrderParts: many(workOrderParts),
}));

export const inventory = pgTable("inventory", {
  inventoryId: serial("inventory_id").primaryKey(),
  partId: integer("part_id").references(() => spareParts.partId).notNull(),
  locationId: integer("location_id").references(() => locations.locationId).notNull(),
  quantity: integer("quantity").notNull().default(0),
  reorderLevel: integer("reorder_level").notNull().default(10),
  lastUpdated: timestamp("last_updated").defaultNow().notNull(),
}, (table) => ({
  uniquePartLocation: unique().on(table.partId, table.locationId),
}));

export const inventoryRelations = relations(inventory, ({ one }) => ({
  part: one(spareParts, {
    fields: [inventory.partId],
    references: [spareParts.partId],
  }),
  location: one(locations, {
    fields: [inventory.locationId],
    references: [locations.locationId],
  }),
}));

export const workOrderParts = pgTable("work_order_parts", {
  id: serial("id").primaryKey(),
  woId: integer("wo_id").references(() => workOrders.woId).notNull(),
  partId: integer("part_id").references(() => spareParts.partId).notNull(),
  qtyUsed: integer("qty_used").notNull(),
  unitCostAtUse: numeric("unit_cost_at_use", { precision: 10, scale: 2 }).notNull(),
});

export const workOrderPartsRelations = relations(workOrderParts, ({ one }) => ({
  workOrder: one(workOrders, {
    fields: [workOrderParts.woId],
    references: [workOrders.woId],
  }),
  part: one(spareParts, {
    fields: [workOrderParts.partId],
    references: [spareParts.partId],
  }),
}));

// Operator-to-Equipment assignment mapping
export const operatorAssignments = pgTable("operator_assignments", {
  id: serial("id").primaryKey(),
  equipmentId: integer("equipment_id").references(() => equipment.equipmentId).notNull(),
  operatorUserId: integer("operator_user_id").references(() => users.userId).notNull(),
}, (table) => ({
  uniqueOperatorEquipment: unique().on(table.equipmentId, table.operatorUserId),
}));

export const operatorAssignmentsRelations = relations(operatorAssignments, ({ one }) => ({
  equipment: one(equipment, {
    fields: [operatorAssignments.equipmentId],
    references: [equipment.equipmentId],
  }),
  operator: one(users, {
    fields: [operatorAssignments.operatorUserId],
    references: [users.userId],
  }),
}));

export const insertRoleSchema = createInsertSchema(roles).omit({ roleId: true });
export const insertUserSchema = createInsertSchema(users).omit({ userId: true, createdAt: true });
export const insertLocationSchema = createInsertSchema(locations).omit({ locationId: true });
export const insertEquipmentSchema = createInsertSchema(equipment).omit({ equipmentId: true, createdAt: true }).extend({
  purchaseDate: z.coerce.date().optional().nullable(),
});
export const insertWorkOrderSchema = createInsertSchema(workOrders).omit({ woId: true, createdAt: true, closedAt: true }).extend({
  dueDate: z.coerce.date().optional().nullable(),
});
export const insertMaintenanceRecordSchema = createInsertSchema(maintenanceRecords).omit({ maintenanceId: true, performedAt: true });
export const insertSparePartSchema = createInsertSchema(spareParts).omit({ partId: true });
export const insertInventorySchema = createInsertSchema(inventory).omit({ inventoryId: true, lastUpdated: true });
export const insertWorkOrderPartSchema = createInsertSchema(workOrderParts).omit({ id: true });
export const insertOperatorAssignmentSchema = createInsertSchema(operatorAssignments).omit({ id: true });

export type InsertRole = z.infer<typeof insertRoleSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type InsertEquipment = z.infer<typeof insertEquipmentSchema>;
export type InsertWorkOrder = z.infer<typeof insertWorkOrderSchema>;
export type InsertMaintenanceRecord = z.infer<typeof insertMaintenanceRecordSchema>;
export type InsertSparePart = z.infer<typeof insertSparePartSchema>;
export type InsertInventory = z.infer<typeof insertInventorySchema>;
export type InsertWorkOrderPart = z.infer<typeof insertWorkOrderPartSchema>;

export type Role = typeof roles.$inferSelect;
export type User = typeof users.$inferSelect;
export type Location = typeof locations.$inferSelect;
export type Equipment = typeof equipment.$inferSelect;
export type WorkOrder = typeof workOrders.$inferSelect;
export type MaintenanceRecord = typeof maintenanceRecords.$inferSelect;
export type SparePart = typeof spareParts.$inferSelect;
export type Inventory = typeof inventory.$inferSelect;
export type WorkOrderPart = typeof workOrderParts.$inferSelect;
export type OperatorAssignment = typeof operatorAssignments.$inferSelect;

export type UserWithRole = User & { role: Role };
export type EquipmentWithLocation = Equipment & { location: Location | null };
export type WorkOrderWithRelations = WorkOrder & {
  equipment: Equipment;
  creator: User;
  assignee: User | null;
};
export type MaintenanceRecordWithRelations = MaintenanceRecord & {
  workOrder: WorkOrder | null;
  equipment: Equipment;
  performer: User;
};
export type InventoryWithRelations = Inventory & {
  part: SparePart;
  location: Location;
};
export type WorkOrderPartWithRelations = WorkOrderPart & {
  part: SparePart;
};
export type OperatorAssignmentWithRelations = OperatorAssignment & {
  equipment: Equipment;
  operator: User;
};

export const loginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginInput = z.infer<typeof loginSchema>;
