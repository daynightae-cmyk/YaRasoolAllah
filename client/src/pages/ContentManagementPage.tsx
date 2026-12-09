/**
 * Content Management Page — administrative surface for Islamic content.
 *
 * Reads from the real content API (/api/content/*) backed by the database
 * (Postgres when SUPABASE_DATABASE_URL is configured; MemStorage in development).
 * Honestly discloses when production persistence is unavailable.
 */
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "../contexts/LanguageContext";

type Surah = { id: number; number: number; nameAr: string; nameEn: string; ayahCount: number };
type Collection = { id: string; nameAr: string; nameEn: string; isAvailable: boolean };
type Knowledge = { id: number; titleAr: string; category: string; reviewStatus: string };
type Review = { id: number; contentType: string; contentId: string; decision: string };

export default function ContentManagementPage() {
  const { direction } = useLanguage();
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [knowledge, setKnowledge] = useState<Knowledge[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [persistence, setPersistence] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch("/api/content/surahs").then((r) => r.json()),
      fetch("/api/content/hadith/collections").then((r) => r.json()),
      fetch("/api/content/knowledge").then((r) => r.json()),
      fetch("/api/health").then((r) => r.json()),
    ])
      .then(([surahData, collData, knowData, health]) => {
        if (cancelled) return;
        setSurahs(surahData as Surah[]);
        setCollections(collData as Collection[]);
        setKnowledge(knowData as Knowledge[]);
        setPersistence((health as { persistence?: string }).persistence ?? null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل لوحة الإدارة");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reviewStatusBadge = (status: string) => {
    if (status === "verified")
      return (
        <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
          موثق
        </Badge>
      );
    if (status === "pending_review")
      return (
        <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40">
          بانتظار المراجعة
        </Badge>
      );
    return <Badge variant="secondary">{status}</Badge>;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center">
          <div className="inline-block rounded-full border-4 border-emerald-600 border-t-transparent animate-spin h-12 w-12" />
          <p className="mt-4 text-emerald-600 dark:text-emerald-400 font-amiri">
            جارٍ تحميل لوحة الإدارة…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen py-8" data-visual="content-management">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-amiri font-bold text-gray-900 dark:text-white mb-2">
            إدارة المحتوى الإسلامي
          </h1>
          <p className="text-gray-600 dark:text-gray-300">
            لوحة إدارة المحتوى والقراءات والمراجعات. البيانات تُقرأ من قاعدة البيانات
            الفعلية (PostgreSQL عند توفُّر SUPABASE_DATABASE_URL؛ ذاكرة مؤقتة في التطوير).
          </p>
          {persistence && (
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              نمط التخزين:{persistence === "postgres"
                ? " قاعدة بيانات حقيقية (Postgres)"
                : " ذاكرة مؤقتة (MemStorage — التطوير)"}
              {persistence !== "postgres" &&
                " — لا يُحفظ محتوى دائم في التطوير؛ يُعاد بناؤه عند كل تشغيل."}
            </p>
          )}
        </div>

        {error && (
          <Card className="mb-6 bg-red-50 dark:bg-red-900/20 border border-red-500/40">
            <CardContent className="p-4">
              <CardTitle className="text-red-700 dark:text-red-400">
                تعذر تحميل بعض البيانات
              </CardTitle>
              <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
            </CardContent>
          </Card>
        )}

        <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-6 mb-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-emerald-700 dark:text-emerald-400 font-amiri">
                السور
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{surahs.length}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                سورة في المصحف المحلي
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-blue-700 dark:text-blue-400 font-amiri">
                مجموعات الحديث
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{collections.length}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                مجموعة معروفة
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-purple-700 dark:text-purple-400 font-amiri">
                المعرفة الإسلامية
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{knowledge.length}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                عنصر معرفي
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-amber-700 dark:text-amber-400 font-amiri">
                المراجعات
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{reviews.length}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                مراجعة مسجلة
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="font-amiri">فهرس السور</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr>
                      <th className="px-4 py-2 text-gray-500 dark:text-gray-400">
                        #
                      </th>
                      <th className="px-4 py-2 text-gray-500 dark:text-gray-400">
                        اسم السورة
                      </th>
                      <th className="px-4 py-2 text-gray-500 dark:text-gray-400">
                        الآيات
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {surahs.map((s) => (
                      <tr
                        key={s.number}
                        className="border-t border-gray-100 dark:border-gray-800/50"
                      >
                        <td className="px-4 py-3">{s.number}</td>
                        <td className="px-4 py-3 font-amiri">{s.nameAr}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                          {s.ayahCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-amiri">مجموعات الحديث</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {collections.map((c) => (
                  <li key={c.id} className="px-4 py-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-amiri font-medium">{c.nameAr}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                          {c.nameEn}
                        </p>
                      </div>
                      <Badge variant={c.isAvailable ? "default" : "outline"}>
                        {c.isAvailable ? "متاح" : "غير متاح"}
                      </Badge>
                    </div>
                  </li>
                ))}
                {collections.length === 0 && (
                  <p className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400 text-center">
                    لا توجد مجموعات حديث متاحة حالياً.
                  </p>
                )}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="font-amiri">آخر المراجعات</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-gray-100 dark:divide-gray-800/50">
                {reviews.map((r) => (
                  <li key={`${r.contentType}-${r.contentId}`} className="px-4 py-3 text-sm">
                    <p className="font-medium">
                      {r.contentType}:{r.contentId}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {r.decision}
                    </p>
                  </li>
                ))}
                {reviews.length === 0 && (
                  <p className="px-4 py-4 text-sm text-gray-500 dark:text-gray-400 text-center">
                    لا توجد مراجعات مسجلة حالياً.
                  </p>
                )}
              </ul>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 p-6 rounded-xl border border-emerald-500/40 bg-emerald-500/10">
          <p className="font-amiri font-bold text-emerald-700 dark:text-emerald-300 mb-2">
            ملاحظة توضيحية
          </p>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            هذه لوحة إدارة محتوى أولية. العرض يُجرى من واجهة برمجة التطبيقات الحقيقية
            ({persistence === "postgres" ? "قاعدة بيانات Postgres" : "ذاكرة التطوير المؤقتة"}).
            في بيئة التطوير بدون SUPABASE_DATABASE_URL، البيانات تُحفظ في الذاكرة وتُفقد عند إعادة
            التشغيل — هذا ليس عطلاً في المنتج، بل خيار تصميم مقصود حتى تُوفَّر قاعدة بيانات
            إنتاجية.
          </p>
        </div>
      </div>
    </div>
  );
}
