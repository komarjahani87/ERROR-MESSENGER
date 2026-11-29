/**
 * Persian (fa-IR) catalog for the Android client.
 *
 * Keys are the canonical English source strings used in the UI, so a missing
 * entry falls back to readable English instead of a raw token. The equivalent
 * desktop catalog lives at app/frontend/src/lib/i18n/catalog-fa.ts and must
 * stay identical — both platforms share the same terminology.
 */
export const fa: Record<string, string> = {
  // Brand & landing
  'ERROR MESSENGER': 'ERROR MESSENGER',
  'DIRECT · ENCRYPTED · PEER TO PEER': 'مستقیم · رمزنگاری‌شده · همتا به همتا',
  'Talk peer to peer.\nNo middleman in between.': 'همتا به همتا صحبت کنید.\nهیچ واسطه‌ای در میان نیست.',
  'Rooms connect device to device over WebRTC. The signaling service only introduces you — your messages never pass through it.':
    'اتاق‌ها با WebRTC مستقیماً بین دستگاه‌ها متصل می‌شوند. سرویس سیگنالینگ فقط شما را به هم معرفی می‌کند — پیام‌هایتان هرگز از آن عبور نمی‌کند.',
  'Device-to-device WebRTC channels': 'کانال‌های WebRTC دستگاه به دستگاه',
  'Signaling handles introductions only': 'سیگنالینگ فقط معرفی را انجام می‌دهد',
  'Your display name is the only identity shared': 'نام نمایشی شما تنها هویتی است که به اشتراک گذاشته می‌شود',

  // Room actions
  'Create a room': 'ساخت اتاق',
  'Create room': 'ساخت اتاق',
  'Join with a code': 'پیوستن با کد',
  'Join room': 'پیوستن به اتاق',
  'Back': 'بازگشت',
  'Settings': 'تنظیمات',
  'Leave room': 'خروج از اتاق',
  'Retry': 'تلاش مجدد',
  'Dismiss': 'بستن',

  // Attach and share controls (accessibility labels)
  'Attach a file': 'پیوست فایل',
  'Send an image or video': 'ارسال تصویر یا ویدیو',
  'Play voice message': 'پخش پیام صوتی',
  'Pause voice message': 'توقف پیام صوتی',

  // Connection-state details emitted by link.ts (shown in the room banner)
  'This session is no longer valid. Rejoin the room.':
    'این نشست دیگر معتبر نیست. دوباره به اتاق بپیوندید.',
  'The room was closed.': 'اتاق بسته شد.',
  'Lost contact with the signaling service.': 'ارتباط با سرویس سیگنالینگ قطع شد.',
  'The host left. Waiting for someone to join.': 'میزبان خارج شد. در انتظار پیوستن کسی.',
  'Waiting for a peer to join the room.': 'در انتظار پیوستن همتا به اتاق.',
  'Link interrupted. Recovering…': 'لینک قطع شد. در حال بازیابی…',
  'A direct link failed.': 'یک لینک مستقیم ناموفق بود.',
  'A direct link reported an error.': 'یک لینک مستقیم خطا گزارش داد.',
  'The peer disconnected.': 'همتا قطع شد.',
  'Reopening the direct link.': 'بازگشایی دوباره لینک مستقیم.',
  'Answering the host offer.': 'پاسخ به پیشنهاد میزبان.',

  // Landing copy
  'Set a display name first — it is the only identity a peer sees.':
    'اول یک نام نمایشی بگذارید — تنها هویتی است که همتا می‌بیند.',
  'You become the host. Share the 8-character code with up to 4 guests — they connect to you directly.':
    'شما میزبان می‌شوید. کد ۸ کاراکتری را با حداکثر ۴ مهمان به اشتراک بگذارید — آن‌ها مستقیماً به شما وصل می‌شوند.',
  'Room code': 'کد اتاق',
  'e.g. K7QP-2M4X': 'مثال: K7QP-2M4X',
  'Room codes have 8 letters or digits.': 'کد اتاق از ۸ حرف یا رقم تشکیل می‌شود.',
  'Enter a display name first.': 'ابتدا نام نمایشی را وارد کنید.',

  // Connection banner
  'Connected · {code}': 'متصل · {code}',
  'Connecting…': 'در حال اتصال…',
  'Waiting for the host to open the direct link.': 'در انتظار باز کردن لینک مستقیم توسط میزبان.',
  'A peer left the room.': 'یک همتا از اتاق خارج شد.',

  // Chat
  'No messages yet': 'هنوز پیامی نیست',
  'Say hello — messages travel directly between devices, not through a server.':
    'سلام کنید — پیام‌ها مستقیماً بین دستگاه‌ها جابه‌جا می‌شوند، نه از طریق سرور.',
  'Message': 'پیام',
  'Attach': 'پیوست',
  'Send image or video': 'ارسال تصویر یا ویدیو',
  'Send message': 'ارسال پیام',
  'Stop and send': 'توقف و ارسال',
  'Record voice message': 'ضبط پیام صوتی',
  'Recording': 'در حال ضبط',
  'Recording · {seconds}s': 'در حال ضبط · {seconds} ثانیه',
  '{count} in room · {code}': '{count} نفر در اتاق · {code}',
  'Voice · {seconds}s': 'صدا · {seconds} ثانیه',
  '{size} KB': '{size} کیلوبایت',
  '{name} · {size} KB': '{name} · {size} کیلوبایت',
  'delivered': 'تحویل شد',
  'Cancel recording': 'لغو ضبط',
  'Microphone permission is required to record a voice message.':
    'برای ضبط پیام صوتی، اجازه دسترسی به میکروفون لازم است.',
  'Could not start recording.': 'شروع ضبط ممکن نشد.',

  // Settings
  'Profile & connection': 'پروفایل و اتصال',
  'Your display name is the only identity a peer ever sees. The server address is the machine running the ERROR MESSENGER backend on your network.':
    'نام نمایشی شما تنها هویتی است که همتا می‌بیند. آدرس سرور، رایانه‌ای است که بک‌اند ERROR MESSENGER روی شبکه‌ی شما اجرا می‌شود.',
  'Display name': 'نام نمایشی',
  'How peers see you': 'همتاها شما را این‌گونه می‌بینند',
  'Backend address': 'آدرس بک‌اند',
  'Example: http://192.168.1.10:8000 — find the PC IP with ipconfig.':
    'مثال: http://192.168.1.10:8000 — آی‌پی رایانه را با ipconfig پیدا کنید.',
  'Save settings': 'ذخیره تنظیمات',
  'Saved': 'ذخیره شد',
  'Rooms work only while the backend is reachable. Messages still travel device to device over WebRTC — the backend never sees them.':
    'اتاق‌ها فقط زمانی کار می‌کنند که بک‌اند در دسترس باشد. پیام‌ها همچنان با WebRTC دستگاه به دستگاه می‌روند — بک‌اند هرگز آن‌ها را نمی‌بیند.',
  'Language': 'زبان',
  'Interface language': 'زبان رابط کاربری',
  'English': 'انگلیسی',
  'Persian': 'فارسی',
  'Restart is not needed. The layout mirrors immediately.':
    'نیازی به راه‌اندازی مجدد نیست. چیدمان بلافاصله آینه می‌شود.',

  // Errors
  'Could not create the room.': 'ساخت اتاق ممکن نشد.',
  'Could not join the room.': 'پیوستن به اتاق ممکن نشد.',
  'The room code was rejected. Check it and try again.':
    'کد اتاق پذیرفته نشد. آن را بررسی و دوباره تلاش کنید.',
  'No answer from {url}. Check the backend address in Settings and make sure the PC running the backend is on this network.':
    'پاسخی از {url} دریافت نشد. آدرس بک‌اند را در تنظیمات بررسی کنید و مطمئن شوید رایانه‌ای که بک‌اند را اجرا می‌کند در همین شبکه است.',
  'The request timed out. Retry, then check the backend address in Settings.':
    'درخواست زمان‌بندی شد و به پایان نرسید. دوباره تلاش کنید و آدرس بک‌اند را در تنظیمات بررسی کنید.',
  'The backend returned an error. Retry in a moment.':
    'بک‌اند خطا برگرداند. کمی بعد دوباره تلاش کنید.',
};

const faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** Render numbers with Persian digits so counters and durations read naturally. */
export function localizeDigits(value: string): string {
  return value.replace(/[0-9]/g, (digit) => faDigits[Number(digit)]);
}
