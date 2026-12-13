// ============================================================
// USAHA.IN — Zustand Store (In-Memory State)
// ============================================================

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Tenant, User, Product, StockMovement, Order, Purchase,
  Supplier, Customer, ActivityLog, Toast,
  Channel, ShipmentStatus, ModuleKey, Level, TemplateKey,
  BusinessType, BusinessSettings,
  Expense, ExpenseCategory,
  SalePayment, ProductType,
  RawMaterial, RecipeItem, FixedCostItem, CopilotMessage, CopilotSession,
} from "@/types";
import {
  INITIAL_TENANTS, INITIAL_USERS, INITIAL_PRODUCTS, INITIAL_STOCK_MOVEMENTS,
  INITIAL_ORDERS, INITIAL_PURCHASES, INITIAL_SUPPLIERS,
  INITIAL_CUSTOMERS, INITIAL_ACTIVITY_LOGS, createInitialTenantData,
  INITIAL_EXPENSE_CATEGORIES, INITIAL_EXPENSES,
} from "@/lib/mock-data";
import { FULL_ACCESS, NO_ACCESS } from "@/lib/permissions";
import { formatRp, calcCashPosition } from "@/lib/finance";
import { convertUnit } from "@/lib/units";


// ============================================================
// STATE SHAPE
// ============================================================

interface AppStore {
  // Multi-Tenant
  tenants: Tenant[];
  activeTenantId: string;

  // Data
  users: User[];
  currentUserId: string;
  products: Product[];
  rawMaterials: RawMaterial[];
  stockMovements: StockMovement[];
  orders: Order[];
  purchases: Purchase[];
  suppliers: Supplier[];
  customers: Customer[];
  activityLogs: ActivityLog[];
  toasts: Toast[];

  // Pengeluaran
  expenses: Expense[];
  expenseCategories: ExpenseCategory[]; // active tenant view (bawaan + kustom tenant aktif)
  customExpenseCategories: ExpenseCategory[]; // semua kategori kustom tersimpan per tenantId
  disabledCategoryIdsByTenant: Record<string, string[]>; // tenantId -> daftar categoryId nonaktif
  budgets: Record<string, number>; // active tenant view: categoryId -> batas nominal
  budgetsByTenant: Record<string, Record<string, number>>; // tenantId -> categoryId -> batas nominal

  // Rekomendasi Tindakan Analitik
  analitikActions: Record<string, "done" | "dismissed">; // active tenant view
  analitikActionsByTenant: Record<string, Record<string, "done" | "dismissed">>; // tenantId -> id -> status
  setAnalitikAction: (id: string, status: "done" | "dismissed" | null) => void;

  // AI Business Copilot (Riwayat Sesi Chat & Memori per Toko)
  copilotChatsByTenant: Record<string, CopilotMessage[]>;
  copilotSessionsByTenant: Record<string, CopilotSession[]>;
  copilotMemoryByTenant: Record<string, string>;
  appendCopilotMessage: (message: CopilotMessage) => void;
  appendMessageToSession: (sessionId: string, message: CopilotMessage) => void;
  deleteCopilotSession: (sessionId: string) => void;
  clearCopilotChat: () => void;
  setCopilotMemory: (memory: string) => void;

  // Auth & Registration
  isAuthenticated: boolean;
  login: (email: string, password: string) => { success: boolean; message?: string };
  setAuthenticatedUser: (userData: {
    id: string;
    email: string;
    name: string;
    username: string;
    isOwner?: boolean;
    tenantId?: string;
    template?: string;
    permissions?: Record<ModuleKey, Level>;
  }) => void;
  logout: () => void;
  registerTenant: (
    tenantData: Omit<Tenant, "id" | "createdAt">,
    ownerData: {
      name: string;
      username: string;
      contactEmail: string;
      phone: string;
      password: string;
    }
  ) => { success: boolean; message?: string; user?: User; tenant?: Tenant };
  checkSlugAvailability: (slug: string) => { available: boolean; reason?: string };

  // --- GETTERS ---
  getCurrentUser: () => User | null;
  getActiveTenant: () => Tenant | null;
  getTenantUsers: () => User[];

  // --- USER ACTIONS ---
  setCurrentUser: (userId: string) => void;
  addUser: (user: Partial<User> & { name: string; password: string }) => { success: boolean; message?: string };
  updateUserPermissions: (
    userId: string,
    permissions: Record<ModuleKey, Level>,
    template: string
  ) => void;
  toggleUserActive: (userId: string) => void;
  deleteUser: (userId: string) => void;
  updateUserProfile: (userId: string, updates: { name?: string; username?: string; loginEmail?: string }) => void;
  updateUserPassword: (userId: string, password: string) => boolean;




  // --- PURCHASE ---
  addPurchase: (purchase: Omit<Purchase, "id">) => void;

  // --- PENGELUARAN ---
  addExpense: (expense: Omit<Expense, "id">) => void;
  markExpensePaid: (expenseId: string) => void;
  setBudget: (categoryId: string, amount: number) => void;
  getExpenseSumByCategory: (categoryId: string, monthYear?: string) => number;
  addExpenseCategory: (cat: Omit<ExpenseCategory, "id">) => void;
  toggleExpenseCategoryActive: (categoryId: string) => void;
  updateTenantSettings: (
    name: string,
    businessType: BusinessType,
    settings?: Partial<BusinessSettings>
  ) => void;
  addFixedCost: (name: string, amount: number) => void;
  deleteFixedCost: (id: string) => void;

  // --- ORDER (Manual input & void) ---
  addOrder: (order: Omit<Order, "id">) => void;
  voidOrder: (orderId: string) => void;

  // --- PRODUCT & STOCK ---
  addProduct: (product: Omit<Product, "id">) => void;
  updateProduct: (productId: string, updates: Partial<Product>) => void;
  deleteProduct: (productId: string) => void;
  adjustStock: (productId: string, delta: number, note: string) => void;
  addRawMaterial: (material: Omit<RawMaterial, "id">) => void;
  updateRawMaterial: (materialId: string, updates: Partial<RawMaterial>) => void;
  deleteRawMaterial: (materialId: string) => void;

  // --- SHIPMENT ---
  moveShipmentStatus: (
    orderId: string,
    newStatus: ShipmentStatus,
    userId: string
  ) => void;

  // --- PAYMENT ---
  markPaymentPaid: (orderId: string, userId: string) => void;
  recordPayment: (orderId: string, amount: number, note?: string) => void;

  // --- TOAST ---
  addToast: (message: string, type: Toast["type"]) => void;
  removeToast: (id: string) => void;

  // --- RESET ---
  resetToInitial: () => void;
}

// ============================================================
// HELPERS
// ============================================================

function genId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function normalizeLegacyStockCategoryId(categoryId: string): string {
  if (categoryId === "cat-belanja-dagang" || categoryId === "cat-belanja-bahan") {
    return "cat-belanja-stok";
  }
  return categoryId;
}

function normalizeBudgetsByTenant(
  raw?: Record<string, Record<string, number>>
): Record<string, Record<string, number>> {
  const result: Record<string, Record<string, number>> = {};
  if (!raw) return result;
  for (const [tenantId, catMap] of Object.entries(raw)) {
    const nextMap: Record<string, number> = {};
    for (const [catId, amount] of Object.entries(catMap ?? {})) {
      const normalizedId = normalizeLegacyStockCategoryId(catId);
      if (normalizedId === "cat-belanja-stok" && normalizedId !== catId) {
        nextMap[normalizedId] = Math.max(nextMap[normalizedId] ?? 0, amount ?? 0);
      } else {
        nextMap[normalizedId] = amount;
      }
    }
    result[tenantId] = nextMap;
  }
  return result;
}

function normalizeDisabledCategoriesByTenant(
  raw?: Record<string, string[]>
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  if (!raw) return result;
  for (const [tenantId, ids] of Object.entries(raw)) {
    const list = ids ?? [];
    const hadBothLegacy =
      list.includes("cat-belanja-dagang") && list.includes("cat-belanja-bahan");
    const cleaned = list.filter(
      (id) => id !== "cat-belanja-dagang" && id !== "cat-belanja-bahan"
    );
    if (hadBothLegacy && !cleaned.includes("cat-belanja-stok")) {
      cleaned.push("cat-belanja-stok");
    }
    result[tenantId] = cleaned;
  }
  return result;
}

function buildTenantExpenseCategories(
  customCategories: ExpenseCategory[],
  disabledByTenant: Record<string, string[]>,
  tenantId: string
): ExpenseCategory[] {
  const disabledSet = new Set(tenantId ? (disabledByTenant[tenantId] ?? []) : []);
  const tenantCustom = tenantId
    ? customCategories.filter((c) => c.tenantId === tenantId)
    : [];
  return [...INITIAL_EXPENSE_CATEGORIES, ...tenantCustom].map((c) => ({
    ...c,
    active: !disabledSet.has(c.id),
  }));
}

