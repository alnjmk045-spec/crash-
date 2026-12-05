/**
 * Empty states and error states for every ORACLE screen, in Arabic and English.
 *
 * Kareem opens these pages on a fresh platform, so the first thing he sees is
 * an empty state, not a filled one. Each screen therefore says, in both
 * languages: what this screen is for, why it is empty right now, and what to do
 * next. No screen is allowed to show a blank panel or a bare "no data".
 *
 * These strings live here (not inline in the pages) so a test can hold every
 * screen to the same standard: Arabic and English both present, an action that
 * points at a real page, and no screen silently missing.
 */

export type StateCopy = {
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  /** Optional short "what this is" bullets, shown in both languages. */
  bulletsAr?: string[];
  bulletsEn?: string[];
  /** Optional primary next step. Href must be a real page in this app. */
  action?: { href: string; labelAr: string; labelEn: string };
  /** Optional secondary hint (timing, what refreshes, what is not happening). */
  hintAr?: string;
  hintEn?: string;
};

export type ScreenKey =
  | 'chat'
  | 'conversations'
  | 'knowledge'
  | 'analyse'
  | 'monitor'
  | 'settings'
  | 'proposals';

/** What a screen shows before there is any data at all. */
export const EMPTY_STATES: Record<ScreenKey, StateCopy> = {
  chat: {
    titleAr: 'لسه محدش سأل ORACLE أي حاجة',
    titleEn: 'Nobody has asked ORACLE anything yet',
    bodyAr:
      'المساعد بيجاوب من قاعدة المعرفة، من مركز المساعدة، ومن أرقام المنصة الحقيقية، وكل إجابة بتقول مصادرها. أول سؤال بيتسجل في سجل المحادثات، ومحدش بيشوفه غير اللي له صلاحية.',
    bodyEn:
      'Answers come from the knowledge base, the help centre and real platform numbers, and every answer lists its sources. The first question is saved in the conversation log, visible only to staff with permission.',
    bulletsAr: [
      'اسأل عن النقاط، تحويل الرصيد، مستويات VIP، الشيفتات، أو أي خدمة في المنصة.',
      'لو السؤال محتاج تدخل بشري، المساعد بيقترح تحويل لمختص وبيعمل تذكرة حقيقية لما تضغط.',
      'أي إجراء حساس بيتحوّل لاقتراح محتاج موافقة، المساعد مبيغيّرش رصيد ومبينفّذش حاجة بنفسه.'
    ],
    bulletsEn: [
      'Ask about points, balance transfers, VIP tiers, shifts, or any service on the platform.',
      'When a question needs a person, the assistant offers a handoff and opens a real ticket only when you click it.',
      'Any sensitive action becomes a proposal that needs approval. The assistant never moves a balance or performs an action itself.'
    ],
    hintAr: 'مفيش حد لسه استخدم الصفحة دي. جرّب أحد الأسئلة تحت عشان تشوف شكل الإجابة ومصادرها.',
    hintEn: 'Nobody has used this page yet. Try one of the questions below to see how an answer and its sources look.'
  },

  conversations: {
    titleAr: 'مفيش محادثات محفوظة',
    titleEn: 'No saved conversations',
    bodyAr: 'أول سؤال في صفحة المساعد بيتسجل هنا تلقائيًا، بجمهوره ووقته وعدد رسائله.',
    bodyEn: 'The first question asked on the assistant page is saved here automatically, with its audience, time and message count.',
    action: { href: '/admin/oracle', labelAr: 'افتح المساعد', labelEn: 'Open the assistant' }
  },

  knowledge: {
    titleAr: 'قاعدة المعرفة فاضية',
    titleEn: 'The knowledge base is empty',
    bodyAr:
      'ORACLE بيجاوب من قواعد المنصة ومركز المساعدة حتى لو القاعدة دي فاضية، لكن التفاصيل اللي بتتسأل كتير مكانها هنا. ضيف أول مدخل من اليمين وحدد مين يشوفه.',
    bodyEn:
      'ORACLE still answers from the platform rules and the help centre when this base is empty, but the details people ask about most belong here. Add the first entry on the right and choose who can see it.',
    hintAr: 'المدخلات اللي بتتكتب هنا بتدخل إجابات المساعد فورًا. المحتوى الجاي من الكود أو من مركز المساعدة بيتعدّل من مصدره.',
    hintEn: 'Entries written here go into the assistant’s answers immediately. Content that comes from code or the help centre is edited at its source.'
  },

  analyse: {
    titleAr: 'لسه مفيش تحليل',
    titleEn: 'No analysis yet',
    bodyAr:
      'اختار واحدة من الأربعة فوق. كل تحليل بيقرأ من قاعدة البيانات وقت ما تشغّله وبيوريك أرقامه؛ والفقرة اللي النموذج بيكتبها بتظهر لوحدها لو فيه مزوّد مُعد.',
    bodyEn:
      'Pick one of the four above. Each analysis reads the database when you run it and shows its numbers; the paragraph a model writes appears separately, and only when a provider is configured.',
    bulletsAr: [
      'تحليل البلاغات: الأعداد، الأسباب، وأقدم بلاغ مفتوح.',
      'تحليل الأداء: حمل كل موظف، اللي اتحل، التقييم، والحضور.',
      'الفحص التقني: قاعدة البيانات، مزودو الخدمة، تيليجرام، ومزوّد الذكاء الاصطناعي.',
      'توزيع المهام: التذاكر بدون مسؤول واقتراح أقل موظف حملًا، اقتراح فقط، مفيش إسناد تلقائي.'
    ],
    bulletsEn: [
      'Report analysis: counts, reasons, and the oldest open report.',
      'Performance analysis: each staff member’s load, resolutions, rating and attendance.',
      'Technical check: database, service providers, Telegram, and the AI provider.',
      'Task distribution: unassigned tickets and the least-loaded person. A suggestion only, never an automatic assignment.'
    ]
  },

  monitor: {
    titleAr: 'فترة هادية، مفيش استخدام مسجّل',
    titleEn: 'A quiet stretch, no usage recorded',
    bodyAr:
      'مفيش محادثات ولا إجابات في المدة دي. الأرقام بتتحرك أول ما حد يسأل ORACLE. لو متوقع استخدام ومفيش حاجة مسجّلة، شوف صفحة الإعدادات: من غير مفتاح مزوّد المساعد بيجاوب من قاعدة المعرفة بس.',
    bodyEn:
      'No conversations and no answers in this window. The numbers move as soon as someone asks ORACLE. If you expected usage and see none, check settings: without a provider key the assistant answers from the knowledge base only.',
    action: { href: '/admin/oracle/settings', labelAr: 'افتح الإعدادات', labelEn: 'Open settings' },
    hintAr: 'اللوحة بتتحسب كل ما الصفحة تفتح، مفيش تحديث تلقائي في الخلفية.',
    hintEn: 'The board is computed each time the page opens. Nothing refreshes in the background.'
  },

  settings: {
    titleAr: 'مفيش مزوّد ذكاء اصطناعي مُعد',
    titleEn: 'No AI provider is configured',
    bodyAr:
      'ORACLE شغّال، لكنه بيجاوب من قاعدة المعرفة ومركز المساعدة بس، والترجمة بتقول إنها غير متاحة. مفيش إجابة ملفّقة بديلة ومفيش إجراء بيتنفّذ.',
    bodyEn:
      'ORACLE works, but it answers from the knowledge base and the help centre only, and translation says it is unavailable. There is no invented fallback answer and nothing gets performed.',
    action: { href: '/admin/ai', labelAr: 'افتح إعداد Fortress AI', labelEn: 'Open Fortress AI settings' },
    hintAr: 'الترجمة والتلخيص اللي بيكتبهم نموذج بيشتغلوا بس لما يكون فيه مزوّد مُعد. باقي المساعد شغّال من غير مفتاح.',
    hintEn: 'Translation and model-written summaries work only when a provider is configured. The rest of the assistant works without a key.'
  },

  proposals: {
    titleAr: 'مفيش اقتراحات بعد',
    titleEn: 'No proposals yet',
    bodyAr:
      'الاقتراح بيتسجل لما تطلب من ORACLE إجراء حساس، زي تغيير رصيد أو اعتماد صرف. الموافقة بتسجّل القرار بس، والتنفيذ بيتم في صفحته الحقيقية.',
    bodyEn:
      'A proposal appears when you ask ORACLE for something sensitive, such as a balance change or a payout decision. Approving records the decision only; the change is made on its real page.',
    action: { href: '/admin/oracle', labelAr: 'افتح المساعد', labelEn: 'Open the assistant' }
  }
};

