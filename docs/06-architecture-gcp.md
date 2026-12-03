# 6. ארכיטקטורה על Google Cloud

גרסה פשוטה לעסק מתחיל: פרויקט אחד, שירות אחד, בלי מאזן עומסים. המבנה המלא שנשקל מתואר ב־6.10, עם
הסימנים למעבר אליו.

## 6.1 עקרונות

1. **הכל על Google Cloud**, באזור הולנד (`europe-west4`).
2. **Serverless בלבד.** אין שרתים לתחזק, ואין תשלום קבוע. כשאין תנועה העלות קרובה לאפס.
3. **שירות אחד.** האתר, אזור הניהול ומשימות הרקע רצים באותו שירות.
4. **ברירת מחדל סגורה.** הדפדפן של המבקר לא ניגש למסד הנתונים. כל קריאה וכתיבה ציבורית עוברת דרך השרת.
5. **אפשר לגדול בלי לכתוב מחדש.** קוד האתר לא תלוי בדרך האירוח.

## 6.2 תרשים

```mermaid
flowchart TB
  V[מבקרים] --> AH
  T[תמרה - PWA] --> AH
  GH[GitHub: main] -->|הפצה אוטומטית| AH
  AH[Firebase App Hosting<br/>CDN + SSL + דומיין<br/>Next.js על Cloud Run - europe-west4]
  AH --> FS[(Firestore<br/>europe-west4)]
  AH --> ST[(Cloud Storage<br/>תמונות ווידאו)]
  AH --> AUTH[Firebase Authentication]
  AH --> TASKS[Cloud Tasks]
  TASKS -->|"/api/tasks/*"| AH
  SCH[Cloud Scheduler] -->|"/api/tasks/*"| AH
  AH --> VAI[Vertex AI - Gemini]
  AH --> FCM[Firebase Cloud Messaging]
  AH --> GM[Gmail API - Workspace]
  AH --> PF[Printful API]
  PF -->|webhooks| AH
```

## 6.3 השירותים

| צורך | שירות | הערות |
|---|---|---|
| האתר, אזור הניהול, משימות רקע | Firebase App Hosting | מריץ Next.js על Cloud Run, עם CDN, תעודת SSL וחיבור דומיין מובנים. מפיץ מ־GitHub |
| מסד נתונים | Firestore (Native) | `europe-west4`. מסד `(default)` לייצור ומסד `preview` לתצוגה מקדימה |
| קבצים | Cloud Storage | `media` ציבורי עם מטמון ארוך; `uploads` פרטי |
| התחברות לניהול | Firebase Authentication | כניסה עם Google, רשימת מורשים, תפקיד ב־custom claim |
| תורים ותזמון | Cloud Tasks, Cloud Scheduler | קוראים לנתיבי `/api/tasks/*` באותו שירות, באימות OIDC |
| בינה מלאכותית | Vertex AI (Gemini) | עוזר הוספת מוצר, מהשיחה לפנייה, הדמיית AI בשלב 4 |
| התראות דחיפה | Firebase Cloud Messaging | |
| מייל לתמרה | Gmail API | מ־`admin@tamara-design.biz`, דרך ה־Workspace הקיים |
| הגנת טפסים | Firebase App Check, reCAPTCHA Enterprise | בלי אתגר גלוי למשתמש |
| סודות | Secret Manager | מחובר ל־App Hosting; מפתח Printful, סוד webhook |
| ניטור | Cloud Logging, Monitoring, Error Reporting | בדיקת זמינות והתראות |
| ניתוח | GA4, ובהמשך ייצוא ל־BigQuery | |

**מה אין:** מאזן עומסים, Cloud Armor, Certificate Manager, Cloud DNS, שירות `worker` נפרד, פרויקט פיתוח
נפרד ו־Terraform. הדומיין מנוהל אצל הרשם הקיים; מוסיפים שם את הרשומות ש־App Hosting מבקש.

**זמינות אזורית:** App Hosting זמין במספר אזורים מוגבל. לוודא ש־`europe-west4` ברשימה ביום ההקמה.

## 6.4 האתר: Next.js על App Hosting

