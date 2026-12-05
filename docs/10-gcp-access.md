# 10. גישה ל־GCP להקמה ולהפצה

מה נדרש כדי להקים ולהפיץ את הפרויקט, עם מינימום פעולות ידניות.

## מצב גישה מעודכן — 1 בדצמבר 2026, 13:25 UTC

הפרויקט `tamara-design` כבר קיים. העבודה מתבצעת בחשבון מחובר, ללא יצירת מפתח שירות חדש או החלשת מדיניות הארגון. אין להעתיק לריפו, להודעות או ללוגים סודות, אסימוני גישה או מפתחות. לפני שינוי IAM יש לבדוק את הזהות הפעילה ואת ההרשאות בפועל; הסרת הרשאות מחייבת אימות תלות כדי לא לשבש פריסה.

ההוראות ההיסטוריות שדרשו ליצור חשבון `tamara-deployer` עם Owner ומפתח JSON אינן נוהל נוכחי. אין ליצור מפתח או לשנות מדיניות ארגונית לצורך המשך העבודה. הרשאת Owner הוסרה מחשבון ההקמה `tamara-deployer` לאחר בדיקת התלויות והמפתחות. Preview וייצור עדיין חולקים את זהות `tamara-app`; יש לבדוק הפרדת הרשאות וצמצומן. הפריסה מתבצעת דרך App Hosting ו־GitHub; בדיקות אבטחה והרשאות עדיין אינן אישור למוכנות ייצור.

## 10.6 פעולות חיצוניות — רשימה היסטורית לבדיקה

הרשימה מתארת את תוכנית ההקמה המקורית ואינה משקפת בהכרח את המצב הנוכחי. חלק מהפעולות כבר בוצעו; יש לאמת לפני פעולה חוזרת.

| # | פעולה | איפה | מתי |
|---|---|---|---|
| 1 | חיבור הריפו `danielhanoka-ui/tamara-studio` ל־App Hosting (אישור מול GitHub) | קונסולת Firebase | הקמה |
| 2 | חיבור הדומיין `tamara-design.biz`: הוספת הרשומות ש־App Hosting מציג. **רשומות ה־MX של Workspace נשארות כמו שהן** | רשם הדומיין | הקמה |
| 3 | הפעלת כניסה עם Google לאזור הניהול | קונסולת Firebase | הקמה |
| 3א | הוספת כתובות ההפניה המורשות ללקוח ה־OAuth: `https://tamara-design.biz/__/auth/handler` וכתובת ה־`hosted.app` של סביבת התצוגה עם אותו נתיב. הכניסה לניהול עוברת דרך הדומיין של האתר, שמעביר את `/__/auth/*` ל־`firebaseapp.com`, אחרת היא נכשלת בטלפון ובאפליקציה המותקנת | Google Cloud Console > APIs & Services > Credentials | הקמה |
| 4 | שליחת מייל מהמערכת דרך Gmail API: Domain-wide delegation לחשבון השירות, בהיקף `gmail.send` בלבד | Workspace Admin Console | שלב 1 |
| 5 | אימות הדומיין ב־Search Console ופתיחת נכס GA4 | חשבון Google | לפני עלייה |
| 6 | מפתח API של Printful | Printful, ומשם ל־Secret Manager | שלב 3 |
| 7 | התקנת האפליקציה במסך הבית ואישור התראות | הטלפון של תמרה | שלב 1 |

**שליחת מייל בלי מפתח (פעולה 4).** אין צורך במפתח JSON, שמדיניות הארגון חוסמת ממילא. חשבון השירות של האתר,
`tamara-app@tamara-design.iam.gserviceaccount.com`, חותם בעצמו על בקשת ההאצלה דרך IAM Credentials API
(`signJwt`), לפי המשתנה `GMAIL_DWD_SERVICE_ACCOUNT` ב־`apphosting.yaml`. נדרשים שני דברים בלבד:

1. הרשאת `roles/iam.serviceAccountTokenCreator` לחשבון על עצמו, והפעלת `iamcredentials.googleapis.com`
   ו־`gmail.googleapis.com`. `infra/setup.sh` עושה את שניהם.
2. ב־Workspace Admin Console: Security ← Access and data control ← API controls ← Domain-wide delegation ←
   Add new. Client ID הוא המזהה הייחודי של החשבון:
   `gcloud iam service-accounts describe tamara-app@tamara-design.iam.gserviceaccount.com --project=tamara-design --format='value(oauth2ClientId)'`.
   היקף: `https://www.googleapis.com/auth/gmail.send` בלבד.

סביבת התצוגה המקדימה לא שולחת מייל (`GMAIL_DWD_SERVICE_ACCOUNT=off` ב־`apphosting.preview.yaml`), כדי שפניות
בדיקה לא יגיעו לתיבה של תמרה.

## 10.7 שאלות פתוחות

- האם `tamara-design.biz` הוא גם הדומיין של האתר? התוכנית מניחה שכן.
- איפה רשום הדומיין, ומי מנהל את ה־DNS היום?
- האם חשבון החיוב רשום על שם העסק של תמרה?
