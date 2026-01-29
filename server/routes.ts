import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import {
  insertUserSchema,
  insertEquipmentSchema,
  insertWorkOrderSchema,
  insertMaintenanceRecordSchema,
  insertSparePartSchema,
  insertInventorySchema,
  loginSchema,
} from "@shared/schema";
import * as crypto from "crypto";
import { parse as parseDate, isValid as isValidDate, parseISO } from "date-fns";

const JWT_SECRET = process.env.SESSION_SECRET || "your-secret-key";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function generateToken(userId: number, role: string): string {
  const payload = {
    userId,
    role,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64");
  const signature = crypto
    .createHmac("sha256", JWT_SECRET)
    .update(data)
    .digest("hex");
  return `${data}.${signature}`;
}

function verifyToken(token: string): { userId: number; role?: string } | null {
  try {
    const [data, signature] = token.split(".");
    const expectedSig = crypto
      .createHmac("sha256", JWT_SECRET)
      .update(data)
      .digest("hex");
    if (signature !== expectedSig) return null;

    const payload = JSON.parse(Buffer.from(data, "base64").toString());
    if (payload.exp < Date.now()) return null;

    return { userId: payload.userId, role: payload.role };
  } catch {
    return null;
  }
}

function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.substring(7);
  const decoded = verifyToken(token);
  if (!decoded) {
    return res.status(401).json({ message: "Invalid token" });
  }

  (req as any).userId = decoded.userId;
  (req as any).userRole = decoded.role;
  next();
}