- **רינדור:** עמודי קטלוג ומוצר מרונדרים בשרת מתוך Firestore בבקשה הראשונה (לא בזמן ה־build, כדי ש־build
  של סביבה אחת לא יאפה נתונים של סביבה אחרת), עם מטמון בזיכרון של 60 שניות, ונשמרים ב־CDN:
  `s-maxage=60, stale-while-revalidate=300`. כל שינוי של תמרה שנראה באתר (פרסום, הסתרה, עריכה, זמינות גוון,
  הגדרות ציבוריות) מנקה את המטמון בשרת מיד (`/api/admin/revalidate`), ולכן מופיע בבקשה הבאה; עותק ב־CDN
  יכול להחזיק עד דקה, ועוד עד חמש דקות בזמן רענון.
- **עמודים אישיים** (`/i/…`, `/o/…`, `/admin`): `no-store`, `noindex`.
- **אזור הניהול** באותה אפליקציה, תחת `/admin`, עם manifest ו־service worker משלו. הוא קורא וכותב ישירות
  ל־Firestore דרך ה־SDK (עדכון חי ועבודה בלי רשת), מוגן בכללי אבטחה לפי תפקיד.
- **הגדרות ריצה** (`apphosting.yaml`): 1 vCPU, 512MB, 0–4 מופעים. התנעה קרה של שנייה–שתיים אפשרית אחרי
  שקט; אם תפריע, מופע מינימלי אחד (כ־5–9 דולר לחודש).
- **תמונות:** אחרי העלאה, משימה באותו שירות מנקה EXIF, מיישרת ומפיקה גרסאות AVIF/WebP בחמישה רוחבים
  (ספריית sharp).
- **וידאו:** נדחס בדפדפן בזמן ההעלאה מאזור הניהול, עם תמונת פתיחה, עד 15 שניות. אין המרה בשרת.
- **תמונות שיתוף (Open Graph):** מופקות בזמן פרסום ונשמרות ב־Storage. טקסט עברי נבדק בספייק S3.

### נקודות קצה

| נתיב | תפקיד | הגנה |
|---|---|---|
| `POST /api/inquiries` | שמירת פנייה מלחיצת וואטסאפ (beacon) | App Check, הגבלת קצב, אימות סכמה |
| `POST /api/simulations` | שמירת תמונת הדמיה ובחירות | כנ״ל, מגבלת גודל, קידוד מחדש של התמונה |
| `POST /api/forms/custom`, `/api/forms/events` | טפסי הזמנה אישית ואירועים | reCAPTCHA, שדה מלכודת |
| `POST /api/orders/[token]/approve` | אישור עיצוב | אסימון ההזמנה, פעם אחת |
| `POST /api/reviews` | חוות דעת עם תמונה | אסימון חד־פעמי מהזמנה |
| `POST /api/webhooks/printful` | עדכוני Printful | אימות מקור, דילוג על אירוע שטופל |
| `GET /api/health` | בדיקת זמינות | |

### משימות רקע (`/api/tasks/*`)

נגישות רק ל־Cloud Tasks ול־Cloud Scheduler: כל בקשה נושאת אסימון OIDC של חשבון שירות ייעודי, והשרת בודק
אותו.

| נתיב | מפעיל | מה עושה |
|---|---|---|
| `image` | Tasks, אחרי העלאה | גרסאות תמונה, ניקוי EXIF, צבע שולט |
| `og` | Tasks | תמונת שיתוף למוצר או להדמיה |
| `notify` | Tasks | התראת דחיפה ומייל לתמרה |
| `reminders` | Scheduler, כל 15 דקות | פניות והזמנות שמגיעות להן תזכורות |
| `digest` | Scheduler, כל בוקר | ״בוקר טוב תמרה״ |
| `calendar` | Scheduler, יומי | לוח עברי: אוספי חג, ״להזמין עד״ |
| `printful-submit` | Tasks | יצירת הזמנה ב־Printful |
| `ai-listing` | Tasks | הצעת שם, תיאור ותגיות מצילום |
| `retention` | Scheduler, לילי | סגירה ומחיקה של פניות ישנות |

Cloud Scheduler כולל שלוש משימות ללא תשלום; `reminders`, `digest` ומשימה לילית אחת שמריצה גם את `calendar`
וגם את `retention`.

## 6.5 מודל הנתונים (Firestore)

