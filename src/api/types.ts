export type Role = "ADMIN" | "AUDITOR" | "TECHNICIAN";

export interface User {
  id: number;
  username: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  status: "STORED" | "DISPATCHED";
  location: string | null;
  loaded_at: string;
  loaded_by: string;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface Location {
  code: string;
  column: string;
  row: number;
  kind: "TRANSFER" | "STORAGE";
  pallet: Pallet | null;
}

export interface Shuttle {
  code: string;
  status: "IDLE" | "BUSY" | "CHARGING" | "FAULT" | "OFFLINE";
  battery_percent: number;
  last_location: string | null;
  updated_at: string;
}

export interface PalletList {
  count: number;
  results: Pallet[];
}

export interface PalletDetail extends Pallet {
  movements: { type: "LOAD" | "UNLOAD"; location: string; performed_by: string; created_at: string }[];
}

export interface HistoryDay {
  date: string;
  occupied: number;
  free: number;
  loads: number;
  unloads: number;
  is_today: boolean;
}

export interface OccupancyHistory {
  definition: string;
  time_zone: string;
  days: HistoryDay[];
}

export interface DashboardSummary {
  generated_at: string;
  counts: { capacity: number; occupied: number; free: number; utilisation_percent: number };
  units_in_stock: number;
  distinct_products: number;
  movements_today: { loads: number; unloads: number };
  by_column: { column: string; occupied: number; capacity: number }[];
  products: { product_name: string; pallets: number; units: number; first_loaded: string }[];
  oldest_pallets: {
    pallet_number: string;
    product_name: string;
    quantity: number;
    location: string;
    loaded_at: string;
    days_in_storage: number;
  }[];
}

export interface MovementEntry {
  id: number;
  type: "LOAD" | "UNLOAD";
  pallet_number: string;
  product_name: string;
  quantity: number;
  location: string;
  performed_by: string;
  created_at: string;
}

export interface WarehouseState {
  version: number;
  generated_at: string;
  counts: { capacity: number; occupied: number; free: number };
  shuttle: Shuttle | null;
  locations: Location[];
}