function buildTenantScopedViews(
  s: {
    customExpenseCategories?: ExpenseCategory[];
    disabledCategoryIdsByTenant?: Record<string, string[]>;
    budgetsByTenant?: Record<string, Record<string, number>>;
    analitikActionsByTenant?: Record<string, Record<string, "done" | "dismissed">>;
  },
  tenantId: string
) {
  const customCats = s.customExpenseCategories ?? [];
  const disabledMap = s.disabledCategoryIdsByTenant ?? {};
  const budgetsMap = s.budgetsByTenant ?? {};
  const analitikMap = s.analitikActionsByTenant ?? {};
  return {
    expenseCategories: buildTenantExpenseCategories(customCats, disabledMap, tenantId),
    budgets: tenantId ? { ...(budgetsMap[tenantId] ?? {}) } : {},
    analitikActions: tenantId ? { ...(analitikMap[tenantId] ?? {}) } : {},
  };
}



// ============================================================
// INITIAL STATE
// ============================================================

const INITIAL_STATE = {
  tenants: INITIAL_TENANTS,
  activeTenantId: "",
  users: INITIAL_USERS,
  currentUserId: "",
  isAuthenticated: false,
  products: INITIAL_PRODUCTS,
  rawMaterials: [] as RawMaterial[],
  stockMovements: INITIAL_STOCK_MOVEMENTS,
  orders: INITIAL_ORDERS,
  purchases: INITIAL_PURCHASES,
  suppliers: INITIAL_SUPPLIERS,
  customers: INITIAL_CUSTOMERS,
  activityLogs: INITIAL_ACTIVITY_LOGS,
  toasts: [] as Toast[],
  expenses: INITIAL_EXPENSES,
  expenseCategories: INITIAL_EXPENSE_CATEGORIES,
  customExpenseCategories: [] as ExpenseCategory[],
  disabledCategoryIdsByTenant: {} as Record<string, string[]>,
  budgets: {} as Record<string, number>,
  budgetsByTenant: {} as Record<string, Record<string, number>>,
  analitikActions: {} as Record<string, "done" | "dismissed">,
  analitikActionsByTenant: {} as Record<string, Record<string, "done" | "dismissed">>,
  copilotChatsByTenant: {} as Record<string, CopilotMessage[]>,
  copilotSessionsByTenant: {} as Record<string, CopilotSession[]>,
  copilotMemoryByTenant: {} as Record<string, string>,
};

// ============================================================
// STORE
// ============================================================