| אוסף | מסמך | שדות עיקריים |
|---|---|---|
| `products` | מוצר | `type` (handmade / supplied / printful), `status` (draft / published / hidden), `slug`, `name`, `description`, `categoryIds`, `images[]` (נתיב, מידות, alt, צבע שולט), `video`, `price` (`mode`: fixed / from / quote, `amount`), `includes`, `material`, `dimensions`, `materialIds`, `customizations[]` (מפתח, תווית, סוג, חובה, תוספת מחיר), `availability` (`mode`: in_stock / made_to_order / one_of_a_kind, `qty`, `leadDays`), `simTemplateId`, `printful{}`, `seo{}`, `sort` |
| `categories` | קטגוריה | `slug`, `name`, `sort`, `heroImage` |
| `collections` | אוסף עונתי | `name`, `productIds`, `hebrewDateFrom/To`, `orderBy`, `active` |
| `materials` | גוון או תוספת | מסמך 4 |
| `simTemplates` | תבנית הדמיה | מסמך 4 |
| `simulations` | הדמיה שנשמרה | מסמך 4 |
| `inquiries` | פנייה | `code`, `status`, `source` (product / sim / list / custom / events / manual), `items[]` (מוצר, בחירות, הדמיה), `note`, `targetDate`, `qty`, `customerId?`, `utm{}`, `device`, `createdAt`, `firstReplyAt` |
| `orders` | הזמנה | `token`, `inquiryId`, `customerId`, `items[]`, `agreedPrice`, `stage`, `payment{}`, `fulfiller`, `delivery{}`, `designApproval{}`, `photos[]`, `printful{}`, `timeline[]` |
| `customers` | לקוח | `name`, `phone` (בפורמט E.164), `notes`, `marketingConsent`, `orderIds` |
| `messageTemplates` | נוסח הודעה | `key`, `body`, משתנים |
| `reviews` | חוות דעת | `orderId`, `text`, `photo`, `displayName` (מלא / שם פרטי / אנונימי), `approved` |
| `settings/main` | הגדרות | שעות, זמן מענה, קיבולת, חופשה, שבת, ערוצים, תזכורות, משלוחים, פרטי עסק |
| `events` | יומן פעולות | מי, מה, מתי; לכל שינוי בהזמנה |
| `printfulEvents` | אירוע webhook | מזהה אירוע, כדי לדלג על כפילויות |
| `rateLimits` | מונה | מפתח (מכשיר או כתובת מקוצרת) וחלון זמן; נמחק אוטומטית (TTL) |

כללי האבטחה: הכל חסום כברירת מחדל. קריאה וכתיבה מהדפדפן רק למשתמש עם `role` של `owner` או `support`.
האתר הציבורי קורא דרך השרת עם Admin SDK.

## 6.6 אבטחה ופרטיות

| תחום | אמצעי |
|---|---|
| כניסה לניהול | Google עם אימות דו־שלבי, רשימת מורשים, עוגיית session מסוג `httpOnly`, תפוגה אחרי 14 יום |
| הרשאות שירות | חשבון שירות לאפליקציה וחשבון נפרד למשימות, הרשאות מינימליות. אין מפתחות שירות בקבצים |
| שימוש לרעה | App Check ו־reCAPTCHA Enterprise על כל נתיב ציבורי; הגבלת קצב בקוד לפי מכשיר; שדה מלכודת; אימות סכמה (zod) |
| העלאות | כתובת חתומה, מגבלת סוג וגודל, קידוד מחדש של כל תמונה (מסיר EXIF ותוכן זר) |
| כותרות | CSP מחמיר, HSTS, `Referrer-Policy`, `X-Content-Type-Options` |
| קישורים אישיים | `/o/[token]` עם 128 ביט אקראיים, `noindex`, בלי פרטים רגישים מעבר לשם פרטי |
| מינימום מידע | פנייה מלחיצת וואטסאפ נשמרת בלי שם וטלפון. מחיקה אחרי 90 יום אם לא טופלה |
| סודות | Secret Manager בלבד |
| תיעוד | יומן פעולות לכל שינוי בהזמנה; Cloud Audit Logs |
| גיבוי | Firestore: שחזור לנקודת זמן (7 ימים) וגיבוי יומי; Storage: גרסאות ומחיקה רכה |
| מיקום הנתונים | הנתונים נשמרים באיחוד האירופי (הולנד). מצוין במדיניות הפרטיות |

בלי Cloud Armor אין הגנה ייעודית מפני הצפה מכוונת. ההגנות למעלה, תקרת המופעים (4) והתראת התקציב מגבילות
את הנזק האפשרי לאתר איטי לזמן קצר ולכמה דולרים.

## 6.7 סביבות והפצה