/** What a screen shows when its own data failed to load. */
export const ERROR_STATES: Record<ScreenKey, StateCopy> = {
  chat: {
    titleAr: 'مش قادرين نحمّل حالة المساعد',
    titleEn: 'We could not load the assistant’s status',
    bodyAr: 'الصفحة مفتوحة، لكن السؤال مش هيتبعت لحد ما الحالة ترجع. جرّب تاني، ولو فضلت واقفة، شوف إعداد مزوّد الذكاء الاصطناعي.',
    bodyEn: 'The page is open, but a question cannot be sent until the status loads. Try again; if it stays stuck, check the AI provider settings.',
    action: { href: '/admin/oracle/settings', labelAr: 'الإعدادات', labelEn: 'Settings' }
  },

  conversations: {
    titleAr: 'تعذّر تحميل المحادثات',
    titleEn: 'Could not load conversations',
    bodyAr: 'مفيش محادثة اتحمّلت، فمفيش حاجة بتتعرض. المحادثات المحفوظة مش ضايعة، دي قراءة فشلت.',
    bodyEn: 'No conversation loaded, so nothing is shown. Saved conversations are not lost; this was a failed read.',
    hintAr: 'لو الفشل متكرر، شوف لوحة المتابعة وصفحة الإعدادات.',
    hintEn: 'If it keeps failing, check the monitor board and the settings page.'
  },

  knowledge: {
    titleAr: 'تعذّر تحميل قاعدة المعرفة',
    titleEn: 'Could not load the knowledge base',
    bodyAr: 'الإجابات اللي المساعد بيستخدمها موجودة، بس الصفحة مش قادرة تقراها دلوقتي. الإضافة من اليمين كمان مش هتشتغل لحد ما التحميل يرجع.',
    bodyEn: 'The entries the assistant uses still exist, but this page cannot read them right now. Adding an entry on the right will not work until loading recovers.'
  },

  analyse: {
    titleAr: 'التحليل ما اشتغلش',
    titleEn: 'The analysis did not run',
    bodyAr: 'مفيش أرقام اتحسبت، فمفيش حاجة بتتعرض. الأرقام بتيجي من قاعدة البيانات مباشرة، فالفشل غالبًا قراءة مش حساب.',
    bodyEn: 'No numbers were computed, so nothing is shown. The figures come straight from the database, so this is usually a failed read rather than a failed calculation.',
    hintAr: 'جرّب تاني. لو فشل تاني، شوف الفحص التقني في نفس الصفحة.',
    hintEn: 'Try again. If it fails twice, run the technical check on this same page.'
  },

  monitor: {
    titleAr: 'تعذّر تحميل لوحة المتابعة',
    titleEn: 'Could not load the monitor board',
    bodyAr: 'اللوحة محتاجة قراءة من قاعدة البيانات. مفيش أرقام بتتعرض لأن مفيش أرقام اتقريت، مش لأن الاستخدام صفر.',
    bodyEn: 'The board needs a database read. No numbers are shown because none were read, not because usage is zero.',
    hintAr: 'الأرقام مش صفر، دي قراءة فاشلة. جرّب تاني.',
    hintEn: 'The numbers are not zero; the read failed. Try again.'
  },

  settings: {
    titleAr: 'تعذّر قراءة إعدادات المساعد',
    titleEn: 'Could not read the assistant’s settings',
    bodyAr: 'مش عارفين دلوقتي إذا كان فيه مزوّد مُعد ولا لأ، فمش بنقول. الإعداد نفسه مش اتغيّر، دي قراءة فشلت.',
    bodyEn: 'We cannot tell right now whether a provider is configured, so we do not claim either way. Nothing was changed; this was a failed read.',
    action: { href: '/admin/ai', labelAr: 'افتح إعداد Fortress AI', labelEn: 'Open Fortress AI settings' }
  },

  proposals: {
    titleAr: 'تعذّر تحميل الاقتراحات',
    titleEn: 'Could not load proposals',
    bodyAr: 'مفيش اقتراح اتحمّل، فمفيش قرار بيظهر هنا. الاقتراحات المحفوظة مش ضايعة، دي قراءة فشلت.',
    bodyEn: 'No proposal loaded, so no decision is shown here. Saved proposals are not lost; this was a failed read.',
    hintAr: 'متاخدش قرار على اقتراح مش شايفه. جرّب التحميل تاني الأول.',
    hintEn: 'Do not decide on a proposal you cannot see. Reload first.'
  }
};

