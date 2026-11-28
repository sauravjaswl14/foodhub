"use client";

import { useMemo, useState } from "react";
import { LayoutGroup, motion } from "motion/react";
import { useApp } from "../providers";
import { money } from "@/lib/format";
import { Plate } from "../ui";
import { ResourceManager, type FieldDef } from "./resource-manager";
import { useResource } from "./use-resource";
import { OrdersBoard } from "./orders-board";
import { StatsPanel } from "./stats-panel";
import { UsersPanel } from "./users-panel";
import { SettingsPanel } from "./settings-panel";

type Cat = { id: string; name: string; emoji: string; image: string | null; description: string | null; sortOrder: number; active: boolean; foodCount: number; ownerId: string | null; editable: boolean };
type Rest = { id: string; name: string; cuisine: string; emoji: string; image: string | null; description: string | null; address: string; lat: number; lng: number; prepTimeMin: number; isOpen: boolean; active: boolean; ownerId: string | null; ownerName: string | null; foodCount: number };
type Food = { id: string; name: string; description: string; price: number; emoji: string; image: string | null; isVeg: boolean; spicy: number; calories: number | null; prepTimeMin: number; featured: boolean; available: boolean; restaurantId: string; categoryId: string; restaurantName: string; categoryName: string };
type Owner = { id: string; name: string };

const Pill = ({ on, yes, no }: { on: boolean; yes: string; no: string }) => (
  <span className={`chip ${on ? "" : "!border-ink/10 !bg-ink/5 !text-moss"}`}>{on ? yes : no}</span>
);

