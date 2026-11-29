/**
 * Persian (Farsi) catalog for the desktop app.
 * Keys are the English source strings, mirroring the mobile catalog so both
 * apps share the same translation vocabulary.
 */

export function localizeDigits(value: string): string {
  const faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return value.replace(/\d/g, (digit) => faDigits[Number(digit)]);
}

export const fa: Record<string, string> = {
  // Lobby
  'Enter a display name.': 'یک نام نمایشی وارد کنید.',
  'Room codes use 8 letters and digits.': 'کد اتاق ۸ نویسه لاتین شامل حرف و رقم است.',
  'Preferences': 'تنظیمات',
  'Peer to peer · WebRTC DataChannel': 'همتابه‌به‌همتابه · کانال داده WebRTC',
  'Messages that never': 'پیام‌هایی که هرگز',
  'touch the server.': 'به سرور نمی‌رسند.',
  'Error Messenger uses a small signaling service to introduce two browsers, then hands the conversation to a direct encrypted channel. Create a room, share the code, and talk without a central relay in the middle.':
    'پیام‌رسان خطا از یک سرویس سیگنالینگ کوچک فقط برای معرفی دو مرورگر به هم استفاده می‌کند و سپس گفتگو به یک کانال رمزنگاشتی مستقیم سپرده می‌شود. اتاقی بسازید، کد را به اشتراک بگذارید و بدون واسطه مرکزی گفتگو کنید.',
  'Signaling only': 'فقط سیگنالینگ',
  'SDP and ICE metadata pass through the server. Message bodies do not.':
    'فقط اطلاعات SDP و ICE از سرور عبور می‌کند. متن پیام‌ها هرگز.',
  'Paired identities': 'هویت‌های جفت‌شده',
  'Each session gets a private peer token so only room members can exchange metadata.':
    'هر نشست یک توکن خصوصی همتا می‌گیرد تا فقط اعضای اتاق بتوانند اطلاعات را رد و بدل کنند.',
  'Honest status': 'وضعیت صادقانه',
  'Connected appears only after the DataChannel actually opens.':
    'وضعیت «متصل» فقط پس از باز شدن واقعی کانال داده نمایش داده می‌شود.',
  'Earlier rooms on this device': 'اتاق‌های پیشین روی این دستگاه',
  'Room entry mode': 'روش ورود به اتاق',
  'Host a room': 'میزبانی اتاق',
  'Join a room': 'پیوستن به اتاق',
  'Display name': 'نام نمایشی',
  'How peers will see you': 'نامی که همتایان می‌بینند',
  'What happens next': 'چه اتفاقی می‌افتد',
  '1. A private 8-character room code is reserved for you.':
    '۱. یک کد خصوصی ۸ نویسه‌ای برای شما رزرو می‌شود.',
  '2. The other person joins with that code.': '۲. طرف مقابل با همان کد به اتاق می‌پیوندد.',
  '3. The app negotiates a direct link and unlocks messaging.':
    '۳. برنامه یک لینک مستقیم مذاکره می‌کند و گفتگو باز می‌شود.',
  'Room code': 'کد اتاق',
  'Ask the host for the 8 characters in their sidebar.':
    'آن ۸ نویسه را از میزبان و در نوار کناری او بگیرید.',
  'Dismiss': 'بستن',
  'Connecting…': 'در حال اتصال…',
  'Create room': 'ساخت اتاق',
  'Join room': 'پیوستن به اتاق',
  'Conversations are stored only in this browser. Clearing site data removes them.':
    'گفتگوها فقط در همین مرورگر ذخیره می‌شوند. پاک کردن داده‌ی سایت آن‌ها را حذف می‌کند.',
  'Direct links require both peers online. Behind strict NATs a TURN relay may be required.':
    'لینک مستقیم نیاز دارد هر دو همتا آنلاین باشند. پشت NATهای سخت‌گیرانه ممکن است به رله TURN نیاز شود.',

  // Chat stage
  'Waiting for peer': 'در انتظار همتا',
  'Press Enter to send · Shift + Enter for a new line':
    'ارسال با Enter · خط جدید با Shift + Enter',
  'Messages unlock as soon as the direct link opens.':
    'پیام‌ها به محض باز شدن لینک مستقیم فعال می‌شوند.',
  'Share your room code so someone can join and open the link.':
    'کد اتاق خود را به اشتراک بگذارید تا کسی بیاید و لینک باز شود.',
  'Waiting for the host to open the direct link.': 'در انتظار میزبان برای باز کردن لینک مستقیم.',
  'Conversation': 'گفتگو',
  'In the room · ': 'در اتاق · ',
  'Not responding · ': 'پاسخ نمی‌دهد · ',
  'Direct DataChannel': 'کانال داده مستقیم',
  'No direct link yet': 'هنوز لینک مستقیمی نیست',
  'Retry': 'تلاش دوباره',
  'Leave room': 'خروج از اتاق',
  // Connection-state details emitted by link.ts (shown in the status badge)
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
  'Settings': 'تنظیمات',
  'Empty conversation': 'گفتگو خالی است',
  'The link to {name} is open. Your first message travels straight to their browser and never through the signaling server.':
    'لینک به {name} باز است. اولین پیام شما مستقیم به مرورگر او می‌رسد و هرگز از سرور سیگنالینگ عبور نمی‌کند.',
  'You are hosting. Share the room code on the left. When someone joins, the app negotiates a direct link on its own.':
    'شما میزبان هستید. کد اتاق را به اشتراک بگذارید. به محض پیوستن کسی، برنامه خودش لینک مستقیم را مذاکره می‌کند.',
  'The host has the room open. The direct link appears here as soon as they send the first offer.':
    'میزبان اتاق را باز کرده. لینک مستقیم به محض فرستادن اولین پیشنهاد اینجا ظاهر می‌شود.',
  'Identity': 'هویت',
  'Transport': 'ترابرد',
  'WebRTC DataChannel': 'کانال داده WebRTC',
  '"{name}" is larger than the 64 MB limit.': '«{name}» بزرگ‌تر از سقف ۶۴ مگابایت است.',
  '"{name}" is empty and cannot be sent.': '«{name}» خالی است و نمی‌توان آن را فرستاد.',
  'Sending': 'در حال ارسال',
  'Receiving': 'در حال دریافت',
  'Cancel sending {name}': 'لغو ارسال {name}',
  'Dismiss file error': 'بستن خطای فایل',
  'Message {name}': 'پیام به {name}',
  'Message {name}…': 'پیام به {name}…',
  'Direct link not open yet': 'لینک مستقیم هنوز باز نیست',
  'Attach images, videos or files': 'پیوست تصویر، ویدیو یا فایل',
  'Record a voice message': 'ضبط پیام صوتی',
  'Send message': 'ارسال پیام',
  'Drop files anywhere to send': 'فایل‌ها را برای ارسال هرجا رها کنید',
  'Encrypted in transit by DTLS. Peer IP addresses become visible to each other.':
    'حین انتقال با DTLS رمزنگاری می‌شود. نشانی IP همتایان برای یکدیگر نمایان می‌شود.',

  // Message bubble
  'Sent over the direct link': 'فرستاده شد از طریق لینک مستقیم',
  'Delivered and acknowledged by the peer': 'تحویل شد و همتا تأیید کرد',
  'Not delivered': 'تحویل نشد',
  'Voice message · audio is not kept after the app restarts':
    'پیام صوتی · صدا پس از راه‌اندازی دوباره برنامه نگه داشته نمی‌شود',
  'Pause voice message': 'مکث پیام صوتی',
  'Play voice message': 'پخش پیام صوتی',
  'Open image {name}': 'باز کردن تصویر {name}',
  'Download': 'دانلود',
  'You': 'شما',

  // Session rail
  'Open settings': 'باز کردن تنظیمات',
  'Hosting': 'میزبانی',
  'Joined': 'پیوسته',
  'Room code copied': 'کد اتاق کپی شد',
  'Copy room code': 'کپی کد اتاق',
  'Send this code to the person you want to talk to.':
    'این کد را به کسی که می‌خواهید با او گفتگو کنید بفرستید.',
  'You joined this room. The host opens the direct link.':
    'شما به این اتاق پیوستید. لینک مستقیم را میزبان باز می‌کند.',
  'Your identity': 'هویت شما',
  'Room host': 'میزبان اتاق',
  'Room guest': 'مهمان اتاق',
  'peer {id}': 'همتا {id}',
  'Direct link': 'لینک مستقیم',
  '{count} peer': '{count} همتا',
  '{count} peers': '{count} همتا',
  'No one has joined yet. The link negotiates automatically the moment someone enters this code.':
    'هنوز کسی نیامده است. به محض وارد کردن این کد، لینک خودکار مذاکره می‌شود.',
  'You are alone in this room right now.': 'الان تنها در این اتاق هستید.',
  'Host': 'میزبان',
  'Guest': 'مهمان',
  'Live': 'زنده',
  'Recent rooms': 'اتاق‌های اخیر',
  'Remove saved transcript for room {code}': 'حذف گفتگوی ذخیره‌شده‌ی اتاق {code}',

  // Status badge
  'Offline': 'آفلاین',
  'Connecting': 'در حال اتصال',
  'Connected': 'متصل',
  'Failed': 'ناموفق',
  'Closed': 'بسته',

  // Voice recorder
  'Microphone access was blocked. Allow it in the system or browser settings, then try again.':
    'دسترسی به میکروفون مسدود شد. آن را در تنظیمات سیستم یا مرورگر مجاز کنید و دوباره تلاش کنید.',
  'Close': 'بستن',
  'This browser cannot record audio, so voice messages are unavailable.':
    'این مرورگر نمی‌تواند صدا ضبط کند؛ پیام صوتی در دسترس نیست.',
  'Waiting for microphone…': 'در انتظار میکروفون…',
  'Recording': 'در حال ضبط',
  'press the arrow to send': 'برای ارسال فلش را بزنید',
  'Discard recording': 'دور انداختن ضبط',
  'Discard': 'دور انداختن',
  'Send voice message': 'ارسال پیام صوتی',
  'Hold on a moment longer': 'کمی بیشتر صبر کنید',
  'Send': 'ارسال',

  // Settings panel
  'Language': 'زبان',
  'Diagnostics': 'عیب‌یابی',
  'Privacy': 'حریم خصوصی',
  'Preferences stay on this device. Connection details are shown exactly as the browser reports them.':
    'تنظیمات روی همین دستگاه می‌مانند. جزئیات اتصال دقیقاً همان‌گونه که مرورگر گزارش می‌کند نمایش داده می‌شود.',
  'Settings sections': 'بخش‌های تنظیمات',
  'Used on new rooms': 'برای اتاق‌های جدید به کار می‌رود',
  'Applies the next time you host or join a room.': 'دفعه بعد که اتاقی بسازید یا به آن بپیوندید اعمال می‌شود.',
  'Appearance': 'ظاهر',
  'Midnight (default)': 'نیمه‌شب (پیش‌فرض)',
  'Daylight': 'روز',
  'dark': 'تیره',
  'light': 'روشن',
  'Reduce motion': 'کاهش حرکت',
  'Disables message and panel animation.': 'انیمیشن پیام‌ها و پنل‌ها را غیرفعال می‌کند.',
  'Message chime': 'صدای پیام',
  'Plays a short tone for incoming messages.': 'برای پیام‌های ورودی یک صدای کوتاه پخش می‌کند.',
  'Desktop notifications': 'اعلان‌های دسکتاپ',
  'Uses the browser notification API when the tab is in the background.':
    'وقتی تب در پس‌زمینه است از API اعلان مرورگر استفاده می‌کند.',
  'Connection capability': 'قابلیت اتصال',
  'STUN is always configured for direct links. When the deployment supplies TURN_URLS and credentials, a relay is offered for symmetric NATs.':
    'برای لینک‌های مستقیم همیشه STUN تنظیم شده است. وقتی استقرار TURN_URLS و اعتبارنامه فراهم کند، برای NATهای متقارن رله پیشنهاد می‌شود.',
  'Session log': 'گزارش نشست',
  'No activity yet. Join a room to collect connection events.':
    'هنوز فعالیتی نیست. برای ثبت رخدادهای اتصال به اتاقی بپیوندید.',
  'What the server sees.': 'آنچه سرور می‌بیند.',
  'The signaling service stores room codes, display names, peer identifiers, and the WebRTC handshake blobs (SDP and ICE). Message text is never sent to it.':
    'سرویس سیگنالینگ کد اتاق‌ها، نام‌های نمایشی، شناسه‌های همتا و داده‌های دست‌دادن WebRTC (SDP و ICE) را ذخیره می‌کند. متن پیام‌ها هرگز به آن فرستاده نمی‌شود.',
  'What the peer sees.': 'آنچه همتا می‌بیند.',
  'A direct WebRTC connection exposes IP addresses to each participant. That is inherent to peer-to-peer transport and is not hidden by this app.':
    'اتصال مستقیم WebRTC نشانی‌های IP را به هر شرکت‌کننده نشان می‌دهد. این ذاتی ترابرد همتابه‌به‌همتابه است و این برنامه آن را پنهان نمی‌کند.',
  'Encryption.': 'رمزنگاری.',
  'WebRTC mandates DTLS, so the data channel is encrypted in transit between the two browsers. This app does not add a separate end-to-end messaging layer beyond that.':
    'WebRTC استفاده از DTLS را الزامی می‌کند، پس کانال داده حین انتقال میان دو مرورگر رمزنگاری می‌شود. این برنامه لایه پیام‌رسانی سرتاسری جداگانه‌ای بر آن نمی‌افزاید.',
  'Local storage.': 'ذخیره‌سازی محلی.',
  "Transcripts, your name, and preferences stay in this browser's local storage until you remove them.":
    'گفتگوها، نام شما و تنظیمات تا زمانی که خودتان حذفشان کنید در حافظه محلی همین مرورگر می‌مانند.',
  'Saved transcripts': 'گفتگوهای ذخیره‌شده',
  'Nothing saved on this device yet.': 'هنوز چیزی روی این دستگاه ذخیره نشده است.',
  'msg': 'پیام',
  'Delete transcript for room {code}': 'حذف گفتگوی اتاق {code}',
  'Clear all transcripts': 'پاک کردن همه گفتگوها',

  // Index
  'Skip to conversation': 'پرش به گفتگو',
  'Room {code}': 'اتاق {code}',
  'host': 'میزبان',
  'guest': 'مهمان',
  'Show details': 'نمایش جزئیات',
  'Hide': 'پنهان',

  // Messenger hook (status detail, errors, notifications)
  'Sent you a voice message': 'برای شما پیام صوتی فرستاد',
  'Sent you a file: ': 'برای شما فایلی فرستاد: ',
  'ICE configuration loaded with a TURN relay available.':
    'پیکربندی ICE بارگذاری شد و رله TURN در دسترس است.',
  'ICE configuration loaded with STUN only. Symmetric NATs may block direct links.':
    'پیکربندی ICE فقط با STUN بارگذاری شد. NATهای متقارن ممکن است لینک‌های مستقیم را مسدود کنند.',
  'The direct link is not ready, so the message was not sent.':
    'لینک مستقیم آماده نبود، پس پیام ارسال نشد.',
  'The direct link is not ready, so the voice note was not sent.':
    'لینک مستقیم آماده نبود، پس پیام صوتی ارسال نشد.',
  'The direct link is not ready, so the file was not sent.':
    'لینک مستقیم آماده نبود، پس فایل ارسال نشد.',
  'This browser does not support desktop notifications.':
    'این مرورگر از اعلان‌های دسکتاپ پشتیبانی نمی‌کند.',
  'Desktop notifications were not allowed by the browser.':
    'اعلان‌های دسکتاپ توسط مرورگر مجاز نشدند.',

  // Format helpers
  'Today': 'امروز',
  'Yesterday': 'دیروز',
  'just now': 'همین حالا',
  '{count} min ago': '{count} دقیقه پیش',
  '{count} h ago': '{count} ساعت پیش',
};