/**
 * The member-facing state: the assistant is answering without a live model.
 * Shown above the transcript whenever the provider is not configured, and
 * again on any answer that came from the knowledge base, so a member is never
 * left thinking a model answered.
 */
export const MODEL_UNAVAILABLE: StateCopy = {
  titleAr: 'المساعد بيجاوب من قاعدة المعرفة دلوقتي',
  titleEn: 'The assistant is answering from the knowledge base right now',
  bodyAr:
    'مفيش نموذج ذكاء اصطناعي مباشر مُعد. الإجابات دي بتتجمّع من قاعدة المعرفة ومركز المساعدة وأرقام المنصة، من غير نموذج، وبتقول مصادرها. لو الإجابة مش موجودة، المساعد بيقول كده وبيحوّلك لمختص.',
  bodyEn:
    'No live AI model is configured. These answers are assembled from the knowledge base, the help centre and platform numbers, without a model, and they list their sources. When the answer is not there, the assistant says so and offers a handoff.',
  hintAr: 'مفيش إجابة ملفّقة بديلة، ومفيش إجراء بيتنفّذ من غير موافقة.',
  hintEn: 'There is no invented fallback answer, and nothing is performed without approval.'
};

/** The member-facing state when the knowledge base has no answer either. */
export const NO_ANSWER: StateCopy = {
  titleAr: 'مفيش إجابة موثّقة للسؤال ده',
  titleEn: 'There is no sourced answer to this question',
  bodyAr: 'المساعد مبيخمّنش. لو ده سؤال محتاج تدخل بشري، حوّله لمختص ويفتح تذكرة فيها المحادثة كاملة.',
  bodyEn: 'The assistant does not guess. If this needs a person, hand it to a specialist and a ticket opens with the whole conversation.',
  hintAr: 'أو جرّب تسأل بطريقة تانية، أو ضيف المدخل الناقص في قاعدة المعرفة.',
  hintEn: 'Or rephrase the question, or add the missing entry to the knowledge base.'
};