export function DashboardApp({ role, meId }: { role: "ADMIN" | "OWNER"; meId: string }) {
  const { tenant } = useApp();
  const isAdmin = role === "ADMIN";
  const tabs = useMemo(
    () => [
      { id: "overview", label: "Overview" },
      { id: "orders", label: "Orders" },
      { id: "foods", label: "Food items" },
      { id: "categories", label: "Categories" },
      { id: "restaurants", label: "Restaurants" },
      ...(isAdmin ? [{ id: "users", label: "People" }, { id: "settings", label: "Settings" }] : []),
    ],
    [isAdmin],
  );
  const [tab, setTab] = useState("overview");

  const cats = useResource<Cat>("/api/manage/categories");
  const rests = useResource<Rest>("/api/manage/restaurants");
  const foods = useResource<Food>("/api/manage/foods");
  const owners = useResource<Owner>(isAdmin ? "/api/manage/users?role=OWNER" : null);

  const catOptions = cats.items.map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` }));
  const restOptions = rests.items.map((r) => ({ value: r.id, label: `${r.emoji} ${r.name}` }));

  const foodFields: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "price", label: `Price (${tenant.currencySymbol})`, type: "number", step: "0.01", required: true },
    { name: "restaurantId", label: "Restaurant", type: "select", required: true, options: restOptions },
    { name: "categoryId", label: "Category", type: "select", required: true, options: catOptions },
    { name: "description", label: "Description", type: "textarea" },
    { name: "emoji", label: "Emoji", type: "text", required: true, hint: "Shown when there is no photo" },
    { name: "image", label: "Photo URL", type: "url", placeholder: "https://…" },
    { name: "prepTimeMin", label: "Prep time (min)", type: "number", step: "1" },
    { name: "calories", label: "Calories", type: "number", step: "1" },
    { name: "spicy", label: "Spice level", type: "select", required: true, options: [0, 1, 2, 3].map((n) => ({ value: String(n), label: n === 0 ? "Not spicy" : "🌶️".repeat(n) })) },
    { name: "isVeg", label: "Vegetarian", type: "checkbox" },
    { name: "featured", label: "Featured on home page", type: "checkbox" },
    { name: "available", label: "Available to order", type: "checkbox" },
  ];

  const catFields: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "emoji", label: "Emoji", type: "text", required: true },
    { name: "description", label: "Description", type: "textarea" },
    { name: "image", label: "Image URL", type: "url", placeholder: "https://…" },
    { name: "sortOrder", label: "Sort order", type: "number", step: "1", hint: "Lower numbers appear first" },
    { name: "active", label: "Visible in storefront", type: "checkbox" },
  ];

  const restFields: FieldDef[] = [
    { name: "name", label: "Name", type: "text", required: true },
    { name: "cuisine", label: "Cuisine", type: "text", required: true },
    { name: "emoji", label: "Emoji", type: "text", required: true },
    { name: "image", label: "Image URL", type: "url", placeholder: "https://…" },
    { name: "address", label: "Address", type: "text", required: true, full: true },
    { name: "lat", label: "Latitude", type: "number", required: true },
    { name: "lng", label: "Longitude", type: "number", required: true },
    { name: "prepTimeMin", label: "Typical prep time (min)", type: "number", step: "1" },
    ...(isAdmin ? [{ name: "ownerId", label: "Owner", type: "select" as const, options: owners.items.map((o) => ({ value: o.id, label: o.name })), hint: "The owner manages this restaurant's menu and orders" }] : []),
    { name: "description", label: "Description", type: "textarea" },
    { name: "isOpen", label: "Open for orders", type: "checkbox" },
    { name: "active", label: "Listed in storefront", type: "checkbox" },
  ];

  return (
    <div>
      <LayoutGroup id="dash-tabs">
        <div className="no-scrollbar -mx-4 mb-8 flex gap-1 overflow-x-auto border-b border-ink/10 px-4 sm:mx-0 sm:px-0" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`relative shrink-0 px-4 py-3 font-bold transition-colors ${tab === t.id ? "text-ink" : "text-moss hover:text-ink"}`}
            >
              {t.label}
              {tab === t.id && <motion.span layoutId="dash-underline" className="absolute inset-x-2 bottom-0 h-1 rounded-full bg-brand" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            </button>
          ))}
        </div>
      </LayoutGroup>

      {tab === "overview" && <StatsPanel isAdmin={isAdmin} />}
      {tab === "orders" && <OrdersBoard role={role} />}

      {tab === "foods" && (
        <ResourceManager<Food>
          title="Food items"
          singular="Food item"
          endpoint="/api/manage/foods"
          items={foods.items}
          loading={foods.loading || rests.loading || cats.loading}
          reload={foods.reload}
          fields={foodFields}
          defaults={{ emoji: "🍽️", prepTimeMin: 15, spicy: "0", isVeg: false, featured: false, available: true, restaurantId: rests.items[0]?.id ?? "", categoryId: cats.items[0]?.id ?? "" }}
          intro={isAdmin ? "Every dish in the marketplace, across all restaurants." : "Dishes at your restaurants."}
          emptyHint={rests.items.length === 0 ? "Create a restaurant first, then add dishes to it." : undefined}
          columns={[
            { header: "Dish", render: (f) => <div className="flex items-center gap-3"><Plate emoji={f.emoji} image={f.image} size={40} /><div><div className="font-bold">{f.name}</div><div className="text-sm text-moss">{f.restaurantName}</div></div></div> },
            { header: "Category", render: (f) => f.categoryName },
            { header: "Price", render: (f) => <span className="font-bold tabular-nums">{money(Math.round(f.price * 100), tenant.currencySymbol)}</span> },
            { header: "Status", render: (f) => <div className="flex flex-wrap gap-1"><Pill on={f.available} yes="Available" no="Sold out" />{f.featured && <span className="chip !bg-butter">Featured</span>}</div> },
          ]}
        />
      )}

      {tab === "categories" && (
        <ResourceManager<Cat>
          title="Categories"
          singular="Category"
          endpoint="/api/manage/categories"
          items={cats.items}
          loading={cats.loading}
          reload={cats.reload}
          fields={catFields}
          defaults={{ emoji: "🍴", sortOrder: 0, active: true }}
          canEdit={(c) => isAdmin || c.ownerId === meId}
          intro={isAdmin ? "Categories shown across the whole marketplace." : "Add your own categories, or file dishes under the shared ones the admin manages."}
          columns={[
            { header: "Category", render: (c) => <div className="flex items-center gap-3"><Plate emoji={c.emoji} image={c.image} size={40} /><span className="font-bold">{c.name}</span></div> },
            { header: "Dishes", render: (c) => c.foodCount },
            { header: "Order", render: (c) => c.sortOrder },
            { header: "Status", render: (c) => <Pill on={c.active} yes="Visible" no="Hidden" /> },
          ]}
        />
      )}

      {tab === "restaurants" && (
        <ResourceManager<Rest>
          title="Restaurants"
          singular="Restaurant"
          endpoint="/api/manage/restaurants"
          items={rests.items}
          loading={rests.loading}
          reload={rests.reload}
          fields={restFields}
          defaults={{ emoji: "🍽️", cuisine: "Mixed", prepTimeMin: 20, isOpen: true, active: true, lat: tenant.centerLat, lng: tenant.centerLng, ownerId: "" }}
          intro={isAdmin ? "Add restaurants and assign each to an owner who runs its menu." : "The restaurants you run."}
          columns={[
            { header: "Restaurant", render: (r) => <div className="flex items-center gap-3"><Plate emoji={r.emoji} image={r.image} size={40} /><div><div className="font-bold">{r.name}</div><div className="text-sm text-moss">{r.cuisine}</div></div></div> },
            { header: "Owner", render: (r) => r.ownerName ?? <span className="text-moss">Unassigned</span> },
            { header: "Dishes", render: (r) => r.foodCount },
            { header: "Status", render: (r) => <div className="flex flex-wrap gap-1"><Pill on={r.isOpen} yes="Open" no="Closed" /><Pill on={r.active} yes="Listed" no="Hidden" /></div> },
          ]}
        />
      )}

      {tab === "users" && isAdmin && <UsersPanel meId={meId} />}
      {tab === "settings" && isAdmin && <SettingsPanel />}
    </div>
  );
}
