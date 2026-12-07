import { useMemo } from "react";
import { ArrowUpRight, Layers } from "lucide-react";
import styles from "./LibraryCollections.module.css";

/**
 * "Selected collections" — real subject branches, not invented encyclopedias.
 *
 * Each card is one `subcategory` value that already exists in the loaded
 * catalog, together with the number of catalogued works filed under it. The
 * parent domain is the category that holds most of those works and comes from
 * the same rows. Choosing a card filters the shelves by that real subcategory,
 * so every card opens content that is actually in the catalog.
 */
export interface LibraryCollectionCard {
  subcategory: string;
  count: number;
  parentLabel: string;
}

interface Props {
  collections: LibraryCollectionCard[];
  lang: "ar" | "en";
  eyebrow: string;
  title: string;
  body: string;
  unit: string;
  action: string;
  onExplore: (subcategory: string) => void;
}

export function LibraryCollections({
  collections,
  lang,
  eyebrow,
  title,
  body,
  unit,
  action,
  onExplore,
}: Props) {
  const number = useMemo(
    () => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US"),
    [lang],
  );

  if (!collections.length) return null;

  return (
    <section
      className={styles.wrap}
      aria-labelledby="library-collections-title"
      data-visual="library-collections"
    >
      <header className={styles.head}>
        <p className={styles.eyebrow}>
          <Layers size={13} aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 id="library-collections-title">{title}</h2>
        <p className={styles.body}>{body}</p>
      </header>

      <ul className={styles.grid}>
        {collections.map((collection) => (
          <li key={collection.subcategory}>
            <button
              type="button"
              className={styles.card}
              onClick={() => onExplore(collection.subcategory)}
              aria-label={`${action}: ${collection.subcategory} — ${number.format(collection.count)} ${unit}`}
            >
              <span className={styles.cardTop}>
                <strong className={styles.name}>{collection.subcategory}</strong>
                <ArrowUpRight
                  className={styles.arrow}
                  size={15}
                  aria-hidden="true"
                />
              </span>
              <span className={styles.count}>
                <b>{number.format(collection.count)}</b> {unit}
              </span>
              <span className={styles.parent}>{collection.parentLabel}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

LibraryCollections.displayName = "LibraryCollections";