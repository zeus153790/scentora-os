export const supportedLocales = ["en", "my"] as const;

export type SupportedLocale = (typeof supportedLocales)[number];

export const messages = {
  en: {
    "app.description": "Secure business operations foundation",
    "app.name": "Scentora OS",
    "app.status": "Foundation status",
    "foundation.auth": "Authentication boundary",
    "foundation.authBody":
      "Server-side Supabase Auth verification is prepared. No public staff signup is available.",
    "foundation.database": "Database boundary",
    "foundation.databaseBody":
      "Direct database access remains behind a trusted transaction contract. O-013 Data API/JWT verification is still outstanding.",
    "foundation.heading": "Secure foundation in progress",
    "foundation.locale": "Localization",
    "foundation.localeBody":
      "English and Myanmar message dictionaries are centralized and preference-aware.",
    "foundation.notOperational":
      "Business operations, staff onboarding, and database migrations are intentionally not enabled in this environment.",
    "foundation.theme": "Appearance preferences",
    "foundation.themeBody":
      "Light, Dark, and System modes are persisted locally without affecting business rules.",
    "navigation.foundation": "Foundation",
    "navigation.label": "Primary navigation",
    "navigation.status": "Status",
    "preferences.language": "Language",
    "preferences.theme": "Appearance",
    "theme.dark": "Dark",
    "theme.light": "Light",
    "theme.system": "System",
  },
  my: {
    "app.description": "လုံခြုံသော စီးပွားရေးလုပ်ငန်း အခြေခံစနစ်",
    "app.name": "Scentora OS",
    "app.status": "အခြေခံစနစ် အခြေအနေ",
    "foundation.auth": "အတည်ပြုခြင်း စည်းမျဉ်း",
    "foundation.authBody":
      "Server-side Supabase Auth စစ်ဆေးမှုကို ပြင်ဆင်ထားပါသည်။ အများသုံး ဝန်ထမ်းစာရင်းသွင်းခြင်း မရှိပါ။",
    "foundation.database": "ဒေတာဘေ့စ် စည်းမျဉ်း",
    "foundation.databaseBody":
      "တိုက်ရိုက်ဒေတာဘေ့စ် အသုံးပြုမှုကို ယုံကြည်ရသော transaction contract အောက်တွင်သာ ထားရှိပါသည်။ O-013 Data API/JWT စစ်ဆေးမှု မပြီးသေးပါ။",
    "foundation.heading": "လုံခြုံသော အခြေခံစနစ်ကို ပြင်ဆင်နေပါသည်",
    "foundation.locale": "ဘာသာစကား",
    "foundation.localeBody":
      "English နှင့် Myanmar message dictionaries များကို တစ်နေရာတည်းတွင် စီမံပြီး preference အလိုက် အသုံးပြုပါသည်။",
    "foundation.notOperational":
      "ဤ environment တွင် စီးပွားရေးလုပ်ငန်းများ၊ ဝန်ထမ်း onboarding နှင့် database migrations များကို ရည်ရွယ်ချက်ရှိရှိ မဖွင့်ထားပါ။",
    "foundation.theme": "အပြင်အဆင် preference",
    "foundation.themeBody":
      "Light, Dark နှင့် System mode များကို business rules မထိခိုက်ဘဲ local တွင် သိမ်းဆည်းထားပါသည်။",
    "navigation.foundation": "အခြေခံစနစ်",
    "navigation.label": "အဓိက လမ်းညွှန်",
    "navigation.status": "အခြေအနေ",
    "preferences.language": "ဘာသာစကား",
    "preferences.theme": "အပြင်အဆင်",
    "theme.dark": "အမှောင်",
    "theme.light": "အလင်း",
    "theme.system": "စနစ်",
  },
} as const satisfies Record<SupportedLocale, Record<string, string>>;

export type MessageKey = keyof (typeof messages)["en"];