export const useStore = create<AppStore>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      // ----- SLUG CHECK -----
      checkSlugAvailability: (rawSlug: string) => {
        const clean = rawSlug.trim().toLowerCase();
        if (!clean) {
          return { available: false, reason: "Kode UMKM wajib diisi." };
        }
        if (clean.length < 3 || clean.length > 30) {
          return {
            available: false,
            reason: "Kode UMKM harus terdiri dari 3 hingga 30 karakter.",
          };
        }
        if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(clean)) {
          return {
            available: false,
            reason: "Hanya gunakan huruf kecil, angka, dan tanda hubung (-). Tidak boleh diawali atau diakhiri tanda hubung.",
          };
        }
        const reserved = [
          "admin", "www", "api", "app", "mail",
          "login", "daftar", "support", "usaha",
        ];
        if (reserved.includes(clean)) {
          return {
            available: false,
            reason: `'${clean}' adalah kata terlarang sistem yang tidak dapat digunakan.`,
          };
        }
        const { tenants } = get();
        if (tenants.some((t) => t.slug.toLowerCase() === clean)) {
          return {
            available: false,
            reason: `Kode UMKM '${clean}' sudah digunakan oleh unit usaha lain.`,
          };
        }
        return { available: true };
      },

      // ----- REGISTER TENANT & OWNER -----
      registerTenant: (tenantData, ownerData) => {
        const slug = tenantData.slug.trim().toLowerCase();
        const check = get().checkSlugAvailability(slug);
        if (!check.available) {
          return { success: false, message: check.reason };
        }

        const cleanUsername = ownerData.username.trim().toLowerCase();
        if (!/^[a-z0-9._]{3,30}$/.test(cleanUsername)) {
          return {
            success: false,
            message: "Nama pengguna pemilik harus 3-30 karakter (huruf kecil, angka, titik, garis bawah).",
          };
        }

        const tenantId = `tenant-${slug}-${Date.now()}`;

        // Generate businessSettings berdasarkan businessType yang dipilih
        const bType: BusinessType = tenantData.businessSettings?.businessType ?? "dagang";
        const autoSettings: BusinessSettings = {
          businessType: bType,
          useStock: true,
          useProduction: bType === "produksi",
          useShipping: true,
          useCredit: true,
          defaultShopeeFeePct: 7.5,
          defaultTokopediaFeePct: 3.5,
        };

        const newTenant: Tenant = {
          ...tenantData,
          id: tenantId,
          slug,
          businessSettings: autoSettings,
          createdAt: new Date().toISOString(),
        };

        const ownerId = `owner-${Date.now()}`;
        const loginEmail = `${cleanUsername}@${slug}.usaha.in`;
        const newOwner: User = {
          id: ownerId,
          tenantId: newTenant.id,
          username: cleanUsername,
          loginEmail,
          contactEmail: ownerData.contactEmail.trim().toLowerCase(),
          phone: ownerData.phone,
          password: ownerData.password,
          name: ownerData.name,
          isOwner: true,
          active: true,
          template: "Kustom",
          permissions: FULL_ACCESS,
        };

        // Generate initial data for this tenant
        const seeded = createInitialTenantData(newTenant, newOwner);

        set((s) => ({
          tenants: [...s.tenants, newTenant],
          users: [...s.users, newOwner],
          products: [...s.products, ...seeded.products],
          suppliers: [...s.suppliers, ...seeded.suppliers],
          customers: [...s.customers, ...seeded.customers],
          orders: [...s.orders, ...seeded.orders],
          purchases: [...s.purchases, ...seeded.purchases],
          stockMovements: [...s.stockMovements, ...seeded.stockMovements],
          activityLogs: [...seeded.activityLogs, ...s.activityLogs],
          activeTenantId: newTenant.id,
          currentUserId: newOwner.id,
          isAuthenticated: true,
          ...buildTenantScopedViews(s, newTenant.id),
        }));

        get().addToast(`Selamat datang di Usaha.in, ${newOwner.name}! UMKM ${newTenant.name} berhasil didaftarkan.`, "success");
        return { success: true, user: newOwner, tenant: newTenant };
      },

      // ----- AUTH ACTIONS -----
      login: (rawEmail, password) => {
        const trimmed = rawEmail.trim().toLowerCase();
        
        // Pola: nama@kodeumkm.usaha.in ATAU nama@kodeumkm
        const regex = /^([a-z0-9._]+)@([a-z0-9-]+)(\.usaha\.in)?$/i;
        const match = trimmed.match(regex);

        if (!match) {
          return {
            success: false,
            message: "Format email login salah. Gunakan format: nama@kodeumkm.usaha.in",
          };
        }

        const inputUsername = match[1].toLowerCase();
        const inputSlug = match[2].toLowerCase();

        const { tenants, users } = get();
        const targetTenant = tenants.find(
          (t) => t.slug.toLowerCase() === inputSlug
        );

        if (!targetTenant) {
          return {
            success: false,
            message: `UMKM dengan kode '${inputSlug}' tidak ditemukan. Pastikan kode UMKM sudah terdaftar.`,
          };
        }

        const expectedLoginEmail = `${inputUsername}@${inputSlug}.usaha.in`;
        const user = users.find(
          (u) =>
            u.tenantId === targetTenant.id &&
            (u.loginEmail?.toLowerCase() === expectedLoginEmail ||
             u.username?.toLowerCase() === inputUsername ||
             (u as any).email?.toLowerCase() === expectedLoginEmail)
        );

        if (!user || user.password !== password) {
          return {
            success: false,
            message: "Nama pengguna atau kata sandi salah.",
          };
        }

        if (!user.active) {
          return {
            success: false,
            message: "Akun ini dinonaktifkan oleh Pemilik Usaha. Hubungi pemilik untuk mengaktifkan kembali.",
          };
        }

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: targetTenant.id,
          userId: user.id,
          userName: user.name,
          action: "berhasil masuk ke sistem (login)",
          module: "manajemen_tim",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          isAuthenticated: true,
          activeTenantId: targetTenant.id,
          currentUserId: user.id,
          activityLogs: [log, ...s.activityLogs],
          ...buildTenantScopedViews(s, targetTenant.id),
        }));

        get().addToast(`Selamat datang kembali, ${user.name}!`, "success");
        return { success: true };
      },

      setAuthenticatedUser: (userData) => {
        const { users, tenants } = get();
        const tenantId = userData.tenantId || `tenant-${userData.id}`;
        let targetTenant = tenants.find((t) => t.id === tenantId);
        let updatedTenants = [...tenants];

        if (!targetTenant) {
          targetTenant = {
            id: tenantId,
            name: (userData as any).businessName || `Usaha ${userData.name || "Saya"}`,
            slug: userData.username || `umkm-${userData.id.slice(0, 8)}`,
            businessType: "Kuliner & F&B",
            businessSettings: {
              businessType: "dagang",
              useStock: true,
              useProduction: false,
              useShipping: true,
              useCredit: true,
              defaultShopeeFeePct: 7.5,
              defaultTokopediaFeePct: 3.5,
            },
            city: "",
            province: "",
            phone: "",
            channels: ["marketplace", "chat", "offline"],
            createdAt: new Date().toISOString(),
          };
          updatedTenants.push(targetTenant);
        }

        const existingIndex = users.findIndex(
          (u) =>
            u.id === userData.id ||
            u.loginEmail?.toLowerCase() === userData.email.toLowerCase() ||
            (userData.username && u.username?.toLowerCase() === userData.username.toLowerCase())
        );

        let activeUser: User;

        if (existingIndex >= 0) {
          activeUser = {
            ...users[existingIndex],
            id: userData.id,
            tenantId,
            name: userData.name || users[existingIndex].name,
            username: userData.username || users[existingIndex].username,
            loginEmail: userData.email,
            isOwner: userData.isOwner ?? users[existingIndex].isOwner,
            template: userData.template || users[existingIndex].template,
            permissions:
              userData.permissions ||
              users[existingIndex].permissions ||
              (userData.isOwner ? FULL_ACCESS : users[existingIndex].permissions),
          };
          const updatedUsers = [...users];
          updatedUsers[existingIndex] = activeUser;
          set((s) => ({
            tenants: updatedTenants,
            users: updatedUsers,
            currentUserId: activeUser.id,
            activeTenantId: tenantId,
            isAuthenticated: true,
            ...buildTenantScopedViews(s, tenantId),
          }));
        } else {
          activeUser = {
            id: userData.id,
            tenantId,
            username: userData.username || userData.email.split("@")[0],
            name: userData.name || userData.email.split("@")[0],
            loginEmail: userData.email,
            contactEmail: userData.email,
            phone: "",
            password: "",
            isOwner: userData.isOwner ?? true,
            active: true,
            template: userData.template || (userData.isOwner ? "Owner" : "Karyawan"),
            permissions: userData.permissions || (userData.isOwner ? FULL_ACCESS : NO_ACCESS),
          };
          set((s) => ({
            tenants: updatedTenants,
            users: [activeUser, ...users],
            currentUserId: activeUser.id,
            activeTenantId: tenantId,
            isAuthenticated: true,
            ...buildTenantScopedViews(s, tenantId),
          }));
        }

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: activeUser.tenantId,
          userId: activeUser.id,
          userName: activeUser.name,
          action: "berhasil masuk ke sistem (login via Supabase Auth)",
          module: "manajemen_tim",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          activityLogs: [log, ...s.activityLogs],
        }));

        get().addToast(`Selamat datang kembali, ${activeUser.name}!`, "success");
      },

      logout: () => {
        const currentUser = get().getCurrentUser();
        if (currentUser) {
          const log: ActivityLog = {
            id: genId("LOG"),
            tenantId: currentUser.tenantId,
            userId: currentUser.id,
            userName: currentUser.name,
            action: "keluar dari sistem (logout)",
            module: "manajemen_tim",
            timestamp: new Date().toISOString(),
          };
          set((s) => ({
            activityLogs: [log, ...s.activityLogs],
          }));
        }
        set((s) => ({
          isAuthenticated: false,
          activeTenantId: "",
          currentUserId: "",
          ...buildTenantScopedViews(s, ""),
        }));
        get().addToast("Anda telah keluar dari akun.", "info");
      },

      // ----- GETTERS -----
      getCurrentUser: () => {
        const { users, currentUserId } = get();
        return users.find((u) => u.id === currentUserId) ?? null;
      },

      getActiveTenant: () => {
        const { tenants, activeTenantId } = get();
        if (!activeTenantId) return null;
        return tenants.find((t) => t.id === activeTenantId) ?? null;
      },

      getTenantUsers: () => {
        const { users, activeTenantId } = get();
        if (!activeTenantId) return [];
        return users.filter((u) => u.tenantId === activeTenantId);
      },

      // ----- USER ACTIONS -----
      setCurrentUser: (userId) => {
        const target = get().users.find((u) => u.id === userId);
        if (target) {
          set((s) => {
            const nextTenantId = target.tenantId || s.activeTenantId;
            return {
              currentUserId: userId,
              activeTenantId: nextTenantId,
              ...buildTenantScopedViews(s, nextTenantId),
            };
          });
        }
      },

      addUser: (userInput) => {
        const { activityLogs, getCurrentUser, getActiveTenant, users, activeTenantId } = get();
        const actor = getCurrentUser();
        const activeTenant = getActiveTenant();
        const tenantId = activeTenantId || activeTenant?.id || "";
        const slug = activeTenant?.slug || "usaha";

        const cleanUsername = (userInput.username || userInput.name.toLowerCase().replace(/\s+/g, "")).trim().toLowerCase();

        // Cek keunikan username dalam tenant
        const isDuplicate = users.some(
          (u) => u.tenantId === tenantId && (u.username?.toLowerCase() === cleanUsername || u.loginEmail?.toLowerCase() === `${cleanUsername}@${slug}.usaha.in`)
        );

        if (isDuplicate) {
          return {
            success: false,
            message: `Nama pengguna '${cleanUsername}' sudah digunakan karyawan lain di UMKM ini.`,
          };
        }

        const newUser: User = {
          id: (userInput as any).id || `emp-${Date.now()}`,
          tenantId,
          username: cleanUsername,
          loginEmail: (userInput as any).loginEmail || `${cleanUsername}@${slug}.usaha.in`,
          contactEmail: (userInput as any).contactEmail || `${cleanUsername}@${slug}.usaha.in`,
          phone: (userInput as any).phone || "",
          name: userInput.name,
          password: userInput.password,
          isOwner: false,
          active: true,
          template: userInput.template || "Staf Penjualan",
          permissions: userInput.permissions || ({} as any),
        };

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik",
          action: `menambahkan akun karyawan baru: ${newUser.name} (${newUser.loginEmail})`,
          module: "manajemen_tim",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          users: [...s.users, newUser],
          activityLogs: [log, ...activityLogs],
        }));

        get().addToast(`Karyawan ${newUser.name} berhasil ditambahkan!`, "success");
        return { success: true };
      },

      updateUserPermissions: (userId, permissions, template) => {
        const { getCurrentUser, activityLogs } = get();
        const actor = getCurrentUser();
        const target = get().users.find((u) => u.id === userId);
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: target?.tenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik",
          action: `mengubah penugasan ${target?.name ?? userId} ke template ${template}`,
          module: "manajemen_tim",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          users: s.users.map((u) =>
            u.id === userId ? { ...u, permissions, template } : u
          ),
          activityLogs: [log, ...activityLogs],
        }));
      },

      toggleUserActive: (userId) => {
        const { getCurrentUser, activityLogs } = get();
        const actor = getCurrentUser();
        const target = get().users.find((u) => u.id === userId);
        const newActive = !target?.active;
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: target?.tenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik",
          action: `${newActive ? "mengaktifkan" : "menonaktifkan"} akun ${target?.name ?? userId}`,
          module: "manajemen_tim",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          users: s.users.map((u) =>
            u.id === userId ? { ...u, active: newActive } : u
          ),
          activityLogs: [log, ...activityLogs],
        }));
      },

      deleteUser: (userId) => {
        const { getCurrentUser, activityLogs } = get();
        const actor = getCurrentUser();
        const target = get().users.find((u) => u.id === userId);
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: target?.tenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik",
          action: `menghapus akun karyawan ${target?.name ?? userId}`,
          module: "manajemen_tim",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          users: s.users.filter((u) => u.id !== userId),
          activityLogs: [log, ...activityLogs],
        }));
      },

      updateUserProfile: (userId, updates) => {
        set((s) => ({
          users: s.users.map((u) => {
            if (u.id !== userId) return u;
            const updated = { ...u, ...updates };
            // Jika username berubah dan belum ada loginEmail eksplisit, sesuaikan email otomatis
            if (updates.username && u.loginEmail && u.loginEmail.includes("@") && !updates.loginEmail) {
              const domain = u.loginEmail.split("@")[1];
              updated.loginEmail = `${updates.username}@${domain}`;
            }
            return updated;
          }),
        }));
      },

      updateUserPassword: (userId, password) => {
        if (!get().users.some((user) => user.id === userId)) {
          return false;
        }

        set((s) => ({
          users: s.users.map((user) =>
            user.id === userId ? { ...user, password } : user
          ),
        }));
        return true;
      },

      // ----- PURCHASE -----
      addPurchase: (purchaseData) => {
        const { getCurrentUser, activityLogs } = get();
        const actor = getCurrentUser();
        const newPurchase: Purchase = {
          ...purchaseData,
          id: genId("PUR"),
        };
        const movement: StockMovement = {
          id: genId("SM-PUR"),
          productId: purchaseData.productId,
          type: "purchase",
          qty: purchaseData.qty,
          date: purchaseData.date,
          refId: newPurchase.id,
        };
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: get().activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik",
          action: `menambah pembelian ${newPurchase.id} — ${purchaseData.qty} unit produk`,
          module: "pembelian",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          purchases: [newPurchase, ...s.purchases],
          stockMovements: [movement, ...s.stockMovements],
          products: s.products.map((p) =>
            p.id === purchaseData.productId
              ? { ...p, stock: p.stock + purchaseData.qty }
              : p
          ),
          activityLogs: [log, ...s.activityLogs],
        }));
        get().addToast("Pembelian berhasil ditambahkan", "success");
      },

      // ----- PENGELUARAN -----
      addExpense: (expenseData) => {
        const { getCurrentUser, products, expenseCategories, activeTenantId, orders, expenses, getActiveTenant } = get();
        const actor = getCurrentUser();
        const activeTenant = getActiveTenant();

        // Validasi kas usaha jika pengeluaran langsung dibayar (Lunas / Prive)
        if (expenseData.paid) {
          const tenantOrders = orders.filter((o) => o.tenantId === activeTenantId);
          const tenantExpenses = expenses.filter((e) => e.tenantId === activeTenantId);
          const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
          const { kasEst } = calcCashPosition(tenantOrders, tenantExpenses, Date.now(), initialCash);
          if (expenseData.amount > kasEst) {
            get().addToast(
              `Kas usaha tidak mencukupi (tersedia ${formatRp(Math.max(0, kasEst))}). Ubah status ke Belum Lunas atau tambah Kas Awal di Pengaturan.`,
              "error"
            );
            return;
          }
        }

        const newExpense: Expense = {
          ...expenseData,
          id: genId("EXP"),
          tenantId: activeTenantId,
        };

        // Jika ada items stok, update stok produk atau bahan baku (khusus tenant aktif)
        const stockUpdates: Record<string, { stock: number; buyPrice: number }> = {};
        const newMovements: StockMovement[] = [];
        let updatedRawMaterials = [...(get().rawMaterials ?? [])];
        const cat = expenseCategories.find((c) => c.id === expenseData.categoryId);
        const isProduksiCategory = cat?.stockKind === "produksi";
        const isKemasanCategory = cat?.stockKind === "kemasan" || cat?.id === "cat-kemasan" || cat?.name.toLowerCase().includes("kemasan");

        if (expenseData.items && expenseData.items.length > 0) {
          for (const item of expenseData.items) {
            const addedQty = item.packageQty ? item.packageQty * (item.packageUnitSize || 1) : item.qty;
            const itemTotal = item.totalCost ?? (addedQty * item.unitCost);
            const unitPrice = addedQty > 0 ? Math.round(itemTotal / addedQty) : item.unitCost;

            if (item.kind === "kemasan" || isKemasanCategory) {
              const matName = item.productName?.trim() || "Kemasan";
              const existingIdx = updatedRawMaterials.findIndex(
                (m) =>
                  m.tenantId === activeTenantId &&
                  m.name.toLowerCase() === matName.toLowerCase() &&
                  m.category === "kemasan"
              );
              if (existingIdx >= 0) {
                const current = updatedRawMaterials[existingIdx];
                const newStock = current.stock + addedQty;
                const currentTotalCost = current.stock * current.avgCost;
                const newAvgCost = newStock > 0 ? Math.round((currentTotalCost + itemTotal) / newStock) : unitPrice;
                updatedRawMaterials[existingIdx] = {
                  ...current,
                  stock: newStock,
                  avgCost: newAvgCost,
                  category: "kemasan",
                  lastPurchasePrice: unitPrice,
                };
              } else {
                updatedRawMaterials.push({
                  id: genId("MAT"),
                  tenantId: activeTenantId,
                  name: matName,
                  category: "kemasan",
                  unit: item.unit || "pcs",
                  stock: addedQty,
                  minStock: 10,
                  avgCost: unitPrice,
                  lastPurchasePrice: unitPrice,
                });
              }
            } else if (item.kind === "produksi" || (!item.kind && isProduksiCategory)) {
              const matName = item.productName?.trim() || "Bahan Baku";
              const existingIdx = updatedRawMaterials.findIndex(
                (m) =>
                  m.tenantId === activeTenantId &&
                  m.name.toLowerCase() === matName.toLowerCase() &&
                  m.category === "produksi"
              );
              if (existingIdx >= 0) {
                const current = updatedRawMaterials[existingIdx];
                const newStock = current.stock + addedQty;
                const currentTotalCost = current.stock * current.avgCost;
                const newAvgCost = newStock > 0 ? Math.round((currentTotalCost + itemTotal) / newStock) : unitPrice;
                updatedRawMaterials[existingIdx] = {
                  ...current,
                  stock: newStock,
                  avgCost: newAvgCost,
                  category: "produksi",
                  lastPurchasePrice: unitPrice,
                };
              } else {
                updatedRawMaterials.push({
                  id: genId("MAT"),
                  tenantId: activeTenantId,
                  name: matName,
                  category: "produksi",
                  unit: item.unit || "gram",
                  stock: addedQty,
                  minStock: 10,
                  avgCost: unitPrice,
                  lastPurchasePrice: unitPrice,
                });
              }
            } else {
              // Belanja Stok & Bahan (Produk Jadi maupun Bahan Baku)
              const pName = item.productName?.trim() || "Barang / Bahan";

              // 1. Simpan/update ke rawMaterials (cocokkan nama di tenant aktif, non-kemasan)
              const existingIdx = updatedRawMaterials.findIndex(
                (m) =>
                  m.tenantId === activeTenantId &&
                  m.name.toLowerCase() === pName.toLowerCase() &&
                  m.category !== "kemasan"
              );
              if (existingIdx >= 0) {
                const current = updatedRawMaterials[existingIdx];
                const newStock = current.stock + addedQty;
                const currentTotalCost = current.stock * current.avgCost;
                const newAvgCost = newStock > 0 ? Math.round((currentTotalCost + itemTotal) / newStock) : unitPrice;
                updatedRawMaterials[existingIdx] = {
                  ...current,
                  unit: item.unit?.trim() || current.unit || "pcs",
                  stock: newStock,
                  avgCost: newAvgCost,
                  lastPurchasePrice: unitPrice,
                };
              } else {
                updatedRawMaterials.push({
                  id: genId("MAT"),
                  tenantId: activeTenantId,
                  name: pName,
                  category: "dagang",
                  unit: item.unit?.trim() || "pcs",
                  stock: addedQty,
                  minStock: 5,
                  avgCost: unitPrice,
                  lastPurchasePrice: unitPrice,
                });
              }

              // 2. Update stock & buyPrice katalog produk jika produk sudah terdaftar (khusus tenant aktif)
              const product = products.find(
                (p) =>
                  p.tenantId === activeTenantId &&
                  (p.id === item.productId || p.name.toLowerCase() === pName.toLowerCase())
              );
              if (product) {
                const currentStock = stockUpdates[product.id]?.stock ?? product.stock;
                stockUpdates[product.id] = {
                  stock: currentStock + addedQty,
                  buyPrice: unitPrice,
                };
                newMovements.push({
                  id: genId("SM-EXP"),
                  tenantId: activeTenantId,
                  productId: product.id,
                  type: "purchase",
                  qty: addedQty,
                  date: expenseData.date,
                  refId: newExpense.id,
                });
              }
            }
          }
        }

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: get().activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Owner",
          action: `menambah pengeluaran ${newExpense.id} — ${cat?.name ?? expenseData.categoryId} Rp${expenseData.amount.toLocaleString()}`,
          module: "pengeluaran",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          expenses: [newExpense, ...s.expenses],
          activityLogs: [log, ...s.activityLogs],
          rawMaterials: updatedRawMaterials,
          products: Object.keys(stockUpdates).length > 0
            ? s.products.map((p) =>
                stockUpdates[p.id]
                  ? { ...p, stock: stockUpdates[p.id].stock, buyPrice: stockUpdates[p.id].buyPrice }
                  : p
              )
            : s.products,
          stockMovements: newMovements.length > 0
            ? [...newMovements, ...s.stockMovements]
            : s.stockMovements,
        }));

        get().addToast(`Pengeluaran berhasil disimpan${expenseData.paid ? "" : " (Belum Lunas)"}`, "success");
      },

      markExpensePaid: (expenseId) => {
        const { getCurrentUser, expenses, orders, activeTenantId, getActiveTenant } = get();
        const actor = getCurrentUser();
        const target = expenses.find((e) => e.id === expenseId);
        if (!target || target.paid) return;

        // Validasi kecukupan kas usaha sebelum melunasi utang pengeluaran
        const activeTenant = getActiveTenant();
        const tenantOrders = orders.filter((o) => o.tenantId === activeTenantId);
        const tenantExpenses = expenses.filter((e) => e.tenantId === activeTenantId);
        const initialCash = activeTenant?.businessSettings?.initialCash ?? 0;
        const { kasEst } = calcCashPosition(tenantOrders, tenantExpenses, Date.now(), initialCash);

        if (target.amount > kasEst) {
          get().addToast(
            `Kas usaha tidak mencukupi (tersedia ${formatRp(Math.max(0, kasEst))}) untuk melunasi tagihan ${formatRp(target.amount)}.`,
            "error"
          );
          return;
        }

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Owner",
          action: `melunasi pengeluaran ${expenseId}`,
          module: "pengeluaran",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          expenses: s.expenses.map((e) =>
            e.id === expenseId
              ? { ...e, paid: true, paidDate: new Date().toISOString().split("T")[0] }
              : e
          ),
          activityLogs: [log, ...s.activityLogs],
        }));
        get().addToast("Pengeluaran ditandai lunas", "success");
      },

      setBudget: (categoryId, amount) => {
        set((s) => {
          const tenantId = s.activeTenantId;
          if (!tenantId) return {};
          const prevTenantBudgets = s.budgetsByTenant?.[tenantId] ?? {};
          const nextTenantBudgets = { ...prevTenantBudgets, [categoryId]: amount };
          return {
            budgetsByTenant: {
              ...(s.budgetsByTenant ?? {}),
              [tenantId]: nextTenantBudgets,
            },
            budgets: nextTenantBudgets,
          };
        });
      },

      setAnalitikAction: (id, status) => {
        set((s) => {
          const tenantId = s.activeTenantId;
          if (!tenantId) return {};
          const updated = { ...(s.analitikActionsByTenant?.[tenantId] ?? {}) };
          if (!status) {
            delete updated[id];
          } else {
            updated[id] = status;
          }
          return {
            analitikActionsByTenant: {
              ...(s.analitikActionsByTenant ?? {}),
              [tenantId]: updated,
            },
            analitikActions: updated,
          };
        });
      },

      getExpenseSumByCategory: (categoryId, monthYear) => {
        const { expenses, activeTenantId } = get();
        return expenses
          .filter((e) => {
            if (e.tenantId !== activeTenantId) return false;
            if (e.categoryId !== categoryId) return false;
            if (monthYear) {
              return e.date.startsWith(monthYear);
            }
            const now = new Date();
            const currentMY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
            return e.date.startsWith(currentMY);
          })
          .reduce((sum, e) => sum + e.amount, 0);
      },

      addExpenseCategory: (categoryData) => {
        const tenantId = get().activeTenantId;
        const newCat: ExpenseCategory = {
          ...categoryData,
          id: genId("CAT"),
          tenantId,
        };
        set((s) => {
          const nextCustom = [...(s.customExpenseCategories ?? []), newCat];
          return {
            customExpenseCategories: nextCustom,
            expenseCategories: buildTenantExpenseCategories(
              nextCustom,
              s.disabledCategoryIdsByTenant ?? {},
              tenantId
            ),
          };
        });
        get().addToast(`Kategori biaya "${newCat.name}" berhasil ditambahkan`, "success");
      },

      toggleExpenseCategoryActive: (categoryId) => {
        set((s) => {
          const tenantId = s.activeTenantId;
          if (!tenantId) return {};
          const prevDisabled = s.disabledCategoryIdsByTenant?.[tenantId] ?? [];
          const isCurrentlyDisabled = prevDisabled.includes(categoryId);
          const nextDisabled = isCurrentlyDisabled
            ? prevDisabled.filter((id) => id !== categoryId)
            : [...prevDisabled, categoryId];
          const nextDisabledMap = {
            ...(s.disabledCategoryIdsByTenant ?? {}),
            [tenantId]: nextDisabled,
          };
          return {
            disabledCategoryIdsByTenant: nextDisabledMap,
            expenseCategories: buildTenantExpenseCategories(
              s.customExpenseCategories ?? [],
              nextDisabledMap,
              tenantId
            ),
          };
        });
        get().addToast("Status kategori berhasil diperbarui", "info");
      },

      updateTenantSettings: (name, businessType, settings) => {
        const { activeTenantId, tenants, getCurrentUser } = get();
        const actor = getCurrentUser();
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik Usaha",
          action: `memperbarui pengaturan usaha: ${name} (${businessType})`,
          module: "pengaturan",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          tenants: s.tenants.map((t) =>
            t.id === activeTenantId
              ? {
                  ...t,
                  name,
                  businessSettings: {
                    ...(t.businessSettings ?? {
                      businessType,
                      useStock: true,
                      useShipping: true,
                      useCredit: true,
                    }),
                    businessType,
                    ...settings,
                  },
                }
              : t
          ),
          activityLogs: [log, ...s.activityLogs],
        }));
        get().addToast("Pengaturan usaha berhasil disimpan", "success");
      },

      addFixedCost: (name, amount) => {
        const { activeTenantId } = get();
        if (!activeTenantId || !name.trim() || amount <= 0) return;
        const newItem: FixedCostItem = {
          id: genId("FC"),
          name: name.trim(),
          amount: Math.round(amount),
        };
        set((s) => ({
          tenants: s.tenants.map((t) =>
            t.id === activeTenantId
              ? {
                  ...t,
                  businessSettings: {
                    ...t.businessSettings,
                    fixedCosts: [...(t.businessSettings?.fixedCosts ?? []), newItem],
                  },
                }
              : t
          ),
        }));
        get().addToast(`Biaya tetap "${newItem.name}" berhasil disimpan`, "success");
      },

      deleteFixedCost: (id) => {
        const { activeTenantId } = get();
        if (!activeTenantId) return;
        set((s) => ({
          tenants: s.tenants.map((t) =>
            t.id === activeTenantId
              ? {
                  ...t,
                  businessSettings: {
                    ...t.businessSettings,
                    fixedCosts: (t.businessSettings?.fixedCosts ?? []).filter((fc) => fc.id !== id),
                  },
                }
              : t
          ),
        }));
        get().addToast("Komponen biaya tetap dihapus", "info");
      },


      // ----- ADD ORDER (Manual Input) -----
      addOrder: (orderData) => {
        const { getCurrentUser, products, activeTenantId } = get();
        const actor = getCurrentUser();
        const newOrderId = genId("ORD-MAN");

        // Snapshot HPP (cogsUnit) saat transaksi terjadi agar perubahan modal di masa depan tidak merusak laba historis
        const snapshottedItems = orderData.items.map((item) => {
          const prod = products.find((p) => p.id === item.productId);
          return {
            ...item,
            cogsUnit: item.cogsUnit ?? prod?.avgCost ?? prod?.buyPrice ?? 0,
          };
        });

        const newOrder: Order = {
          ...orderData,
          items: snapshottedItems,
          id: newOrderId,
          tenantId: activeTenantId,
        };

        // Hitung pemakaian bahan & kemasan dari komposisi produk yang terjual (otomatis konversi satuan ke satuan stok)
        const allMaterials = get().rawMaterials ?? [];
        const materialDeductions: Record<string, number> = {};
        for (const orderItem of orderData.items) {
          const prod = products.find((p) => p.id === orderItem.productId);
          if (prod?.recipe && prod.recipe.length > 0) {
            for (const comp of prod.recipe) {
              const mat = allMaterials.find(
                (m) => m.id === comp.materialId && m.tenantId === activeTenantId
              );
              const usedInStockUnit = convertUnit(
                comp.qty * orderItem.qty,
                comp.unit,
                mat?.unit || comp.unit
              );
              materialDeductions[comp.materialId] =
                (materialDeductions[comp.materialId] ?? 0) + usedInStockUnit;
            }
          }
        }

        // Kurangi stok untuk setiap item
        const newMovements: StockMovement[] = orderData.items.map((item) => ({
          id: genId("SM-SALE"),
          tenantId: activeTenantId,
          productId: item.productId,
          type: "sale" as const,
          qty: -item.qty,
          date: orderData.date,
          refId: newOrderId,
        }));

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Owner",
          action: `menginput penjualan manual ${newOrderId} — ${orderData.items.length} item, total ${formatRp(orderData.subtotal)}`,
          module: "penjualan",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          orders: [newOrder, ...s.orders],
          stockMovements: [...newMovements, ...s.stockMovements],
          products: s.products.map((p) => {
            const item = orderData.items.find((i) => i.productId === p.id);
            return item ? { ...p, stock: Math.max(0, p.stock - item.qty) } : p;
          }),
          rawMaterials: Object.keys(materialDeductions).length > 0
            ? (s.rawMaterials ?? []).map((m) =>
                m.tenantId === activeTenantId && materialDeductions[m.id]
                  ? { ...m, stock: Math.max(0, +(m.stock - materialDeductions[m.id]).toFixed(4)) }
                  : m
              )
            : s.rawMaterials,
          activityLogs: [log, ...s.activityLogs],
        }));

        get().addToast(`Penjualan ${newOrderId} berhasil disimpan`, "success");
      },

      // ----- VOID ORDER -----
      voidOrder: (orderId) => {
        const { getCurrentUser, orders, products } = get();
        const actor = getCurrentUser();
        const order = orders.find((o) => o.id === orderId);
        if (!order || order.voided) return;
        const orderTenantId = order.tenantId ?? get().activeTenantId;

        // Kembalikan pemakaian bahan & kemasan dari komposisi produk yang dibatalkan (konversi satuan otomatis)
        const allMaterials = get().rawMaterials ?? [];
        const materialRestores: Record<string, number> = {};
        for (const orderItem of order.items) {
          const prod = products.find((p) => p.id === orderItem.productId);
          if (prod?.recipe && prod.recipe.length > 0) {
            for (const comp of prod.recipe) {
              const mat = allMaterials.find(
                (m) => m.id === comp.materialId && m.tenantId === orderTenantId
              );
              const restoreInStockUnit = convertUnit(
                comp.qty * orderItem.qty,
                comp.unit,
                mat?.unit || comp.unit
              );
              materialRestores[comp.materialId] =
                (materialRestores[comp.materialId] ?? 0) + restoreInStockUnit;
            }
          }
        }

        // Kembalikan stok
        const returnMovements: StockMovement[] = order.items.map((item) => ({
          id: genId("SM-VOID"),
          tenantId: orderTenantId,
          productId: item.productId,
          type: "adjustment" as const,
          qty: item.qty,
          date: new Date().toISOString().split("T")[0],
          refId: orderId,
          note: "Pembatalan pesanan",
        }));

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: orderTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik Usaha",
          action: `membatalkan pesanan ${orderId}`,
          module: "penjualan",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === orderId
              ? { ...o, voided: true, voidedAt: new Date().toISOString() }
              : o
          ),
          stockMovements: [...returnMovements, ...s.stockMovements],
          products: s.products.map((p) => {
            const item = order.items.find((i) => i.productId === p.id);
            return item ? { ...p, stock: p.stock + item.qty } : p;
          }),
          rawMaterials: Object.keys(materialRestores).length > 0
            ? (s.rawMaterials ?? []).map((m) =>
                m.tenantId === orderTenantId && materialRestores[m.id]
                  ? { ...m, stock: +(m.stock + materialRestores[m.id]).toFixed(4) }
                  : m
              )
            : s.rawMaterials,
          activityLogs: [log, ...s.activityLogs],
        }));

        get().addToast(`Pesanan ${orderId} dibatalkan, stok dikembalikan`, "warning");
      },

      // ----- PRODUCT: ADD -----
      addProduct: (productData) => {
        const { getCurrentUser } = get();
        const actor = getCurrentUser();
        const newProduct: Product = {
          ...productData,
          id: genId("PROD"),
          tenantId: get().activeTenantId,
          avgCost: productData.buyPrice,
          trackStock: productData.trackStock ?? true,
        };
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: get().activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik Usaha",
          action: `menambah produk baru: ${newProduct.name} (${newProduct.sku})`,
          module: "produk",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          products: [...s.products, newProduct],
          activityLogs: [log, ...s.activityLogs],
        }));
        get().addToast(`Produk ${newProduct.name} berhasil ditambahkan`, "success");
      },

      // ----- PRODUCT: UPDATE -----
      updateProduct: (productId, updates) => {
        set((s) => ({
          products: s.products.map((p) =>
            p.id === productId
              ? {
                  ...p,
                  ...updates,
                  ...(updates.buyPrice !== undefined ? { avgCost: updates.buyPrice } : {}),
                }
              : p
          ),
        }));
        get().addToast("Data produk berhasil diperbarui", "success");
      },

      // ----- PRODUCT: DELETE -----
      deleteProduct: (productId) => {
        const { getCurrentUser, products, activeTenantId } = get();
        const actor = getCurrentUser();
        const target = products.find((p) => p.id === productId);
        if (!target) return;
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik Usaha",
          action: `menghapus produk: ${target.name} (${target.sku})`,
          module: "produk",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          products: s.products.filter((p) => p.id !== productId),
          activityLogs: [log, ...s.activityLogs],
        }));
        get().addToast(`Produk ${target.name} telah dihapus`, "info");
      },

      // ----- STOCK ADJUSTMENT (E3: catatan wajib) -----
      adjustStock: (productId, delta, note) => {
        const { getCurrentUser, activityLogs, products } = get();
        const actor = getCurrentUser();
        const product = products.find((p) => p.id === productId);
        if (!product) return;

        const movement: StockMovement = {
          id: genId("SM-ADJ"),
          tenantId: product.tenantId ?? get().activeTenantId,
          productId,
          type: "adjustment",
          qty: delta,
          date: new Date().toISOString().split("T")[0],
          refId: genId("ADJ"),
          note,
        };
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: get().activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik Usaha",
          action: `penyesuaian stok ${product.name}: ${delta > 0 ? "+" : ""}${delta} (${note})`,
          module: "stok",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          products: s.products.map((p) =>
            p.id === productId ? { ...p, stock: p.stock + delta } : p
          ),
          stockMovements: [movement, ...s.stockMovements],
          activityLogs: [log, ...s.activityLogs],
        }));
        get().addToast(`Stok ${product.name} disesuaikan ${delta > 0 ? "+" : ""}${delta}`, "success");
      },

      // ----- RAW MATERIALS -----
      addRawMaterial: (matData) => {
        const id = genId("MAT");
        const newMat: RawMaterial = {
          ...matData,
          id,
          tenantId: get().activeTenantId,
        };
        set((s) => ({
          rawMaterials: [newMat, ...(s.rawMaterials ?? [])],
        }));
        get().addToast(`Bahan baku ${newMat.name} berhasil ditambahkan`, "success");
      },

      updateRawMaterial: (materialId, updates) => {
        set((s) => ({
          rawMaterials: (s.rawMaterials ?? []).map((m) =>
            m.id === materialId ? { ...m, ...updates } : m
          ),
        }));
        get().addToast("Data bahan baku diperbarui", "info");
      },

      deleteRawMaterial: (materialId) => {
        set((s) => ({
          rawMaterials: (s.rawMaterials ?? []).filter((m) => m.id !== materialId),
        }));
        get().addToast("Bahan baku telah dihapus", "info");
      },

      // ----- SHIPMENT -----
      moveShipmentStatus: (orderId, newStatus, userId) => {
        const { activityLogs, users } = get();
        const actor = users.find((u) => u.id === userId);
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: actor?.tenantId ?? get().activeTenantId,
          userId,
          userName: actor?.name ?? "Karyawan",
          action: `memindahkan pesanan ${orderId} ke status "${newStatus}"`,
          module: "pengiriman",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === orderId ? { ...o, shipmentStatus: newStatus } : o
          ),
          activityLogs: [log, ...activityLogs],
        }));
      },

      // ----- PAYMENT -----
      markPaymentPaid: (orderId, userId) => {
        const { activityLogs, users } = get();
        const actor = users.find((u) => u.id === userId);
        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: actor?.tenantId ?? get().activeTenantId,
          userId,
          userName: actor?.name ?? "Karyawan",
          action: `menandai pesanan ${orderId} sebagai LUNAS`,
          module: "pembayaran",
          timestamp: new Date().toISOString(),
        };
        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === orderId ? { ...o, paymentStatus: "lunas" } : o
          ),
          activityLogs: [log, ...activityLogs],
        }));
        get().addToast("Pembayaran ditandai lunas", "success");
      },

      // ----- RECORD PARTIAL PAYMENT -----
      recordPayment: (orderId, amount, note) => {
        const { getCurrentUser, activityLogs, orders } = get();
        const actor = getCurrentUser();
        const order = orders.find((o) => o.id === orderId);
        if (!order) return;

        const amountDue = order.subtotal - (order.discount ?? 0) - order.adminFee - order.shippingCost;
        const existingPaid = (order.payments ?? []).reduce((s, p) => s + p.amount, 0);
        const newTotalPaid = existingPaid + amount;

        const newPayment: SalePayment = {
          id: genId("PAY"),
          date: new Date().toISOString().split("T")[0],
          amount,
          note,
        };

        const newStatus: "lunas" | "sebagian" | "belum" =
          newTotalPaid >= amountDue ? "lunas" : newTotalPaid > 0 ? "sebagian" : "belum";

        const log: ActivityLog = {
          id: genId("LOG"),
          tenantId: get().activeTenantId,
          userId: actor?.id ?? get().currentUserId ?? "system",
          userName: actor?.name ?? "Pemilik Usaha",
          action: `mencatat pembayaran ${formatRp(amount)} untuk pesanan ${orderId} → status ${newStatus}`,
          module: "pembayaran",
          timestamp: new Date().toISOString(),
        };

        set((s) => ({
          orders: s.orders.map((o) =>
            o.id === orderId
              ? { ...o, paymentStatus: newStatus, payments: [...(o.payments ?? []), newPayment] }
              : o
          ),
          activityLogs: [log, ...activityLogs],
        }));

        get().addToast(
          newStatus === "lunas"
            ? "Pembayaran lunas! ✓"
            : `Pembayaran ${formatRp(amount)} dicatat. Sisa: ${formatRp(amountDue - newTotalPaid)}`,
          newStatus === "lunas" ? "success" : "info"
        );
      },

      // ----- TOAST -----
      addToast: (message, type) => {
        const id = genId("TOAST");
        set((s) => ({
          toasts: [...s.toasts, { id, message, type }],
        }));
        // Auto-remove setelah 4 detik
        setTimeout(() => get().removeToast(id), 4000);
      },

      removeToast: (id) => {
        set((s) => ({
          toasts: s.toasts.filter((t) => t.id !== id),
        }));
      },

      // ----- AI COPILOT (RIWAYAT SESI CHAT & MEMORI PER TOKO) -----
      appendCopilotMessage: (message) => {
        const tenantId = get().activeTenantId;
        if (!tenantId) return;
        set((s) => {
          const prev = s.copilotChatsByTenant[tenantId] ?? [];
          const next = [...prev, message].slice(-50);
          return {
            copilotChatsByTenant: {
              ...s.copilotChatsByTenant,
              [tenantId]: next,
            },
          };
        });
      },

      appendMessageToSession: (sessionId, message) => {
        const tenantId = get().activeTenantId;
        if (!tenantId || !sessionId) return;
        const nowIso = message.timestamp || new Date().toISOString();
        set((s) => {
          const existingList = s.copilotSessionsByTenant[tenantId] ?? [];
          const found = existingList.find((sess) => sess.id === sessionId);
          let updatedSession: CopilotSession;

          if (found) {
            const nextMessages = [...found.messages, message].slice(-60);
            const derivedTitle =
              found.title === "Obrolan Baru" && message.role === "user"
                ? message.content.trim().slice(0, 52)
                : found.title;
            updatedSession = {
              ...found,
              title: derivedTitle,
              updatedAt: nowIso,
              messages: nextMessages,
            };
          } else {
            const initialTitle =
              message.role === "user"
                ? message.content.trim().slice(0, 52)
                : "Obrolan Baru";
            updatedSession = {
              id: sessionId,
              title: initialTitle || "Obrolan Baru",
              createdAt: nowIso,
              updatedAt: nowIso,
              messages: [message],
            };
          }

          const others = existingList.filter((sess) => sess.id !== sessionId);
          const nextList = [updatedSession, ...others].slice(0, 30);

          return {
            copilotSessionsByTenant: {
              ...s.copilotSessionsByTenant,
              [tenantId]: nextList,
            },
          };
        });
      },

      deleteCopilotSession: (sessionId) => {
        const tenantId = get().activeTenantId;
        if (!tenantId) return;
        set((s) => {
          const existingList = s.copilotSessionsByTenant[tenantId] ?? [];
          return {
            copilotSessionsByTenant: {
              ...s.copilotSessionsByTenant,
              [tenantId]: existingList.filter((sess) => sess.id !== sessionId),
            },
          };
        });
        get().addToast("Riwayat obrolan dihapus", "info");
      },

      clearCopilotChat: () => {
        const tenantId = get().activeTenantId;
        if (!tenantId) return;
        set((s) => ({
          copilotChatsByTenant: {
            ...s.copilotChatsByTenant,
            [tenantId]: [],
          },
          copilotSessionsByTenant: {
            ...s.copilotSessionsByTenant,
            [tenantId]: [],
          },
        }));
        get().addToast("Riwayat obrolan dibersihkan. Yuk mulai topik baru!", "info");
      },

      setCopilotMemory: (memory) => {
        const tenantId = get().activeTenantId;
        if (!tenantId) return;
        const cleaned = memory.trim().slice(0, 800);
        set((s) => ({
          copilotMemoryByTenant: {
            ...s.copilotMemoryByTenant,
            [tenantId]: cleaned,
          },
        }));
        get().addToast(
          cleaned ? "Catatan memori AI berhasil disimpan" : "Catatan memori AI dikosongkan",
          "success"
        );
      },

      // ----- RESET -----
      resetToInitial: () => {
        set({ ...INITIAL_STATE, toasts: [] });
        get().addToast("Data berhasil direset ke kondisi awal", "info");
      },
    }),
    {
      name: "usaha-in-store",
      version: 6,
      migrate: (persistedState: any, version: number) => {
        // v4: Wipe semua data transaksi/seed lama. Pertahankan user & tenant agar tidak perlu login ulang.
        if (!version || version < 4) {
          const cleanTenantId = persistedState?.activeTenantId === "tenant-tokosejahtera" ? "" : (persistedState?.activeTenantId ?? "");
          const cleanUserId = persistedState?.currentUserId === "owner-1" ? "" : (persistedState?.currentUserId ?? "");
          return {
            ...INITIAL_STATE,
            isAuthenticated: cleanTenantId ? (persistedState?.isAuthenticated ?? false) : false,
            currentUserId: cleanUserId,
            activeTenantId: cleanTenantId,
            users: (persistedState?.users || []).filter((u: any) =>
              u.tenantId && u.tenantId !== "tenant-tokosejahtera" && u.id !== "owner-1"
            ),
            tenants: (persistedState?.tenants || []).filter((t: any) =>
              t.id && t.id !== "tenant-tokosejahtera"
            ),
            products: [],
            rawMaterials: [],
            orders: [],
            expenses: [],
            customers: [],
            suppliers: [],
            purchases: [],
            stockMovements: [],
            activityLogs: [],
          };
        }

        let state = persistedState;

        // v5: Isolasi multi-tenant penuh untuk budgets, analitikActions, kategori kustom, dan mutasi stok.
        if (version < 5) {
          const tenants: Tenant[] = state?.tenants ?? [];
          const singleTenantId = tenants.length === 1 ? tenants[0].id : "";
          const defaultIds = new Set([
            ...INITIAL_EXPENSE_CATEGORIES.map((c) => c.id),
            "cat-belanja-dagang",
            "cat-belanja-bahan",
          ]);
          const oldCategories: ExpenseCategory[] = state?.expenseCategories ?? [];
          const customCats = oldCategories
            .filter((c) => !defaultIds.has(c.id))
            .map((c) => (c.tenantId ? c : singleTenantId ? { ...c, tenantId: singleTenantId } : null))
            .filter((c): c is ExpenseCategory => Boolean(c));

          const budgetsByTenant: Record<string, Record<string, number>> = {
            ...(state?.budgetsByTenant ?? {}),
          };
          if (singleTenantId && state?.budgets && Object.keys(state.budgets).length > 0 && !budgetsByTenant[singleTenantId]) {
            budgetsByTenant[singleTenantId] = { ...state.budgets };
          }

          const analitikActionsByTenant: Record<string, Record<string, "done" | "dismissed">> = {
            ...(state?.analitikActionsByTenant ?? {}),
          };
          if (singleTenantId && state?.analitikActions && Object.keys(state.analitikActions).length > 0 && !analitikActionsByTenant[singleTenantId]) {
            analitikActionsByTenant[singleTenantId] = { ...state.analitikActions };
          }

          const products: Product[] = state?.products ?? [];
          const productTenantMap = new Map<string, string>();
          products.forEach((p) => {
            if (p.id && p.tenantId) productTenantMap.set(p.id, p.tenantId);
          });
          const stockMovements: StockMovement[] = (state?.stockMovements ?? []).map((m: StockMovement) => ({
            ...m,
            tenantId: m.tenantId || productTenantMap.get(m.productId),
          }));

          state = {
            ...state,
            customExpenseCategories: customCats,
            disabledCategoryIdsByTenant: { ...(state?.disabledCategoryIdsByTenant ?? {}) },
            budgetsByTenant,
            analitikActionsByTenant,
            stockMovements,
          };
        }

        // v6: Gabungkan kategori cat-belanja-dagang & cat-belanja-bahan menjadi cat-belanja-stok
        if (version < 6) {
          const expenses: Expense[] = (state?.expenses ?? []).map((e: Expense) => ({
            ...e,
            categoryId: normalizeLegacyStockCategoryId(e.categoryId),
          }));
          const customCats: ExpenseCategory[] = (state?.customExpenseCategories ?? []).filter(
            (c: ExpenseCategory) =>
              c.id !== "cat-belanja-dagang" &&
              c.id !== "cat-belanja-bahan" &&
              c.id !== "cat-belanja-stok"
          );
          const budgetsByTenant = normalizeBudgetsByTenant(state?.budgetsByTenant);
          const disabledCategoryIdsByTenant = normalizeDisabledCategoriesByTenant(
            state?.disabledCategoryIdsByTenant
          );
          const analitikActionsByTenant = state?.analitikActionsByTenant ?? {};
          const activeTenantId: string = state?.activeTenantId ?? "";

          state = {
            ...state,
            expenses,
            customExpenseCategories: customCats,
            budgetsByTenant,
            disabledCategoryIdsByTenant,
            ...buildTenantScopedViews(
              {
                customExpenseCategories: customCats,
                disabledCategoryIdsByTenant,
                budgetsByTenant,
                analitikActionsByTenant,
              },
              activeTenantId
            ),
          };
        }

        return state;
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          const isOldSeed = (id?: string) =>
            typeof id === "string" && (
              id.includes("-101") ||
              id.includes("-102") ||
              id.startsWith("PRD-tenant-") ||
              id.startsWith("ORD-tenant-") ||
              id.startsWith("EXP-tenant-") ||
              id.startsWith("CUST-tenant-") ||
              id.startsWith("SUP-tenant-")
            );

          if (state.activeTenantId === "tenant-tokosejahtera") {
            state.activeTenantId = "";
            state.isAuthenticated = false;
          }
          if (state.currentUserId === "owner-1") {
            state.currentUserId = "";
            state.isAuthenticated = false;
          }
          state.tenants = (state.tenants || []).filter((t) => t.id && t.id !== "tenant-tokosejahtera");
          state.users = (state.users || []).filter((u) => u.tenantId && u.tenantId !== "tenant-tokosejahtera" && u.id !== "owner-1");
          state.products = (state.products || []).filter((p) => p.tenantId && p.tenantId !== "tenant-tokosejahtera" && !isOldSeed(p.id));
          state.rawMaterials = (state.rawMaterials || []).filter((m) => m.tenantId && m.tenantId !== "tenant-tokosejahtera");
          state.orders = (state.orders || []).filter((o) => o.tenantId && o.tenantId !== "tenant-tokosejahtera" && !isOldSeed(o.id));
          state.expenses = (state.expenses || [])
            .filter((e) => e.tenantId && e.tenantId !== "tenant-tokosejahtera" && !isOldSeed(e.id))
            .map((e) => ({ ...e, categoryId: normalizeLegacyStockCategoryId(e.categoryId) }));
          state.customers = (state.customers || []).filter((c) => c.tenantId && c.tenantId !== "tenant-tokosejahtera" && !isOldSeed(c.id));
          state.suppliers = (state.suppliers || []).filter((s) => s.tenantId && s.tenantId !== "tenant-tokosejahtera" && !isOldSeed(s.id));
          state.purchases = (state.purchases || []).filter((p) => p.tenantId && p.tenantId !== "tenant-tokosejahtera" && !isOldSeed(p.id));

          // Backfill tenantId pada stockMovements lama berdasarkan produk terkait
          const productTenantMap = new Map<string, string>();
          state.products.forEach((p) => {
            if (p.id && p.tenantId) productTenantMap.set(p.id, p.tenantId);
          });
          state.stockMovements = (state.stockMovements || [])
            .map((m) => ({ ...m, tenantId: m.tenantId || productTenantMap.get(m.productId) }))
            .filter((m) => m.tenantId && m.tenantId !== "tenant-tokosejahtera");

          state.activityLogs = (state.activityLogs || []).filter((l) => l.tenantId && l.tenantId !== "tenant-tokosejahtera");

          // Sinkronkan view per-tenant untuk kategori, anggaran, dan checklist analitik
          state.customExpenseCategories = (state.customExpenseCategories || []).filter(
            (c) =>
              c.id !== "cat-belanja-dagang" &&
              c.id !== "cat-belanja-bahan" &&
              c.id !== "cat-belanja-stok"
          );
          state.disabledCategoryIdsByTenant = normalizeDisabledCategoriesByTenant(
            state.disabledCategoryIdsByTenant
          );
          state.budgetsByTenant = normalizeBudgetsByTenant(state.budgetsByTenant);
          state.analitikActionsByTenant = state.analitikActionsByTenant || {};
          state.copilotChatsByTenant = state.copilotChatsByTenant || {};
          state.copilotSessionsByTenant = state.copilotSessionsByTenant || {};
          // Migrasi otomatis riwayat chat tunggal lama ke format multi-sesi
          Object.entries(state.copilotChatsByTenant).forEach(([tId, msgs]) => {
            if (
              Array.isArray(msgs) &&
              msgs.length > 0 &&
              (!state.copilotSessionsByTenant[tId] || state.copilotSessionsByTenant[tId].length === 0)
            ) {
              const firstUser = msgs.find((m) => m.role === "user");
              const firstTs = msgs[0]?.timestamp || new Date().toISOString();
              const lastTs = msgs[msgs.length - 1]?.timestamp || firstTs;
              state.copilotSessionsByTenant[tId] = [
                {
                  id: `chat-migrated-${tId}`,
                  title: firstUser ? firstUser.content.trim().slice(0, 52) : "Obrolan Sebelumnya",
                  createdAt: firstTs,
                  updatedAt: lastTs,
                  messages: msgs,
                },
              ];
            }
          });
          state.copilotMemoryByTenant = state.copilotMemoryByTenant || {};
          const scoped = buildTenantScopedViews(state, state.activeTenantId || "");
          state.expenseCategories = scoped.expenseCategories;
          state.budgets = scoped.budgets;
          state.analitikActions = scoped.analitikActions;
        }
      },
      // Persist semua kecuali toasts
      partialize: (s) => ({
        tenants: s.tenants,
        activeTenantId: s.activeTenantId,
        users: s.users,
        currentUserId: s.currentUserId,
        isAuthenticated: s.isAuthenticated,
        products: s.products,
        rawMaterials: s.rawMaterials,
        stockMovements: s.stockMovements,
        orders: s.orders,
        purchases: s.purchases,
        suppliers: s.suppliers,
        customers: s.customers,
        activityLogs: s.activityLogs,
        expenses: s.expenses,
        expenseCategories: s.expenseCategories,
        customExpenseCategories: s.customExpenseCategories,
        disabledCategoryIdsByTenant: s.disabledCategoryIdsByTenant,
        budgets: s.budgets,
        budgetsByTenant: s.budgetsByTenant,
        analitikActions: s.analitikActions,
        analitikActionsByTenant: s.analitikActionsByTenant,
        copilotChatsByTenant: s.copilotChatsByTenant,
        copilotSessionsByTenant: s.copilotSessionsByTenant,
        copilotMemoryByTenant: s.copilotMemoryByTenant,
      }),
    }
  )
);