/** True when a copy block carries real text in both languages. */
export function hasBothLanguages(copy: StateCopy): boolean {
  const ar = [copy.titleAr, copy.bodyAr, ...(copy.bulletsAr ?? [])].join(' ');
  const en = [copy.titleEn, copy.bodyEn, ...(copy.bulletsEn ?? [])].join(' ');
  return (
    /[\u0600-\u06FF]/.test(ar) &&
    /[A-Za-z]{3}/.test(en) &&
    !/[\u0600-\u06FF]/.test(en) &&
    copy.titleAr.trim().length >= 4 &&
    copy.titleEn.trim().length >= 4 &&
    copy.bodyAr.trim().length >= 20 &&
    copy.bodyEn.trim().length >= 20
  );
}

/** Conversations: nothing picked yet on the right-hand pane. */
export const CONVERSATION_PICK: StateCopy = {
  titleAr: 'اختار محادثة',
  titleEn: 'Pick a conversation',
  bodyAr: 'من القايمة بتختار محادثة، وهنا بتشوف نصها كامل وتلخّصها وتصنّفها وتترجمها وتحوّلها لمختص.',
  bodyEn: 'Choose a conversation from the list, then read the full text, summarise it, classify it, translate it, or hand it to a specialist.',
  hintAr: 'المحادثات بتظهر باللي اتحفظ منها فعلًا، مفيش محادثة بتتخترع.',
  hintEn: 'Only saved conversations appear here. None is invented.'
};

