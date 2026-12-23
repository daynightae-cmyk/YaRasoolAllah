import { LayoutGrid, Map, Search, RefreshCw } from "lucide-react";

export const FortressIcons = {
  City: Map,
  List: LayoutGrid,
  Search: Search,
  Restore: RefreshCw,
};

// Component implementations for icon fallback
export function FortressCityIcon({ size = 20, ...props }) {
  return <Map size={size} {...props} />;
}

export function FortressListIcon({ size = 20, ...props }) {
  return <LayoutGrid size={size} {...props} />;
}

export function FortressSearchIcon({ size = 20, ...props }) {
  return <Search size={size} {...props} />;
}

export function FortressRestoreIcon({ size = 20, ...props }) {
  return <RefreshCw size={size} {...props} />;
}
