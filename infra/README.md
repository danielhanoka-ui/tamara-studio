# הקמת הענן

סקריפט אחד, `infra/setup.sh`, מקים את משאבי Google Cloud של האתר לפי מסמך 7.3. הוא **לא הורץ מעולם מול
פרויקט אמיתי**: לפני ההרצה הראשונה כדאי לעבור על הדגלים המסומנים `CHECK` בסקריפט מול התיעוד העדכני של
gcloud.

## הרצה

```bash
# 1. התחברות (או מפתח זמני לפי מסמך 10)
gcloud auth login

# 2. הדפסת כל הפקודות בלי להריץ אותן
GCP_PROJECT=tamara-design infra/setup.sh --dry-run

# 3. הרצה בפועל; אפשר להזין את רשימת המורשים הראשונית
GCP_PROJECT=tamara-design ADMIN_EMAILS=admin@tamara-design.biz infra/setup.sh
```

הסקריפט בטוח להרצה חוזרת: לפני כל יצירה הוא בודק אם המשאב קיים. משתנים אופציונליים: `REGION`, `SITE_URL`,
`ALERT_EMAIL`, `BUDGET_AMOUNT`, `PREVIEW_DB`.

## מה הוא עושה

הפעלת שירותים, Firebase על הפרויקט, Firestore (`(default)` ו־`preview`, עם PITR וגיבוי יומי), שתי קבוצות
אחסון (`-media` ציבורית, וקבוצת ברירת המחדל של Firebase, `<project>.firebasestorage.app`, להעלאות פרטיות תחת `uploads/`), שני חשבונות שירות, תור Cloud Tasks, שלוש משימות Scheduler
(מושהות עד שהאתר באוויר), סודות ריקים ב־Secret Manager, מפתח reCAPTCHA, בדיקת זמינות, התראת תקציב,
ופריסת כללי האבטחה והאינדקסים מהריפו.

בסוף ההרצה מודפסת רשימה ממוספרת של מה שדורש אדם בדפדפן: חיבור GitHub ל־App Hosting, הדומיין, הפעלת
כניסה עם Google, האצלת סמכות ב־Workspace ועוד.

שליחת המייל (Gmail API) לא דורשת מפתח של חשבון שירות: `tamara-app` חותם בעצמו דרך IAM Credentials API, והסקריפט
נותן לו את ההרשאה לכך. נשאר רק להוסיף את מזהה הלקוח שלו ב־Domain-wide delegation של Workspace, בהיקף
`gmail.send` (סעיף 8 ברשימה, ומסמך 10 פעולה 4).

## סביבת תצוגה מקדימה

ה־backend השני ב־App Hosting (ענף `develop`) נוצר עם שם הסביבה `preview`, ואז App Hosting ממזג את
`apphosting.preview.yaml` מעל `apphosting.yaml`. הקובץ משנה רק את `NEXT_PUBLIC_FIRESTORE_DATABASE_ID=preview`, את
`NEXT_PUBLIC_SITE_URL` ואת `TASKS_OIDC_AUDIENCE`; כל השאר זהה לייצור. אחרי יצירת ה־backend מחליפים בו את
`PREVIEW_BACKEND_URL` בכתובת ה־`hosted.app` שלו.

## בדיקות בכל Pull Request

`infra/cloudbuild.checks.yaml` מריץ typecheck, lint, בדיקות יחידה, בדיקות כללי אבטחה ו־e2e. הוא בדיקות
בלבד: App Hosting מפיץ מ־GitHub בעצמו. **אחרי שהפרויקט קיים יוצרים טריגר פעם אחת**: Cloud Build ← Triggers
← Create trigger ← Pull request, ענפים `^(develop|main)$`, קובץ הגדרות `infra/cloudbuild.checks.yaml`
(מחברים את הריפו דרך Developer Connect או GitHub App).

## בדיקות מקומיות

```bash
pnpm test:rules   # כללי Firestore ו־Storage מול האמולטורים
pnpm e2e          # כולל e2e/auth.spec.ts
```