| סביבה | איפה | כתובת | נתונים |
|---|---|---|---|
| מקומית | Firebase Emulator Suite | `localhost` | נתוני דוגמה |
| תצוגה מקדימה | backend שני ב־App Hosting, עוקב אחרי הענף `develop` | כתובת `hosted.app`, מוגנת בכניסה | מסד `preview` |
| ייצור | backend ראשי, עוקב אחרי `main` | `tamara-design.biz` | מסד `(default)` |

```
Pull Request ─► בדיקות אוטומטיות: lint, typecheck, יחידה, Playwright מול האמולטורים, נגישות (axe)
מיזוג ל־develop ─► הפצה אוטומטית לתצוגה מקדימה ─► בדיקה ידנית בטלפון
מיזוג ל־main ─► הפצה אוטומטית לייצור
```

החזרה לאחור: בחירת ההפצה הקודמת בקונסולת App Hosting, לחיצה אחת. הגדרות הענן שמורות בריפו: `firebase.json`,
כללי Firestore ו־Storage, אינדקסים, `apphosting.yaml`, וסקריפט הקמה אחד (`infra/setup.sh`).

## 6.8 ניטור

- בדיקת זמינות כל 5 דקות על `/api/health`.
- התראות לצוות במייל: האתר לא עונה; שיעור שגיאות חריג; משימה שנכשלה סופית; כשל Printful; חריגת תקציב.
- התראה לתמרה רק על מה שדורש ממנה פעולה.
- יעד זמינות: 99.5% בחודש.

## 6.9 הערכת עלות חודשית

הערכה לתנועה של עד כ־10,000 ביקורים בחודש. **לאמת במחשבון המחירים לפני ההקמה.** נדרשת תוכנית Blaze
(תשלום לפי שימוש), הכוללת מכסות חינם.

| רכיב | דולר לחודש |
|---|---|
| App Hosting (Cloud Run, בנייה, CDN) | 0–5 |
| Firestore | 0–1 |
| Cloud Storage ותעבורה | 0–2 |
| Tasks, Scheduler, Secret Manager, Logging | 0–1 |
| Vertex AI (עוזר הוספת מוצר) | 0–3 |
| **סה״כ** | **כ־0–10** |

מגדירים התראת תקציב ב־20 דולר ותקרה יומית ל־Vertex AI.

## 6.10 מתי עוברים למבנה המלא

המבנה שנשקל ונדחה לשלב הזה: Cloud Run בתל אביב (`me-west1`) מאחורי Application Load Balancer עם Cloud
CDN ו־Cloud Armor, שירות `worker` נפרד, שני פרויקטים ו־Terraform. עלותו כ־30–45 דולר לחודש.

סימנים שהגיע הזמן:

- רכישה ישירה עם תשלום באתר (שלב 4): נדרשת הגנה חזקה יותר בקצה.
- תנועה של עשרות אלפי ביקורים בחודש, או התקפות חוזרות.
- דרישה משפטית או עסקית לשמור את הנתונים בישראל.
- יותר ממפתח אחד שעובד על המערכת במקביל.

המעבר לא משנה את קוד האתר: אותה אפליקציית Next.js, אותו Firestore (עם העברת נתונים אם משנים אזור).

## 6.11 החלטות טכניות ונימוקיהן

| החלטה | למה | מה נשקל |
|---|---|---|
| App Hosting ולא מאזן עומסים | בלי עלות קבועה, פחות רכיבים לתחזק, הפצה מ־GitHub | המבנה המלא (6.10) |
| הנתונים בהולנד | ליד השרת, כדי שאזור הניהול והעמודים יהיו מהירים | תל אביב: עיכוב בכל קריאה למסד |
| Firestore ולא Cloud SQL | בלי עלות קבועה, עדכון חי ועבודה בלי רשת לאזור הניהול | Cloud SQL: עלות קבועה ותחזוקה |
| שירות אחד | הפצה אחת, קוד משותף, פחות תקלות | שירות רקע נפרד: מיותר בהיקף הזה |
| הדמיה בדפדפן | מיידית, בלי עלות לשימוש, פועלת ברשת חלשה | רינדור בשרת: איטי ויקר יותר |
| וואטסאפ בקישור ולא ב־API בהשקה | אפס הקמה, אפס עלות, תמרה נשארת בשיחה אישית | Cloud API: אימות עסק במטא, תבניות, עלות להודעה |
| כתובות בלטינית | קישורים קריאים בוואטסאפ | עברית: נשברת לקידוד אחוזים |
| בלי חשבונות לקוח | אין סיבה להירשם כשהשיחה בוואטסאפ | הרשמה: חיכוך בלי תועלת בשלב הזה |
