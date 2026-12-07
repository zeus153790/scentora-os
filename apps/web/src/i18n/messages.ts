export const supportedLocales = ["en", "my"] as const;

export type SupportedLocale = (typeof supportedLocales)[number];

export const messages = {
  en: {
    "app.description": "Secure business operations foundation",
    "app.name": "Scentora OS",
    "app.status": "Foundation status",
    "catalog.body":
      "Review approved catalogue dimensions before a secure server command and database schema are available.",
    "catalog.decant": "Decant",
    "catalog.discoverySet": "Discovery set",
    "catalog.draftBody":
      "This browser-only draft is not saved or assigned a SKU, price, or packaging.",
    "catalog.draftTitle": "Variant draft",
    "catalog.fragranceName": "Fragrance name",
    "catalog.fragrancePlaceholder": "Enter a fragrance name",
    "catalog.heading": "Product & fragrance catalogue",
    "catalog.invalidDraft": "Complete the required product details.",
    "catalog.launchSize": "Launch decant size",
    "catalog.needsInput": "Needs input",
    "catalog.noSavedRecords": "No catalogue records are connected",
    "catalog.otherSupply": "Other supply",
    "catalog.packagingSupply": "Packaging supply",
    "catalog.retailBottle": "Retail bottle",
    "catalog.reviewTitle": "Draft review",
    "catalog.saveBoundary":
      "Saving is disabled until the approved catalogue schema, permissions, audit trail, and secure database runtime are available.",
    "catalog.saveDisabled": "Save product (not enabled)",
    "catalog.segment": "Merchandising segment",
    "catalog.status": "Catalogue preparation",
    "catalog.testerBottle": "Tester bottle",
    "catalog.valid": "Ready to review",
    "catalog.validDraft":
      "This draft uses an approved launch variant dimension. It has not been saved.",
    "catalog.variantType": "Variant type",
    "dashboard.body":
      "Start with governed product data, then build inventory from posted, approved receipts. No operating metrics are shown until an active organization and secure runtime are available.",
    "dashboard.catalogBody":
      "Draft and validate approved product dimensions without fabricating catalogue data.",
    "dashboard.catalogTitle": "Catalogue",
    "dashboard.heading": "Business workspace",
    "dashboard.inventoryBody":
      "See the inventory boundary now; balances will come only from an immutable movement ledger.",
    "dashboard.inventoryTitle": "Inventory overview",
    "dashboard.openCatalog": "Open catalogue",
    "dashboard.openInventory": "Open inventory",
    "dashboard.openReceiving": "Open receiving",
    "dashboard.receivingBody":
      "Review the purchase-order and approved-FX gate before stock posting is implemented.",
    "dashboard.receivingTitle": "Stock receiving",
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
    "inventory.available": "Available stock",
    "inventory.body":
      "Inventory balances will be derived from posted movement lines, not entered or fabricated in this screen.",
    "inventory.emptyBody":
      "Connect the approved secure runtime and implement the stock ledger before on-hand quantities, reservations, or quarantined items can be displayed.",
    "inventory.emptyTitle": "No inventory ledger is connected",
    "inventory.heading": "Inventory overview",
    "inventory.notConnected": "No operational data",
    "inventory.onHand": "On hand",
    "inventory.quarantine": "Quarantined",
    "inventory.status": "Read-only boundary",
    "navigation.catalog": "Catalogue",
    "navigation.dashboard": "Dashboard",
    "navigation.foundation": "Foundation",
    "navigation.inventory": "Inventory",
    "navigation.label": "Primary navigation",
    "navigation.receiving": "Receiving",
    "navigation.status": "Status",
    "preferences.language": "Language",
    "preferences.theme": "Appearance",
    "receiving.body":
      "An accepted, posted receipt will be the only source of received stock. This screen never creates stock by itself.",
    "receiving.draftTitle": "Receipt readiness",
    "receiving.fxApproved": "The manual FX rate has been approved",
    "receiving.fxHelper":
      "A required pending FX approval blocks goods-receipt posting. This checkbox is only a workflow preview; it does not create an approval.",
    "receiving.fxRequired":
      "An approved FX snapshot is required before a goods receipt can be posted.",
    "receiving.gateTitle": "Posting gate",
    "receiving.heading": "Basic stock receiving",
    "receiving.postBoundary":
      "No lot, stock movement, supplier obligation, FX snapshot, or audit event is created from this workspace.",
    "receiving.postDisabled": "Post receipt (not enabled)",
    "receiving.postingNotEnabled": "Receipt posting is not enabled",
    "receiving.purchaseOrder": "Purchase order reference",
    "receiving.purchaseOrderPlaceholder": "e.g. PO-0001",
    "receiving.purchaseOrderRequired":
      "A purchase order is required. Direct receipts remain unavailable while O-017 is OPEN.",
    "receiving.readyForReview":
      "This draft can only be reviewed after the secure runtime and server-side receipt command are implemented.",
    "receiving.runtimeUnavailable":
      "The secure database runtime and receipt posting command are not available yet.",
    "receiving.status": "Controlled workflow preview",
    "theme.dark": "Dark",
    "theme.light": "Light",
    "theme.system": "System",
    "workspace.boundaryBody":
      "This is an authenticated interface preview, not an operational database. It never creates products, prices, receipts, lots, or inventory movements.",
    "workspace.boundaryTitle": "What this preview protects",
    "workspace.heading": "Operations workspace",
    "workspace.safePreview": "No-data workspace",
  },
  my: {
    "app.description": "လုံခြုံသော စီးပွားရေးလုပ်ငန်း အခြေခံစနစ်",
    "app.name": "Scentora OS",
    "app.status": "အခြေခံစနစ် အခြေအနေ",
    "catalog.body":
      "လုံခြုံသော server command နှင့် database schema မရရှိသေးမီ အတည်ပြုပြီးသော catalogue အတိုင်းအတာများကို စစ်ဆေးနိုင်ပါသည်။",
    "catalog.decant": "Decant",
    "catalog.discoverySet": "Discovery set",
    "catalog.draftBody":
      "ဤ browser-only draft ကို မသိမ်းဆည်းဘဲ SKU၊ စျေးနှုန်း၊ packaging မသတ်မှတ်ပါ။",
    "catalog.draftTitle": "Variant draft",
    "catalog.fragranceName": "Fragrance အမည်",
    "catalog.fragrancePlaceholder": "Fragrance အမည် ရိုက်ထည့်ပါ",
    "catalog.heading": "ကုန်ပစ္စည်းနှင့် fragrance catalogue",
    "catalog.invalidDraft": "လိုအပ်သော ကုန်ပစ္စည်းအချက်အလက်များကို ဖြည့်ပါ။",
    "catalog.launchSize": "Launch decant size",
    "catalog.needsInput": "အချက်အလက်လိုအပ်သည်",
    "catalog.noSavedRecords": "Catalogue records မချိတ်ဆက်ရသေးပါ",
    "catalog.otherSupply": "အခြား supply",
    "catalog.packagingSupply": "Packaging supply",
    "catalog.retailBottle": "Retail bottle",
    "catalog.reviewTitle": "Draft စစ်ဆေးခြင်း",
    "catalog.saveBoundary":
      "အတည်ပြု catalogue schema၊ permissions၊ audit trail နှင့် လုံခြုံသော database runtime မရရှိမီ သိမ်းဆည်းခြင်းကို ပိတ်ထားပါသည်။",
    "catalog.saveDisabled": "ကုန်ပစ္စည်းသိမ်းမည် (မဖွင့်ရသေး)",
    "catalog.segment": "Merchandising segment",
    "catalog.status": "Catalogue ပြင်ဆင်မှု",
    "catalog.testerBottle": "Tester bottle",
    "catalog.valid": "စစ်ဆေးရန် အသင့်",
    "catalog.validDraft":
      "ဤ draft သည် အတည်ပြုပြီး launch variant dimension ကို အသုံးပြုပါသည်။ မသိမ်းဆည်းရသေးပါ။",
    "catalog.variantType": "Variant type",
    "dashboard.body":
      "Governed product data ဖြင့် စတင်ပြီး approved receipt များမှ inventory ကို တည်ဆောက်ပါမည်။ Active organization နှင့် secure runtime မရရှိမချင်း operating metrics မပြပါ။",
    "dashboard.catalogBody":
      "Catalogue data အတုမဖန်တီးဘဲ အတည်ပြုပြီး product dimensions များကို draft နှင့် validate လုပ်ပါ။",
    "dashboard.catalogTitle": "Catalogue",
    "dashboard.heading": "Business workspace",
    "dashboard.inventoryBody":
      "Inventory boundary ကို ယခုမြင်နိုင်ပြီး balance များသည် immutable movement ledger မှသာ ရလာမည်။",
    "dashboard.inventoryTitle": "Inventory overview",
    "dashboard.openCatalog": "Catalogue ဖွင့်ရန်",
    "dashboard.openInventory": "Inventory ဖွင့်ရန်",
    "dashboard.openReceiving": "Receiving ဖွင့်ရန်",
    "dashboard.receivingBody":
      "Stock posting မရေးဆွဲမီ purchase-order နှင့် approved-FX gate ကို စစ်ဆေးနိုင်ပါသည်။",
    "dashboard.receivingTitle": "Stock receiving",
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
    "inventory.available": "ရရှိနိုင်သော stock",
    "inventory.body":
      "Inventory balance များကို ဤမျက်နှာပြင်တွင် ထည့်သွင်းခြင်း သို့မဟုတ် အတုဖန်တီးခြင်းမပြုဘဲ posted movement lines များမှသာ ရရှိမည်။",
    "inventory.emptyBody":
      "On-hand quantity၊ reservation သို့မဟုတ် quarantined item များကို ပြသနိုင်ရန် အတည်ပြုပြီး secure runtime နှင့် stock ledger ကို အကောင်အထည်ဖော်ရန် လိုအပ်ပါသည်။",
    "inventory.emptyTitle": "Inventory ledger မချိတ်ဆက်ရသေးပါ",
    "inventory.heading": "Inventory overview",
    "inventory.notConnected": "Operational data မရှိသေးပါ",
    "inventory.onHand": "On hand",
    "inventory.quarantine": "Quarantined",
    "inventory.status": "Read-only boundary",
    "navigation.catalog": "Catalogue",
    "navigation.dashboard": "Dashboard",
    "navigation.foundation": "အခြေခံစနစ်",
    "navigation.inventory": "Inventory",
    "navigation.label": "အဓိက လမ်းညွှန်",
    "navigation.receiving": "Receiving",
    "navigation.status": "အခြေအနေ",
    "preferences.language": "ဘာသာစကား",
    "preferences.theme": "အပြင်အဆင်",
    "receiving.body":
      "Accepted နှင့် posted receipt သည်သာ received stock ၏ source ဖြစ်မည်။ ဤ screen သည် stock ကို ကိုယ်တိုင် မဖန်တီးပါ။",
    "receiving.draftTitle": "Receipt readiness",
    "receiving.fxApproved": "Manual FX rate ကို အတည်ပြုပြီးပါပြီ",
    "receiving.fxHelper":
      "လိုအပ်သော pending FX approval သည် goods-receipt posting ကို ပိတ်ထားမည်။ ဤ checkbox သည် workflow preview သာဖြစ်ပြီး approval မဖန်တီးပါ။",
    "receiving.fxRequired": "Goods receipt ကို post မလုပ်မီ approved FX snapshot လိုအပ်ပါသည်။",
    "receiving.gateTitle": "Posting gate",
    "receiving.heading": "Basic stock receiving",
    "receiving.postBoundary":
      "ဤ workspace မှ lot၊ stock movement၊ supplier obligation၊ FX snapshot သို့မဟုတ် audit event မဖန်တီးပါ။",
    "receiving.postDisabled": "Receipt post မည် (မဖွင့်ရသေး)",
    "receiving.postingNotEnabled": "Receipt posting မဖွင့်ရသေးပါ",
    "receiving.purchaseOrder": "Purchase order reference",
    "receiving.purchaseOrderPlaceholder": "ဥပမာ PO-0001",
    "receiving.purchaseOrderRequired":
      "Purchase order လိုအပ်ပါသည်။ O-017 OPEN ဖြစ်နေသရွေ့ direct receipt မရရှိနိုင်ပါ။",
    "receiving.readyForReview":
      "Secure runtime နှင့် server-side receipt command ကို အကောင်အထည်ဖော်ပြီးမှ ဤ draft ကို review လုပ်နိုင်ပါသည်။",
    "receiving.runtimeUnavailable":
      "Secure database runtime နှင့် receipt posting command မရရှိသေးပါ။",
    "receiving.status": "Controlled workflow preview",
    "theme.dark": "အမှောင်",
    "theme.light": "အလင်း",
    "theme.system": "စနစ်",
    "workspace.boundaryBody":
      "ဤသည် authenticated interface preview ဖြစ်ပြီး operational database မဟုတ်ပါ။ Product၊ price၊ receipt၊ lot သို့မဟုတ် inventory movement မဖန်တီးပါ။",
    "workspace.boundaryTitle": "ဤ preview ကာကွယ်ထားသောအရာ",
    "workspace.heading": "Operations workspace",
    "workspace.safePreview": "No-data workspace",
  },
} as const satisfies Record<SupportedLocale, Record<string, string>>;

export type MessageKey = keyof (typeof messages)["en"];
