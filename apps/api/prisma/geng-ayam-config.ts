import type { Role } from "@dineflow/contracts";
export const gengAyamDemo = {
  marker: "demo.geng-ayam.v1",
  actor: "geng-ayam-seed",
  businessName: "Geng Ayam (DATA UJI)",
  tagline: "Satu Nusa Satu Rasa",
  mainSlug: "geng-ayam-hampton-demo",
  branchSlug: "geng-ayam-cabang-demo",
  address: "Ruko Hampton Promenade Blok K No. 31, Gading Serpong",
  phone: "0812-8889-6868",
  hours: "10.00 - 22.00",
  staff: [
    {
      name: "Owner Geng Ayam",
      email: "owner@gengayam.test",
      role: "OWNER",
      both: true,
    },
    {
      name: "Manager Geng Ayam",
      email: "manager@gengayam.test",
      role: "MANAGER",
      both: true,
    },
    {
      name: "Finance Geng Ayam",
      email: "finance@gengayam.test",
      role: "FINANCE",
      both: true,
    },
    {
      name: "Viewer Geng Ayam",
      email: "viewer@gengayam.test",
      role: "VIEWER",
      both: true,
    },
    {
      name: "Kasir Hampton",
      email: "cashier@gengayam.test",
      role: "CASHIER",
      both: false,
    },
    {
      name: "Dapur Hampton",
      email: "kitchen@gengayam.test",
      role: "KITCHEN",
      both: false,
    },
    {
      name: "Kasir Cabang Simulasi",
      email: "cashier.cabang@gengayam.test",
      role: "CASHIER",
      both: false,
      branch: true,
    },
  ] satisfies {
    name: string;
    email: string;
    role: Role;
    both: boolean;
    branch?: boolean;
  }[],
  menu: [
    { name: "Paket Ayam Original", price: 28000, category: "Paket Ayam" },
    { name: "Paket Ayam Pedas", price: 30000, category: "Paket Ayam" },
    { name: "Ayam Goreng", price: 22000, category: "Tambahan" },
    { name: "Nasi Putih", price: 6000, category: "Tambahan" },
    { name: "Es Teh", price: 6000, category: "Minuman" },
    { name: "Es Jeruk", price: 10000, category: "Minuman" },
  ],
};
