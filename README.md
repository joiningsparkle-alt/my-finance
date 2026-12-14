# My Finance — إدارة الأموال الشخصية

تطبيق ويب كامل لإدارة المال الشخصي: يومية محاسبية يومية، حسابات متعددة مع تحويلات، ميزانيات شهرية، ديون مع سدادات جزئية، عمليات دورية، تقارير وقارتفات بيانية، بحث متقدم، أمان (PIN + بصمة WebAuthn)، ونسخ احتياطي محلي كامل — كل ذلك بدون أي خادم أو حساب سحابي.

Application web complet de gestion financière personnelle : journal comptable quotidien, comptes multiples avec virements, budgets mensuels, dettes avec remboursements partiels, opérations récurrentes, rapports et graphiques, recherche avancée, sécurité (code PIN + biométrie WebAuthn) et sauvegarde locale — sans serveur ni compte cloud.

## الميزات الرئيسية / Fonctionnalités

- 🇲🇦 **عربي (RTL) + فرنسي (LTR)** — قابل للتبديل فوراً | Interface arabe (RTL) et française (LTR)
- 💰 **الدرهم المغربي** بتنسيق مغربي أصيل، وعملة قابلة للتغيير | Dirham marocain (MAD), devise modifiable
- 🧮 **دقة محاسبية**: كل المبالغ بالسنتيم الصحيح — بدون أخطاء الفاصلة العائمة | Montants stockés en centimes entiers
- 📊 لوحة تحكم بمؤشرات ومخططات (دخل/مصروف، تطور الرصيد، توزيع الفئات) | Tableau de bord avec graphiques
- 📓 **اليومية اليومية**: رصيد افتتاحي → + دخل − مصروف = رصيد ختامي، لأي تاريخ | Journal quotidien avec soldes historiques
- 🔄 تحويلات بين الحسابات لا تؤثر على الإجمالي | Virements sans impact sur le total
- 🎯 ميزانيات مع تنبيهات 80% / 100% | Budgets avec alertes
- 🤝 ديون (أدين / لي) مع سدادات جزئية مرتبطة بالعمليات | Dettes et remboursements partiels liés
- 🔁 عمليات دورية (يومي/أسبوعي/شهري/سنوي) بدون تكرار | Récurrences sans doublons
- 📈 تقارير (يومي/أسبوعي/شهري/سنوي/مخصص) + مقارنة فترتين + تصدير Excel وطباعة PDF | Rapports comparatifs, export XLSX
- 🔐 رمز PIN مشفّر + بصمة WebAuthn حقيقية + قفل تلقائي | PIN + WebAuthn + verrouillage auto
- 💾 تخزين محلي IndexedDB + نسخ احتياطي/استيراد/استعادة مع تحقق | Sauvegarde/restauration locale
- 📱 **PWA** — تُثبَّت كتطبيق وتعمل بدون إنترنت | Installable, fonctionne hors ligne

## ⬇️ نسخة جاهزة بملف واحد / Version autonome

ملف **[`my-finance.html`](./my-finance.html)** — التطبيق كاملاً (HTML+CSS+JS) في ملف واحد بحجم 1.35 ميغابايت. حمّله وافتحه بالنقر المزدوج — لا يحتاج تثبيتاً ولا خادماً.

Fichier **[`my-finance.html`](./my-finance.html)** : toute l'application dans un seul fichier (1,35 Mo). Téléchargez-le et ouvrez-le directement.

## التشغيل / Démarrage

```bash
npm install
npm run dev      # وضع التطوير
npm run build    # نسخة الإنتاج في dist/ + PWA
npm run preview  # معاينة نسخة الإنتاج
```

البيانات التجريبية تُحمَّل تلقائياً عند أول تشغيل، ويمكن إزالتها من **الإعدادات ← إزالة البيانات التجريبية** قبل الاستخدام الحقيقي.

Les données de démonstration se chargent au premier lancement ; supprimez-les depuis **Paramètres** avant usage réel.

## التقنيات / Stack

React 19 · TypeScript · Tailwind CSS 4 · Dexie.js (IndexedDB) · Recharts · WebAuthn · vite-plugin-pwa