/** Conversations: a conversation row exists but has no stored messages. */
export const CONVERSATION_EMPTY: StateCopy = {
  titleAr: 'المحادثة دي مفيهاش رسائل محفوظة',
  titleEn: 'This conversation has no saved messages',
  bodyAr: 'السجل اتفتح بس مفيش نص محفوظ جواه. لو ده مش متوقع، افحص سجل الأخطاء قبل ما تلخّص أو تحوّل.',
  bodyEn: 'The record exists but holds no stored text. If that is unexpected, check the error log before summarising or handing off.',
  hintAr: 'الملخص والتصنيف والتحويل بيقروا من الرسائل المحفوظة، مش من الشاشة.',
  hintEn: 'Summary, classification and handoff read the saved messages, not the screen.'
};

/** Knowledge: a search that matched nothing (the base itself is not empty). */
export const KNOWLEDGE_NO_MATCH: StateCopy = {
  titleAr: 'مفيش نتائج مطابقة للبحث',
  titleEn: 'No entry matches that search',
  bodyAr: 'القاعدة فيها مدخلات، بس مفيش حاجة فيها الكلمة دي. جرّب كلمة أوسع، أو ضيف المدخل الناقص من اليمين.',
  bodyEn: 'The base has entries, but none contains that word. Try a broader term, or add the missing entry on the right.',
  hintAr: 'البحث بيدوّر في العنوان والنص والكلمات المفتاحية.',
  hintEn: 'The search covers the title, the body and the keywords.'
};

/** Analyse: the reports analysis ran and the window holds no reports. */
export const ANALYSE_NO_REPORTS: StateCopy = {
  titleAr: 'مفيش بلاغات في المدة دي',
  titleEn: 'No reports in this window',
  bodyAr: 'التحليل اشتغل فعلًا ورجع صفر بلاغ. ده مش خطأ، معناه إن محدش بلّغ في الفترة اللي فحصها.',
  bodyEn: 'The analysis ran and found zero reports. That is not an error: nobody reported anything in the window it checked.',
  hintAr: 'غيّر المدة من أعلى الصفحة لو عايز تشوف فترة أطول.',
  hintEn: 'Widen the window at the top of the page to look further back.'
};

/** Analyse: performance ran and there are no staff rows to compare. */
export const ANALYSE_NO_STAFF: StateCopy = {
  titleAr: 'مفيش موظفين في الأقسام دي',
  titleEn: 'No staff in these departments',
  bodyAr: 'التحليل اشتغل ورجع قايمة فاضية. يعني مفيش موظف مسجّل في الأقسام اللي بيقيسها، أو الحسابات دي اتشالت.',
  bodyEn: 'The analysis ran and returned an empty list: no staff are registered in the departments it measures, or those accounts were removed.',
  hintAr: 'الأرقام بتيجي من حسابات الموظفين الحقيقية، مش من بيانات تجريبية.',
  hintEn: 'The figures come from real staff accounts, not demo data.'
};

/** Monitor: nobody has cited a source in this window. */
export const MONITOR_NO_SOURCES: StateCopy = {
  titleAr: 'مفيش مصادر متسجّلة',
  titleEn: 'No sources recorded',
  bodyAr: 'مفيش إجابة في المدة دي ذكرت مصدر. المصادر بتتسجل مع كل إجابة بتستخدم قاعدة المعرفة أو قواعد المنصة.',
  bodyEn: 'No answer in this window cited a source. Sources are recorded with every answer that uses the knowledge base or the platform rules.',
  hintAr: 'ده بيظهر عادةً لما ميكونش فيه استخدام خالص في المدة.',
  hintEn: 'This usually shows up when there was no usage at all in the window.'
};

/** Monitor: no model answered, or nothing answered yet. */
export const MONITOR_NO_MODELS: StateCopy = {
  titleAr: 'مفيش نموذج رد في المدة دي',
  titleEn: 'No model answered in this window',
  bodyAr: 'كل الإجابات كانت من قاعدة المعرفة، أو مفيش إجابات خالص. لو فيه مزوّد مُعد ومفيش ردود منه، شوف صفحة الإعدادات.',
  bodyEn: 'Every answer came from the knowledge base, or there were no answers at all. If a provider is configured and none of its answers appear, check settings.',
  hintAr: 'الإجابات اللي من غير نموذج بتتعدّ في الخانة الكهرمانية فوق.',
  hintEn: 'Answers without a model are counted in the amber figure above.'
};
