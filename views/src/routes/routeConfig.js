// routeConfig.js
export const MENU = {
  // always: true = every logged-in user sees it; it needs no permission and is not on the permission screen
  home: {
    name: "Home",
    icon: "bx-home-smile",
    items: { dashboard: { href: "/dashboard", name: "My Dashboard", always: true } },
  },
  management: {
    name: "Management",
    icon: "bx-briefcase",
    items: {
      uploadfiles: { href: "/uploadfiles", name: "Upload Files" },
      userpermissions: { href: "/userpermissions", name: "Permissions" },
      "event-planning": { href: "/management/event-planning", name: "Event Planning" },
      vendors: { href: "/management/vendors", name: "Vendor Management" },
      hotels: { href: "/management/hotels", name: "Hotel Management" },
      permissions: { href: "/userPermissions", name: "Permissions", hidden: true },

      "attendance-management": { href: "/management/attendance", name: "Attendance Management" },

      billbook: { href: "/management/billbook", name: "Bill Book Management" },

      // Personal ledger of party deals and daily expenses (the server allows master admins only)
      "daily-expenses": { href: "/management/daily-expenses", name: "Daily Expenses Management" },

      "stock-management": { href: "/management/stock-management", name: "Stock Management" },

      // Admin: upload / edit the user manual PDFs (TutorialManagePage)
      tutorials: { href: "/management/tutorials", name: "Tutorials Management" },
    },
  },

  hr: {
    name: "HR",
    icon: "bx-group",
    items: {
      employees: { href: "/hr/employees", name: "Employee List" },
      teamwork: { href: "/hr/teamwork", name: "Team Work" },
      empDetails: { href: "/hr/addEmployeeDetails", name: "Employee Details" },
      recruitment: { href: "/hr/recruitment", name: "Recruitment" },
      attendance: { href: "/hr/attendance", name: "Attendance" },
    },
  },

  marketing: {
    name: "Marketing",
    icon: "bx-trending-up",
    items: {
      todaysfollowup: { href: "/marketing/todaysfollowup", name: "Todays Followup" },
      team: { href: "/marketing/team", name: "Team" },
      templates: { href: "/marketing/templates", name: "Templates" },
      clients: { href: "/marketing/clients", name: "Clients" },
      campaigns: { href: "/marketing/campaigns", name: "Campaigns" },
      campaignlist: { href: "/marketing/campaignlist", name: "Campaign List" },
      "social-media": { href: "/marketing/social-media", name: "Social Media" },
    },
  },

  sales: {
    name: "Sales",
    icon: "bx-cart",
    items: {
      team: { href: "/sales/team", name: "Team" },
      leads: { href: "/sales/leads", name: "Leads" },
      inquiries: { href: "/sales/inquiries", name: "Inquiries" },
      revenue: { href: "/sales/revenue", name: "Revenue" },
    },
  },

  operations: {
    name: "Operations",
    icon: "bx-cog",
    items: {
      logistics: { href: "/operations/logistics", name: "Logistics" },
      "venue-management": { href: "/operations/venue-management", name: "Venue Management" },
      schedule: { href: "/operations/schedule", name: "Schedule" },
    },
  },

  accounts: {
    name: "Accounts",
    icon: "bx-wallet",
    items: {
      invoices: { href: "/accounts/invoices", name: "Invoices" },
      expenses: { href: "/accounts/expenses", name: "Expenses" },
      reports: { href: "/accounts/reports", name: "Reports" },
    },
  },

  rnd: {
    name: "R&D",
    icon: "bx-brain",
    items: {
      "market-analysis": { href: "/rnd/market-analysis", name: "Market Analysis" },
      innovation: { href: "/rnd/innovation", name: "Innovation" },
      "customer-feedback": { href: "/rnd/customer-feedback", name: "Customer Feedback" },
    },
  },

  stock: {
    name: "Stock",
    icon: "bx-box",
    items: {
      inventory: { href: "/stock/inventory", name: "Inventory" },
      suppliers: { href: "/stock/suppliers", name: "Suppliers" },
      manufacturers: { href: "/stock/manufacturers", name: "Manufacturers" },
    },
  },

  orders: {
    name: "Orders",
    icon: "bx-receipt",
    items: {
      "supplier-orders": { href: "/orders/suppliers", name: "Supplier Orders" },
      "manufacturer-orders": { href: "/orders/manufacturers", name: "Manufacturer Orders" },
      "client-orders": { href: "/orders/clients", name: "Client Orders" },
      "activity-logs": { href: "/orders/logs", name: "Activity Logs" },
    },
  },

  master: {
    name: "Master",
    icon: "bx-list-ul",
    items: { "company-reg": { href: "/company-reg", name: "Companies" } },
  },

  admin: {
    name: "Admin",
    icon: "bxs-dashboard",
    items: { dashboard: { href: "/admin/dashboard", name: "Dashboard" } },
  },

  // Employees: read / download the user manuals (Lead Management, Client Management, ...) uploaded by the admin
  tutorials: {
    name: "Tutorials",
    icon: "bx-book",
    items: {
      manuals: { href: "/tutorials", name: "User Manuals" },
    },
  },
};

// Only the modules / sub items the logged-in user is allowed to see, in MENU order
export function buildMenu(permissions = {}) {
  return Object.entries(MENU)
    .map(([key, group]) => ({
      ...group,
      key,
      items: [
        ...Object.keys(group.items).filter((item) => group.items[item].always && !(permissions[key] ?? []).includes(item)),
        ...(permissions[key] ?? []).filter((item) => group.items[item]),
      ].map((item) => ({ ...group.items[item], key: item })),
    }))
    .filter((group) => group.items.length);
}

// Modules offered on the permission screen
export const PERMISSION_MODULES = Object.entries(MENU).map(([id, group]) => ({
  id,
  name: group.name,
  subItems: Object.entries(group.items)
    .filter(([, item]) => !item.hidden && !item.always)
    .map(([subId, item]) => ({ id: subId, name: item.name })),
}))
  .filter((module) => module.subItems.length);