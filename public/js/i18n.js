// Each entry is [English, Arabic].
const TEXT = {
  // Navigation
  sell: ['Sell', 'البيع'], drawer: ['Cash drawer', 'درج النقد'], reports: ['Reports', 'التقارير'],
  shifts: ['Shifts', 'الورديات'], items: ['Items', 'المواد'], users: ['Users', 'المستخدمون'],
  sign_out: ['Sign out', 'تسجيل الخروج'], other_language: ['العربية', 'English'],
  account: ['Account', 'الحساب'],
  // Sign in
  sign_in: ['Sign in', 'تسجيل الدخول'], username: ['Username', 'اسم المستخدم'], password: ['Password', 'كلمة المرور'],
  sign_in_hint: ['Use your VIYA POS account.', 'استخدم حسابك في VIYA POS.'],
  install_app: ['Install the app', 'تثبيت التطبيق'],
  offline_bar: ['No internet. Selling continues when the connection is back.', 'لا يوجد إنترنت. يستمر البيع عند عودة الاتصال.'],
  // Selling
  all: ['All', 'الكل'], search_items: ['Search or scan a barcode', 'ابحث أو امسح الباركود'],
  no_match: ['No item matches "{q}".', 'لا توجد مادة تطابق «{q}».'],
  no_items: ['No items for sale yet.', 'لا توجد مواد للبيع بعد.'], add_items: ['Add items', 'إضافة مواد'],
  no_items_cashier: ['No items for sale yet. Ask the admin to add them.', 'لا توجد مواد للبيع بعد. اطلب من المدير إضافتها.'],
  ticket: ['Current sale', 'عملية البيع الحالية'], ticket_empty: ['Tap an item to start a sale.', 'اضغط على مادة لبدء البيع.'],
  clear: ['Clear', 'مسح'], total: ['Total', 'المجموع'], received: ['Cash received', 'النقد المستلم'],
  exact: ['Exact', 'بالضبط'], change: ['Change', 'الباقي'], still_needed: ['Still needed', 'المتبقي للدفع'],
  charge: ['Charge {n}', 'استلام {n}'], sale_done: ['Sale saved', 'تم حفظ البيع'], give_change: ['Give back', 'أعِد للزبون'],
  no_change: ['No change to give', 'لا يوجد باقٍ'], next_sale: ['Next sale', 'البيع التالي'],
  remove_one: ['Remove one', 'إنقاص واحد'], add_one: ['Add one', 'إضافة واحد'],
  pending_title: ['This sale is not confirmed yet', 'لم يتم تأكيد هذا البيع بعد'],
  pending_body: ['The connection dropped while saving. Try again: it will not be charged twice.', 'انقطع الاتصال أثناء الحفظ. حاول مرة أخرى: لن يُسجَّل البيع مرتين.'],
  confirm_first: ['Confirm the last sale first.', 'أكّد عملية البيع الأخيرة أولاً.'],
  latest_only: ['Showing the latest {n}. The totals include all of them.', 'يظهر أحدث {n} فقط. المجاميع تشمل الكل.'],
  try_again: ['Try again', 'حاول مرة أخرى'], view_sale: ['View sale', 'عرض البيع'],
  // Shifts and the drawer
  shift_n: ['Shift {n}', 'الوردية {n}'], start_shift: ['Start shift', 'بدء الوردية'],
  start_title: ['Count the drawer to start your shift', 'عُدّ النقد في الدرج لبدء ورديتك'],
  start_body: ['Enter the money in the drawer now.', 'أدخل النقد الموجود في الدرج الآن.'],
  which_shift: ['Which shift?', 'أي وردية؟'], end_shift: ['End shift', 'إنهاء الوردية'],
  end_title: ['Count the drawer to end shift {n}', 'عُدّ النقد في الدرج لإنهاء الوردية {n}'],
  end_body: ['Count all the money in the drawer. The result appears after you submit.', 'عُدّ كل النقد الموجود في الدرج. تظهر النتيجة بعد الإرسال.'],
  counted_total: ['Counted', 'المعدود'], type_total: ['Count the notes above, or type the total here', 'عُدّ الأوراق أعلاه، أو اكتب المجموع هنا'], note_optional: ['Note for the admin (optional)', 'ملاحظة للمدير (اختياري)'],
  submit_count: ['Submit count', 'إرسال العدّ'], notes_of: ['Number of {n} notes', 'عدد أوراق فئة {n}'],
  confirm_count: ['You counted {n}. Submit it?', 'المبلغ المعدود {n}. هل تريد إرساله؟'],
  confirm_count_body: ['You cannot change the count after this.', 'لا يمكنك تغيير العدّ بعد ذلك.'],
  count_again: ['Count again', 'أعد العدّ'], back: ['Back', 'رجوع'],
  correct: ['Correct', 'مطابق'], short: ['Short {n}', 'نقص {n}'], over: ['Over {n}', 'زيادة {n}'],
  correct_body: ['Your count matches the system.', 'العدّ مطابق للنظام.'],
  short_body: ['The drawer has less cash than the system expects. The admin can see this.', 'النقد في الدرج أقل مما يتوقعه النظام. يمكن للمدير رؤية ذلك.'],
  over_body: ['The drawer has more cash than the system expects. The admin can see this.', 'النقد في الدرج أكثر مما يتوقعه النظام. يمكن للمدير رؤية ذلك.'],
  first_count: ['Opening cash saved', 'تم حفظ النقد الافتتاحي'],
  first_count_body: ['This is the first shift, so there is nothing to compare it with.', 'هذه أول وردية، لذلك لا يوجد ما يُقارن به.'],
  expected: ['System', 'النظام'], start_selling: ['Start selling', 'ابدأ البيع'], done: ['Done', 'تم'],
  shift_open_since: ['Opened by {name}, {time}', 'فتحها {name}، {time}'], shift_running: ['Shift {n} is open', 'الوردية {n} مفتوحة'],
  not_yours: ['{name} still has shift {n} open', 'لا تزال الوردية {n} مفتوحة باسم {name}'],
  not_yours_body: ['Ask {name} or the admin to count the drawer and end it. Then you can start yours.', 'اطلب من {name} أو المدير عدّ الدرج وإنهاءها، ثم يمكنك بدء ورديتك.'],
  check_again: ['Check again', 'تحقق مرة أخرى'], no_shift: ['No shift is open', 'لا توجد وردية مفتوحة'],
  in_drawer_now: ['Should be in the drawer now', 'المفروض وجوده في الدرج الآن'],
  opening: ['Opening count', 'النقد الافتتاحي'], sales: ['Sales', 'المبيعات'], cash_in: ['Cash in', 'نقد داخل'], cash_out: ['Cash out', 'نقد خارج'],
  move_title_in: ['Put cash in', 'إدخال نقد'], move_title_out: ['Take cash out', 'إخراج نقد'],
  move_help: ['Record any cash that moves without a sale, so the count stays correct.', 'سجّل أي نقد يتحرك بدون بيع، ليبقى العدّ صحيحاً.'],
  amount: ['Amount (IQD)', 'المبلغ (د.ع)'], reason: ['Reason (optional)', 'السبب (اختياري)'], reason_ph: ['For example: bread supplier', 'مثال: مورّد الخبز'],
  save: ['Save', 'حفظ'], cancel: ['Cancel', 'إلغاء'], saved: ['Saved', 'تم الحفظ'],
  // Reports
  day: ['Day', 'يوم'], month: ['Month', 'شهر'], year: ['Year', 'سنة'], range: ['Date range', 'فترة'], from: ['From', 'من'], to: ['To', 'إلى'],
  previous: ['Previous', 'السابق'], next: ['Next', 'التالي'], total_sales: ['Total sales', 'إجمالي المبيعات'],
  sales_count: ['Number of sales', 'عدد المبيعات'], average: ['Average sale', 'متوسط البيع'], drawer_difference: ['Drawer difference', 'فرق الدرج'],
  voided: ['Voided', 'ملغى'], sales_by_hour: ['Sales by hour', 'المبيعات حسب الساعة'], sales_by_day: ['Sales by day', 'المبيعات حسب اليوم'], sales_by_month: ['Sales by month', 'المبيعات حسب الشهر'],
  by_category: ['Categories', 'الأقسام'], by_item: ['Items sold', 'المواد المباعة'], by_cashier: ['Cashiers', 'الكاشير'], by_shift: ['Shift 1 and shift 2', 'الوردية 1 والوردية 2'],
  qty: ['Qty', 'العدد'], movements: ['Cash in and out', 'حركة النقد'], no_sales: ['No sales in this period.', 'لا توجد مبيعات في هذه الفترة.'],
  no_shifts: ['No shifts in this period.', 'لا توجد ورديات في هذه الفترة.'],
  date: ['Date', 'التاريخ'], shift: ['Shift', 'الوردية'], cashier: ['Cashier', 'الكاشير'], time: ['Time', 'الوقت'], result: ['Result', 'النتيجة'],
  open_now: ['Open now', 'مفتوحة الآن'], opening_check: ['At opening', 'عند الافتتاح'], closing_check: ['At closing', 'عند الإغلاق'],
  closed_by: ['Closed by {name}', 'أغلقها {name}'], note: ['Note', 'ملاحظة'], close: ['Close', 'إغلاق'],
  void: ['Void', 'إلغاء البيع'], void_title: ['Void this sale of {n}?', 'هل تريد إلغاء هذا البيع بقيمة {n}؟'],
  void_body: ['The cash goes back to the customer and leaves the drawer total. This cannot be undone.', 'يُعاد النقد إلى الزبون ويُخصم من مجموع الدرج. لا يمكن التراجع عن ذلك.'],
  voided_by: ['Voided by {name}', 'ألغاه {name}'], notes_counted: ['Notes counted at closing', 'الأوراق المعدودة عند الإغلاق'], total_typed: ['Only the total was typed.', 'تم إدخال المجموع فقط.'],
  // Catalog
  categories: ['Categories', 'الأقسام'], category: ['Category', 'القسم'], add_category: ['Add category', 'إضافة قسم'], edit_category: ['Edit category', 'تعديل القسم'],
  add_item: ['Add item', 'إضافة مادة'], edit_item: ['Edit item', 'تعديل المادة'], edit: ['Edit', 'تعديل'], name_en: ['English name', 'الاسم بالإنجليزية'], name_ar: ['Arabic name', 'الاسم بالعربية'],
  name_help: ['Fill in at least one. The other language uses it too.', 'املأ واحداً على الأقل، وسيُستخدم للغة الأخرى أيضاً.'],
  price: ['Price', 'السعر'], price_iqd: ['Price (IQD)', 'السعر (د.ع)'], barcode: ['Barcode (optional)', 'الباركود (اختياري)'],
  for_sale: ['Show on the selling screen', 'إظهار في شاشة البيع'], hidden: ['Hidden', 'مخفية'], delete: ['Delete', 'حذف'],
  delete_item: ['Delete {n}?', 'هل تريد حذف {n}؟'], delete_item_body: ['It disappears from the selling screen. Past reports keep it.', 'ستختفي من شاشة البيع وتبقى في التقارير السابقة.'],
  delete_category_body: ['Only an empty category can be deleted.', 'لا يمكن حذف قسم إلا إذا كان فارغاً.'],
  first_category: ['Start by adding a category, such as Food or Drinks.', 'ابدأ بإضافة قسم، مثل الطعام أو المشروبات.'],
  first_item: ['No items in this category yet.', 'لا توجد مواد في هذا القسم بعد.'],
  // Users
  add_user: ['Add user', 'إضافة مستخدم'], edit_user: ['Edit user', 'تعديل المستخدم'], name: ['Name', 'الاسم'], role: ['Role', 'الصلاحية'],
  role_admin: ['Super admin', 'مدير عام'], role_cashier: ['Cashier', 'كاشير'], role_admin_help: ['sees and changes everything', 'يرى ويعدّل كل شيء'], role_cashier_help: ['sells and counts their own shift', 'يبيع ويعدّ ورديته فقط'],
  new_password: ['New password (leave empty to keep)', 'كلمة مرور جديدة (اتركها فارغة للإبقاء)'], password_new: ['Password (8 characters or more)', 'كلمة المرور (8 أحرف أو أكثر)'],
  can_sign_in: ['Can sign in', 'يمكنه تسجيل الدخول'], disabled: ['Disabled', 'معطّل'],
  users_help: ['The same people can work shift 1 or shift 2.', 'يمكن للأشخاص أنفسهم العمل في الوردية 1 أو الوردية 2.'],
  iqd: ['IQD', 'د.ع'], comma: [', ', '، '], loading: ['Loading', 'جارٍ التحميل'],
  // Errors
  e_offline: ['No connection to the server. Check the internet and try again.', 'لا يوجد اتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.'],
  e_server_error: ['The server had a problem. Try again.', 'حدثت مشكلة في الخادم. حاول مرة أخرى.'],
  e_invalid_input: ['Some of the information is not valid. Check it and try again.', 'بعض المعلومات غير صحيحة. تحقق منها وحاول مرة أخرى.'],
  e_wrong_login: ['Wrong username or password.', 'اسم المستخدم أو كلمة المرور غير صحيحة.'],
  e_too_many_tries: ['Too many wrong tries. Wait 5 minutes, then try again.', 'محاولات خاطئة كثيرة. انتظر 5 دقائق ثم حاول مرة أخرى.'],
  e_signed_out: ['Your session ended. Sign in again.', 'انتهت جلستك. سجّل الدخول مرة أخرى.'],
  e_forbidden: ['Only the super admin can do this.', 'المدير العام فقط يمكنه القيام بذلك.'],
  e_not_found: ['This no longer exists.', 'لم يعد هذا موجوداً.'],
  e_no_open_shift: ['No shift is open. Start a shift first.', 'لا توجد وردية مفتوحة. ابدأ وردية أولاً.'],
  e_not_your_shift: ['Another cashier opened this shift.', 'فتح هذه الوردية كاشير آخر.'],
  e_shift_already_open: ['A shift is already open.', 'توجد وردية مفتوحة بالفعل.'],
  e_shift_closed: ['This shift is closed, so its sales are final.', 'هذه الوردية مغلقة ومبيعاتها نهائية.'],
  e_already_voided: ['This sale is already voided.', 'هذا البيع ملغى بالفعل.'],
  e_item_unavailable: ['An item is no longer for sale. The sale was updated.', 'إحدى المواد لم تعد متاحة. تم تحديث عملية البيع.'],
  e_prices_changed: ['A price changed. Check the new total, then charge again.', 'تغيّر أحد الأسعار. تحقق من المجموع الجديد ثم أعد الاستلام.'],
  e_not_enough_cash: ['The cash received is less than the total.', 'النقد المستلم أقل من المجموع.'],
  e_invalid_price: ['The price must be a multiple of 250 IQD.', 'يجب أن يكون السعر من مضاعفات 250 د.ع.'],
  e_invalid_amount: ['The amount must be a multiple of 250 IQD.', 'يجب أن يكون المبلغ من مضاعفات 250 د.ع.'],
  e_name_required: ['Write a name.', 'اكتب الاسم.'],
  e_category_required: ['Choose a category.', 'اختر قسماً.'], e_barcode_taken: ['Another item already uses this barcode.', 'هذا الباركود مستخدم لمادة أخرى.'],
  e_category_not_empty: ['Move or delete the items in this category first.', 'انقل أو احذف المواد في هذا القسم أولاً.'],
  e_username_taken: ['This username is already used.', 'اسم المستخدم مستخدم بالفعل.'],
  e_invalid_username: ['Use 2 or more letters or numbers, without spaces.', 'استخدم حرفين أو رقمين على الأقل، بدون فراغات.'],
  e_weak_password: ['The password needs 8 characters or more.', 'يجب أن تكون كلمة المرور 8 أحرف أو أكثر.'],
  e_last_admin: ['There must be at least one active super admin.', 'يجب أن يبقى مدير عام واحد فعّال على الأقل.'],
  e_invalid_dates: ['Check the dates: "From" must not be after "To".', 'تحقق من التاريخ: يجب ألا يكون «من» بعد «إلى».'],
};

let lang = localStorage.getItem('viya-lang') ?? (navigator.language.startsWith('ar') ? 'ar' : 'en');

export const getLang = () => lang;
export const t = (key, vars = {}) => {
  const pair = TEXT[key];
  if (!pair) { console.warn('Missing text:', key); return key; }
  return pair[lang === 'ar' ? 1 : 0].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
};
export const errorText = (err) => t(TEXT[`e_${err.code}`] ? `e_${err.code}` : 'e_server_error');
export const nameOf = (x) => (lang === 'ar' ? x.name_ar : x.name_en);

export function applyLang(next = lang) {
  lang = next;
  localStorage.setItem('viya-lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
}

// Both languages use the digits 0-9, so an amount reads the same on every screen.
const locale = () => (lang === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-GB');
let zone = 'Asia/Baghdad';
export const setZone = (z) => { zone = z; };
export const num = (n) => Number(n).toLocaleString('en-US');
export const time = (ms) => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', timeZone: zone });
export const dateText = (iso, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale(), { ...options, timeZone: 'UTC' });