function requireRole(allowed: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const role = (req as any).userRole;
    if (!role) {
      return res.status(403).json({ message: "Forbidden" });
    }
    if (!allowed.includes(role)) {
      return res.status(403).json({ message: "Forbidden" });
    }
    next();
  };
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.post("/api/auth/login", async (req, res) => {
    try {
      console.log("LOGIN_ATTEMPT", req.body);
      let body: any = req.body;
      if (!body) {
        try {
          const raw = (req as any).rawBody;
          if (raw) {
            const text = Buffer.isBuffer(raw) ? raw.toString("utf-8") : String(raw);
            body = JSON.parse(text);
          }
        } catch {}
      }
      console.log("LOGIN_BODY", body);
      const src = typeof body === "string" ? JSON.parse(body) : body || {};
      const username = src?.username;
      const password = src?.password;
      if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password.trim()) {
        return res.status(400).json({ message: "Username and password required" });
      }
      const user = await storage.getUserByUsername(username);

      if (!user || user.passwordHash !== hashPassword(password)) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const token = generateToken(user.userId, user.role.name);
      res.json({ user, token });
    } catch (error: any) {
      console.error("LOGIN_ERROR", error);
      res.status(500).json({ message: error?.message || "Internal Server Error" });
    }
  });

  app.get("/api/roles", authMiddleware, async (req, res) => {
    try {
      const rolesList = await storage.getRoles();
      res.json(rolesList);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/users", authMiddleware, async (req, res) => {
    try {
      const usersList = await storage.getUsers();
      res.json(usersList);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/users", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const data = insertUserSchema.parse({
        ...req.body,
        passwordHash: hashPassword(req.body.password),
      });
      const user = await storage.createUser(data);
      res.status(201).json(user);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/users/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updateData: any = { ...req.body };
      if (req.body.password) {
        updateData.passwordHash = hashPassword(req.body.password);
        delete updateData.password;
      }
      const user = await storage.updateUser(id, updateData);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/users/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteUser(id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/locations", authMiddleware, async (req, res) => {
    try {
      const locationsList = await storage.getLocations();
      res.json(locationsList);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/equipment", authMiddleware, async (req, res) => {
    try {
      const equipmentList = await storage.getEquipment();
      res.json(equipmentList);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });
  // Operator assigned equipment
  app.get("/api/operators/:id/equipment", authMiddleware, requireRole(["Admin", "Manager", "Operator"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      // Operators can only view their own assignments
      const role = (req as any).userRole as string | undefined;
      const userId = (req as any).userId as number | undefined;
      if (role === "Operator" && userId !== id) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const assigned = await storage.getEquipmentAssignedToOperator(id);
      res.json(assigned);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // All operator assignments (admin/manager overview)
  app.get("/api/operator-assignments", authMiddleware, requireRole(["Admin", "Manager"]), async (_req, res) => {
    try {
      const rows = await storage.getAllOperatorAssignments();
      res.json(rows);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Bulk create assignments
  app.post("/api/operator-assignments/bulk", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const { assignments } = req.body as { assignments: { equipmentId: number; operatorUserId: number }[] };
      if (!Array.isArray(assignments)) {
        return res.status(400).json({ message: "assignments must be an array" });
      }
      // Validate operator roles
      for (const a of assignments) {
        if (typeof a.equipmentId !== "number" || typeof a.operatorUserId !== "number") {
          return res.status(400).json({ message: "Invalid assignment format" });
        }
        const user = await storage.getUser(a.operatorUserId);
        if (!user || user.role?.name !== "Operator") {
          return res.status(400).json({ message: `User ${a.operatorUserId} must be an Operator` });
        }
      }
      await storage.createOperatorAssignmentsBulk(assignments);
      res.status(201).json({ message: "Assignments created" });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Bulk delete assignments
  app.delete("/api/operator-assignments/bulk", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const { assignments } = req.body as { assignments: { equipmentId: number; operatorUserId: number }[] };
      if (!Array.isArray(assignments)) {
        return res.status(400).json({ message: "assignments must be an array" });
      }
      await storage.deleteOperatorAssignmentsBulk(assignments);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/equipment/:id", authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const eq = await storage.getEquipmentById(id);
      if (!eq) {
        return res.status(404).json({ message: "Equipment not found" });
      }
      res.json(eq);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // List operators assigned to this equipment
  app.get("/api/equipment/:id/operators", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const operators = await storage.getOperatorsAssignedToEquipment(id);
      res.json(operators);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Assign operator to equipment
  app.post("/api/equipment/:id/operators", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const equipmentId = parseInt(req.params.id);
      const { operatorUserId } = req.body;
      if (typeof operatorUserId !== "number") {
        return res.status(400).json({ message: "operatorUserId must be a number" });
      }
      const user = await storage.getUser(operatorUserId);
      if (!user || user.role?.name !== "Operator") {
        return res.status(400).json({ message: "User must be an Operator" });
      }
      await storage.createOperatorAssignment(equipmentId, operatorUserId);
      res.status(201).json({ message: "Operator assigned" });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Remove operator assignment
  app.delete("/api/equipment/:id/operators/:operatorUserId", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const equipmentId = parseInt(req.params.id);
      const operatorUserId = parseInt(req.params.operatorUserId);
      await storage.deleteOperatorAssignment(equipmentId, operatorUserId);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/equipment", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const data = insertEquipmentSchema.parse(req.body);
      const eq = await storage.createEquipment(data);
      res.status(201).json(eq);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/equipment/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const eq = await storage.updateEquipment(id, req.body);
      if (!eq) {
        return res.status(404).json({ message: "Equipment not found" });
      }
      res.json(eq);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/equipment/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteEquipment(id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/workorders", authMiddleware, async (req, res) => {
    try {
      const equipmentId = req.query.equipmentId
        ? parseInt(req.query.equipmentId as string)
        : undefined;

      if (req.query.recent === "true" || req.query["1"] === "recent") {
        const workOrdersList = await storage.getRecentWorkOrders(5);
        return res.json(workOrdersList);
      }

      const workOrdersList = await storage.getWorkOrders(equipmentId);
      res.json(workOrdersList);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/workorders/:id", authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const wo = await storage.getWorkOrderById(id);
      if (!wo) {
        return res.status(404).json({ message: "Work order not found" });
      }
      res.json(wo);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/workorders/:id/parts", authMiddleware, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const parts = await storage.getWorkOrderParts(id);
      res.json(parts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/workorders", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const body: any = { ...req.body };
      // Always use the authenticated user as creator
      body.createdBy = (req as any).userId;

      // Normalize numeric fields possibly sent as strings
      if (typeof body.equipmentId === "string") body.equipmentId = parseInt(body.equipmentId);
      if (typeof body.assignedTo === "string" && body.assignedTo.trim() !== "") {
        body.assignedTo = parseInt(body.assignedTo);
      } else if (body.assignedTo === "" || body.assignedTo === undefined) {
        body.assignedTo = null;
      }

      // Normalize dueDate: accept ISO (yyyy-MM-dd) or dd-MM-yyyy strings
      if (typeof body.dueDate === "string") {
        const s = body.dueDate.trim();
        if (!s) {
          body.dueDate = null;
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
          const d = parseISO(s);
          body.dueDate = isValidDate(d) ? d : null;
        } else if (/^\d{2}-\d{2}-\d{4}$/.test(s)) {
          const d = parseDate(s, "dd-MM-yyyy", new Date());
          body.dueDate = isValidDate(d) ? d : null;
        } else {
          const d = new Date(s);
          body.dueDate = isValidDate(d) ? d : null;
        }
      }

      // Validate assignee is a Technician if provided
      if (body.assignedTo != null) {
        const assignee = await storage.getUser(body.assignedTo);
        if (!assignee) {
          return res.status(400).json({ message: "Invalid assignee" });
        }
        if (assignee.role?.name !== "Technician") {
          return res.status(400).json({ message: "Assignee must be a Technician" });
        }
      }

      const data = insertWorkOrderSchema.parse(body);
      const wo = await storage.createWorkOrder(data);
      res.status(201).json(wo);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/workorders/:id", authMiddleware, requireRole(["Admin", "Manager", "Technician"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      // If technician, only allow updating work orders assigned to them
      const role = (req as any).userRole as string | undefined;
      const userId = (req as any).userId as number | undefined;
      if (role === "Technician") {
        const existing = await storage.getWorkOrderById(id);
        if (!existing) {
          return res.status(404).json({ message: "Work order not found" });
        }
        if (existing.assignee?.userId !== userId) {
          return res.status(403).json({ message: "Forbidden: Not assigned to this work order" });
        }
      }
      // Normalize inputs
      const updateBody: any = { ...req.body };
      if (typeof updateBody.assignedTo === "string") {
        updateBody.assignedTo = updateBody.assignedTo.trim() === "" ? null : parseInt(updateBody.assignedTo);
      }
      if (typeof updateBody.assignedTo === "number" && Number.isNaN(updateBody.assignedTo)) {
        updateBody.assignedTo = null;
      }
      if (updateBody.assignedTo != null) {
        // Only allow assigning to a Technician
        const assignee = await storage.getUser(updateBody.assignedTo);
        if (!assignee) {
          return res.status(400).json({ message: "Invalid assignee" });
        }
        if (assignee.role?.name !== "Technician") {
          return res.status(400).json({ message: "Assignee must be a Technician" });
        }
      }
      const wo = await storage.updateWorkOrder(id, updateBody);
      if (!wo) {
        return res.status(404).json({ message: "Work order not found" });
      }
      res.json(wo);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/workorders/:id/close", authMiddleware, requireRole(["Admin", "Manager", "Technician"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      // If technician, only allow closing if assigned to this work order
      const role = (req as any).userRole as string | undefined;
      const userId = (req as any).userId as number | undefined;
      if (role === "Technician") {
        const existing = await storage.getWorkOrderById(id);
        if (!existing) {
          return res.status(404).json({ message: "Work order not found" });
        }
        if (existing.assignee?.userId !== userId) {
          return res.status(403).json({ message: "Forbidden: Not assigned to this work order" });
        }
      }
      const wo = await storage.closeWorkOrder(id);
      if (!wo) {
        return res.status(404).json({ message: "Work order not found" });
      }
      res.json(wo);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/maintenance", authMiddleware, async (req, res) => {
    try {
      const equipmentId = req.query.equipmentId
        ? parseInt(req.query.equipmentId as string)
        : undefined;
      const woId = req.query.woId
        ? parseInt(req.query.woId as string)
        : undefined;

      const records = await storage.getMaintenanceRecords(equipmentId, woId);
      res.json(records);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/maintenance", authMiddleware, requireRole(["Admin", "Manager", "Technician"]), async (req, res) => {
    try {
      const data = insertMaintenanceRecordSchema.parse(req.body);
      const record = await storage.createMaintenanceRecord(data);
      res.status(201).json(record);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/spare-parts", authMiddleware, async (req, res) => {
    try {
      const parts = await storage.getSpareParts();
      res.json(parts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/spare-parts", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const data = insertSparePartSchema.parse(req.body);
      const part = await storage.createSparePart(data);
      res.status(201).json(part);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/spare-parts/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const part = await storage.updateSparePart(id, req.body);
      if (!part) {
        return res.status(404).json({ message: "Spare part not found" });
      }
      res.json(part);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/spare-parts/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteSparePart(id);
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/inventory", authMiddleware, async (req, res) => {
    try {
      const inv = await storage.getInventory();
      res.json(inv);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/inventory/low-stock", authMiddleware, async (req, res) => {
    try {
      const inv = await storage.getLowStockInventory();
      res.json(inv);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/inventory", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const data = insertInventorySchema.parse(req.body);
      const inv = await storage.createInventory(data);
      res.status(201).json(inv);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/inventory/:id", authMiddleware, requireRole(["Admin", "Manager"]), async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const inv = await storage.updateInventory(id, req.body);
      if (!inv) {
        return res.status(404).json({ message: "Inventory not found" });
      }
      res.json(inv);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.post("/api/inventory/consume", authMiddleware, requireRole(["Admin", "Manager", "Technician"]), async (req, res) => {
    try {
      const { woId, partId, qtyUsed } = req.body;

      const part = await storage.getSparePartById(partId);
      if (!part) {
        return res.status(404).json({ message: "Spare part not found" });
      }

      const consumed = await storage.consumeInventory(partId, qtyUsed);
      if (!consumed) {
        return res.status(400).json({ message: "Insufficient inventory" });
      }

      const wop = await storage.createWorkOrderPart({
        woId,
        partId,
        qtyUsed,
        unitCostAtUse: part.unitCost,
      });

      res.status(201).json(wop);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/dashboard/stats", authMiddleware, async (req, res) => {
    try {
      const stats = await storage.getDashboardStats();
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  return httpServer;
}
