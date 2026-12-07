import { useMemo } from "react";
import { LibraryBig } from "lucide-react";
import styles from "./LibraryCategoryChips.module.css";

/**
 * A compact subject filter built from the loaded catalog.
 *
 * The arched portals in the hero expose eight curated domains; this strip is
 * the wider index: "all works" plus every real catalog category that actually
 * holds works (including the large unclassified remainder). Every count is a
 * tally of the loaded `CatalogWork[]` grouped by its own `category` field —
 * nothing is estimated and no category is invented.
 */
export interface LibraryCategoryChip {
  key: string;
  label: string;
  count: number;
}

interface Props {
  categories: LibraryCategoryChip[];
  total: number;
  allLabel: string;
  filterLabel: string;
  lang: "ar" | "en";
  /** The category currently opened from the shelves, or undefined for "all". */
  activeCategory?: string;
  onSelectAll: () => void;
  onSelectCategory: (key: string) => void;
}

export function LibraryCategoryChips({
  categories,
  total,
  allLabel,
  filterLabel,
  lang,
  activeCategory,
  onSelectAll,
  onSelectCategory,
}: Props) {
  const number = useMemo(
    () => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US"),
    [lang],
  );
  const format = (value: number) => number.format(value);
  const allActive = !activeCategory;

  return (
    <nav
      className={styles.wrap}
      aria-label={filterLabel}
      data-visual="library-category-chips"
    >
      <span className={styles.head}>
        <LibraryBig size={15} aria-hidden="true" />
        {filterLabel}
      </span>

      <div className={styles.chips}>
        <button
          type="button"
          className={`${styles.chip} ${allActive ? styles.chipOn : ""}`}
          aria-pressed={allActive}
          onClick={onSelectAll}
        >
          <span className={styles.ornament} aria-hidden="true" />
          {allLabel}
          <span className={styles.count}>{format(total)}</span>
        </button>

        {categories.map((category) => {
          const active = activeCategory === category.key;
          return (
            <button
              key={category.key}
              type="button"
              className={`${styles.chip} ${active ? styles.chipOn : ""}`}
              aria-pressed={active}
              onClick={() => onSelectCategory(category.key)}
            >
              <span className={styles.ornament} aria-hidden="true" />
              {category.label}
              <span className={styles.count}>{format(category.count)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

LibraryCategoryChips.displayName = "LibraryCategoryChips";