import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.page} dir="rtl" lang="ar">
      <div className={styles.stars} aria-hidden="true" />
      <section className={styles.card} aria-labelledby="not-found-title">
        <svg viewBox="0 0 120 120" className={styles.compass} aria-hidden="true">
          <defs>
            <linearGradient id="nfCopper" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f0b268" />
              <stop offset="1" stopColor="#c47b3d" />
            </linearGradient>
          </defs>
          <circle cx="60" cy="60" r="50" fill="none" stroke="url(#nfCopper)" strokeWidth="2" opacity="0.7" />
          <circle cx="60" cy="60" r="41" fill="none" stroke="url(#nfCopper)" strokeWidth="1" opacity="0.35" />
          <g className={styles.needle}>
            <path d="M60 20 L70 60 L60 100 L50 60 Z" fill="url(#nfCopper)" />
            <path d="M20 60 L60 50 L100 60 L60 70 Z" fill="#f3e7c8" opacity="0.4" />
          </g>
          <circle cx="60" cy="60" r="5" fill="#f3e7c8" />
        </svg>
        <p className={styles.kicker}>بوابة النور</p>
        <h1 id="not-found-title" className={styles.title}>ضلّت القافلة الطريق</h1>
        <p className={styles.body}>
          المسار الذي سلكته لا يقود إلى باب من أبواب الصرح. ربما تغيّر الدرب أو كُتب العنوان بغير قصد؛
          البوصلة معك، ولنعُد بك إلى بوابة النور.
        </p>
        <Button asChild className={`font-cairo ${styles.cta}`}>
          <Link href="/">العودة إلى بوابة النور</Link>
        </Button>
      </section>
    </main>
  );
}
