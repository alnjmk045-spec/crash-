CREATE TABLE IF NOT EXISTS "JobOpening" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "requirements" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JobOpening_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "JobOpening_slug_key" ON "JobOpening"("slug");
CREATE INDEX IF NOT EXISTS "JobOpening_active_sortOrder_idx" ON "JobOpening"("active", "sortOrder");

CREATE TABLE IF NOT EXISTS "HiringApplication" (
  "id" TEXT NOT NULL,
  "jobId" TEXT,
  "jobTitle" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "age" INTEGER NOT NULL,
  "phone" TEXT NOT NULL,
  "experience" TEXT NOT NULL,
  "cvUrl" TEXT,
  "userId" TEXT,
  "telegramId" TEXT,
  "telegramUsername" TEXT,
  "status" TEXT NOT NULL DEFAULT 'NEW',
  "hrNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HiringApplication_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "HiringApplication_status_createdAt_idx" ON "HiringApplication"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "HiringApplication_jobId_idx" ON "HiringApplication"("jobId");
CREATE INDEX IF NOT EXISTS "HiringApplication_telegramId_createdAt_idx" ON "HiringApplication"("telegramId", "createdAt");

-- Guided apply flow state in the Telegram bot (one row per Telegram user, removed on submit or cancel).
CREATE TABLE IF NOT EXISTS "HiringSession" (
  "telegramId" TEXT NOT NULL,
  "step" TEXT NOT NULL,
  "jobId" TEXT,
  "data" JSONB NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HiringSession_pkey" PRIMARY KEY ("telegramId")
);

-- Seed: the 13 staff departments from the recruitment ad. Safe to re-run.
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_administrator','administrator','مدير النظام','administrator','الإشراف على سير العمل اليومي في المنصة ومتابعة الأقسام وحل المشكلات التشغيلية وضمان جودة الخدمة.','خبرة سابقة في إدارة فرق أو مشاريع رقمية
قدرة على اتخاذ القرار والعمل تحت الضغط
إتقان اللغة العربية كتابةً وتحدثًا
الالتزام بمواعيد الدوام المحددة',true,0) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_hr_manager','hr-manager','مدير الموارد البشرية','hr_manager','استقبال طلبات التوظيف وفرزها، ومتابعة حضور الموظفين وجداول العمل، ودعم الفريق وتنظيم التقارير اليومية.','خبرة في التوظيف أو شؤون الموظفين
مهارات تواصل وتنظيم ممتازة
التعامل بسرية مع بيانات المتقدمين
الالتزام بمواعيد الدوام المحددة',true,1) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_technical_support','technical-support','الدعم الفني','technical_support','مساعدة المستخدمين في المشكلات التقنية داخل المنصة والتطبيق، وتتبع الأعطال وتصعيدها للقسم المختص.','فهم جيد لأساسيات المواقع والتطبيقات
صبر وأسلوب راقٍ في الحوار
سرعة في كتابة الردود بالعربية
الالتزام بمواعيد الدوام المحددة',true,2) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_cybersecurity','cybersecurity','الأمن السيبراني','cybersecurity','مراقبة سلامة الحسابات والمنصة، ومراجعة سجلات الدخول والعمليات المشبوهة، واقتراح إجراءات الحماية.','معرفة بأساسيات أمن المعلومات
دقة وانتباه للتفاصيل
التزام تام بسرية البيانات
الالتزام بمواعيد الدوام المحددة',true,3) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_user_management','user-management','إدارة المستخدمين','user_management','متابعة حسابات المستخدمين والتحقق منها، والتعامل مع الحسابات المخالفة وفق قواعد المنصة.','نزاهة وحياد في اتخاذ القرار
دقة في مراجعة البيانات
قدرة على كتابة ملاحظات واضحة
الالتزام بمواعيد الدوام المحددة',true,4) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_content_review','content-review','مراجعة المحتوى','content_review','مراجعة الفيديوهات والتعليقات والبلاغات والتأكد من التزامها بقواعد المجتمع.','ذوق جيد وفهم لقواعد المحتوى
قدرة على المراجعة السريعة والدقيقة
التزام بالمعايير دون تحيز
الالتزام بمواعيد الدوام المحددة',true,5) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_customer_support','customer-support','خدمة العملاء','customer_support','الرد على استفسارات المستخدمين عبر تذاكر الدعم والمحادثة وإبقاء المستخدم على اطلاع حتى حل المشكلة.','أسلوب لبق ومهارات تواصل جيدة
سرعة وتنظيم في الرد
إتقان العربية كتابةً
الالتزام بمواعيد الدوام المحددة',true,6) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_ads_management','ads-management','إدارة الإعلانات','ads_management','مراجعة الحملات الإعلانية المقدمة للمنصة ومتابعة جودتها وتوافقها مع سياسات الإعلان.','فهم لأساسيات التسويق الرقمي
دقة في المراجعة
مهارات تواصل مع المعلنين
الالتزام بمواعيد الدوام المحددة',true,7) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_creator_management','creator-management','إدارة صناع المحتوى','creator_management','دعم صناع المحتوى ومتابعة برنامجهم وتوجيههم لتحسين جودة ما ينشرونه.','خبرة أو اهتمام بصناعة المحتوى
مهارات تواصل وتحفيز
قدرة على تقديم ملاحظات بنّاءة
الالتزام بمواعيد الدوام المحددة',true,8) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_games_management','games-management','إدارة الألعاب','games_management','متابعة الألعاب والتحديات داخل المنصة، والتأكد من سلامة سيرها وإبلاغ الفريق بأي خلل.','اهتمام بالألعاب الإلكترونية
قدرة على اختبار الألعاب وملاحظة الأخطاء
التزام بالتقارير الدورية
الالتزام بمواعيد الدوام المحددة',true,9) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_finance_review','finance-review','المراجعة المالية','finance_review','مراجعة التقارير والعمليات الداخلية وفق الإجراءات المعتمدة، والتأكد من دقتها واكتمال مستنداتها.','دقة عالية وأمانة
قدرة على تنظيم الملفات والتقارير
التزام بالسرية
الالتزام بمواعيد الدوام المحددة',true,10) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_management_supervisor','management-supervisor','مشرف الإدارة','management_supervisor','متابعة أداء الموظفين وحضورهم وجداول الدوام، ورفع تقارير الإشراف للإدارة العليا.','خبرة في الإشراف أو القيادة
قدرة على المتابعة والتقييم العادل
مهارات تنظيم وتواصل
الالتزام بمواعيد الدوام المحددة',true,11) ON CONFLICT ("slug") DO NOTHING;
INSERT INTO "JobOpening" ("id","slug","title","department","description","requirements","active","sortOrder") VALUES ('job_operations','operations','المهام والتشغيل','operations','تنسيق المهام اليومية بين الأقسام وإرسال الإشعارات التشغيلية ومتابعة تنفيذ الخطط.','قدرة على التنظيم وإدارة الوقت
متابعة دقيقة للمهام
مهارات تواصل جيدة
الالتزام بمواعيد الدوام المحددة',true,12) ON CONFLICT ("slug") DO NOTHING;

-- hiring.manage for existing management supervisors only (permission lists are copied at account creation). Root has every permission.
UPDATE "StaffMember"
SET permissions = array_append(permissions, 'hiring.manage')
WHERE department = 'management_supervisor'
  AND NOT ('hiring.manage' = ANY(permissions));
