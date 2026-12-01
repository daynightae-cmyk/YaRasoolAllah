import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useProgress } from "../contexts/ProgressContext";
import { useLanguage } from "../contexts/LanguageContext";
import { ISLAMIC_KNOWLEDGE_DATA, ISLAMIC_KNOWLEDGE_PENDING_REVIEW, ISLAMIC_KNOWLEDGE_PROVENANCE } from "../data/islamicKnowledgeData";
import { ALL_ISLAMIC_CONTENT, ISLAMIC_CONTENT_DISCLOSURE, IslamicContentItem } from "../data/islamicContent";
import { LegacyIcon } from "@/components/common/LegacyIcon";

interface KnowledgeItem {
  id: string;
  title: string;
  description: string;
  category: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  readTime: number;
  tags: string[];
  content: string;
  relatedTopics: string[];
  sourceIds: string[];
  reviewStatus: "pending_review" | "reviewed";
  reviewStatusRaw?: "verified" | "pending_review" | "development_sample";
  reviewNote: string;
  sourceUrl?: string;
}

export default function IslamicKnowledgePage() {
  const { updateLastVisited, completeLesson } = useProgress();
  const { direction } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedItem, setSelectedItem] = useState<KnowledgeItem | null>(null);

  useEffect(() => {
    updateLastVisited("/islamic-knowledge");
  }, [updateLastVisited]);

  const categories = [
    { id: "all", name: "الكل", icon: "category", count: 0 },
    { id: "aqeedah", name: "العقيدة", icon: "psychology", count: 0 },
    { id: "fiqh", name: "الفقه", icon: "gavel", count: 0 },
    { id: "hadith", name: "الحديث", icon: "format_quote", count: 0 },
    { id: "quran", name: "القرآن", icon: "book", count: 0 },
    { id: "seerah", name: "السيرة", icon: "compass", count: 0 },
    { id: "ethics", name: "الأخلاق والآداب", icon: "favorite", count: 0 },
    { id: "worship", name: "العبادات", icon: "pray", count: 0 },
    { id: "pillars", name: "الأركان", icon: "star", count: 0 },
    { id: "knowledge", name: "معرفة إسلامية", icon: "school", count: 0 }
  ];

  const mapToKnowledgeItem = (item: IslamicContentItem): KnowledgeItem => ({
    id: item.id,
    title: item.titleAr,
    description: item.summaryAr,
    category: item.category,
    difficulty: item.difficulty,
    readTime: item.readTimeMinutes,
    tags: item.tags,
    content: item.contentAr,
    relatedTopics: item.relatedIds,
    sourceIds: [item.source],
    reviewStatus: item.reviewStatus === "verified" ? "reviewed" : "pending_review",
    reviewStatusRaw: item.reviewStatus,
    reviewNote: item.reviewNote ?? "",
    sourceUrl: item.sourceUrl,
  });

  const verifiedItems = ALL_ISLAMIC_CONTENT.filter((i) => i.reviewStatus === "verified").map(mapToKnowledgeItem);
  const pendingItems = ISLAMIC_KNOWLEDGE_PENDING_REVIEW;
  const knowledgeItems: KnowledgeItem[] = [...verifiedItems, ...pendingItems];

  categories.forEach((category) => {
    if (category.id !== "all") {
      category.count = knowledgeItems.filter((item) => item.category === category.id).length;
    }
  });

  const disclosureNote = ISLAMIC_CONTENT_DISCLOSURE.honesty;

  // Calculate counts for each category
  categories.forEach(category => {
    if (category.id !== "all") {
      category.count = knowledgeItems.filter(item => item.category === category.id).length;
    }
  });

  const filteredItems = knowledgeItems.filter(item => {
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    const matchesSearch = !searchQuery || 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return matchesCategory && matchesSearch;
  });

  const handleItemClick = (item: KnowledgeItem) => {
    setSelectedItem(item);
    // Only reviewed material counts as a completed lesson.
    if (item.reviewStatus === "reviewed") completeLesson(`knowledge-${item.id}`);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "beginner": return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
      case "intermediate": return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400";
      case "advanced": return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
      default: return "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400";
    }
  };

  const getDifficultyText = (difficulty: string) => {
    switch (difficulty) {
      case "beginner": return "مبتدئ";
      case "intermediate": return "متوسط";
      case "advanced": return "متقدم";
      default: return difficulty;
    }
  };

  return (
    <div className="min-h-screen py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="inline-flex items-center space-x-2 rtl:space-x-reverse bg-purple-100 dark:bg-purple-900/30 px-4 py-2 rounded-full mb-6">
            <LegacyIcon name="school" className="text-purple-600 dark:text-purple-400" />
            <span className="text-sm font-medium text-purple-700 dark:text-purple-300">موسوعة المعرفة الإسلامية</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-amiri font-bold text-gray-900 dark:text-white mb-4">
            المعرفة الإسلامية الشاملة
          </h1>
          <p className="text-lg text-gray-600 dark:text-gray-300 font-inter max-w-2xl mx-auto">
            فهرس المعرفة الإسلامية الموثقة — موادّ تُعرض مع مصدرها وحالة مراجعتها بوضوح. لا يُعرض أي عنصر كحقيقة قطعية ما لم يحمل حالة "موثق · مصدر مذكور".
          </p>
        </div>

        <div className="mb-8 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-right" data-visual="islamic-knowledge-review">
          <p className="font-amiri font-bold text-amber-700 dark:text-amber-300 mb-1">حالة المحتوى</p>
          <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
            مواد منشورة بعد المراجعة: <b>{ISLAMIC_KNOWLEDGE_DATA.length}</b> · مسودات موروثة بانتظار
            المراجعة: <b>{ISLAMIC_KNOWLEDGE_PENDING_REVIEW.length}</b> · {ISLAMIC_KNOWLEDGE_PROVENANCE.note}
          </p>
        </div>

        {/* Search and Filter */}
        <Card className="mb-8">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="flex-1 relative">
                <Input
                  placeholder="ابحث في المعرفة الإسلامية..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full ${direction === "rtl" ? "text-right pr-12" : "text-left pl-12"}`}
                />
                <LegacyIcon
                  name="search"
                  className={`absolute ${direction === "rtl" ? "right-4" : "left-4"} top-1/2 -translate-y-1/2 text-gray-400`}
                />
              </div>
              <Button className="bg-emerald-600 hover:bg-emerald-700 shrink-0">
                <LegacyIcon name="search" className="mr-2 rtl:ml-2" />
                بحث
              </Button>
            </div>

            {/* Quick Search Tags */}
            <div className="flex flex-wrap gap-2">
              {["العقيدة", "الصلاة", "الزكاة", "الحج", "الأخلاق", "السيرة"].map((tag) => (
                <Button
                  key={tag}
                  variant="outline"
                  size="sm"
                  onClick={() => setSearchQuery(tag)}
                  className="text-emerald-600 dark:text-emerald-400"
                >
                  {tag}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Categories */}
        <div className="grid md:grid-cols-3 lg:grid-cols-4 gap-4 mb-8">
          {categories.map((category) => (
            <Button
              key={category.id}
              variant={selectedCategory === category.id ? "default" : "outline"}
              onClick={() => setSelectedCategory(category.id)}
              className={`h-auto p-4 ${
                selectedCategory === category.id 
                  ? "bg-emerald-600 text-white" 
                  : "text-emerald-600 dark:text-emerald-400"
              }`}
            >
              <div className="text-center w-full">
                <LegacyIcon name={category.icon} className="text-2xl mb-2 block" />
                <span className="font-amiri text-sm block">{category.name}</span>
                <Badge variant="secondary" className="mt-1 text-xs">
                  {category.count}
                </Badge>
              </div>
            </Button>
          ))}
        </div>

        {/* Knowledge Cards Grid */}
        {!selectedItem ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => (
              <Card 
                key={item.id} 
                className="cursor-pointer card-hover"
                onClick={() => handleItemClick(item)}
              >
                <CardHeader>
                  <CardTitle className="font-amiri text-lg leading-relaxed">
                    {item.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-600 dark:text-gray-300 font-inter mb-4 leading-relaxed">
                    {item.description}
                  </p>
                  
                  <div className="flex flex-wrap gap-2 mb-4">
                    <Badge className={getDifficultyColor(item.difficulty)}>
                      {getDifficultyText(item.difficulty)}
                    </Badge>
                    <Badge variant="outline" className="text-emerald-600">
                      {item.readTime} دقيقة
                    </Badge>
                    {item.reviewStatusRaw === "verified" ? (
                      <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        موثق · مصدر مذكور
                      </Badge>
                    ) : (
                      <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40">
                        مسودة · بانتظار المراجعة
                      </Badge>
                    )}
                    {item.sourceUrl ? (
                      <a
                        href={item.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs underline underline-offset-4 text-emerald-600 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300"
                      >
                        〈مصدر〉
                      </a>
                    ) : null}
                  </div>
                  
                  <div className="flex flex-wrap gap-1 mb-4">
                    {item.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                    {item.tags.length > 3 && (
                      <Badge variant="secondary" className="text-xs">
                        +{item.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 rtl:space-x-reverse text-sm text-gray-500">
                      <LegacyIcon name="schedule" className="text-sm" />
                      <span>{item.readTime} دقائق</span>
                    </div>
                    <LegacyIcon name="arrow_forward" className="text-emerald-600 dark:text-emerald-400" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          /* Selected Item Detail View */
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between mb-4">
                  <Button
                    variant="outline"
                    onClick={() => setSelectedItem(null)}
                    className="text-emerald-600"
                  >
                    <LegacyIcon name="arrow_back" className="mr-2 rtl:ml-2" />
                    العودة للقائمة
                  </Button>
                  
                  <div className="flex gap-2">
                    <Badge className={getDifficultyColor(selectedItem.difficulty)}>
                      {getDifficultyText(selectedItem.difficulty)}
                    </Badge>
                    <Badge variant="outline" className="text-emerald-600">
                      {selectedItem.readTime} دقيقة
                    </Badge>
                  </div>
                </div>
                
                <CardTitle className="text-2xl md:text-3xl font-amiri text-emerald-700 dark:text-emerald-400 mb-4">
                  {selectedItem.title}
                </CardTitle>
                
                <p className="text-lg text-gray-600 dark:text-gray-300 font-inter leading-relaxed">
                  {selectedItem.description}
                </p>
                
                <div className="flex flex-wrap gap-2 mt-4">
                  {selectedItem.tags.map((tag) => (
                    <Badge key={tag} variant="secondary">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </CardHeader>
              
              <CardContent>
                {selectedItem.reviewStatus === "pending_review" ? (
                  <div className="mb-6 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
                    <p className="font-amiri font-bold text-amber-700 dark:text-amber-300 mb-1">
                      مسودة بانتظار المراجعة — ليست مادة منشورة
                    </p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                      {selectedItem.reviewNote}
                    </p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mt-2">
                      المصادر المرتبطة:{" "}
                      {selectedItem.sourceIds.length
                        ? selectedItem.sourceIds.join(" · ")
                        : "لا مصادر مرتبطة حتى الآن."}
                    </p>
                  </div>
                ) : null}

                <div className="prose prose-lg max-w-none dark:prose-invert">
                  <div className="font-amiri text-lg leading-relaxed text-gray-900 dark:text-white whitespace-pre-line">
                    {selectedItem.content}
                  </div>
                </div>
                
                {/* Related Topics */}
                {selectedItem.relatedTopics.length > 0 && (
                  <div className="mt-8 p-6 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg">
                    <h3 className="text-lg font-amiri font-bold text-emerald-700 dark:text-emerald-400 mb-4">
                      مواضيع ذات صلة
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedItem.relatedTopics.map((topic) => (
                        <Button
                          key={topic}
                          variant="outline"
                          size="sm"
                          className="text-emerald-600 dark:text-emerald-400"
                        >
                          {topic}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Action Buttons */}
                <div className="flex flex-wrap gap-4 justify-center mt-8 pt-6 border-t border-gray-200 dark:border-gray-700">
                  <Button className="bg-emerald-600 hover:bg-emerald-700">
                    <LegacyIcon name="bookmark_add" className="mr-2 rtl:ml-2" />
                    حفظ
                  </Button>
                  <Button variant="outline">
                    <LegacyIcon name="share" className="mr-2 rtl:ml-2" />
                    مشاركة
                  </Button>
                  <Button variant="outline" className="text-purple-600 border-purple-200">
                    <LegacyIcon name="quiz" className="mr-2 rtl:ml-2" />
                    اختبار الفهم
                  </Button>
                  <Button variant="outline">
                    <LegacyIcon name="print" className="mr-2 rtl:ml-2" />
                    طباعة
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Quick Links to Related Pages */}
        <Card className="mt-8 bg-gradient-to-r from-emerald-100 to-blue-100 dark:from-emerald-900/30 dark:to-blue-900/30">
          <CardContent className="p-6">
            <h3 className="text-lg font-amiri font-bold text-gray-900 dark:text-white mb-4 text-center">
              اكتشف المزيد من المعرفة الإسلامية
            </h3>
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Link href="/five-pillars" asChild>
                <Button variant="outline" className="w-full h-auto p-4">
                  <div className="text-center">
                    <LegacyIcon name="temple_buddhist" className="text-2xl mb-2 block text-emerald-600" />
                    <span className="font-amiri text-sm">أركان الإسلام</span>
                  </div>
                </Button>
              </Link>
              
              <Link href="/women-in-islam" asChild>
                <Button variant="outline" className="w-full h-auto p-4">
                  <div className="text-center">
                    <LegacyIcon name="female" className="text-2xl mb-2 block text-purple-600" />
                    <span className="font-amiri text-sm">المرأة في الإسلام</span>
                  </div>
                </Button>
              </Link>
              
              <Link href="/seerah" asChild>
                <Button variant="outline" className="w-full h-auto p-4">
                  <div className="text-center">
                    <LegacyIcon name="account_circle" className="text-2xl mb-2 block text-gold-600" />
                    <span className="font-amiri text-sm">السيرة النبوية</span>
                  </div>
                </Button>
              </Link>
              
              <Link href="/ai-assistant" asChild>
                <Button variant="outline" className="w-full h-auto p-4">
                  <div className="text-center">
                    <LegacyIcon name="psychology" className="text-2xl mb-2 block text-blue-600" />
                    <span className="font-amiri text-sm">المساعد الذكي</span>
                  </div>
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
