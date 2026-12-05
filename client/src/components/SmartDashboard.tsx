/**
 * SmartDashboard — honest local activity panel.
 *
 * Everything shown here is derived from the on-device institution store
 * (visits, reading progress, favorites, notes, tasbih). No server metrics,
 * no fabricated totals, no simulated real-time increments, no gamification
 * scores — a fresh device honestly shows zeros and an empty state.
 */
import { Link } from "wouter";
import { Activity, BookOpen, Globe, Heart, Bookmark, MapPin, Compass, Library, Settings, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTheme } from "./ThemeProvider";
import { useInstitution } from "@/visual-golden/lib/institution/store";
import { workspaceContext } from "@/visual-golden/lib/institution/workspace";
import { cn } from "@/lib/utils";

interface DashboardProps {
  className?: string;
}

export default function SmartDashboard({ className }: DashboardProps) {
  const { mode } = useTheme();

  const visits = useInstitution((s) => s.visits);
  const recentPaths = useInstitution((s) => s.recentPaths);
  const readingProgress = useInstitution((s) => s.readingProgress);
  const favorites = useInstitution((s) => s.favorites);
  const notes = useInstitution((s) => s.notes);
  const tasbih = useInstitution((s) => s.tasbih);

  const totalVisits = Object.values(visits).reduce((sum, n) => sum + n, 0);
  const uniquePages = Object.keys(visits).length;
  const savedItems = favorites.length + notes.length;

  const stats = [
    {
      label: "إجمالي الزيارات",
      value: totalVisits.toLocaleString("ar"),
      icon: <Activity className="w-6 h-6" />,
      color: "from-blue-500 to-indigo-600",
    },
    {
      label: "صفحات مُكتشفة",
      value: uniquePages.toLocaleString("ar"),
      icon: <Globe className="w-6 h-6" />,
      color: "from-emerald-500 to-green-600",
    },
    {
      label: "أعمال قراءة مسجّلة",
      value: readingProgress.length.toLocaleString("ar"),
      icon: <BookOpen className="w-6 h-6" />,
      color: "from-purple-500 to-pink-600",
    },
    {
      label: "تسبيح ومفضلات وملاحظات",
      value: (tasbih.count + savedItems).toLocaleString("ar"),
      icon: <Heart className="w-6 h-6" />,
      color: "from-amber-500 to-yellow-600",
    },
  ];

  const quickActions = [
    { to: "/quran", icon: <Compass className="w-5 h-5" />, label: "القرآن الكريم", color: "from-emerald-500 to-green-600" },
    { to: "/seerah", icon: <Sparkles className="w-5 h-5" />, label: "السيرة النبوية", color: "from-blue-500 to-indigo-600" },
    { to: "/library", icon: <Library className="w-5 h-5" />, label: "المكتبة", color: "from-purple-500 to-violet-600" },
    { to: "/bab-alsamaa-settings", icon: <Settings className="w-5 h-5" />, label: "الإعدادات", color: "from-gray-500 to-gray-600" },
  ];

  const recent = recentPaths.slice(0, 6).map((path) => ({
    path,
    count: visits[path] ?? 1,
    title: workspaceContext(path).titleAr,
  }));

  return (
    <div
      className={cn(
        "space-y-6 p-6 rounded-3xl border-2 transition-all duration-700",
        mode === "heaven"
          ? "bg-gradient-to-br from-purple-900/20 via-blue-900/20 to-indigo-900/20 border-white/20 backdrop-blur-xl"
          : "bg-gradient-to-br from-white/80 to-blue-50/80 border-gray-200 backdrop-blur-sm",
        className,
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2
            className={cn(
              "text-3xl font-amiri font-bold transition-colors duration-700",
              mode === "heaven" ? "text-white" : "text-gray-800",
            )}
          >
            📊 نشاطك المحلي
          </h2>
          <p
            className={cn(
              "text-lg font-inter transition-colors duration-700",
              mode === "heaven" ? "text-white/80" : "text-gray-600",
            )}
          >
            كل الأرقام هنا قراءات محلية على هذا الجهاز فقط — لا إحصائيات خوادم ولا أرقام معلنة
          </p>
        </div>
        <Badge
          className={cn(
            "text-xs",
            mode === "heaven" ? "bg-white/10 text-white/80 border-white/20" : "bg-gray-100 text-gray-600",
          )}
        >
          محلي 100%
        </Badge>
      </div>

      {/* Quick Stats Grid — real counters, no trend badges */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className={cn(
              "transition-all duration-300 hover:scale-105",
              mode === "heaven" ? "bg-white/10 border-white/20" : "bg-white border-gray-200",
            )}
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <div className={cn("p-2 rounded-xl", `bg-gradient-to-r ${stat.color}`)}>
                  <div className="text-white">{stat.icon}</div>
                </div>
              </div>
              <div
                className={cn(
                  "text-2xl font-bold font-amiri mb-1",
                  mode === "heaven" ? "text-white" : "text-gray-800",
                )}
              >
                {stat.value}
              </div>
              <div
                className={cn(
                  "text-sm font-inter",
                  mode === "heaven" ? "text-white/70" : "text-gray-600",
                )}
              >
                {stat.label}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent pages — real visit log */}
      <Card
        className={cn(
          "transition-all duration-700",
          mode === "heaven" ? "bg-white/10 border-white/20" : "bg-white border-gray-200",
        )}
      >
        <CardHeader className="pb-4">
          <CardTitle
            className={cn(
              "flex items-center gap-3 text-lg font-amiri",
              mode === "heaven" ? "text-white" : "text-gray-800",
            )}
          >
            <MapPin className="w-6 h-6 text-blue-500" />
            آخر الصفحات التي زرتها
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p
              className={cn(
                "text-sm font-inter",
                mode === "heaven" ? "text-white/70" : "text-gray-600",
              )}
            >
              لا يوجد نشاط مسجّل بعد على هذا الجهاز — تصفّح المنصة من أي جناح وسيُسجَّل هنا تلقائيًا.
            </p>
          ) : (
            <div className="grid md:grid-cols-2 gap-3">
              {recent.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-xl transition-all duration-300 hover:scale-[1.02]",
                    mode === "heaven"
                      ? "bg-white/5 hover:bg-white/10"
                      : "bg-gray-50 hover:bg-gray-100",
                  )}
                >
                  <div
                    className={cn(
                      "p-2 rounded-lg",
                      mode === "heaven" ? "bg-white/10 text-white" : "bg-blue-100 text-blue-600",
                    )}
                  >
                    <Bookmark className="w-4 h-4" />
                  </div>
                  <div className="flex-1">
                    <div
                      className={cn(
                        "font-amiri font-medium text-sm",
                        mode === "heaven" ? "text-white" : "text-gray-800",
                      )}
                    >
                      {item.title}
                    </div>
                    <div
                      className={cn(
                        "text-xs",
                        mode === "heaven" ? "text-white/70" : "text-gray-600",
                      )}
                    >
                      {item.path}
                    </div>
                  </div>
                  <Badge className="bg-blue-100 text-blue-700 text-xs">
                    {item.count.toLocaleString("ar")} زيارة
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions — real navigation */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {quickActions.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className={cn(
              "h-16 flex flex-col items-center justify-center gap-2 rounded-xl border transition-all duration-300 hover:scale-105",
              mode === "heaven"
                ? "border-white/30 text-white hover:bg-white/20"
                : "border-gray-200 hover:bg-gray-50",
            )}
          >
            <div className={cn("p-2 rounded-lg", `bg-gradient-to-r ${action.color}`)}>
              <div className="text-white">{action.icon}</div>
            </div>
            <span className="text-sm font-amiri">{action.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
